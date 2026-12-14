/** Compila y despliega una EVM local independiente. No utiliza un endpoint externo. */
import { network } from 'hardhat';
import { BrowserProvider, ContractFactory, Contract, Interface, id } from 'ethers';
import { readFileSync } from 'node:fs';
import { compilar, compararAlmacenamiento } from './compilar.mjs';

export const referencia = texto => id(texto);
export const IMPLEMENTACION_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
export const JSONpublico = valor => JSON.parse(JSON.stringify(valor, (_, v) => typeof v === 'bigint' ? v.toString() : v));

function interfazErrores(artefactos) {
  const errores = new Map();
  for (const a of Object.values(artefactos)) for (const x of a.abi) if (x.type === 'error') errores.set(JSON.stringify(x), x);
  return new Interface([...errores.values(), 'error Pendiente(string tarea)']);
}

export function nombreError(error, interfaz) {
  const datos = [error?.data, error?.info?.error?.data, error?.info?.error?.data?.data, error?.error?.data];
  for (const dato of datos) if (typeof dato === 'string' && dato.startsWith('0x')) {
    try { return interfaz.parseError(dato)?.name ?? 'Reversion'; } catch {}
  }
  return 'Reversion';
}

function errorActividad(nombre) {
  const e = new Error(nombre === 'Pendiente' ? 'PENDIENTE: completar regla Solidity.' : `La operación revirtió: ${nombre}`);
  e.nombreSolidity = nombre;
  return e;
}

export async function crearEntorno() {
  const caso = JSON.parse(readFileSync(new URL('../datos/caso.json', import.meta.url), 'utf8'));
  const escenarios = JSON.parse(readFileSync(new URL('../datos/escenarios.json', import.meta.url), 'utf8'));
  const artefactos = compilar();
  const conexion = await network.connect('aula');
  const provider = new BrowserProvider(conexion.provider, undefined, { cacheTimeout: -1 });
  provider.pollingInterval = 10;
  const cuentas = await Promise.all(Array.from({ length: 5 }, (_, i) => provider.getSigner(i)));
  const [administrador, operador, seguridad, actualizador, externo] = cuentas;
  const direcciones = await Promise.all(cuentas.map(x => x.getAddress()));
  const errores = interfazErrores(artefactos);
  const desplegar = async (nombre, args = []) => {
    const a = artefactos[nombre];
    const c = await new ContractFactory(a.abi, a.bytecode, administrador).deploy(...args);
    await c.waitForDeployment();
    return c;
  };
  const implementacionV1 = await desplegar('RegistroV1');
  const implementacionV2 = await desplegar('RegistroV2');
  const abiV1 = new Interface(artefactos.RegistroV1.abi);
  const inicializacion = abiV1.encodeFunctionData('initialize', [
    ...direcciones.slice(0, 4), caso.limiteOperacion, caso.limiteDiario,
  ]);
  const proxy = await desplegar('ProxyRegistro', [await implementacionV1.getAddress(), inicializacion]);
  const direccionProxy = await proxy.getAddress();
  const v1 = new Contract(direccionProxy, artefactos.RegistroV1.abi, operador);
  const v2 = new Contract(direccionProxy, artefactos.RegistroV2.abi, operador);
  const rpc = (method, params = []) => conexion.provider.request({ method, params });

  async function exito(contrato, metodo, args = [], firmante = operador) {
    const c = contrato.connect(firmante);
    try { await c.getFunction(metodo).staticCall(...args); }
    catch (error) { throw errorActividad(nombreError(error, errores)); }
    const tx = await c.getFunction(metodo)(...args, { gasLimit: 1_000_000 });
    const recibo = await tx.wait();
    if (recibo.status !== 1) throw new Error('Se esperaba un recibo exitoso.');
    return recibo;
  }

  async function rechazo(contrato, metodo, args, firmante, esperado) {
    const c = contrato.connect(firmante);
    let observado = null;
    try { await c.getFunction(metodo).staticCall(...args); }
    catch (error) { observado = nombreError(error, errores); }
    if (observado === 'Pendiente') throw errorActividad(observado);
    if (observado !== esperado) throw new Error(`Se esperaba ${esperado}; se obtuvo ${observado ?? 'aceptación'}.`);
    const antes = await v1.totalProcesado();
    const tx = await c.getFunction(metodo)(...args, { gasLimit: 1_000_000 });
    let recibo;
    try { recibo = await tx.wait(); } catch (error) { recibo = error.receipt; }
    if (!recibo || recibo.status !== 0 || recibo.logs.length !== 0 || recibo.gasUsed <= 0n)
      throw new Error('La reversión no produjo el recibo esperado.');
    if (await v1.totalProcesado() !== antes) throw new Error('Una reversión alteró el acumulado.');
    return recibo;
  }

  async function aislar(fn) {
    const snapshot = await rpc('evm_snapshot');
    try { return await fn(); }
    finally { await rpc('evm_revert', [snapshot]); }
  }
  async function prepararAcumulado() {
    await exito(v1, 'registrar', [referencia('BASE-1'), caso.primera]);
    await exito(v1, 'registrar', [referencia('BASE-2'), caso.segunda]);
  }
  async function actualizar({ configurar = true, reanudar = true } = {}) {
    const recibos = [];
    recibos.push(await exito(v1, 'pausar', [], seguridad));
    recibos.push(await exito(v1, 'upgradeToAndCall', [await implementacionV2.getAddress(), '0x'], actualizador));
    if (configurar) recibos.push(await exito(v2, 'initializeV2', [caso.limiteGlobal], administrador));
    if (reanudar) recibos.push(await exito(v2, 'reanudar', [], seguridad));
    return recibos;
  }
  async function diaSiguiente() {
    await rpc('evm_increaseTime', [86400]); await rpc('evm_mine');
  }
  async function estado() {
    return JSONpublico({ proxy: direccionProxy, version: await v1.version(), total: await v1.totalProcesado(),
      limiteOperacion: await v1.limitePorOperacion(), limiteDiario: await v1.limiteDiario(), pausado: await v1.paused(),
      implementacionSlot: await rpc('eth_getStorageAt', [direccionProxy, IMPLEMENTACION_SLOT, 'latest']),
      slots: await Promise.all([0, 1, 2, 3, 4, 5].map(i => rpc('eth_getStorageAt', [direccionProxy, `0x${i.toString(16)}`, 'latest']))),
    });
  }
  return { caso, escenarios, artefactos, conexion, provider, rpc, administrador, operador, seguridad,
    actualizador, externo, direcciones, direccionProxy, implementacionV1, implementacionV2, v1, v2,
    exito, rechazo, aislar, prepararAcumulado, actualizar, diaSiguiente, estado,
    almacenamiento: compararAlmacenamiento(artefactos.RegistroV1, artefactos.RegistroV2),
    async cerrar() { provider.destroy(); await conexion.close(); },
  };
}
