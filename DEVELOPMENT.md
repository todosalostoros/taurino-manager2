# Auditoría de v0.9 y primer corte de v0.10

Base de revisión en develop, commit 954c4a3. El HTML mezclaba CSS, datos, pantallas y sucesivas definiciones de las mismas funciones. Por ejemplo, la última versión de play sustituía a dos implementaciones anteriores. Se extrajeron los datos sin cambiar IDs ni valores y se eliminaron implementaciones desplazadas. La actualización documental posterior cambia el coste de los 27 contratos automáticos de 9.147.607 a 9.147.997 €. Sustituir solo el calendario por el anterior en Chromium restableció el coste inicial. Las reservas rivales disponibles al arrancar pasaron de 23 a 39 carteles.

## Dónde intervenir

- `tools/build.py` fija el orden de concatenación y verifica IDs. La plantilla y los estilos viven en `src/shell.html` y `src/style.css`. El HTML generado se versiona junto con las fuentes. No editarlo a mano.
- `data/market.json` y `data/calendar.json` incorporan las correcciones comunicadas por el director sobre la base de v0.9. Las partidas no escriben ahí. El importador privado se describe en [data/README.md](data/README.md).
- `season.js`, `schedule.js`, `calendar.js` y `circuit.js` gestionan temporada, calendario y rivales. `contracts.js`, `fees.js`, `demand.js`, `fair.js` y `settlement.js` resuelven contratación, previsión, firma conjunta y liquidación. El estado S conserva cuentas locales y mercados comunes.
- `desk.js` y `settings.js` contienen la interfaz principal. `legacy.js` conserva funciones compartidas, pantallas y controles de v0.9. Sigue habiendo ámbito clásico compartido para los manejadores HTML, extensiones del editor y acoplamiento con renderizado en el motor. La separación es gradual.
- `storage.js` y `boot.js` comparten migración y validación. La clave histórica taurino-manager-08 queda de solo lectura. Se usa si aún no hay copia en taurino-manager-dev-010. La migración se realiza en memoria sobre JSON recién leído. Los archivos importados tampoco se sobrescriben. El esquema 8 admite entrada v7, inicializa diario y borradores ausentes y conserva contratos sin recalcular. Exportar antes de probar, pues v0.9 no lee v8. El archivo de temporadas futuras incluye el diario y la cola rival. No se reconstruyen diarios perdidos.

## Correcciones y riesgos abiertos

La entrada manual de extraordinarios aceptaba fechas que JavaScript normaliza al mes siguiente. Ahora debe coincidir la fecha ISO de ida y vuelta. El cálculo de resultados aplicaba el primer hierro a todo el cartel mientras el escalafón repartía los resultados por lotes. Ambos recorren ahora el mismo orden. El cierre anual antes guardaba una instantánea intermedia y borraba el diario. Ahora archiva y limpia antes de guardar. La importación rechaza, entre otros casos, contratos ausentes en fechas firmadas y fechas duplicadas. Un fallo de almacenamiento avisa para exportar.

Las pruebas cubren firma atómica, celebración única, inventario, tesorería, archivo, vistas, migración y competición con resultados controlados. La referencia de coste detecta cambios de equilibrio y debe revisarse con el director al recalibrar. Falta contrastar los libros privados, ampliar la muestra de carreras y comprobar otros navegadores. Las alternativas nuevas rigen los carteles futuros. Se permite el orden anterior para los contratos ya firmados sin versión de orden.

## Calendarios y leyendas

El calendario reserva fechas exactas, recurrencias y Pascua. El resto del volumen histórico se distribuye entre días libres de las ventanas, sin repetir fechas ni desbordar sus límites. Madrid conserva la distribución virtual de San Isidro del 8 de mayo al 6 de junio con tres descansos y admite citas en el tramo posterior del 7 al 14 de junio en la temporada completa. El 2 de mayo, Beneficencia, In Memoriam e Hispanidad tienen preferencia dentro del cupo virtual. Las recurrencias semanales se combinan con los ciclos y la Pascua por fecha única.

El catálogo de 29 candidatos apunta a 29 fichas de leyenda, incluida la de Frascuelo. Uceda Leal solo figura en el mercado activo. En legends.js la respuesta a cada cartel es determinista. Las primas se incluyen en el coste y el acuerdo se vincula a fecha, plaza, composición, honorarios y lotes. La firma colectiva también valida el acuerdo. Los asistentes automáticos no negocian en nombre del usuario. Los parámetros de interés y la referencia de rendimiento de las leyendas son ficticios y no representan un escalafón histórico.

## Regresión de cinco temporadas anterior a la corrección de ventanas

La tabla y el JSON registran la referencia de ea617bb, cuando se ocupaban todos los días de feria. La simulación actual se consulta en el registro de GitHub Actions.

Ejecutar `python tools/career.py` desde la raíz después de instalar las dependencias de desarrollo y Chromium. GitHub Actions lo ejecuta tras verificar el HTML y la batería de pruebas. El flujo solo tiene acceso de lectura. El script usa el HTML compilado, una semilla fija 2027, presupuestos iniciales por defecto y el asistente de borradores por orden de plaza. Firma cada conjunto completo disponible, liquida cronológicamente y avanza al 31 de diciembre. Rechaza dobles compromisos, inventario negativo, fallos de guardado y saldos incoherentes. Al terminar recarga 2031 con cuatro temporadas archivadas. El [registro por plaza](career-2027-2031.json) contiene costes, resultado, retorno, caja y volumen de la partida.

| Año | Propios celebrados / previstos | Rivales celebrados / sin cartel | Compromisos | Toros libres | Novillos libres | Resultado propio € | Retorno |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2027 | 82 / 83 | 668 / 105 | 2250 | 643 | 205 | 11.909.125 | 114,14 % |
| 2028 | 84 / 85 | 675 / 97 | 2277 | 631 | 163 | 18.660.082 | 95,31 % |
| 2029 | 85 / 86 | 675 / 98 | 2280 | 625 | 163 | 15.760.612 | 73,88 % |
| 2030 | 85 / 86 | 679 / 94 | 2292 | 601 | 163 | 22.431.883 | 115,97 % |
| 2031 | 85 / 86 | 678 / 95 | 2289 | 607 | 163 | 23.044.563 | 116,79 % |

Cada compromiso cuenta una contratación profesional en una fecha, incluida la competencia. El ganado refleja reses libres al cierre en todo el mercado. El retorno es el resultado conjunto de las cinco plazas dividido por el coste de sus carteles. La rentabilidad y las 489 fechas rivales sin cartel requieren revisar el equilibrio. Es una trayectoria con semilla fija, no una estimación estadística.

## Límites de la validación

El control reconstruye la cuenta de cada plaza desde el capital inicial y los resultados archivados. Comprueba contratación e inventario por temporada y contrasta el importe con los honorarios firmados y la tarifa de ganado de esta versión. No recalcula cachés según la cotización actual. Un cambio futuro de tarifa ganadera o de datos usados para calcularla requerirá conservar su versión histórica. Los controles comprueban coherencia interna, sin autenticar el origen del JSON. El espacio de almacenamiento depende del navegador y lo comparten ambas versiones en un mismo origen. Una cuota agotada puede impedir guardar la copia de desarrollo, sin borrar la estable.
