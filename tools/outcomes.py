"""Muestra controlada del motor del HTML. No escribe partidas ni modifica el catálogo."""
import json
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(__file__).resolve().parents[1] / 'index.html'


def run(n=10000, html=HTML):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        p = browser.new_page()
        p.route('http://localhost/',lambda r:r.fulfill(path=html))
        p.goto('http://localhost/')
        rows=p.evaluate("""n=>{
          const rows=[];
          for(const name of ['Las Ventas','Real Maestranza de Caballería de Sevilla','Bilbao','Ávila']){
            const v=venue(name);
            for(const type of types.slice(0,4)){
              const pool=DB.p.filter(p=>p.cat===type), herds=DB.g.filter(g=>herdOK(g,type));
              let seed=101;
              Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
              S={stats:{},mult:{}};
              const r={plaza:name,tipo:type,actuaciones:n,silencios:0,ovaciones:0,vueltas:0,una:0,dos:0,hombros:0};
              for(let i=0;i<n;i++){
                const id=pool[i%pool.length].id;
                S.mult[id]=1;
                const line=scoreEvent({gid:herds[i%herds.length].id,feeLines:[{id,res:2}]},v)[0];
                for(const result of line.per){
                  const field=({Silencio:'silencios',Ovación:'ovaciones',Vuelta:'vueltas',Oreja:'una'})[result]||'dos';
                  r[field]++;
                }
              }
              r.hombros=Object.values(S.stats).reduce((a,s)=>a+s.doors,0);
              rows.push(r);
            }
          }
          return rows;
        }""",n)
        browser.close()
        return rows


if __name__ == '__main__':
    import sys
    print(json.dumps(run(html=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else HTML),ensure_ascii=False,indent=2))
