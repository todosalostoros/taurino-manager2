const previousSlots = cycleSlots;
cycleSlots = function (v, n, y) {
  if (v.name === "Las Ventas") return madridSlots(y, false);
  let m = CAL_SOURCE[v.name];
  if (!m) return previousSlots(v, n, y);
  let out = new Map();
  let ranges = m.ranges || [];
  for (let md of m.exact) {
    let c = ranges.find((x) => md >= x[1] && md <= x[2]);
    out.set(y + "-" + md, {
      date: y + "-" + md,
      cycle: c?.[0] || "Fecha documentada",
      source: "exacta",
    });
  }
  if (m.exclusive)
    return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
  let candidates = [];
  for (let c of ranges) {
    for (let d = y + "-" + c[1]; d <= y + "-" + c[2]; d = add(d, 1))
      if (!out.has(d) && !candidates.some((x) => x.date === d))
        candidates.push({ date: d, cycle: c[0], source: "intervalo" });
  }
  // Spread across available dates, never spill beyond a documented range.
  let need = Math.min(Math.max(0, n - out.size), candidates.length);
  for (let i = 0; i < need; i++) {
    let j =
      need === 1
        ? Math.floor((candidates.length - 1) / 2)
        : Math.round((i * (candidates.length - 1)) / (need - 1));
    let x = candidates[j];
    out.set(x.date, x);
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
};
