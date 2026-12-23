const model = {
  result: [0.35, 0.25, 0.15, 0.15, 0.1],
  merit: [3, 2, 1],
  smoothing: 12,
  priceMin: -0.1,
  priceMax: 0.15,
  exception: 0.25,
  history: [0.26, 0.24, 0.3, 0.2],
  annual: [0.48, 0.24, 0.18, 0.1],
  priority: 4,
  fit: 1.3,
  repeat: 0.45,
};
function draw() {
  if (!S || !Number.isInteger(S.rng)) return Math.random();
  S.rng = (Math.imul(S.rng, 1664525) + 1013904223) >>> 0;
  return S.rng / 4294967296;
}
const scale = (x) => clamp(x, 0, 100);
const mix = (values, weights) =>
  values.reduce((n, x, i) => n + x * weights[i], 0);
function ratings(p) {
  const h = p.virtual ? [] : p.history || [],
    n = h[0] || 0,
    k = model.smoothing,
    exposure = scale((100 * Math.log1p(n)) / 4.3),
    quality = scale((100 * ((h[3] || 0) + 0.65 * (h[4] || 0) + 3)) / (n + k)),
    merit = scale(
      (45 * ((h[6] || 0) * 1.5 + (h[7] || 0) * 1.2 + (h[8] || 0) + 8)) /
        (n + k) +
        (35 * ((h[1] || 0) + 6)) / ((h[9] || 2 * n) + 2 * k),
    ),
    standing = p.cat === "Leyenda" ? 90 : 100 / (1 + (p.rank || 60) / 30),
    base =
      p.cat === "Leyenda"
        ? 85
        : mix([exposure, quality, merit, standing], model.history),
    change = S?.development?.[p.id] || 0,
    form = scale(50 + 25 * (S?.stats?.[p.id]?.form || 0)),
    level = scale(base + change),
    prestige = scale(0.52 * standing + 0.48 * base + change * 0.7),
    drawPower = scale(0.6 * prestige + 0.4 * level + (form - 50) * 0.16);
  return {
    level,
    prestige,
    form,
    drawPower,
    ability: scale(0.7 * level + 0.3 * merit),
  };
}
function venueProfile(v, type) {
  if (type?.startsWith("Novillada") || v.history?.[6] > v.acts / 2)
    return "Promoción";
  if (/Ventas|Bilbao|Vic-Fezensac|Cenicientos|Pamplona/.test(v.name))
    return "Torista";
  if (v.cat === 1 || v.cap >= 9000) return "Figurista";
  return v.cat === 3 ? "Provincial" : "Mixta";
}
function cattleRating(g, p) {
  const n = g?.res || 0,
    a = g?.history || [];
  const potential = scale(
      50 + (35 * ((a[2] || 0) - 0.5 * n)) / (n + 25) + Math.min(10, n * 0.12),
    ),
    regularity = 45 + Math.min(40, n * 0.4),
    exigency = scale(45 + (40 * (a[6] || 0)) / (n + 10)),
    prestige = scale(40 + Math.sqrt(n) * 4),
    adaptation = scale(85 - Math.abs(exigency - ratings(p).level));
  return { potential, regularity, exigency, prestige, adaptation };
}
function outcome(p, v, g) {
  const r = ratings(p),
    c = cattleRating(g, p);
  const strict =
    v.name === "Las Ventas"
      ? 0.36
      : /Sevilla|Bilbao/.test(v.name)
        ? 0.63
        : v.cat === 1
          ? 0.75
          : v.cat === 2
            ? 0.855
            : 1;
  const local = 50 + clamp((S?.territory?.[v.id]?.[p.id] || 0) * 4, -35, 35);
  const value = mix(
    [
      r.ability,
      0.45 * c.potential + 0.3 * c.adaptation + 0.25 * c.regularity,
      r.form,
      strict * 75,
      local,
    ],
    model.result,
  );
  const chance = clamp(
    (0.034 + 0.0054 * value) *
      strict *
      ({ "Novillada picada": 0.88, "Novillada sin picar": 0.76, Rejones: 1.08 }[
        p.cat
      ] || 1),
    0.02,
    0.58,
  );
  return {
    chance,
    double: chance * (strict < 0.5 ? 0.032 : v.cat === 1 ? 0.09 : 0.12),
  };
}
function markResult(st, id, v, q, line) {
  const p = professional(id),
    g = G[q.gid],
    r = ratings(p),
    c = cattleRating(g, p);
  const weight = model.merit[v.cat - 1] || 1;
  const quality =
    line.ear +
    0.5 * line.tail +
    0.25 * Number(shoulders(v, line.ear)) +
    0.25 * line.per.filter((x) => x === "Vuelta").length;
  const strength =
    q.feeLines.reduce((a, l) => a + ratings(professional(l.id)).level, 0) /
    q.feeLines.length;
  // Expected reward for this actual pairing, including doubles, vueltas and shoulders.
  const { chance, double } = outcome(p, v, g);
  const target =
    (chance +
      double +
      0.02 * (1 - chance) +
      0.125 * (chance * chance + 2 * double * (1 - chance))) *
    line.per.length;
  const diff = ((quality - target) / Math.max(1, line.per.length)) * 2;
  st.form = clamp(0.75 * (st.form || 0) + 0.25 * diff, -2, 2);
  st.points =
    (st.points || 0) + weight * diff * (0.8 + (strength + c.exigency) / 500);
  st.weight = (st.weight || 0) + weight;
  const region = ((S.territory ??= {})[v.id] ??= {});
  region[id] = clamp((region[id] || 0) + diff, -10, 10);
}
function adjustment(st, expected) {
  const merit = (st.points || 0) / ((st.weight || 0) + 10);
  const demand = clamp(((st.acts || 0) - expected) / (expected + 12), -1, 1);
  const delta = clamp(merit * 16 + demand * 2, -8, 10);
  const rate =
    mix([merit, delta / 20, demand, (st.form || 0) / 4], model.annual) * 0.45;
  return {
    delta,
    rate: clamp(
      rate,
      model.priceMin,
      delta > 7 ? model.exception : model.priceMax,
    ),
  };
}
function expectedActs(p) {
  const history = p.acts || 5,
    prior = S.opportunity?.[p.id];
  const anchor = prior?.volume ?? history;
  return Math.max(
    3,
    anchor * (1 + clamp(S.development?.[p.id] || 0, -25, 25) / 150) +
      ratings(p).prestige * 0.025,
  );
}
function reviseOpportunity(p, st) {
  const prior = S.opportunity?.[p.id],
    history = p.acts || 5;
  const weight = Math.min(0.75, 0.35 + 0.1 * (S.year - S.startYear));
  const activity = st.acts || 0,
    merit = clamp((st.points || 0) / ((st.weight || 0) + 10), -0.5, 0.5);
  const recent =
    0.6 * activity +
    0.4 * (prior?.volume ?? history) +
    Math.min(3, Math.sqrt(activity) * 0.32);
  const volume =
    (1 - weight) * history +
    weight * recent +
    merit * Math.sqrt(1 + activity) * 3;
  return { volume: clamp(volume, 2, Math.max(20, 1.3 * history)) };
}
function closeMarket() {
  S.opportunity ??= {};
  const development = (S.development ??= {});
  for (const [id, st] of Object.entries(S.stats)) {
    const p = professional(id),
      r = ratings(p),
      step = S.promotions?.[id]?.at(-1);
    const start = S.mult[id] || 1;
    const { delta, rate } = adjustment(st, expectedActs(p));
    S.opportunity[id] = reviseOpportunity(p, st);
    st.group = feeGroup(p);
    st.openFee = fee(p, { cat: 1 }, 2, p.cat);
    if (!step?.date.startsWith(String(S.year)) && p.cat !== "Leyenda") {
      development[id] = clamp((development[id] || 0) + delta, -35, 45);
      S.mult[id] = clamp(start * (1 + rate), 0.45, 3);
    }
    st.closeFee = fee(p, { cat: 1 }, 2, p.cat);
    st.level = Math.round(r.level);
  }
}

