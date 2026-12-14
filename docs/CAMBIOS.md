# Registro de modificaciones

Base: revisión `cacc84b` del repositorio oficial de Iván Reyes. Revisión de la implementación: `b275970`.

| Archivo | Cambio | Verificación |
|---|---|---|
| `src/actividad.mjs` | Implementa tres tareas: evaluación de indicadores, autorización RPC y validación de dependencias. | R01–R04, P01–P04, H01–H04 y D01–D06. |
| `contracts/ReglasOperativas.sol` | Valida referencia, cantidad positiva y límite unitario. | C04–C07. |
| `contracts/RegistroV1.sol` | Completa el registro con unicidad, acumulados y evento. Implementa autorización del cambio UUPS con rol y pausa. | C01–C13, U02 y U03. |
| `contracts/RegistroV2.sol` | Activa el control del límite global y el rechazo cuando falta configuración. | U04–U09. |
| `src/demostracion.mjs` | Amplía las lecturas del mismo recorrido con hash del código del proxy, roles de las cinco cuentas, referencias de demostración y acumulado del día. Comprueba que esos valores se conserven al actualizar. | Comparación de `antesActualizacion.persistencia` y `despuesActualizacion.persistencia`. |
| `scripts/diagnostico.mjs` | Actualiza el mensaje final del diagnóstico para indicar cómo verificar la implementación entregada. | Compilación y prefijo compatibles con Node.js 24.24.0. |
| `README.md`, `docs/INFORME.md`, `evidencias/` | Documentan la ejecución y relacionan reglas con pruebas, recibos y observaciones de estado. | 8/8 base, 40/40 comprobaciones, 48/48 automáticas y 11 recibos en la sesión archivada. |

Las siete tareas mantienen firmas, modificadores, variables y orden declarados en la base. Los datos, pruebas, dependencias fijadas, pasarela y configuración de Hardhat provienen del material oficial.
