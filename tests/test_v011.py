"""Pruebas v0.11: agenda, tesorería, festivales, informes y compatibilidad."""
import shutil
import unittest
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(__file__).resolve().parents[1] / "index.html"


class V011(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=shutil.which("chromium"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.p = self.browser.new_page()
        self.errors = []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)))
        self.p.on("dialog", lambda d: d.accept())
        self.p.route("http://localhost/", lambda r: r.fulfill(path=HTML))
        self.p.goto("http://localhost/")
        self.p.set_default_timeout(5000)
        self.js = self.p.evaluate
        self.js("""() => {
          window.mad = venue("Las Ventas").id;
          window.jerez = venue("Jerez de la Frontera").id;
          window.illescas = venue("Illescas").id;
          window.sot = venue("Sotillo de la Adrada").id;
          fresh("custom","2027-01-01",[mad,jerez,illescas,sot],10000000);
        }""")

    def tearDown(self):
        self.p.close()
        self.assertEqual(self.errors, [])

    def test_agenda_multiplaza(self):
        self.assertTrue(self.js("""() => {
          const s=v011AgendaHtml();
          return [mad,jerez,illescas,sot].every(id=>s.includes(V[id].name))
            && S.events.every(e=>s.includes(effectiveType(e)))
            && !s.includes("Capital y compromisos por plaza") && !home().includes("Tesorería cronológica");
        }"""))
        self.p.locator("select").first.select_option("Mes")
        self.assertEqual(self.js("v011Agenda.mode"), "Mes")
        self.js("v011Agenda.mode='Lista';v011Agenda.status='Firmado';render()")
        self.assertTrue(self.js("v011AgendaHtml().includes('Todas las plazas')"))
        self.js("v011Agenda.status='Todos';v011Open(S.events.find(e=>e.vid===sot).id)")
        self.assertEqual(self.js("[scope,tab]"), [self.js("sot"), "Cartel"])

    def test_festival_six_and_no_duplicates(self):
        self.assertTrue(self.js("""() => {
          const e=S.events.find(x=>x.vid===mad&&x.status==="Pendiente");
          e.type=e.initialType="Festival";const d=draftFor(e);
          const pool=options(d,e).filter(p=>p.cat==="Corrida").sort((a,b)=>a.rank-b.rank);
          d.ids=pool.slice(8,14).map(p=>p.id);
          d.gid=DB.g.find(g=>g.kind==="toros"&&stock(g)-used(g.id)>=6).id;
          d.price=65;
          const q=quote(d,e);
          window.festival={e,d};
          return d.format===4&&allocation(d).length===6
            &&resCount(d)===6&&q.feeLines.length===6
            &&d.ids.length===new Set(d.ids).size && !validate(d,e);
        }"""))
        self.assertTrue(self.js("sign(festival.d,true)"))
        self.assertTrue(self.js("validSave(S)"))
        self.assertTrue(self.js("""() => {
          const x=festival.e.contract;
          return x.format===4&&x.res===6&&x.feeLines.every(l=>l.res===1);
        }"""))
        self.js("cancel(festival.e.id)")
        self.assertTrue(self.js("""() => festival.e.status==="Pendiente" && !festival.e.contract && validSave(S)"""))

    def test_cash_projection_and_transfers(self):
        self.assertEqual(self.js("""() => {
          const e={date:"2027-05-01",q:{cost:80,price:1,forecast:{low:100}}};
          const game={accounts:{v:{cash:100}},events:[{vid:"v",date:"2027-05-01",status:"Firmado",contract:e.q}]};
          const valid=v011Projected("v",{date:"2027-06-01",q:{cost:110,price:1,forecast:{low:0}}},null,game);
          const bad=v011Projected("v",{date:"2027-06-01",q:{cost:130,price:1,forecast:{low:0}}},null,game);
          return [valid.solvent,bad.solvent,valid.initial,game.accounts.v.cash];
        }"""), [True, False, 100, 100])
        self.assertTrue(self.js("""() => {
          const total=S.cash,source=S.accounts[mad].cash,dest=S.accounts[sot].cash;
          const err=v011Transfer(mad,sot,1000);
          return !err&&S.cash===total&&S.accounts[mad].cash===source-1000
            &&S.accounts[sot].cash===dest+1000&&validSave(S);
        }"""))
        self.assertTrue(self.js("""() => {
          const from=S.accounts[mad].cash,to=S.accounts[sot].cash;
          return !!v011Transfer(mad,sot,from+1)
             &&S.accounts[mad].cash===from&&S.accounts[sot].cash===to;
        }"""))
        self.p.reload()
        self.assertTrue(self.js("validSave(S) && S.transfers.length===1"))

    def test_legends_and_inventory(self):
        self.assertEqual(self.js("""() => {
          const jt=DB.p.find(p=>p.name==="José Tomás");
          const jul=DB.p.find(p=>p.name==="El Juli");
          const g=DB.g.find(g=>g.kind==="toros"&&g.res>100);
          const old=stock(g);g.availability2027=141;
          const explicit=stock(g);g.availability2027=old;
          return [fee(jt,{cat:1},2,"Corrida"),fee(jul,{cat:1},2,"Corrida"),
                  fee(jt,{cat:1},1,"Festival"),old,explicit];
        }"""), [600000, 425000, 132000, 90, 141])

    def test_historical_report_and_generations(self):
        self.assertTrue(self.js("""() => {
          const e=S.events.find(x=>x.vid===sot);
          const d=draftFor(e);d.ids=options(d,e).filter(p=>p.cat===d.type).slice(-3).map(p=>p.id);
          d.gid=DB.g.find(g=>g.kind==="toros"&&stock(g)-used(g.id)>=6).id;
          d.price=30;
          if(validate(d,e))return false;
          sign(d,true);play(e.id);
          const r=v011Report(S);
          if(r.income!==e.result.income||r.cost!==e.contract.cost||
             r.profit!==e.result.profit||r.attendance!==e.result.attendance)return false;
          for(const x of S.events)if(x.status==="Firmado")cancel(x.id);
          nextYear();
          return S.year===2028&&S.archive[0].report.year===2027
            &&S.reports.length===1 && Object.keys(S.roster).length===2
            &&validSave(S);
        }"""))
        self.p.reload()
        self.assertTrue(self.js("validSave(S) && S.reports.length===1"))

    def test_local_memory_and_office(self):
        self.assertTrue(self.js("""()=>{
          const e=S.events.find(x=>x.vid===sot);
          const d=proposalCandidates({...draftFor(e),type:"Festival",format:4},e)[0].d;
          S.plans[e.id]=d;
          if(!officeActions(e).includes("directSign")||!directSign(e.id))return false;
          const before=S.cash;
          play(e.id);
          const r=v011Report();
          if(!validSave(S)||S.cash-before!==r.profit||r.events!==1)return false;
          const stored=JSON.stringify(reputation(sot));
          if(!d.ids.every(id=>reputation(sot)[id]?.n===1&&!reputation(mad)[id]))return false;
          nextYear();
          return stored===JSON.stringify(reputation(sot))&&trackRecord(sot).includes(V[sot].name)&&validSave(S);
        }"""))
        self.p.reload()
        self.assertTrue(self.js('Object.keys(reputation(S.venues[3])).length===6 && validSave(S)'))

    def test_transition_and_promotion(self):
        self.assertTrue(self.js("""()=>{
          advanceBy('week');
          if(!document.querySelector('.datepass')||S.date!=='2027-01-08')return false;
          advanceDate('2027-12-31');
          const promoted=S.rivals.filter(e=>e.candidate);
          return promoted.some(e=>e.type==='Corrida') && promoted.some(e=>e.type==='Novillada picada') &&
           promoted.every(e=>e.result && professional(e.candidate).cat===e.type)&&validSave(S);
        }"""))

    def test_inventory_by_modality(self):
        self.assertEqual(self.js("""()=>['toros','novillos','rejones'].map(k=>{
          const pool=DB.g.filter(g=>g.kind===k);
          return [pool.length,pool.reduce((n,g)=>n+stock(g),0)];
        })"""),[[282,5840],[190,3372],[139,2028]])
        self.assertTrue(self.js("""()=>{
          const e=S.events.find(e=>e.vid===mad);
          const d={...draftFor(e),type:'Rejones'};
          d.ids=options(d,e).slice(0,3).map(p=>p.id);
          const cattle=DB.g.find(g=>g.kind==='toros' && stock(g)-used(g.id)>=6 &&
            DB.g.some(h=>h.kind==='rejones'&&h.name===g.name&&stock(h)-used(h.id)>=6));
          const mounted=DB.g.find(h=>h.kind==='rejones'&&h.name===cattle.name);
          const previous=used(mounted.id),other=used(cattle.id);
          if(!validate({...d,gid:cattle.id},e)||!sign({...d,gid:mounted.id},true))return false;
          if(used(mounted.id)!==previous+6||used(cattle.id)!==other||!validSave(S))return false;
          cancel(e.id);
          return used(mounted.id)===previous && used(cattle.id)===other &&
            S.rivals.every(x=>x.lots.every(l=>herdOK(G[l.gid],x.type)));
        }"""))

    def test_v012_documentary(self):
        self.assertEqual(self.js("""()=>{
          const count=k=>DB.g.filter(g=>g.kind===k);
          return [['toros','novillos','rejones'].map(k=>[count(k).length,count(k).reduce((a,g)=>a+stock(g),0)]),
            DB.v.filter(v=>v.fair12).length,S.events.filter(e=>e.vid===illescas).map(e=>e.date),
            new Set(DB.p.map(p=>p.id)).size,DB.p.length,yearRanks(null,'Corrida').length];
        }"""), [[[282,5840],[190,3372],[139,2028]],59,['2027-03-11','2027-03-12','2027-09-05'],407,407,145])

    def test_release_and_archive(self):
        self.assertTrue(self.js("""()=>{
          const cash=S.cash,original=S.accounts[mad].cash+S.accounts[sot].cash;
          nextYear([],[sot]);
          return S.year===2028&&S.cash===cash&&S.accounts[mad].cash===original&&
            !S.accounts[sot]&&S.archive[0].accounts[sot]&&S.rivalQueue.some(x=>x.vid===sot)
            &&yearRanks(S.archive[0],"Corrida").length>0&&validSave(S);
        }"""))
        self.p.reload()
        self.assertTrue(self.js('S.year===2028&&validSave(S)'))

    def test_mobile_search_and_cards(self):
        self.p.set_viewport_size({"width":390,"height":844})
        self.js('edit(S.events.find(e=>e.type==="Corrida").id)')
        field=self.p.locator('.finder').first
        field.fill('pErEz')
        self.assertIn("Pérez",field.evaluate("el=>el.nextElementSibling.textContent"))
        field.fill('')
        self.js('showCard(venue("Nimes").id)')
        self.assertIn("Nimes",self.p.locator("dialog.record").inner_text())
        self.p.locator("dialog.record button").first.click()
        self.js('showCard(DB.p[0].id)')
        self.assertIn("Talavante",self.p.locator("dialog.record").last.inner_text())

    def test_six_independent_offers(self):
        self.assertTrue(self.js("""()=>{
          const e=S.events.find(x=>x.vid===mad);
          e.type=e.initialType="Festival";
          draft=draftFor(e);
          const d=draft;
          d.ids=DB.p.filter(p=>p.cat==="Leyenda"&&active(p)).slice(0,6).map(p=>p.id);
          d.gid=DB.g.find(g=>g.kind==="toros"&&stock(g)-used(g.id)>=6).id;
          d.price=65;
          const [a,b]=d.ids;
          deal(a,"accept");deal(b,"bid",1);
          if(d.offers[a].state!=="Aceptada"||d.offers[b].state!=="Contraoferta"||offersReady(d,e))return false;
          for(const id of d.ids.slice(1))deal(id,"accept");
          return offersReady(d,e)&&sign(d,true)&&validSave(S);
        }"""))

    def test_seed_groups_and_merit(self):
        self.assertTrue(self.js("""()=>{
          const p={...DB.p[0],acts:1},st=S.stats[p.id]={acts:12};
          const group=feeGroup(p);st.acts++;
          const seed=S.rng,first=Array.from({length:2000},draw);
          S.rng=seed;
          const rate=points=>adjustment({acts:13,points,weight:13},13).rate;
          return first.every(x=>x===draw())&&group==='C'&&feeGroup(p)==='B'&&
            rate(0)===0&&rate(-20)<0&&rate(20)>0&&rate(-100)>=-.10&&rate(100)<=.25;
        }"""))

    def test_profile_distribution_and_stock(self):
        self.assertTrue(self.js("""()=>{
          const pool=DB.p.filter(p=>p.cat==="Corrida").sort((a,b)=>ratings(b).ability-ratings(a).ability);
          const [top]=pool,low=pool.at(-1),v=V[sot];
          const odds=DB.g.filter(g=>g.kind==="toros").map(g=>outcome(top,v,g).chance);
          const sample=Array.from({length:30000},draw);
          const count=(p,v)=>sample.filter(x=>x<outcome(p,v,DB.g[0]).chance).length;
          return Math.max(...odds)>Math.min(...odds)&&count(top,v)>count(low,v)
            &&count(top,v)>count(top,V[mad])&&pool.every(p=>fee(p,v,2,p.cat)>=minFee(p,v,2,p.cat));
        }"""))

    def test_offer_premium_and_revalidation(self):
        self.assertTrue(self.js("""()=>{
          const e=S.events.find(x=>x.vid===sot);
          const d=draftFor(e),jt=DB.p.find(p=>p.name==="José Tomás");
          d.type="Corrida";d.ids=[jt.id,...DB.p.filter(p=>p.cat==="Corrida").slice(-2).map(p=>p.id)];
          d.gid=DB.g[0].id;
          const c=conditions(jt.id,d,e);
          d.offers={[jt.id]:{key:c.key,state:"Aceptada",amount:c.ask,surcharge:c.surcharge}};
          d.gid=DB.g[1].id;
          return c.ask>1.2*c.base&&!offerFor(d,e,jt.id)&&!offersReady(d,e);
        }"""))
