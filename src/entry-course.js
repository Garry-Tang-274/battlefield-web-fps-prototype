// Bellmarket shop 131. Share the south seal and north doorway with the
// collision plan so the race cannot start at a neighbouring storefront.
import { shops, faces } from "./bellmarket-plan.js?rev=20261229-r3";
import { distance } from "./core.js?rev=20261229-r3";

const shop = shops[0];
const south = faces(shop).find((f) => f.kind === "seal");
const north = faces(shop).find((f) => f.side === "N");
// Keep High Noon on the same deployment line as the rest of the team.
export const MARKET_START = { x: south.x, z: south.z + 9.22, yaw: 0 };
export const ENTRY_START = { x: south.x, z: south.z + 2.22, yaw: 0 };
export const EXIT = { x: north.x, z: north.z - 3.35, y: 0 };
export const EXIT_RADIUS = 1.74;
export const PLATES = [
  [shop.x, shop.z - 2.7, 0],
  [shop.x - 4.9, shop.z + 0.3, 0.92],
  [shop.x + 4.9, shop.z - 0.82, -0.8],
  [shop.x - 4.3, north.z - 5.7, 0.35],
].map(([x, z, turn]) => ({ x, z, yaw: Math.PI + turn }));

export const entrySeal = (item) =>
  item?.kind === "seal" && item.x === south.x && item.z === south.z;

// A retry keeps only the fastest completed run, not a synthetic best
// for each plate. No practice record is written to the career profile.
export function race(previous = null) {
  const best =
    typeof previous === "number" ? previous : (previous?.best ?? null);
  const pace = previous?.record ? previous.splits : previous?.pace;
  return {
    start: null,
    elapsed: null,
    best,
    shots: 0,
    record: false,
    splits: [],
    pace: pace?.slice() ?? [],
    target: best,
  };
}

function difference(e) {
  const n = e.splits.length;
  if (e.elapsed !== null)
    return e.target === null ? null : e.elapsed - e.target;
  return n && e.pace.length >= n ? e.splits[n - 1] - e.pace[n - 1] : null;
}
export function entryReadout(g) {
  const e = g.course?.entry;
  if (!e) return null;
  const elapsed = e.elapsed ?? (e.start === null ? null : g.time - e.start);
  return {
    elapsed,
    best: e.best,
    record: e.record,
    finish: { ...EXIT },
    splits: e.splits.slice(),
    difference: difference(e),
    down: e.start === null ? 0 : g.targets.filter((t) => !t.alive).length,
    shots:
      e.start === null
        ? 0
        : e.elapsed === null
          ? g.stats.shots - e.shots
          : e.shots,
  };
}

export function entryNeedsReset(g, key) {
  if (key !== "plant" && key !== "breach") return false;
  const panel = g.world.barricades.find(entrySeal);
  return (
    !panel ||
    panel.collider.disabled ||
    (g.wedge.placed ? !entrySeal(g.wedge.placed.item) : key === "breach")
  );
}

export function entryCue(g, key) {
  const { elapsed, down, shots, record, difference, splits } = entryReadout(g);
  const delta =
    difference === null
      ? ""
      : "  ·  " + (difference > 0 ? "+" : "") + difference.toFixed(2) + " s";
  if (!key) {
    const dash = (elapsed - splits.at(-1)).toFixed(2);
    return [
      (record ? "新纪录 / BEST" : "完成 / TIME") +
        " · " +
        elapsed.toFixed(2) +
        " s" +
        delta,
      "4 靶 · " + shots + " 发 · 末靶到冲线 " + dash + " 秒",
      "4 plates · " + shots + " shots · Last leg " + dash + " s",
    ];
  }
  if (key === "plant" || key === "breach") {
    const panel = g.world.barricades.find(entrySeal);
    if (entryNeedsReset(g, key))
      return [
        "重新就位 / RESET",
        "起点已变，按 K 重新开始。",
        "Press K to restore the starting door.",
      ];
    if (key === "plant")
      return [
        "破门竞速 / ENTRY",
        "对准黄叉，按 8 安装破门楔。",
        "Aim at the yellow X. Press 8 to plant.",
        panel,
      ];
    return [
      "退后 / STAND BACK",
      "绿灯亮起再按 8，破门开始计时。",
      "Press 8 on green to breach and start the clock.",
    ];
  }
  if (key === "clear") {
    const next = g.targets.find((t) => t.alive);
    return [
      "清房 / CLEAR · " + down + " / " + PLATES.length + delta,
      down === 3 && next?.z < north.z
        ? "穿过北门，街上还有一靶。"
        : "用枪击倒四靶，瞄准头部更快。",
      down === 3 && next?.z < north.z
        ? "Last plate outside the north door."
        : "Drop four plates. Aim for the head.",
      next,
    ];
  }
  return [
    "冲线 / EXIT" + delta,
    "冲进北门外的青色光圈。",
    "Sprint into the ring outside the north door.",
    EXIT,
  ];
}

export function atExit(p) {
  return (
    !p.dead &&
    !p.ride &&
    !p.para &&
    p.y < 1.2 &&
    distance(p, EXIT) <= EXIT_RADIUS
  );
}
