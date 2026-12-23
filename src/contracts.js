function reserved(vid) {
  return S.events
    .filter((e) => e.status === "Firmado" && (!vid || e.vid === vid))
    .reduce((a, e) => a + e.contract.cost, 0);
}
function available(vid) {
  return (vid ? S.accounts[vid].cash : S.cash) - reserved(vid);
}
function active(p) {
  return (
    !S.retired.includes(p.id) &&
    !(
      p.cat === "Novillada picada" &&
      DB.p.some((q) => q.cat === "Corrida" && q.name === p.name)
    )
  );
}
function eligible(p, t, date) {
  if (!active(p)) return false;
  if (p.cat === "Leyenda")
    return DB.legends.includes(p.id) && (t === "Festival" || t === "Corrida");
  return t === "Festival"
    ? [
        "Corrida",
        "Novillada picada",
        "Novillada sin picar",
        "Rejones",
      ].includes(p.cat)
    : p.cat === t;
}
function busy(pid, date, except) {
  return (
    S.events.some(
      (e) =>
        e.id !== except && e.date === date && e.contract?.ids.includes(pid),
    ) || S.rivals.some((e) => e.date === date && e.ids.includes(pid))
  );
}
function options(d, e) {
  return peopleNow().filter(
    (p) => eligible(p, d.type, e.date) && !busy(p.id, e.date, e.id),
  );
}
function resCount(d) {
  return d.format === 3 ? 8 : 6;
}
function allocation(d) {
  return d.format === 0
    ? [2, 2, 2]
    : d.format === 1
      ? [3, 3]
      : d.format === 2
        ? [6]
        : [2, 2, 2, 2];
}
function validate(d, e) {
  if (!e || e.status !== "Pendiente" || e.date < S.date)
    return "Festejo no disponible";
  if (
    !types.includes(d.type) ||
    !Number.isInteger(d.format) ||
    !fmt[d.format] ||
    !Number.isFinite(d.price) ||
    d.price < 1 ||
    d.price > 300
  )
    return "Formato o precio inválido";
  if (
    d.ids.length !== allocation(d).length ||
    Array.from(d.ids).some((i) => !i || !P[i]) ||
    new Set(d.ids).size !== d.ids.length ||
    d.ids.filter(Boolean).length !== allocation(d).length
  )
    return "Completa todos los espadas sin repetir";
  if (d.ids.some((i) => !allowedInSlot(i, d, e, d.ids.indexOf(i))))
    return "Profesional no elegible o contratado ese día";
  if (d.promotion) {
    if (promotionConflict(d.ids[2], e))
      return "Hay un contrato posterior incompatible con el cambio de categoría";
    if (d.type === "Corrida" && order(d.ids)[0] !== d.ids[0])
      return "El padrino debe tener mayor antigüedad que el testigo";
  }
  let ls = lotsOf(d);
  if (
    !ls.length ||
    ls.reduce((a, l) => a + l.res, 0) !== resCount(d) ||
    new Set(ls.map((l) => l.gid)).size !== ls.length ||
    ls.some(
      (l) =>
        !G[l.gid] ||
        !herdOK(G[l.gid], d.type) ||
        !Number.isInteger(l.res) ||
        l.res < 1 ||
        stock(G[l.gid]) - used(l.gid) < l.res ||
        (G[l.gid].kind === "toros" && herdEvents(l.gid) >= herdLimit(G[l.gid])),
    )
  )
    return "Lotes insuficientes o incompatibles";
  let q = quote(d, e);
  if (comeback(d) && !agreed(d, e, q.feeLines))
    return "Negocia la reaparición antes de firmar";
  if (q.cost > available(e.vid)) return "Capital disponible insuficiente";
  return "";
}
function sign(d, silent = false) {
  let e = S.events.find((e) => e.id === d.id),
    err = validate(d, e);
  if (err) {
    if (!silent) notify(err);
    return false;
  }
  let q = quote(d, e);
  e.initialType ??= e.type;
  e.contract = q;
  e.type = d.type;
  e.status = "Firmado";
  save();
  if (!silent) {
    tab = "Calendario";
    draft = null;
    render();
  }
  return true;
}
// En partidas anteriores estas alternativas eran desconocidas al firmar.
const formerlyUndated = new Set(
  [
    144, 145, 146, 147, 152, 153, 154, 155, 156, 157, 159, 161, 163, 165, 166,
    167, 170, 171,
  ].map((n) => "p0-" + n),
);
function order(ids, legacy = false, game = S, before = "9999-12-31") {
  const person = (id) => professional(id, game, before);
  const alternative = (id) =>
    legacy && formerlyUndated.has(id) ? null : person(id).date;
  let out = [...ids],
    m = out
      .filter((id) => person(id).cat === "Corrida")
      .sort((a, b) => {
        let x = alternative(a),
          y = alternative(b);
        return x && y ? x.localeCompare(y) : x ? -1 : y ? 1 : 0;
      });
  return out.map((id) => (person(id).cat === "Corrida" ? m.shift() : id));
}
function stock(g, game=S) {
  if(game?.inventory11 && g.stock11!=null)return g.stock11;
  const count = g?.availability2027 ?? g?.res;
  return Number.isSafeInteger(count) && count >= 0 ? count : 0;
}
// El límite es el stock de reses. Los lotes parciales no agotan fechas.
function herdLimit() {
  return Infinity;
}
function herdOK(g, t) {
  return (
    g.kind === (t.startsWith("Novillada") ? "novillos" : t === "Rejones" ? "rejones" : "toros") ||
    (t === "Festival" && g.kind !== "rejones")
  );
}
function lotsOf(d) {
  return d.lots?.length
    ? d.lots
    : d.gid
      ? [{ gid: d.gid, res: resCount(d) }]
      : [];
}
function eventLots(e) {
  return e.contract
    ? e.contract.lots || [{ gid: e.contract.gid, res: e.contract.res }]
    : e.lots || [{ gid: e.gid, res: 6 }];
}
function herdEvents(id) {
  return [...S.events.filter((e) => e.contract), ...S.rivals].filter((e) =>
    eventLots(e).some((l) => l.gid === id),
  ).length;
}
function used(id) {
  return [...S.events.filter((e) => e.contract), ...S.rivals].reduce(
    (a, e) =>
      a +
      eventLots(e)
        .filter((l) => l.gid === id)
        .reduce((b, l) => b + l.res, 0),
    0,
  );
}
function lot(g, v, r, type) {
  if (!g) return 0;
  return Math.round(
    (1800 + Math.min(9000, (g.res || 0) * 65)) *
      r *
      (type === "Festival" ? 0.63 : type && v.cat > 1 ? 0.88 : 1) *
      ({ 1: 1, 2: 0.8, 3: 0.65 }[v.cat] || 1),
  );
}
function recordHerd(q, lines) {
  S.herdStats ??= {};
  let ls = q.lots || [
    { gid: q.gid, res: q.feeLines.reduce((a, l) => a + l.res, 0) },
  ];
  let outcomes = lines.flatMap((l) => l.per);
  if (q.sequence) {
    const left = new Map(lines.map((l) => [l.id, [...l.per]]));
    outcomes = q.sequence.map((id) => left.get(id).shift());
  }
  let offset = 0;
  for (let l of ls) {
    let st = (S.herdStats[l.gid] ??= { acts: 0, res: 0, ears: 0, tails: 0 });
    st.acts++;
    st.res += l.res;
    for (let r of outcomes.slice(offset, offset + l.res)) {
      st.ears += r.startsWith("2 orejas") ? 2 : r === "Oreja" ? 1 : 0;
      st.tails += r.includes("rabo") ? 1 : 0;
    }
    offset += l.res;
  }
}
function confirmMadrid(e, ids) {
  if (V[e.vid].name !== "Las Ventas" || e.type !== "Corrida") return;
  S.confirmed ??= {};
  for (let id of ids)
    if (professional(id).confirm === false) S.confirmed[id] = true;
}
