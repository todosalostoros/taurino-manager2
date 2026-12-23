# Taurino Manager v0.12 · calibración final

Se parte de develop en 870b35536ded5123cd3b32e0f2f1f407a529d46f. Se mantienen los catálogos y los 611 cupos de 11.240 reses. El horizonte 2027–2031 solo se usa como referencia de pruebas. La carrera permite seguir al año siguiente desde el cierre, una vez liquidados los contratos.

## Resultados en circuito

Mismas seis plazas, política de carteles y semillas del [ensayo original](v012.jsonl). Los resultados completos están en [v0121.jsonl](v0121.jsonl). Cada fila de la tabla resume cinco ejercicios. Beneficio conjunto en euros sin añadir el capital inicial.

| Semilla | Roca Rey por año | Diego Ventura por año | Cristian Pérez por año | Beneficio acumulado |
|---|---:|---:|---:|---:|
| 17 | 54,6 | 42,0 | 6,2 | 44.092.161 |
| 73 | 56,2 | 38,4 | 6,0 | 38.980.622 |
| 907 | 56,0 | 35,6 | 5,6 | 41.462.634 |
| 2027 | 55,8 | 30,0 | 6,8 | 42.007.490 |
| 3051 | 53,4 | 33,4 | 6,2 | 38.504.303 |

| Indicador | v0.12 inicial | Revisión |
|---|---:|---:|
| Roca Rey | 56,32 | 55,20 |
| Diego Ventura | 38,76 | 35,88 |
| Cristian Pérez | 5,60 | 6,16 |
| Cambio medio anual del caché | +1,22 % | −0,18 % |
| Plazas con promociones | 7 | 50 |
| Promociones | 200 | 200 |
| Festejos rivales sin celebrar por año | 4 | 4 |
| Festejos propios sin contratar en total | 40 | 40 |

La media de figuras sigue en el intervalo de referencia. Con semilla 2027 Ventura queda por debajo en el quinquenio. Cristian mejora sin alcanzar las siete actuaciones documentales. No se asignan contrataciones por nombre. Los cinco escenarios difieren en resultados y trayectorias, aunque el jugador automatizado utiliza siempre la misma política.

| Categoría | Actuaciones por versión | Orejas antes | Orejas ahora | Hombros antes | Hombros ahora |
|---|---:|---:|---:|---:|---:|
| Primera | 13.845 | 0,523 | 0,440 | 9,14 % | 6,50 % |
| Segunda | 12.030 | 0,898 | 0,675 | 23,07 % | 14,31 % |
| Tercera | 38.010 | 0,870 | 0,722 | 21,92 % | 15,84 % |

Orejas por actuación. Los carteles cambian al cambiar los contratos. Para aislar la composición, [la prueba controlada](paired.json) rota los mismos profesionales y ganaderías con semilla 101, 10.000 actuaciones de dos reses por cruce de cuatro plazas y cuatro modalidades. Por versión se observan 160.000 actuaciones y 320.000 reses. Las reses con una oreja pasan de 56.326 a 48.995 y con dos de 8.550 a 5.133. Madrid pasa de 423 a 290 dobles trofeos, frente a 1.279 en Bilbao tras el ajuste. En Sevilla se exigen tres orejas para salir a hombros, por lo que su tasa no permite comparar directamente la dificultad de obtener un trofeo.

| Modalidad de la muestra controlada | Salidas antes | Salidas ahora |
|---|---:|---:|
| Corrida | 3.218 | 2.069 |
| Novillada picada | 2.520 | 1.620 |
| Rejones | 3.560 | 2.260 |
| Novillada sin picar | 1.870 | 1.212 |

Se conservan los pesos 35/25/15/15/10 de capacidad, ganadería, forma, plaza y memoria local. La probabilidad base pasa a 0,034 + 0,0054 × valoración, modulada por exigencia y modalidad. Segunda pasa a 0,855. Madrid mantiene 0,36. La probabilidad condicional de doble trofeo es 3,2 % en Madrid, 9 % en otras primeras y 12 % en el resto. Se descuenta del mérito el rendimiento esperado ante ese cruce concreto, incluyendo vueltas y una aproximación de la probabilidad de salida. No hay un porcentaje objetivo impuesto a los resultados.

## Oportunidades y promociones

La expectativa desde 2028 incorpora el volumen reciente con peso inicial del 35 % y diez puntos más por año hasta el 75 %. La señal reciente combina 60 % de actuaciones reales y 40 % de volumen previo, con una corrección de actividad acotada a tres. Se añade el mérito normalizado y regularizado por muestra, y se modula por desarrollo y prestigio. No se usa el precio como garantía de contratos.

En el ensayo de tres profesionales equivalentes se fijan diez actuaciones, peso 15 y puntos +10, 0 y −10. Se ofrecen veinte ternas por ejercicio con tres compañeros de control. Los contratos efectivos en los cuatro circuitos siguientes fueron 14/10/6, 14/10/6, 15/10/5 y 16/10/4, en orden superior, esperado e inferior.

