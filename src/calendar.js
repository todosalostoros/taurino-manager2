const previousSlots = cycleSlots;
cycleSlots = function (v, n, y) {
  if(v.fair12)return fairDates(v,y);
  if (v.name === "Las Ventas") return madridSlots(y, false);
  let m = CAL_SOURCE[v.name];
  if (!m) return previousSlots(v, n, y);
  if (m.audited) return documentedSlots(m, y, v.acts);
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
  return distribute(out, candidates, n);
};

function distribute(out, candidates, n) {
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
}

// Computus gregoriano de Meeus/Jones/Butcher.
function easterSunday(y) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100;
  const f = Math.floor((b + 8) / 25);
  const h =
    (19 * a + b - Math.floor(b / 4) - Math.floor((b - f + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const offset = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return day(y, Math.floor(offset / 31), (offset % 31) + 1);
}

// Las reglas documentales prevalecen sobre el volumen histórico.
function documentedSlots(rule, y, target, fair = null, preferred = []) {
  // Contar una sola vez los domingos que ya forman parte de San Isidro.
  const madrid = fair !== null;
  const slots = new Map(fair);
  const optional = new Map();
  function put(date, cycle, source) {
    slots.set(date, { date, cycle, source });
  }
  for (const [label, weekday, start, end] of rule.weekly) {
    for (let d = y + "-" + start; d <= y + "-" + end; d = add(d, 1)) {
      if (!slots.has(d) && new Date(d + "T12:00:00Z").getUTCDay() === weekday)
        put(
          d,
          madrid ? (d < y + "-05-08" ? "Primavera" : "Verano") : label,
          "semanal",
        );
    }
  }
  for (const md of rule.exact) put(y + "-" + md, "Fecha documentada", "exacta");
  if (rule.easter) put(easterSunday(y), "Domingo de Resurrección", "Pascua");

  for (const [label, start, end] of rule.ranges) {
    for (let d = y + "-" + start; d <= y + "-" + end; d = add(d, 1)) {
      // Mantener también los descansos del escenario específico.
      if (madrid && label.startsWith("San Isidro") && d <= y + "-06-06")
        continue;
      const fixed = slots.get(d);
      if (fixed) {
        if (fixed.source === "semanal") fixed.cycle = label;
      } else {
        optional.set(d, {
          date: d,
          cycle: label,
          source: "intervalo · distribución virtual",
        });
      }
    }
  }
  // Preferencias del calendario virtual, siempre dentro del cupo y de la ventana.
  for (const md of preferred) {
    if (slots.size >= target) break;
    const d = y + "-" + md;
    if (optional.has(d)) {
      slots.set(d, optional.get(d));
      optional.delete(d);
    }
  }
  const candidates = [...optional.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  return distribute(slots, candidates, target);
}

function fairDates(v,y){
 const {windows,label}=v.fair12,labels=label.split("\n");
 let remaining=v.acts;
 return windows.flatMap(([a,b,types],i)=>{
  const candidates=[];
  for(let d=y+'-'+a;d<=y+'-'+b;d=add(d,1))candidates.push({date:d,cycle:labels[i]||labels[0],source:a===b?'exacta':'intervalo'});
  const count=types.length>1?types.length:Math.max(1,remaining-(windows.length-i-1));
  const slots=distribute(new Map(),candidates,count);
  remaining-=slots.length;
  return slots.map((s,j)=>({...s,type:types[j]||types[0]}));
 });
}
