"""Simulación repetible de la carrera. Escribe el informe JSON en stdout."""
import json
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(seed=2027, calibration=False):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        p = browser.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('dialog', lambda d: d.accept())
        p.route('http://localhost/', lambda r: r.fulfill(path=ROOT / 'index.html'))
        p.goto('http://localhost/')
        places = (["Las Ventas", "Jerez de la Frontera", "Illescas", "Sotillo de la Adrada"]
                  if calibration else ["Las Ventas", "Ávila", "Segovia", "Sotillo de la Adrada", "Cenicientos"])
        p.evaluate("""params=>{
          let seed=params.seed;
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
          window.warnings=[];
          notify=m=>warnings.push(m);
          fresh('career','2027-01-01',params.places.map(n=>venue(n).id),10000000,params.seed);
        }""", {"seed": seed, "places": places})
        seasons = []
        for year in range(2027, 2032):
            row = p.evaluate("""()=>{
              if(S.date.endsWith('12-31')) nextYear();
              for(scope of S.venues){
                prepareFair(true);
                if(fairDrafts().length && !commitFair(true).signed) throw Error(scope);
              }
              for(const e of S.events) if(e.status==='Firmado') play(e.id);
              change('Próximos festejos'); document.getElementById('advanceTo').value=day(S.year,12,31); advanceDate();
              auditSave(S);
              const accounts=S.venues.map(id=>{
                const events=S.events.filter(e=>e.vid===id && e.status==='Celebrado');
                const cost=events.reduce((a,e)=>a+e.contract.cost,0);
                const profit=events.reduce((a,e)=>a+e.result.profit,0);
                const taquilla=events.reduce((a,e)=>a+e.result.income,0);
                const espectadores=events.reduce((a,e)=>a+e.result.attendance,0);
                const aforo=events.reduce((a,e)=>a+V[id].cap,0);
                return {plaza:V[id].name,celebrados:events.length,espectadores,
                  ocupacion_pct:aforo?+(100*espectadores/aforo).toFixed(2):0,
                  taquilla,coste:cost,resultado:profit,
                  retorno_pct:cost?+(profit*100/cost).toFixed(2):null,caja:S.accounts[id].cash};
              });
              const all=[...S.events.filter(e=>e.contract),...S.rivals];
              const bookings=all.flatMap(e=>(e.contract||e).ids.map(id=>id+'|'+e.date));
              const stockLeft=kind=>DB.g.filter(g=>g.kind===kind).reduce((a,g)=>{
                const left=stock(g)-used(g.id); if(left<0) throw Error(g.id); return a+left;
              },0);
              if(new Set(bookings).size!==bookings.length || reserved() || !validSave(S))
                throw Error('Estado incoherente '+S.year);
              const promoted=all.filter(e=>e.result&&(e.contract||e).candidate);
              const august=DB.g.filter(g=>g.kind==='novillos').reduce((n,g)=>n+stock(g),0)-
                all.filter(e=>e.date<=day(S.year,8,31)||e.contract||e.announced<=day(S.year,8,31)).flatMap(eventLots).reduce((n,l)=>n+(G[l.gid].kind==='novillos'?l.res:0),0);
              if(v011Report().profit!==accounts.reduce((n,a)=>n+a.resultado,0))throw Error('Informe incorrecto');
              return {alternativas:promoted.filter(e=>e.type==='Corrida').length,debuts:promoted.filter(e=>e.type==='Novillada picada').length,
                relevo:Object.keys(S.roster||{}).length,novillos_libres_agosto:august,year:S.year,plazas:accounts,propios:S.journal.length,programados:S.events.length,
                rivales:S.rivals.filter(e=>e.status==='Celebrado').length,
                sin_cartel_rival:S.rivalQueue.filter(e=>e.status==='No celebrado').length,
                compromisos:bookings.length,toros:stockLeft('toros'),rejones:stockLeft('rejones'),novillos:stockLeft('novillos'),
                bytes:new Blob([JSON.stringify(S)]).size,avisos:warnings.splice(0)};
            }""")
            if row['year'] != year or errors:
                raise RuntimeError((year, errors))
            seasons.append(row)
            if row["avisos"]:
                raise RuntimeError(row["avisos"][:2])
        p.evaluate("pendingSave")
        p.reload()
        p.evaluate("ready")
        if not p.evaluate("S?.year===2031 && S.archive.length===4 && validSave(S)"):
            raise RuntimeError("Falló la recuperación de la carrera")
        browser.close()
        return seasons


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=2027)
    parser.add_argument("--calibration", action="store_true")
    args = parser.parse_args()
    print(json.dumps({"seed": args.seed, "calibration": args.calibration,
                      "seasons": run(seed=args.seed, calibration=args.calibration)},
                     ensure_ascii=False, indent=2))
