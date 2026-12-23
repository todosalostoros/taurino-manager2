const ready = (async () => {
  try {
    // La partida estable queda como copia original de solo lectura.
    const saved =
      localStorage.getItem(key) ??
      localStorage.getItem("taurino-manager-dev-012") ??
      localStorage.getItem("taurino-manager-dev-011") ??
      localStorage.getItem(v0101Key) ??
      localStorage.getItem(previousKey) ??
      localStorage.getItem(stableKey);
    if (saved) {
      let raw = JSON.parse(saved);
      const slot = raw.archiveSlot;
      if (slot) {
        $("root").textContent = "Recuperando temporadas…";
        raw = JSON.parse(raw.data || (await databaseRecord("active" + slot)));
        raw.archive = JSON.parse(await databaseRecord(slot));
      }
      const x = migrate(raw);
      if (!validSave(x)) throw Error("Partida incompatible");
      S = x;
      if (slot) storedArchive = { last: x.archive.at(-1), slot };
      scope = S.venues[0];
    }
  } catch (error) {
    notify(
      "No se pudo recuperar la partida local. Se conservará hasta guardar otra.",
    );
  }
  render();
})();
