function priceDemand(f, price) {
  return (
    f.ceiling / (1 + (price / f.reference) ** f.exponent / (f.exponent - 1))
  );
}
function priceStrategies(q, cap) {
  const f = q.forecast;
  let best = 1,
    revenue = 0;
  for (let p = 1; p <= 300; p++) {
    let income = p * Math.floor(cap * priceDemand(f, p));
    if (income > revenue) {
      best = p;
      revenue = income;
    }
  }
  const full = Math.max(
    1,
    Math.floor(f.reference * ((f.exponent - 1) * 0.02) ** (1 / f.exponent)),
  );
  return [
    ["Lleno", full],
    ["Equilibrio", Math.round((full + best) / 2)],
    ["Rentabilidad máxima", best],
  ];
}
function riskForecast(d, e) {
  let v = V[e.vid],
    ids = d.ids.filter((id) => P[id]),
    people = ids.map((id) => professional(id)),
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
    if (type === "Festival" && p.cat.startsWith("Novillada"))
      base *= p.cat === "Novillada sin picar" ? 0.29 : 0.6;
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
  // Curva log-logística. La elasticidad aumenta gradualmente desde cero
  // hasta exponent (>1), por lo que la recaudación acaba cayendo.
  const madrid = v.name === "Las Ventas",
    novice = type.startsWith("Novillada");
  const affinity =
    ls.reduce((sum, l) => {
      const g = G[l.gid],
        appearances = g.history?.[5 + Math.min(3, v.cat)] || 0;
      return sum + l.res * clamp(appearances / Math.max(1, g.res), 0, 1);
    }, 0) / Math.max(1, resCount(d));
  const fair = e.cycle === "San Isidro" ? 1 : festival ? 0.6 : 0;
  const appeal = clamp(
    0.54 * star + 0.36 * average + 0.065 * gpull + 0.035 * affinity,
    0,
    1,
  );
  const crowd = clamp(Math.log2(v.cap / 6000), -1, 2);
  const pressure = Math.min(
    0.18,
    Math.max(0, dense - 1) * 0.021 + repeated * 0.04 + rivalNearby * 0.018,
  );
  const occasion =
    localAppeal(e, ids) +
    (v.cat > 1 ? (type === "Festival" ? 0.16 : 0.09) : 0) +
    (weekend ? 0.065 : friday ? 0.03 : 0) +
    fair * 0.075 -
    pressure;
  // La demanda local de entradas caras crece menos que el aforo disponible.
  const premium =
    v.cat === 1
      ? 1
      : v.cat === 2
        ? 0.76
        : 0.72 - 0.27 * clamp((v.cap - 3500) / 1800, 0, 1);
  const localLimit =
    v.cat === 1
      ? 1
      : 1 -
        clamp((v.cap - 3500) / 1800, 0, 1) *
          clamp((appeal - 0.28) * 0.43, 0, 0.2);
  const reference = clamp(
    (17 + premium * (12 * appeal + 76 * appeal ** 2) + occasion * 18) *
      formatPrice,
    9,
    115,
  );
  const exponent = 3.1 + 1.9 * appeal;
  const ceiling = clamp(
    (madrid ? 0.61 + 0.78 * average ** 5 : 1) *
      ((madrid ? 0.07 : v.cat === 1 ? 0.18 : 0.32) +
        (madrid ? 0.66 : 0.83) * appeal +
        occasion -
        0.032 * crowd +
        0.04 * affinity) *
      localLimit *
      (novice ? 0.78 : type === "Festival" ? 0.9 : 1),
    0.065,
    0.995,
  );
  const price = Number(d.price),
    safePrice = Number.isFinite(price) && price > 0 ? price : reference;
  const demand = priceDemand({ ceiling, reference, exponent }, safePrice);
  let spread =
    0.16 + (star < 0.4 ? 0.06 : 0) + (v.capSource === "estimado" ? 0.035 : 0);
  let attendance = Math.floor(v.cap * demand),
    low = Math.floor(v.cap * clamp(demand * (1 - spread), 0, 1)),
    high = Math.floor(v.cap * clamp(demand * (1 + spread), 0, 1));
  return {
    attendance,
    low,
    high,
    reference,
    ceiling,
    exponent,
    affinity,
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
        fee(professional(id), v, alloc[d.ids.indexOf(id)] || 0, d.type) *
          ((d.type === "Corrida" || d.type === "Festival") && P[id].cat === "Leyenda"
            ? 1 + (d.type === "Festival" ? v011FestivalPremium(d) : premium(d)) / 100
            : 1),
      ),
    }));
  let cost =
      feeLines.reduce((a, l) => a + l.fee, 0) +
      ls.reduce((a, l) => a + lot(G[l.gid], v, l.res || 0,d.type), 0),
    f = riskForecast(d, e),
    income = f.attendance * f.price;
  return {
    inventoryVersion: 3,
    tariff:11,
    cost,
    res: resCount(d),
    attendance: f.attendance,
    income,
    profit: income - cost,
    price: d.price,
    ...(v.name === "Las Ventas" && d.type === "Corrida"
      ? {
          confirmations: ids.filter(
            (id) =>
              professional(id).cat === "Corrida" &&
              professional(id).confirm === false &&
              !S.confirmed?.[id],
          ),
        }
      : {}),
    ...(d.promotion && ids.length === 3
      ? { candidate: ids[2], sequence: billingSequence(order(ids), d) }
      : {}),
    orderVersion: 2,
    ids: order(ids),
    gid: ls[0]?.gid || "",
    lots: ls.map((l) => ({ ...l })),
    format: d.format,
    type: d.type,
    feeLines,
    ...(comeback(d) ? { premium: premium(d), agreement: d.agreement } : {}),
    ...(v011FestivalWithLegend(d) ? { festivalPremium: v011FestivalPremium(d), festivalAgreement: d.festivalAgreement } : {}),
    breakEven: cost / (v.cap * f.price),
    forecast: f,
    lowProfit: f.low * f.price - cost,
    highProfit: f.high * f.price - cost,
  };
}
