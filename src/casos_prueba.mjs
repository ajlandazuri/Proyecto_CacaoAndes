/** Criterios de aceptación del caso. Cada prueba se ejecuta desde un snapshot. */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { referencia, JSONpublico } from './entorno.mjs';
import { iniciarPasarela, consultar } from './pasarela.mjs';

export function casosDeActividad(a, e) {
  const casos = [];
  const caso = (grupo, nombre, ejecutar) => casos.push({ grupo, nombre, ejecutar });
  const copia = v => structuredClone(v);
  const { caso: p, escenarios: s } = e;
  const permitir = { token: randomBytes(24).toString('hex'), origen: 'https://campus.aula', metodos: ['eth_chainId', 'eth_call'] };
  const solicitud = { autorizacion: `Bearer ${permitir.token}`, origen: permitir.origen, metodo: 'eth_chainId' };
  const mensaje = s.dependencia.mensaje;
  const politica = s.dependencia.politica;
  const operar = (ref, cantidad) => e.exito(e.v1, 'registrar', [referencia(ref), cantidad]);
  async function conPasarela(fn, opciones) {
    const pasarela = await iniciarPasarela(e.rpc, a.autorizarRPC, opciones);
    try { return await fn(pasarela); } finally { await pasarela.cerrar(); }
  }

  caso('red', 'R01 indicadores de riesgo elevado', async () => {
    assert.deepEqual(a.analizarRiesgos(s.elevado), ['CONFIRMACION_INSUFICIENTE', 'IDENTIDADES_CONCENTRADAS', 'PARES_SIN_DIVERSIDAD', 'POW_MAYORITARIO']);
  });
  caso('red', 'R02 escenario con controles aplicados', async () => assert.deepEqual(a.analizarRiesgos(s.mitigado), []));
  caso('red', 'R03 el indicador PoW no se aplica a otro modelo', async () => {
    const x = copia(s.mitigado); x.modelo = 'permisionado'; x.poder = s.elevado.poder;
    assert.deepEqual(a.analizarRiesgos(x), []);
  });
  caso('red', 'R04 mitad exacta no se etiqueta como mayoría PoW', async () => {
    const x = copia(s.mitigado); x.poder = [{ operador: 'A', peso: 50 }, { operador: 'B', peso: 50 }];
    assert.deepEqual(a.analizarRiesgos(x), []);
  });

  caso('rpc', 'P01 consulta autorizada', async () => assert.deepEqual(a.autorizarRPC(solicitud, permitir), { permitido: true, codigo: 200 }));
  caso('rpc', 'P02 credencial incorrecta', async () => assert.deepEqual(a.autorizarRPC({ ...solicitud, autorizacion: 'Bearer incorrecta' }, permitir), { permitido: false, codigo: 401 }));
  caso('rpc', 'P03 origen fuera de política', async () => assert.deepEqual(a.autorizarRPC({ ...solicitud, origen: 'https://otro.aula' }, permitir), { permitido: false, codigo: 403 }));
  caso('rpc', 'P04 métodos administrativos y de escritura bloqueados', async () => {
    for (const metodo of ['admin_peers', 'personal_unlockAccount', 'eth_sendTransaction'])
      assert.deepEqual(a.autorizarRPC({ ...solicitud, metodo }, permitir), { permitido: false, codigo: 403 });
  });
  caso('rpc', 'H01 pasarela consulta el chainId de la EVM local', async () => conPasarela(async g => {
    const r = await consultar(g); assert.equal(r.codigo, 200); assert.equal(BigInt(r.cuerpo.result), 31337n);
  }));
  caso('rpc', 'H02 pasarela rechaza credencial incorrecta', async () => conPasarela(async g => assert.equal((await consultar(g, { token: 'incorrecta' })).codigo, 401)));
  caso('rpc', 'H03 límite de solicitudes de la sesión', async () => conPasarela(async g => {
    assert.equal((await consultar(g)).codigo, 200);
    assert.equal((await consultar(g)).codigo, 200);
    assert.equal((await consultar(g)).codigo, 429);
  }, { maxSolicitudes: 2 }));
  caso('rpc', 'H04 eth_call consulta el acumulado sin escribir', async () => conPasarela(async g => {
    const data = e.v1.interface.encodeFunctionData('totalProcesado');
    const r = await consultar(g, { metodo: 'eth_call', params: [{ to: e.direccionProxy, data }, 'latest'] });
    assert.equal(r.codigo, 200);
    assert.equal(e.v1.interface.decodeFunctionResult('totalProcesado', r.cuerpo.result)[0], 0n);
  }));

  caso('dependencias', 'D01 entrada externa cumple la política', async () => assert.equal(a.validarDependencia(mensaje, politica), true));
  caso('dependencias', 'D02 ausencia de prueba admitida', async () => assert.equal(a.validarDependencia({ ...mensaje, pruebaValida: false }, politica), false));
  caso('dependencias', 'D03 dominio de origen incorrecto', async () => assert.equal(a.validarDependencia({ ...mensaje, redOrigen: 'otra-red' }, politica), false));
  caso('dependencias', 'D04 repetición de nonce', async () => assert.equal(a.validarDependencia({ ...mensaje, nonce: politica.ultimoNonce }, politica), false));
  caso('dependencias', 'D05 información vencida', async () => assert.equal(a.validarDependencia({ ...mensaje, edadSegundos: 61 }, politica), false));
  caso('dependencias', 'D06 fuentes repetidas o no admitidas', async () => {
    for (const fuentes of [['fuenteA', 'fuenteA'], ['fuenteA', 'desconocida']])
      assert.equal(a.validarDependencia({ ...mensaje, fuentes }, politica), false);
  });

  caso('contrato', 'C01 transacción cambia storage y emite evento con gas', async () => {
    const recibo = await operar('OP-1', p.primera);
    assert.equal(await e.v1.totalProcesado(), BigInt(p.primera));
    assert.equal(await e.v1.referencias(referencia('OP-1')), true);
    const evento = recibo.logs.map(l => { try { return e.v1.interface.parseLog(l); } catch { return null; } }).find(l => l?.name === 'OperacionRegistrada');
    assert.equal(evento.args.cantidad, BigInt(p.primera));
    assert.equal(evento.args.acumulado, BigInt(p.primera));
    assert.equal(recibo.status, 1); assert.ok(recibo.gasUsed > 0n);
    return { gasUsado: recibo.gasUsed.toString(), evento: evento.name };
  });
  caso('contrato', 'C02 consulta view no genera bloque ni modifica storage', async () => {
    const bloque = await e.rpc('eth_blockNumber'); assert.equal(await e.v1.totalProcesado(), 0n);
    assert.equal(await e.rpc('eth_blockNumber'), bloque); assert.equal(await e.v1.totalProcesado(), 0n);
  });
  caso('contrato', 'C03 cuenta sin rol no registra', async () => {
    const r = await e.rechazo(e.v1, 'registrar', [referencia('EXTERNO'), 1], e.externo, 'AccessControlUnauthorizedAccount');
    return { status: r.status, gasUsado: r.gasUsed.toString(), logs: r.logs.length };
  });
  caso('contrato', 'C04 cantidad cero rechazada', async () => e.rechazo(e.v1, 'registrar', [referencia('CERO'), 0], e.operador, 'CantidadCero').then(() => undefined));
  caso('contrato', 'C05 referencia vacía rechazada', async () => e.rechazo(e.v1, 'registrar', ['0x' + '0'.repeat(64), 1], e.operador, 'ReferenciaVacia').then(() => undefined));
  caso('contrato', 'C06 operación superior al límite rechazada', async () => e.rechazo(e.v1, 'registrar', [referencia('EXCESO'), p.limiteOperacion + 1], e.operador, 'LimiteUnitarioExcedido').then(() => undefined));
  caso('contrato', 'C07 frontera exacta por operación aceptada', async () => {
    await operar('FRONTERA', p.limiteOperacion); assert.equal(await e.v1.totalProcesado(), BigInt(p.limiteOperacion));
  });
  caso('contrato', 'C08 referencia repetida rechazada', async () => {
    await operar('UNICA', p.primera);
    await e.rechazo(e.v1, 'registrar', [referencia('UNICA'), 1], e.operador, 'ReferenciaRepetida');
  });
  caso('contrato', 'C09 exceso diario y reversión de referencias', async () => {
    await e.prepararAcumulado();
    await e.rechazo(e.v1, 'registrar', [referencia('DIA-EXCESO'), p.intentoDia], e.operador, 'LimiteDiarioExcedido');
    assert.equal(await e.v1.referencias(referencia('DIA-EXCESO')), false);
  });
  caso('contrato', 'C10 frontera diaria exacta y siguiente unidad', async () => {
    await operar('DIA-1', p.limiteOperacion);
    await operar('DIA-2', p.limiteDiario - p.limiteOperacion);
    assert.equal(await e.v1.totalProcesado(), BigInt(p.limiteDiario));
    await e.rechazo(e.v1, 'registrar', [referencia('DIA-3'), 1], e.operador, 'LimiteDiarioExcedido');
  });
  caso('contrato', 'C11 pausa detiene al operador', async () => {
    await e.exito(e.v1, 'pausar', [], e.seguridad);
    await e.rechazo(e.v1, 'registrar', [referencia('PAUSA'), 1], e.operador, 'EnforcedPause');
  });
  caso('contrato', 'C12 operador no puede pausar', async () => e.rechazo(e.v1, 'pausar', [], e.operador, 'AccessControlUnauthorizedAccount').then(() => undefined));
  caso('contrato', 'C13 inicialización única y bloqueo de la implementación', async () => {
    const args = [...e.direcciones.slice(0, 4), p.limiteOperacion, p.limiteDiario];
    await e.rechazo(e.v1, 'initialize', args, e.administrador, 'InvalidInitialization');
    await e.rechazo(e.implementacionV1, 'initialize', args, e.administrador, 'InvalidInitialization');
  });

  caso('actualizacion', 'U01 almacenamiento conserva el prefijo y añade límite global', async () => {
    assert.equal(e.almacenamiento.compatible, true);
    assert.equal(e.almacenamiento.siguiente.at(-1).label, 'limiteGlobal');
    assert.equal(e.almacenamiento.siguiente.length, e.almacenamiento.original.length + 1);
  });
  caso('actualizacion', 'U02 actualización exige rol y pausa previa', async () => {
    const args = [await e.implementacionV2.getAddress(), '0x'];
    await e.rechazo(e.v1, 'upgradeToAndCall', args, e.operador, 'AccessControlUnauthorizedAccount');
    await e.rechazo(e.v1, 'upgradeToAndCall', args, e.actualizador, 'ExpectedPause');
  });
  caso('actualizacion', 'U03 actualización conserva dirección código del proxy estado y roles', async () => {
    await e.prepararAcumulado(); const antes = await e.estado();
    const codigo = await e.rpc('eth_getCode', [e.direccionProxy, 'latest']);
    await e.actualizar({ reanudar: false }); const despues = await e.estado();
    assert.equal(despues.proxy, antes.proxy); assert.equal(despues.total, antes.total);
    assert.equal(despues.limiteOperacion, antes.limiteOperacion); assert.equal(despues.limiteDiario, antes.limiteDiario);
    assert.equal(despues.version, 'V2'); assert.equal(despues.pausado, true);
    assert.notEqual(despues.implementacionSlot, antes.implementacionSlot);
    assert.equal(await e.rpc('eth_getCode', [e.direccionProxy, 'latest']), codigo);
    assert.equal(await e.v2.hasRole(await e.v2.OPERADOR(), e.direcciones[1]), true);
    assert.equal(await e.v2.hasRole(await e.v2.ACTUALIZADOR(), e.direcciones[3]), true);
    assert.equal(await e.v2.referencias(referencia('BASE-1')), true);
    const ultimo = await e.rpc('eth_getBlockByNumber', ['latest', false]);
    assert.equal(await e.v2.procesadoPorDia(BigInt(ultimo.timestamp) / 86400n), BigInt(p.primera + p.segunda));
    return { antes, despues };
  });
  caso('actualizacion', 'U04 configuración global no puede quedar bajo el acumulado', async () => {
    await e.prepararAcumulado(); await e.actualizar({ configurar: false, reanudar: false });
    await e.rechazo(e.v2, 'initializeV2', [p.primera + p.segunda - 1], e.administrador, 'ConfiguracionInvalida');
  });
  caso('actualizacion', 'U05 V2 sin configurar rechaza operaciones', async () => {
    await e.actualizar({ configurar: false });
    await e.rechazo(e.v2, 'registrar', [referencia('SIN-CONFIG'), 1], e.operador, 'ConfiguracionV2Pendiente');
  });
  caso('actualizacion', 'U06 exceso global rechazado después del cambio de día', async () => {
    await e.prepararAcumulado(); await e.actualizar(); await e.diaSiguiente();
    await e.rechazo(e.v2, 'registrar', [referencia('GLOBAL-EXCESO'), p.intentoGlobal], e.operador, 'LimiteGlobalExcedido');
  });
  caso('actualizacion', 'U07 operación legítima de V2 aceptada', async () => {
    await e.prepararAcumulado(); await e.actualizar(); await e.diaSiguiente();
    await operar('V2-OK', p.aceptadaV2);
    assert.equal(await e.v2.totalProcesado(), BigInt(p.primera + p.segunda + p.aceptadaV2));
  });
  caso('actualizacion', 'U08 frontera global exacta y siguiente unidad', async () => {
    await e.prepararAcumulado(); await e.actualizar(); await e.diaSiguiente();
    await operar('V2-1', p.aceptadaV2); await operar('V2-2', p.fronteraGlobal);
    assert.equal(await e.v2.totalProcesado(), BigInt(p.limiteGlobal));
    await e.rechazo(e.v2, 'registrar', [referencia('GLOBAL-MAS-UNO'), 1], e.operador, 'LimiteGlobalExcedido');
  });
  caso('actualizacion', 'U09 V2 conserva controles unitarios diarios y de pausa', async () => {
    await e.actualizar();
    await e.rechazo(e.v2, 'registrar', [referencia('V2-UNITARIO'), p.limiteOperacion + 1], e.operador, 'LimiteUnitarioExcedido');
    await operar('V2-DIA-1', p.limiteOperacion); await operar('V2-DIA-2', p.limiteDiario - p.limiteOperacion);
    await e.rechazo(e.v2, 'registrar', [referencia('V2-DIA-3'), 1], e.operador, 'LimiteDiarioExcedido');
    await e.exito(e.v2, 'pausar', [], e.seguridad);
    await e.rechazo(e.v2, 'registrar', [referencia('V2-PAUSA'), 1], e.operador, 'EnforcedPause');
  });
  assert.equal(casos.length, 40);
  return casos;
}
