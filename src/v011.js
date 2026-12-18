/* Taurino Manager v0.11: incremental extensions. Historical DB remains read-only. */
const v011OldFee = fee;
const v011OldStock = stock;
const v011OldValidate = validate;
const v011OldPlay = play;
const v011OldNextYear = nextYear;
const v011OldClosingReport = closingReport;
const v011OldHome = home;
const v011OldEditor = editor;
const v011OldDraftFor = draftFor;
const v011OldAllocation = allocation;
const v011OldResCount = resCount;
const v011OldResponse = response;
const v011OldRivalBook = rivalBook;
const v011OldSettleRivals = settleRivals;
const v011OldPeopleNow = peopleNow;
const v011OldMigrate = migrate;

if (!fmt.includes("Seis espadas · una res cada uno")) {
  fmt.push("Seis espadas · una res cada uno");
  count.push(6);
  reses.push(1);
}
allocation = function(d) {
  return d.type === "Festival" && d.format === 4 ? [1,1,1,1,1,1] : v011OldAllocation(d);
};
resCount = function(d) {
  return d.type === "Festival" && d.format === 4 ? 6 : v011OldResCount(d);
};
draftFor = function(e) {
  const d = v011OldDraftFor(e);
  if (d.type === "Festival") d.format = 4;
  return d;
};

const V011_LEGEND_FEES = {
  "José Tomás":600000, "El Juli":425000, "Enrique Ponce":350000,
  "César Rincón":325000,"Espartaco":300000,"Joselito (José Miguel Arroyo)":275000,
  "Juan José Padilla":180000,"El Fundi":95000,
  "Paco Ojeda":245000,"José Ortega Cano":230000,"Jesulín de Ubrique":220000,
  "Francisco Rivera Ordóñez":175000,"Manuel Díaz El Cordobés":160000,
  "Cayetano Rivera Ordóñez":165000,"Miguel Abellán":105000,
  "Juan Bautista":160000,"Antonio Barrera":95000,"Eduardo Dávila Miura":110000,
  "Luis Francisco Esplá":120000,"José Luis Moreno":100000,"Víctor Puerto":110000,
  "Luis Miguel Encabo":105000,"López Simón":100000,"Curro Vázquez":155000,
  "Juan Mora":135000,"Fernando Cepeda":105000,"Pepín Liria":120000,
  "Javier Conde":145000,"Frascuelo":90000
};
fee = function(p,v,r,type) {
  if (p.cat !== "Leyenda") return v011OldFee(p,v,r,type);
  const reference = V011_LEGEND_FEES[p.name] || 90000;
  const venueFactor = ({1:1,2:.66,3:.44})[v.cat] || .44;
  const formatFactor = type === "Festival" ? .22 * r : r / 2;
  return Math.max(minFee(p,v,r,type),Math.round(reference*venueFactor*formatFactor*(S?.mult?.[p.id] || 1)));
};
stock = function(g) {
  // Explicit documented 2027 availability overrides the old estimated cap.
  const n = g?.availability2027;
  if (Number.isSafeInteger(n) && n >= 0) return n;
  return Number.isSafeInteger(g?.res) && g.res >= 0 ? g.res : v011OldStock(g);
};
response = function(d,e) {
  if (!comeback(d)) return "";
  const v=V[e.vid], heroes=d.ids.filter(id=>P[id]?.cat==="Leyenda");
  const peers=d.ids.filter(id=>P[id]?.cat!=="Leyenda");
  const peerScore=peers.length ? peers.reduce((n,id)=>n+Math.max(0,100-(P[id].rank||100)),0)/peers.length : 0;
  const herdScore=lotsOf(d).reduce((n,l)=>n+(G[l.gid]?.res||0)*l.res,0)/Math.max(1,resCount(d));
  for (const id of heroes) {
    const p=P[id], high=V011_LEGEND_FEES[p.name] || 90000;

    const prestige=v.cat===1?28:v.cat===2?13:0;
    const eventInterest=(hash(id+"|"+e.vid+"|"+d.ids.join(",")+"|"+lotsOf(d).map(l=>l.gid).join(","))%31)-15;
    const score=(d.format===0?3:0)+(e.cycle==="San Isidro"?3:0)+prestige+peerScore*.24+Math.min(12,herdScore*.13)+eventInterest+premium(d)*1.5-(high>=300000?18:0)-(p.name==="José Tomás"&&v.cat!==1?12:0);
    if((d.format===2 && high>=300000 && eventInterest<0)||score < 40) return p.name+" rechaza el acontecimiento, independientemente de la prima actual.";
    if(score < 50) return p.name+" solicita una contraoferta o modificar compañeros, plaza o ganadería.";
  }
  return "";
};
// Festival tariffs are independent of comeback negotiations; contracts remain immutable.
legends = function() {
  return deskHeader("Leyendas","Cachés ficticios diferenciados. Las reapariciones exigen negociación.","CONTRATACIÓN")
    +'<section><p>El dinero no garantiza una reaparición; las leyendas son atemporales. El festival no equivale a una corrida.</p>'
    +'<div class="scroll"><table><tr><th>Profesional</th><th>Corrida 1ª · dos reses</th><th>Festival 1ª · una res</th></tr>'
    +DB.legends.map(id=>P[id]).map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+euro(fee(p,{cat:1},2,"Corrida"))+'</td><td>'+euro(fee(p,{cat:1},1,"Festival"))+'</td></tr>').join('')
    +'</table></div></section>';
};

