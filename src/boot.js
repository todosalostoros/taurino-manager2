try {
  // La partida estable queda como copia original de solo lectura.
  const saved =
    localStorage.getItem(key) ??
    localStorage.getItem("taurino-manager-dev-011") ??
    localStorage.getItem(v0101Key) ??
    localStorage.getItem(previousKey) ??
    localStorage.getItem(stableKey);
  if (saved) {
    const x = migrate(JSON.parse(saved));
    if (!validSave(x)) throw Error("Partida incompatible");
    S = x;
    scope = S.venues[0];
  }
} catch (error) {
  notify(
    "No se pudo recuperar la partida local. Se conservará hasta guardar otra.",
  );
}
render();
