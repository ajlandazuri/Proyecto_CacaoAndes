import { timingSafeEqual } from 'node:crypto';

export function analizarRiesgos(escenario) {
  const indicadores = [];

  if (escenario.modelo === 'PoW') {
    const pesoPorOperador = new Map();
    let pesoTotal = 0;
    for (const { operador, peso } of escenario.poder) {
      pesoPorOperador.set(operador, (pesoPorOperador.get(operador) ?? 0) + peso);
      pesoTotal += peso;
    }
    if (pesoTotal > 0 && [...pesoPorOperador.values()].some(peso => peso > pesoTotal / 2)) {
      indicadores.push('POW_MAYORITARIO');
    }
  }

  const operadores = new Set(escenario.validadores.map(validador => validador.operador));
  if (escenario.validadores.length > 1 && operadores.size === 1) {
    indicadores.push('IDENTIDADES_CONCENTRADAS');
  }

  const proveedores = new Set(escenario.pares.map(par => par.proveedor));
  if (proveedores.size < 2) {
    indicadores.push('PARES_SIN_DIVERSIDAD');
  }

  if (escenario.confirmaciones < escenario.confirmacionesRequeridas) {
    indicadores.push('CONFIRMACION_INSUFICIENTE');
  }
  return indicadores.sort();
}

export function autorizarRPC(solicitud, politica) {
  if (typeof solicitud.autorizacion !== 'string') {
    return { permitido: false, codigo: 401 };
  }

  const recibida = Buffer.from(solicitud.autorizacion);
  const esperada = Buffer.from(`Bearer ${politica.token}`);
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada)) {
    return { permitido: false, codigo: 401 };
  }

  if (solicitud.origen !== politica.origen || !politica.metodos.includes(solicitud.metodo)) {
    return { permitido: false, codigo: 403 };
  }
  return { permitido: true, codigo: 200 };
}

export function validarDependencia(mensaje, politica) {
  const { redOrigen, pruebaValida, nonce, edadSegundos, fuentes } = mensaje;
  if (redOrigen !== politica.redOrigen || pruebaValida !== true) {
    return false;
  }
  if (!Number.isSafeInteger(nonce) || nonce <= politica.ultimoNonce) {
    return false;
  }
  if (!Number.isSafeInteger(edadSegundos) || edadSegundos < 0 || edadSegundos > politica.maxEdadSegundos) {
    return false;
  }
  if (!Array.isArray(fuentes) || fuentes.length < 2) {
    return false;
  }
  const fuentesUnicas = new Set(fuentes);
  return fuentesUnicas.size === fuentes.length
    && [...fuentesUnicas].every(fuente => politica.fuentesPermitidas.includes(fuente));
}
