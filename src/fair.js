/* Budget-aware feria planning; never reserves actual cash or stock until confirmed. */
function stageDraft(e, d) {
  let err = validate(d, e);
  if (err) return err;
  let q = quote(d, e);
  e.contract = q;
  e.status = "Firmado";
  return "";
}
function unstage(es) {
  for (let e of es) {
    delete e.contract;
    e.status = "Pendiente";
  }
}
function isWeekend(d) {
  return [0, 6].includes(new Date(d + "T12:00:00Z").getUTCDay());
}
function planWeight(e) {
  return (
    (effectiveType(e) === "Corrida"
      ? 1
      : effectiveType(e) === "Rejones"
        ? 0.78
        : effectiveType(e) === "Novillada picada"
          ? 0.57
          : 0.48) * (isWeekend(e.date) ? 1.22 : 1)
  );
}
function fairDrafts() {
  return localEvents().filter(
    (e) =>
      e.status === "Pendiente" && ensurePlan()[e.id] && complete(draftOf(e)),
  );
}
function prepareFair(silent = false) {
  let targets = localEvents()
    .filter(
      (e) =>
        e.status === "Pendiente" &&
        e.date >= S.date &&
        (!ensurePlan()[e.id] ||
          (!draftOf(e).promotion &&
            !draftOf(e).ids.some(Boolean) &&
            !lotsOf(draftOf(e)).some((l) => G[l.gid]))),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!targets.length) {
    if (!silent)
      notify(
        "No hay fechas vacías en la selección. Los borradores existentes se conservan.",
      );
    return { planned: 0, failed: [], cost: 0 };
  }
  if (
    !silent &&
    !confirm(
      `¿Preparar ${targets.length} borradores sin firmar? Se repartirá el capital disponible según el formato y el día de la semana. No se tocarán tus borradores existentes.`,
    )
  )
    return;
  let staged = [],
    created = [],
    failed = [],
    total = 0;
  try {
    for (let e of S.events.filter(
      (e) =>
        e.status === "Pendiente" &&
        ensurePlan()[e.id] &&
        complete(draftOf(e)) &&
        !targets.includes(e),
    )) {
      let d = draftOf(e);
      if (!stageDraft(e, d)) staged.push(e);
    }
    for (let [i, e] of targets.entries()) {
      let rem = targets.slice(i).reduce((a, x) => a + planWeight(x), 0),
        cap = Math.floor(
          ((Math.max(0, available(e.vid)) * planWeight(e)) /
            Math.max(0.1, rem)) *
            0.99,
        ),
        ps = proposalCandidates(draftOf(e), e, cap);
      if (!ps.length) ps = proposalCandidates(draftOf(e), e);
      let pick =
        ps.find((x) => x.name === "Margen empresarial") ||
        ps.find((x) => x.name === "Riesgo contenido") ||
        ps[0];
      if (!pick) {
        failed.push(e.date);
        continue;
      }
      if (stageDraft(e, pick.d)) {
        failed.push(e.date);
        continue;
      }
      staged.push(e);
      created.push([e.id, pick.d]);
      total += e.contract.cost;
    }
  } finally {
    unstage(staged);
  }
  for (let [id, d] of created) ensurePlan()[id] = JSON.parse(JSON.stringify(d));
  save();
  if (!silent) {
    notify(
      `${created.length} borradores preparados · ${euro(total)} de coste previsto. ${failed.length ? failed.length + " fechas necesitan contratación manual. " : ""}No se ha reservado capital ni ganado.`,
    );
    render();
  }
  return { planned: created.length, failed, cost: total };
}
function commitFair(silent = false) {
  let es = fairDrafts().sort((a, b) => a.date.localeCompare(b.date));
  if (!es.length) {
    if (!silent) notify("No hay borradores completos para firmar.");
    return { signed: 0, error: "Sin borradores" };
  }
  let cost = es.reduce((a, e) => a + quote(draftOf(e), e).cost, 0);
  if (
    !silent &&
    !confirm(
      `¿Firmar ${es.length} carteles revisados por un coste actual de ${euro(cost)}? Se revalidarán todas las fechas, los profesionales, las reses y el presupuesto antes de aplicar los contratos.`,
    )
  )
    return;
  let staged = [],
    err = "";
  try {
    for (let e of es) {
      err = stageDraft(e, draftOf(e));
      if (err) {
        err = dateLabel(e.date) + ": " + err;
        break;
      }
      staged.push(e);
    }
  } catch (ex) {
    err = ex.message;
  }
  if (err) {
    unstage(staged);
    if (!silent) {
      notify("No se ha firmado ningún cartel. " + err);
      render();
    }
    return { signed: 0, error: err };
  }
  for (let e of staged) {
    e.initialType ??= e.type;
    e.type = e.contract.type;
    delete ensurePlan()[e.id];
  }
  save();
  if (!silent) {
    notify(
      `${staged.length} carteles firmados. Coste comprometido: ${euro(staged.reduce((a, e) => a + e.contract.cost, 0))}.`,
    );
    render();
  }
  return {
    signed: staged.length,
    cost: staged.reduce((a, e) => a + e.contract.cost, 0),
  };
}