const v011Agenda = {mode:"Lista",period:"",venue:"",status:"Todos"};
function v011DateStart(date) {
  return add(date,-((new Date(date+"T12:00:00Z").getUTCDay()+6)%7));
}
function v011AgendaMove(n) {
  const d=v011Agenda.period || S.date;
  if(v011Agenda.mode==="Semana") v011Agenda.period=add(d,n*7);
  else {
    const z=new Date(d.slice(0,7)+"-01T12:00:00Z");
    z.setUTCMonth(z.getUTCMonth()+n);
    v011Agenda.period=z.toISOString().slice(0,10);
  }
  render();
}
function v011Open(id) {
  const e=S.events.find(x=>x.id===id);
  if(!e)return;
  scope=e.vid;cycleFilter="";boardKey="";
  if(e.status==="Pendiente") edit(e.id);
  else {tab="Calendario";calView="Semana";weekAnchor=e.date;render();}
}
function officeActions(e){
 const action=e.status==="Pendiente"?"Editar cartel":"Ver";
 return `<button class="alt" onclick="v011Open('${e.id}')">${action}</button>` +
   (e.status==="Pendiente"&&S.plans?.[e.id]&&complete(S.plans[e.id])?`<button onclick="scope='${e.vid}';directSign('${e.id}')">Contratar</button>`:"");
}
function v011AgendaHtml() {
  if(v011Agenda.venue&&!S.venues.includes(v011Agenda.venue))v011Agenda.venue="";
  const from=v011Agenda.mode==="Semana"?v011DateStart(v011Agenda.period||S.date):(v011Agenda.period||S.date).slice(0,7)+"-01";
  const until=v011Agenda.mode==="Semana"?add(from,6):add(add((()=>{const z=new Date(from+"T12:00:00Z");z.setUTCMonth(z.getUTCMonth()+1);return z.toISOString().slice(0,10)})(),-1),0);
  const filtered=S.events.filter(e=>(!v011Agenda.venue||e.vid===v011Agenda.venue)
    &&(v011Agenda.status==="Todos"||e.status===v011Agenda.status)
    &&(v011Agenda.mode==="Lista"||(e.date>=from&&e.date<=until)))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.vid.localeCompare(b.vid));
  const select=(value,choices,call)=>'<select onchange="'+call+'">'+choices.map(x=>'<option value="'+esc(x[0])+'" '+(x[0]===value?'selected':'')+'>'+esc(x[1])+'</option>').join('')+'</select>';
  const list=filtered.map(e=>'<tr><td>'+dateLabel(e.date)+'</td><td>'+esc(V[e.vid].name)+'</td><td>'+esc(e.cycle||"—")+'</td><td>'+esc(effectiveType(e))+'</td><td>'+esc(e.status)+(S.plans?.[e.id]&&e.status==="Pendiente"?' · borrador':'')+'</td><td>'+officeActions(e)+'</td></tr>').join('');
  let body='<div class="scroll"><table><tr><th>Fecha</th><th>Plaza</th><th>Feria</th><th>Festejo</th><th>Estado</th><th></th></tr>'+list+'</table></div>';
  if(v011Agenda.mode!=="Lista") {
    const first=v011Agenda.mode==="Semana"?from:v011DateStart(from),last=v011Agenda.mode==="Semana"?until:add(v011DateStart(until),6);
    let cells=[];
    for(let d=first;d<=last;d=add(d,1)) {
      const events=filtered.filter(e=>e.date===d);
      cells.push('<div class="datecell '+(events.some(e=>e.status==="Firmado")?"signed":"pending")+'"><strong>'+d.slice(8)+'</strong>'+events.map(e=>'<small>'+esc(V[e.vid].name)+'</small><small>'+esc(effectiveType(e))+' · '+esc(e.status)+'</small>'+officeActions(e)).join('')+'</div>');
    }
    body='<div class="calendarwrap"><div class="monthgrid">'+["L","M","X","J","V","S","D"].map(x=>'<div class="dayhead">'+x+'</div>').join('')+cells.join('')+'</div></div>'+body;
  }
  const sums=S.venues.map(id=>{const es=S.events.filter(e=>e.vid===id&&e.status==="Firmado");return '<tr><td>'+esc(V[id].name)+'</td><td>'+euro(S.accounts[id].cash)+'</td><td>'+euro(es.reduce((n,e)=>n+e.contract.cost,0))+'</td><td>'+euro(v011Projected(id).minimum)+'</td></tr>'}).join('');
  const pending=S.events.filter(e=>e.status==="Pendiente"&&e.date>=S.date&&e.date<=add(S.date,30)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,8);
  return '<section><div class="eyebrow">EMPRESA MULTIPLAZA · v0.11</div><h3>Agenda global y contratación</h3><div class="bar">'
    +select(v011Agenda.mode,["Lista","Mes","Semana"].map(x=>[x,x]),'v011Agenda.mode=this.value;render()')
    +select(v011Agenda.venue,[["","Todas las plazas"],...S.venues.map(id=>[id,V[id].name])],'v011Agenda.venue=this.value;if(this.value)scope=this.value;render()')
    +select(v011Agenda.status,["Todos","Pendiente","Firmado","Celebrado","No celebrado"].map(x=>[x,x]),'v011Agenda.status=this.value;render()')
    +(v011Agenda.mode==="Lista"?'':'<button class="alt" onclick="v011AgendaMove(-1)">‹</button><button class="alt" onclick="v011Agenda.period=S.date;render()">Hoy</button><button class="alt" onclick="v011AgendaMove(1)">›</button>')
    +'</div>'+body+'<h3>Capital y compromisos por plaza</h3><div class="scroll"><table><tr><th>Plaza</th><th>Capital líquido</th><th>Costes firmados</th><th>Mínimo de caja proyectado</th></tr>'+sums+'</table></div>'
    +(pending.length?'<h3>Avisos de contratación · 30 días</h3>'+pending.map(e=>'<div class="feedline"><span class="datechip">'+dateLabel(e.date)+'</span><div><b>'+esc(V[e.vid].name)+'</b><small>'+esc(e.cycle)+' · '+esc(effectiveType(e))+'</small></div><button class="alt" onclick="v011Open('+JSON.stringify(e.id).replace(/"/g,"&quot;")+')">Preparar</button></div>').join(''):'')
    +'</section>';
}
home = function() {
  return v011AgendaHtml() + v011OldHome() + v011TreasuryHtml() + v011ReportsHtml();
};
editor = function() {
  let html=v011OldEditor();
  // Only festival drafts have the six-sword preset.
  html=html.replace('draft.type=this.value;draft.promotion=false;',
    "draft.type=this.value;draft.format=this.value==='Festival'?4:(draft.format===4?0:draft.format);draft.promotion=false;");
  if(draft?.type==="Festival") html=html.replace('<label>Formato</label>','<label>Formato · seis espadas predeterminados</label>');
  const e=S.events.find(x=>x.id===draft?.id);
  return html+(e?'<section class="compact">'+v011TreasuryHtml(e.vid)+'</section>':'');
};

// Conservative chronological cash forecast. No forecast income changes real cash.
function v011Projected(vid,extra=null,cashOverride=null,game=S) {
  const initial=cashOverride===null?game.accounts[vid].cash:cashOverride;
  const events=game.events.filter(e=>e.vid===vid&&e.status==="Firmado").map(e=>({date:e.date,q:e.contract}));
  if(extra)events.push({date:extra.date,q:extra.q});
  events.sort((a,b)=>a.date.localeCompare(b.date));
  let balance=initial,minimum=initial,rows=[],i=0;
  while(i<events.length){
    const date=events[i].date, same=[];
    while(i<events.length&&events[i].date===date)same.push(events[i++]);
    const obligations=same.reduce((n,e)=>n+e.q.cost,0);
    const before=balance;
    balance-=obligations;
    minimum=Math.min(minimum,balance);
    const estimated=same.reduce((n,e)=>n+Math.max(0,Number(e.q.forecast?.low)*e.q.price||((e.q.lowProfit??-e.q.cost)+e.q.cost)),0);
    balance+=estimated;
    rows.push({date,before,cost:obligations,conservative:estimated,after:balance,shortfall:before<obligations});
  }
  return {initial,rows,minimum,end:balance,solvent:minimum>=-0.005};
}
function v011TreasuryHtml(only=null){
  const venues=only?[only]:S.venues;
  return '<section><h3>Tesorería cronológica · escenario bajo</h3><p class="sub">Las entradas futuras son previsiones y no forman parte del capital líquido. Los pagos se comprueban antes de la taquilla de cada fecha.</p>'
    +venues.map(id=>{const p=v011Projected(id);return '<h3>'+esc(V[id].name)+' · '+euro(S.accounts[id].cash)+' líquidos</h3>'
      +(p.solvent?'':'<div class="insight danger">Riesgo de insolvencia: rescinde o reestructura contratos posteriores antes de celebrarlos.</div>')
      +'<div class="scroll"><table><tr><th>Fecha</th><th>Caja antes</th><th>Pago</th><th>Taquilla prudente</th><th>Caja después</th></tr>'
      +p.rows.map(r=>'<tr><td>'+esc(r.date)+'</td><td>'+euro(r.before)+'</td><td>'+euro(r.cost)+'</td><td>'+euro(r.conservative)+'</td><td class="'+(r.shortfall?'negative':'')+'">'+euro(r.after)+'</td></tr>').join('')
      +'</table></div>'}).join('')
    +(only?'':'<h3>Transferencia voluntaria entre plazas</h3><div class="bar"><label>Origen '+v011VenueSelect("transferFrom")+'</label><label>Destino '+v011VenueSelect("transferTo")+'</label><label>Importe (€) <input id="transferAmount" type="number" min="1" step="1" value="1000"></label><button onclick="v011TransferUI()">Transferir</button></div>')
    +'</section>';
}
function v011VenueSelect(id){
  return '<select id="'+id+'">'+S.venues.map(v=>'<option value="'+esc(v)+'">'+esc(V[v].name)+'</option>').join('')+'</select>';
}
function v011Transfer(from,to,amount){
  if(!S.venues.includes(from)||!S.venues.includes(to)||from===to||!Number.isSafeInteger(amount)||amount<=0)return "Transferencia inválida";
  if(amount>S.accounts[from].cash)return "Liquidez de origen insuficiente";
  if(!v011Projected(from,null,S.accounts[from].cash-amount).solvent)return "La transferencia dejaría obligaciones futuras sin cobertura prudente";
  S.accounts[from].cash-=amount;S.accounts[to].cash+=amount;
  (S.transfers??=[]).push({date:S.date,from,to,amount});
  S.treasuryPolicy="v011";
  save();
  return "";
}
function v011TransferUI(){
  const err=v011Transfer($("transferFrom").value,$("transferTo").value,Number($("transferAmount").value));
  render();notify(err||"Transferencia registrada: ningún capital nuevo se ha creado.");
}
validate=function(d,e){
  if(d?.format===4&&d.type!=="Festival")return "El formato de seis espadas es exclusivo de festivales";
  const err=v011OldValidate(d,e);
  if(err && err!=="Capital disponible insuficiente")return err;
  if(!e||!S.accounts[e.vid])return err;
  const q=quote(d,e),proj=v011Projected(e.vid,{date:e.date,q});
  return proj.solvent?"":"Tesorería insuficiente en el escenario prudente: "+(proj.rows.find(x=>x.shortfall)?.date||e.date);
};
play=function(id){
  const e=S.events.find(x=>x.id===id);
  if(e?.status==="Firmado"&&S.accounts[e.vid].cash+0.005<e.contract.cost)
    return notify("Pago imposible en "+V[e.vid].name+": faltan "+euro(e.contract.cost-S.accounts[e.vid].cash)+". Transfiere capital o rescinde contratos.");
  const result=v011OldPlay(id);
  if(e?.result&&!v011Projected(e.vid).solvent)notify("La taquilla deja pagos futuros sin cobertura en "+V[e.vid].name+". Transfiere fondos o revisa los contratos.");
  return result;
};

function v011Report(game=S){
  const events=game.events.filter(e=>e.status==="Celebrado"&&e.result&&e.contract);
  const ids=Object.keys(game.accounts);
  const typeCounts={},pros={},herds={},venues=[];
  let attendance=0,capacity=0,income=0,cost=0,alternatives=0,debuts=0;
  for(const id of ids){
    const es=events.filter(e=>e.vid===id);
    const a=es.reduce((n,e)=>n+e.result.attendance,0);
    const cap=es.reduce((n,e)=>n+V[e.vid].cap,0);
    const revenue=es.reduce((n,e)=>n+e.result.income,0);
    const expense=es.reduce((n,e)=>n+e.contract.cost,0);
    venues.push({id,events:es.length,attendance:a,occupancy:cap?a/cap:0,income:revenue,cost:expense,profit:revenue-expense,margin:revenue?(revenue-expense)/revenue:null});
    attendance+=a;capacity+=cap;income+=revenue;cost+=expense;
  }
  for(const e of events){
    typeCounts[e.type]=(typeCounts[e.type]||0)+1;
    for(const id of e.contract.ids)pros[id]=(pros[id]||0)+1;
    for(const lot of eventLots(e))herds[lot.gid]=(herds[lot.gid]||0)+lot.res;
    if(e.contract.candidate){
      if(e.type==="Corrida")alternatives++;
      if(e.type==="Novillada picada")debuts++;
    }
  }
  const tops=(obj,n)=>Object.entries(obj).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n).map(([id,total])=>({id,total}));
  return {year:game.year,venues,events:events.length,typeCounts,attendance,occupancy:capacity?attendance/capacity:0,income,cost,profit:income-cost,professionals:tops(pros,5),herds:tops(herds,5),alternatives,debuts};
}
function v011ReportHtml(r){
  return '<div class="kpis">'+[["Festejos",r.events],["Espectadores",r.attendance.toLocaleString("es-ES")],["Ocupación",pct(r.occupancy)],["Resultado",euro(r.profit)]].map(([n,v])=>kpi(n,v)).join('')+'</div>'
   +'<p>Taquilla: '+euro(r.income)+' · Costes: '+euro(r.cost)+' · Alternativas: '+r.alternatives+' · Debuts con picadores: '+r.debuts+'</p>'
   +'<div class="scroll"><table><tr><th>Plaza</th><th>Festejos</th><th>Asistencia</th><th>Ocupación</th><th>Ingresos</th><th>Coste</th><th>Beneficio</th><th>Margen</th><th>Retorno sobre coste</th></tr>'
   +r.venues.map(v=>'<tr><td>'+esc(V[v.id].name)+'</td><td>'+v.events+'</td><td>'+v.attendance.toLocaleString("es-ES")+'</td><td>'+pct(v.occupancy)+'</td><td>'+euro(v.income)+'</td><td>'+euro(v.cost)+'</td><td>'+gain(v.profit)+'</td><td>'+(v.margin===null?"—":pct(v.margin))+'</td><td>'+(v.cost?pct(v.profit/v.cost):'—')+'</td></tr>').join('')+'</table></div>'
   +'<p>Tipos: '+Object.entries(r.typeCounts).map(([type,n])=>esc(type)+": "+n).join(' · ')
   +'</p><p>Más contratados: '+r.professionals.map(x=>esc(P[x.id]?.name)+" ("+x.total+")").join(' · ')
   +'</p><p>Ganaderías por reses: '+r.herds.map(x=>esc(G[x.id]?.name)+" ("+x.total+")").join(' · ')+'</p>';
}
function v011ReportsHtml(){
  const reports=S.archive.map(s=>s.report||v011Report(s));
  return reports.length?'<section><h3>Informes empresariales históricos</h3>'+reports.slice().reverse().map(r=>'<details><summary>'+r.year+' · '+euro(r.profit)+' · '+r.events+' festejos</summary>'+v011ReportHtml(r)+'</details>').join('')+'</section>':'';
}
closingReport=function(){
  v011OldClosingReport();
  const dlg=document.querySelector("dialog");
  if(dlg)dlg.querySelector("h2")?.insertAdjacentHTML("afterend",v011ReportHtml(v011Report()));
};
nextYear=function(additions=[]){
  const year=S.year,archiveLen=S.archive.length,report=v011Report(S);
  const transfers=(S.transfers||[]).map(t=>({...t}));
  const policy=S.treasuryPolicy;
  v011OldNextYear(additions);
  if(S.year===year||S.archive.length===archiveLen)return;
  (S.reports??=[]).push(report);
  const old=S.archive.at(-1);
  old.report=report;
  old.transfers=transfers;
  old.treasuryPolicy=policy;
  S.transfers=[];
  v011Agenda.period="";
  v011AddCantera();
  save();
  render();
};
function v011AddCantera(){
  S.roster??={};
  for(let i=1;i<=2;i++){
    const id="vf-"+S.year+"-"+i;
    if(S.roster[id])continue;
    const p={id,name:"Canterano ficticio "+S.year+"-"+String(i).padStart(2,"0"),cat:"Novillada sin picar",rank:1000+(S.year-2027)*2+i,acts:0,ears:0,date:null,confirm:null,fiction:true};
    S.roster[id]=p;P[id]=p;
  }
}
peopleNow=function(){return v011OldPeopleNow().concat(Object.values(S?.roster||{}).map(p=>professional(p.id)))};
migrate=function(x){
  const y=v011OldMigrate(x);
  for(const p of Object.values(y?.roster||{})) {
    if(p?.fiction&&/^vf-\d{4}-[12]$/.test(p.id)&&!DB.p.some(q=>q.id===p.id))P[p.id]=p;
  }
  if(Array.isArray(y?.archive)) {
    // Los informes de nuevas temporadas se generan al cierre. Las partidas antiguas no se alteran al importarlas.
  }
  return y;
};
// Autonomous promotion: a signed rival cartel is changed only before announcing it.
// The promotion is materialized by settleRivals(), never at reservation time.
function v011PromotionQuota(type){
  const start=day(S.year,1,1);
  return Math.round(peopleNow().filter(p=>{const initial=professional(p.id,S,start);return initial.cat===feeder[type]&&active(initial)}).length*.05);
}
function v011PromotionCount(type){
  return S.events.filter(e=>e.contract?.candidate&&e.type===type&&["Firmado","Celebrado"].includes(e.status)).length+
    S.rivals.filter(e=>e.candidate&&e.type===type&&["Firmado","Celebrado"].includes(e.status)).length;
}
rivalBook=function(e,state){
  const err=v011OldRivalBook(e,state);
  if(err||!feeder[e.type]||e.date.slice(5,7)<"05"||v011PromotionCount(e.type)>=v011PromotionQuota(e.type))return err;
  const slot=S.rivals.find(x=>x.id===e.id);
  if(!slot||slot.ids.length!==3)return err;
  const merit=p=> (p.acts||0)*.3+(S.stats[p.id]?.acts||0)+2*(S.stats[p.id]?.ears||0)+8*(S.mult[p.id]||1);
  const pool=peopleNow().filter(p=>p.cat===feeder[e.type]&&active(p)
    &&!state.booked.get(e.date)?.has(p.id)&&!pendingPromotion(p.id,e.date)
    &&!promotionConflict(p.id,e)
    &&!S.rivals.some(x=>x.candidate===p.id))
    .sort((a,b)=>merit(b)-merit(a)|| (b.ears||0)-(a.ears||0)||(a.rank||9999)-(b.rank||9999)||a.id.localeCompare(b.id));
  const candidate=pool[0];if(!candidate)return err;
  const old=slot.ids[2],dayLoads=state.loads[old]||[];
  const idx=dayLoads.indexOf(e.date);if(idx>=0)dayLoads.splice(idx,1);
  state.booked.get(e.date).delete(old);
  state.booked.get(e.date).add(candidate.id);
  (state.loads[candidate.id]??=[]).push(e.date);
  const oldKey=e.vid+"|"+old,newKey=e.vid+"|"+candidate.id;
  state.venueLoads[oldKey]=Math.max(0,(state.venueLoads[oldKey]||0)-1);
  state.venueLoads[newKey]=(state.venueLoads[newKey]||0)+1;
  slot.ids[2]=candidate.id;slot.format=0;slot.candidate=candidate.id;
  slot.sequence=billingSequence(slot.ids,{type:e.type,format:0,promotion:true});
  return err;
};
settleRivals=function(date){
  v011OldSettleRivals(date);
  for(const e of S.rivals.filter(e=>e.candidate&&e.status==="Celebrado"&&!e.promotionRecorded)){
    const p=professional(e.candidate);
    ((S.promotions??={})[e.candidate]??=[]).push({event:e.id,vid:e.vid,date:e.date,from:p.cat,to:e.type,rank:Math.max(1,Math.round((p.rank||50)*1.3+12))});
    S.stats[e.candidate].categoryActs=1;
    e.promotionRecorded=true;
  }
};

countText=function(id,e){
  const cycle=e?.cycle||cycleFilter,vid=e?.vid||scope;
  const fair=S.events.filter(x=>x.vid===vid&&x.cycle===cycle&&x.status==="Firmado"&&x.contract?.ids.includes(id)).length;
  const own=S.events.filter(x=>x.contract?.ids.includes(id));
  const others=S.rivals.filter(x=>x.ids.includes(id));
  const season=own.filter(x=>x.status==="Celebrado").length+others.filter(x=>x.status==="Celebrado").length;
  const pending=own.filter(x=>x.status==="Firmado").length+others.filter(x=>x.status==="Firmado").length;
  return "Temporada: "+season+" · Feria: "+fair+" · Pendientes: "+pending;
};


// Festival and corrida use separate negotiations; legacy signed festivals remain valid.
function v011FestivalWithLegend(d) {
  return d?.type === "Festival" && d.ids?.some(id=>P[id]?.cat==="Leyenda");
}
function v011FestivalPremium(d) {
  return [10,15,20].includes(d?.festivalPremium)?d.festivalPremium:10;
}
function v011FestivalTerms(d,e,q) {
  return JSON.stringify([e.id,"Festival",v011FestivalPremium(d),d.price,order(d.ids),
    lotsOf(d).map(l=>[l.gid,l.res]),q.feeLines.map(l=>[l.id,l.fee])]);
}
function v011FestivalResponse(d,e) {
  const v=V[e.vid],ids=d.ids.filter(id=>P[id]?.cat==="Leyenda");
  for(const id of ids){
    const p=P[id],ref=V011_LEGEND_FEES[p.name]||90000;
    const interest=hash([id,e.vid,e.date,...d.ids,...lotsOf(d).map(l=>l.gid)].join("|"))%42;
    const prestige=v.cat===1?24:v.cat===2?14:7;
    const score=(d.format===4?4:0)+interest+prestige+v011FestivalPremium(d)*1.1-(ref>=300000?22:ref>=180000?10:0);
    if(score<28)return p.name+" declina este festival aun con la oferta actual.";
    if(score<42)return p.name+" presenta contraoferta: incrementa la prima o cambia el cartel.";
  }
  return "";
}
function v011FestivalAgreed(d,e) {
  if(!v011FestivalWithLegend(d))return true;
  if(!d.festivalAgreement)return false;
  const q=d.feeLines?d:quote(d,e);
  return !v011FestivalResponse(d,e)&&d.festivalAgreement===v011FestivalTerms(d,e,q);
}
function v011FestivalNegotiate(){
  const e=S.events.find(x=>x.id===draft?.id);
  if(!e||!complete(draft)||!v011FestivalWithLegend(draft))return;
  const rejection=v011FestivalResponse(draft,e);
  draft.festivalAgreement=rejection?null:v011FestivalTerms(draft,e,quote(draft,e));
  render();
  notify(rejection||"Acuerdo de festival aceptado. Queda pendiente de firma.");
}
function v011FestivalPanel(d,e){
  if(!v011FestivalWithLegend(d))return "";
  return '<section><h3>Oferta a leyendas · festival</h3><p class="sub">Caché reducido por una sola res. La aceptación también depende de la plaza, compañeros y ganadería.</p>'
    +'<label>Prima de negociación <select onchange="draft.festivalPremium=Number(this.value);draft.festivalAgreement=null;render()">'
    +[10,15,20].map(n=>'<option value="'+n+'" '+(n===v011FestivalPremium(d)?"selected":"")+'>'+n+' %</option>').join('')
    +'</select></label>'
    +(v011FestivalAgreed(d,e)?'<strong>Oferta aceptada</strong>':'<button onclick="v011FestivalNegotiate()" '+(complete(d)?"":"disabled")+'>Presentar oferta</button>')
    +'</section>';
}
const v011FestivalValidate=validate;
validate=function(d,e){
  const err=v011FestivalValidate(d,e);
  if(err)return err;
  if(v011FestivalWithLegend(d)&&!v011FestivalAgreed(d,e))return "Negocia y acepta el festival con leyendas antes de firmar";
  return "";
};
const v011FestivalEditor=editor;
editor=function(){
  let html=v011FestivalEditor(),e=S.events.find(x=>x.id===draft?.id);
  if(draft?.type!=="Festival")html=html.replace(/<option value="4"[^>]*>Seis espadas · una res cada uno<\/option>/,"");
  if(e&&v011FestivalWithLegend(draft)) {
    const panel=v011FestivalPanel(draft,e),button='<button onclick="sign(draft)">';
    const pos=html.indexOf(button);
    html=pos>=0?html.slice(0,pos)+panel+html.slice(pos):html+panel;
  }
  return html;
};
const v011OldSign=sign;
sign=function(d,silent=false){
  const e=S.events.find(x=>x.id===d?.id);
  const ok=v011OldSign(d,silent);
  if(ok&&e&&reserved(e.vid)>S.accounts[e.vid].cash){
    S.treasuryPolicy="v011";save();
  }
  return ok;
};
const v011OldCommitFair=commitFair;
commitFair=function(silent=false){
  const result=v011OldCommitFair(silent);
  if(result?.signed && S.venues.some(id=>reserved(id)>S.accounts[id].cash)){
    S.treasuryPolicy="v011";save();
  }
  return result;
};
v011ReportsHtml=function(){
  const reports=S.archive.map(s=>s.report||v011Report(s));
  if(!reports.length)return "";
  return '<section><h3>Comparativa de temporadas</h3><div class="scroll"><table><tr><th>Año</th><th>Plazas</th><th>Festejos</th><th>Espectadores</th><th>Ocupación</th><th>Taquilla</th><th>Costes</th><th>Beneficio</th></tr>'
    +reports.map(r=>'<tr><td>'+r.year+'</td><td>'+r.venues.length+'</td><td>'+r.events+'</td><td>'+r.attendance.toLocaleString("es-ES")+'</td><td>'+pct(r.occupancy)+'</td><td>'+euro(r.income)+'</td><td>'+euro(r.cost)+'</td><td>'+gain(r.profit)+'</td></tr>').join('')
    +'</table></div>'
    +reports.slice().reverse().map(r=>'<details><summary>'+r.year+' · '+euro(r.profit)+' · '+r.events+' festejos</summary>'+v011ReportHtml(r)+'</details>').join('')
    +'</section>';
};


// Keep older editing semantics: only rewrite the festival default when switching
// towards Festival. Previous v0.10.1 tests select alternating non-festival formats.
const v011ProfessionalPanel = professionals;
professionals=function(){ return v011ProfessionalPanel().replace('</section>',
  '<p class="sub">Borradores propios sin reserva; fichas y contratos se conservan en el historial.</p></section>'); };


// The editor may render nested UI before a change event. Preserve draft status on
// every subsequent render so effectiveType reports the selected current type.
const v011EditorTypeOriginal=editor;
editor=function(){
  if(draft?.id && S?.events?.some(e=>e.id===draft.id&&e.status==="Pendiente")){
    S.plans??={};
    S.plans[draft.id]=JSON.parse(JSON.stringify(draft));
  }
  return v011EditorTypeOriginal();
};



// New reports belong only to the new game schema. Old saves are not mutated.

const v011OwnedPromote = promote;
promote = function(event) {
  const id = event?.contract?.candidate;
  const previous = new Set(Object.keys(S.promotions || {}));
  v011OwnedPromote(event);
  if (id && !previous.has(id) && S.promotions?.[id]) {
    const own = S.promotions[id];
    delete S.promotions[id];
    S.promotions = { [id]: own, ...S.promotions };
  }
};
