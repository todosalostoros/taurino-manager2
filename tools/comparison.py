"""Escenarios virtuales al precio de máxima taquilla, sin reservar recursos."""
import json
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright


def compare():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        p = browser.new_page()
        html = Path(__file__).resolve().parents[1] / 'index.html'
        p.route('http://localhost/', lambda r: r.fulfill(path=html))
        p.goto('http://localhost/')
        rows = p.evaluate("""()=>{
          const venues=['Las Ventas','Jerez de la Frontera','Illescas','Sotillo de la Adrada'].map(venue);
          fresh('custom','2027-01-01',venues.map(v=>v.id),10000000);
          const rows=[];
          for(const v of venues){
            const e=S.events.find(x=>x.vid===v.id);
            const people=options({...draftFor(e),type:'Corrida'},e).filter(p=>p.cat==='Corrida').sort((a,b)=>a.rank-b.rank);
            const g=DB.g.find(g=>g.kind==='toros'&&stock(g)-used(g.id)>=6);
            for(const [label,start,n] of [['figuras',0,3],['modesto',70,3],['festival',70,6],['festival mixto',70,6]]){
              const d={...draftFor(e),type:n===6?'Festival':'Corrida',format:n===6?4:0,
                  ids:people.slice(start,start+n).map(p=>p.id),gid:g.id};
              if(label==='festival mixto'){
                d.ids=[people[12].id,people[70].id,...DB.p.filter(p=>p.cat==='Novillada sin picar'&&active(p)&&!busy(p.id,e.date)).slice(0,4).map(p=>p.id)];
                d.gid=DB.g.filter(g=>stock(g)-used(g.id)>=6).sort((a,b)=>lot(a,v,6,d.type)-lot(b,v,6,d.type))[0].id;
              }
              d.price=priceStrategies(quote(d,e),v.cap)[2][1];
              const q=quote(d,e);
              rows.push({plaza:v.name,fecha:e.date,cartel:label,precio:q.price,coste:q.cost,
               asistencia:q.attendance,beneficio_previsto:q.profit,restriccion:validate(d,e)});
            }
          }
          return rows;
        }""")
        browser.close()
        return rows


if __name__ == '__main__':
    print(json.dumps(compare(), ensure_ascii=False, indent=2))
