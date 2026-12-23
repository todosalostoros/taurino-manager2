function professional(id, game = S, before = "9999-12-31") {
  const base = P[id];
  if (!base || !game?.promotions?.[id]) return base;
  let p = base;
  for (const step of game.promotions[id]) {
    if (step.date >= before) break;
    p = {
      ...p,
      cat: step.to,
      rank: step.rank,
      acts: 0,
      virtual: true,
      date: step.to === "Corrida" ? step.date : null,
      confirm: step.to === "Corrida" ? V[step.vid].name === "Las Ventas" : null,
    };
  }
  return p;
}
const feeder = {
  Corrida: "Novillada picada",
  "Novillada picada": "Novillada sin picar",
};
function peopleNow() {
  const prior = (DB.legacyProfessionals || []).filter(
    (p) =>
      S?.promotions?.[p.id] ||
      S?.stats?.[p.id] ||
      S?.events?.some(
        (e) =>
          e.contract?.ids.includes(p.id) || S.plans?.[e.id]?.ids.includes(p.id),
      ),
  );
  return DB.p.concat(prior).map((p) => professional(p.id));
}
function promotionName(type) {
  return type === "Corrida" ? "Alternativa" : "Debut con picadores";
}
function pendingPromotion(id, date, except, ownOnly = false) {
  return (
    (!ownOnly &&
      S.rivals.some(
        (e) => e.candidate === id && e.status === "Firmado" && e.date <= date,
      )) ||
    S.events.some(
      (e) =>
        e.id !== except &&
        e.date <= date &&
        e.status === "Firmado" &&
        e.contract?.candidate === id,
    )
  );
}
function promotionConflict(id, e) {
  return [...S.events, ...S.rivals].some(
    (x) =>
      x.id !== e.id &&
      x.date > e.date &&
      x.status === "Firmado" &&
      (x.contract || x).ids.includes(id) &&
      (x.contract || x).type !== "Festival",
  );
}
function allowedInSlot(id, d, e, i) {
  const p = professional(id);
  if (!p || !active(p) || busy(id, e.date, e.id)) return false;
  if (d.type !== "Festival" && pendingPromotion(id, e.date, e.id)) return false;
  if (!d.promotion) return eligible(p, d.type, e.date);
  return (
    d.format === 0 &&
    !!feeder[d.type] &&
    p.cat === (i === 2 ? feeder[d.type] : d.type)
  );
}
function promotionControls(d, e) {
  if (!feeder[d.type] || d.format !== 0) return "";
  return (
    `<label class="bar"><input style="width:auto" type="checkbox" ${d.promotion ? "checked" : ""} onchange="draft.promotion=this.checked;draft.ids=[];proposalResults=[];render()"> ${promotionName(d.type)} · ${esc(V[e.vid].name)} · ${dateLabel(e.date)}</label>` +
    (d.promotion
      ? '<p class="sub">El cambio de categoría solo se hará efectivo al celebrar el festejo. En la alternativa, selecciona al padrino de mayor antigüedad.</p>'
      : "")
  );
}
function billingSequence(ids, d) {
  if (d.promotion && d.type === "Corrida") {
    const [p, t, c] = ids;
    return [c, p, t, p, t, c];
  }
  return allocation(d)
    .flatMap((n, i) => Array.from({ length: n }, (_, j) => [j, i]))
    .sort((a, b) => a[0] - b[0])
    .map(([, i]) => ids[i]);
}
function roleLabel(d, i) {
  if (!d.promotion) return "Espada " + (i + 1);
  return (
    d.type === "Corrida"
      ? ["Padrino", "Testigo", "Novillero candidato"]
      : ["Primer espada", "Segundo espada", "Debutante"]
  )[i];
}
function promotionInfo(q, e) {
  const confirmed = e.result?.confirmations ?? q.confirmations;
  const confirmations = confirmed?.length
    ? `<p>Confirmación en Madrid · ${confirmed.map((id) => esc(P[id].name)).join(" · ")}</p>`
    : "";
  if (!q.candidate) return confirmations;
  const madrid = V[e.vid].name === "Las Ventas" && q.type === "Corrida";
  return (
    confirmations +
    `<p><b>${promotionName(q.type)}${madrid ? " en Madrid · no requiere confirmación" : ""} · ${esc(P[q.candidate].name)}</b><br>Cartel: ${q.ids.map((i) => esc(P[i].name)).join(" · ")}<br>Lidia: ${q.sequence.map((i) => esc(P[i].name)).join(" → ")}</p>`
  );
}
function freezeCategory(p) {
  const st = S.stats[p.id];
  if (!st) return;
  (st.previousCategories ??= {})[p.cat] = {
    acts: st.acts,
    points: st.points,
    weight: st.weight,
    ears: st.ears,
    group: feeGroup(p),
    closeFee: fee(p, { cat: 1 }, 2, p.cat),
  };
}
function promote(e) {
  const q = e.contract;
  if (!q.candidate) return;
  const id = q.candidate,
    p = professional(id);
  const steps = ((S.promotions ??= {})[id] ??= []);
  const entryGroup = entrant(p, q.type).entryGroup;
  freezeCategory(p);
  S.mult[id] = 1;
  (S.development ??= {})[id] = 0;
  const previousCategories = S.stats[id]?.previousCategories;
  S.stats[id] = {
    acts: 0,
    ears: 0,
    tails: 0,
    doors: 0,
    categoryActs: 0,
    previousCategories,
  };
  delete (S.opportunity ??= {})[id];
  steps.push({
    entryGroup,
    event: e.id,
    vid: e.vid,
    date: e.date,
    from: p.cat,
    to: q.type,
    rank: Math.max(1, Math.round((p.rank || 50) * 1.3 + 12)),
  });
}
function professionalCounts(id, e = null) {
  const vid = e?.vid || scope,
    cycle = e?.cycle || cycleFilter;
  const counts = {
    fair: 0,
    venue: 0,
    own: 0,
    rival: 0,
    played: 0,
    drafts: 0,
    signed: 0,
  };
  for (const x of S.events) {
    if (x.status === "Pendiente" && S.plans?.[x.id]?.ids.includes(id))
      counts.drafts++;
    if (!x.contract?.ids.includes(id)) continue;
    counts.own++;
    if (x.vid === vid) {
      counts.venue++;
      if (!cycle || cycle === x.cycle) counts.fair++;
    }
    if (x.status === "Celebrado") counts.played++;
    else counts.signed++;
  }
  for (const x of S.rivals)
    if (x.ids.includes(id)) {
      counts.rival++;
      if (x.status === "Celebrado") counts.played++;
      else counts.signed++;
    }
  return { ...counts, total: counts.own + counts.rival };
}
function countText(id, e) {
  const c = professionalCounts(id, e);
  return `Feria ${c.fair} · Plaza ${c.venue} · Circuito ${c.total} (${c.own} propios, ${c.rival} ajenos) · Firmados pendientes ${c.signed} · Celebrados ${c.played} · Borradores ${c.drafts}`;
}
