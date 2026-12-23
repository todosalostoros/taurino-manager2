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
function fresh(mode, date, venues, cash, seed = 2027) {
  let year = Number(date.slice(0, 4));
  S = {
    version: 8,
    engine12: true,
    seed: seed >>> 0,
    rng: seed >>> 0,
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
function nextYear(additions = [], exits = []) {
  const remain = S.venues.filter((id) => !exits.includes(id));
  const enter = [
    ...new Set(
      additions.filter((id) => Object.hasOwn(V, id) && !S.venues.includes(id)),
    ),
  ];
  if (!remain.length && !enter.length)
    return notify("Selecciona al menos una plaza para continuar.");
  if (S.events.some((e) => e.status === "Firmado"))
    return notify("Liquida los contratos pendientes.");
  if (
    !confirm(
      "Cerrar temporada y archivar festejos; los pendientes no se celebrarán.",
    )
  )
    return;
  advanceCircuit(day(S.year, 12, 31));
  for (const e of S.events)
    if (e.status === "Pendiente") e.status = "No celebrado";
  closeMarket();
  S.archive.push({
    year: S.year,
    inventory11: !!S.inventory11,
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
  const destination = remain[0] || enter[0];
  const old = S.archive.at(-1);
  old.releases = [];
  for (const id of enter) {
    const past = S.archive.find((s) => s.accounts[id])?.accounts[id];
    const initial =
      past?.initial ??
      (S.mode === "career" || exits.length ? 0 : budget(V[id], 10000000));
    const cash = past ? 0 : initial;
    S.accounts[id] = {
      initial,
      cash,
      joined: past ? (past.joined ?? S.startYear) : S.year + 1,
    };
    S.initial += cash;
    S.cash += cash;
  }
  for (const id of S.venues.filter((v) => !remain.includes(v))) {
    old.releases.push({ id, destination });
    S.accounts[destination].cash += S.accounts[id].cash;
    delete S.accounts[id];
  }
  S.venues = remain.concat(enter);
  scope = destination;
  S.news = "";
  tab = "Despacho";
  draft = null;
  S.year++;
  S.inventory11 = false;
  S.date = day(S.year, 1, 1);
  S.stats = {};
  S.herdStats = {};
  S.seasonMult = { ...S.mult };
  schedule();
  save();
  render();
}
function trophyOdds(p, v, g) {
  return outcome(p, v, g);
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
    const x = draw(),
      r = x < double ? 2 : x < chance ? 1 : 0;
    const tail = r === 2 && v.cat > 1 && draw() < 0.035;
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
    st.qualifying ??= st.categoryActs ?? st.acts;
    if (q.type === professional(id).cat) {
      st.qualifying++;
      if (q.type === "Rejones" && q.complete !== false)
        st.completeActs = (st.completeActs ?? st.qualifying - 1) + 1;
    }
    st.acts++;
    if (professional(id).virtual) st.categoryActs = (st.categoryActs || 0) + 1;
    st.byCat ??= [0, 0, 0, 0];
    st.byCat[v.cat - 1] = (st.byCat[v.cat - 1] || 0) + 1;
    st.ears += ear;
    st.tails += tail;
    st.doors += Number(shoulders(v, ear));
    markResult(
      st,
      id,
      v,
      q,
      lines.find((l) => l.id === id),
    );
  }
  return lines;
}
function settleRivals(date) {
  for (let e of S.rivals) {
    if (e.date > date || e.status === "Celebrado") continue;
    if (e.candidate && !e.promotionRecorded) {
      promote({ ...e, contract: e }, true);
      e.promotionRecorded = true;
    }
    let q = {
      type: e.type,
      sequence: e.sequence,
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
