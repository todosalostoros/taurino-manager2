"""Ensamblado offline con Python 3.10+."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
MODULES = """legacy progression legends contracts season audit storage calendar demand desk circuit
settlement fees schedule settings fair timeline reputation model v011 offers profiles boot""".split()


def read(path):
    return path.read_text(encoding='utf-8')


def build(private=False):
    code = []
    for name, var in [('market', 'DB'), ('calendar', 'CAL_SOURCE')]:
        path = ROOT / 'data' / (name + '.json')
        if private and name == 'market':
            path = ROOT / 'data/raw/market.private.json'
        raw = read(path).strip()
        data = json.loads(raw)
        if var == 'DB':
            for group in ('p', 'g', 'v'):
                ids = [row['id'] for row in data[group]]
                if len(set(ids)) != len(ids):
                    raise ValueError(f'ID duplicado en {group}')
            legends=data['legends']
            if len(legends)!=len(set(legends)) or not set(legends)<={p['id'] for p in data['p']}:
                raise ValueError('Catálogo de leyendas incoherente')
        if var == 'DB':
            # Integrar solo disponibilidades 2027 explícitas, sin alterar market.json.
            inventory_path = ROOT / 'data' / 'inventory_2027.json'
            if inventory_path.exists():
                inv = json.loads(read(inventory_path))
                if inv.get('year') != 2027 or not isinstance(inv.get('availability'), dict):
                    raise ValueError('Inventario 2027 inválido')
                lookup = {g['id']: g for g in data['g']}
                for item in inv.get("additions", []):
                    uid = item["id"]
                    if uid in lookup or uid not in inv["availability"] or item["kind"] not in ("toros","novillos","rejones"):
                        raise ValueError("Alta ganadera incoherente")
                    lookup[uid] = dict(id=uid, name=item["name"], kind=item["kind"], res=None, acts=None)
                    data["g"].append(lookup[uid])
                for id_, value in inv['availability'].items():
                    if id_ not in lookup or isinstance(value, bool) or not isinstance(value, int) or value < 0:
                        raise ValueError(f'Cupo no documentado o inválido: {id_}')
                    lookup[id_]['availability2027'] = value
                    lookup[id_]['stock11'] = inv.get('previous', {}).get(id_,value)
                raw = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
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
    private = sys.argv[1:] == ['--private']
    html = build(private)
    if private:
        (ROOT / 'data/raw/index.private.html').write_bytes(html)
        sys.exit(0)
    if sys.argv[1:] == ['--check']:
        if target.read_bytes() != html:
            sys.exit('Regenera index.html con python tools/build.py')
    elif len(sys.argv) == 1:
        target.write_bytes(html)
    else:
        sys.exit('Uso: python tools/build.py [--check | --private]')
