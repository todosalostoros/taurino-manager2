function makeEvent(v, date, type, cycle) {
  return {
    id: `${v.id}:${date}`,
    vid: v.id,
    date,
    type,
    cycle,
    status: "Pendiente",
  };
}
function fresh(mode, date, venues, cash) {
  let year = Number(date.slice(0, 4));
  S = {
    version: 8,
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
function nextYear() {
  if (S.events.some((e) => e.status === "Firmado"))
    return notify("Liquida los contratos pendientes.");
  if (S.mode === "isidro")
    return notify(
      "Escenario de una feria. Consulta el escalafón o inicia otra partida.",
    );
  if (S.mode === "career" && S.year >= S.startYear + 4)
    return notify("Carrera de cinco temporadas completada.");
  if (
    !confirm(
      "Cerrar temporada y archivar festejos; los pendientes no se celebrarán.",
    )
  )
    return;
  advanceCircuit(day(S.year, 12, 31));
  S.archive.push({
    year: S.year,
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
  S.year++;
  S.date = day(S.year, 1, 1);
  S.stats = {};
  S.herdStats = {};
  S.seasonMult = { ...S.mult };
  schedule();
  save();
  render();
}
function scoreEvent(q, v) {
  let lines = [];
  // Mismo orden de reses que recordHerd, también en duelos y concursos.
  const animals = q.lots?.flatMap((l) => Array(l.res).fill(l.gid)) || [];
  let position = 0;
  for (let l of q.feeLines) {
    let p = P[l.id],
      ear = 0,
      tail = 0,
      per = [];
    for (let j = 0; j < l.res; j++) {
      let prob = clamp(
          0.23 +
            (1 - Math.min(1, (p.cat === "Leyenda" ? 10 : p.rank) / 100)) *
              0.22 +
            (G[animals[position++] ?? q.gid]?.res || 0) * 0.0004 -
            (v.cat === 1 ? 0.13 : 0),
          0.08,
          0.72,
        ),
        x = Math.random(),
        r = x < prob * 0.22 ? 2 : x < prob ? 1 : 0;
      ear += r;
      let t = r === 2 && v.cat > 1 && Math.random() < 0.035;
      tail += t ? 1 : 0;
      per.push(
        t
          ? "2 orejas y rabo"
          : r === 2
            ? "2 orejas"
            : r === 1
              ? "Oreja"
              : Math.random() < 0.45
                ? "Ovación"
                : "Silencio",
      );
    }
    let st = S.stats[p.id] || { acts: 0, ears: 0, tails: 0, doors: 0 };
    st.acts++;
    st.byCat ??= [0, 0, 0, 0];
    st.byCat[v.cat - 1] = (st.byCat[v.cat - 1] || 0) + 1;
    st.ears += ear;
    st.tails += tail;
    st.doors += ear >= (v.cat === 1 ? 2 : 3) ? 1 : 0;
    S.stats[p.id] = st;
    S.mult[p.id] = clamp(
      (S.mult[p.id] || 1) * (1 + clamp((ear - 1) * 0.025, -0.025, 0.075)),
      0.65,
      2.2,
    );
    lines.push({ id: p.id, ear, tail, per });
  }
  return lines;
}
function settleRivals(date) {
  for (let e of S.rivals) {
    if (e.date > date || e.status === "Celebrado") continue;
    let q = {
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
