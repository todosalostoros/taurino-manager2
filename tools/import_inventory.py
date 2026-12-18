"""Importador seguro de inventario 2027: no confunde reses lidiadas con disponibles.

Uso: python tools/import_inventory.py ARCHIVO.xlsx
Se requiere una columna titulada "Disponibles 2027" o "Reses disponibles 2027".
No se publica el Excel, solo los cupos explícitos emparejados por identidad y categoría.
"""
import json
import re
import sys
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


def read_inventory(path, additions=()):
    book = load_workbook(path, read_only=True, data_only=True)
    market = json.loads((ROOT / "data" / "market.json").read_text(encoding="utf-8"))
    by_name = {}
    ids = {g["id"] for g in market["g"]}
    for item in additions:
        uid = item["id"]
        if not re.fullmatch(r"gan-[a-z0-9-]+", uid) or uid in ids or item["kind"] not in ("toros", "novillos") or not norm(item["name"]):
            raise ValueError(f"Alta inválida: {uid}")
        ids.add(uid)
    for g in market["g"] + list(additions):
        by_name.setdefault((norm(g["name"]), g["kind"]), []).append(g)
    found, ignored, processed = {}, [], 0
    try:
        for ws in book:
            sheet = norm(ws.title)
            if "novill" in sheet:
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
                if len(matches) != 1:
                    ignored.append(f"{ws.title}: {name} ({len(matches)} coincidencias)")
                    continue
                id_ = matches[0]["id"]
                if id_ in found:
                    raise ValueError(f"Ganadería duplicada en el inventario: {id_}")
                found[id_] = int(raw)
    finally:
        book.close()
    if not processed or not found:
        raise ValueError("No hay disponibilidades explícitas de 2027. La columna 'Reses lidiadas' no es inventario.")
    if ignored:
        raise ValueError("Coincidencias ambiguas o desconocidas; no se escribe un inventario parcial: " + "; ".join(ignored[:12]))
    if any(item["id"] not in found for item in additions):
        raise ValueError("Alta sin existencias documentadas")
    return found


def main():
    if len(sys.argv) not in (2,3):
        raise SystemExit("Uso: python tools/import_inventory.py ARCHIVO.xlsx [ALTAS.json]")
    additions = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")) if len(sys.argv)==3 else []
    additions = [{k: item[k] for k in ("id","kind","name")} for item in additions]
    rows = read_inventory(Path(sys.argv[1]), additions)
    OUT.write_text(json.dumps({"year": 2027, "availability": rows, "additions": additions}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(rows)} cupos documentados: {OUT}. No se ha modificado la base histórica.")


if __name__ == "__main__":
    main()
