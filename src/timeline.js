function effectiveType(e) {
  return (
    e.contract?.type ||
    (e.status === "Pendiente" && S.plans?.[e.id]?.type) ||
    e.initialType ||
    e.type
  );
}
function planActions(e) {
  const d = S.plans?.[e.id];
  return (
    `<button onclick="edit('${e.id}')">${d ? "Editar cartel" : "Planificar"}</button>` +
    (d && complete(d)
      ? `<button class="alt" onclick="directSign('${e.id}')">Contratar</button>`
      : "")
  );
}
function directSign(id) {
  const d = S.plans?.[id],
    e = S.events.find((x) => x.id === id);
  if (!d || !e || e.status !== "Pendiente") return false;
  const error = validate(d, e);
  if (error) {
    notify(error);
    edit(id);
    return false;
  }
  if (
    !confirm(
      `¿Contratar ${d.type} del ${dateLabel(e.date)} por ${euro(quote(d, e).cost)}?`,
    )
  )
    return false;
  return sign(d);
}
function advanceBy(unit) {
  let d = S.date;
  if (unit === "event") {
    const e = S.events.find(
      (x) => x.date >= S.date && ["Firmado", "Pendiente"].includes(x.status),
    );
    if (!e)
      return notify(
        "No quedan festejos propios. Puedes finalizar la temporada.",
      );
    if (e.date === S.date) {
      scope = e.vid;
      cycleFilter = "";
      boardKey = "";
      change("Calendario");
      focusDate(e.date);
      return;
    }
    const advanced = advanceDate(e.date);
    if (S.date === e.date) {
      scope = e.vid;
      cycleFilter = "";
      boardKey = "";
      change("Calendario");
      focusDate(e.date);
    }
    return advanced;
  } else if (unit === "month") {
    const [y, m, n] = d.split("-").map(Number);
    d =
      m === 12
        ? day(y, 12, 31)
        : day(
            y,
            m + 1,
            Math.min(n, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()),
          );
  } else d = add(d, unit === "week" ? 7 : 1);
  return advanceDate(d > day(S.year, 12, 31) ? day(S.year, 12, 31) : d);
}
function advanceDate(d = $("advanceTo").value) {
  const from = S.date;
  if (!calendarDate(d) || d < S.date || !d.startsWith(S.year + "-"))
    return notify("Fecha inválida");
  const stop = S.events
    .filter((e) => e.status === "Firmado" && e.date <= d)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (stop) d = stop.date;
  if (d === S.date)
    return notify(
      stop
        ? "Celebra el contrato de hoy antes de seguir."
        : d.endsWith("12-31")
          ? "Fin de año. Finaliza la temporada."
          : "Ya estás en esa fecha.",
    );
  const missed = S.events.filter((e) => e.status === "Pendiente" && e.date < d);
  if (
    missed.length &&
    !confirm(
      `Quedarán sin celebrar ${missed.length} fechas sin contratar. ¿Avanzar a ${dateLabel(d)}?`,
    )
  )
    return;
  const before = S.rivals.length,
    stockBefore = S.rivals.reduce(
      (a, e) => a + eventLots(e).reduce((b, l) => b + l.res, 0),
      0,
    ),
    done = S.rivals.filter((x) => x.status === "Celebrado").length;
  for (const e of missed) {
    e.status = "No celebrado";
    delete S.plans[e.id];
  }
  advanceCircuit(d);
  S.date = d;
  transitionDays(from, d);
  const newEvents =
    S.rivals.filter((x) => x.status === "Celebrado").length - done;
  const stockTaken =
    S.rivals.reduce(
      (a, e) => a + eventLots(e).reduce((b, l) => b + l.res, 0),
      0,
    ) - stockBefore;
  S.news =
    `${dateLabel(d)} · ${S.rivals.length - before} nuevos carteles rivales · ${stockTaken} reses reservadas · ${newEvents} festejos ajenos celebrados · ${missed.length} fechas propias descartadas.` +
    (stop
      ? ` Avance detenido en ${V[stop.vid].name}. Hay un contrato por celebrar.`
      : "");
  if (tab === "Cartel" || stop) {
    tab = "Calendario";
    draft = null;
  }
  if (stop) {
    scope = stop.vid;
    cycleFilter = "";
  }
  boardKey = "";
  save();
  render();
}

