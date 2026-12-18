const reputationCache = new WeakMap();
function reputation(id) {
  let cache = reputationCache.get(S);
  const key = S.year + "-" + S.journal.length;
  if (cache?.key !== key) {
    cache = { key, byVenue: {} };
    reputationCache.set(S, cache);
  }
  if (cache.byVenue[id]) return cache.byVenue[id];
  const map = {};
  for (const s of [...S.archive, S])
    for (const e of s.events) {
      if (e.vid !== id || !e.result) continue;
      for (const l of e.result.lines) {
        const r = (map[l.id] ??= { id: l.id, score: 0, ears: 0, n: 0 });
        r.n++;
        r.ears += l.ear;
        r.score +=
          l.ear * 3 +
          l.per.reduce(
            (a, x) =>
              a +
              (x === "Vuelta"
                ? 1
                : x === "Ovación"
                  ? 0.5
                  : x === "Silencio"
                    ? -1
                    : 0),
            0,
          );
      }
    }
  return (cache.byVenue[id] = map);
}
function localAppeal(e, ids) {
  if (!S?.archive || !S.journal) return 0;
  const map = reputation(e.vid);
  return (
    ids.reduce(
      (a, id) => a + clamp((map[id]?.score || 0) * 0.012, -0.08, 0.08),
      0,
    ) / Math.max(1, ids.length)
  );
}
function trackRecord(id) {
  const all = Object.values(reputation(id)).sort((a, b) => b.score - a.score);
  function group(rows, color) {
    return rows
      .map(
        (r) =>
          `<li style="color:${color}">${esc(P[r.id].name)} · ${r.n} tardes · ${r.ears} orejas · ${r.score} pts</li>`,
      )
      .join("");
  }
  return `<h3>Reputación en ${esc(V[id].name)}</h3><div class="grid"><ol>${group(all.filter((r) => r.score > 0).slice(0, 5), "#196141") || "Sin triunfos destacados"}</ol><ol>${
    group(
      all
        .filter((r) => r.score < 0)
        .reverse()
        .slice(0, 5),
      "#932236",
    ) || "Sin balances negativos"
  }</ol></div>`;
}
