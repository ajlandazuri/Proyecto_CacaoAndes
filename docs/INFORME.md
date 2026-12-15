# Protección de interfaces y actualización del registro de CacaoAndes

**Universidad Internacional del Ecuador · Maestría en Ciberseguridad**\
Asignatura: Seguridad Blockchain y Smart Contracts · Semana 2\
Estudiantes: Andy Landázuri, Leonardo Mafla y Luis Rimacuna · Docente: Iván Reyes\
Fecha: 15 de diciembre de 2026 · Node.js: 24.24.0 · Revisión técnica: `b275970`

**Decisión del informe.** Continuar el piloto interno con datos de demostración. Antes de operar con autorizaciones de despacho reales, el comité debe aprobar el gobierno de la actualización, verificar las identidades que participan y exigir evidencia del origen de los datos externos.

## 1. Arquitectura y aplicación de las siete tareas

CacaoAndes coordina despachos entre productor, cooperativa, transportista y exportador. La semana anterior estudió la integridad y trazabilidad del registro. Esta práctica independiente aborda quién puede consultar, quién puede registrar y cómo se conserva el estado cuando cambia la lógica. Los límites se expresan en sacos autorizados de demostración y las operaciones carecen de efectos sobre activos.

La aplicación dirige sus consultas HTTP a una pasarela JSON-RPC local. La pasarela aplica la política antes de reenviar consultas a una EVM Hardhat en memoria (chain ID 31337). Las escrituras del laboratorio siguen un canal separado: el firmante presenta una transacción al proxy ERC-1967 y la implementación V1 o V2 aplica las reglas de operación mediante UUPS. La validación de mensajes externos se comprueba como una política JavaScript independiente y queda pendiente su integración con la autorización de despachos.

Cuatro cuentas distintas representan al administrador, operador, responsable de seguridad y actualizador. Una quinta cuenta externa comprueba el rechazo de acceso. La asignación simulada demuestra separación inicial de permisos. La independencia institucional de los custodios requeriría evidencias adicionales.

| Tarea | Implementación y efecto | Comprobaciones |
|---|---|---|
| 1. Analizar redes | `src/actividad.mjs`, `analizarRiesgos`. Agrupa el peso por operador y evalúa confirmaciones y diversidad de validadores y pares. | R01–R04 |
| 2. Autorizar RPC | `src/actividad.mjs`, `autorizarRPC`. Comprueba credencial, origen exacto y método permitido en ese orden. | P01–P04, H01–H04 |
| 3. Validar mensajes externos | `src/actividad.mjs`, `validarDependencia`. Comprueba dominio, prueba preparada, nonce, edad y fuentes. | D01–D06 |
| 4. Validar una operación | `ReglasOperativas.sol`, `validarOperacion`. Rechaza referencia vacía, cantidad cero y exceso unitario en ese orden. | C04–C07 |
| 5. Registrar en V1 | `RegistroV1.sol`, `registrar`. Comprueba referencia única y topes antes de actualizar acumulados y emitir el evento. | C01–C13 |
| 6. Autorizar el cambio | `RegistroV1.sol`, `_authorizeUpgrade`. Exige el rol de actualizador y comprueba que el registro esté pausado. | U02, U03 |
| 7. Aplicar el tope global | `RegistroV2.sol`, `_comprobarLimiteExtra`. Rechaza operaciones hasta configurar V2 y bloquea el exceso global. | U04–U09 |

## 2. Decisiones de red, RPC y dependencias

**Red y confianza.** En el escenario elevado, A controla 30 + 25 de 100 unidades de cómputo, los tres validadores se atribuyen a A, los dos pares comparten proveedor y se observa una confirmación de tres requeridas. R01 produce los cuatro indicadores. En el escenario mitigado, el peso se reparte 40/35/25, hay tres operadores y dos proveedores y se observan 3/3 confirmaciones. R02 devuelve una lista vacía. R03 descarta el indicador PoW en el modelo permisionado y R04 verifica la frontera de 50 % exacto. Agrupar el recurso por propietario evita que varias identidades aparenten repartir influencia. En PoS y redes permisionadas corresponde analizar stake, derechos de voto y reglas de finalidad del protocolo.

La multiplicación de identidades con un custodio común puede favorecer Sybil. La dependencia de un proveedor facilita el aislamiento de la vista del nodo, una condición asociada a eclipse. Aceptar con 1/3 confirmaciones adelanta la decisión sobre una historia que todavía podría reorganizarse. Los escenarios solo describen señales bajo supuestos preparados. Para verificar independencia se necesitan identidades y custodios acreditados, inventario de ubicaciones y proveedores, conexiones observadas y evidencia de finalidad que corresponda al protocolo. Una lista vacía expresa que los cuatro criterios evaluados quedaron dentro de la política.