function rivalTrio(pool, v, e, lots, state) {
  const profile = venueProfile(v, e.type),
    g = G[lots[0].gid];
  const cattle = lots.reduce((a, l) => a + lot(G[l.gid], v, l.res, e.type), 0);
  const budget = budgetForShow(v);
  const shortlist = pool
    .map((x) => {
      const p = x.p,
        r = ratings(p),
        fit = cattleRating(g, p).adaptation;
      const local = S.territory?.[v.id]?.[p.id] || 0;
      const cost = engagementFee(p, v, 2, e.type);
      const talent =
        profile === "Torista"
          ? fit * 0.5 + r.ability * 0.5
          : profile === "Figurista"
            ? r.prestige
            : r.level;
      const utility =
        x.score +
        (talent + r.form * 0.3 + r.drawPower * 0.6 + local * 2) / 150 -
        (cost / budget) * 0.32;
      return { id: p.id, cost, utility, pull: r.drawPower };
    })
    .sort((a, b) => b.utility - a.utility || a.id.localeCompare(b.id));
  const low = [...shortlist].sort((a, b) => a.cost - b.cost);
  const options = [...new Set([...shortlist.slice(0, 8), ...low.slice(0, 3)])];
  let best = -Infinity,
    ids;

  for (let i = 0; i < options.length; i++)
    for (let j = i + 1; j < options.length; j++)
      for (let k = j + 1; k < options.length; k++) {
        const a = options[i],
          b = options[j],
          c = options[k];
        const cost = a.cost + b.cost + c.cost + cattle;
        if (cost > budget) continue;
        const pull = (a.pull + b.pull + c.pull) / 3,
          star = Math.max(a.pull, b.pull, c.pull);
        const revenue = rivalGross(v, e, pull, star);
        if (revenue < cost) continue;
        const key = [a.id, b.id, c.id].sort().join("|");
        const score =
          a.utility +
          b.utility +
          c.utility +
          (0.12 * (revenue - cost)) / budget -
          (state.trios.get(key) || 0) * 0.7;
        if (score > best) {
          best = score;
          ids = [a.id, b.id, c.id];
        }
      }
  return ids && order(ids);
}
function budgetForShow(v) {
  return v.cap * (v.cat === 1 ? 105 : v.cat === 2 ? 85 : 63);
}

