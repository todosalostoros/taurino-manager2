"""Prueba de extremo a extremo sin leer ni modificar data/raw del usuario."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class PrivateBuild(unittest.TestCase):
    def test_pipeline(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ('tools', 'src'):
                shutil.copytree(ROOT / name, root / name)
            (root / 'data').mkdir()
            for name in ('market.json', 'calendar.json'):
                shutil.copy(ROOT / 'data' / name, root / 'data')
            base = json.loads((root / 'data/market.json').read_text(encoding='utf-8'))
            person = base['p'][0]
            book = Workbook()
            sheet = book.active
            sheet.title = 'Test'
            sheet.append(['ID', 'N', 'R', 'A'])
            sheet.append([person['id'], person['name'], 9999, None])
            sheet.append(['test', 'Fixture P', 8, 2])
            book.save(root / 'old.xlsx')
            sheet['D3'] = None
            legends = book.create_sheet('Leyendas')
            legends.append(['N', 'A'])
            for name in [person['name'], 'Fixture L', 'Fixture Unknown']:
                legends.append([name, None])
            book.save(root / 'new.xlsx')
            spec = dict(sheet='Test', group='p', key='ID', ids={'test':'test-p'},
                        constants={'cat':'Corrida'}, fields={'name':'N','rank':'R','acts':'A'})
            verified = dict(identity_verified=True, alive=True, status='retirado',
                            birth='1950-06-01', evidence='test', rank=2)
            from tools.catalog import normalize
            config = {'sheets':[dict(spec,source=t) for t in ('previous','current')],
                      'legends':{normalize(person['name']):dict(verified,id='blocked'),
                                 'fixturel':dict(verified,id='test-l')}}
            (root / 'config.json').write_text(json.dumps(config),encoding='utf-8')

            def command(*args):
                subprocess.run([sys.executable,*args], cwd=root, check=True, capture_output=True)

            args = ('tools/import_excel.py','old.xlsx','new.xlsx','--name','N','--age','A','--config','config.json')
            command(*args)
            market = root / 'data/raw/market.private.json'
            first = market.read_bytes()
            command(*args)
            self.assertEqual(first,market.read_bytes())
            db=json.loads(first)
            self.assertEqual(db['p'][:len(base['p'])],base['p'])
            self.assertEqual(db['p'][-2]['acts'],2)
            self.assertEqual(db['p'][-1]['id'],'test-l')
            self.assertEqual(len(db['p']),len(base['p'])+2)
            self.assertEqual(sum(c['enabled'] for c in db['legendCandidates']),1)
            command('tools/build.py','--private')
            self.assertFalse((root / 'index.html').exists())
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
                page=browser.new_page()
                page.route('http://localhost/',lambda r:r.fulfill(path=root/'data/raw/index.private.html'))
                page.goto('http://localhost/')
                self.assertEqual(page.evaluate("""()=>{
                  fresh('isidro','2027-01-01',[venue('Las Ventas').id],10000000);
                  S.legendOK=true;
                  return ['2030-05-31','2030-06-01'].map(d=>eligible(P['test-l'],'Festival',d));
                }"""),[True,False])
                browser.close()