**RPC de solo consulta.** El inventario inicial describe `0.0.0.0`, con métodos de escritura y administración, sin autenticación ni límites de cuerpo o consumo. La pasarela de la práctica enlaza `127.0.0.1`, admite cuatro métodos de lectura (`eth_chainId`, `eth_blockNumber`, `eth_call`, `eth_getTransactionReceipt`), exige una credencial Bearer y valida el origen. La política limita el cuerpo a 2.048 bytes y a ocho consultas admitidas por sesión por defecto. H03 reduce el cupo de prueba a dos y comprueba que la tercera solicitud devuelve HTTP 429. El escenario de exposición se analiza a partir del inventario. Las pruebas HTTP usan la pasarela local.

La credencial acredita posesión del token. El origen limita qué origen declarado admite la aplicación, pero un cliente no navegador puede construir ese encabezado. La lista permitida evita reenviar operaciones de escritura o administración y la pasarela aplica un segundo control con su propia lista de lectura. Se compara la credencial con `timingSafeEqual` después de comprobar la longitud. La opción de usar solo origen deja las consultas sin autenticar. Una cuota local controla el consumo de la sesión, con alcance limitado frente a varias instancias o solicitudes costosas. La operación empresarial exigiría transporte cifrado, identidad de cliente, rotación, cuotas compartidas y límites de tiempo y costo de consulta.

**Dependencias.** La política acepta únicamente el dominio autorizado, `pruebaValida === true`, nonce entero seguro superior al último, edad entre 0 y 60 segundos inclusive y dos o más fuentes distintas de la lista permitida, sin duplicados. D01 acepta nonce 11 frente a 10 y edad de 10 s. D02–D06 rechazan prueba inválida, dominio distinto, repetición, vencimiento y fuentes duplicadas o desconocidas. Confiar en una única fuente reduciría la coordinación a costa de concentrar la decisión. Identificadores distintos pueden compartir el mismo custodio o infraestructura.

En producción, los emisores autorizados aportarían evidencia autenticada. Un verificador del dominio de destino validaría la prueba o firmas frente a identidades registradas, un criterio de finalidad y un número mínimo de fuentes independientes. El mensaje debe vincular origen y destino, identificador del emisor, referencia de despacho, cantidad, nonce y vencimiento. El contrato destinatario o un registro transaccional autorizado conservaría el último nonce por dominio y emisor, y verificaría y consumiría ese nonce al aplicar el despacho en la misma transacción. Así se evita la doble ejecución entre procesos concurrentes. El booleano del caso y las dos etiquetas de fuente solo modelan esas condiciones.

## 3. Evidencia de ejecución, gas y fronteras

El diagnóstico compiló con Solidity 0.8.30 y objetivo EVM Shanghai. La base inicial pasó 8/8 pruebas. La versión entregada obtuvo 40/40 comprobaciones del caso (red 4/4, RPC 8/8, dependencias 6/6, contrato 13/13 y actualización 9/9) y 48/48 pruebas automáticas, incluidas las ocho de base. Cada comprobación se aísla con un snapshot. Los cuatro JSON provienen de la misma ejecución completa y los recibos corresponden al recorrido posterior continuo.

Una consulta `view` por `eth_call` ejecuta una lectura sin incluir una transacción, sin recibo y sin gas cobrado al remitente. C02 comprobó que bloque y acumulado quedaron iguales. Para un rechazo, el laboratorio primero simula la llamada con `staticCall` para identificar el error Solidity y después envía la transacción con gas explícito. Los recibos de fallo tienen `status = 0`, consumen gas y conservan cero logs de la operación. El laboratorio también comprueba que el acumulado queda igual tras el fallo.

| Versión / operación | Total anterior → posterior | Bloque | Status | Gas usado | Logs |
|---|---:|---:|---:|---:|---:|
| V1 acepta 600 | 0 → 600 | 4 | 1 | 105.354 | 1 |
| V1 acepta 700 | 600 → 1.300 | 5 | 1 | 71.154 | 1 |
| V1 rechaza 200, exceso diario | 1.300 → 1.300 | 6 | 0 | 40.430 | 0 |
| V2 rechaza 800, exceso global | 1.300 → 1.300 | 12 | 0 | 44.885 | 0 |
| V2 acepta 600 | 1.300 → 1.900 | 13 | 1 | 90.708 | 1 |
| V2 acepta 100, frontera global | 1.900 → 2.000 | 14 | 1 | 73.596 | 1 |
| V2 rechaza 1, exceso global | 2.000 → 2.000 | 15 | 0 | 44.873 | 0 |

