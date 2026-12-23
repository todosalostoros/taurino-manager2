# Datos documentales
Auditoría inicial de los archivos del proyecto:
- escalafones_investigacion_vcorrecta.xlsx: 12 hojas, entre ellas Leyendas (29 candidatos, nombre y edad aproximada).
- escalafones_investigacion.xlsx: 11 hojas, sin Leyendas, con más columnas en matadores y plazas.
- escalafones.xlsx: 9 hojas, base estadística original.
No sustituir automáticamente un libro por otro: comparar columnas y valores y reconciliar fuentes por ID estable. Conservar fechas de feria aportadas por el director.
El director aportó los resultados de la auditoría directa del Excel corregido. Se aplicaron 18 alternativas, 15 confirmaciones y las reglas de 22 plazas. En v0.10.1, legends contiene 29 referencias a p (l0–l28). Uceda Leal conserva p0-81 solo como matador activo. Las figuras son atemporales. Las edades del libro no tienen efecto en el motor.
Los originales y los registros adicionales no se publican en este repositorio público hasta acordar el alcance de publicación. La aplicación existente contiene datos embebidos.

## Procedimiento privado reproducible

Los libros reales siguen ausentes. No se han verificado las cabeceras, los candidatos ni los recuentos indicados arriba. Los ejemplos de configuración son de prueba. Hasta disponer de las cabeceras y de decisiones de identidad, el importador conserva los datos originales del motor y deja pendientes los candidatos.

### 1. Preparar los libros

