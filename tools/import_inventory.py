"""Importador seguro de inventario 2027: no confunde reses lidiadas con disponibles.

Uso: python tools/import_inventory.py ARCHIVO.xlsx
El modo --director-2027 solo admite la revisión de tres modalidades confirmada.
No se publica el Excel, solo los cupos explícitos emparejados por identidad y categoría.
"""
import json
import re
import argparse
import hashlib
import unicodedata
from pathlib import Path
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "inventory_2027.json"
HEADERS = {"disponibles 2027", "reses disponibles 2027", "existencias 2027"}
NAME_HEADERS = {"ganaderia", "hierro", "nombre de la ganaderia", "nombre"}


def norm(value):
    text = unicodedata.normalize("NFKD", str(value or "")).casefold()
    return re.sub(r"\s+", " ", "".join(ch for ch in text if not unicodedata.combining(ch)).strip())


CONTROL = {"toros": (282, 6881), "novillos": (190, 3574), "rejones": (139, 2284)}


def read_inventory(path, additions=None, *, director=False):
    if additions is None:
        additions = []
    book = load_workbook(path, read_only=True, data_only=True)
    market = json.loads((ROOT / "data" / "market.json").read_text(encoding="utf-8"))
    by_name = {}
    ids = {g["id"] for g in market["g"]}
    for item in additions:
        uid = item["id"]
        if not re.fullmatch(r"gan-[a-z0-9-]+", uid) or uid in ids or item["kind"] not in CONTROL or not norm(item["name"]):
            raise ValueError(f"Alta inválida: {uid}")
        ids.add(uid)
    for g in market["g"] + list(additions):
        by_name.setdefault((norm(g["name"]), g["kind"]), []).append(g)
    found, ignored, processed = {}, [], 0
    totals = {kind: [0, 0] for kind in CONTROL}
    try:
        for ws in book:
            sheet = norm(ws.title)
            if "rejon" in sheet:
                kind = "rejones"
            elif "novill" in sheet:
                kind = "novillos"
            elif "corrida" in sheet or "toro" in sheet:
                kind = "toros"
            else:
                continue
            rows = ws.iter_rows(values_only=True)
            heads = []
            for row in rows:
                cells = [norm(x) for x in row]
                columns = [i for i, x in enumerate(cells) if x in HEADERS]
                if director and not columns and "reses lidiadas" in cells:
                    columns = [cells.index("reses lidiadas")]
                names = [i for i, x in enumerate(cells) if x in NAME_HEADERS]
                if columns and names:
                    heads = (names[0], columns[0])
                    break
            if not heads:
                continue
            processed += 1
            name_col, stock_col = heads
            for number, row in enumerate(rows, start=1):
                name = row[name_col] if name_col < len(row) else None
                raw = row[stock_col] if stock_col < len(row) else None
                if not name or raw is None:
                    continue
                if isinstance(raw, bool) or not isinstance(raw, (int, float)) or not float(raw).is_integer() or raw < 0:
                    raise ValueError(f"{ws.title} fila {number}: disponibilidad no entera/no negativa")
                matches = by_name.get((norm(name), kind), [])
                if director and not matches:
                    key = kind + "|" + norm(name)
                    uid = "gan-" + kind + "-" + hashlib.sha256(key.encode()).hexdigest()[:16]
                    item = dict(id=uid, kind=kind, name=str(name).strip())
                    additions.append(item)
                    matches = by_name[(norm(name), kind)] = [item]
                if len(matches) != 1:
                    ignored.append(f"{ws.title}: {name} ({len(matches)} coincidencias)")
                    continue
                id_ = matches[0]["id"]
                if id_ in found:
                    raise ValueError(f"Ganadería duplicada en el inventario: {id_}")
                found[id_] = int(raw)
                totals[kind][0] += 1
                totals[kind][1] += int(raw)
    finally:
        book.close()
    if not processed or not found:
        raise ValueError("No hay disponibilidades explícitas de 2027. La columna 'Reses lidiadas' no es inventario.")
    if ignored:
        raise ValueError("Coincidencias ambiguas o desconocidas; no se escribe un inventario parcial: " + "; ".join(ignored[:12]))
    if any(item["id"] not in found for item in additions):
        raise ValueError("Alta sin existencias documentadas")
    if director and (not ids.issubset(found) or any(tuple(totals[k]) != CONTROL[k] for k in CONTROL)):
        raise ValueError(f"El libro no coincide con los cupos confirmados: {totals}")
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("excel", type=Path)
    parser.add_argument("altas", type=Path, nargs="?")
    parser.add_argument("--director-2027", action="store_true",
                        help="Usar los totales confirmados por dirección para el libro de 611 filas")
    args = parser.parse_args()
    additions = json.loads(args.altas.read_text(encoding="utf-8")) if args.altas else []
    additions = [{k: item[k] for k in ("id","kind","name")} for item in additions]
    rows = read_inventory(args.excel, additions, director=args.director_2027)
    if OUT.exists():
        previous = json.loads(OUT.read_text(encoding="utf-8"))
        missing = set(previous["availability"]) - set(rows)
        if missing:
            raise ValueError(f"Se perderían {len(missing)} cupos existentes. Revisa las identidades.")
    result = {"year": 2027, "availability": rows, "additions": additions}
    if args.director_2027:
        result["source"] = "Reses lidiadas · cupos 2027 confirmados por dirección"
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(rows)} cupos, {len(additions)} altas, {sum(rows.values())} reses")


if __name__ == "__main__":
    main()
