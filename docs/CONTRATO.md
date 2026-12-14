# Contrato de la actividad de la semana 2

Autor: Iván Reyes.

## Tareas JavaScript

### Tarea 1 analizarRiesgos

`analizarRiesgos(escenario)` devuelve un arreglo ordenado de códigos. Los datos iniciales están en `datos/escenarios.json`.

- `POW_MAYORITARIO`: solo si `modelo === 'PoW'`, la suma total es positiva y un mismo operador concentra estrictamente más del 50 % del peso. Agrupe el peso de sus identidades antes de calcularlo.
- `IDENTIDADES_CONCENTRADAS`: existen varias identidades de validador y todas se atribuyen al mismo operador.
- `PARES_SIN_DIVERSIDAD`: hay menos de dos proveedores diferentes entre los pares.
- `CONFIRMACION_INSUFICIENTE`: las confirmaciones observadas son menores a las exigidas por la política preparada.

Los códigos son indicadores analíticos del caso. Una lista vacía no prueba seguridad; el umbral PoW no describe a la EVM local, una red permisionada o un protocolo PoS. Los datos de propietario y proveedor se reciben como supuestos de entrada.

### Tarea 2 autorizarRPC

`autorizarRPC(solicitud, politica)` recibe `autorizacion`, `origen`, `metodo` y una política con `token`, `origen`, `metodos`. Compruebe en este orden:

1. Credencial exactamente igual a `Bearer ${politica.token}`: error 401 si no coincide. Utilice `timingSafeEqual` comprobando primero que ambas longitudes coinciden.
2. Origen exactamente igual al admitido: error 403.
3. Método incluido en la lista permitida: error 403.

Retorne `{ permitido: true, codigo: 200 }` cuando se cumplan las tres condiciones, o `{ permitido: false, codigo: 401|403 }` según el caso. El origen no sustituye la credencial.

La pasarela preparada valida HTTP y JSON, restringe cuerpo a 2.048 bytes, limita consultas por sesión y aplica un techo fijo de métodos de lectura. El ejercicio no implementa TLS, identidad empresarial ni limitación distribuida. No se inicia el servicio inseguro descrito en el inventario.

### Tarea 3 validarDependencia

`validarDependencia(mensaje, politica)` devuelve un booleano. Acepte solo si:

- `redOrigen` coincide y `pruebaValida` es exactamente `true`.
- `nonce` es entero seguro y mayor al `ultimoNonce` recibido.
- `edadSegundos` es entero seguro entre cero y `maxEdadSegundos`, inclusive.
- `fuentes` es un arreglo con al menos dos identificadores distintos y todos pertenecen a `fuentesPermitidas`.

`pruebaValida` es un dato preparado, no una verificación de prueba criptográfica. La función no persiste el nonce; el informe debe indicar cómo conservarlo y relacionarlo con la ejecución en una arquitectura real. Tampoco demuestra independencia entre fuentes que lleven nombres diferentes.

## Tareas Solidity

### Tarea 4 validarOperacion

En `ReglasOperativas.sol`, implemente tres condiciones en este orden: referencia distinta de `bytes32(0)`, cantidad mayor que cero y cantidad menor o igual al límite. Use los errores `ReferenciaVacia`, `CantidadCero` y `LimiteUnitarioExcedido`.

### Tarea 5 registrar

En `RegistroV1.sol`, mantenga `external onlyRole(OPERADOR) whenNotPaused`. Aplique la biblioteca; rechace referencias repetidas; calcule el día como `block.timestamp / 1 days`; compruebe `procesadoPorDia[dia] + cantidad <= limiteDiario`; invoque `_comprobarLimiteExtra(cantidad)`; marque la referencia; actualice total y acumulado diario; y emita `OperacionRegistrada` con referencia, emisor, cantidad, total y día.

Use los errores `ReferenciaRepetida` y `LimiteDiarioExcedido`. El orden permite que una reversión deshaga las escrituras y los logs de la operación. No se implementa una ventana móvil de 24 horas ni transferencias de activos.

### Tarea 6 autorizar la actualización

En `_authorizeUpgrade` compruebe `_checkRole(ACTUALIZADOR)` y después `_requirePaused()`. El rol se valida primero para obtener el rechazo previsto al invocar desde una cuenta no autorizada. No cambie la herencia UUPS ni escriba directamente el slot de implementación.

### Tarea 7 control adicional de V2

En `_comprobarLimiteExtra`, rechace `limiteGlobal == 0` con `ConfiguracionV2Pendiente`, y `totalProcesado + cantidad > limiteGlobal` con `LimiteGlobalExcedido`. Conserve las variables de V1 y añada el nuevo campo al final.

## Componentes preparados

El inicializador de V1 distribuye cuatro roles entre cuentas diferentes y se invoca en el constructor del proxy. Las implementaciones bloquean inicialización directa. V2 se configura mediante `initializeV2`, por el administrador y durante pausa. El cambio de implementación requiere una operación del actualizador, y seguridad reanuda el servicio. La EVM local usa cuentas temporales y chainId 31337.

Los ocho tests base deben aprobarse desde el inicio. El autónomo entrega 6 comprobaciones del caso correctas y 34 pendientes. La meta es completar 40 comprobaciones del caso y 48 pruebas automáticas. Las referencias de configuración y los datos no se modifican para forzar resultados.

## Lectura de recibos y almacenamiento

El laboratorio usa `eth_call` para consultas y simulaciones previas, y transacciones con gas explícito para comprobar efectos y reversiones. Un recibo exitoso tiene status 1; una transacción revertida incluida tiene status 0, consume gas y no conserva los logs de esa operación. El gas mide ejecución local y no se convierte a dinero.

Los snapshots aíslan las pruebas y después se revierten. Los recibos de `demostracion.json` pertenecen a un recorrido posterior de una misma sesión. Al cerrar el proceso se elimina la cadena en memoria. Las direcciones y los hashes cambian entre ejecuciones.

La comparación de layouts comprueba que el prefijo de variables del caso conserve etiqueta, slot, offset y tipo. Se combina con regresión de roles, referencias, cantidades y pausa. No equivale a una revisión completa de seguridad de un upgrade o de todas las estructuras namespaced de las bibliotecas.

## Límites del modelo

La ejecución EVM no prueba consenso, independencia de operadores o finalidad pública. El registro por roles no implementa multifirma ni timelock; el administrador conserva capacidad de gestionar permisos. Los escenarios de red y dependencias sirven para aplicar criterios de confianza y reconocer lo que exigiría una implementación real.