El evento `OperacionRegistrada` identifica referencia, operador, cantidad, acumulado y día UTC. El gas de la tabla corresponde a la sesión archivada y mide trabajo de la EVM. Los recibos de control entre los bloques 7 y 10 registran pausa, upgrade, configuración y reanudación con `status = 1`.

El tope de 800 se puede alcanzar con una solicitud y el de 1.400 con 800 + 600 el mismo día. C06–C10 verifican que 801 o la unidad posterior a 1.400 se rechazan. V2 conserva esas reglas y U09 vuelve a comprobarlas junto con la pausa. El cálculo `block.timestamp / 1 days` usa una clave por día calendario UTC: al pasar de día cambia la clave de consulta, el acumulado histórico de V1 queda registrado y el total global sigue en 1.300. La solicitud de 800 del nuevo día cumple el límite unitario y se rechaza porque llevaría ese total a 2.100. Los dos topes acumulativos cubren riesgos distintos: el diario limita el ritmo y el global contiene la exposición total del piloto. Una ventana móvil limitaría cerca del cambio de día con una contabilidad temporal diferente.

## 4. Actualización y matriz de trazabilidad

U01 y `almacenamiento.json` verifican el prefijo por nombre, slot, offset y tipo. V2 hereda V1 y añade `limiteGlobal` al final. Todos los offsets de esta tabla son cero. Las entradas de los mappings se comprobaron llamando al contrato con sus claves, pues un slot raíz no muestra por sí mismo las entradas.

| Slot | Campo | Tipo | Resultado |
|---|---|---|---|
| 0 | `totalProcesado` | `uint256` | Conservado |
| 1 | `limitePorOperacion` | `uint256` | Conservado |
| 2 | `limiteDiario` | `uint256` | Conservado |
| 3 | `procesadoPorDia` | `mapping(uint256 => uint256)` | Conservado |
| 4 | `referencias` | `mapping(bytes32 => bool)` | Conservado |
| 5 | `limiteGlobal` | `uint256` | Añadido en V2 |

`demostracion.json` muestra la misma dirección y el mismo hash de bytecode del proxy a ambos lados del cambio. El slot de implementación ERC-1967 apunta a un contrato distinto después del upgrade. El proxy delega la ejecución y retiene el almacenamiento: conservar su dirección facilita la continuidad, y comprobar el prefijo y los valores confirma la preservación del estado observado. En las dos lecturas del recorrido, total y acumulado del día UTC 20738 siguen en 1.300, los límites heredados siguen en 800 y 1.400, las cuatro asignaciones se mantienen y la cuenta externa carece de esos roles. `DEMO-1` y `DEMO-2` conservan su marca. `DEMO-DIA` sigue sin marcarse.

U03 consulta el estado mientras continúa la pausa. En el recorrido final, el estado posterior se registra después de reanudar, por eso ambos extremos del recorrido muestran `pausado: false`. El recibo del bloque 7 y la prueba U03 documentan la pausa intermedia. El slot 5 queda en `0x07d0` (2.000) después de configurar. La comparación de prefijo se limita a las variables de este ejercicio. Combina ese control con lecturas funcionales de roles y pausa, cuya representación usa almacenamiento de bibliotecas heredadas.

| Requisito / capa | Caso favorable observado | Caso negativo observado | Archivo de comprobación |
|---|---|---|---|
| Riesgo de red | R02, sin indicadores | R01, cuatro alertas | `resultados.json` |
| Autorización y consumo RPC | H01 y H04, HTTP 200 | H02, 401. P03/P04, 403. H03, 429. | `resultados.json` |
| Mensajes externos | D01, aceptación | D02–D06, rechazo | `resultados.json` |
| V1, consultas y límites | C01/C02, evento y lectura. C07/C10, 800 y 1.400. | C03–C06 y C08–C12, rol, datos inválidos, unicidad, exceso o pausa. | `resultados.json`, `recibos.json` |
| Cambio de versión | U01/U03, prefijo y estado conservados | U02, cuenta o estado inválido. U04/U05, configuración inválida o ausente. | `almacenamiento.json`, `demostracion.json`, `resultados.json` |
| Regresión y límite global | U07/U08, 1.900 y 2.000 | U06/U08/U09, exceso global y controles heredados | `resultados.json`, `demostracion.json`, `recibos.json` |

## 5. Procedimiento de cambio y criterios de detención

