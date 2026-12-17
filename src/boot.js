try {
  const saved = localStorage.getItem(key);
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
