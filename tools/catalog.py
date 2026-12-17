"""Consolidación conservadora de fuentes privadas en el formato del motor."""
import copy
import re
import unicodedata
from datetime import date

CATEGORIES = {'Corrida', 'Novillada picada', 'Novillada sin picar', 'Rejones'}


def normalize(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(value).casefold())
                   if c.isalnum())


def stable(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', value) or value in {
        '__proto__', 'constructor', 'prototype', 'toString', 'valueOf'
    }:
        raise ValueError(f'ID de motor inválido: {value!r}')
    return value


def iso(value):
    if isinstance(value, str) and value.endswith('T00:00:00'):
        value = value[:-9]
    return date.fromisoformat(value).isoformat()


def field(key, value):
    if isinstance(value, str) and value.startswith('='):
        raise ValueError('No se admiten fórmulas en campos de motor')
    if key in {'date', 'birth'}:
        return iso(value)
    if key in {'rank', 'acts', 'ears', 'res', 'cap'} or key.startswith('history.'):
        if type(value) is not int or value < int(key in {'rank', 'cap'}):
            raise ValueError(f'Entero inválido: {key}')
    elif key == 'confirm':
        if type(value) is not bool:
            raise ValueError('Confirmación debe ser booleana o quedar vacía')
    elif key == 'cat' and type(value) is int:
        if value not in range(1, 5):
            raise ValueError('Categoría de plaza inválida')
    elif key not in {'name', 'cat', 'country', 'kind', 'capSource'} or not isinstance(value, str) or not value.strip():
        raise ValueError(f'Campo inválido: {key}')
    return value.strip() if isinstance(value, str) else value


def consolidate(base, books, config, candidates):
    db = copy.deepcopy(base)
    tables = {k: {r['id']: r for r in db[k]} for k in ('p', 'g', 'v')}
    conflicts = []
    for spec in config.get('sheets', []):
        group = spec['group']
        table = tables[group]
        sheet = books[spec['source']]['sheets'][spec['sheet']]
        if spec['sheet'] == 'Leyendas':
            raise ValueError('Leyendas requiere revisión individual')
        seen = set()
        for row in sheet['rows']:
            source_id = row[spec['key']]
            if source_id is None or str(source_id).startswith('='):
                raise ValueError('Identificador de origen vacío o calculado')
            code = str(source_id).strip()
            if not code:
                raise ValueError('Clave vacía')
            uid = stable(spec.get('ids', {}).get(code, code))
            if uid in seen:
                raise ValueError(f'ID duplicado en hoja: {uid}')
            seen.add(uid)
            if uid not in table and code not in spec.get('ids', {}):
                raise ValueError(f'Falta asignación estable para la clave {code}')
            if uid not in table:
                table[uid] = {'id': uid}
                db[group].append(table[uid])
            record = table[uid]
            values = {**spec.get('constants', {}), **{k: row[v] for k, v in spec['fields'].items()}}
            for key, raw in values.items():
                if raw is None or raw == '':
                    continue
                value = field(key, raw)
                if key == 'cat' and value == 'Leyenda':
                    raise ValueError('Usa el registro de leyendas verificadas')
                if key == 'name' and group == 'p' and record.get('name') is None:
                    if any(normalize(other.get('name')) == normalize(value) for other in table.values()):
                        raise ValueError(f'Posible profesional duplicado: {uid}')
                if key.startswith('history.'):
                    pos = int(key.split('.')[1])
                    if not 0 <= pos < 64:
                        raise ValueError('Índice de histórico inválido')
                    history = record.setdefault('history', [])
                    history.extend([None] * (pos+1-len(history)))
                    old = history[pos]
                    if old is None:
                        history[pos] = value
                else:
                    old = record.get(key)
                    if old is None:
                        record[key] = value
                if old is not None and old != value:
                    conflicts.append(dict(id=uid, field=key, kept=old, incoming=value,
                                          source=spec['source'], sheet=spec['sheet']))
        for uid in seen:
            r = table[uid]
            if not r.get('name'):
                raise ValueError(f'Falta nombre: {uid}')

    for k, table in tables.items():
        for uid, r in table.items():
            if k == 'p' and r.get('cat') != 'Leyenda':
                if r.get('cat') not in CATEGORIES or not r.get('rank'):
                    raise ValueError(f'Profesional incompleto: {uid}')
            if k == 'g' and (r.get('kind') not in ('toros', 'novillos') or r.get('res') is None):
                raise ValueError(f'Ganadería incompleta: {uid}')
            if k == 'v':
                if not all(r.get(f) for f in ('cat', 'country', 'cap', 'capSource', 'acts')) or type(r['cat']) is not int:
                    raise ValueError(f'Plaza incompleta: {uid}')
                r.setdefault('cycles', [])

    # El nombre solo detecta colisiones. La decisión de identidad es explícita.
    people = tables['p']
    decisions = config.get('legends', {})
    db['legendCandidates'] = copy.deepcopy(candidates)
    used = set()
    if decisions.keys() - {c['name_key'] for c in candidates}:
        raise ValueError('Decisión de leyendas sin candidato de origen')
    for c in db['legendCandidates']:
        token = c['name_key']
        match = {p['id'] for p in people.values() if normalize(p['name']) == token}
        match.update(c['matches'])
        match.update(set(c['source_ids']) & people.keys())
        c['matches'] = sorted(match)
        decision = decisions.get(token)
        if not decision:
            continue
        uid = stable(decision['id'])
        if uid in used:
            raise ValueError('Dos candidatos vinculados al mismo ID')
        used.add(uid)
        c['id'] = uid
        if any(people[i]['cat'] != 'Leyenda' for i in match | ({uid} & people.keys())):
            c['blocked'] = 'activo'
            continue
        if match - {uid} or c['age_conflict'] or c['rows'] != 1:
            c['blocked'] = 'identidad o edad por revisar'
            continue
        if not (decision.get('alive') is True and decision.get('status') in ('retirado', 'excepcional')
                and decision.get('birth') and str(decision.get('evidence') or '').strip()
                and decision.get('identity_verified') is True):
            continue
        birth = iso(decision['birth'])
        if uid not in people:
            if not decision.get('rank'):
                continue
            people[uid] = dict(id=uid, name=field('name', c['name']), cat='Leyenda',
                               rank=field('rank', decision['rank']))
            db['p'].append(people[uid])
        person = people[uid]
        if person.get('birth') and person['birth'] != birth:
            conflicts.append(dict(id=uid, field='birth', kept=person['birth'], incoming=birth))
        person.update(birth=birth, provisional=False, verified=True, status=decision['status'], alive=True)
        c['enabled'] = True
    # El catálogo privado exige verificación incluso para las leyendas heredadas.
    db['reviewedLegends'] = True
    return db, conflicts
