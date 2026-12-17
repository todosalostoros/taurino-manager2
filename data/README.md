# Datos documentales
Auditoría inicial de los archivos del proyecto:
- escalafones_investigacion_vcorrecta.xlsx: 12 hojas, entre ellas Leyendas (29 candidatos, nombre y edad aproximada).
- escalafones_investigacion.xlsx: 11 hojas, sin Leyendas, con más columnas en matadores y plazas.
- escalafones.xlsx: 9 hojas, base estadística original.
No sustituir automáticamente un libro por otro: comparar columnas y valores y reconciliar fuentes por ID estable. Conservar fechas de feria aportadas por el director.
La hoja Leyendas no aporta fecha de nacimiento exacta, estado vital ni situación profesional verificada. Detectar coincidencias con mercado activo y discrepancias de edad antes de habilitar. No convertir edad aproximada en fecha de nacimiento inventada.
Los originales y los registros adicionales no se publican en este repositorio público hasta acordar el alcance de publicación. La aplicación existente contiene datos embebidos.

## Importación local en v0.10

**Bloqueo documental.** Ninguno de los tres originales estaba disponible en el entorno de desarrollo. No se han comprobado sus cabeceras, recuentos, valores ni candidatos. Los JSON públicos proceden íntegramente del HTML de v0.9. El ensamblador solo lee esos dos JSON.

Con las dependencias de desarrollo instaladas, ejecuta desde la raíz y sustituye los argumentos entre comillas por las cabeceras reales:

```sh
python tools/import_excel.py data/raw/escalafones_investigacion.xlsx \
  data/raw/escalafones_investigacion_vcorrecta.xlsx \
  --id "cabecera de ID" --name "cabecera de nombre en Leyendas" --age "cabecera de edad en Leyendas"
```

El informe **privado** `data/raw/audit.private.json` contiene filas completas de ambos libros y sus SHA-256. No compartir ni añadir a Git. El lector supone cabeceras únicas en la primera fila y conserva fórmulas sin ejecutarlas. Las fechas reconocidas por el formato Excel se expresan en ISO. No interpreta números sin formato como fechas. La comparación señala columnas añadidas o perdidas y campos cambiados por ID común. Si falta la clave, `by_id` queda a null. Nunca se emparejan filas por posición.

En Leyendas se agrupan nombres normalizados para revisión y se señalan IDs o nombres coincidentes con el catálogo, incluidas las leyendas previas. Un homónimo requiere comprobación humana. Los alias sin ID común pueden pasar inadvertidos. Se conservan edades y desacuerdos sin deducir nacimientos. Ninguna fila se activa. Antes de integrar hacen falta identidad, estado vital, retiro o excepcionalidad y edad inferior a 80 en la fecha del festejo verificados. Las fechas corregidas por el director permanecen separadas en calendar.json.
