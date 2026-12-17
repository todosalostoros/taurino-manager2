# Auditoría de v0.9 y primer corte de v0.10

Base de revisión en develop, commit 954c4a3. El HTML mezclaba CSS, datos, pantallas y sucesivas definiciones de las mismas funciones. Por ejemplo, la última versión de play sustituía a dos implementaciones anteriores. Se extrajeron los datos sin cambiar IDs ni valores y se eliminaron implementaciones desplazadas. El coste de la planificación inicial de San Isidro con 10 M€ sigue siendo 9.147.607 € en Chromium.

## Dónde intervenir

- `tools/build.py` fija el orden de concatenación y verifica IDs. La plantilla y los estilos viven en `src/shell.html` y `src/style.css`. El HTML generado se versiona junto con las fuentes. No editarlo a mano.
- `data/market.json` y `data/calendar.json` son fotografías documentales de v0.9. Las partidas no escriben ahí. El importador privado se describe en [data/README.md](data/README.md).
- `season.js`, `schedule.js`, `calendar.js` y `circuit.js` gestionan temporada, calendario y rivales. `contracts.js`, `fees.js`, `demand.js`, `fair.js` y `settlement.js` resuelven contratación, previsión, firma conjunta y liquidación. El estado S conserva cuentas locales y mercados comunes.
- `desk.js` y `settings.js` contienen la interfaz principal. `legacy.js` conserva funciones compartidas, pantallas y controles de v0.9. Sigue habiendo ámbito clásico compartido para los manejadores HTML, extensiones del editor y acoplamiento con renderizado en el motor. La separación es gradual.
- `storage.js` y `boot.js` comparten migración y validación. La clave histórica taurino-manager-08 queda de solo lectura. Se usa si aún no hay copia en taurino-manager-dev-010. La migración se realiza en memoria sobre JSON recién leído. Los archivos importados tampoco se sobrescriben. El esquema 8 admite entrada v7, inicializa diario y borradores ausentes y conserva contratos sin recalcular. Exportar antes de probar, pues v0.9 no lee v8. El archivo de temporadas futuras incluye el diario y la cola rival. No se reconstruyen diarios perdidos.

## Correcciones y riesgos abiertos

La entrada manual de extraordinarios aceptaba fechas que JavaScript normaliza al mes siguiente. Ahora debe coincidir la fecha ISO de ida y vuelta. El cálculo de resultados aplicaba el primer hierro a todo el cartel mientras el escalafón repartía los resultados por lotes. Ambos recorren ahora el mismo orden. El cierre anual antes guardaba una instantánea intermedia y borraba el diario. Ahora archiva y limpia antes de guardar. La importación rechaza, entre otros casos, contratos ausentes en fechas firmadas y fechas duplicadas. Un fallo de almacenamiento avisa para exportar.

Las pruebas cubren firma atómica, celebración única, inventario, tesorería, archivo, vistas, migración y competición con resultados controlados. La referencia de coste detecta cambios de equilibrio y debe revisarse con el director al recalibrar. Falta contrastar los libros privados, ampliar la muestra de carreras y comprobar otros navegadores. Sin cambios en el modelo de gastos ni en la política de aceptación de leyendas de v0.9.

## Regresión de cinco temporadas

Ejecutar `python tools/career.py` desde la raíz después de instalar las dependencias de desarrollo y Chromium. GitHub Actions lo ejecuta tras verificar el HTML y la batería de pruebas. El flujo solo tiene acceso de lectura. El script usa el HTML compilado, una semilla fija 2027, presupuestos iniciales por defecto y el asistente de borradores por orden de plaza. Firma cada conjunto completo disponible, liquida cronológicamente y avanza al 31 de diciembre. Rechaza dobles compromisos, inventario negativo, fallos de guardado y saldos incoherentes. Al terminar recarga 2031 con cuatro temporadas archivadas. El [registro por plaza](career-2027-2031.json) contiene costes, resultado, retorno, caja y volumen de la partida.

| Año | Propios celebrados / previstos | Rivales celebrados / sin cartel | Compromisos | Toros libres | Novillos libres | Resultado propio € | Retorno |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2027 | 65 / 66 | 651 / 84 | 2148 | 853 | 199 | 12.747.412 | 127,74 % |
| 2028 | 68 / 69 | 656 / 79 | 2172 | 805 | 199 | 17.621.496 | 116,99 % |
| 2029 | 68 / 69 | 656 / 79 | 2172 | 805 | 199 | 19.275.114 | 126,82 % |
| 2030 | 69 / 70 | 655 / 80 | 2172 | 799 | 205 | 18.172.342 | 119,22 % |
| 2031 | 69 / 70 | 650 / 85 | 2157 | 823 | 211 | 17.698.539 | 119,55 % |

Cada compromiso cuenta una contratación profesional en una fecha, incluida la competencia. El ganado refleja reses libres al cierre en todo el mercado. El retorno es el resultado conjunto de las cinco plazas dividido por el coste de sus carteles. Los agregados esconden diferencias importantes. Por ejemplo, en 2027 Las Ventas obtuvo un 132,06 % y Cenicientos perdió un 2,91 %. La rentabilidad elevada y las 407 fechas rivales sin cartel justifican revisar el equilibrio más adelante. Es una trayectoria repetida con la misma semilla, no una estimación estadística.

## Límites de la validación

El control reconstruye la cuenta de cada plaza desde el capital inicial y los resultados archivados. Comprueba contratación e inventario por temporada y contrasta el importe con los honorarios firmados y la tarifa de ganado de esta versión. No recalcula cachés según la cotización actual. Un cambio futuro de tarifa ganadera o de datos usados para calcularla requerirá conservar su versión histórica. Los controles comprueban coherencia interna, sin autenticar el origen del JSON. El espacio de almacenamiento depende del navegador y lo comparten ambas versiones en un mismo origen. Una cuota agotada puede impedir guardar la copia de desarrollo, sin borrar la estable.
