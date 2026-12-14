/** Recorrido final sin snapshots: sus recibos pertenecen a la misma sesión local. */
import assert from 'node:assert/strict';
import { keccak256 } from 'ethers';
import { referencia, JSONpublico } from './entorno.mjs';

export async function demostrar(e) {
  const recibos = [];
  const guardar = (etapa, r) => recibos.push({ etapa, ...JSONpublico({ hash: r.hash, bloque: r.blockNumber,
    status: r.status, gasUsado: r.gasUsed, logs: r.logs.map(l => ({ address: l.address, topics: l.topics, data: l.data })) }) });
  const p = e.caso;
  const roles = {
    ADMINISTRADOR: await e.v1.DEFAULT_ADMIN_ROLE(),
    OPERADOR: await e.v1.OPERADOR(),
    SEGURIDAD: await e.v1.SEGURIDAD(),
    ACTUALIZADOR: await e.v1.ACTUALIZADOR(),
  };
  const etiquetas = ['administrador', 'operador', 'seguridad', 'actualizador', 'externo'];
  const referenciasV1 = ['DEMO-1', 'DEMO-2', 'DEMO-DIA'];

  async function observarPersistencia() {
    const bloque = await e.rpc('eth_getBlockByNumber', ['latest', false]);
    const diaUtc = BigInt(bloque.timestamp) / 86400n;
    const asignaciones = {};
    for (const [nombre, rol] of Object.entries(roles)) {
      const permisos = await Promise.all(e.direcciones.map(direccion => e.v1.hasRole(rol, direccion)));
      asignaciones[nombre] = etiquetas.filter((_, indice) => permisos[indice]);
    }
    const referencias = {};
    for (const etiqueta of referenciasV1) {
      referencias[etiqueta] = await e.v1.referencias(referencia(etiqueta));
    }
    return JSONpublico({
      hashCodigoProxy: keccak256(await e.rpc('eth_getCode', [e.direccionProxy, 'latest'])),
      diaUtc,
      acumuladoDia: await e.v1.procesadoPorDia(diaUtc),
      asignaciones,
      referencias,
    });
  }

  guardar('registro V1 primera', await e.exito(e.v1, 'registrar', [referencia('DEMO-1'), p.primera]));
  guardar('registro V1 segunda', await e.exito(e.v1, 'registrar', [referencia('DEMO-2'), p.segunda]));
  guardar('rechazo del exceso diario', await e.rechazo(e.v1, 'registrar', [referencia('DEMO-DIA'), p.intentoDia], e.operador, 'LimiteDiarioExcedido'));
  const antes = { ...await e.estado(), persistencia: await observarPersistencia() };
  assert.deepEqual(antes.persistencia.asignaciones, {
    ADMINISTRADOR: ['administrador'], OPERADOR: ['operador'],
    SEGURIDAD: ['seguridad'], ACTUALIZADOR: ['actualizador'],
  });
  assert.deepEqual(antes.persistencia.referencias, { 'DEMO-1': true, 'DEMO-2': true, 'DEMO-DIA': false });
  const actualizacion = await e.actualizar();
  actualizacion.forEach((r, i) => guardar(['pausa', 'upgrade V2', 'configuración V2', 'reanudar'][i], r));
  const despues = { ...await e.estado(), persistencia: await observarPersistencia() };
  assert.deepEqual(despues.persistencia, antes.persistencia);
  await e.diaSiguiente();
  guardar('rechazo del exceso global', await e.rechazo(e.v2, 'registrar', [referencia('DEMO-GLOBAL'), p.intentoGlobal], e.operador, 'LimiteGlobalExcedido'));
  guardar('registro legítimo V2', await e.exito(e.v2, 'registrar', [referencia('DEMO-3'), p.aceptadaV2]));
  const antesFrontera = await e.estado();
  guardar('frontera global exacta', await e.exito(e.v2, 'registrar', [referencia('DEMO-4'), p.fronteraGlobal]));
  guardar('rechazo después de frontera', await e.rechazo(e.v2, 'registrar', [referencia('DEMO-5'), 1], e.operador, 'LimiteGlobalExcedido'));
  return { caso: p.nombre, chainId: '31337', almacenamiento: e.almacenamiento,
    antesActualizacion: antes, despuesActualizacion: despues, antesFrontera, final: await e.estado(), recibos,
    alcance: 'Ejecución EVM local en memoria. No constituye una prueba de consenso entre organizaciones.' };
}
