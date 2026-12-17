"""Ensamblado offline con Python 3.10+."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
MODULES = """legacy contracts season storage calendar demand desk circuit
settlement fees schedule settings fair boot""".split()


def read(path):
    return path.read_text(encoding='utf-8')


def build():
    code = []
    for name, var in [('market', 'DB'), ('calendar', 'CAL_SOURCE')]:
        raw = read(ROOT / 'data' / (name + '.json')).strip()
        data = json.loads(raw)
        if var == 'DB':
            for group in ('p', 'g', 'v'):
                ids = [row['id'] for row in data[group]]
                if len(set(ids)) != len(ids):
                    raise ValueError(f'ID duplicado en {group}')
        code.append(f'const {var} = {raw};')
    for name in MODULES:
        code.append(f'// src/{name}.js\n' + read(SRC / (name + '.js')).strip())
    script = '\n\n'.join(code)
    if '</script' in script.lower():
        raise ValueError('Cierre de script incrustado')
    return (read(SRC / 'shell.html').replace('@@CSS@@', read(SRC / 'style.css'))
            .replace('@@JS@@', script).encode('utf-8'))


if __name__ == '__main__':
    target = ROOT / 'index.html'
    html = build()
    if sys.argv[1:] == ['--check']:
        if target.read_bytes() != html:
            sys.exit('Regenera index.html con python tools/build.py')
    elif len(sys.argv) == 1:
        target.write_bytes(html)
    else:
        sys.exit('Uso: python tools/build.py [--check]')
