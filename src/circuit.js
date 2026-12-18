/* Rolling circuit: publication and reservations occur on simulated dates, not all on 1 January. */
function calendarMix(v, slots) {
  let h = v.history || [],
    mix = [
      ["Corrida", (h[5] || 0) + (h[8] || 0)],
      ["Novillada picada", h[6] || 0],
      ["Rejones", h[7] || 0],
    ],
    total = mix.reduce((a, x) => a + x[1], 0),
    unassigned = slots.filter((x) => !x.type),
    counts = mix.map(([t, n]) => ({
      type: t,
      n: total
        ? Math.floor((n * unassigned.length) / total)
        : t === "Corrida"
          ? unassigned.length
          : 0,
      remainder: total ? ((n * unassigned.length) / total) % 1 : 0,
    }));
  while (counts.reduce((a, x) => a + x.n, 0) < unassigned.length) {
    let c = [...counts].sort(
      (a, b) =>
        b.remainder - a.remainder ||
        mix.findIndex((x) => x[0] === a.type) -
          mix.findIndex((x) => x[0] === b.type),
    )[0];
    c.n++;
    c.remainder = -1;
  }
  let assignments = new Map(),
    week = (x) => {
      let d = new Date(x.date + "T12:00:00Z").getUTCDay();
      return d === 6 || d === 0 ? 2 : d === 5 ? 1 : 0;
    };
  let ordered = [...unassigned].sort(
    (a, b) => week(b) - week(a) || a.date.localeCompare(b.date),
  );
  for (let c of [counts[0], counts[2], counts[1]]) {
    for (let i = 0; i < c.n; i++) {
      let x = ordered.shift();
      if (x) assignments.set(x.date, c.type);
    }
  }
  return slots.map((x) => ({
    ...x,
    type: x.type || assignments.get(x.date) || "Corrida",
  }));
}
// Prefer weekends for the 27-date virtual feria. The June special dates are virtual, within the documented May–June window.
function madridSlots(y, isidro = false) {
  let out = new Map(),
    start = y + "-05-08",
    end = y + "-06-06",
    days = [];
  for (let d = start; d <= end; d = add(d, 1)) days.push(d);
  let remove = days
    .filter((d) => [1, 2].includes(new Date(d + "T12:00:00Z").getUTCDay()))
    .sort((a, b) => {
      let da = new Date(a + "T12:00:00Z").getUTCDay(),
        db = new Date(b + "T12:00:00Z").getUTCDay();
      return da - db || a.localeCompare(b);
    });
  let off = new Set(remove.slice(0, days.length - 27)),
    fair = days.filter((d) => !off.has(d)),
    nov = [...fair]
      .filter((d) => [1, 2, 3].includes(new Date(d + "T12:00:00Z").getUTCDay()))
      .filter((_, i) => i % 2 === 0)
      .slice(0, 3),
    rej = fair.filter((d) => new Date(d + "T12:00:00Z").getUTCDay() === 0);
  let rj = new Set([rej[1], rej.at(-1)].filter(Boolean));
  for (let d of fair)
    out.set(d, {
      date: d,
      type: nov.includes(d)
        ? "Novillada picada"
        : rj.has(d)
          ? "Rejones"
          : "Corrida",
      cycle: "San Isidro",
      source: "intervalo · distribución virtual",
    });
  if (!isidro) {
    const special = {
      "06-10": "Beneficencia",
      "06-13": "In Memoriam",
      "10-12": "Hispanidad",
    };
    const slots = documentedSlots(
      CAL_SOURCE["Las Ventas"],
      y,
      venue("Las Ventas").acts,
      out,
      ["05-02", ...Object.keys(special)],
    );
    for (const slot of slots) {
      if (out.has(slot.date)) continue;
      const md = slot.date.slice(5);
      slot.cycle =
        special[md] ||
        (slot.cycle.startsWith("San Isidro")
          ? "Festejos posteriores"
          : slot.cycle);
      slot.type =
        slot.source === "semanal" || ["05-03", "10-03"].includes(md)
          ? "Novillada picada"
          : "Corrida";
      if (special[md]) slot.source = "intervalo · ciclo virtual";
      out.set(slot.date, slot);
    }
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}
function rivalIndices() {
  let booked = new Map(),
    loads = {},
    gloads = {},
    venueLoads = {};
  for (let e of [...S.events.filter((e) => e.contract), ...S.rivals]) {
    let ids = e.contract?.ids || e.ids || [],
      set = booked.get(e.date) || new Set();
    booked.set(e.date, set);
    for (let id of ids) {
      set.add(id);
      (loads[id] ??= []).push(e.date);
      let k = e.vid + "|" + id;
      venueLoads[k] = (venueLoads[k] || 0) + 1;
    }
    for (let l of eventLots(e))
      if (G[l.gid]) gloads[l.gid] = (gloads[l.gid] || 0) + l.res;
  }
  return { booked, loads, gloads, venueLoads };
}
function rivalLead(v, e) {
  return v.cat === 1
    ? /San Isidro|Abril|Fallas|San Fermín|Pilar/i.test(e.cycle || "")
      ? 125
      : 95
    : v.cat === 2
      ? 65
      : 35;
}
function rivalBook(e, state) {
  let v = V[e.vid],
    month = +e.date.slice(5, 7),
    fraction = [
      0, 0.006, 0.02, 0.065, 0.16, 0.29, 0.43, 0.58, 0.76, 0.93, 1, 1, 1,
    ][month],
    set = state.booked.get(e.date) || new Set();
  state.booked.set(e.date, set);
  let rankTarget = v.cat === 1 ? 12 : v.cat === 2 ? 36 : 78,
    catIndex = Math.min(3, Math.max(1, v.cat)) - 1;
  const changing = new Set(S.rivals.filter(x=>x.candidate && x.date<=e.date && e.type===feeder[x.type]).map(x=>x.candidate));
  let pool = peopleNow()
    .filter(
      (p) =>
        p.cat === e.type &&
        !pendingPromotion(p.id, e.date,null,true) &&
        !changing.has(p.id) &&
        active(p) &&
        !set.has(p.id) &&
        !(p.cat === "Corrida" && p.rank <= 5 && v.cat >= 3) &&
        !(p.cat === "Corrida" && /morante/i.test(p.name) && v.cat !== 1),
    )
    .map((p) => {
      let dates = state.loads[p.id] || [],
        prior = dates.filter((d) => d <= e.date).length,
        annual = Math.max(p.virtual?6:1, Number(p.acts) || 1,S.archive.at(-1)?.stats?.[p.id]?.categoryActs||0),
        limit = Math.max(1, Math.ceil(annual * fraction));
      if (p.rank > 15 && annual < 10) limit = Math.max(limit, 1);
      let annLimit = Math.max(1, Math.ceil(annual * (p.rank <= 15 ? 1 : 1.15))),
        categoryShare =
          (p.history?.[3 + catIndex] || 0) / Math.max(1, p.acts || 1),
        fit = Math.abs(Math.log1p(p.rank) - Math.log1p(rankTarget));
      let score =
        ((dates.length + 1) / annual) * 0.74 +
        fit * 0.36 -
        categoryShare * 0.22 -
        Math.log(S.mult[p.id] || 1) * 0.2 +
        (state.venueLoads[e.vid + "|" + p.id] || 0) * 0.2;
      return { p, prior, limit, annLimit, dates, score };
    })
    .filter((x) => x.prior < x.limit && x.dates.length < x.annLimit)
    .sort((a, b) => a.score - b.score || a.p.id.localeCompare(b.p.id));
  if (pool.length < 3)
    return "Sin profesionales disponibles dentro del ritmo anual";
  let ids = order(pool.slice(0, 3).map((x) => x.p.id));
  let gs = DB.g
    .filter(
      (g) => herdOK(g, e.type) && stock(g) - (state.gloads[g.id] || 0) > 0,
    )
    .map((g) => {
      let left = stock(g) - (state.gloads[g.id] || 0),
        ratio = (state.gloads[g.id] || 0) / Math.max(1, stock(g)),
        share = (g.history?.[6 + catIndex] || 0) / Math.max(1, g.res || 1);
      return {
        g,
        left,
        score:
          ratio * 0.8 -
          share * 0.34 +
          Math.abs(
            Math.log1p(stock(g)) -
              Math.log1p(v.cat === 1 ? 55 : v.cat === 2 ? 30 : 12),
          ) *
            0.13,
      };
    })
    .sort((a, b) => a.score - b.score || a.g.id.localeCompare(b.g.id));
  let lots = [],
    left = 6;
  let full = gs.find((x) => x.left >= 6);
  if (full) {
    lots = [{ gid: full.g.id, res: 6 }];
    left = 0;
  } else
    for (let x of gs) {
      let n = Math.min(left, x.left);
      lots.push({ gid: x.g.id, res: n });
      left -= n;
      if (!left) break;
    }
  if (left) return "Sin existencias ganaderas suficientes";
  for (let id of ids) {
    set.add(id);
    (state.loads[id] ??= []).push(e.date);
    let k = e.vid + "|" + id;
    state.venueLoads[k] = (state.venueLoads[k] || 0) + 1;
  }
  for (let l of lots) state.gloads[l.gid] = (state.gloads[l.gid] || 0) + l.res;
  S.rivals.push({
    inventoryVersion: 3,
    orderVersion: 2,
    id: e.id,
    vid: e.vid,
    date: e.date,
    type: e.type,
    cycle: e.cycle,
    source: e.source,
    ids,
    gid: lots[0].gid,
    lots,
    status: "Firmado",
    announced: e.bookedAt,
  });
  return "";
}
function publishRivals(d, state) {
  let queue = S.rivalQueue
    .filter(
      (e) =>
        e.status === "Programado" &&
        e.announce <= d &&
        (!e.retryAt || e.retryAt <= d),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        V[a.vid].cat - V[b.vid].cat ||
        a.vid.localeCompare(b.vid),
    );
  for (let e of queue) {
    e.bookedAt = d;
    let err = rivalBook(e, state);
    if (!err) {
      e.status = "Firmado";
      delete e.reason;
    } else {
      e.reason = err;
      delete e.bookedAt;
      if (d >= e.date) e.status = "No celebrado";
      else
        e.retryAt = add(
          d,
          Math.min(
            7,
            Math.max(
              1,
              Math.round((Date.parse(e.date) - Date.parse(d)) / 86400000),
            ),
          ),
        );
    }
  }
}
function runRivalCalendar(date, simulateThrough = date) {
  let state = rivalIndices(),
    start = add(S.circuitThrough || day(S.year - 1, 12, 31), 1);
  if (start > date) {
    publishRivals(date, state);
    return;
  }
  for (let d = start; d <= date; d = add(d, 1)) {
    publishRivals(d, state);
    if (d <= simulateThrough) {
      settleRivals(d);
      S.circuitThrough = d;
    }
  }
  S.rivals.sort(
    (a, b) => a.date.localeCompare(b.date) || a.vid.localeCompare(b.vid),
  );
}
function buildCircuit() {
  S.herdStats ??= {};
  S.seasonMult ??= { ...S.mult };
  let y = S.year;
  S.rivalQueue = [];
  for (let v of DB.v.filter((v) => !S.venues.includes(v.id))) {
    let h = v.history || [],
      n =
        (h[5] || 0) + (h[6] || 0) + (h[7] || 0) + (h[8] || 0) ||
        Math.max(1, v.acts || 1),
      slots = calendarMix(v, cycleSlots(v, n, y));
    for (let x of slots) {
      S.rivalQueue.push({
        ...x,
        id: `r:${v.id}:${x.date}`,
        vid: v.id,
        status: "Programado",
        announce: add(x.date, -rivalLead(v, x)),
      });
    }
  }
  S.rivalQueue.sort(
    (a, b) => a.date.localeCompare(b.date) || a.vid.localeCompare(b.vid),
  );
  S.circuitThrough = day(y - 1, 12, 31);
  runRivalCalendar(S.date, add(S.date, -1));
}
function advanceCircuit(date) {
  if (!Array.isArray(S.rivalQueue)) return settleRivals(date);
  runRivalCalendar(date);
}
function queuedRivals() {
  return (S.rivalQueue || []).filter(
    (e) => e.status === "Programado" && e.date >= S.date,
  );
}
function competitors() {
  let all = [
      ...S.rivals
        .filter((e) => e.status === "Firmado")
        .map((e) => ({ ...e, owner: "Competidor" })),
      ...queuedRivals().map((e) => ({ ...e, ids: [], owner: "Competidor" })),
      ...S.events
        .filter((e) => ["Pendiente", "Firmado"].includes(e.status))
        .map((e) => ({
          ...e,
          type: effectiveType(e),
          draft: !e.contract && S.plans[e.id],
          ids: e.contract?.ids || S.plans[e.id]?.ids.filter(Boolean) || [],
          gid: e.contract?.gid,
          owner: "Mi empresa",
        })),
    ]
      .filter((e) => e.date >= S.date)
      .sort(
        (a, b) => a.date.localeCompare(b.date) || a.vid.localeCompare(b.vid),
      ),
    rows = all.filter(
      (e) =>
        (circuitFilter === "Todos" || e.owner === circuitFilter) &&
        (agendaStatus === "Todos" ||
          (agendaStatus === "Anunciados"
            ? e.status === "Firmado"
            : e.status !== "Firmado")) &&
        `${V[e.vid].name} ${V[e.vid].country} ${e.cycle || ""} ${e.ids.map((i) => P[i].name).join(" ")} ${e.contract || e.gid ? herdNames(e.contract || e) : ""}`
          .toLowerCase()
          .includes(circuitSearch.toLowerCase()),
    );
  return (
    deskHeader(
      "Próximos festejos",
      "Sigue las contrataciones ajenas y decide cuándo reservar tus propios carteles.",
      "AGENDA DEL CIRCUITO",
    ) +
    `<div class="kpis">${kpi("Festejos ajenos anunciados", S.rivals.filter((e) => e.status === "Firmado").length, "Compromisos ya reservados")}${kpi("Pendientes de anuncio", queuedRivals().length, "Programación virtual sin reserva")}${kpi("Festejos ajenos celebrados", S.rivals.filter((e) => e.status === "Celebrado").length, "Alimentan el escalafón")}${kpi("No celebrados", (S.rivalQueue || []).filter((e) => e.status === "No celebrado").length, "Sin mercado suficiente")}</div><section><div class="bar"><label>Avanzar a <input type="date" id="advanceTo" min="${S.date}" max="${S.year}-12-31" value="${S.date}"></label><button onclick="advanceDate()">Avanzar fecha</button><button class="alt" onclick="advanceWeek()">+ 7 días</button><select onchange="circuitFilter=this.value;render()">${["Todos", "Competidor", "Mi empresa"].map((x) => `<option ${x === circuitFilter ? "selected" : ""}>${x}</option>`).join("")}</select><select onchange="agendaStatus=this.value;render()">${["Todos", "Anunciados", "Pendientes"].map((x) => `<option ${x === agendaStatus ? "selected" : ""}>${x}</option>`).join("")}</select><input placeholder="Plaza, país, torero o hierro" value="${esc(circuitSearch)}" onchange="circuitSearch=this.value;render()"></div><p class="sub">${rows.length} fechas visibles. Los empresarios anuncian con antelación diferente según plaza y feria. Los carteles son virtuales, no reales.</p><div class="scroll"><table><tr><th>Fecha</th><th>Plaza / ciclo</th><th>Estado</th><th>Tipo</th><th>Cartel</th><th>Ganadería</th></tr>${
      rows
        .map(
          (e) =>
            `<tr><td>${dateLabel(e.date)}</td><td><b>${esc(V[e.vid].name)}</b><br><small>${esc(V[e.vid].country)} · ${esc(e.cycle || "")}</small></td><td><span class="pill ${e.status === "Firmado" ? "good" : "caution"}">${e.status === "Firmado" ? "Anunciado" : e.draft ? "Borrador" : "Por anunciar"}</span><br><small>${e.owner}${e.status === "Programado" ? " · desde " + dateLabel(e.retryAt || e.announce) : ""}</small></td><td>${esc(e.type)}${e.contract?.candidate || e.draft?.promotion ? " · " + promotionName(e.type) : ""}</td><td>${e.ids.map((i) => esc(P[i].name)).join(" · ") || "Sin contratar"}</td><td>${
              e.contract || e.gid
                ? esc(herdNames(e.contract || e))
                : e.draft
                  ? lotsOf(e.draft)
                      .map((l) => esc(G[l.gid]?.name))
                      .join(" + ")
                  : "—"
            }</td></tr>`,
        )
        .join("") ||
      '<tr><td colspan="6">No hay fechas con esos filtros.</td></tr>'
    }</table></div></section>`
  );
}
let agendaStatus = "Todos";
function advanceWeek() {
  advanceBy("week");
}
