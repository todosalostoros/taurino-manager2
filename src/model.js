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
            ? 0.9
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
    (0.045 + 0.006 * value) *
      strict *
      ({ "Novillada picada": 0.88, "Novillada sin picar": 0.76, Rejones: 1.08 }[
        p.cat
      ] || 1),
    0.02,
    0.58,
  );
  return {
    chance,
    double: chance * (strict < 0.5 ? 0.045 : v.cat === 1 ? 0.115 : 0.18),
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
  const target =
    (0.18 + 0.003 * r.ability) *
    (v.cat === 1 ? 0.68 : v.cat === 2 ? 0.85 : 1) *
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
function closeMarket() {
  const development = (S.development ??= {});
  for (const [id, st] of Object.entries(S.stats)) {
    const p = professional(id),
      r = ratings(p),
      step = S.promotions?.[id]?.at(-1);
    const start = S.mult[id] || 1;
    const { delta, rate } = adjustment(st, p.acts || 6);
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
      const cost = fee(p, v, 2, e.type);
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
  const cycle = /San|Feria|Abril/.test(e.cycle) ? 1.05 : 1;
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
        const revenue =
          v.cap *
          cycle *
          (0.55 + pull * 0.004) *
          (22 + star * 0.65 + pull * 0.33) *
          (e.type.startsWith("Novillada") ? 0.7 : 1);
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
