# Auditoría de v0.9 y primer corte de v0.10

Base de revisión en develop, commit 954c4a3. El HTML mezclaba CSS, datos, pantallas y sucesivas definiciones de las mismas funciones. Por ejemplo, la última versión de play sustituía a dos implementaciones anteriores. Se extrajeron los datos sin cambiar IDs ni valores y se eliminaron implementaciones desplazadas. El coste de la planificación inicial de San Isidro con 10 M€ sigue siendo 9.147.607 € en Chromium.

## Dónde intervenir

- `tools/build.py` fija el orden de concatenación y verifica IDs. La plantilla y los estilos viven en `src/shell.html` y `src/style.css`. El HTML generado se versiona junto con las fuentes. No editarlo a mano.
- `data/market.json` y `data/calendar.json` son fotografías documentales de v0.9. Las partidas no escriben ahí. El importador privado se describe en [data/README.md](data/README.md).
- `season.js`, `schedule.js`, `calendar.js` y `circuit.js` gestionan temporada, calendario y rivales. `contracts.js`, `fees.js`, `demand.js`, `fair.js` y `settlement.js` resuelven contratación, previsión, firma conjunta y liquidación. El estado S conserva cuentas locales y mercados comunes.
- `desk.js` y `settings.js` contienen la interfaz principal. `legacy.js` conserva funciones compartidas, pantallas y controles de v0.9. Sigue habiendo ámbito clásico compartido para los manejadores HTML, extensiones del editor y acoplamiento con renderizado en el motor. La separación es gradual.
- `storage.js` y `boot.js` comparten migración y validación. Se mantiene la clave local histórica. El esquema 8 admite entrada v7, inicializa diario y borradores ausentes y conserva contratos sin recalcular. Exportar antes de probar, pues v0.9 no lee v8. El archivo de temporadas futuras incluye el diario y la cola rival. No se reconstruyen diarios perdidos.

## Correcciones y riesgos abiertos

La entrada manual de extraordinarios aceptaba fechas que JavaScript normaliza al mes siguiente. Ahora debe coincidir la fecha ISO de ida y vuelta. El cálculo de resultados aplicaba el primer hierro a todo el cartel mientras el escalafón repartía los resultados por lotes. Ambos recorren ahora el mismo orden. El cierre anual antes guardaba una instantánea intermedia y borraba el diario. Ahora archiva y limpia antes de guardar. La importación rechaza, entre otros casos, contratos ausentes en fechas firmadas y fechas duplicadas. Un fallo de almacenamiento avisa para exportar.

Las pruebas cubren firma atómica, celebración única, inventario, tesorería, archivo, vistas, migración y competición con resultados controlados. La referencia de coste detecta cambios de equilibrio y debe revisarse con el director al recalibrar. Falta contrastar los libros privados, medir rentabilidad y fechas rivales sin cartel en varias temporadas y ampliar cobertura a otros navegadores y carreras completas. Sin cambios en el modelo de gastos ni en la política de aceptación de leyendas de v0.9.
