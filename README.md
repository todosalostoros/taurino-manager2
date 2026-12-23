# Taurino Manager
Simulador de gestión empresarial taurina. Versión publicada en https://todosalostoros.github.io/taurino-manager2/
Abre index.html en un navegador moderno o usa GitHub Pages. Exporta tus partidas en JSON antes de cambiar de versión.
La rama main conserva la versión publicada. La revisión de v0.12 se dirige a develop. Lee AGENTS.md, SPECIFICATION.md y BACKLOG.md.
Repositorio público: no subir originales documentales, credenciales ni partidas personales sin autorización.

## Desarrollo de v0.12

[Correcciones finales de v0.12](docs/CALIBRACION.md) · carrera abierta, convenio, guardado de larga duración y simulaciones comparadas.

[Motor, guardados y comparativa de cinco carreras](docs/V012.md). Abre el index.html de esta rama sin servidor. Selecciona las plazas, la dificultad y la semilla al crear la carrera.

## Archivo de v0.11

[Guía de gestión empresarial y simulaciones](V011.md)

[Guía de la prueba de jugabilidad y resultados](V0101.md)

El HTML jugable se genera desde `src/` y los dos JSON públicos de `data/`. Para jugar basta abrir `index.html`. Para compilar sin red solo hace falta Python 3.10 o posterior.

```sh
python tools/build.py
python tools/build.py --check
```

Para las pruebas, desde la raíz y en un entorno virtual con Python 3.12:

```sh
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python -m unittest discover -s tests -v
python tools/outcomes.py
```

Si hay un ejecutable `chromium` en PATH las pruebas lo prefieren y se puede omitir la instalación del navegador. El flujo de GitHub Actions también ejecuta `python tools/career.py` para comprobar 2027–2031. La página se sirve en memoria con Playwright. [Auditoría y arquitectura](DEVELOPMENT.md) · [Importación privada](data/README.md)
