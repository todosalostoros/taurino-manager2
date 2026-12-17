"""Informe privado, sin escritura en el catálogo del juego."""
import argparse
import hashlib
import json

from datetime import date
from pathlib import Path

from openpyxl import load_workbook


if __package__:
    from .catalog import consolidate, normalize
else:
    from catalog import consolidate, normalize


def scalar(value):
    return value.isoformat() if isinstance(value, date) else value


def extract(path):
    book = load_workbook(path, read_only=True, data_only=False)
    sheets = {}
    try:
        for sheet in book:
            rows = sheet.values
            header = [str(x).strip() if x is not None else '' for x in next(rows, ())]
            if not all(header) or len(set(header)) != len(header):
                raise ValueError(f'{sheet.title}: cabeceras vacías o repetidas')
            sheets[sheet.title] = {
                'columns': header,
                'rows': [dict(zip(header, map(scalar, row), strict=True))
                         for row in rows if any(x is not None for x in row)]
            }
    finally:
        book.close()
    return {'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'sheets': sheets}


def index_by_id(sheet, key):
    result = {}
    for row in sheet['rows']:
        value = row[key]
        if value is None or not str(value).strip() or str(value).startswith('='):
            raise ValueError(f'{key}: ID ausente o calculado')
        if str(value) in result:
            raise ValueError(f'{key}: ID duplicado')
        result[str(value)] = row
    return result


def compare(old, new, key):
    result = {}
    for name in sorted(old.keys() | new.keys()):
        left, right = old.get(name, {}), new.get(name, {})
        a, b = set(left.get('columns', [])), set(right.get('columns', []))
        delta = result[name] = {'removed': sorted(a-b), 'added': sorted(b-a),
                                'by_id': None}
        if key in a & b:
            x, y = index_by_id(left, key), index_by_id(right, key)
            delta['by_id'] = {
                'added': sorted(y.keys()-x.keys()), 'removed': sorted(x.keys()-y.keys()),
                'changes': {i: sorted(k for k in a & b if x[i][k] != y[i][k])
                            for i in sorted(x.keys() & y.keys())
                            if any(x[i][k] != y[i][k] for k in a & b)}
            }
    return result


def review(rows, people, name, age, key):
    groups = {}
    for row in rows:
        token = normalize(row[name] or '')
        if not token:
            raise ValueError('Candidato sin nombre')
        groups.setdefault(token, []).append(row)
    for token, group in sorted(groups.items()):
        ids = {str(r[key]) for r in group if r.get(key) is not None}
        matches = [p['id'] for p in people
                   if normalize(p['name']) == token or p['id'] in ids]
        ages = [r[age] for r in group]
        yield {'name_key': token, 'source_ids': sorted(ids), 'name': group[0][name], 'rows': len(group), 'matches': sorted(matches), 'ages': ages,
               'age_conflict': len({str(a) for a in ages if a is not None}) > 1,
               'eligible': None, 'enabled': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous', type=Path)
    parser.add_argument('current', type=Path)
    parser.add_argument('--original', type=Path)
    parser.add_argument('--config', type=Path)
    parser.add_argument('--inspect', action='store_true')
    parser.add_argument('--id', default='ID')
    parser.add_argument('--name')
    parser.add_argument('--age')
    args = parser.parse_args()
    old, new = extract(args.previous), extract(args.current)
    books = {'previous': old, 'current': new}
    if args.original:
        books['original'] = extract(args.original)
    if args.inspect:
        for source, book in books.items():
            for title, sheet in book['sheets'].items():
                print(source, title, len(sheet['rows']), sheet['columns'])
        return
    if not args.name or not args.age:
        parser.error('Indica --name y --age o usa --inspect')
    root = Path(__file__).resolve().parents[1]
    base = json.loads((root / 'data/market.json').read_text(encoding='utf-8'))
    config = json.loads(args.config.read_text(encoding='utf-8')) if args.config else {}
    candidates = list(review(new['sheets']['Leyendas']['rows'], base['p'],
                             args.name, args.age, args.id))
    db, conflicts = consolidate(base, books, config, candidates)
    report = {**books, 'config': config, 'conflicts': conflicts,
              'diff': compare(old['sheets'], new['sheets'], args.id),
              'review': db['legendCandidates']}
    out = root / 'data/raw'
    out.mkdir(parents=True, exist_ok=True)
    for label, obj in [('audit', report), ('market', db)]:
        path = out / (label + '.private.json')
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps(obj, sort_keys=True, ensure_ascii=False, indent=2,
                                  allow_nan=False) + '\n', encoding='utf-8')
        tmp.replace(path)
    print('Catálogo privado', {k: len(db[k]) for k in ('p', 'g', 'v')},
          'candidatos', len(candidates), 'conflictos', len(conflicts))


if __name__ == '__main__':
    main()
