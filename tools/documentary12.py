"""Revisión cerrada de las 13 hojas de v0.12. Mantener el libro fuera del repositorio."""
from pathlib import Path
import hashlib, json, re, sys
from openpyxl import load_workbook
from import_inventory import norm
ROOT=Path(__file__).resolve().parents[1]/'data'
C,N,R,F,B='Corrida','Novillada picada','Rejones','Festival','Novillada sin picar'
def windows(name,label,raw):
    custom={'Illescas':[['03-11','03-11',[C]],['03-12','03-12',[R]],['09-05','09-05',[C]]],
            'Sotillo de la Adrada':[[d,d,[t]] for d,t in zip(['05-30','09-06','09-07','09-09'],[C,C,N,C])]}
    out=[]
    for line in raw.splitlines():
        dates=[mm+'-'+dd for dd,mm in re.findall(r'(\d\d)/(\d\d)',line)]
        if not dates: continue
        types=[]
        for n,t in re.findall(r'(?:(dos|tres|una) )?(corridas?|novilladas?|rejones|festival)',norm(line)):
            kind=C if t.startswith('corrida') else R if t=='rejones' else F if t=='festival' else B if 'sin picadores' in line else N
            types.extend([kind]*{'dos':2,'tres':3}.get(n,1))
        out.append([dates[0],dates[-1],types])
    return {'label':label or 'Feria','windows':custom.get(name,out)}
def load(path):
    book=load_workbook(path,data_only=True,read_only=True)
    s=[[r for r in ws.values if any(r)] for ws in book]
    book.close()
    if len(s)!=13:raise ValueError('Se requieren 13 hojas')
    market=json.loads((ROOT/'market.json').read_text())
    inv=json.loads((ROOT/'inventory_2027.json').read_text())
    stock={}
    for i,kind,n,total in [(5,'toros',282,5840),(6,'novillos',190,3372),(7,'rejones',139,2028)]:
        ids={norm(g['name']):g['id'] for g in market['g']+inv['additions'] if g['kind']==kind}
        idx=s[i][0].index('Reses previstas')
        for row in s[i][1:]:
            uid=ids[norm(row[1])]
            value=row[idx]
            if uid in stock or type(value)!=int or value<0:raise ValueError(uid)
            stock[uid]=value
        if len(ids)!=n or sum(stock[v] for v in ids.values())!=total:raise ValueError(kind)
    if 'previous' not in inv: inv['previous']=inv['availability']
    inv.update(availability=stock,source='Reses previstas · v0.12')
    people={norm(p['name']):p for p in market['p']}
    if 'cesaer de juste' in people:
        people['cesar de juste']=people.pop('cesaer de juste')
        people['cesar de juste']['name']='César de Juste'
    aliases={'juan antonio ruiz «espartaco»':'espartaco','manuel diaz «el cordobes»':'manuel diaz el cordobes'}
    if {people[aliases.get(norm(r[1]),norm(r[1]))]['id'] for r in s[1][1:]}!=set(market['legends']):raise ValueError('Leyendas')
    for i,cat,n in [(0,C,145),(2,N,127),(3,R,59),(4,B,52)]:
        seen=set()
        for row in s[i]:
            if type(row[1])!=int:continue
            key=norm(row[2])
            if key in seen:raise ValueError(key)
            seen.add(key)
            if key not in people and cat==B:
                people[key]=dict(id='sp-'+hashlib.sha256(key.encode()).hexdigest()[:12],cat=B,name=row[2],date=None,confirm=None,acts=None,ears=None)
                market['p'].append(people[key])
            p=people[key]
            if p['cat']!=cat:
                if cat!=B:raise ValueError(key)
                p['canteraRank']=row[1]
                continue
            p['rank']=row[1]
            if cat!=B:p.update(history=list(row[3:13]),acts=row[3],ears=row[4])
            if cat==C:
                if row[13]:p['date']=row[13].date().isoformat()
                if row[14]:p['confirm']=norm(row[14])=='si'
        if len(seen)!=n:raise ValueError(cat)
    venues={v['name']:v for v in market['v']}
    for i in range(8,13):
        for row in s[i][1:]:
            name=row[2]
            if name not in venues:
                if i!=10 or not row[5]:raise ValueError(name)
                venues[name]=dict(id='v12-'+hashlib.sha256(name.encode()).hexdigest()[:10],name=name,cat=3,country='España',cap=3000,capSource='estimado',cycles=[])
                market['v'].append(venues[name])
            v=venues[name]
            v['acts']=row[3]
            if i!=10:v['history']=list(row[3:12])
            elif row[5]:v['fair12']=windows(name,row[4],row[5])
    if sum('fair12' in v for v in market['v'])!=59:raise ValueError('Calendario')
    def dump(v):return json.dumps(v,ensure_ascii=False)
    body=',\n'.join(dump(k)+': [\n'+',\n'.join(map(dump,v))+'\n]' for k,v in market.items())
    (ROOT/'market.json').write_text('{\n'+body+'\n}\n',encoding='utf8')
    (ROOT/'inventory_2027.json').write_text(json.dumps(inv,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
if __name__=='__main__':load(sys.argv[1])
