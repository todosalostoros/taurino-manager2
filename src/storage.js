function save() {
  try {
    localStorage.setItem(key, JSON.stringify(S));
  } catch (e) {
    notify(
      "No se pudo guardar localmente. Exporta la partida JSON antes de salir.",
    );
  }
}
function exportGame() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }),
  );
  a.download = `TaurinoManager-${S.year}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
function validBase(x) {
  return (
    x &&
    x.version === 8 &&
    x.accounts &&
    Array.isArray(x.venues) &&
    x.venues.every(
      (i) =>
        x.accounts[i] &&
        Number.isFinite(x.accounts[i].cash) &&
        Number.isFinite(x.accounts[i].initial),
    ) &&
    Math.abs(
      Object.values(x.accounts).reduce((a, b) => a + b.cash, 0) - x.cash,
    ) < 0.01 &&
    Number.isFinite(x.cash) &&
    Number.isFinite(x.initial) &&
    Array.isArray(x.venues) &&
    x.venues.length &&
    x.venues.every((i) => V[i]) &&
    Array.isArray(x.events) &&
    Array.isArray(x.rivals) &&
    Array.isArray(x.archive) &&
    Array.isArray(x.retired) &&
    x.mult &&
    x.stats &&
    x.events.every(
      (e) =>
        V[e.vid] &&
        typeof e.date === "string" &&
        ["Pendiente", "Firmado", "Celebrado", "No celebrado"].includes(
          e.status,
        ) &&
        (!e.contract ||
          (G[e.contract.gid] &&
            Array.isArray(e.contract.ids) &&
            e.contract.ids.every((i) => P[i]) &&
            Number.isFinite(e.contract.cost) &&
            e.contract.cost >= 0)),
    )
  );
}
async function importGame(f) {
  if (!f) return;
  try {
    let x = migrate(JSON.parse(await f.text()));
    if (!validSave(x)) throw Error("Formato o referencias inválidos");
    const previous = [S, scope, cycleFilter, tab, draft, boardKey];
    try {
      [S, scope, cycleFilter, tab, draft, boardKey] = [
        x,
        x.venues[0],
        "",
        "Despacho",
        null,
        "",
      ];
      render();
    } catch (error) {
      [S, scope, cycleFilter, tab, draft, boardKey] = previous;
      render();
      throw error;
    }
    save();
  } catch (e) {
    notify("Importación rechazada: " + e.message);
  }
}
// Keep legacy saves importable. New optional fields are checked for invalid references.
function validSave(x) {
  if (!validBase(x)) return false;
  if (
    !calendarDate(x.date) ||
    Number(x.date.slice(0, 4)) !== x.year ||
    !Array.isArray(x.journal) ||
    new Set(x.venues).size !== x.venues.length ||
    new Set(x.events.map((e) => e.id)).size !== x.events.length
  )
    return false;
  if (
    x.events.some(
      (e) =>
        !x.venues.includes(e.vid) ||
        !calendarDate(e.date) ||
        e.id !== e.vid + ":" + e.date ||
        Boolean(e.contract) !== ["Firmado", "Celebrado"].includes(e.status) ||
        (e.status === "Celebrado" && !Number.isFinite(e.result?.profit)) ||
        (e.contract &&
          (!Array.isArray(e.contract.feeLines) ||
            e.contract.feeLines.some(
              (l) =>
                !Object.hasOwn(P, l.id) ||
                !Number.isInteger(l.res) ||
                l.res < 1 ||
                l.res > 8,
            ) ||
            new Set(e.contract.ids).size !== e.contract.ids.length ||
            !Number.isFinite(e.contract.price) ||
            e.contract.lots?.some(
              (l) =>
                !Object.hasOwn(G, l.gid) ||
                !Number.isInteger(l.res) ||
                l.res < 1 ||
                l.res > 8,
            ))),
    )
  )
    return false;
  if (
    x.rivals.some(
      (e) =>
        !Object.hasOwn(V, e.vid) ||
        !Array.isArray(e.ids) ||
        !e.ids.every((id) => Object.hasOwn(P, id)) ||
        !Object.hasOwn(G, e.gid) ||
        !calendarDate(e.date) ||
        e.lots?.some(
          (l) =>
            !Object.hasOwn(G, l.gid) ||
            !Number.isInteger(l.res) ||
            l.res < 1 ||
            l.res > 6,
        ) ||
        !["Firmado", "Celebrado"].includes(e.status),
    )
  )
    return false;
  if (
    x.rivalQueue !== undefined &&
    (!Array.isArray(x.rivalQueue) ||
      x.rivalQueue.some(
        (e) =>
          !Object.hasOwn(V, e.vid) ||
          !calendarDate(e.date) ||
          !calendarDate(e.announce) ||
          !["Programado", "Firmado", "No celebrado"].includes(e.status),
      ))
  )
    return false;
  if (
    x.plans !== undefined &&
    (typeof x.plans !== "object" ||
      !x.plans ||
      Object.values(x.plans).some(
        (d) =>
          !d ||
          !Array.isArray(d.ids) ||
          !d.ids.every((id) => !id || P[id]) ||
          !types.includes(d.type) ||
          !Number.isInteger(d.format) ||
          !fmt[d.format] ||
          !Number.isFinite(d.price) ||
          !Array.isArray(d.lots) ||
          d.lots.some((l) => l.gid && !G[l.gid]),
      ))
  )
    return false;
  return true;
}

function calendarDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    add(value, 0) === value
  );
}

// Solo se migra una copia recién deserializada. No recalcular contratos.
function migrate(x) {
  if (x?.version === 7) {
    x.version = 8;
    x.plans ??= {};
    x.journal ??= [];
  }
  return x;
}
