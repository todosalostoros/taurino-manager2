// Los candidatos activos mantienen su ficha y su contratación ordinaria.
function legends() {
  return (
    deskHeader(
      "Leyendas",
      "Festivales y reapariciones puntuales en corridas. La agenda es común a todo el mercado.",
      "CONTRATACIÓN",
    ) +
    `<section><p>Elige una figura al preparar el cartel. Para una reaparición, completa el cartel y negocia la prima antes de firmar. Una oferta superior no garantiza la aceptación.</p>
    <table><tr><th>${DB.legends.length} candidatos</th><th>Mercado</th><th>Referencia 1ª · festival</th></tr>
    ${DB.legends
      .map((id) => P[id])
      .map(
        (p) =>
          `<tr><td>${esc(p.name)}</td><td>${p.cat === "Leyenda" ? "Leyenda" : "Activo · agenda única"}</td><td>${euro(fee(p, { cat: 1 }, 2, "Festival"))}</td></tr>`,
      )
      .join("")}</table></section>`
  );
}
function comeback(d) {
  return d.type === "Corrida" && d.ids.some((id) => P[id]?.cat === "Leyenda");
}
function premium(d) {
  return [10, 15, 20].includes(d.premium) ? d.premium : 10;
}
function terms(d, e, lines) {
  return JSON.stringify([
    e.id,
    d.format,
    premium(d),
    lines.map((l) => [l.id, l.fee]),
    lotsOf(d).map((l) => [l.gid, l.res]),
  ]);
}
// Parámetros del juego. La afinidad con el cartel es estable al repetir la oferta.
function response(d, e) {
  const v = V[e.vid],
    ids = order(d.ids);
  for (const id of ids.filter((i) => P[i].cat === "Leyenda")) {
    const fit =
      hash([id, e.id, ...ids, ...lotsOf(d).map((l) => l.gid)].join("|")) % 100;
    const interest = fit + (v.cat === 1 ? 25 : v.cat === 2 ? 10 : 0);
    if (interest < 30)
      return (
        P[id].name +
        " rechaza este cartel. Prueba otra plaza, compañeros o ganadería."
      );
    if (interest + premium(d) * 2 < 70)
      return P[id].name + " solicita una prima mayor.";
  }
  return "";
}
function agreed(d, e, lines) {
  return d.agreement === terms(d, e, lines) && !response(d, e);
}
function negotiate() {
  const e = S.events.find((x) => x.id === draft.id);
  if (!e || !complete(draft) || !comeback(draft)) return;
  const rejection = response(draft, e);
  draft.agreement = rejection
    ? null
    : terms(draft, e, quote(draft, e).feeLines);
  render();
  if (rejection) notify(rejection);
}
function negotiationPanel(d, e, q) {
  if (!comeback(d)) return "";
  const accepted = complete(d) && agreed(d, e, q.feeLines);
  return `<section><h3>Reaparición puntual</h3><label>Prima sobre el caché de cada leyenda
  <select onchange="draft.premium=Number(this.value);draft.agreement=null;render()">${[10, 15, 20].map((n) => `<option value="${n}" ${premium(d) === n ? "selected" : ""}>${n} %</option>`).join("")}</select></label>
  <p>${q.feeLines
    .filter((l) => P[l.id].cat === "Leyenda")
    .map((l) => esc(P[l.id].name) + " · " + euro(l.fee))
    .join("<br>")}</p>
  ${accepted ? "<strong>Acuerdo aceptado · pendiente de firma</strong>" : `<button onclick="negotiate()" ${complete(d) ? "" : "disabled"}>Negociar reaparición</button>`}</section>`;
}
