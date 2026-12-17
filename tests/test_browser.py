import shutil
import unittest
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(__file__).resolve().parents[1] / 'index.html'


class Game(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=shutil.which('chromium'))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = p = self.browser.new_page()
        self.errors = []
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        p.on('dialog', lambda d: d.accept())
        p.route('http://localhost/', lambda r: r.fulfill(path=HTML))
        p.goto('http://localhost/')
        p.set_default_timeout(4000)
        self.js = p.evaluate
        self.js("""window.madrid=venue('Las Ventas').id;window.sotillo=venue('Sotillo de la Adrada').id;
        window.startFair=()=>fresh('isidro','2027-01-01',[madrid],10000000);
        window.first=()=>S.events[0];void 0;""")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def test_isidro(self):
        js = self.js
        js("startFair();change('Calendario')")
        self.page.get_by_text('Preparar borradores', exact=True).first.click()
        self.assertEqual(js('[new Set(S.events.map(e=>e.date)).size, fairDrafts().length,reserved()]'), [27,27,0])
        js('window.last=draftOf(S.events.at(-1));window.original=last.price; last.price=301')
        self.assertEqual(js('[commitFair(true).signed,reserved(),fairDrafts().length]'), [0,0,27])
        js('last.price=original')
        self.page.get_by_text('Firmar borradores', exact=True).first.click()
        self.assertEqual(js('[S.events.filter(e=>e.contract).length,reserved()]'), [27,9147607])
        self.page.reload()
        self.assertTrue(js('validSave(S) && S.events.length===27'))
        js('window.frozen=JSON.stringify(S.events.map(e=>e.contract)); for(const e of S.events){play(e.id);play(e.id)}')
        self.assertTrue(js("""S.journal.length===27 && reserved()===0 &&
            frozen===JSON.stringify(S.events.map(e=>e.contract)) &&
            S.cash===S.initial+S.events.reduce((a,e)=>a+e.result.income-e.contract.cost,0)
            && DB.g.every(g=>used(g.id)<=stock(g)) && validSave(S)"""))
        self.page.reload()
        self.assertEqual(js('S.journal.length'),27)

    def test_accounts(self):
        js = self.js
        js("fresh('custom','2027-01-01',[madrid,sotillo],10000000);scope=sotillo")
        self.assertEqual(js('localEvents().map(e=>e.date.slice(5))'),['05-30','09-06','09-07','09-09'])
        self.assertEqual(js('[available(madrid),available(sotillo)]'),[10000000,180000])
        js('prepareFair(true);commitFair(true)')
        self.assertTrue(js('reserved(sotillo)>0 && reserved(madrid)===0'))
        js('play(localEvents().find(e=>e.contract).id)')
        self.assertTrue(js('S.accounts[madrid].cash===10000000 && S.accounts[sotillo].cash===180000+S.journal[0].profit'))
        js('for(const e of localEvents()) if(e.contract) play(e.id); nextYear()')
        self.assertTrue(js('S.year===2028 && S.archive[0].journal.length>0 && !S.journal.length && validSave(S)'))

    def test_migration(self):
        js = self.js
        js("""startFair();const old=structuredClone(S);old.version=7;delete old.journal;delete old.plans;
        localStorage.removeItem(key);localStorage.setItem(stableKey,JSON.stringify(old))""")
        self.page.reload()
        self.assertEqual(js('[S.version,S.journal.length]'),[8,0])
        js("""async()=>{const bad=structuredClone(S);bad.events[0].status='Firmado';
          await importGame(new Blob([JSON.stringify(bad)]))}""")
        self.assertTrue(js("S.events[0].status==='Pendiente' && !calendarDate('2027-02-30') && calendarDate('2028-02-29')"))

    def test_lots(self):
        js = self.js
        js("""startFair(); prepareFair(true); window.d=draftOf(first());window.a=lotsOf(d)[0].gid,
          window.b=DB.g.find(g=>g.id!==a && herdOK(g,d.type)&&stock(g)-used(g.id)>=4).id;
          d.lots=[{gid:a,res:2},{gid:b,res:4}]; window.baseline=[used(a),used(b)]""")
        self.assertTrue(js('sign(d,true) && used(a)===baseline[0]+2 && used(b)===baseline[1]+4'))
        js('cancel(first().id)')
        self.assertEqual(js('[used(a),used(b)]'),js('baseline'))

    def test_partial_results(self):
        # Un mismo umbral separa las probabilidades de dos hierros.
        self.assertEqual(self.js("""()=>{
            startFair();
            const sorted=DB.g.filter(g=>g.kind==='toros' && g.res>0).sort((a,b)=>a.res-b.res);
            const a=sorted[0], b=sorted.at(-1), p=DB.p[0];
            const q={gid:a.id,lots:[{gid:a.id,res:1},{gid:b.id,res:1}],
                     feeLines:[{id:p.id,res:2}]};
            const before=Math.random;
            Math.random=()=>.23+(1-p.rank/100)*.22-.13+(a.res+b.res)*.0002;
            try {
              const lines=scoreEvent(q,V[madrid]); recordHerd(q,lines);
              return [S.herdStats[a.id].ears,S.herdStats[b.id].ears];
            } finally { Math.random=before; }
        }"""),[0,1])

    def test_rivals(self):
        self.assertTrue(self.js("""()=>{
          function opening(){
            Math.random=()=>0.5; // Mismos resultados deportivos en ambas simulaciones.
            startFair(); advanceCircuit('2027-03-01');
            return JSON.stringify(S.rivals.map(e=>[e.id,e.ids,e.lots]));
          }
          const firstRun=opening();
          return S.rivals.length>0 && firstRun===opening();
        }"""))

    def test_views_and_export(self):
        js = self.js
        js("""startFair(); for(const [,pages] of navGroups) for(const name of pages) change(name);
          change('Calendario'); for(const view of ['Mes','Semana','Feria','Lista']) switchView(view);
          edit(first().id);getProposals();useProposal(0);change('Despacho')""")
        with self.page.expect_download() as download:
            js('exportGame()')
        data = download.value.path().read_text(encoding='utf-8')
        before = js('JSON.stringify(S)')
        js('startFair()')
        self.page.evaluate('async data=>await importGame(new Blob([data]))', data)
        self.assertEqual(js('JSON.stringify(S)'),before)

    def test_isolated_migration(self):
        original = self.js("""()=>{
            startFair();prepareFair(true);commitFair(true);
            const old={...S,version:7};
            localStorage.setItem(stableKey,JSON.stringify(old));
            localStorage.removeItem(key);
            return localStorage.getItem(stableKey);
        }""")
        self.page.reload()
        self.assertEqual(self.js('S.version'),8)
        self.js('play(S.events[0].id)')
        self.page.reload()
        self.assertEqual(self.js('S.journal.length'),1)
        self.assertEqual(self.js('localStorage.getItem(stableKey)'), original)

    def test_reject_inconsistent_saves(self):
        invalid = self.js("""async()=>{
          startFair(); prepareFair(true); commitFair(true);
          const before=JSON.stringify(S), saved=localStorage.getItem(key);
          const cases={
            budget:x=>{x.accounts[madrid].cash=x.cash=1},
            overspend:x=>{x.accounts[madrid].initial=x.initial=x.accounts[madrid].cash=x.cash=1},
            date:x=>{x.events[0].date='2027-02-30'},
            professional:x=>{x.events[0].contract.ids[0]='missing'},
            type:x=>{x.events[0].type='Festival'},
            fee:x=>{x.events[0].contract.feeLines[0].fee++},
            lot:x=>{x.events[0].contract.lots[0].res++},
            stock:x=>{
              const g=DB.g.find(g=>g.kind==='toros' && stock(g)<6);
              const q=x.events.find(e=>e.type==='Corrida').contract;
              const delta=lot(g,V[madrid],6)-lot(G[q.gid],V[madrid],6);
              q.gid=g.id;q.lots=[{gid:g.id,res:6}];q.cost+=delta;q.profit-=delta;
            },
            duplicate:x=>{
              const e=x.events[0], q=e.contract;
              const v=DB.v.find(v=>v.id!==madrid);
              x.rivals.push({id:'r:'+v.id+':'+e.date,vid:v.id,date:e.date,type:e.type,
                status:'Firmado',ids:q.ids,gid:q.gid,lots:q.lots});
            }
          };
          const failed=[];
          for(const [name,mutate] of Object.entries(cases)){
            const x=JSON.parse(before);mutate(x);
            if(validSave(x)) failed.push(name);
            await importGame(new Blob([JSON.stringify(x)]));
            if(JSON.stringify(S)!==before || localStorage.getItem(key)!==saved) failed.push('cambio: '+name);
          }
          return failed;
        }""")
        self.assertEqual(invalid, [])
