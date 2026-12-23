function legendIds(d) {
  return d.ids.filter((id) => P[id]?.cat === "Leyenda");
}
function signature(d, e) {
  return JSON.stringify([
    e.id,
    e.vid,
    e.date,
    d.type,
    d.format,
    order(d.ids.filter((id) => P[id]), false, S, e.date),
    lotsOf(d).map((l) => [l.gid, l.res]),
  ]);
}
function conditions(id, d, e) {
  const p = P[id],
    v = V[e.vid],
    r = allocation(d)[d.ids.indexOf(id)] || 1;
  const base = fee(p, v, r, d.type);
  const companions = d.ids
    .filter((i) => i !== id && P[i])
    .map((i) => ratings(professional(i)).prestige);
  const prestige =
    companions.reduce((a, x) => a + x, 0) / Math.max(1, companions.length);
  const exposure = S.events.filter((x) => x.contract?.ids.includes(id)).length;
  const pull = V011_LEGEND_FEES[p.name] || 90000;
  const exceptional = /San Isidro|Abril|Extraordinari|Beneficencia/i.test(
    e.cycle,
  );
  const interest =
    (4 - v.cat) * 12 +
    prestige * 0.22 +
    (exceptional ? 10 : 0) +
    (d.type === "Festival" ? 12 : 0) -
    exposure * 7 -
    (d.format === 2 ? 9 : 0);
  const surcharge = lotsOf(d).some(
    (l) => G[l.gid] && cattleRating(G[l.gid], p).adaptation < 55,
  )
    ? Math.round(base * 0.1)
    : 0;
  const refuses = interest < 10 + pull / 30000;
  const ask = Math.round(
    base * (1 + clamp(0.42 + pull / 2000000 - interest / 120, 0.05, 0.8)),
  );
  return { base, ask, surcharge, refuses, key: signature(d, e) };
}
function offerFor(d, e, id) {
  const offer = d.offers?.[id];
  return offer?.key === signature(d, e) ? offer : null;
}
function legendCost(id, d, e) {
  const c = conditions(id, d, e),
    o = offerFor(d, e, id);
  return (o?.state === "Aceptada" ? o.amount : c.ask) + c.surcharge;
}
function offersReady(d, e) {
  return legendIds(d).every((id) => {
    const c = conditions(id, d, e),
      o = offerFor(d, e, id);
    return (
      !c.refuses &&
      o?.state === "Aceptada" &&
      Number.isSafeInteger(o.amount) &&
      o.amount >= c.ask &&
      c.surcharge === o.surcharge
    );
  });
}
function deal(id, action, amount) {
  const e = S.events.find((x) => x.id === draft?.id);
  if (!e || !legendIds(draft).includes(id) || !complete(draft)) return;
  const c = conditions(id, draft, e),
    old = offerFor(draft, e, id);
  if (action === "bid" && old?.state === "Contraoferta" && amount < c.ask)
    return notify("La contraoferta es firme. Iguala el importe, rechaza o cambia el cartel.");
  if (!action || action === "abandon") {
    delete (draft.offers ??= {})[id];
    render();
    return;
  }
  if (action === "accept") amount = c.ask;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return notify("Introduce euros enteros positivos.");
  const state =
    action === "reject"
      ? "Retirada"
      : c.refuses
        ? "Rechazo definitivo"
        : amount >= c.ask
          ? "Aceptada"
          : "Contraoferta";
  (draft.offers ??= {})[id] = {
    key: c.key,
    amount,
    state,
    surcharge: c.surcharge,
  };
  render();
}
negotiationPanel = function (d, e) {
  if (!legendIds(d).length) return "";
  if (!complete(d))
    return "<p>Completa el cartel para negociar con cada leyenda.</p>";
  return legendIds(d)
    .map((id) => {
      const c = conditions(id, d, e),
        o = offerFor(d, e, id);
      return `<section class="compact"><h3>${esc(P[id].name)} · ${o?.state || "Sin oferta"}</h3>
 <p>Referencia ${euro(c.base)} · Solicita ${euro(c.ask)} · Prima ganadera ${euro(c.surcharge)}</p>
 <small>${esc(V[e.vid].name)} · ${dateLabel(e.date)} · ${esc(d.type)} · ${esc(herdNames({ lots: lotsOf(d) }))}</small>
 <div class="bar"><input id="bid-${id}" aria-label="Oferta para ${esc(P[id].name)}" type="number" min="1" value="${o?.amount || c.base}">
 ${
   o?.state === "Rechazo definitivo"
     ? "Cambia las condiciones del cartel."
     : `<button onclick="deal('${id}','bid',+$('bid-${id}').value)">Ofrecer</button>
 <button onclick="deal('${id}','accept')">Aceptar ${euro(c.ask)}</button>
 <button class="alt" onclick="deal('${id}','reject',${c.base})">Rechazar</button>`
 }
 <button class="alt" onclick="deal('${id}','abandon')">Abandonar</button></div></section>`;
    })
    .join("");
};
