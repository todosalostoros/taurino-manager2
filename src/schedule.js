// Correct own format allocation using the source counts, without changing documented dates.
function schedule() {
  S.events = [];
  S.rivals = [];
  let y = S.year;
  for (let vid of S.venues) {
    let v = V[vid],
      slots =
        v.name === "Las Ventas"
          ? madridSlots(y, S.mode === "isidro")
          : calendarMix(v, cycleSlots(v, Math.max(1, v.acts || 1), y));
    for (let x of slots)
      if (x.date >= S.date)
        S.events.push({
          ...makeEvent(v, x.date, x.type || "Corrida", x.cycle),
          source: x.source || "programación virtual",
        });
  }
  S.events.sort((a, b) => a.date.localeCompare(b.date));
  buildCircuit();
}
