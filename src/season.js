function makeEvent(v, date, type, cycle) {
  return {
    id: `${v.id}:${date}`,
    vid: v.id,
    date,
    initialType: type,
    type,
    cycle,
    status: "Pendiente",
  };
}
function fresh(mode, date, venues, cash, seed=2027) {
  let year = Number(date.slice(0, 4));
  S = {
    version: 8,
    engine12:true,rng:seed>>>0,
    promotions: {},
    plans: {},
    journal: [],
    mode,
    year,
    startYear: year,
    date,
    venues,
    cash,
    initial: cash,
    events: [],
    rivals: [],
    mult: {},
    stats: {},
    archive: [],
    retired: [],
    accounts: Object.fromEntries(
      venues.map((id) => [
        id,
        { initial: budget(V[id], cash), cash: budget(V[id], cash) },
      ]),
    ),
  };
  S.cash = S.initial = Object.values(S.accounts).reduce(
    (a, b) => a + b.cash,
    0,
  );
  scope = venues[0];
  cycleFilter = "";
  schedule();
  save();
  tab = "Despacho";
  render();
}
function nextYear(additions = []) {
  if (S.events.some((e) => e.status === "Firmado"))
    return notify("Liquida los contratos pendientes.");
  if (S.mode === "career" && S.year >= S.startYear + 4)
    return notify("Carrera de cinco temporadas completada.");
  if (
    !confirm(
      "Cerrar temporada y archivar festejos; los pendientes no se celebrarán.",
    )
  )
    return;
  advanceCircuit(day(S.year, 12, 31));
  for (const e of S.events)
    if (e.status === "Pendiente") e.status = "No celebrado";
  S.archive.push({
    year: S.year,
    inventory11:!!S.inventory11,
    journal: S.journal || [],
    rivalQueue: S.rivalQueue,
    events: S.events,
    rivals: S.rivals,
    herdStats: S.herdStats,
    stats: S.stats,
    cash: S.cash,
    accounts: JSON.parse(JSON.stringify(S.accounts)),
  });
  S.plans = {};
  S.journal = [];
  boardKey = "";
  cycleFilter = "";
  for (const id of new Set(additions)) {
    if (!Object.hasOwn(V, id) || S.venues.includes(id)) continue;
    const initial = budget(V[id], 10000000);
    S.venues.push(id);
    S.accounts[id] = { initial, cash: initial, joined: S.year + 1 };
    S.initial += initial;
    S.cash += initial;
  }
  S.news = "";
  tab = "Despacho";
  draft = null;
  S.year++;
  S.inventory11=false;
  S.date = day(S.year, 1, 1);
  S.stats = {};
  S.herdStats = {};
  S.seasonMult = { ...S.mult };
  schedule();
  save();
  render();
}
function trophyOdds(p, v, g, form) {
  const fame = 1 - Math.min(1, (p.cat === "Leyenda" ? 10 : p.rank) / 100);
  const level =
    {
      Corrida: 1,
      "Novillada picada": 0.88,
      "Novillada sin picar": 0.76,
      Rejones: 1.08,
    }[p.cat] || 1;
  const madrid = v.name === "Las Ventas";
  const audience = madrid ? 0.36 : v.cat === 1 ? 0.72 : v.cat === 2 ? 0.9 : 1;
  const chance = clamp(
    (0.16 + 0.21 * fame + 0.0005 * (g?.res || 0)) *
      level *
      audience *
      clamp(form ** 0.4, 0.78, 1.22),
    0.02,
    0.58,
  );
  return {
    chance,
    double: chance * (madrid ? 0.045 : v.cat === 1 ? 0.115 : 0.18),
  };
}
function shoulders(v, ears) {
  return (
    ears >= (v.name === "Real Maestranza de Caballería de Sevilla" ? 3 : 2)
  );
}
function scoreEvent(q, v) {
  const lines = q.feeLines.map((l) => ({ id: l.id, ear: 0, tail: 0, per: [] }));
  const animals = q.lots?.flatMap((l) => Array(l.res).fill(l.gid)) || [];
  const sequence =
    q.sequence || q.feeLines.flatMap((l) => Array(l.res).fill(l.id));
  for (const [j, id] of sequence.entries()) {
    const l = lines.find((x) => x.id === id),
      p = professional(id);
    const { chance, double } = trophyOdds(
      p,
      v,
      G[animals[j] ?? q.gid],
      S.mult[id] || 1,
    );
    const x = Math.random(),
      r = x < double ? 2 : x < chance ? 1 : 0;
    const tail = r === 2 && v.cat > 1 && Math.random() < 0.035;
    l.ear += r;
    l.tail += Number(tail);
    const applause = (x - chance) / (1 - chance);
    l.per.push(
      tail
        ? "2 orejas y rabo"
        : r === 2
          ? "2 orejas"
          : r
            ? "Oreja"
            : applause < 0.08
              ? "Vuelta"
              : applause < 0.43
                ? "Ovación"
                : "Silencio",
    );
  }
  for (const { id, ear, tail } of lines) {
    const st = (S.stats[id] ??= { acts: 0, ears: 0, tails: 0, doors: 0 });
    st.acts++;
    if (professional(id).virtual) st.categoryActs = (st.categoryActs || 0) + 1;
    st.byCat ??= [0, 0, 0, 0];
    st.byCat[v.cat - 1] = (st.byCat[v.cat - 1] || 0) + 1;
    st.ears += ear;
    st.tails += tail;
    st.doors += Number(shoulders(v, ear));
    S.mult[id] = clamp(
      (S.mult[id] || 1) * (1 + clamp((ear - 1) * 0.025, -0.025, 0.075)),
      0.65,
      2.2,
    );
  }
  return lines;
}
function settleRivals(date) {
  for (let e of S.rivals) {
    if (e.date > date || e.status === "Celebrado") continue;
    let q = {
      sequence:e.sequence,
      gid: e.gid,
      lots: e.lots,
      feeLines: e.ids.map((id) => ({ id, res: 2 })),
    };
    e.result = { lines: scoreEvent(q, V[e.vid]) };
    recordHerd(q, e.result.lines);
    e.status = "Celebrado";
    confirmMadrid(e, e.ids);
  }
}
