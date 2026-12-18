"""Inventario: solo existencias explícitas 2027, no ganado lidiado 2026."""
import sys
import tempfile
import unittest
from pathlib import Path
from openpyxl import Workbook

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from import_inventory import read_inventory


class InventoryImport(unittest.TestCase):
    def test_explicit_and_unbounded(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "explicit.xlsx"
            wb = Workbook()
            ws = wb.active
            ws.title = "Ganaderías corridas"
            ws.append(["Ganadería", "Reses disponibles 2027"])
            ws.append(["Victoriano del Río Cortés", 140])
            wb.save(path)
            self.assertEqual(read_inventory(path)["g1"], 140)

    def test_historical_lidiadas_not_inventory(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "history.xlsx"
            wb = Workbook()
            ws = wb.active
            ws.title = "Ganaderías corridas"
            ws.append(["Ganadería", "Reses lidiadas"])
            ws.append(["Victoriano del Río Cortés", 140])
            wb.save(path)
            with self.assertRaisesRegex(ValueError, "No hay disponibilidades explícitas"):
                read_inventory(path)

    def test_new_herd(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'new.xlsx'
            wb = Workbook()
            ws = wb.active
            ws.title = 'Novillos'
            ws.append(['Hierro','Disponibles 2027'])
            ws.append(['Ficha sintética', 0])
            wb.save(path)
            new = dict(id='gan-test', name='Ficha sintética',kind='novillos')
            self.assertEqual(read_inventory(path,[new]),{'gan-test':0})
            with self.assertRaises(ValueError):
                read_inventory(path,[dict(new,kind='toros')])

    def test_confirmed_catalog(self):
        import json
        from import_inventory import norm
        base = json.loads((ROOT/'data/market.json').read_text(encoding='utf8'))['g']
        inv = json.loads((ROOT/'data/inventory_2027.json').read_text(encoding='utf8'))
        rows = base + inv['additions']
        qty = inv['availability']
        self.assertEqual(len(rows),611)
        self.assertEqual(len({(g['kind'],norm(g['name'])) for g in rows}),611)
        self.assertEqual(set(qty),{g['id'] for g in rows})
        for kind, expected in [('toros',(282,6881,13,219)),('novillos',(190,3574,0,185)),('rejones',(139,2284,139,0))]:
            pool = [g for g in rows if g['kind']==kind]
            self.assertEqual((len(pool),sum(qty[g['id']] for g in pool),
                              sum('res' not in g for g in pool),
                              sum('res' in g and g['res']!=qty[g['id']] for g in pool)),expected)
