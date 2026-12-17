"""Aplicar exclusivamente las altas revisadas del libro de v0.10.1."""
import argparse
import hashlib
import json
from pathlib import Path
from openpyxl import load_workbook

MARKET = Path(__file__).resolve().parents[1] / 'data/market.json'
LINKS = {'Álvaro Castillo': 'p1-112', 'Alejandro González': 'p1-70',
         'Antonio Santana': 'p1-111', 'Roberto Cordero': 'p1-104'}


def apply(db, book):
    sheet = book['escalafon novilleros sin caball']
    rows = [(n, name) for _, n, name in sheet.values if n is not None]
    if (rows[0] != ('Nº', 'Novillero') or
            [n for n, _ in rows[1:]] != list(range(1, 40))):
        raise ValueError('Revisar formato o puestos de cantera')
    names = [name.strip() for _, name in rows[1:]]
    if len(set(names)) != 39 or not set(LINKS).issubset(names) or '' in names:
        raise ValueError('Revisar identidades de cantera')
    legends = [r[1].strip() for r in book['Leyendas'].values if r[1]][1:]
    if len(set(legends)) != 29 or 'Frascuelo' not in legends or 'Uceda Leal' in legends:
        raise ValueError('Revisar Leyendas')
    people = db['p']
    by_id = {p['id']: p for p in people}
    if by_id['p0-81']['name'] != 'Uceda Leal':
        raise ValueError('Revisar ficha activa')
    if 'p0-81' in db['legends']:
        db['legends'].remove('p0-81')
    if 'l28' not in by_id:
        people.append(dict(id='l28', name='Frascuelo', cat='Leyenda', rank=None,
                           acts=None, ears=None, date=None, confirm=None))
        db['legends'].append('l28')
    elif by_id['l28']['name'] != 'Frascuelo':
        raise ValueError('ID de leyenda ocupado')
    newcomers = []
    for rank, name in enumerate(names, 1):
        if name in LINKS:
            p = by_id[LINKS[name]]
            if p['name'] != name or p['cat'] != 'Novillada picada':
                raise ValueError(name)
            p['canteraRank'] = rank
            continue
        uid = 'sp-' + hashlib.sha256(name.encode()).hexdigest()[:12]
        if any(p['name'] == name and p['id'] != uid for p in people):
            raise ValueError(name)
        p = by_id.get(uid, dict(id=uid, name=name, cat='Novillada sin picar',
                                acts=None, ears=None, date=None, confirm=None))
        if p['name'] != name:
            raise ValueError(uid)
        p['rank'] = rank
        newcomers.append(p)
    old = [p for p in people if p['cat'] == 'Novillada sin picar']
    if any(p not in newcomers and not p.get('fiction') for p in old):
        raise ValueError('Revisar bajas antes de sustituir la cantera')
    db.setdefault('legacyProfessionals', [p for p in old if p.get('fiction')])
    start = people.index(old[0])
    db['p'] = [p for p in people if p not in old]
    db['p'][start:start] = newcomers
    return db


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('excel')
    args = parser.parse_args()
    book = load_workbook(args.excel, read_only=True, data_only=True)
    try:
        db = apply(json.loads(MARKET.read_text(encoding='utf8')), book)
    finally:
        book.close()
    def dump(v):
        return json.dumps(v, ensure_ascii=False)
    body = ',\n'.join(dump(k)+': [\n'+',\n'.join(map(dump,v))+'\n]' for k,v in db.items())
    MARKET.write_text('{\n'+body+'\n}\n', encoding='utf8')
