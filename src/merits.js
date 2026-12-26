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
  {
    name: ["极光", "AURORA"],
    palette: ["#152340", "#36418c", "#8275d7", "#4bdcca", "#c1ffe9"],
    goals: [
      ["cuts", 1, "亲手断电", "Cut power"],
      ["clears", 1, "修复终端", "Clear hack"],
    ],
  },
  {
    name: ["碎浪", "SHATTER"],
    palette: ["#213137", "#455964", "#a8c1c3", "#ebead9", "#fa941e"],
    goals: [
      ["disruptions", 2, "部件干扰", "Disruptions"],
      ["armorHits", 4, "裂甲命中", "RIFT hits"],
    ],
  },
  {
    name: ["夜巡", "NIGHTJAR"],
    palette: ["#101f20", "#243b33", "#3c6456", "#82b996", "#efc579"],
    goals: [
      ["spotAssists", 2, "侦察助攻", "Spot assists"],
      ["suppressions", 3, "压制助攻", "Suppressions"],
    ],
  },
  {
    name: ["铁潮", "IRON TIDE"],
    palette: ["#142735", "#385367", "#8da7b2", "#f5e5c7", "#df4d26"],
    goals: [
      ["links", 1, "架设火控器", "Uplink"],
      ["intercepts", 1, "摧毁天线", "Link cut"],
    ],
  },
  {
    name: ["电离层", "ION"],
    palette: ["#120e22", "#293052", "#087f91", "#47e6da", "#fe6e65"],
    goals: [
      ["salvoHits", 2, "火箭齐射命中", "Salvos on target"],
      ["throughKills", 1, "穿透击杀", "Through cover"],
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

function progress(mode, stats, key) {
  if (key === "banked")
    return mode === "salvage" ? Math.floor(stats.deliveries || 0) : 0;
  return Math.floor(stats[key] || 0);
}

// One relevant route per finish, using this round only. Progress from a
// different match can mark a finish as owned but never fill a live bar.
export function meritBoard(g, book) {
  if (g.mode === "training" || g.mode === "challenge") return [];
  const enemyArmor = g.world.fleet.some((v) => v.enabled && v.team === -1);
  const available = (key) => {
    switch (key) {
      case "links":
      case "intercepts":
        return !!g.broadside;
      case "banked":
        return !!g.salvage;
      case "escorted":
        return !!g.escort;
      case "cuts":
        return !!g.blackout && g.attack === 1;
      case "clears":
        return !!g.blackout && g.attack === -1;
      case "disruptions":
      case "armorHits":
      case "vehicles":
        return enemyArmor;
      default:
        return true;
    }
  };
  const board = [];
  for (const [index, row] of MERITS.entries()) {
    let item;
    for (const [key, target, zh, en, unit = ""] of row.goals) {
      if (!available(key)) continue;
      const count = progress(g.mode, g.stats, key);
      const fraction = Math.min(1, count / target);
      if (item && fraction <= item.fraction) continue;
      item = {
        index,
        name: row.name,
        owned: earned(book, row),
        key,
        zh,
        en,
        count,
        target,
        unit,
        fraction,
      };
    }
    if (item) board.push(item);
  }
  return board.sort(
    (a, b) => Number(a.owned) - Number(b.owned) || b.fraction - a.fraction,
  );
}

export function recordMerits(book, mode, stats) {
  const unlocked = [];
  if (mode === "challenge" || mode === "training") return unlocked;
  for (const row of MERITS) {
    const before = earned(book, row);
    for (const [key] of row.goals) {
      const value = progress(mode, stats, key);
      if (value > book[key]) book[key] = value;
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