El objetivo anual sigue siendo el 5 % redondeado de cada escalafón de entrada. Las ventanas se abren progresivamente entre mayo y agosto y pueden cubrirse después. La selección determinista combina semilla, fecha, modalidad y plaza, con mayor oportunidad por categoría, feria y tamaño del ciclo. Una promoción de la misma modalidad en las tres temporadas anteriores reduce el peso al 12 % salvo escasez de fechas. Tras evaluar trayectoria y disponibilidad se vuelve a calcular la terna con los costes ganaderos, el mínimo de entrada, tirón, taquilla estimada y techo presupuestario. Una terna inviable conserva el cartel ordinario. Se admite como máximo una alternativa y un debut por feria rival. La plaza más frecuente fue Arles con 16 de 200. Julio concentró 79 promociones y sigue siendo el mes dominante.

## Convenio

[BOE-A-2026-15645, artículos 6 a 8 y anexo IV](https://www.boe.es/buscar/doc.php?id=BOE-A-2026-15645). Matadores y novilleros con picadores pasan a B en la 13.ª actuación y a A en la 37.ª. Rejones exige además 10 y 30 completas respectivamente. El juego considera completas las corridas de rejones salvo indicación contraria y usa el total histórico cuando falta desglose. Es una aproximación documental. Sin picadores no hay clasificación. Los festivales no incrementan el contador de convenio.

La tarifa ofertada contempla la actuación que se va a contratar sobre las ya celebradas. Las reservas no suman actuaciones y los compromisos anteriores conservan el precio firmado, incluso cuando otra actuación intermedia cambia el grupo. En la alternativa un novillero A o B pasa a B y un C a C. El debut comienza en C. Antes de puntuar se conserva la categoría anterior y se inicia la nueva en su mínimo, con mérito y forma independientes. El cierre no revaloriza al recién promovido por su carrera anterior.

## Continuidad, almacenamiento y economía

La [carrera de veinte temporadas](continuity.jsonl) recorre 2027–2046 con semilla 2027, Madrid y Sotillo en propiedad, y Nimes bajo gestión automática. Se guarda y recarga el HTML cada diciembre. Se comprueba la validez de la partida, el resumen de escalafones archivados, los contratos, la unicidad de identificadores, las reservas por fecha y la viabilidad de cada promoción competidora. Al terminar hay 19 archivos anuales y un ejercicio liquidado abierto, 38 incorporaciones ficticias y 51.195 compromisos profesionales comprobados. Se observaron 96 alternativas y 40 debuts en 45 plazas. Nimes acogió 6 alternativas y 6 debuts en 240 festejos. No se repitió una alternativa en la misma feria anual.

El JSON compacto final ocupa 15.233.843 bytes. La parte de localStorage ocupa 1.649.220 caracteres. Desde cuatro temporadas archivadas, o si no cabe antes, el histórico pasa a IndexedDB. Dos ubicaciones alternas permiten completar la transacción antes de cambiar la referencia local. Si tampoco cabe el año activo, se traslada a IndexedDB y solo queda una referencia. La clave nueva es taurino-manager-dev-0121. La copia de v0.12 y las anteriores se leen sin sobrescribirlas. La restauración asíncrona se espera con ready y la escritura con pendingSave.

Ningún almacenamiento en navegador es ilimitado ni sustituye una copia externa. Si fallan ambos sistemas se conserva la partida en memoria, se avisa al salir y aparece un botón de exportación. Usar Datos y partida para exportar antes de limpiar el navegador, mover el HTML o cambiar de dispositivo. El JSON exportado incluye todos los años. La prueba de cuota fuerza tanto la recuperación alternativa como el fallo total. La prueba de migración desde el HTML original conservó el resultado, permitió celebrar el siguiente contrato y mantuvo la clave anterior idéntica.

| Beneficio anual medio en los cinco quinquenios | Anterior € | Actual € |
|---|---:|---:|
| Madrid | 4.400.821 | 4.455.343 |
| Sevilla | 2.569.038 | 2.334.313 |
| Nimes | 917.279 | 822.881 |
| Jerez | 292.578 | 265.782 |
| Illescas | 163.566 | 156.269 |
| Sotillo | 169.654 | 167.300 |

No se cambiaron los gastos empresariales ni la curva de precios. En la carrera larga el capital inicial de 10.180.000 € más los resultados realizados coincide con los 64.076.653 € de caja final. La diferencia contable fue cero cada año. Los márgenes siguen pendientes de prueba humana.

## Reproducción y revisión visual

Desde la raíz, con las dependencias de desarrollo y Chromium instalados, ejecutar

```sh
python tools/build.py --check
python -m unittest discover -s tests -v
git show 870b35536ded5123cd3b32e0f2f1f407a529d46f:index.html > /tmp/old12.html
python tools/outcomes.py /tmp/old12.html
python tools/outcomes.py index.html
python tools/benchmark.py index.html 17 73 907 2027 3051
python tools/continuity.py
```

Los tiempos ms del simulador excluyen el renderizado y el guardado automático por evento. El ensayo largo sí guarda y reabre tras cada temporada fuera del cronómetro. Los tiempos dependen del equipo. Las pruebas de interfaz usan Chromium a 1280 y 390 píxeles. Se revisaron las capturas del despacho, transferencias, fichas de Nimes y de profesional, escalafón 2026, buscador, ofertas individuales y salida de plazas. No se detectó desbordamiento horizontal del documento en estas vistas. El archivo ajustes v.0.12.docx no se encontró entre los adjuntos ni en la búsqueda por nombre en Drive. La comprobación de los dos bloques retirados se limita a las indicaciones textuales y al despacho visible.

La mediana medida en la carrera larga fue de 2,35 segundos por temporada y el último ejercicio requirió 2,80 segundos en el entorno de prueba.
