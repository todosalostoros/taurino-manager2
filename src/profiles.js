const searchKey = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function filterSlot(input) {
  const select = input.nextElementSibling;
  const options = (input.initial ??= Array.from(select.options));
  select.replaceChildren(
    ...options.filter(
      (o) =>
        !o.value ||
        o.selected ||
        searchKey(o.text).includes(searchKey(input.value)),
    ),
  );
}
function linkCard(id) {
  const item = P[id] || V[id];
  return `<button class="cardlink" data-card="${esc(id)}" onclick="showCard(this.dataset.card)">${esc(item.name)}</button>`;
}
function yearEvents(s) {
  return [...s.events, ...s.rivals].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}
function yearRanks(s, cat) {
  if (!s)
    return DB.p
      .filter((p) => p.cat === cat)
      .sort((a, b) => a.rank - b.rank)
      .map((p) => ({
        id: p.id,
        acts: p.acts,
        ears: p.ears,
        res: p.history?.[9],
        tails: p.history?.[2],
        byCat: p.history?.slice(3, 6),
        position: p.rank,
      }));
  const rows = new Map();
  for (const e of yearEvents(s)) {
    if (!e.result) continue;
    const q = e.contract || e;
    for (const l of e.result.lines) {
      const id = l.id;
      const kind =
        q.candidate === id ? q.type : professional(id, S, e.date).cat;
      if (kind !== cat) continue;
      const r = rows.get(id) || {
        id,
        acts: 0,
        res: 0,
        ears: 0,
        tails: 0,
        doors: 0,
        byCat: [0, 0, 0],
      };
      r.acts++;
      r.ears += l.ear;
      r.res += l.per.length;
      r.tails += l.tail;
      r.doors += +shoulders(V[e.vid], l.ear);
      r.byCat[Math.min(V[e.vid].cat, 3) - 1]++;
      rows.set(id, r);
    }
  }
  return [...rows.values()]
    .sort(
      (a, b) => b.acts - a.acts || b.ears - a.ears || a.id.localeCompare(b.id),
    )
    .map((r, i) => {
      const st = s.stats[r.id]?.previousCategories?.[cat] || s.stats[r.id],
        p = professional(r.id);
      const current = s === S && p.cat === cat;
      const previous = S.archive.find((x) => x.year === s.year - 1)?.stats[r.id]
        ?.closeFee;
      const cash = current ? fee(p, { cat: 1 }, 2, cat) : st?.closeFee;
      return {
        ...r,
        position: i + 1,
        cash,
        group: current ? feeGroup(p) : st?.group,
        delta: previous && cash ? cash - previous : null,
      };
    });
}
let rankYear = 0;
const classicRanking = ranking;
ranking = function () {
  const year = rankYear || S.year;
  const selection = `<label>Temporada del escalafón <select id="rankYear" onchange="rankYear=Number(this.value);render()">${[S, ...S.archive.slice().reverse(), { year: 2026 }].map((s) => `<option value="${s.year}" ${year === s.year ? "selected" : ""}>${s.year} · ${s.year === 2026 ? "Documental" : s === S ? "En curso" : "Cerrada"}</option>`).join("")}</select></label>`;
  if (rankFilter === "Ganaderías") return selection + classicRanking();
  const season = [...S.archive, S].find((s) => s.year === year);
  const rows = yearRanks(season, rankFilter);
  return `<section><h2>Escalafón · ${year}</h2><div class="bar">${selection}<select onchange="rankFilter=this.value;render()">${[...types.slice(0, 4), "Leyenda", "Ganaderías"].map((c) => `<option ${rankFilter === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
 <div class="scroll"><table><tr><th>Pos.</th><th>Profesional</th><th>Tardes</th><th>Reses</th><th>Orejas</th><th>Rabos</th><th>Hombros</th><th>1ª / 2ª / 3ª</th><th>Grupo</th><th>Caché 1ª</th><th>Variación</th></tr>
 ${rows.map((r) => `<tr><td>${r.position || "—"}</td><td>${linkCard(r.id)}</td>${[r.acts, r.res, r.ears, r.tails, r.doors, r.byCat?.join(" / "), r.group, r.cash ? euro(r.cash) : null, r.delta != null ? gain(r.delta) : null].map((x) => "<td>" + (x ?? "—") + "</td>").join("")}</tr>`).join("")}</table></div>
 ${season === S ? classicRanking() : ""}</section>`;
};
function profileList() {
  return `<section class="compact"><label>Consultar plaza o profesional <input type="search" placeholder="Escribe un nombre" oninput="findCards(this)"></label><div></div></section>`;
}
function findCards(input) {
  const key = searchKey(input.value);
  input.parentElement.nextElementSibling.innerHTML = key
    ? [...peopleNow(), ...DB.v]
        .filter((x) => searchKey(x.name).includes(key))
        .slice(0, 20)
        .map((p) => linkCard(p.id))
        .join(" · ")
    : "";
}
function showCard(id) {
  const v = V[id],
    p = professional(id),
    seasons = [...S.archive, S].reverse();
  if (!v && !p) return;
  const dialog = document.createElement("dialog");
  dialog.className = "record";
  let head = "";
  if (v) {
    head = `<p>${esc(v.country)} · ${v.cat}ª · ${v.cap} localidades (${esc(v.capSource)}) · ${venueProfile(v)} · ${S.venues.includes(id) ? "Mi empresa" : "Competidor · solo lectura"}</p><p>2026 · ${v.acts ?? "—"} festejos</p>`;
  } else {
    const r = ratings(p),
      c = professionalCounts(id);
    const ranks = seasons.flatMap((s) =>
      [...types.slice(0, 4), "Leyenda"].flatMap((cat) =>
        yearRanks(s, cat)
          .filter((x) => x.id === id)
          .map(
            (x) =>
              `${s.year} · ${cat} · puesto ${x.position} · grupo ${x.group || "—"} · ${x.cash ? euro(x.cash) : "—"}`,
          ),
      ),
    );
    head = `<p>${esc(p.cat)} · Grupo ${feeGroup(p)} · ${euro(fee(p, { cat: 1 }, 2, p.cat))} en primera · Alternativa ${p.date || "—"}</p><p>Referencia 2026 · ${P[id].acts ?? "—"} festejos · ${P[id].ears ?? "—"} orejas · ${P[id].history?.[9] ?? "—"} reses</p>
 <p>Estimaciones sobre 100 · Nivel ${Math.round(r.level)} · Prestigio ${Math.round(r.prestige)} · Forma ${Math.round(r.form)} · Triunfo ${Math.round(r.ability)} · Tirón ${Math.round(r.drawPower)}</p>
 <p>Temporada · ${c.played} celebrados · ${c.signed} pendientes · ${S.stats[id]?.ears || 0} orejas</p>
 ${(S.promotions?.[id] || []).map((x) => `<p>${promotionName(x.to)} · ${dateLabel(x.date)} · ${linkCard(x.vid)}</p>`).join("")}
 <p>${ranks.join("<br>")}</p>`;
  }
  const history = seasons
    .map((s) => {
      const es = yearEvents(s).filter((e) =>
        v ? e.vid === id : (e.contract || e).ids?.includes(id),
      );
      if (v)
        es.push(
          ...(s.rivalQueue || []).filter(
            (e) => e.vid === id && !es.some(x => x.id === e.id),
          ),
        );
      const tops = {};
      for (const e of es)
        for (const l of e.result?.lines || [])
          tops[l.id] = (tops[l.id] || 0) + l.ear;
      return `<h3>${s.year} · ${es.length} citas</h3>${
        v
          ? Object.keys(tops)
              .sort((a, b) => tops[b] - tops[a])
              .slice(0, 5)
              .map((k) => linkCard(k) + " · " + tops[k] + " orejas")
              .join(" / ")
          : ""
      }
 ${es
   .sort((a, b) => a.date.localeCompare(b.date))
   .map((e) => {
     const q = e.contract || e;
     return `<p>${dateLabel(e.date)} · ${linkCard(e.vid)} · ${esc(e.cycle)} · ${esc(e.type)} · ${esc(e.status)}<br>
 ${(q.ids || []).map((i) => linkCard(i)).join(" · ")} ${q.gid ? " / " + esc(herdNames(q)) : ""}
 <br>${(e.result?.lines || []).map((l) => esc(P[l.id].name) + " · " + l.per.map(esc).join(", ")).join(" / ")}
 ${e.result?.attendance != null ? " · " + e.result.attendance + " asistentes · " + pct(e.result.attendance / V[e.vid].cap) : ""}</p>`;
   })
   .join("")}`;
    })
    .join("");
  dialog.innerHTML = `<button class="alt" onclick="this.closest('dialog').close()">Volver</button><h2>${esc((v || p).name)}</h2>${head}${history}`;
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

// Vincula texto visible ya escapado. Los controles nativos conservan su propio comportamiento.
function connectCards(root) {
  if (!root || !S) return;
  const ids = new Map([...DB.v, ...peopleNow()].map((p) => [p.name, p.id]));
  const names = [...ids.keys()]
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(
    "(?<![\\p{L}\\p{N}])(" + names.join("|") + ")(?![\\p{L}\\p{N}])",
    "gu",
  );
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (
      !n.parentElement.closest("button,select,script,textarea,option,a,svg") &&
      n.data.trim()
    )
      nodes.push(n);
  }
  for (const node of nodes) {
    const parts = node.data.split(pattern);
    if (parts.length < 2) continue;
    const fragment = document.createDocumentFragment();
    parts.forEach((s, i) => {
      if (i % 2 === 0) fragment.append(s);
      else {
        const button = document.createElement("button");
        button.className = "cardlink";
        button.textContent = s;
        button.dataset.card = ids.get(s);
        button.onclick = () => showCard(button.dataset.card);
        fragment.append(button);
      }
    });
    node.replaceWith(fragment);
  }
}
