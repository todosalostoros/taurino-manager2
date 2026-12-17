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
function validSave(x) {
  try {
    if (
      !x ||
      x.version !== 8 ||
      !Array.isArray(x.venues) ||
      !x.venues.length ||
      new Set(x.venues).size !== x.venues.length ||
      !Array.isArray(x.archive) ||
      !Array.isArray(x.journal) ||
      !Array.isArray(x.retired) ||
      !x.stats ||
      !x.mult ||
      !x.plans ||
      typeof x.plans !== "object" ||
      Array.isArray(x.plans)
    )
      return false;
    auditSave(x);
    return Object.entries(x.plans).every(
      ([id, d]) =>
        id === d.id &&
        x.events.some((e) => e.id === id) &&
        Array.isArray(d.ids) &&
        d.ids.every((i) => !i || Object.hasOwn(P, i)) &&
        types.includes(d.type) &&
        Number.isInteger(d.format) &&
        fmt[d.format] &&
        Number.isFinite(d.price) &&
        Array.isArray(d.lots) &&
        d.lots.every((l) => !l.gid || Object.hasOwn(G, l.gid)),
    );
  } catch (error) {
    console.warn(error.message);
    return false;
  }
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
