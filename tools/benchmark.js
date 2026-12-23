(i) => {
  const start = performance.now();
  if (i) nextYear();
  const monthly = {},
    groups = {},
    fees = {},
    base = {};
  const before = peopleNow().filter(
    (p) => active(p) && !p.fiction && p.cat !== "Leyenda",
  );
  for (const p of before) {
    groups[p.id] = feeGroup(p);
    base[p.id] = fee(p, venue("Las Ventas"), 2, p.cat);
  }
  for (const [index, e] of S.events.entries()) {
    const d = draftFor(e),
      pool = options(d, e).filter((p) => p.cat === d.type),
      g = DB.g
        .filter((g) => herdOK(g, e.type) && stock(g) - used(g.id) >= 6)
        .sort((a, b) => lot(a, V[e.vid], 6) - lot(b, V[e.vid], 6))[0];
    if (!g || pool.length < 3) continue;
    let best = null;
    for (let j = 0; j < 20; j++) {
      const offset = (index * 3 + j * 7) % Math.max(1, pool.length - 2);
      const group = [
        pool[j % Math.min(pool.length, 20)],
        pool[offset + 1],
        pool[offset + 2],
      ];
      const plan = { ...d, ids: group.map((p) => p.id), gid: g.id };
      if (new Set(plan.ids).size < 3) continue;
      plan.price = Math.round(riskForecast(plan, e).reference);
      const q = quote(plan, e);
      if (
        q.cost <= available(e.vid) &&
        (!best || best.profit < q.profit) &&
        !validate(plan, e)
      )
        best = { plan, profit: q.profit };
    }
    if (best) sign(best.plan, true);
  }
  for (let m = 1; m <= 12; m++) {
    const end = add(
      m === 12 ? day(S.year + 1, 1, 1) : day(S.year, m + 1, 1),
      -1,
    );
    for (const e of S.events)
      if (e.status === "Firmado" && e.date <= end) play(e.id);
    advanceCircuit(end);
    S.date = end;
    const usedNow = rivalIndices().gloads;
    monthly[m] = ["toros", "novillos", "rejones"].map((k) =>
      DB.g
        .filter((g) => g.kind === k)
        .reduce((a, g) => a + stock(g) - (usedNow[g.id] || 0), 0),
    );
  }
  auditSave(S);
  const all = [...S.rivals, ...S.events].filter((e) => e.result),
    trophies = {},
    levels = {},
    promotions = [],
    stars = {};
  for (const e of all) {
    const q = e.contract || e,
      t = (trophies[V[e.vid].cat] ??= { acts: 0, ears: 0, doors: 0 });
    if (q.candidate) promotions.push([V[e.vid].name, e.date, e.cycle, e.type]);
    for (const l of e.result.lines) {
      t.acts++;
      t.ears += l.ear;
      t.doors += +shoulders(V[e.vid], l.ear);
    }
  }
  const saved = JSON.stringify(S);
  if (typeof closeMarket === "function") closeMarket();
  const ratios = [];
  let changes = 0;
  for (const p of before) {
    const now = professional(p.id),
      n = S.stats[p.id]?.acts || 0;
    const tier = p.rank <= 10 ? "1-10" : p.rank <= 40 ? "11-40" : "41+";
    (levels[tier] ??= []).push(n);
    const closing = fee(now, venue("Las Ventas"), 2, now.cat);
    if (now.cat === p.cat) {
      ratios.push(closing / base[p.id]);
      changes += +(groups[p.id] !== feeGroup(now));
    }
    if (["Roca Rey", "Diego Ventura", "Cristian Pérez"].includes(p.name))
      stars[p.name] = [n, closing, S.stats[p.id]?.ears || 0];
  }
  const mean = (a) => a.reduce((s, n) => s + n, 0) / a.length;
  for (const key in levels) levels[key] = +mean(levels[key]).toFixed(2);
  S = JSON.parse(saved);
  return {
    year: S.year,
    stars,
    monthly,
    levels,
    trophies,
    promotions,
    changes,
    ratio: mean(ratios),
    legends: all.filter((e) =>
      (e.contract || e).ids.some((id) => P[id].cat === "Leyenda"),
    ).length,
    reasons: S.rivalQueue.filter(e=>e.status==="No celebrado").reduce((r,e)=>{r[e.reason]=(r[e.reason]||0)+1;return r},{}),
    missing: S.rivalQueue.filter((e) => e.status === "No celebrado").length,
    ownMissing: S.events.filter((e) => !e.contract).length,
    venues: v011Report().venues,
    bytes: new Blob([JSON.stringify(S)]).size,
    ms: Math.round(performance.now() - start),
  };
};
