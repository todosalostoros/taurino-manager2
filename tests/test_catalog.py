import json
import unittest
from datetime import date
from pathlib import Path

MARKET = json.loads((Path(__file__).resolve().parents[1] / 'data/market.json').read_text(encoding='utf-8'))


class DocumentaryAudit(unittest.TestCase):
    def test_matadors(self):
        matadors = {p['name']:p for p in MARKET['p'] if p['cat']=='Corrida'}
        self.assertEqual(len(matadors),145)
        for p in matadors.values():
            self.assertEqual(date.fromisoformat(p['date']).isoformat(),p['date'])
            self.assertIs(type(p['confirm']),bool)
        corrections = {
            'Rubén Sanz':('2009-06-27',True),
            'Cristian Escribano':('2011-09-11',True),
            'Juan Miguel':('2018-02-11',False),
            'Alejandro Conquero':('2022-07-30',False),
            'Alberto Durán':('2013-06-29',False),
            'Andy Younes':('2017-09-16',False),
            'Francisco Expósito':('2022-09-12',False),
            'Emilio Serna':('2004-03-14',False),
            'Guillermo García Pulido':('2024-02-11',False),
            'Imanol Sánchez':('2013-09-09',False),
            'Juan Carlos Cubas':('2004-11-28',False),
            'Manuel Perera':('2022-05-07',False),
            'Rafael de Julia':('2001-04-15',True),
            'Tomás Campos':('2014-06-22',False),
            'Calita':('2009-11-22',True),
            'Fermín Rivera':('2005-11-06',True),
            'Juan Pablo Sánchez':('2010-09-18',True),
            'Luis David Adame':('2016-09-18',True),
            'Pérez Mota':('2007-07-23',True),
        }
        for name,expected in corrections.items():
            p=matadors[name]
            self.assertEqual((p['date'],p['confirm']),expected,name)

    def test_identities(self):
        people={p['id']:p for p in MARKET['p']}
        ids=MARKET['legends']
        self.assertEqual(len(ids),29)
        self.assertEqual(len(set(ids)),29)
        self.assertEqual([i for i in ids if people[i]['cat']!='Leyenda'],[])
        self.assertEqual(people['p0-81']['name'],'Uceda Leal')
        self.assertEqual(people['p0-81']['cat'],'Corrida')
        for i in ids:
            self.assertEqual(sum(p['name']==people[i]['name'] for p in MARKET['p']),1)
            self.assertNotIn('birth', people[i])
        self.assertEqual([people[f'l{i}']['name'] for i in range(11)],[
            'José Tomás','El Juli','Enrique Ponce','César Rincón','Espartaco',
            'Joselito (José Miguel Arroyo)','Juan José Padilla','Francisco Rivera Ordóñez',
            'Javier Conde','El Fundi','Juan Mora'])

    def test_cantera(self):
        people = MARKET['p']
        new = [p for p in people if p['cat'] == 'Novillada sin picar']
        links = [p for p in people if 'canteraRank' in p]
        self.assertEqual(len(new), 47)
        self.assertEqual(sorted([p['rank'] for p in new] + [p['canteraRank'] for p in links]), list(range(1,53)))
        self.assertEqual({p['id'] for p in links}, {'p1-70','p1-104','p1-111','p1-112','p1-88'})
        self.assertTrue(all(p['cat']=='Novillada picada' for p in links))
        for p in new + links:
            self.assertEqual(sum(q['name']==p['name'] for q in people), 1)
        self.assertTrue(all(p['id'].startswith('sp-') and not p.get('fiction') for p in new))
        self.assertIn('Frascuelo', [p['name'] for p in people if p['id'] in MARKET['legends']])
