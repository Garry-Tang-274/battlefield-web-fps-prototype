// Each finish has two independent ways to earn it. Save per-round personal
// bests, never accumulate partial actions across matches or count range runs.
export const MERITS = [
  {
    name: ["逆流", "RIPTIDE"],
    palette: ["#162340", "#284080", "#2a77ac", "#0dd3bc", "#bdfbea"],
    goals: [
      ["escorted", 20, "护送", "Escort", " m"],
      ["banked", 3, "入库", "Bank"],
    ],
  },
  {
    name: ["曙光", "DAWN"],
    palette: ["#eae8db", "#b2bfc1", "#586878", "#283748", "#e1a038"],
    goals: [
      ["revives", 1, "救援", "Revive"],
      ["support", 30, "支援分", "Support"],
    ],
  },
  {
    name: ["余烬", "EMBER"],
    palette: ["#1a1820", "#39343d", "#a12c21", "#f14b20", "#ffa333"],
    goals: [
      ["bestChain", 3, "连杀", "Chain"],
      ["vehicles", 2, "摧毁载具", "Vehicles down"],
    ],
  },
];

export function bests(saved) {
  const book = {};
  for (const row of MERITS)
    for (const [key] of row.goals) {
      const value = saved?.[key];
      book[key] = Number.isSafeInteger(value) && value > 0 ? value : 0;
    }
  return book;
}
export const earned = (book, row) =>
  row.goals.some(([key, target]) => book[key] >= target);

export function recordMerits(book, mode, stats) {
  const unlocked = [];
  if (mode === "challenge" || mode === "training") return unlocked;
  for (const row of MERITS) {
    const before = earned(book, row);
    for (const [key] of row.goals) {
      const value =
        key === "banked"
          ? mode === "salvage"
            ? stats.deliveries
            : 0
          : stats[key];
      if (value > book[key]) book[key] = Math.floor(value);
    }
    if (!before && earned(book, row)) unlocked.push(row);
  }
  return unlocked;
}

export function meritHint(book, row) {
  const labels = row.goals.map(([key, target, zh, en, unit = ""]) => {
    const progress = book[key] + "/" + target + unit;
    return [zh + " " + progress, en + " " + progress];
  });
  return [
    "单局　" + labels[0][0] + " 或 " + labels[1][0],
    "One round: " + labels[0][1] + " or " + labels[1][1],
  ];
}
