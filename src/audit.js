// Reconstrucción independiente del estado global S. No revalorizar cachés históricos.
function auditSave(x) {
  function check(condition, reason) {
    if (!condition) throw Error(reason);
  }
  const money = (n) =>
    Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
  const same = (a, b) =>
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.005;
  const known = (table, id) =>
    typeof id === "string" && Object.hasOwn(table, id);
  const registry={};
  for(const s of [...x.archive,x])for(const [id,a] of Object.entries(s.accounts))registry[id]??=a;
  const portfolioIds = new Set(Object.keys(registry));
  const list = (a) => Array.isArray(a);
  const record = (v) => v && typeof v === "object" && !list(v);
  check(
    record(x.mult) &&
      Object.entries(x.mult).every(
        ([id, n]) => known(P, id) && money(n) && n > 0,
      ),
    "Cotización inválida",
  );
  check(
    !x.circuitThrough ||
      (calendarDate(x.circuitThrough) && x.circuitThrough <= x.date),
    "Fecha del circuito inválida",
  );
  const balances = new Map();
  let initial = 0;
  for (const id of portfolioIds) {
    const joined = registry[id].joined ?? x.startYear;
    check(
      Number.isInteger(joined) && joined >= x.startYear && joined <= x.year,
      "Alta de plaza inválida",
    );
    const n = registry[id].initial;
    check(known(V, id) && money(n) && (n>0||joined>x.startYear), "Presupuesto inválido");
    balances.set(id, n);
    initial += n;
  }
  check(
    same(initial, x.initial) &&
      x.startYear + x.archive.length === x.year &&
      Number.isInteger(x.startYear),
    "Temporadas o capital inicial incoherentes",
  );
  check(
    x.retired.every((id) => known(P, id)),
    "Retirado desconocido",
  );
  const completed = new Set();
  check(record(x.promotions ?? {}), "Promociones inválidas");
  for (const [id, steps] of Object.entries(x.promotions ?? {})) {
    check(
      known(P, id) && list(steps) && steps.length > 0 && steps.length <= 2,
      "Trayectoria inválida",
    );
    let last = "",
      category = P[id].cat;
    for (const step of steps) {
      check(
        step.date > last &&
          calendarDate(step.date) &&
          known(V, step.vid) &&
          step.from === category &&
          feeder[step.to] === category &&
          Number.isInteger(step.rank) &&
          step.rank > 0,
        "Ascenso incoherente",
      );
      category = step.to;
      last = step.date;
    }
  }
  const inactive=new Set();
  for (const [i, s] of [...x.archive, x].entries()) {
    check(
      list(s.events) &&
        list(s.rivals) &&
        (s.rivalQueue === undefined || list(s.rivalQueue)) &&
        record(s.accounts) &&
        record(s.stats) &&
        Object.keys(s.stats).every((id) => known(P, id)),
      "Estructura de temporada inválida",
    );
    for(const id of Object.keys(s.accounts))inactive.delete(id);
    const own=new Set([...portfolioIds].filter(id=>!inactive.has(id)&&(registry[id].joined??x.startYear)<=s.year));
    if(s===x)check(x.venues.length===own.size&&x.venues.every(id=>own.has(id)),"Cartera incoherente");
    const current = s === x;
    const pending = new Map(
      [...s.events,...s.rivals].map(e=>e.contract?e:{...e,contract:e})
        .filter((e) => e.status === "Firmado" && e.contract?.candidate)
        .map((e) => [e.contract.candidate, e.date]),
    );
    const date = current ? x.date : day(s.year, 12, 31);
    const inYear = (d) => calendarDate(d) && d.startsWith(s.year + "-");
    check(s.year === x.startYear + i && inYear(date), "Año inválido");
    const booked = new Set(),
      dates = new Set(),
      inventory = new Map(),
      reserved = new Map(),
      results = new Map();
    function event(e, rival) {
      const slot = e.vid + ":" + e.date;
      check(
        known(V, e.vid) &&
          own.has(e.vid) !== rival &&
          inYear(e.date) &&
          !dates.has(slot) &&
          e.id === (rival ? "r:" : "") + slot &&
          types.includes(e.type) &&
          (!e.initialType || types.includes(e.initialType)),
        "Fecha o plaza incompatible",
      );
      dates.add(slot);
      const played = e.status === "Celebrado";
      const signed = e.status === "Firmado";
      check(
        Boolean(e.result) === played &&
          (rival || Boolean(e.contract) === (signed || played)),
        "Estado de contrato incompatible",
      );
      if (!played && !signed) {
        check(
          !rival && ["Pendiente", "No celebrado"].includes(e.status),
          "Estado inválido",
        );
        return;
      }
      check(
        played ? e.date <= date : current && e.date >= date,
        "Contrato fuera de fecha",
      );
      const q = rival ? e : e.contract;
      const total = rival ? 6 : resCount(q);
      const allocationList = rival ? [2, 2, 2] : allocation(q);
      check(
        Array.isArray(q.ids) && q.ids.length === allocationList.length,
        "Formato incompleto",
      );
      if (q.candidate) {
        check(
          q.format === 0 &&
            feeder[q.type] &&
            q.ids[2] === q.candidate &&
            q.ids
              .slice(0, 2)
              .every((id) => professional(id, x, e.date).cat === q.type) &&
            JSON.stringify(q.sequence) ===
              JSON.stringify(billingSequence(q.ids, { ...q, promotion: true })),
          "Promoción incompatible",
        );
        if (played) {
          const step = x.promotions?.[q.candidate]?.find(
            (t) => t.event === e.id,
          );
          check(
            step &&
              step.to === e.type &&
              step.date === e.date &&
              step.vid === e.vid,
            "Falta promoción realizada",
          );
          completed.add(e.id);
        }
      } else check(!q.sequence, "Orden de lidia inválido");
      for (const id of q.ids) {
        const profile = professional(id, x, e.date);
        const k = id + ":" + e.date;
        check(
          known(P, id) &&
            !booked.has(k) &&
            (e.type === "Festival" ||
              (id === q.candidate
                ? profile.cat === feeder[e.type]
                : profile.cat === e.type) ||
              (!rival && e.type === "Corrida" && P[id].cat === "Leyenda")) &&
            !(signed && x.retired.includes(id)) &&
            !(pending.get(id) < e.date && e.type !== "Festival") &&
            (P[id].cat !== "Leyenda" || DB.legends.includes(id)),
          "Profesional incompatible o doble contrato",
        );
        booked.add(k);
      }
      check(
        q.ids.every((id, i) => order(q.ids, false, x, e.date)[i] === id) ||
          (!q.orderVersion &&
            q.ids.every((id, i) => order(q.ids, true, x, e.date)[i] === id)),
        "Orden profesional incompatible",
      );
      const lots = eventLots(e);
      check(
        Array.isArray(lots) &&
          lots.length &&
          lots[0].gid === q.gid &&
          new Set(lots.map((l) => l.gid)).size === lots.length,
        "Lotes incoherentes",
      );
      let animals = 0,
        cattleCost = 0;
      for (const l of lots) {
        const g = G[l.gid];
        check(
          known(G, l.gid) &&
            (herdOK(g, e.type) ||
              (q.inventoryVersion === undefined && e.type === "Rejones" && g.kind === "toros")) &&
            Number.isInteger(l.res) &&
            l.res > 0,
          "Ganadería incompatible",
        );
        const used = (inventory.get(l.gid) || 0) + l.res;
        check(used <= stock(g,s), "Inventario excedido");
        inventory.set(l.gid, used);
        animals += l.res;
        cattleCost += lot(g, V[e.vid], l.res,q.tariff===11?q.type:null);
      }
      check(animals === total, "Número de reses incorrecto");
      if (played)
        check(
          Array.isArray(e.result.lines) &&
            e.result.lines.length === q.ids.length &&
            e.result.lines.every(
              (l, j) =>
                l.id === q.ids[j] &&
                Array.isArray(l.per) &&
                l.per.length === allocationList[j],
            ),
          "Resultados incompletos",
        );
      if (rival) return;
      check(
        q.type === e.type &&
          Number.isInteger(q.format) &&
          fmt[q.format] && (q.format!==4 || q.type==="Festival") &&
          q.res === total &&
          money(q.price) &&
          q.price >= 1 &&
          q.price <= 300 &&
          list(q.feeLines) &&
          q.feeLines.length === q.ids.length,
        "Formato o precio incorrecto",
      );
      if(q.festivalPremium !== undefined)
        check(q.type==="Festival" && [10,15,20].includes(q.festivalPremium)
          && v011FestivalAgreed(q,e),"Festival de leyendas sin acuerdo");
      if(q.offers) for(const id of legendIds(q)){
        const o=q.offers[id];
        check(o?.state==="Aceptada"&&o.key===signature(q,e)&&Number.isSafeInteger(o.amount)&&o.amount>0&&money(o.surcharge)&&q.feeLines.find(l=>l.id===id)?.fee===o.amount+o.surcharge,"Acuerdo individual incompatible");
      }
      if (!q.offers&&comeback(q))
        check(
          q.premium === premium(q) && agreed(q, e, q.feeLines),
          "Reaparición sin acuerdo",
        );
      let cost = cattleCost;
      for (const [j, l] of q.feeLines.entries()) {
        check(
          l.id === q.ids[j] &&
            l.res === allocationList[j] &&
            money(l.fee) &&
            l.fee > 0,
          "Honorarios incoherentes",
        );
        cost += l.fee;
      }
      check(
        same(q.cost, cost) &&
          Number.isInteger(q.attendance) &&
          q.attendance >= 0 &&
          q.attendance <= V[e.vid].cap &&
          same(q.income, q.price * q.attendance) &&
          same(q.profit, q.income - cost),
        "Coste o previsión incoherente",
      );
      if (signed) reserved.set(e.vid, (reserved.get(e.vid) || 0) + cost);
      else {
        const r = e.result;
        check(
          Number.isInteger(r.attendance) &&
            r.attendance >= 0 &&
            r.attendance <= V[e.vid].cap &&
            same(r.income, r.attendance * q.price) &&
            same(r.profit, r.income - cost),
          "Liquidación incoherente",
        );
        balances.set(e.vid, balances.get(e.vid) + r.profit);
        results.set(slot, e);
      }
    }
    for (const e of s.events) event(e, false);
    for (const e of s.rivals) event(e, true);
    for(const t of s.transfers ?? []) {
      check(t && own.has(t.from) && own.has(t.to) && t.from !== t.to
        && Number.isSafeInteger(t.amount) && t.amount>0
        && calendarDate(t.date) && t.date.startsWith(s.year+"-") && t.date<=date,
        "Transferencia incompatible");
      balances.set(t.from,balances.get(t.from)-t.amount);
      balances.set(t.to,balances.get(t.to)+t.amount);
    }
    if(s.report)check(JSON.stringify(s.report)===JSON.stringify(v011Report(s)),"Informe anual no reconciliado");
    const announced = new Set(s.rivals.map((e) => e.id)),
      queue = new Set();
    for (const e of s.rivalQueue ?? []) {
      check(
        known(V, e.vid) &&
          !own.has(e.vid) &&
          inYear(e.date) &&
          calendarDate(e.announce) &&
          e.announce <= e.date &&
          e.id === "r:" + e.vid + ":" + e.date &&
          !queue.has(e.id) &&
          types.includes(e.type) &&
          ["Programado", "Firmado", "No celebrado"].includes(e.status) &&
          announced.has(e.id) === (e.status === "Firmado"),
        "Agenda rival incoherente",
      );
      queue.add(e.id);
    }
    if (s.rivalQueue)
      check(
        [...announced].every((id) => queue.has(id)),
        "Falta anuncio rival",
      );
    for (const entry of s.journal ?? []) {
      const e = results.get(entry.event);
      check(
        e &&
          e.date === entry.date &&
          e.vid === entry.vid &&
          same(entry.profit, e.result.profit),
        "Diario incoherente",
      );
      results.delete(entry.event);
    }
    check(Object.keys(s.accounts).length === own.size, "Cuenta ajena");
    let cash = 0;
    for (const id of own) {
      const a = s.accounts[id];
      const shortfall=s.events.filter(e=>e.vid===id&&e.result).reduce((sum,e)=>sum+Math.max(0,(e.contract.forecast?.low||0)*e.contract.price-e.result.income),0);
      check(
        money(a.cash) &&
          same(a.initial, registry[id].initial) &&
          same(a.cash, balances.get(id)) &&
          (a.cash + 0.005 >= (reserved.get(id) || 0) || (s.treasuryPolicy === "v011" && v011Projected(id,null,null,s).minimum>=-shortfall-0.005)),
        "Caja o compromisos incoherentes",
      );
      cash += a.cash;
    }
    check(same(cash, s.cash), "Saldo agregado incorrecto");
    for(const {id,destination} of s.releases||[]){
      const next=x.archive[i+1]||x;
      check(!current&&own.has(id)&&!inactive.has(id)&&!next.accounts[id]&&Object.hasOwn(next.accounts,destination),"Salida de cartera inválida");
      balances.set(destination,balances.get(destination)+balances.get(id));
      balances.set(id,0);inactive.add(id);
    }
  }
  for (const [id, steps] of Object.entries(x.promotions ?? {})) {
    for (const step of steps)
      check(
        completed.has(step.event) &&
          [...x.archive, x].some((s) =>
            s.events.some(
              (e) => e.id === step.event && e.contract?.candidate === id,
            ) || s.rivals.some((e) => e.id===step.event && e.candidate===id),
          ),
        "Ascenso sin festejo",
      );
  }
}
