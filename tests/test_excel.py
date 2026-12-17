import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from openpyxl import Workbook
from tools.import_excel import extract, compare, review


class Import(unittest.TestCase):
    def test_workbook(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'test.xlsx'
            book = Workbook()
            sheet = book.active
            sheet.title = 'Leyendas'
            sheet.append(['ID', 'N', 'A', 'D'])
            sheet.append(['test', 'ÁBC', 55, datetime(2000, 3, 1)])
            sheet.append(['other', 'abc', 56, None])
            book.save(path)
            report = extract(path)
            self.assertEqual(report, extract(path))
            rows = report['sheets']['Leyendas']['rows']
            self.assertEqual(rows[0]['D'], '2000-03-01T00:00:00')
            group, = review(rows, [{'id':'p', 'name':'Abc'}], 'N', 'A', 'ID')
            self.assertEqual(group['matches'], ['p'])
            self.assertTrue(group['age_conflict'])
            self.assertFalse(group['enabled'])
            self.assertIsNone(group['eligible'])
            sheet.delete_cols(4)
            sheet['A2'] = 'other'
            book.save(path)
            with self.assertRaises(ValueError):
                compare(report['sheets'], extract(path)['sheets'], 'ID')
            sheet['A2'] = 'test'
            sheet['C2'] = 57
            book.save(path)
            diff = compare(report['sheets'], extract(path)['sheets'], 'ID')['Leyendas']
            self.assertEqual(diff['removed'], ['D'])
            self.assertEqual(diff['by_id']['changes'], {'test':['A']})
