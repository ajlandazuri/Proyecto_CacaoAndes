import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import solc from 'solc';
import { compilar, compararAlmacenamiento } from '../src/compilar.mjs';
import { iniciarPasarela } from '../src/pasarela.mjs';
const artefactos = compilar({ guardar: false });
const g = await iniciarPasarela(async () => '0x7a69', () => ({ permitido: true, codigo: 200 }));
after(async () => g.cerrar());
const post = cuerpo => fetch(g.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo });

test('B01 versión fijada del compilador', () => assert.ok(solc.version().startsWith('0.8.30+')));
test('B02 los contratos producen bytecode y ABI', () => {
  for (const nombre of ['RegistroV1', 'RegistroV2', 'ProxyRegistro']) {
    assert.ok(artefactos[nombre].bytecode.length > 10); assert.ok(artefactos[nombre].abi.length > 0);
  }
});
test('B03 el cambio de versión conserva el prefijo del storage del caso', () => assert.equal(compararAlmacenamiento(artefactos.RegistroV1, artefactos.RegistroV2).compatible, true));
test('B04 la pasarela está ligada a loopback y puerto asignado', () => assert.match(g.url, /^http:\/\/127\.0\.0\.1:\d+$/));
test('B05 GET se rechaza antes del procesamiento', async () => assert.equal((await fetch(g.url)).status, 405));
test('B06 cuerpos superiores a 2048 bytes se rechazan', async () => assert.equal((await post('x'.repeat(2049))).status, 413));
test('B07 JSON mal formado se rechaza', async () => assert.equal((await post('{')).status, 400));
test('B08 solicitudes por lotes se rechazan', async () => assert.equal((await post('[]')).status, 400));
