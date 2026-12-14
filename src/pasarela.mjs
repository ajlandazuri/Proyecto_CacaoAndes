/** Pasarela de consulta local con cuerpo acotado y límite de solicitudes. */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';

const CONSULTAS = new Set(['eth_chainId', 'eth_blockNumber', 'eth_call', 'eth_getTransactionReceipt']);
export async function iniciarPasarela(rpc, autorizarRPC, { maxSolicitudes = 8 } = {}) {
  const politica = { token: randomBytes(32).toString('base64url'), origen: 'https://campus.aula', metodos: [...CONSULTAS] };
  let contador = 0;
  const responder = (res, codigo, objeto) => {
    res.writeHead(codigo, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(objeto));
  };
  const servidor = createServer(async (req, res) => {
    if (req.method !== 'POST') { responder(res, 405, { error: 'Solo POST.' }); return; }
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) { responder(res, 415, { error: 'Use application/json.' }); return; }
    const partes = []; let bytes = 0;
    try {
      for await (const parte of req) {
        bytes += parte.length;
        if (bytes > 2048) { responder(res, 413, { error: 'Cuerpo demasiado grande.' }); return; }
        partes.push(parte);
      }
      let solicitud;
      try { solicitud = JSON.parse(Buffer.concat(partes).toString('utf8')); }
      catch { responder(res, 400, { error: 'JSON inválido.' }); return; }
      if (!solicitud || Array.isArray(solicitud) || solicitud.jsonrpc !== '2.0'
        || !Object.hasOwn(solicitud, 'id') || typeof solicitud.method !== 'string' || !Array.isArray(solicitud.params)) {
        responder(res, 400, { error: 'Solicitud JSON-RPC no admitida.' }); return;
      }
      const decision = autorizarRPC({ autorizacion: req.headers.authorization, origen: req.headers.origin, metodo: solicitud.method }, politica);
      if (!decision.permitido) { responder(res, decision.codigo, { error: 'Solicitud no autorizada.' }); return; }
      // Techo independiente: nunca reenviar métodos de escritura o administración.
      if (!CONSULTAS.has(solicitud.method)) { responder(res, 403, { error: 'Método fuera del alcance de la pasarela.' }); return; }
      if (++contador > maxSolicitudes) { responder(res, 429, { error: 'Límite de la sesión alcanzado.' }); return; }
      try {
        const result = await rpc(solicitud.method, solicitud.params);
        responder(res, 200, { jsonrpc: '2.0', id: solicitud.id, result });
      } catch { responder(res, 200, { jsonrpc: '2.0', id: solicitud.id, error: { code: -32602, message: 'Consulta no ejecutada.' } }); }
    } catch (error) {
      responder(res, error.message.startsWith('PENDIENTE:') ? 503 : 500, { error: error.message.startsWith('PENDIENTE:') ? error.message : 'Error de procesamiento.' });
    }
  });
  servidor.requestTimeout = 5000;
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${servidor.address().port}`, politica,
    async cerrar() { servidor.closeAllConnections(); await new Promise(resolve => servidor.close(resolve)); } };
}

export async function consultar(pasarela, { metodo = 'eth_chainId', params = [], token, origen } = {}) {
  const respuesta = await fetch(pasarela.url, {
    method: 'POST', signal: AbortSignal.timeout(5000),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token ?? pasarela.politica.token}`, origin: origen ?? pasarela.politica.origen },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: metodo, params }),
  });
  const cuerpo = await respuesta.json();
  if (respuesta.status === 503 && String(cuerpo.error).startsWith('PENDIENTE:')) throw new Error(cuerpo.error);
  return { codigo: respuesta.status, cuerpo };
}
