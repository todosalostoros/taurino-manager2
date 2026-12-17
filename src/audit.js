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
  const own = new Set(x.venues);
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
  for (const id of own) {
    const n = x.accounts[id].initial;
    check(known(V, id) && money(n) && n > 0, "Presupuesto inválido");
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
    const current = s === x;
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
          types.includes(e.type),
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
      for (const id of q.ids) {
        const k = id + ":" + e.date;
        check(
          known(P, id) &&
            !booked.has(k) &&
            (e.type === "Festival" ||
              P[id].cat === e.type ||
              (!rival && e.type === "Corrida" && P[id].cat === "Leyenda")) &&
            !(signed && x.retired.includes(id)) &&
            (P[id].cat !== "Leyenda" || DB.legends.includes(id)),
          "Profesional incompatible o doble contrato",
        );
        booked.add(k);
      }
      check(
        q.ids.every((id, i) => order(q.ids)[i] === id) ||
          (!q.orderVersion &&
            q.ids.every((id, i) => order(q.ids, true)[i] === id)),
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
            herdOK(g, e.type) &&
            Number.isInteger(l.res) &&
            l.res > 0,
          "Ganadería incompatible",
        );
        const used = (inventory.get(l.gid) || 0) + l.res;
        check(used <= stock(g), "Inventario excedido");
        inventory.set(l.gid, used);
        animals += l.res;
        cattleCost += lot(g, V[e.vid], l.res);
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
          fmt[q.format] &&
          q.res === total &&
          money(q.price) &&
          q.price >= 1 &&
          q.price <= 300 &&
          list(q.feeLines) &&
          q.feeLines.length === q.ids.length,
        "Formato o precio incorrecto",
      );
      if (comeback(q))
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
      check(
        money(a.cash) &&
          same(a.initial, x.accounts[id].initial) &&
          same(a.cash, balances.get(id)) &&
          a.cash + 0.005 >= (reserved.get(id) || 0),
        "Caja o compromisos incoherentes",
      );
      cash += a.cash;
    }
    check(same(cash, s.cash), "Saldo agregado incorrecto");
  }
}
