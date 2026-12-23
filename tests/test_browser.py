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
        js('last.price=original;window.planned=fairDrafts().reduce((n,e)=>n+quote(draftOf(e),e).cost,0)')
        self.assertEqual(js('planned'),7443733)
        self.page.get_by_text('Firmar borradores', exact=True).first.click()
        self.assertEqual(js('[S.events.filter(e=>e.contract).length,reserved()]'), [27,js('planned')])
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
            const sorted=DB.g.filter(g=>g.kind==='toros' && g.res>0).sort((a,b)=>trophyOdds(DB.p[0],V[madrid],a,1).chance-trophyOdds(DB.p[0],V[madrid],b,1).chance);
            const a=sorted[0], b=sorted.at(-1), p=DB.p[0];
            const q={gid:a.id,lots:[{gid:a.id,res:1},{gid:b.id,res:1}],
                     feeLines:[{id:p.id,res:2}]};
            const before=draw;
            draw=()=>(trophyOdds(p,V[madrid],a,1).chance+trophyOdds(p,V[madrid],b,1).chance)/2;
            try {
              const lines=scoreEvent(q,V[madrid]); recordHerd(q,lines);
              return [S.herdStats[a.id].ears,S.herdStats[b.id].ears];
            } finally { draw=before; }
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
              const g=DB.g.find(g=>g.kind==='toros' && stock(g)===6);
              for(const {contract:q} of x.events.filter(e=>e.type==='Corrida').slice(0,2)){
              const delta=lot(g,V[madrid],6)-lot(G[q.gid],V[madrid],6);
              q.gid=g.id;q.lots=[{gid:g.id,res:6}];q.cost+=delta;q.profit-=delta;}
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

    def test_calendar_audit(self):
        from datetime import date, timedelta
        for year, easter in enumerate(('03-28','04-16','04-01','04-21','04-13'),2027):
            def days(start,end,weekday=None):
                a,b=[date.fromisoformat(f'{year}-{md}') for md in (start,end)]
                dates=[a+timedelta(days=i) for i in range((b-a).days+1)]
                return {d.strftime('%m-%d') for d in dates if weekday is None or d.weekday()==weekday}
            rules={
                'Real Maestranza de Caballería de Sevilla':{easter}|days('04-05','04-26')|days('05-10','05-31',6)|days('09-24','09-27'),
                'Bilbao':days('08-24','08-29'),
                'El Puerto de Santa María':days('08-06','08-08')|days('08-13','08-15'),
                'Murcia':days('09-10','09-15'),
                'Algeciras':days('07-25','07-28'),
                'Colmenar Viejo':days('08-30','09-04'),
                'Olivenza':days('03-05','03-07'),
                'Jerez de la Frontera':days('05-01','05-05'),
                'Mérida':{'04-25','05-05'},'Aranjuez':{'05-15','09-05'},
                'Badajoz (Nueva Plaza de)':days('06-20','06-25'),
                'Palma de Mallorca':days('08-01','08-31',5),
                'Plasencia':{'06-14','06-15'},'Toledo':{'06-10'},
                'León':days('06-20','06-24'),'Melilla':{'09-05'},
                'Segovia':{'06-24'},'Ávila':{'06-14','10-14'},
                'San Martín de Valdeiglesias':days('09-07','09-09'),
                'Sotillo de la Adrada':{'05-30','09-06','09-07','09-09'},
                'Valdemorillo':days('02-05','02-07')
            }
            names=['Las Ventas',*rules]
            own,rivals,fair=self.page.evaluate("""([year,names])=>{
              const ids=names.map(n=>venue(n).id),date=year+'-01-01';
              const collect=es=>Object.fromEntries(ids.map(id=>[V[id].name,
                es.filter(e=>e.vid===id).map(e=>e.date.slice(5))]));
              fresh('custom',date,ids,10000000);const own=collect(S.events);
              fresh('custom',date,[venue('Valencia').id],10000000);const rival=collect(S.rivalQueue);
              fresh('isidro',date,[madrid],10000000);
              return [own,rival,S.events.map(e=>e.date.slice(5))];
            }""",[year,names])
            self.assertEqual(len(fair),27)
            self.assertEqual(len(set(fair)),27)
            self.assertTrue(set(fair)<=days('05-08','06-14'))
            rules['Las Ventas']=days('03-01','10-12',6)|days('05-01','05-03')|set(fair)|days('06-07','06-14')|days('10-01','10-12')
            required = {
                'Las Ventas':days('03-01','10-12',6)|set(fair),
                names[1]:{easter}|days('05-10','05-31',6),
            }
            volumes = {'Las Ventas':59, names[1]:25, 'Colmenar Viejo':4,
                       'Jerez de la Frontera':3, 'Badajoz (Nueva Plaza de)':2, 'León':1}
            for name,allowed in rules.items():
                with self.subTest(year=year,venue=name):
                    actual = own[name]
                    self.assertEqual(actual, rivals[name])
                    self.assertEqual(actual, sorted(set(actual)))
                    self.assertEqual(len(actual),volumes.get(name,len(allowed)))
                    self.assertTrue(required.get(name,set()) <= set(actual) <= allowed)
                    if name=='Las Ventas':
                        for window in (days('05-01','05-03'),days('06-07','06-14'),days('10-01','10-12')):
                            self.assertTrue(set(actual) & window)
                    if name==names[1]:
                        self.assertTrue(set(actual) & days('04-05','04-26'))
                        self.assertTrue(set(actual) & days('09-24','09-27'))

    def test_window_priority(self):
        actual=self.js("""()=>{
          const rule={exact:['05-02','05-07'],weekly:[['Domingo',0,'05-01','05-09']],
            ranges:[['A','05-01','05-05'],['B','05-04','05-07']]};
          return [1,5,20].map(n=>documentedSlots(rule,2027,n).map(s=>s.date.slice(5)));
        }""")
        self.assertEqual(actual[0],['05-02','05-07','05-09'])
        self.assertEqual(len(actual[1]),5)
        self.assertTrue(set(actual[0])<=set(actual[1]))
        self.assertEqual(actual[2],[f'05-{i:02}' for i in [1,2,3,4,5,6,7,9]])

    def test_timeless_contracts(self):
        js=self.js
        js("""fresh('custom','2027-01-01',[madrid,sotillo],10000000);
          window.e=S.events.find(x=>x.vid===madrid && x.date==='2027-05-30');
          window.u=venue('Las Ventas'); window.candidate=DB.p.find(p=>p.name==='Uceda Leal');
          window.gid=DB.g.find(g=>g.kind==='toros' && stock(g)-used(g.id)>=12).id;
          window.f={...draftFor(e),type:'Festival',format:2,ids:[candidate.id],gid};""")
        self.assertTrue(js("!DB.legends.includes(candidate.id) && sign(f,true)"))
        self.assertTrue(js("""()=>{
          const other=S.events.find(x=>x.vid===sotillo && x.date===e.date);
          return busy(candidate.id,other.date,other.id) &&
           !options({...f,type:'Corrida'},other).some(p=>p.id===candidate.id) &&
           !sign({...f,id:other.id},true);
        }"""))
        js("""cancel(e.id); edit(e.id);draft={...f,type:'Corrida',premium:20};
          draft.ids=[DB.legends.find(id=>P[id].cat==='Leyenda' &&
             !response({...draft,ids:[id]},e))];render()""")
        self.assertTrue(js("""DB.legends.some(id=>P[id].cat==='Leyenda' &&
            response({...draft,ids:[id],premium:20},e).includes('rechaza'))"""))
        self.assertFalse(js('sign(draft,true)'))
        self.page.get_by_role('button',name='Aceptar ').first.click()
        self.assertTrue(js('!!draft.offers && !validate(draft,e)'))
        self.assertTrue(js('!!validate({...draft,offers:{}},e)'))
        self.assertTrue(js('sign(draft) && validSave(S)'))
        self.page.reload()
        self.assertTrue(js("S.events.some(e=>e.contract?.offers) && validSave(S)"))

    def test_calendar_sign_and_types(self):
        js=self.js
        js("startFair(); edit(first().id)")
        field=self.page.locator('select[onchange*="draft.type="]')
        for name in ['Rejones','Corrida','Rejones']:
            field.select_option(label=name)
            self.assertEqual(js('effectiveType(first())'),name)
        js("""draft=proposalCandidates(draft,first())[0].d;render();change('Calendario')""")
        self.page.reload()
        js("change('Calendario');focusDate(S.events[0].date)")
        for view in ['Mes','Semana','Feria','Lista']:
            js("switchView('"+view+"')")
            button=self.page.get_by_role('button',name='Contratar',exact=True)
            self.assertEqual(button.count(),1,view)
            self.assertIn('Rejones',button.locator('xpath=../..').inner_text())
        self.assertTrue(js("""circuitFilter='Mi empresa';competitors().includes('Rejones')"""))
        button.click()
        self.assertTrue(js("""S.events[0].initialType==='Corrida' && S.events[0].contract.type==='Rejones'
          && !directSign(S.events[0].id) && validSave(S)"""))
        js('cancel(S.events[0].id)')
        self.assertEqual(js('[effectiveType(S.events[0]),reserved()]'),['Rejones',0])
        js('commitFair(true);play(S.events[0].id)')
        self.assertTrue(js("results().includes('Rejones') && validSave(S)"))

    def test_price_curves(self):
        data=self.js("""()=>{
          startFair();const e=first(),cap=V[e.vid].cap;
          return [['Corrida',0],['Corrida',90],['Novillada picada',0]].map(([type,start])=>{
            const ids=DB.p.filter(p=>p.cat===type).slice(start,start+3).map(p=>p.id);
            const d={...draftFor(e),type,ids,gid:DB.g.find(g=>herdOK(g,type)&&stock(g)>=6).id};
            const quotes=Array.from({length:300},(_,i)=>quote({...d,price:i+1},e));
            const best=priceStrategies(quotes[0],cap)[2][1];
            return [best,quotes.every((q,i)=>q.attendance<=cap && q.attendance>=0 &&
              (!i||q.attendance<=quotes[i-1].attendance) && q.cost===quotes[0].cost),
              quotes[best-1].income===Math.max(...quotes.map(q=>q.income)),
              quotes[299].income<quotes[best-1].income && quotes[0].profit<quotes[best-1].profit,
              quotes[54].attendance/quotes[19].attendance];
          })
        }""")
        for r in data:
            self.assertTrue(all(r[1:4]),r)
        for other in data[1:]:
            self.assertGreater(data[0][0],other[0])
            self.assertGreater(data[0][-1],other[-1])

    def test_promotions(self):
        for kind in ['Corrida','Novillada picada','legacy']:
            with self.subTest(kind=kind):
                result=self.page.evaluate("""kind=>{
                  const legacy=kind==='legacy';
                  if(legacy) kind='Novillada picada';
                  const venueId=venue('Las Ventas').id;
                  fresh('isidro','2027-01-01',[venueId],10000000);
                  const e=S.events[0],before=JSON.stringify(DB);
                  if(peopleNow().some(p=>p.fiction)) return 'ficticio activo';
                  const id=legacy?'f0':DB.p.find(p=>p.cat===feeder[kind] && active(p) &&
                    !busy(p.id,e.date) && !promotionConflict(p.id,e)).id;
                  const teammates=order(DB.p.filter(p=>p.cat===kind &&active(p)&&!busy(p.id,e.date)).slice(0,2).map(p=>p.id));
                  const d={...draftFor(e),type:kind,promotion:true,ids:[...teammates,id],
                     gid:DB.g.find(g=>herdOK(g,kind)&&stock(g)-used(g.id)>=6).id};
                  const prev=professional(id).cat;
                  const later=S.events[1];
                  const other={...draftFor(later),type:prev,format:2,ids:[id],
                    gid:DB.g.find(g=>herdOK(g,prev)&&stock(g)-used(g.id)>=12).id};
                  if(!sign(other,true) || !validate(d,e))return 'conflicto previo';
                  cancel(later.id);
                  if(!sign(d,true) || professional(id).cat!==prev || !validSave(S))return 'firma '+validate(d,e);
                  if(legacy){
                    const saved=JSON.parse(JSON.stringify(S));
                    if(!validSave(saved)||!peopleNow().some(p=>p.id===id && p.fiction))return 'partida anterior';
                  }
                  if(!validate(other,later))return 'conflicto posterior';
                  if(kind==='Corrida' && e.contract.sequence[0]!==id)return 'lidia';
                  play(e.id);
                  const p=professional(id);
                  if(!validSave(S)||p.id!==id||p.cat!==kind||!S.stats[id]?.acts||
                    !eligible(p,kind,e.date)||eligible(p,prev,e.date)||JSON.stringify(DB)!==before)return 'promoción';
                  if(kind==='Corrida' && (p.date!==e.date||!p.confirm))return 'Madrid';
                  nextYear();
                  return validSave(S)&&professional(id).cat===kind && S.archive[0].stats[id].acts>0;
                }""",kind)
                self.assertIs(result,True)
                self.page.reload()
                self.assertEqual(self.js('professional(Object.keys(S.promotions)[0]).cat'),'Novillada picada' if kind=='legacy' else kind)

    def test_counters_and_blocked_advance(self):
        js=self.js
        js("""startFair();window.e=first();window.d=proposalCandidates(draftFor(e),e)[0].d;
          window.id=d.ids[0];S.plans[e.id]=d;""")
        self.assertEqual(js('professionalCounts(id,e).drafts'),1)
        self.assertTrue(js("directSign(e.id) && !directSign(e.id)"))
        self.assertEqual(js('const c=professionalCounts(id,e); [c.fair,c.venue,c.total-c.rival,c.drafts]'),[1,1,1,0])
        js("advanceBy('day');advanceBy('week');advanceBy('month')")
        self.assertEqual(js('S.date'),'2027-02-09')
        js("advanceDate(add(e.date,-2));advanceBy('week')")
        self.assertTrue(js("S.date===e.date && e.status==='Firmado' && S.rivals.some(r=>r.status==='Celebrado')"))
        js("window.b=professionalCounts(id,e);play(e.id)")
        self.assertTrue(js("professionalCounts(id,e).played===b.played+1 && professionalCounts(id,e).total===b.total"))
        self.assertTrue(js("professionals().includes('Borradores') && validSave(S)"))

    def test_expansion(self):
        js=self.js
        js("startFair();window.d=proposalCandidates(draftFor(first()),first())[0].d;sign(d,true);play(first().id)")
        cash=js('S.accounts[madrid].cash')
        js('nextYear([sotillo])')
        self.assertEqual(js('[S.year,S.accounts[madrid].cash,available(sotillo),S.events.filter(e=>e.vid===sotillo).length]'),[2028,cash,180000,4])
        self.assertTrue(js('validSave(S) && S.archive[0].journal.length===1 && !S.archive[0].accounts[sotillo]'))
        self.page.reload()
        self.assertEqual(self.js('S.year'),2028)

    def test_v010_storage(self):
        self.js("""startFair();const old=structuredClone(S);delete old.promotions;
          old.events.forEach(e=>delete e.initialType);
          localStorage.setItem(previousKey,JSON.stringify(old));localStorage.removeItem(key)""")
        self.page.reload()
        self.assertTrue(self.js("""validSave(S) && S.events.length===27"""))
        self.js("advanceBy('week')")
        self.assertEqual(self.js("[S.date,JSON.parse(localStorage.getItem(previousKey)).date]"),['2027-01-08','2027-01-01'])

    def test_calendar_rejection_and_next_event(self):
        js=self.js
        js("""startFair();window.e=first();window.d=proposalCandidates(draftFor(e),e)[0].d;
           S.plans[e.id]={...d,price:301};directSign(e.id)""")
        self.assertEqual(js('[tab,reserved(),draft.id===e.id]'),['Cartel',0,True])
        self.assertTrue(js("setPrice(d.price);change('Calendario');advanceBy('event');S.date===e.date&&reserved()===0"))
        js('closingReport()')
        self.page.locator('#expansion').select_option(value=js('sotillo'))
        self.page.get_by_role('button',name='Siguiente temporada',exact=True).click()
        self.assertEqual(js('[S.year,S.venues.length,validSave(S)]'),[2028,2,True])

    def test_alternative_editor(self):
        js=self.js
        js('startFair();edit(first().id)')
        self.page.locator('input[onchange*="draft.promotion"]').check()
        fields=self.page.locator('select[onchange*="draft.ids=Array"]')
        self.assertEqual(fields.count(),3)
        ids=js("""()=>{
            const e=first(),ps=peopleNow();
            return [...order(ps.filter(p=>allowedInSlot(p.id,draft,e,0)).slice(0,2).map(p=>p.id)),
              ps.find(p=>allowedInSlot(p.id,draft,e,2)&&!promotionConflict(p.id,e)).id];
        }""")
        for i in [2,0,1]:
            fields.nth(i).select_option(value=ids[i])
        self.page.locator('select[onchange*="draft.gid=this.value"]').first.select_option(index=1)
        self.assertTrue(js('complete(draft)&&!validate(draft,first())'))
        self.assertIn('Lidia:',self.page.locator('article').inner_text())
        self.page.get_by_role('button',name='Firmar contratos').click()
        self.assertTrue(js("first().status==='Firmado' && !S.promotions[first().contract.candidate]"))