| Paso | Responsable | Verificación requerida |
|---|---|---|
| 1. Preparar y revisar | Desarrollo y revisor independiente | Registrar el commit, revisar el diff y las versiones fijadas, reproducir compilación y regresión. Comparar el layout y verificar los invariantes de roles, referencias, límites y acumulados. |
| 2. Aprobar | Comité del consorcio | Autorizar la ventana, el proxy, el hash del código, la dirección de implementación y el tope global. Registrar evidencia y responsables, incluido quién decide detener. |
| 3. Pausar y levantar línea base | Seguridad y operación | Confirmar `paused()` y el recibo. Registrar slot de implementación, código del proxy, roles, referencias, topes y cantidades. Comunicar el inicio de la ventana. |
| 4. Cambiar implementación | Actualizador | Ejecutar `upgradeToAndCall` con el candidato aprobado y comprobar recibo, versión y slot. Confirmar que el proxy permanece pausado y el estado coincide con la línea base. |
| 5. Configurar | Administrador | Ejecutar `initializeV2(2000)` durante la pausa. Leer el tope, confirmar que cubre el acumulado y verificar el recibo. La configuración es de una sola ejecución para V2. |
| 6. Reanudar y validar | Seguridad y operación | Obtener conformidad sobre estado y configuración. Reanudar con seguridad, comprobar el recibo y hacer una consulta de control. Las pruebas con escrituras y fronteras se ensayan en una réplica antes del cambio. |

Una divergencia de layout, hash, roles, referencias, cantidades, versión o límites detiene el cambio. Si la actualización o configuración falla durante la ventana, seguridad mantiene la pausa y el comité decide entre corregir o evaluar otra implementación. U05 muestra que V2 rechaza operaciones con límite global sin configurar incluso si se reanuda prematuramente. La pausa previa evita escrituras durante la migración a cambio de una interrupción anunciada. Un contrato nuevo con migración de datos exigiría reconstruir referencias, mover integraciones y conciliar el historial. Una sustitución posterior de implementación requiere revisión propia. Volver a V1 quitaría la aplicación del tope global y podría incumplir la política aprobada aunque el estado almacenado siguiera disponible.

El operador registra, seguridad pausa y reanuda, el actualizador cambia la lógica, y el administrador configura y gestiona roles. Concentrar todo en una cuenta simplificaría la operación, con una única identidad capaz de combinar poderes. Aquí el administrador conserva capacidad de conceder o revocar roles y puede recomponer la separación inicial. La aprobación del comité es una condición operativa externa al contrato.

## 6. Reflexión y recomendación

Las pruebas respaldan el funcionamiento de las reglas bajo entradas y fronteras definidas. Una EVM en memoria acredita la ejecución local de bytecode. Evaluar una red desplegada exige evidencias de su consenso, finalidad, identidad y operación. Las pruebas cubren las variables de negocio del ejercicio y varios efectos observables de las bibliotecas. Una autorización empresarial requiere una revisión independiente del código, almacenamiento heredado, custodia de claves e infraestructura. La política RPC de laboratorio y las dependencias modeladas también necesitan verificación contra componentes reales.

**Recomendación al comité.** Continuar el piloto interno y condicionar la liberación empresarial a estas dos mejoras:

1. **Gobierno del registro con multifirma y demora.** El comité debe distribuir la custodia entre organizaciones y someter cambios de implementación y administración de roles a aprobaciones plurales. Una demora publicada para el cambio ordinario permitiría revisar hash, configuración y destino. Seguridad conservaría el mecanismo de pausa de emergencia. Evidencia de partida: U02 limita el cambio por rol y pausa, y la demostración acredita las cuatro asignaciones. Criterio de aceptación: un firmante solo queda impedido de aprobar la actualización y un cambio autorizado queda bloqueado hasta vencer la demora registrada.
2. **Autenticidad de entradas externas y consumo atómico del nonce.** El equipo de integración debe certificar custodia e independencia de las fuentes, verificar evidencia autenticada del dominio de origen y vincularla al despacho autorizado. El contrato destinatario debe consumir el nonce con la operación. Evidencia de partida: D01–D06 cubren reglas de entrada con prueba preparada y nonce recibido. Criterio de aceptación: con verificación real, cambiar destino, referencia o cantidad invalida el mensaje, y dos ejecuciones con el mismo nonce pueden producir como máximo un despacho aceptado.

### Fuentes de trabajo

- Reyes, I. (2026). *Protección de interfaces y actualización del registro de CacaoAndes*. Escenario de estudio de la semana 2, UIDE. [Repositorio base](https://github.com/lobo087/semana2-seguridad-blockchain).
- OpenZeppelin. *Contracts 5.x, Proxy*. [Documentación de ERC1967Proxy y UUPSUpgradeable](https://docs.openzeppelin.com/contracts/5.x/api/proxy).
- Palladino, S., Giordano, F. y Croubois, H. *ERC-1967: Proxy Storage Slots*. [Especificación del slot de implementación](https://eips.ethereum.org/EIPS/eip-1967).
- Grupo 3. [Repositorio consultado como referencia de organización](https://github.com/smafla85/semana2-seguridad-blockchain).
