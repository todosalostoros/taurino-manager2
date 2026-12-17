function riskForecast(d, e) {
  let v = V[e.vid],
    ids = d.ids.filter((id) => P[id]),
    people = ids.map((id) => P[id]),
    ls = lotsOf(d).filter((l) => G[l.gid]);
  let type = d.type,
    formatPrice =
      type === "Novillada picada"
        ? 0.75
        : type === "Novillada sin picar"
          ? 0.5
          : type === "Festival"
            ? 0.8
            : type === "Rejones"
              ? 0.93
              : 1;
  let fame = (p) => {
    let base =
      p.cat === "Leyenda"
        ? 0.88
        : Math.max(0.06, 1 - Math.log(1 + p.rank) / 5.5);
    return clamp(base * Math.pow(S.mult[p.id] || 1, 0.38), 0.05, 1);
  };
  let popular = people.map(fame).sort((a, b) => b - a),
    star = popular[0] || 0,
    average = popular.length
      ? popular.reduce((a, b) => a + b, 0) / popular.length
      : 0;
  let gpull =
    ls.reduce((a, l) => a + Math.min(1, (G[l.gid].res || 0) / 90) * l.res, 0) /
    Math.max(1, resCount(d));
  let weekday = new Date(e.date + "T12:00:00Z").getUTCDay(),
    weekend = weekday === 0 || weekday === 6,
    friday = weekday === 5;
  let dense = S.events.filter(
    (x) =>
      x.id !== e.id &&
      x.vid === e.vid &&
      x.status !== "No celebrado" &&
      Math.abs(Date.parse(x.date) - Date.parse(e.date)) <= 3 * 86400000,
  ).length;
  let repeated =
    people.reduce(
      (a, p) =>
        a +
        S.events.filter(
          (x) =>
            x.id !== e.id &&
            x.vid === e.vid &&
            x.contract?.ids.includes(p.id) &&
            Math.abs(Date.parse(x.date) - Date.parse(e.date)) <= 20 * 86400000,
        ).length,
      0,
    ) / Math.max(1, people.length);
  let festival =
    e.cycle !== "Ciclo virtual" &&
    e.cycle !== "Temporada" &&
    e.cycle !== "Verano";
  let rivalNearby = S.rivals.filter(
    (x) =>
      x.date === e.date &&
      V[x.vid]?.country === v.country &&
      V[x.vid]?.cat === 1 &&
      v.cat === 1,
  ).length;
  let reference =
    (v.cat === 1
      ? 25 + 25 * star
      : v.cat === 2
        ? 24 + 13 * star
        : 21 + 8 * star) * formatPrice;
  let formatPull =
    type === "Novillada picada"
      ? 0.7
      : type === "Novillada sin picar"
        ? 0.48
        : type === "Festival"
          ? 0.82
          : type === "Rejones"
            ? 0.88
            : 1;
  let draw =
    v.cat === 1
      ? 0.085 + 0.53 * Math.pow(star, 1.8) + 0.36 * Math.pow(average, 1.5)
      : v.cat === 2
        ? 0.16 + 0.37 * Math.pow(star, 1.3) + 0.29 * average
        : 0.24 + 0.25 * star + 0.25 * average;
  let base =
    (draw +
      0.045 * gpull +
      (weekend ? 0.065 : friday ? 0.03 : 0) +
      (festival ? (v.cat === 3 ? 0.105 : 0.055) : 0) -
      Math.min(0.14, Math.max(0, dense - 1) * 0.03) -
      Math.min(0.1, repeated * 0.035) -
      Math.min(0.06, rivalNearby * 0.018)) *
    formatPull;
  let price = Number(d.price),
    safePrice = Number.isFinite(price) && price > 0 ? price : reference;
  let demand = clamp(base * Math.pow(reference / safePrice, 1.4), 0, 0.97);
  let spread =
    0.16 + (star < 0.4 ? 0.06 : 0) + (v.capSource === "estimado" ? 0.035 : 0);
  let attendance = Math.floor(v.cap * demand),
    low = Math.floor(v.cap * clamp(demand * (1 - spread), 0, 0.97)),
    high = Math.floor(v.cap * clamp(demand * (1 + spread), 0, 1));
  return {
    attendance,
    low,
    high,
    reference,
    star,
    average,
    weekend,
    dense,
    repeated,
    rivalNearby,
    demand,
    price: safePrice,
  };
}
function quote(d, e) {
  let v = V[e.vid],
    alloc = allocation(d),
    ids = d.ids.filter((id) => P[id]),
    ls = lotsOf(d),
    feeLines = order(ids).map((id) => ({
      id,
      res: alloc[d.ids.indexOf(id)] || 0,
      fee: Math.round(
        fee(P[id], v, alloc[d.ids.indexOf(id)] || 0, d.type) *
          (d.type === "Corrida" && P[id].cat === "Leyenda"
            ? 1 + premium(d) / 100
            : 1),
      ),
    }));
  let cost =
      feeLines.reduce((a, l) => a + l.fee, 0) +
      ls.reduce((a, l) => a + lot(G[l.gid], v, l.res || 0), 0),
    f = riskForecast(d, e),
    income = f.attendance * f.price;
  return {
    cost,
    res: resCount(d),
    attendance: f.attendance,
    income,
    profit: income - cost,
    price: d.price,
    orderVersion: 2,
    ids: order(ids),
    gid: ls[0]?.gid || "",
    lots: ls.map((l) => ({ ...l })),
    format: d.format,
    type: d.type,
    feeLines,
    ...(comeback(d) ? { premium: premium(d), agreement: d.agreement } : {}),
    breakEven: cost / (v.cap * f.price),
    forecast: f,
    lowProfit: f.low * f.price - cost,
    highProfit: f.high * f.price - cost,
  };
}