function timeBar() {
  return `<section class="compact timebar"><div class="bar"><b>Avanzar</b>
  <button class="alt" onclick="advanceBy('day')">1 día</button>
  <button class="alt" onclick="advanceBy('week')">1 semana</button>
  <button class="alt" onclick="advanceBy('month')">1 mes</button>
  <button onclick="advanceBy('event')">Hasta el siguiente festejo</button>
  <button class="alt" onclick="closingReport()">Finalizar temporada</button></div>
  ${S.news ? `<small>${esc(S.news)}</small>` : ""}</section>`;
}
function closingReport() {
  const dialog = document.createElement("dialog");
  const venues = DB.v
    .filter((v) => !S.venues.includes(v.id))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const locked = S.events.some((e) => e.status === "Firmado");
  const end = S.mode === "career" && S.year >= S.startYear + 4;
  dialog.innerHTML = `<h2>Cierre de ${S.year}</h2><table><tr><th>Plaza</th><th>Celebrados</th><th>Taquilla</th><th>Coste</th><th>Resultado</th><th>Caja</th></tr>
  ${S.venues
    .map((id) => {
      const es = S.events.filter((e) => e.vid === id && e.result),
        income = es.reduce((s, e) => s + e.result.income, 0),
        cost = es.reduce((s, e) => s + e.contract.cost, 0);
      return `<tr><td>${esc(V[id].name)}</td><td>${es.length}</td><td>${euro(income)}</td><td>${euro(cost)}</td><td>${gain(income - cost)}</td><td>${euro(S.accounts[id].cash)}</td></tr>`;
    })
    .join("")}</table>
  <p>${S.events
    .filter((e) => e.result)
    .flatMap((e) => e.result.lines)
    .reduce((a, l) => a + l.ear, 0)} orejas · ${
    S.events
      .filter((e) => e.result)
      .flatMap((e) => e.result.lines.map((l) => shoulders(V[e.vid], l.ear)))
      .filter(Boolean).length
  } salidas a hombros · ${S.events.filter((e) => e.result && e.contract.candidate).length} promociones en tus plazas</p>
  ${
    locked
      ? "Celebra los contratos pendientes antes de cerrar."
      : end
        ? "Carrera completada."
        : `<label>Ampliar cartera en ${S.year + 1} · financia las altas con transferencias
  <select id="expansion" multiple size="5">${venues.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select></label>
  <label>Abandonar plazas · el saldo pasa a la primera plaza conservada o nueva
  <select id="exits" multiple>${S.venues.map(id=>`<option value="${id}">${esc(V[id].name)}</option>`).join("")}</select></label>
  <button onclick="nextYear(Array.from($('expansion').selectedOptions,o=>o.value),Array.from($('exits').selectedOptions,o=>o.value));if(S.year!==${S.year})this.closest('dialog').close()">Siguiente temporada</button>`
  }
  <button class="alt" onclick="this.closest('dialog').close()">Volver</button>`;
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
function transitionDays(from, to) {
  const banner = document.createElement("aside");
  banner.className = "datepass";
  const dates = S.rivals.filter(
    (e) => e.date > from && e.date <= to && e.result,
  );
  banner.textContent =
    dateLabel(from) +
    " → " +
    dateLabel(to) +
    " · " +
    dates.length +
    " festejos celebrados " +
    dates
      .slice(-3)
      .map((e) => V[e.vid].name)
      .join(" · ");
  document.body.append(banner);
  setTimeout(() => banner.remove(), 2600);
}
