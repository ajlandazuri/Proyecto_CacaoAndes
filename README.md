# CacaoAndes · Seguridad Blockchain y Smart Contracts

Laboratorio autónomo de la semana 2. Entrega de Andy Jhoel Landázuri Ruales. Material base de Iván Reyes, [repositorio oficial](https://github.com/lobo087/semana2-seguridad-blockchain).

El registro administra autorizaciones de despacho en una EVM local. La entrega incluye una política de consulta RPC, controles sobre mensajes externos, un registro con roles y topes y una actualización de V1 a V2 con conservación del estado.

**Informe de la actividad** · [Leer en GitHub](docs/INFORME.md) · [Descargar PDF](docs/Informe_CacaoAndes_Semana2.pdf)

## Ejecutar desde la raíz

Use Node.js 24. Para esta entrega se utilizó 24.24.0. La instalación requiere acceso al registro npm. Los pasos siguientes usan compilación y ejecución locales.

```sh
node --version
npm ci --ignore-scripts
node scripts/diagnostico.mjs
node --test test/base.test.mjs
npm run compilar
npm test
node scripts/ejecutar.mjs
```

En PowerShell, si una política impide ejecutar `npm.ps1`, utilice `npm.cmd` en los tres comandos npm. Se esperan 8/8 pruebas base, 48/48 pruebas automáticas y 40/40 comprobaciones del caso. Hardhat 3.0.9, ethers 6.15.0, solc 0.8.30 y OpenZeppelin 5.4.0 se instalan con las versiones fijadas en el lockfile.

### Comprobar una capa

```sh
node scripts/ejecutar.mjs --grupo=red
node scripts/ejecutar.mjs --grupo=rpc
node scripts/ejecutar.mjs --grupo=dependencias
node scripts/ejecutar.mjs --grupo=contrato
node scripts/ejecutar.mjs --grupo=actualizacion
```

Resultado verificado por grupo: 4/4, 8/8, 6/6, 13/13 y 9/9, respectivamente. Ejecute el recorrido completo después de los grupos para generar los cuatro JSON en una misma sesión. Los resultados nuevos se escriben en `salidas/`. Las evidencias entregadas están en `evidencias/`. Las direcciones y hashes de transacción pueden variar entre llamadas. Los casos aislados usan snapshots y los recibos corresponden a la demostración continua.

## Archivos de evaluación

| Archivo o carpeta | Contenido |
|---|---|
| [Informe editable](docs/INFORME.md) y [versión PDF](docs/Informe_CacaoAndes_Semana2.pdf) | Arquitectura, decisiones, resultados, matriz de trazabilidad, procedimiento de cambio y mejoras. |
| [Registro de cambios](docs/CAMBIOS.md) | Cambios sobre el material oficial y verificaciones realizadas. |
| [Contrato de la actividad](docs/CONTRATO.md) | Especificación de las siete tareas. |
| [Rúbrica](docs/Rubrica_institucional.png) | Rúbrica institucional sobre 40 puntos. |
| [Resultados](evidencias/resultados.json) | 40 comprobaciones con su estado y evidencias seleccionadas. |
| [Almacenamiento](evidencias/almacenamiento.json) | Comparación del layout V1/V2. |
| [Demostración](evidencias/demostracion.json) | Estados antes y después del cambio, roles, referencias y totales. |
| [Recibos](evidencias/recibos.json) | 11 transacciones con bloque, hash, status, gas y logs. |
| `contracts/`, `src/`, `datos/`, `test/` | Contratos, lógica JavaScript, datos preparados y pruebas oficiales. |

La demostración autoriza 600 y 700 sacos en V1. El intento de 200 supera el límite diario. V2 conserva los 1.300 registrados y fija un límite global de 2.000. En el día siguiente se rechazan 800, se aceptan 600 y 100, y la unidad adicional vuelve a rechazarse.

La EVM se abre en memoria, las cuentas son temporales y la pasarela se enlaza al loopback. El informe define el alcance de los datos simulados y las condiciones para una operación empresarial.
