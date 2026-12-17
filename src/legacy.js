const P = Object.fromEntries(DB.p.map((p) => [p.id, p])),
  G = Object.fromEntries(DB.g.map((g) => [g.id, g])),
  V = Object.fromEntries(DB.v.map((v) => [v.id, v]));
const types = [
  "Corrida",
  "Novillada picada",
  "Rejones",
  "Novillada sin picar",
  "Festival",
];
const fmt = ["Terna", "Mano a mano", "Encerrona", "Cuatro espadas"];
const count = [3, 2, 1, 4];
const reses = [2, 2, 2, 2];
const stableKey = "taurino-manager-08";
const key = "taurino-manager-dev-010";
let S = null,
  tab = "Despacho",
  draft = null,
  query = "",
  market = "Corrida";
const $ = (id) => document.getElementById(id);
const esc = (x) =>
  String(x ?? "—").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const euro = (n) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const day = (y, m, d) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
let scope = "",
  cycleFilter = "",
  budgetOverrides = {};
function budget(v, ref) {
  return (
    budgetOverrides[v.id] ??
    {
      "Las Ventas": ref,
      Ávila: 350000,
      Segovia: 350000,
      "Sotillo de la Adrada": 180000,
      Cenicientos: 220000,
    }[v.name] ??
    (v.cat === 1 ? 3000000 : v.cat === 2 ? 350000 : 180000)
  );
}
function setupBudgets() {
  let mode = $("mode").value,
    ref = Number($("capital").value) || 10000000;
  let ids =
    mode === "isidro"
      ? [venue("Las Ventas").id]
      : mode === "custom"
        ? Array.from($("venues").selectedOptions).map((o) => o.value)
        : [
            "Las Ventas",
            "Ávila",
            "Segovia",
            "Sotillo de la Adrada",
            "Cenicientos",
          ].map((n) => venue(n).id);
  $("budgetFields").innerHTML = ids
    .map(
      (id) =>
        `<label>${esc(V[id].name)} (€)</label><input id="budget-${id}" type="number" min="1" value="${budget(V[id], ref)}">`,
    )
    .join("");
}
function selector() {
  if (!S.venues.includes(scope)) scope = S.venues[0];
  let cycles = [
    ...new Set(S.events.filter((e) => e.vid === scope).map((e) => e.cycle)),
  ];
  return `<div class="bar"><label>Plaza <select onchange="scope=this.value;cycleFilter='';render()">${S.venues.map((id) => `<option value="${id}" ${id === scope ? "selected" : ""}>${esc(V[id].name)}</option>`).join("")}</select></label><label>Feria <select onchange="cycleFilter=this.value;render()"><option value="">Todas</option>${cycles.map((c) => `<option ${c === cycleFilter ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label></div>`;
}
function add(d, n) {
  let t = new Date(d + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
function hash(s) {
  let h = 2166136261;
  for (let c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function venue(n) {
  return DB.v.find((v) => v.name === n);
}
function group(p) {
  return p.acts >= 37 ? "A" : p.acts >= 13 ? "B" : "C";
}
function fee(p, v, r, type) {
  let n = p.name.toLowerCase(),
    f =
      p.cat === "Leyenda"
        ? 220000
        : p.cat === "Corrida"
          ? n.includes("morante")
            ? 400000
            : n === "roca rey"
              ? 300000
              : n.includes("talavante")
                ? 225000
                : p.rank <= 15
                  ? Math.round(150000 * Math.exp(-0.095 * (p.rank - 4)))
                  : p.rank <= 85
                    ? Math.round(42000 * Math.exp(-0.025 * (p.rank - 15)))
                    : 0
          : p.cat === "Rejones"
            ? Math.max(0, 85000 - p.rank * 3000)
            : p.cat === "Novillada picada"
              ? Math.max(0, 38000 - p.rank * 900)
              : 0;
  return Math.max(
    minFee(p, v, r, type),
    Math.round(
      ((f * ({ 1: 1, 2: 0.72, 3: 0.45 }[v.cat] || 0.45) * r) / 2) *
        (S?.mult[p.id] || 1),
    ),
  );
}
function notify(s) {
  alert(s);
}
function change(t) {
  tab = t;
  query = "";
  draft = null;
  render();
}
function start() {
  let mode = $("mode").value;
  let venues =
    mode === "isidro"
      ? [venue("Las Ventas").id]
      : mode === "custom"
        ? Array.from($("venues").selectedOptions).map((o) => o.value)
        : [
            "Las Ventas",
            "Ávila",
            "Segovia",
            "Sotillo de la Adrada",
            "Cenicientos",
          ]
            .map((n) => venue(n)?.id)
            .filter(Boolean);
  let date = $("startDate").value,
    cash = Number($("capital").value);
  if (!venues.length || !date || !Number.isFinite(cash) || cash <= 0)
    return notify("Selecciona plazas, fecha y capital positivo.");
  let overrides = {};
  for (let id of venues) {
    let el = $("budget-" + id);
    if (el) {
      let n = Number(el.value);
      if (!Number.isFinite(n) || n <= 0) return notify("Presupuesto inválido");
      overrides[id] = n;
    }
  }
  budgetOverrides = overrides;
  fresh(mode, date, venues, cash);
}
function setup() {
  return `<section><h2>Nueva partida</h2><p>Elige tu empresa y confecciona la temporada.</p><div class="grid"><div><label>Escenario</label><select id="mode"><option value="isidro">San Isidro · 27 festejos</option><option value="season">Temporada · cinco plazas</option><option value="career">Carrera · cinco temporadas</option><option value="custom">Cartera personalizada</option></select></div><div><label>Fecha inicial</label><input id="startDate" type="date" value="2027-01-01"></div><div><label>Capital Madrid / referencia (€)</label><input id="capital" type="number" value="10000000" min="1"></div></div><label>Plazas (solo cartera personalizada; selección múltiple)</label><select id="venues" multiple size="7">${DB.v.map((v) => `<option value="${v.id}">${esc(v.name)} · ${v.cat}ª · ${v.country}</option>`).join("")}</select><p>Presupuestos independientes editables antes de comenzar (Madrid: 10 M€, Sotillo: 180.000 €).</p><div id="budgetFields"></div><p><button onclick="start()">Comenzar partida</button> <button class="alt" onclick="document.getElementById('imp').click()">Importar partida</button></p></section><section><h3>Base de juego</h3><p>331 registros profesionales históricos, 459 registros ganaderos y 366 plazas. Los calendarios, aforos no documentados, cachés y mínimos no transcritos son parámetros provisionales de simulación.</p></section>`;
}
function extra() {
  let vid = scope || S.venues[0];
  let d = prompt("Fecha AAAA-MM-DD", S.date);
  if (
    !d ||
    !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
    !calendarDate(d) ||
    d < S.date ||
    !d.startsWith(S.year + "-") ||
    S.events.some((e) => e.vid === vid && e.date === d)
  )
    return notify("Fecha inválida u ocupada.");
  S.events.push(
    makeEvent(V[vid], d, "Corrida", cycleFilter || "Extraordinario"),
  );
  S.events.sort((a, b) => a.date.localeCompare(b.date));
  save();
  render();
}
function removeEvent(id) {
  S.events = S.events.filter((e) => e.id !== id || e.status !== "Pendiente");
  save();
  render();
}
function cancel(id) {
  let e = S.events.find((e) => e.id === id);
  if (
    e.status === "Firmado" &&
    confirm("¿Rescindir sin penalización (regla alfa)?")
  ) {
    delete e.contract;
    e.status = "Pendiente";
    save();
    render();
  }
}
function editor() {
  let d = draft,
    e = S.events.find((e) => e.id === d.id),
    v = V[e.vid],
    q = quote(d, e),
    candidates = options(d, e);
  return `<section><h2>${esc(v.name)} · ${e.date}</h2><div class="grid"><div><label>Tipo de festejo</label><select onchange="draft.type=this.value;draft.ids=[];draft.gid='';draft.lots=[];render()">${types.map((t) => `<option ${t === d.type ? "selected" : ""}>${t}</option>`).join("")}</select></div><div><label>Formato</label><select onchange="draft.format=+this.value;draft.ids=[];render()">${fmt.map((f, i) => `<option value="${i}" ${i === d.format ? "selected" : ""}>${f}</option>`).join("")}</select></div><div><label>Precio medio entrada (€)</label><input type="number" min="1" max="300" value="${d.price}" onchange="draft.price=+this.value;render()"></div></div>${allocation(
    d,
  )
    .map(
      (r, i) =>
        `<label>Espada ${i + 1} · ${r} reses</label><select style="width:100%" onchange="draft.ids[${i}]=this.value;render()"><option value="">Seleccionar profesional</option>${candidates
          .filter((p) => !d.ids.includes(p.id) || d.ids[i] === p.id)
          .map(
            (p) =>
              `<option value="${p.id}" ${d.ids[i] === p.id ? "selected" : ""}>${esc(p.name)} · ${euro(fee(p, v, r, d.type))}${p.cat === "Corrida" ? (p.date ? "" : " · antigüedad pendiente") + (p.confirm === true || S.confirmed?.[p.id] ? " · Confirmado" : p.confirm === false ? " · Sin confirmar" : " · Confirmación desconocida") : ""}</option>`,
          )
          .join("")}</select>`,
    )
    .join(
      "",
    )}<label>Ganadería · ${resCount(d)} reses</label><select style="width:100%" onchange="draft.gid=this.value;draft.lots=[];render()"><option value="">Seleccionar ganadería</option>${DB.g
    .filter(
      (g) =>
        herdOK(g, d.type) &&
        stock(g) - used(g.id) >= resCount(d) &&
        herdEvents(g.id) < herdLimit(g),
    )
    .map(
      (g) =>
        `<option value="${g.id}" ${d.gid === g.id ? "selected" : ""}>${esc(g.name)} · ${euro(lot(g, v, resCount(d)))} · ${stock(g) - used(g.id)} disponibles</option>`,
    )
    .join(
      "",
    )}</select>${lotEditor(d)}<p class="warn">Antigüedad (solo matadores): fechas acreditadas primero; sin fecha se conserva el orden de selección. Si falta alguna fecha, el cartel no tiene orden reglamentario confirmado.</p><p>Cartel provisional: ${q.ids.map((i) => esc(P[i].name)).join(" · ") || "—"}</p><div class="grid">${[
    ["Coste", euro(q.cost)],
    ["Taquilla prevista", euro(q.income)],
    ["Resultado previsto", euro(q.profit)],
    ["Asistencia", q.attendance + " / " + v.cap],
    [
      "Ocupación equilibrio",
      Number.isFinite(q.breakEven) ? (q.breakEven * 100).toFixed(1) + "%" : "—",
    ],
    ["Disponible", euro(available(e.vid))],
  ]
    .map(
      ([l, x]) =>
        `<div class="panel"><span class="muted">${l}</span><div class="metric">${x}</div></div>`,
    )
    .join(
      "",
    )}</div><button onclick="sign(draft)">Firmar contratos</button> <button class="alt" onclick="change('Calendario')">Volver</button></section>`;
}
function autoFill() {
  if (
    !confirm(
      "¿Firmar automáticamente carteles de coste moderado para fechas pendientes?",
    )
  )
    return;
  let n = 0;
  for (let e of S.events.filter(
    (e) =>
      e.status === "Pendiente" &&
      e.date >= S.date &&
      e.vid === scope &&
      (!cycleFilter || e.cycle === cycleFilter),
  )) {
    let d = {
      id: e.id,
      type: e.type,
      format: 0,
      ids: [],
      gid: "",
      lots: [],
      price: V[e.vid].cat === 1 ? 52 : 35,
    };
    let pool = options(d, e).sort(
      (a, b) =>
        a.rank + (hash(e.id + a.id) % 40) - (b.rank + (hash(e.id + b.id) % 40)),
    );
    d.ids = pool.slice(8, 11).map((p) => p.id);
    d.gid = DB.g
      .filter(
        (g) =>
          herdOK(g, d.type) &&
          stock(g) - used(g.id) >= 6 &&
          herdEvents(g.id) < herdLimit(g),
      )
      .sort((a, b) => hash(e.id + a.id) - hash(e.id + b.id))[0]?.id;
    if (sign(d, true)) n++;
  }
  notify(`${n} carteles firmados.`);
  render();
}
function nextEvent() {
  let e = S.events.find((e) => e.status === "Firmado");
  if (!e) return notify("No hay festejos firmados.");
  play(e.id);
}
function filterBox() {
  return `<input placeholder="Buscar por nombre" value="${esc(query)}" oninput="query=this.value;let a=this.selectionStart;render();let b=document.querySelector('input[placeholder]');b.focus();b.setSelectionRange(a,a)">`;
}
function matches(p) {
  return p.name.toLowerCase().includes(query.toLowerCase());
}
function professionals() {
  return `<section><h2>Mercado profesional</h2><div class="bar">${filterBox()}<select onchange="market=this.value;render()">${types
    .slice(0, 4)
    .map((t) => `<option ${t === market ? "selected" : ""}>${t}</option>`)
    .join(
      "",
    )}</select></div><div class="scroll"><table><tr><th>Profesional</th><th>2026</th><th>Grupo / antigüedad</th><th>Caché ref. 1ª</th></tr>${DB.p
    .filter((p) => p.cat === market && matches(p) && active(p))
    .map(
      (p) =>
        `<tr><td>${esc(p.name)}${p.fiction ? " (ficticio)" : ""}</td><td>${esc(p.acts)}</td><td>${group(p)} · ${esc(p.date || "No verificada")} ${p.cat === "Corrida" ? " · " + (p.confirm === true || S.confirmed?.[p.id] ? "Confirmado" : p.confirm === false ? "Sin confirmar" : "Sin dato") : ""}</td><td>${euro(fee(p, { cat: 1 }, 2, p.cat))}</td></tr>`,
    )
    .join("")}</table></div></section>`;
}
function legends() {
  return `<section><h2>Leyendas</h2><p class="warn">${DB.reviewedLegends ? "Solo se admiten fichas verificadas para festivales. La edad se comprueba en la fecha del festejo." : "Candidatos y edades provisionales sin verificar. Habilitación manual solo para festivales."}</p><label><input type="checkbox" ${S.legendOK ? "checked" : ""} onchange="S.legendOK=this.checked;save();render()"> Habilitar leyendas</label><table><tr><th>Nombre</th><th>Nacimiento</th><th>Referencia 1ª</th></tr>${DB.p
    .filter((p) => p.cat === "Leyenda")
    .map(
      (p) =>
        `<tr><td>${esc(p.name)}</td><td>${esc(p.birth)} ${p.verified ? "verificado" : "provisional"}</td><td>${euro(fee(p, { cat: 1 }, 2, "Festival"))}</td></tr>`,
    )
    .join("")}</table></section>`;
}
function settings() {
  return `<section><h2>Datos y partida</h2><p>Base histórica incorporada sin editar el Excel. Javier Herrero: cuatro actuaciones y alternativa/confirmación según informe documental. Coincidencias matador/novillero: se conserva el historial, se desactiva el registro de novillero como hipótesis operativa.</p><p class="warn">Convenio: solo se dispone de las cuatro cifras A/2 reses citadas en el informe. Para el resto se usa una referencia provisional, no garantía de cumplimiento. Alternativas y ferias importadas parcialmente del nuevo Excel. Confirmación como estado; no se simula el protocolo ceremonial. Encaste y aforo incompletos.</p><div class="bar"><button onclick="save();notify('Guardado local solicitado. Exporta una copia para asegurar persistencia.')">Guardar</button><button onclick="exportGame()">Exportar JSON</button><button class="alt" onclick="$('imp').click()">Importar JSON</button><button class="alt" onclick="if(confirm('¿Iniciar nueva partida? Exporta antes la actual.')){S=null;localStorage.removeItem(key);render()}">Nueva partida</button></div><h3>Historial</h3>${S.archive.map((a) => `<p>${a.year}: ${a.events.filter((e) => e.status === "Celebrado").length} festejos · cierre ${euro(a.cash)}</p>`).join("") || "Sin temporadas cerradas"}</section>`;
}
function advanceDate() {
  let d = document.getElementById("advanceTo").value;
  if (!d || d < S.date || !d.startsWith(S.year + "-"))
    return notify("Fecha inválida");
  if (S.events.some((e) => e.status === "Firmado" && e.date <= d))
    return notify("Celebra primero tus contratos hasta esa fecha.");
  if (
    S.events.some((e) => e.status === "Pendiente" && e.date < d) &&
    !confirm("Las fechas propias anteriores sin cartel quedarán sin celebrar.")
  )
    return;
  S.events
    .filter((e) => e.status === "Pendiente" && e.date < d)
    .forEach((e) => (e.status = "No celebrado"));
  advanceCircuit(d);
  S.date = d;
  save();
  render();
}
let circuitFilter = "Todos",
  rankFilter = "Corrida",
  circuitSearch = "";
function ranking() {
  let head = `<section><h2>Escalafón general ${S.year}</h2><p>Resultados de todas las plazas simuladas hasta ${S.date} · ${S.rivals.filter((e) => e.status === "Celebrado").length} festejos ajenos y ${S.events.filter((e) => e.status === "Celebrado").length} propios.</p><select onchange="rankFilter=this.value;render()">${[...types.slice(0, 4), "Leyenda", "Ganaderías"].map((t) => `<option ${t === rankFilter ? "selected" : ""}>${t}</option>`).join("")}</select><div class="scroll"><table>`;
  if (rankFilter === "Ganaderías")
    return (
      head +
      `<tr><th>Hierro</th><th>Festejos</th><th>Reses</th><th>Orejas</th><th>Rabos</th></tr>${Object.entries(
        S.herdStats || {},
      )
        .sort((a, b) => b[1].acts - a[1].acts || b[1].ears - a[1].ears)
        .map(
          ([id, t]) =>
            `<tr><td>${esc(G[id].name)}</td><td>${t.acts}</td><td>${t.res}</td><td>${t.ears}</td><td>${t.tails}</td></tr>`,
        )
        .join("")}</table></div></section>`
    );
  return (
    head +
    `<tr><th>Profesional</th><th>Festejos</th><th>Orejas</th><th>Rabos</th><th>Puertas grandes*</th><th>1ª / 2ª / 3ª</th><th>Caché 1ª</th><th>Variación anual del multiplicador</th><th>Próximo compromiso</th></tr>${DB.p
      .filter((p) => p.cat === rankFilter && active(p))
      .sort(
        (a, b) =>
          (S.stats[b.id]?.acts || 0) - (S.stats[a.id]?.acts || 0) ||
          (S.stats[b.id]?.ears || 0) - (S.stats[a.id]?.ears || 0) ||
          a.rank - b.rank,
      )
      .map((p) => {
        let t = S.stats[p.id] || {},
          next = [
            ...S.rivals.filter(
              (e) => e.status !== "Celebrado" && e.ids.includes(p.id),
            ),
            ...S.events.filter(
              (e) => e.status === "Firmado" && e.contract.ids.includes(p.id),
            ),
          ].sort((a, b) => a.date.localeCompare(b.date))[0];
        return `<tr><td>${esc(p.name)}</td><td>${t.acts || 0}</td><td>${t.ears || 0}</td><td>${t.tails || 0}</td><td>${t.doors || 0}</td><td>${[0, 1, 2].map((i) => t.byCat?.[i] || 0).join(" / ")}</td><td>${euro(fee(p, { cat: 1 }, 2, p.cat))}</td><td>${(((S.mult[p.id] || 1) / (S.seasonMult?.[p.id] || 1) - 1) * 100).toFixed(1)}%</td><td>${next ? next.date + " · " + esc(V[next.vid].name) : "—"}</td></tr>`;
      })
      .join("")}</table></div><p>* Umbral simplificado.</p></section>`
  );
}
function herdNames(q) {
  return (q.lots || [{ gid: q.gid }])
    .map((l) => G[l.gid]?.name)
    .filter(Boolean)
    .join(" + ");
}
function lotEditor(d) {
  return `<p><button class="alt" onclick="draft.gid='';draft.lots=[{gid:'',res:3},{gid:'',res:3}];render()">Duelo / concurso ganadero</button></p>${d.lots
    .map(
      (l, i) =>
        `<div class="bar"><select onchange="draft.lots[${i}].gid=this.value;render()"><option value="">Hierro ${i + 1}</option>${DB.g
          .filter(
            (g) =>
              herdOK(g, d.type) &&
              stock(g) > used(g.id) &&
              herdEvents(g.id) < herdLimit(g),
          )
          .map(
            (g) =>
              `<option value="${g.id}" ${g.id === l.gid ? "selected" : ""}>${esc(g.name)} (${stock(g) - used(g.id)})</option>`,
          )
          .join(
            "",
          )}</select><input type="number" min="1" max="8" value="${l.res}" onchange="draft.lots[${i}].res=+this.value;render()"><button class="alt" onclick="draft.lots.splice(${i},1);render()">Quitar</button></div>`,
    )
    .join(
      "",
    )}${d.lots.length ? `<button class="alt" onclick="draft.lots.push({gid:'',res:1});render()">Añadir hierro</button> · ${d.lots.reduce((a, l) => a + l.res, 0)}/${resCount(d)} reses` : ""}`;
}
function cycleSlots(v, n, y) {
  let cycles = v.cycles || [],
    out = [];
  if (!cycles.length) {
    let start = hash(v.id) % 145;
    return Array.from({ length: n }, (_, i) => ({
      date: add(day(y, 3, 1), n > 12 ? Math.floor((i * 220) / n) : start + i),
      cycle: "Ciclo virtual",
    }));
  }
  let lengths = cycles.map((c) =>
    Math.max(
      1,
      Math.round(
        (Date.parse(y + "-" + c[2]) - Date.parse(y + "-" + c[1])) / 86400000,
      ) + 1,
    ),
  );
  let total = lengths.reduce((a, b) => a + b, 0);
  let allocations = lengths.map((l) => Math.floor((n * l) / total));
  while (allocations.reduce((a, b) => a + b, 0) < n) {
    let i = lengths
      .map((l, i) => (n * l) / total - allocations[i])
      .indexOf(
        Math.max(...lengths.map((l, i) => (n * l) / total - allocations[i])),
      );
    allocations[i]++;
  }
  cycles.forEach((c, j) => {
    for (let i = 0; i < allocations[j]; i++) {
      let date = add(
        y + "-" + c[1],
        Math.floor((i * lengths[j]) / allocations[j]),
      );
      while (out.some((x) => x.date === date)) date = add(date, 1);
      out.push({ date, cycle: c[0] });
    }
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
let calView = "Mes",
  calMonth = "",
  calScope = "";
function moveMonth(n) {
  let d = new Date(calMonth + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  calMonth = d.toISOString().slice(0, 7);
  render();
}
function addOn(d) {
  if (
    d < S.date ||
    !d.startsWith(S.year + "-") ||
    S.events.some((e) => e.vid === scope && e.date === d)
  )
    return;
  let e = makeEvent(V[scope], d, "Corrida", cycleFilter || "Extraordinario");
  S.events.push(e);
  S.events.sort((a, b) => a.date.localeCompare(b.date));
  save();
  edit(e.id);
}

// v0.8: exact dates are authoritative; ranges are planning windows, not daily fixtures.
