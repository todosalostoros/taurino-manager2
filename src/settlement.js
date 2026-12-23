// Preserve the previously signed fee and price, but re-evaluate expected demand as the market evolves.
function draftFromContract(e) {
  let q = e.contract;
  return {
    id: e.id,
    promotion: !!q.candidate,
    offers:q.offers,
    premium: q.premium,
    agreement: q.agreement,
    ids: q.ids,
    format: q.format,
    type: q.type || e.type,
    price: q.price,
    gid: q.gid,
    lots: q.lots || [],
  };
}
function eventForecast(e) {
  let q = e.contract;
  if (!q) return null;
  let f =
    q.forecast && e.status === "Firmado"
      ? riskForecast(draftFromContract(e), e)
      : null;
  return {
    profit:
      e.result?.profit ??
      (f ? f.attendance * q.price - q.cost : (q.profit ?? 0)),
    lowProfit: f
      ? f.low * q.price - q.cost
      : (q.lowProfit ??
        Math.floor((q.attendance || 0) * 0.8) * q.price - q.cost),
    highProfit: f
      ? f.high * q.price - q.cost
      : (q.highProfit ??
        Math.min(V[e.vid].cap, Math.floor((q.attendance || 0) * 1.2)) *
          q.price -
          q.cost),
    cost: q.cost,
    attendance: f?.attendance ?? q.attendance,
  };
}
function play(id) {
  let e = S.events.find((e) => e.id === id);
  if (!e || e.status !== "Firmado") return;
  if (e.date < S.date) return notify("Fecha pasada");
  if (S.events.some((x) => x.status === "Firmado" && x.date < e.date))
    return notify("Celebra antes los contratos anteriores.");
  if (
    S.events.some((x) => x.status === "Pendiente" && x.date < e.date) &&
    !confirm(
      "Hay fechas anteriores sin cartel en alguna de tus plazas; quedarán sin celebrar. ¿Continuar?",
    )
  )
    return;
  S.events
    .filter((x) => x.status === "Pendiente" && x.date < e.date)
    .forEach((x) => {
      x.status = "No celebrado";
      delete S.plans[x.id];
    });
  S.news = "";
  advanceCircuit(e.date);
  let q = e.contract,
    v = V[e.vid],
    f = q.forecast ? riskForecast(draftFromContract(e), e) : null,
    lo = f?.low ?? Math.floor(q.attendance * 0.86),
    hi = f?.high ?? Math.min(v.cap, Math.ceil(q.attendance * 1.14)),
    x = (draw() + draw()) / 2,
    attendance = clamp(Math.round(lo + (hi - lo) * x), 0, v.cap),
    income = attendance * q.price,
    lines = scoreEvent(q, v);
  recordHerd(q, lines);
  let profit = income - q.cost;
  S.cash += profit;
  S.accounts[e.vid].cash += profit;
  e.result = {
    attendance,
    income,
    profit,
    lines,
    previsionActual: f?.attendance ?? q.attendance,
  };
  e.status = "Celebrado";
  if (v.name === "Las Ventas" && q.type === "Corrida") {
    e.result.confirmations = q.ids.filter(
      (id) =>
        professional(id).cat === "Corrida" &&
        professional(id).confirm === false &&
        !S.confirmed?.[id],
    );
  }
  promote(e);
  if (q.candidate) S.stats[q.candidate].categoryActs = 1;
  confirmMadrid(e, q.ids);
  S.date = e.date;
  ensurePlan();
  S.journal.push({ date: e.date, vid: e.vid, event: id, profit });
  save();
  render();
  showResult(id);
}
