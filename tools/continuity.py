"""Twenty seasons, Nimes managed by rivals. Persist and reopen every year."""
import json
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
INIT = """()=>{
  window.persistGame=save;
  render=save=showResult=()=>{};
  window.digest=()=>hash(JSON.stringify([S.year,S.cash,S.stats,S.promotions,S.roster,
    S.archive.map(s=>[s.year,s.journal,yearRanks(s,"Corrida"),yearRanks(s,"Novillada picada")])]));
}"""
CHECK = """async()=>{
 const booked=new Set(), fairs=new Set();
 for(const e of [...S.events.filter(x=>x.contract),...S.rivals]){
   for(const id of (e.contract||e).ids){
     const key=id+":"+e.date;
     if(booked.has(key))throw Error(key);
     booked.add(key);
   }
   if(e.candidate){
     const key=e.vid+":"+e.cycle+":"+e.type;
     if(fairs.has(key)||!e.promotionBudget||e.promotionBudget.cost>e.promotionBudget.gross||
       e.promotionBudget.cost>budgetForShow(V[e.vid]))throw Error(key);
     fairs.add(key);
   }
 }
 const ids=peopleNow().map(p=>p.id);
 if(ids.length!==new Set(ids).size||!(await persistGame()))throw Error("Roster or save");
 return {digest:digest(),archive:S.archive.length,fiction:Object.keys(S.roster||{}).length,
  nimes:S.rivals.filter(x=>x.vid===venue("Nimes").id).length,bookings:booked.size,
  cash:S.cash,local:localStorage.getItem(key).length};
}"""

def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        p = browser.new_page()
        p.route('http://localhost/', lambda r: r.fulfill(path=ROOT/'index.html'))
        p.on("dialog", lambda d: d.accept())
        p.goto("http://localhost/")
        p.evaluate(INIT)
        p.evaluate("""()=>fresh('career','2027-01-01',
            ['Las Ventas','Sotillo de la Adrada'].map(n=>venue(n).id),10000000,2027)""")
        for i in range(20):
            row = p.evaluate((ROOT/'tools/benchmark.js').read_text(), i)
            details = p.evaluate(CHECK)
            assert row["year"] == 2027+i and details["archive"] == i and details["fiction"] == 2*i
            p.reload()
            p.evaluate("ready")
            p.evaluate(INIT)
            assert p.evaluate("auditSave(S);digest()") == details["digest"]
            print(json.dumps({**row, **details},ensure_ascii=False),flush=True)
        browser.close()

if __name__ == "__main__":
    run()