function rivalGross(v, e, pull, star) {
  const cycle = /San|Feria|Abril/.test(e.cycle) ? 1.05 : 1;
  return (
    v.cap *
    cycle *
    (0.55 + pull * 0.004) *
    (22 + star * 0.65 + pull * 0.33) *
    (e.type.startsWith("Novillada") ? 0.7 : 1)
  );
}
function promotionPlan(slot, p) {
  const v = V[slot.vid],
    ids = [...slot.ids.slice(0, 2), p.id];
  if (
    new Set(ids).size !== 3 ||
    p.cat !== feeder[slot.type] ||
    ids.slice(0, 2).some((id) => professional(id).cat !== slot.type)
  )
    return;
  const people = ids.map((id) => professional(id));
  const cost =
    people.reduce((a, x) => a + engagementFee(x, v, 2, slot.type), 0) +
    slot.lots.reduce((a, l) => a + lot(G[l.gid], v, l.res, slot.type), 0);
  const pull = people.map((x) => ratings(x).drawPower);
  const gross = rivalGross(
    v,
    slot,
    pull.reduce((a, b) => a + b) / 3,
    Math.max(...pull),
  );
  if (cost <= budgetForShow(v) && cost <= gross)
    return { cost, gross: Math.floor(gross) };
}
function opportunityWindow(e, month) {
  const recent = S.archive
    .slice(-3)
    .some((s) =>
      s.rivals.some((x) => x.vid === e.vid && x.candidate && x.type === e.type),
    );
  const size = S.rivalQueue.filter(
    (x) => x.vid === e.vid && x.cycle === e.cycle,
  ).length;
  const left = S.rivalQueue.filter(
    (x) => x.status === "Programado" && x.type === e.type && x.date >= e.date,
  ).length;
  const fit =
    (4 - V[e.vid].cat) * 0.025 +
    Math.min(4, size) * 0.012 +
    (/Feria|San/.test(e.cycle) ? 0.03 : 0);
  const chance =
    left < 10
      ? 1
      : (0.055 + fit + (month >= 9 ? 0.18 : 0)) * (recent ? 0.12 : 1);
  return (
    hash([S.seed || 2027, e.date, e.vid, e.type].join("|")) / 4294967296 <
    chance
  );
}
