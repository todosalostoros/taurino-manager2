/* v0.9: product layer; historical DB preserved from v0.8. */
const legacyEditor = editor,
  legacySign = sign,
  legacySettings = settings,
  legacyRemove = removeEvent,
  legacyChange = change;
let weekAnchor = "",
  boardKey = "",
  proposalMode = "equilibrado",
  proposalResults = [],
  deskNotice = "",
  marketWatch = "";
function pct(n) {
  return Number.isFinite(n) ? Math.round(n * 100) + "%" : "—";
}
function dateLabel(d) {
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
function ensurePlan() {
  S.plans ??= {};
  S.journal ??= [];
  return S.plans;
}
function complete(d) {
  return (
    d.ids.length === allocation(d).length &&
    Array.from(d.ids).every((id) => P[id]) &&
    lotsOf(d).length > 0 &&
    lotsOf(d).every((l) => G[l.gid] && Number.isInteger(l.res) && l.res > 0) &&
    lotsOf(d).reduce((a, l) => a + l.res, 0) === resCount(d)
  );
}
function localEvents() {
  return S.events.filter(
    (e) => e.vid === scope && (!cycleFilter || e.cycle === cycleFilter),
  );
}
function draftFor(e) {
  return {
    id: e.id,
    type: e.initialType || e.type,
    format: 0,
    ids: [],
    gid: "",
    lots: [],
    price: V[e.vid].cat === 1 ? 52 : V[e.vid].cat === 2 ? 35 : 25,
  };
}
function setPlan() {
  if (!draft || !S) return;
  let e = S.events.find((x) => x.id === draft.id);
  if (e?.status === "Pendiente") {
    ensurePlan()[e.id] = JSON.parse(JSON.stringify(draft));
    save();
  }
}
function draftOf(e) {
  return ensurePlan()[e.id] || draftFor(e);
}
function tone(n) {
  return n >= 0 ? "positive" : "negative";
}
function gain(n) {
  return `<span class="${tone(n)}">${n > 0 ? "+" : ""}${euro(n)}</span>`;
}
function riskTag(q) {
  if (q.breakEven > 1)
    return '<span class="pill danger">Pérdida inevitable</span>';
  if (q.lowProfit >= 0)
    return '<span class="pill good">Resiste escenario bajo</span>';
  if (q.profit >= 0) return '<span class="pill caution">Margen sensible</span>';
  return '<span class="pill danger">Déficit previsto</span>';
}
function summarize(es) {
  let signed = es.filter((e) => e.status === "Firmado"),
    done = es.filter((e) => e.status === "Celebrado"),
    pending = es.filter((e) => e.status === "Pendiente"),
    plans = pending.filter((e) => ensurePlan()[e.id] && complete(draftOf(e)));
  let committed = signed.reduce((a, e) => a + e.contract.cost, 0),
    income = signed.reduce((a, e) => a + e.contract.income, 0),
    real = done.reduce((a, e) => a + (e.result?.profit || 0), 0),
    expected = signed.reduce((a, e) => a + eventForecast(e).profit, 0),
    low = signed.reduce((a, e) => a + eventForecast(e).lowProfit, 0),
    planCost = plans.reduce((a, e) => a + quote(draftOf(e), e).cost, 0);
  return {
    signed,
    done,
    pending,
    plans,
    committed,
    income,
    real,
    expected,
    low,
    planCost,
  };
}
function kpi(label, value, detail = "", cls = "") {
  return `<div class="kpi ${cls}"><div class="eyebrow">${label}</div><div class="big">${value}</div><div class="sub">${detail}</div></div>`;
}
function progress(done, total) {
  return `<div class="progress"><i style="width:${total ? clamp((done / total) * 100, 0, 100) : 0}%"></i></div>`;
}
function deskHeader(title, desc, eyebrow = "DIRECCIÓN EMPRESARIAL") {
  return `<div class="pagehead"><div><div class="eyebrow">${eyebrow}</div><h2>${title}</h2><p>${desc}</p></div><div class="datebadge">${S.year}<strong>${dateLabel(S.date)}</strong></div></div>`;
}
function eventLink(e) {
  return `<button class="textbtn" onclick="scope='${e.vid}';cycleFilter='';${e.status === "Pendiente" ? `edit('${e.id}')` : `tab='Calendario';calView='Feria';boardKey='';render()`}">${e.status === "Pendiente" ? "Planificar →" : "Ver calendario →"}</button>`;
}
function portfolio() {
  return `<div class="portfolio">${S.venues
    .map((id) => {
      let v = V[id],
        a = S.accounts[id],
        es = S.events.filter((e) => e.vid === id),
        s = summarize(es);
      return `<button class="venuecard ${id === scope ? "chosen" : ""}" onclick="scope='${id}';cycleFilter='';render()"><span class="eyebrow">${v.cat}ª · ${esc(v.country)}</span><strong>${esc(v.name)}</strong><span class="venuecash">${euro(available(id))}</span><small>Disponible · ${s.signed.length} firmados · ${s.pending.length} pendientes</small>${progress(s.signed.length + s.done.length, es.length)}</button>`;
    })
    .join("")}</div>`;
}
function home() {
  if (!S.venues.includes(scope)) scope = S.venues[0];
  let v = V[scope],
    a = S.accounts[scope],
    es = S.events.filter((e) => e.vid === scope),
    s = summarize(es),
    today = S.date,
    first = s.pending
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0],
    next = S.events
      .filter((e) => e.status === "Firmado")
      .sort((a, b) => a.date.localeCompare(b.date))[0],
    urgent = s.pending.filter(
      (e) =>
        e.date >= today &&
        Date.parse(e.date) - Date.parse(today) <= 21 * 86400000,
    ),
    latest = [...S.events, ...S.rivals]
      .filter((e) => e.status === "Celebrado")
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5),
    risky = s.signed.filter((e) => eventForecast(e).lowProfit < 0),
    rivals = S.rivals
      .filter((e) => e.date >= today && e.status !== "Celebrado")
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  let total = s.pending.length + s.signed.length + s.done.length;
  return (
    deskHeader(
      "Tu despacho",
      `Toma el pulso a la temporada. ${esc(v.name)} es tu plaza activa.`,
    ) +
    portfolio() + trackRecord(scope) +
    `<div class="kpis">${kpi("Tesorería", euro(a.cash), "Capital de la plaza")}${kpi("Disponible", euro(available(scope)), `${euro(reserved(scope))} comprometidos`, "accent")}${kpi("Resultado realizado", gain(s.real), `${s.done.length} festejos celebrados`)}${kpi("Previsión vigente", gain(s.expected), `Escenario bajo: ${euro(s.low)}`)}</div><div class="deskcols"><section><div class="eyebrow">AGENDA DE DECISIONES</div><h3>Tu próxima jugada</h3>${first ? `<div class="decision"><div><span class="pill caution">Sin contratar</span><h3>${dateLabel(first.date)} · ${esc(effectiveType(first))}</h3><p>${esc(first.cycle)} · ${ensurePlan()[first.id] ? "Borrador guardado" : "Cartel por diseñar"}</p></div>${eventLink(first)}</div>` : "<p>No tienes festejos pendientes en esta plaza.</p>"}${urgent.length ? `<div class="insight danger">${urgent.length} fechas sin contratar en los próximos 21 días.</div>` : ""}${risky.length ? `<div class="insight caution">${risky.length} contratos podrían entrar en pérdidas si baja la asistencia.</div>` : ""}${s.planCost > available(scope) ? '<div class="insight danger">El coste conjunto de los borradores supera el disponible.</div>' : ""}<div class="bar"><button onclick="change('Calendario')">Abrir planificador</button><button class="alt" onclick="nextEvent()" ${next ? "" : "disabled"}>Celebrar siguiente firmado</button></div><div class="sub">${next ? `Siguiente contrato de la empresa: ${dateLabel(next.date)} · ${esc(V[next.vid].name)}` : "Sin contratos por celebrar"}</div></section><section><div class="eyebrow">CONTROL DE TEMPORADA</div><h3>${esc(v.name)}</h3><div class="big">${s.signed.length + s.done.length} <span class="sub">/ ${total} fechas cubiertas</span></div>${progress(s.signed.length + s.done.length, total)}<div class="split"><span>Por contratar</span><b>${s.pending.length}</b></div><div class="split"><span>Borradores completos</span><b>${s.plans.length}</b></div><div class="split"><span>Firmados</span><b>${s.signed.length}</b></div><div class="split"><span>Celebrados</span><b>${s.done.length}</b></div><div class="split"><span>Coste de borradores</span><b>${euro(s.planCost)}</b></div><button class="alt" onclick="change('Calendario')">Ver todos los ciclos</button></section></div><div class="deskcols"><section><div class="eyebrow">CIRCUITO EN DIRECTO</div><h3>Lo que viene</h3>${rivals.map((e) => `<div class="feedline"><span class="datechip">${dateLabel(e.date)}</span><div><b>${esc(V[e.vid].name)}</b><small>${e.ids.map((i) => esc(P[i].name)).join(" · ")}</small><small>${esc(herdNames(e))}</small></div></div>`).join("") || "<p>Sin próximos festejos.</p>"}<button class="alt" onclick="change('Próximos festejos')">Agenda general →</button></section><section><div class="eyebrow">ÚLTIMOS RESULTADOS</div><h3>El pulso del mercado</h3>${latest.map((e) => `<div class="feedline"><span class="datechip">${dateLabel(e.date)}</span><div><b>${esc(V[e.vid].name)}</b><small>${(e.result?.lines || []).map((l) => esc(P[l.id].name) + " · " + l.ear + " orejas").join(" / ")}</small>${S.venues.includes(e.vid) ? `<small>Resultado: ${gain(e.result?.profit || 0)}</small>` : ""}</div></div>`).join("") || '<p class="muted">Aún no se han celebrado festejos. Avanza la fecha desde la agenda general.</p>'}<button class="alt" onclick="change('Escalafón')">Ver escalafones →</button></section></div><div class="bar"><button class="alt" onclick="closingReport()">Finalizar temporada</button><span class="sub">Capital consolidado informativo: ${euro(S.cash)}. No es un fondo compartido.</span></div>`
  );
}
function focusDate(d) {
  weekAnchor = d;
  calMonth = d.slice(0, 7);
  render();
}
function switchView(v) {
  calView = v;
  render();
}
function shiftWeek(n) {
  weekAnchor = add(weekAnchor, n * 7);
  calMonth = weekAnchor.slice(0, 7);
  render();
}
function dayCell(d, events) {
  let e = events.find((x) => x.date === d),
    q = e?.contract,
    pl = e && ensurePlan()[e.id],
    status = e?.status,
    hasDraft = !!pl && status === "Pendiente",
    dd = new Date(d + "T12:00:00Z"),
    we = [0, 6].includes(dd.getUTCDay());
  return `<div class="datecell ${we ? "weekend" : ""} ${!e ? "empty" : status === "Pendiente" ? (hasDraft ? "planned" : "pending") : status === "Celebrado" ? "finished" : status === "Firmado" ? "signed" : "empty"}"><div class="celltop"><b>${dd.getUTCDate()}</b><small>${d.slice(5, 7)}/${d.slice(0, 4)}</small></div>${
    e
      ? `<strong>${esc(effectiveType(e))}${q?.candidate || pl?.promotion ? " · " + promotionName(effectiveType(e)) : ""}</strong><span class="pill ${status === "Firmado" ? "good" : status === "Celebrado" ? "neutral" : hasDraft ? "caution" : ""}">${hasDraft && status === "Pendiente" ? "Borrador" : status}</span>${
          q || hasDraft
            ? `<div class="cellherd">${esc(
                q
                  ? herdNames(q)
                  : lotsOf(pl)
                      .filter((l) => G[l.gid])
                      .map((l) => G[l.gid].name)
                      .join(" + ") || "Sin ganadería",
              )}</div><div class="cellnames">${(q ? q.ids : pl.ids)
                .filter((id) => P[id])
                .map((id) => `<div>${esc(P[id].name)}</div>`)
                .join(
                  "",
                )}</div><div class="cellmoney">${q ? euro(q.cost) : complete(pl) ? euro(quote(pl, e).cost) : "Incompleto"}${e.result ? ` · ${gain(e.result.profit)}` : ""}</div>`
            : '<p class="muted">Sin cartel</p>'
        }<div class="cellactions">${status === "Pendiente" ? `${planActions(e)}<button class="alt" title="Eliminar fecha" onclick="removeEvent('${e.id}')">×</button>` : status === "Firmado" ? `<button onclick="play('${e.id}')">Celebrar</button><button class="alt" onclick="cancel('${e.id}')">Rescindir</button>` : status === "Celebrado" ? `<button class="alt" onclick="showResult('${e.id}')">Resultado</button>` : ""}</div>`
      : d >= S.date &&
          d.startsWith(S.year + "-") &&
          !S.events.some((x) => x.vid === scope && x.date === d)
        ? `<button class="ghost" onclick="addOn('${d}')">+ Festejo</button>`
        : ""
  }</div>`;
}
function weekStart(d) {
  return add(d, -((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7));
}
function calendar() {
  let events = localEvents(),
    k = scope + "|" + cycleFilter;
  if (boardKey !== k) {
    boardKey = k;
    weekAnchor =
      events.find((e) => e.date >= S.date)?.date || events[0]?.date || S.date;
    calMonth = weekAnchor.slice(0, 7);
  }
  if (!weekAnchor) weekAnchor = S.date;
  let s = summarize(events),
    fairTotal = s.signed.length + s.pending.length + s.done.length,
    he = events
      .filter((e) => e.contract || ensurePlan()[e.id])
      .flatMap((e) => (e.contract ? eventLots(e) : lotsOf(ensurePlan()[e.id])))
      .filter((l) => G[l.gid]);
  let herdCount = {};
  for (let l of he) herdCount[l.gid] = (herdCount[l.gid] || 0) + l.res;
  let herdList = Object.entries(herdCount).sort((a, b) => b[1] - a[1]);
  let body = "";
  if (calView === "Lista") {
    body = `<div class="scroll"><table><tr><th>Fecha</th><th>Tipo / ciclo</th><th>Cartel / ganadería</th><th>Estado</th><th>Coste</th><th></th></tr>${events
      .map((e) => {
        let p = ensurePlan()[e.id],
          q = e.contract || (p && complete(p) ? quote(p, e) : null);
        return `<tr><td>${dateLabel(e.date)}</td><td>${esc(effectiveType(e))}${q?.candidate || p?.promotion ? " · " + promotionName(effectiveType(e)) : ""}<br><small>${esc(e.cycle)}</small></td><td>${q ? q.ids.map((id) => esc(P[id].name)).join(" · ") + "<br>" + esc(herdNames(q)) : "—"}</td><td>${esc(e.status)}${p && e.status === "Pendiente" ? " / Borrador" : ""}</td><td>${q ? euro(q.cost) : "—"}</td><td>${e.status === "Pendiente" ? planActions(e) : e.status === "Firmado" ? `<button onclick="play('${e.id}')">Celebrar</button>` : e.status === "Celebrado" ? `<button class="alt" onclick="showResult('${e.id}')">Resultado</button>` : ""}</td></tr>`;
      })
      .join("")}</table></div>`;
  } else {
    let first, last;
    if (calView === "Semana") {
      first = weekStart(weekAnchor);
      last = add(first, 6);
    } else if (calView === "Feria") {
      first = weekStart(events[0]?.date || S.date);
      last = add(weekStart(events.at(-1)?.date || S.date), 6);
      if (Date.parse(last) - Date.parse(first) > 55 * 86400000) {
        first = weekStart(weekAnchor);
        last = add(first, 27);
        body =
          '<div class="insight">Selecciona una feria concreta para verla completa. Se muestran cuatro semanas de la temporada.</div>';
      }
    } else {
      let month = calMonth + "-01",
        n = new Date(month + "T12:00:00Z");
      n.setUTCMonth(n.getUTCMonth() + 1);
      first = weekStart(month);
      last = add(weekStart(add(n.toISOString().slice(0, 10), -1)), 6);
    }
    let cells = [];
    for (let d = first; d <= last; d = add(d, 1))
      cells.push(dayCell(d, events));
    body += `<div class="calendarwrap"><div class="monthgrid">${["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"].map((x) => `<div class="dayhead">${x}</div>`).join("")}${cells.join("")}</div></div>`;
  }
  return (
    deskHeader(
      "Planificador de ferias",
      "Diseña la combinación de fechas, carteles y ganaderías antes de comprometer capital.",
      "PLANIFICACIÓN",
    ) +
    `<section class="compact">${selector()}<div class="kpis">${kpi("Disponible plaza", euro(available(scope)), "Solo tesorería local")}${kpi("Cobertura", `${s.signed.length + s.done.length} / ${fairTotal}`, `${s.plans.length} borradores completos`)}${kpi("Coste comprometido", euro(s.committed), `Borradores: ${euro(s.planCost)}`)}${kpi("Previsión vigente", gain(s.expected), `Escenario bajo: ${euro(s.low)}`)}</div><div class="bar boardtools"><div class="seg">${["Mes", "Semana", "Feria", "Lista"].map((v) => `<button class="${calView === v ? "selected" : "alt"}" onclick="switchView('${v}')">${v}</button>`).join("")}</div><button class="alt" onclick="${calView === "Semana" || calView === "Feria" ? "shiftWeek(-1)" : "moveMonth(-1)"}">‹</button><input type="${calView === "Mes" ? "month" : "date"}" value="${calView === "Mes" ? calMonth : weekAnchor}" onchange="${calView === "Mes" ? "calMonth=this.value;weekAnchor=this.value+'-01';render()" : "focusDate(this.value)"}"><button class="alt" onclick="${calView === "Semana" || calView === "Feria" ? "shiftWeek(1)" : "moveMonth(1)"}">›</button><button onclick="extra()">+ Festejo</button><button class="alt" onclick="prepareFair()">Preparar borradores</button><button class="alt" onclick="commitFair()">Firmar borradores</button></div>${s.planCost > available(scope) ? '<div class="insight danger">Atención: el total de borradores excede el presupuesto disponible.</div>' : ""}${body}<div class="legendrow"><span>▧ Pendiente</span><span class="caution">■ Borrador</span><span class="positive">■ Firmado</span><span>■ Celebrado</span><span>Fines de semana destacados</span></div></section><section><h3>Distribución ganadera de la selección</h3><p class="sub">Incluye contratos y borradores; los borradores no reservan animales. Un mismo hierro puede tener ambos mercados separados.</p><div class="herdstrip">${herdList.map(([id, n]) => `<div><b>${esc(G[id].name)}</b><small>${n} reses previstas · ${Math.max(0, stock(G[id]) - used(id))} libres en circuito</small></div>`).join("") || "<p>Todavía no has seleccionado ganaderías.</p>"}</div></section>`
  );
}
function edit(id) {
  let e = S.events.find((x) => x.id === id);
  if (!e || e.status !== "Pendiente") return;
  draft = JSON.parse(JSON.stringify(draftOf(e)));
  proposalResults = [];
  deskNotice = "";
  tab = "Cartel";
  render();
}
change = function (t) {
  if (tab === "Cartel") setPlan();
  legacyChange(t);
};
function planAlert(d, e) {
  let others = S.events.filter(
    (x) => x.id !== e.id && x.status === "Pendiente" && ensurePlan()[x.id],
  );
  let clash = others.filter(
    (x) =>
      x.date === e.date &&
      ensurePlan()[x.id].ids.some((id) => id && d.ids.includes(id)),
  );
  let lots = lotsOf(d).filter((l) => G[l.gid]),
    short = lots.filter(
      (l) =>
        others.reduce(
          (a, x) =>
            a +
            lotsOf(ensurePlan()[x.id])
              .filter((k) => k.gid === l.gid)
              .reduce((b, k) => b + k.res, 0),
          0,
        ) +
          l.res >
        stock(G[l.gid]) - used(l.gid),
    );
  return `${clash.length ? '<div class="insight danger">Hay otro borrador con el mismo profesional ese día.</div>' : ""}${short.length ? '<div class="insight caution">Los borradores conjuntos superan las reses libres de algún hierro.</div>' : ""}`;
}
function setPrice(n) {
  draft.price = n;
  proposalResults = [];
  render();
}
function pricingTable(d, e) {
  if (!complete(d))
    return '<p class="sub">Completa el cartel para comparar precios y riesgo.</p>';
  const q = quote(d, e),
    v = V[e.vid],
    f = q.forecast;
  function row(name, n, price, button = false) {
    return `<tr><td>${name}</td><td>${euro(price)}</td><td>${n.toLocaleString("es-ES")} · ${pct(n / v.cap)}</td><td>${euro(n * price)}</td><td>${gain(n * price - q.cost)}</td><td>${pct(q.cost / (v.cap * price))}</td><td>${button ? `<button class="alt" onclick="setPrice(${price})">Usar</button>` : ""}</td></tr>`;
  }
  return `<div class="scroll"><table class="compacttable"><tr><th>Escenario</th><th>Precio medio</th><th>Asistencia · ocupación</th><th>Taquilla</th><th>Beneficio</th><th>Ocupación de equilibrio</th><th></th></tr>
  ${row("Pesimista", f.low, f.price)}${row("Central", f.attendance, f.price)}${row("Optimista", f.high, f.price)}
  <tr><th colspan="7">Estrategias · previsión central</th></tr>
  ${priceStrategies(q, v.cap)
    .map(([label, p]) =>
      row(label, Math.floor(v.cap * priceDemand(f, p)), p, true),
    )
    .join("")}</table></div>
  <p class="sub">Lleno prioriza la asistencia sin garantizar agotar el aforo. Equilibrio combina asistencia y margen. El máximo compara precios enteros de 1 a 300 €.</p>`;
}
function proposalCandidates(d, e, budgetLimit = Infinity) {
  let v = V[e.vid],
    pools = options(d, e)
      .filter((p) => p.cat !== "Leyenda")
      .sort(
        (a, b) =>
          fee(b, v, 2, d.type) - fee(a, v, 2, d.type) || a.rank - b.rank,
      ),
    n = allocation(d).length,
    r = resCount(d),
    gs = DB.g.filter(
      (g) =>
        herdOK(g, d.type) &&
        stock(g) - used(g.id) >= r &&
        herdEvents(g.id) < herdLimit(g),
    );
  if (pools.length < n || !gs.length) return [];
  let out = [];
  let samples = [
    ...new Set([
      0,
      2,
      5,
      8,
      12,
      16,
      24,
      32,
      45,
      60,
      Math.max(0, pools.length - n),
    ]),
  ].filter((i) => i + n <= pools.length);
  let gChoices = [...gs].sort(
    (a, b) => lot(a, v, r) - lot(b, v, r) || a.id.localeCompare(b.id),
  );
  let herdSet = [
    gChoices[0],
    gChoices[Math.floor(gChoices.length / 2)],
    gChoices.at(-1),
  ].filter(Boolean);
  for (let i of samples) {
    for (let mode = 0; mode < 2; mode++) {
      let ids =
        mode === 0
          ? pools.slice(i, i + n).map((p) => p.id)
          : [
              pools[i],
              ...pools.slice(
                Math.min(i + 8, pools.length - n + 1),
                Math.min(i + 8, pools.length - n + 1) + n - 1,
              ),
            ].map((p) => p.id);
      if (new Set(ids).size !== n) continue;
      for (let g of herdSet) {
        let ref = riskForecast({ ...d, ids, gid: g.id, lots: [] }, e).reference;
        for (let p of [0.78, 0.9, 1, 1.12, 1.25].map((x) =>
          Math.max(1, Math.round(ref * x)),
        )) {
          let dd = { ...d, ids, gid: g.id, lots: [], price: p },
            q = quote(dd, e);
          if (
            q.cost <= budgetLimit &&
            !validate(dd, e)
          )
            out.push({ d: dd, q });
        }
      }
    }
  }
  if (!out.length) return [];
  let unique = [],
    best = (fn) =>
      out
        .filter(
          (x) =>
            !unique.some(
              (u) => u.d.ids.join() === x.d.ids.join() && u.d.gid === x.d.gid,
            ),
        )
        .sort((a, b) => fn(b) - fn(a))[0];
  for (let [name, fn] of [
    [
      "Cartel de impacto",
      (x) =>
        x.q.forecast.star * 0.65 +
        x.q.forecast.average * 0.35 +
        x.q.profit / 1e10,
    ],
    ["Margen empresarial", (x) => x.q.profit],
    ["Riesgo contenido", (x) => x.q.lowProfit],
  ]) {
    let x = best(fn);
    if (x) unique.push({ ...x, name });
  }
  return unique;
}
function getProposals() {
  if (draft.promotion)
    return notify("Selecciona personalmente al candidato y sus compañeros.");
  proposalResults = proposalCandidates(
    draft,
    S.events.find((e) => e.id === draft.id),
  );
  deskNotice = proposalResults.length
    ? ""
    : "No hay ternas y lotes completos asequibles para esta combinación. Prueba otro formato o un duelo ganadero.";
  render();
}
function useProposal(i) {
  if (!proposalResults[i]) return;
  draft = JSON.parse(JSON.stringify(proposalResults[i].d));
  proposalResults = [];
  deskNotice = "Propuesta cargada como borrador; todavía no has firmado.";
  render();
}
function clearPlan() {
  let e = S.events.find((x) => x.id === draft.id);
  draft = draftFor(e);
  delete ensurePlan()[e.id];
  proposalResults = [];
  render();
}
editor = function () {
  let d = draft,
    e = S.events.find((x) => x.id === d.id),
    v = V[e.vid],
    q = quote(d, e),
    ok = complete(d),
    err = validate(d, e),
    f = q.forecast;
  proposalResults = proposalResults.filter(
    (x) =>
      !d.promotion &&
      x.d.type === d.type &&
      x.d.format === d.format &&
      x.d.id === d.id,
  );
  let markup = legacyEditor().replace(
    /<h2>[^<]*<\/h2>/,
    "<h3>Composición del cartel</h3>",
  );
  let idx = markup.indexOf('<p class="warn">Antigüedad');
  if (idx >= 0) markup = markup.slice(0, idx) + "</section>";
  let can = ok && !err;
  return (
    deskHeader(
      `${esc(v.name)} · ${dateLabel(e.date)}`,
      `${esc(e.cycle)} · ${esc(d.type)} · Inicial: ${esc(e.initialType || e.type)} · Borrador sin compromiso`,
      "MESA DE CONTRATACIÓN",
    ) +
    `<div class="bar"><button class="alt" onclick="change('Calendario')">← Volver a la feria</button><button class="alt" onclick="clearPlan()">Limpiar borrador</button><span class="sub">Los cambios se guardan automáticamente; no reservan ni descuentan capital hasta firmar.</span></div><div class="contractgrid"><div>${markup}<section><div class="eyebrow">ASISTENTE DE MERCADO</div><h3>Tres formas de construir la tarde</h3><p class="sub">Compara carteles válidos por impacto, margen y resistencia a una mala taquilla. No se contrata automáticamente.</p>${d.promotion ? "<p>Elige personalmente al candidato y sus compañeros.</p>" : '<button class="alt" onclick="getProposals()">Buscar propuestas disponibles</button>'}${deskNotice ? `<p class="sub">${esc(deskNotice)}</p>` : ""}${proposalResults.map((x, i) => `<div class="proposal"><span class="eyebrow">${x.name}</span><b>${x.q.ids.map((id) => esc(P[id].name)).join(" · ")}</b><small>${esc(herdNames(x.q))} · ${euro(x.q.price)} entrada media</small><div class="split"><span>Coste</span><b>${euro(x.q.cost)}</b></div><div class="split"><span>Resultado previsto</span><b>${gain(x.q.profit)}</b></div><div class="split"><span>Escenario bajo</span><b>${gain(x.q.lowProfit)}</b></div><button class="alt" onclick="useProposal(${i})">Cargar borrador →</button></div>`).join("")}</section></div><div><section class="contractsummary"><div class="eyebrow">DECISIÓN DE INVERSIÓN</div><h3>La cuenta de la tarde</h3>${ok ? riskTag(q) : '<span class="pill caution">Cartel incompleto</span>'}<div class="summaryfigure"><span>Coste de contratación</span><strong>${euro(q.cost)}</strong></div><div class="split"><span>Profesionales</span><b>${euro(q.feeLines.reduce((a, l) => a + l.fee, 0))}</b></div><div class="split"><span>Ganadería</span><b>${euro(q.cost - q.feeLines.reduce((a, l) => a + l.fee, 0))}</b></div><div class="split"><span>Disponible después de firmar</span><b>${euro(available(e.vid) - q.cost)}</b></div><div class="split"><span>Ocupación de equilibrio</span><b>${pct(q.breakEven)}</b></div>${ok ? `<div class="forecast"><div class="eyebrow">RESULTADO ESTIMADO</div><div class="big">${gain(q.profit)}</div><div class="split"><span>Escenario bajo</span><b>${gain(q.lowProfit)}</b></div><div class="split"><span>Escenario alto</span><b>${gain(q.highProfit)}</b></div><div class="split"><span>Asistencia central</span><b>${q.attendance.toLocaleString("es-ES")} / ${v.cap.toLocaleString("es-ES")}</b></div>${progress(q.attendance, v.cap)}<div class="sub">Ocupación prevista ${pct(f.demand)} · aforo ${v.capSource === "estimado" ? "estimado" : "documental/provisional según fuente"}</div></div>` : ""}<div class="insight ${err ? "caution" : "good"}">${err ? esc(err) : "Contrato válido. Se reservarán profesionales, reses y presupuesto al firmar."}</div>${promotionInfo(q, e)}${negotiationPanel(d, e, q)}${planAlert(d, e)}<p class="sub">Orden: ${q.ids.map((i) => esc(P[i].name)).join(" · ") || "—"}${q.ids.some((i) => professional(i).cat === "Corrida" && !professional(i).date) ? " · Antigüedad incompleta" : ""}</p><button class="wide" onclick="sign(draft)" ${can ? "" : "disabled"}>Firmar contratos · ${euro(q.cost)}</button></section><section><div class="eyebrow">POLÍTICA DE PRECIOS</div><h3>¿Qué entrada media te conviene?</h3>${pricingTable(d, e)}<p class="sub">Previsión ficticia con sensibilidad al precio, día de semana, repetición de profesionales, densidad de la feria y atractivo del cartel. No es una previsión real de ventas.</p></section></div></div>`
  );
};
sign = function (d, silent = false) {
  let id = d.id,
    ok = legacySign(d, true);
  if (!ok) {
    if (!silent) {
      let e = S.events.find((x) => x.id === id);
      notify(validate(d, e) || "No se pudo firmar");
    }
    return false;
  }
  delete ensurePlan()[id];
  save();
  if (!silent) {
    draft = null;
    tab = "Calendario";
    deskNotice = "";
    proposalResults = [];
    render();
  }
  return true;
};
removeEvent = function (id) {
  legacyRemove(id);
  if (!S.events.some((e) => e.id === id)) {
    delete ensurePlan()[id];
    save();
  }
};
function showResult(id) {
  let e =
    S.events.find((x) => x.id === id) || S.rivals.find((x) => x.id === id);
  if (!e?.result) return;
  let dlg = document.createElement("dialog");
  let q = e.contract,
    r = e.result;
  dlg.innerHTML = `<div class="pagehead"><div><div class="eyebrow">ACTA DEL FESTEJO · SIMULACIÓN</div><h2>${esc(V[e.vid].name)} · ${dateLabel(e.date)} · ${esc(effectiveType(e))}</h2></div><button class="alt" onclick="this.closest('dialog').close()">Cerrar</button></div>${q ? `<div class="kpis">${kpi("Asistencia", r.attendance.toLocaleString("es-ES"), pct(r.attendance / V[e.vid].cap) + " ocupación")}${kpi("Taquilla", euro(r.income))}${kpi("Coste", euro(q.cost))}${kpi("Resultado", gain(r.profit))}</div>` : ""}<p>${esc(herdNames(q || e))}</p>${q ? promotionInfo(q, e) : ""}${r.lines.map((l) => `<div class="split"><b>${esc(P[l.id].name)}</b><span>${l.per.map(esc).join(" · ")}${shoulders(V[e.vid], l.ear) ? " · A hombros" : ""}</span></div>`).join("")}`;
  document.body.appendChild(dlg);
  dlg.addEventListener("close", () => dlg.remove());
  dlg.showModal();
}
function results() {
  let es = S.events
      .filter((e) => e.status === "Celebrado" && e.vid === scope)
      .sort((a, b) => b.date.localeCompare(a.date)),
    s = summarize(S.events.filter((e) => e.vid === scope));
  return (
    deskHeader(
      "Resultados y economía",
      "Revisa cómo se han comportado tus decisiones frente a las previsiones.",
      "RENDIMIENTO",
    ) +
    portfolio() + trackRecord(scope) +
    `<div class="kpis">${kpi("Resultado realizado", gain(s.real))}${kpi("Taquilla", euro(es.reduce((a, e) => a + e.result.income, 0)))}${kpi("Costes liquidados", euro(es.reduce((a, e) => a + e.contract.cost, 0)))}${kpi("Festejos celebrados", es.length)}</div><section><h3>Cuenta de resultados por festejo</h3><div class="scroll"><table><tr><th>Fecha / ciclo</th><th>Cartel</th><th>Asistencia</th><th>Previsión firmada</th><th>Resultado real</th><th>Desviación</th><th></th></tr>${es.map((e) => `<tr><td>${dateLabel(e.date)} · ${esc(effectiveType(e))}<br>${esc(e.cycle)}</td><td>${e.contract.ids.map((i) => esc(P[i].name)).join(" · ")}<br><small>${esc(herdNames(e.contract))}</small></td><td>${e.result.attendance.toLocaleString("es-ES")}</td><td>${gain(e.contract.profit)}</td><td>${gain(e.result.profit)}</td><td>${gain(e.result.profit - e.contract.profit)}</td><td><button class="alt" onclick="showResult('${e.id}')">Acta</button></td></tr>`).join("") || '<tr><td colspan="7">Aún no has celebrado festejos en esta plaza.</td></tr>'}</table></div></section>`
  );
}
function marketPulse() {
  let es = peopleNow().filter((p) => p.cat === rankFilter && active(p)),
    rows = es
      .map((p) => ({
        p,
        m: S.mult[p.id] || 1,
        start: S.seasonMult?.[p.id] || 1,
        st: S.stats[p.id] || {},
      }))
      .map((x) => ({ ...x, delta: x.m / x.start - 1 }))
      .sort((a, b) => b.delta - a.delta || b.st.acts - a.st.acts);
  let extremes = [
    ...rows.filter((x) => x.delta > 0).slice(0, 5),
    ...rows
      .filter((x) => x.delta < 0)
      .slice(-5)
      .reverse(),
  ];
  return (
    deskHeader(
      "Pulso del mercado",
      "Detecta profesionales revalorizados y oportunidades antes de cerrar tus carteles.",
      "INTELIGENCIA DE MERCADO",
    ) +
    `<section><div class="bar"><label>Categoría <select onchange="rankFilter=this.value;render()">${types
      .slice(0, 4)
      .map((t) => `<option ${t === rankFilter ? "selected" : ""}>${t}</option>`)
      .join(
        "",
      )}</select></label><span class="sub">Variación del multiplicador virtual desde enero; no representa cotizaciones reales.</span></div><div class="deskcols">${[
      true,
      false,
    ]
      .map(
        (up) =>
          `<div><h3>${up ? "En ascenso" : "A la baja"}</h3>${
            extremes
              .filter((x) => (up ? x.delta > 0 : x.delta < 0))
              .map(
                (x) =>
                  `<div class="split"><div><b>${esc(x.p.name)}</b><small>${x.st.acts || 0} actuaciones · ${euro(fee(x.p, { cat: 1 }, 2, x.p.cat))} referencia</small></div><b class="${tone(x.delta)}">${x.delta > 0 ? "+" : ""}${pct(x.delta)}</b></div>`,
              )
              .join("") || '<p class="muted">Sin movimientos todavía.</p>'
          }</div>`,
      )
      .join(
        "",
      )}</div></section><section><h3>Valoración de todo el mercado</h3><input placeholder="Buscar profesional" value="${esc(marketWatch)}" onchange="marketWatch=this.value;render()"><div class="scroll"><table><tr><th>Profesional</th><th>Actuaciones</th><th>Orejas</th><th>Caché 1ª</th><th>Variación</th><th>Próximo compromiso</th></tr>${rows
      .filter((x) => x.p.name.toLowerCase().includes(marketWatch.toLowerCase()))
      .map((x) => {
        let next = [
          ...S.rivals.filter(
            (e) => e.status === "Firmado" && e.ids.includes(x.p.id),
          ),
          ...S.events.filter(
            (e) => e.status === "Firmado" && e.contract.ids.includes(x.p.id),
          ),
        ].sort((a, b) => a.date.localeCompare(b.date))[0];
        return `<tr><td>${esc(x.p.name)}</td><td>${x.st.acts || 0}</td><td>${x.st.ears || 0}</td><td>${euro(fee(x.p, { cat: 1 }, 2, x.p.cat))}</td><td class="${tone(x.delta)}">${x.delta > 0 ? "+" : ""}${pct(x.delta)}</td><td>${next ? dateLabel(next.date) + " · " + esc(V[next.vid].name) : "—"}</td></tr>`;
      })
      .join("")}</table></div></section>`
  );
}
const navGroups = [
  ["EMPRESA", ["Despacho", "Calendario", "Resultados"]],
  ["CONTRATACIÓN", ["Profesionales", "Ganaderías", "Leyendas"]],
  ["TEMPORADA", ["Próximos festejos", "Escalafón", "Pulso del mercado"]],
  ["PARTIDA", ["Datos y partida"]],
];
const navNames = {
  Calendario: "Planificador",
  Profesionales: "Profesionales",
  Ganaderías: "Ganaderías",
  Resultados: "Resultados y economía",
  Despacho: "Despacho",
};
const navIcons = {
  Despacho: "⌂",
  Calendario: "▦",
  Resultados: "↗",
  Profesionales: "♙",
  Ganaderías: "◈",
  Leyendas: "★",
  "Próximos festejos": "◷",
  Escalafón: "≡",
  "Pulso del mercado": "↟",
  "Datos y partida": "⚙",
};
function render() {
  if (S) {
    ensurePlan();
    if (tab === "Cartel" && draft) setPlan();
    if (!S.venues.includes(scope)) scope = S.venues[0];
  }
  $("subtitle").textContent = S
    ? `${S.year} · ${S.date} · ${V[scope]?.name || ""}`
    : "Temporada inicial 2027";
  document.body.classList.toggle("playing", !!S);
  let page = {
    Despacho: home,
    Calendario: calendar,
    Profesionales: professionals,
    Ganaderías: ganaderias,
    Leyendas: legends,
    "Próximos festejos": competitors,
    Escalafón: ranking,
    "Datos y partida": settings,
    Cartel: editor,
    Resultados: results,
    "Pulso del mercado": marketPulse,
  };
  $("root").innerHTML =
    (!S
      ? `<div class="landing"><div class="landingintro"><div class="eyebrow">EDICIÓN DIRECCIÓN DE FERIAS · v0.12</div><h2>Una temporada.<br>Mil decisiones.</h2><p>Diseña ferias, domina el mercado y convierte una cartera de plazas en una empresa competitiva.</p><div class="landingstats"><div><b>${DB.v.length}</b><small>Plazas históricas</small></div><div><b>${DB.g.length}</b><small>Registros ganaderos</small></div><div><b>2027</b><small>Temporada inicial</small></div></div></div>${setup()}</div>`
      : `<div class="app"><aside><div class="brand"><div class="monogram">TM</div><div><b>Taurino Manager</b><small>EDICIÓN v0.12</small></div></div><div class="asidevenue"><small>PLAZA ACTIVA</small><strong>${esc(V[scope].name)}</strong><span>${euro(available(scope))} disponibles</span></div>${navGroups.map(([g, ts]) => `<div class="navgroup"><small>${g}</small>${ts.map((t) => `<button class="${tab === t || (t === "Calendario" && tab === "Cartel") ? "active" : ""}" onclick="change('${t}')"><span>${navIcons[t]}</span>${navNames[t] || t}</button>`).join("")}</div>`).join("")}<div class="asidefoot">Partida local · Exporta una copia desde Datos y partida.</div></aside><div class="workspace"><div class="topbar"><div><span class="eyebrow">TEMPORADA ${S.year}</span><b>${dateLabel(S.date)}</b></div><div class="bar"><button class="alt" onclick="change('Próximos festejos')">Agenda</button><button onclick="nextEvent()">Celebrar firmado</button></div></div><article>${timeBar()}${profileList()}${(page[tab] || home)()}</article></div></div>`) +
    `<input hidden type="file" id="imp" accept=".json,application/json" onchange="importGame(this.files[0])">`;
  if (!S) {
    $("mode").onchange = setupBudgets;
    $("venues").onchange = setupBudgets;
    $("capital").onchange = setupBudgets;
    setupBudgets();
  }
}
settings = function () {
  return (
    legacySettings() +
    `<section><h3>Edición v0.12</h3><p>La partida se guarda en formato v8. Se admiten partidas v7. Los contratos previos conservan su precio y previsión anterior. La nueva previsión se aplica a nuevos contratos. Los parámetros no son datos económicos reales.</p></section>`
  );
};
/* Management refinements: full-equivalent herd limits, result variance, and draft rescheduling. */
function ganaderias() {
  return (
    deskHeader(
      "Mercado ganadero",
      "Compra lotes de toros, novillos o reses de rejones dentro de un inventario anual compartido con todo el circuito.",
      "CONTRATACIÓN",
    ) +
    `<section><div class="bar">${filterBox()}<select onchange="herdMarket=this.value;render()">${["Todos", "toros", "novillos", "rejones"].map((x) => `<option ${x === herdMarket ? "selected" : ""}>${x}</option>`).join("")}</select><span class="sub">No se reponen reses en temporada. Se priorizan los cupos explícitos sobre la actividad histórica.</span></div><div class="scroll"><table><tr><th>Ganadería / mercado</th><th>Reses 2026</th><th>Cupo anual</th><th>Reses disponibles</th><th>Lotes de seis libres</th><th>Lote 6 · 1ª</th></tr>${DB.g
      .filter(
        (g) => matches(g) && (herdMarket === "Todos" || g.kind === herdMarket),
      )
      .map((g) => {
        let left = Math.max(0, stock(g) - used(g.id));
        return `<tr><td><b>${esc(g.name)}</b><br><span class="tag">${g.kind}</span></td><td>${g.res??"—"}</td><td>${stock(g)} · ${g.availability2027!=null?"documentado":"referencia histórica"}</td><td><b>${left}</b>${progress(left, stock(g))}</td><td>${Math.floor(left / 6)}</td><td>${euro(lot(g, { cat: 1 }, 6))}</td></tr>`;
      })
      .join("")}</table></div></section>`
  );
}
let herdMarket = "Todos";
function rescheduleDraft() {
  let e = S.events.find((x) => x.id === draft?.id);
  if (!e || e.status !== "Pendiente") return;
  let d = $("rescheduleDate").value;
  if (!d || d < S.date || !d.startsWith(S.year + "-"))
    return notify("Selecciona una fecha de esta temporada que no haya pasado.");
  if (d === e.date) return;
  if (S.events.some((x) => x.vid === e.vid && x.date === d))
    return notify("La plaza ya tiene un festejo ese día.");
  if (
    !confirm(
      "¿Mover esta fecha? Se registrará como modificación empresarial del calendario inicial. El borrador puede necesitar otros profesionales.",
    )
  )
    return;
  let old = e.id;
  let plan = JSON.parse(JSON.stringify(draft));
  e.date = d;
  e.id = `${e.vid}:${d}`;
  e.source = "modificación empresarial";
  plan.id = e.id;
  draft = plan;
  delete ensurePlan()[old];
  S.events.sort((a, b) => a.date.localeCompare(b.date));
  weekAnchor = d;
  calMonth = d.slice(0, 7);
  proposalResults = [];
  save();
  render();
}
const editor09 = editor;
editor = function () {
  let e = S.events.find((x) => x.id === draft.id);
  let html = editor09();
  let controls = `<section class="compact"><div class="bar"><label>Reubicar festejo <input type="date" id="rescheduleDate" value="${e.date}" min="${S.date}" max="${S.year}-12-31"></label><button class="alt" onclick="rescheduleDraft()">Mover fecha</button><span class="sub">Solo para festejos sin contrato.</span></div></section>`;
  return html.replace(
    '<div class="contractgrid">',
    controls + '<div class="contractgrid">',
  );
};
// Prevent a stale proposal from silently replacing a changed draft.
const baseRender09 = render;
render = function () {
  if (tab !== "Cartel") {
    proposalResults = [];
    deskNotice = "";
  }
  baseRender09();
  connectCards(document.querySelector("article"));
};
