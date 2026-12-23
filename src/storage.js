// The small local pointer changes only after the transaction commits.
// Keep closed seasons out of the hot path for autosaves.
let storedArchive = null,
  pendingSave = Promise.resolve(),
  saving = false,
  revision = 0;
function databaseRecord(id, value) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(key, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("careers");
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("Base de datos ocupada"));
    request.onsuccess = () => {
      const db = request.result,
        write = value !== undefined;
      const tx = db.transaction("careers", write ? "readwrite" : "readonly");
      const store = tx.objectStore("careers");
      const op = write ? store.put(value, id) : store.get(id);
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
function storageFailure() {
  if (!document.getElementById("backupWarning")) {
    const banner = document.createElement("section");
    banner.id = "backupWarning";
    banner.innerHTML =
      '<strong>Error de guardado. Conserva una copia antes de salir.</strong> <button onclick="exportGame()">Exportar copia JSON</button>';
    document.body.prepend(banner);
  }
}
function localCommit(text) {
  localStorage.setItem(key, text);
  document.getElementById("backupWarning")?.remove();
}
function save() {
  const ticket = ++revision,
    game = S;
  const data = JSON.stringify({ ...game, archive: [] });
  const last = game.archive.at(-1);
  const cached = last && storedArchive?.last === last;
  try {
    if (cached) {
      localCommit(JSON.stringify({ archiveSlot: storedArchive.slot, data }));
      saving = false;
      return Promise.resolve(true);
    }
    if (game.archive.length < 4) {
      localCommit(last ? JSON.stringify(game) : data);
      storedArchive = null;
      saving = false;
      return Promise.resolve(true);
    }
  } catch {} // A previous version may already occupy all local space.
  saving = true;
  pendingSave = pendingSave.then(async () => {
    if (ticket !== revision) return false;
    try {
      const prior = localStorage.getItem(key);
      const slot = prior?.startsWith('{"archiveSlot":1') ? 2 : 1;
      const archive = JSON.stringify(game.archive);
      await databaseRecord(slot, archive);
      if (ticket !== revision) return false;
      try {
        localCommit(JSON.stringify({ archiveSlot: slot, data }));
        storedArchive = { last, slot };
      } catch {
        await databaseRecord("active" + slot, data);
        if (ticket !== revision) return false;
        localCommit(JSON.stringify({ archiveSlot: slot }));
        storedArchive = null;
      }
      return true;
    } catch {
      if (ticket === revision) storageFailure();
      return false;
    } finally {
      if (ticket === revision) saving = false;
    }
  });
  return pendingSave;
}
window.addEventListener("beforeunload", (e) => {
  if (saving || document.getElementById("backupWarning")) {
    e.preventDefault();
    e.returnValue = true;
  }
});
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
