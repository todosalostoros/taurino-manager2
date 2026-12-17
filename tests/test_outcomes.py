import unittest
from tools.outcomes import run


class Results(unittest.TestCase):
    def test_distribution(self):
        rows=run()
        for row in rows:
            self.assertEqual(sum(row[k] for k in ['silencios','ovaciones','vueltas','una','dos']),20000)
            self.assertGreater(row['vueltas'],0)
        for m in rows[:4]:
            for other in rows[4:]:
                if other['tipo']==m['tipo']:
                    self.assertLess(m['dos'],other['dos'])
                    self.assertLess(m['una']+2*m['dos'],other['una']+2*other['dos'])
                    if other['plaza']!='Real Maestranza de Caballería de Sevilla':
                        self.assertLess(m['hombros'],other['hombros'])
