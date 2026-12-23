/* Anexo IV, BOE-A-2026-15645: published total minima in euros, category 1–4, 2026 reference. */
const MIN26 = {
  corrida: {
    A: {
      1: [17321, 16030, 14123, 13248],
      2: [24292, 22492, 19852, 18548],
      3: [34106, 31436, 27354, 25537],
      4: [46066, 42479, 37160, 34555],
      5: [52336, 47997, 41552, 38431],
      6: [68714, 63337, 55272, 51364],
    },
    B: {
      1: [13232, 11874, 9805, 8831],
      2: [18560, 16682, 13696, 12306],
      3: [26178, 23368, 19030, 16990],
      4: [35346, 31643, 25741, 22977],
      5: [40428, 36003, 29077, 25779],
      6: [52862, 47282, 38443, 34290],
    },
    C: {
      1: [11841, 10716, 8794, 8113],
      2: [16705, 15137, 12345, 11348],
      3: [23415, 21074, 17022, 15564],
      4: [31660, 28609, 23209, 21226],
      5: [35841, 32203, 25735, 23414],
      6: [47340, 42695, 34422, 31443],
    },
  },
  novPic: {
    A: {
      1: [6154, 5358, 4729, 4463],
      2: [8869, 7832, 6822, 6391],
      3: [12274, 10708, 9411, 8802],
      4: [16782, 14618, 12830, 11966],
      5: [18663, 16203, 14135, 13184],
      6: [25245, 22048, 19383, 18089],
    },
    B: {
      1: [5701, 5007, 4105, 3886],
      2: [8189, 7190, 5863, 5510],
      3: [11345, 9963, 8077, 7576],
      4: [15481, 13526, 10974, 10278],
      5: [17242, 15016, 12095, 11313],
      6: [23312, 20467, 16565, 15503],
    },
    C: {
      1: [5495, 4809, 3929, 3688],
      2: [7912, 6923, 5627, 5241],
      3: [11000, 9633, 7777, 7240],
      4: [14998, 13065, 10557, 9795],
      5: [16723, 14521, 11640, 10801],
      6: [22620, 19807, 15969, 14829],
    },
  },
  rej: {
    A: {
      1: [11607, 10760, 8893, 6948],
      2: [12933, 11799, 10304, 8357],
      3: [18553, 16886, 14599, 11956],
    },
    B: {
      1: [9673, 8466, 6160, 4807],
      2: [12672, 11173, 9107, 6848],
      3: [18161, 15962, 13020, 9795],
    },
    C: {
      1: [8783, 7420, 5838, 4777],
      2: [10365, 8947, 7165, 6164],
      3: [14865, 12842, 10302, 8840],
    },
  },
  novSin: {
    1: [2594, 2217, 1947, 1893],
    2: [3644, 3046, 2488, 2440],
    3: [4778, 3999, 3503, 3433],
    4: [6424, 5421, 4704, 4604],
  },
  festMatPic: {
    1: [8679, 6916, 5573, 4866],
    2: [13762, 10842, 8491, 7382],
    3: [17351, 13950, 11354, 9634],
    4: [23457, 19007, 15107, 13275],
    5: [26249, 21180, 16806, 14692],
    6: [35095, 28466, 22709, 20008],
  },
  festMatSin: {
    1: [6109, 4075, 3493, 2944],
    2: [9252, 6397, 5386, 4501],
    3: [11883, 8045, 6847, 5749],
    4: [15633, 10621, 8922, 7498],
    5: [17330, 11763, 9993, 8374],
    6: [22944, 15619, 13313, 11063],
  },
  festNovPic: { 1: [7227, 5777, 4891, 4676], 2: [11326, 8998, 7716, 7376] },
  festNovSin: { 1: [4198, 3223, 2318, 2274], 2: [5774, 4456, 3265, 3197] },
  festRejPic: { 1: [6592, 4914, 4360, 3948], 2: [9817, 7227, 6398, 5696] },
  festRejSin: { 1: [5323, 3728, 3135, 2556], 2: [7712, 5386, 4539, 3745] },
};
// VII Convenio, arts. 6–8. Only completed appearances count.
// The tariff for a prospective engagement includes that appearance itself.
function feeGroup(p, next = false) {
  if (p.cat === "Novillada sin picar") return "—";
  if (p.entryGroup) return p.entryGroup;
  const step = p.virtual && S.promotions[p.id].at(-1);
  const entry = step && step.date.startsWith(String(S.year));
  const previous = S?.archive?.at(-1)?.stats?.[p.id];
  const current = S?.stats?.[p.id];
  function classify(st, extra = 0) {
    const n =
      (st?.qualifying ?? (p.virtual ? st?.categoryActs : st?.acts) ?? 0) +
      extra;
    const complete =
      p.cat === "Rejones" ? (st?.completeActs ?? n - extra) + extra : n;
    return n >= 37 && complete >= 30
      ? "A"
      : n >= 13 && complete >= 10
        ? "B"
        : "C";
  }
  const prior = entry
    ? step.entryGroup || "C"
    : S?.year === S?.startYear
      ? classify({ acts: p.acts })
      : classify(previous);
  return [prior, classify(current, Number(next))].sort()[0];
}
function entrant(p, type) {
  return {
    ...p,
    cat: type,
    virtual: true,
    entryGroup:
      type === "Corrida" && ["A", "B"].includes(feeGroup(p)) ? "B" : "C",
  };
}
function engagementFee(p, v, r, type) {
  if (feeder[type] === p.cat) return minFee(entrant(p, type), v, r, type);
  const price = fee(p, v, r, type);
  return p.cat === type
    ? Math.max(
        price,
        minFee({ ...p, entryGroup: feeGroup(p, true) }, v, r, type),
      )
    : price;
}
function minimumDetail(p, v, r, type) {
  let cat = Math.max(0, Math.min(3, (v.cat || 3) - 1)),
    table =
      type === "Corrida"
        ? MIN26.corrida[feeGroup(p)]
        : type === "Novillada picada"
          ? MIN26.novPic[feeGroup(p)]
          : type === "Rejones"
            ? MIN26.rej[feeGroup(p)]
            : type === "Novillada sin picar"
              ? MIN26.novSin
              : type === "Festival"
                ? p.cat === "Rejones"
                  ? MIN26.festRejPic
                  : p.cat === "Novillada picada"
                    ? MIN26.festNovPic
                    : p.cat === "Novillada sin picar"
                      ? MIN26.festNovSin
                      : MIN26.festMatPic
                : null;
  if (!table || !r) return { amount: 0, exact: false };
  if (table[r])
    return {
      amount: table[r][cat],
      exact: type !== "Festival" && type !== "Rejones",
      tableExact: true,
    };
  let max = Math.max(...Object.keys(table).map(Number));
  return {
    amount: Math.ceil((table[max][cat] * r) / max),
    exact: false,
    tableExact: false,
  };
}
function minFee(p, v, r, type) {
  return minimumDetail(p, v, r, type).amount;
}