Desde la raíz del repositorio en Bash, con Python 3.12:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
mkdir -p data/raw
git check-ignore data/raw/config.json data/raw/market.private.json data/raw/index.private.html
```

Copia los libros locales dentro de `data/raw/`. No uses Git para transportarlos. La siguiente variable Bash permite reutilizar las rutas en la misma terminal. Si falta el original estadístico, omite la línea que comienza por `--original`.

```bash
libros=(
  data/raw/escalafones_investigacion.xlsx
  data/raw/escalafones_investigacion_vcorrecta.xlsx
  --original data/raw/escalafones.xlsx
)
python tools/import_excel.py "${libros[@]}" --inspect
```

Cada hoja debe tener una primera fila de cabeceras únicas y no vacías. Si hay títulos, celdas combinadas o columnas vacías, prepara copias privadas tabulares, conservando los originales. Las fechas Excel reconocidas pasan a ISO. Los números sin formato no se interpretan como fechas. No se evalúan fórmulas.

### 2. Auditar antes de consolidar

Introduce los nombres exactos que imprimió el paso anterior. Para libros sin clave común deja la última respuesta vacía. En ese caso no se compararán filas por posición.

```bash
read -r -p 'Columna de nombre en Leyendas: ' nombre
read -r -p 'Cabecera de ID común si existe: ' clave
columnas=(--name "$nombre" --id "$clave")
python tools/import_excel.py "${libros[@]}" "${columnas[@]}"
```

Abre localmente `data/raw/audit.private.json`. Incluye los SHA-256, filas completas, diferencias de columnas y valores entre los dos libros de investigación, conflictos y revisión de Leyendas. Una comparación sin ID común queda en null. Las claves vacías o repetidas de una columna elegida interrumpen la importación. Esta primera ejecución produce también un catálogo de referencia con candidatos inactivos.

### 3. Definir el mapa permanente de identidades

Crea `data/raw/config.json`. El siguiente ejemplo ilustra la estructura con cabeceras sintéticas. Sustituye la hoja, las columnas y los códigos por los verificados. Usa `{"sheets":[],"legends":{}}` para una auditoría sin altas.

```json
{
  "sheets": [{
    "source": "previous",
    "sheet": "Test",
    "group": "p",
    "key": "ID",
    "ids": {"test": "test-p"},
    "constants": {"cat": "Corrida"},
    "fields": {"name": "N", "rank": "R", "acts": "A", "date": "D", "history.0": "A"}
  }],
  "legends": {}
}
```

- Añade una entrada por hoja y fuente en orden de prioridad. Las fuentes son `original`, `previous` y `current`. Para combinar dos versiones usa el mismo ID de motor en ambas. `key` identifica la columna de origen. Cuando no exista clave fiable, crea una columna de códigos persistentes en una copia privada tras verificar identidades. Nunca uses el número de fila o el puesto del escalafón. Un ID ya presente en el motor se puede usar directamente. Para las altas se exige `ids`. Conserva el mapa entre ejecuciones.
- `fields` relaciona campos de motor con cabeceras exactas. `constants` solo se usa para atributos documentados comunes a toda la hoja. Los profesionales `p` requieren name, cat y rank. Las categorías son Corrida, Novillada picada, Novillada sin picar y Rejones. Se admiten acts, ears, date y confirm (booleano o vacío). Las ganaderías `g` requieren name, kind (toros o novillos) y res. Las plazas `v` requieren name, cat numérica, country, cap, capSource y acts. Para los históricos usa history.N con el índice documentado de la fila equivalente de market.json. No asignes índices desconocidos.
- Cada ejecución reconstruye desde el catálogo público y los libros indicados. Mantén todas las fuentes previas y el mapa bajo custodia privada. Se rellenan huecos sin borrar datos por celdas vacías. Los valores anteriores tienen prioridad y las diferencias quedan en conflicts. El calendario corregido se conserva aparte. No se fusionan homónimos automáticamente.
- Para vincular una fila de Leyendas usa su name_key y un ID permanente dentro de legends en el mapa privado. Por ejemplo, `{"sheets":[],"legends":{"eljuli":{"id":"l1","identity_verified":true}}}`. La importación de una versión anterior no vuelve a incluir p0-81 entre las leyendas. Para una coincidencia activa se conserva el único ID y su categoría ordinaria. Un conflicto de identidad queda pendiente de revisión. No introduzcas edad, nacimiento ni un puesto de escalafón supuesto. Las filas sin decisión no cambian el catálogo ya auditado. La opción --age es solo para comparar columnas históricas en el informe privado.

### 4. Construir y comprobar la copia privada

```bash
python tools/import_excel.py "${libros[@]}" "${columnas[@]}" --config data/raw/config.json &&
python tools/build.py --private &&
python tools/build.py --check
git status --short
```

Revisa `conflicts` y `review` antes de abrir `data/raw/index.private.html`. La compilación privada usa `data/raw/market.private.json` y no modifica index.html. Conserva los informes previos fuera del repositorio si necesitas comparar ejecuciones, porque se sustituyen al volver a importar. No compartas los libros, el informe, el mapa, el catálogo ni el HTML privado. La CI solo usa libros sintéticos generados en un directorio temporal.


## Cantera de v0.10.1

Desde la raíz, con las dependencias de desarrollo instaladas y el Excel fuera del repositorio, ejecutar

```sh
python tools/cantera.py /ruta/privada/escalafones_investigacion_vcorrecta.xlsx
python tools/build.py
python tools/build.py --check
python -m unittest discover -s tests -v
```

La hoja «escalafon novilleros sin caball» aporta número y nombre. Se conserva la grafía del libro y se deriva el ID del nombre, independiente del puesto. Un cambio de nombre requiere revisión. Los recuentos y fechas ausentes quedan vacíos. Álvaro Castillo, Alejandro González, Antonio Santana y Roberto Cordero figuran también con picadores y actuaciones registradas. Ante la coincidencia se conserva la ficha con picadores y el puesto de cantera en canteraRank. Si fueran homónimos se necesitará identificación adicional. Las 18 fichas ficticias de legacyProfessionals permiten recuperar compromisos anteriores sin reutilizar sus identificadores. Leyendas incorpora a Frascuelo y excluye a Uceda Leal.

## Inventario 2027

La dirección confirmó expresamente los valores de «Reses lidiadas» de las tres hojas del libro definitivo como cupos virtuales de 2027. Para reproducir esta revisión desde la raíz con las dependencias de desarrollo instaladas, ejecutar

```sh
python tools/import_inventory.py --director-2027 /ruta/privada/escalafones_investigacion_vcorrecta.xlsx
python tools/build.py
python tools/build.py --check
python -m unittest discover -s tests -v
```

Ese modo exige los totales confirmados por modalidad y la presencia de todos los identificadores anteriores. El cruce usa nombre normalizado y modalidad. Las altas reciben un ID estable derivado de ambos. El archivo inventory_2027.json aporta los cupos y las altas al ensamblar el juego y conserva los históricos de market.json por separado. [Detalle por ganadería](inventario-cambios.md).

Sin la opción especial, el importador exige una columna de disponibilidad explícita de 2027. El mapa privado opcional de altas sigue usando id, name y kind (toros, novillos o rejones). No subir el Excel ni el mapa privado.

## Revisión v0.12

Para el libro validado de 13 hojas, desde la raíz y con el fichero privado fuera del repositorio, ejecutar

```sh
python -m pip install -r requirements-dev.txt
python tools/documentary12.py /ruta/privada/escalafones_investigacion_vcorrecta.xlsx
python tools/build.py
python tools/build.py --check
python -m unittest discover -s tests -v
```

La ruta anterior de v0.11 queda como referencia histórica. No ejecutar el importador antiguo después de este proceso. El cruce exige los catálogos existentes y el orden de hojas validado. La clave ganadera combina modalidad y nombre normalizado. Se aplica Reses previstas, conservando el cupo anterior en previous para partidas iniciadas. Las excepciones de interpretación de ventanas están en windows de documentary12.py. Revisar los cambios JSON antes de confirmar. No añadir el libro a Git.
