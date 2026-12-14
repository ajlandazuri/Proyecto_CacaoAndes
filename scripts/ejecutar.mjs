import { mkdirSync, writeFileSync } from 'node:fs';
import * as actividad from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { casosDeActividad } from '../src/casos_prueba.mjs';
import { demostrar } from '../src/demostracion.mjs';

const grupo = process.argv.find(x => x.startsWith('--grupo='))?.split('=')[1];
if (grupo && !['red', 'rpc', 'dependencias', 'contrato', 'actualizacion'].includes(grupo)) throw new Error('Grupo desconocido.');
const salida = new URL('../salidas/', import.meta.url);
mkdirSync(salida, { recursive: true });
const guardar = (nombre, datos) => writeFileSync(new URL(nombre, salida), JSON.stringify(datos, null, 2) + '\n');
const e = await crearEntorno();
try {
  const resultados = [];
  for (const caso of casosDeActividad(actividad, e).filter(x => !grupo || x.grupo === grupo)) {
    try {
      const evidencia = await e.aislar(caso.ejecutar);
      resultados.push({ caso: caso.nombre, grupo: caso.grupo, estado: 'OK', ...(evidencia ? { evidencia } : {}) });
    } catch (error) {
      resultados.push({ caso: caso.nombre, grupo: caso.grupo, estado: error.message.startsWith('PENDIENTE:') ? 'PENDIENTE' : 'ERROR', detalle: error.message });
    }
    console.log(`[${resultados.at(-1).estado}] ${caso.nombre}`);
  }
  const resumen = { caso: e.caso.nombre, total: resultados.length,
    correctas: resultados.filter(x => x.estado === 'OK').length,
    pendientes: resultados.filter(x => x.estado === 'PENDIENTE').length,
    errores: resultados.filter(x => x.estado === 'ERROR').length, resultados,
    alcancePruebas: 'Cada comprobación usa un snapshot que se revierte después; los recibos de la demostración final se guardan por separado.' };
  guardar(grupo ? `resultados-${grupo}.json` : 'resultados.json', resumen);
  guardar('almacenamiento.json', e.almacenamiento);
  console.log(`\nComprobaciones correctas: ${resumen.correctas}/${resumen.total}`);
  if (!grupo && resumen.correctas === resumen.total) {
    const demostracion = await demostrar(e);
    guardar('demostracion.json', demostracion);
    guardar('recibos.json', demostracion.recibos);
    console.log(`Demostración final: versión ${demostracion.final.version}; total ${demostracion.final.total}.`);
  }
  if (resumen.correctas !== resumen.total) process.exitCode = 1;
} finally { await e.cerrar(); }
