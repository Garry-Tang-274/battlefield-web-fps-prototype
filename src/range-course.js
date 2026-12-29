import { GEAR, RIFT } from "./config.js?rev=20261229-r1";
import { entryCue, atExit, race } from "./entry-course.js?rev=20261229-r1";
import { distance } from "./core.js?rev=20261229-r1";
import { screened } from "./smoke.js?rev=20261229-r1";
import { hullCenter } from "./armor.js?rev=20261229-r1";

// Progress comes from actual contacts, movement and equipment events.
// Nothing is scripted onto the island: complete drills early, skip one,
// leave the range or keep playing after the last step.
export function createCourse(
  full,
  rocket = false,
  entry = false,
  previous = null,
) {
  const steps =
    !full && entry
      ? ["plant", "breach", "clear", "exit"]
      : full && rocket
        ? ["drone", "salvo", "direct"]
        : full
          ? ["plate", "armor", "smoke", "slide", "board", "coax"]
          : ["plate", "smoke", "slide"];
  return {
    steps,
    rocket: full && rocket,
    entry: !full && entry ? race(previous) : null,
    current: steps[0],
    done: new Set(),
    skipped: 0,
    shots: 0,
    changed: -10,
  };
}
export function courseEvent(g, action) {
  const c = g.course;
  if (!c?.current) return false;
  if (c.entry && action !== c.current) return false;
  const skip = action === "skip";
  const key = skip ? c.current : action;
  if (!c.steps.includes(key) || c.done.has(key)) return false;
  if (!skip && key === "coax" && ++c.shots < 3) return false;
  if (skip) c.skipped++;
  c.done.add(key);
  if (key !== c.current) return false;
  c.current = c.steps.find((step) => !c.done.has(step)) ?? null;
  c.changed = g.time;
  return true;
}

// Activate plates only at the first real opening. A grenade thrown in
// through a side window before the clock starts cannot pre-clear a run.
export function startEntry(g) {
  if (!g.course?.entry || !courseEvent(g, "breach")) return;
  const e = g.course.entry;
  e.start = g.time;
  e.shots = g.stats.shots;
  for (const t of g.targets) {
    t.alive = true;
    t.model.group.visible = true;
  }
}
export function stepEntry(g) {
  const c = g.course;
  if (!c?.entry || !c.current || c.entry.start === null) return false;
  const e = c.entry;
  if (c.current === "clear") {
    const down = g.targets.reduce((n, t) => n + Number(!t.alive), 0);
    while (e.splits.length < down) e.splits.push(g.time - e.start);
    if (down === g.targets.length) courseEvent(g, "clear");
  }
  if (c.current !== "exit" || !atExit(g.player)) return false;
  e.elapsed = g.time - e.start;
  e.shots = g.stats.shots - e.shots;
  e.record = e.best === null || e.elapsed < e.best;
  if (e.record) e.best = e.elapsed;
  return courseEvent(g, "exit");
}

const plates = (g) => g.targets.find((t) => t.alive);
const orca = (g) =>
  g.world.fleet.find((v) => v.enabled && !v.ai && v.id === "orca");
const aimTips = (g, v) =>
  g.windowed
    ? v
      ? "右键拖动炮塔，Q 放大。"
      : "右键拖动视角，Q 瞄准。"
    : v
      ? "移动鼠标瞄准，按住右键放大。"
      : "按住右键瞄准。";
function cue(g, key) {
  const p = g.player,
    ride = p.ride;
  if (g.course.entry) return entryCue(g, key);
  if (!key)
    return [
      "演练结束 / FINISH",
      "完成 " +
        (g.course.done.size - g.course.skipped) +
        " / " +
        g.course.steps.length +
        " 项，继续自由练习。",
      "Free play · Press P to pause or leave.",
    ];
  if (ride && ride.id !== "orca")
    return [
      "返回训练区 / RANGE",
      "按 E 离开载具，回到靶道。",
      "Leave the vehicle with E and return to the range.",
    ];
  if (ride && key !== "board" && key !== "coax")
    return [
      "徒步演练 / ON FOOT",
      "按 E 下车后继续。",
      "Press E to dismount and continue.",
    ];
  switch (key) {
    case "drone":
      return [
        "雷幕 / RL-12",
        g.rainline.equipped
          ? "右键俯瞰靶场。"
          : "在露天平地按 7 架炮，再按右键俯瞰。",
        g.rainline.equipped
          ? "Right-click to look down on the range."
          : "Press 7 in the open, then right-click.",
      ];
    case "salvo":
    case "direct": {
      const v = g.world.fleet.find((t) => t.dummy);
      const left = Math.ceil(g.rainline.ready - g.time);
      if (left > 0)
        return [
          "重新装填 / RELOAD",
          "还有 " + left + " 秒。下一轮让落区中心对准靶车。",
          "Center the next volley on the tank.",
          v,
        ];
      return [
        "连续覆盖 / SALVO",
        (g.rainline.equipped ? "" : "按 7 架炮，") +
          "右键俯瞰，WASD 对准靶车，左键齐射。",
        (g.rainline.equipped ? "" : "Press 7. ") +
          "RMB sight · WASD move zone · LMB fire.",
        v,
      ];
    }
    case "plate":
      if (p.weapon === RIFT)
        return [
          "切换步枪 / RIFLE",
          "按 1 取出步枪，裂甲只锁定载具。",
          "Press 1. RIFT targets vehicles only.",
          plates(g),
        ];
      return [
        "击倒靶牌 / TARGET",
        aimTips(g, false) + "左键击倒任一靶牌。",
        g.windowed
          ? "RMB drag · Q aim · LMB to drop a plate."
          : "Hold RMB to aim. Fire with LMB.",
        plates(g),
      ];
    case "armor": {
      const v = g.world.fleet.find((j) => j.dummy && j.enabled);
      if (!v || v.destroyed)
        return [
          "等待重置 / RESET",
          "装甲靶正在复位。",
          "Stand by for the armored target.",
        ];
      if (p.weapon !== RIFT)
        return [
          "击破装甲 / ARMOR",
          "按 6 切换裂甲，瞄准靶道尽头左侧的坦克。",
          "Press 6. Aim at the tank at the far left of the range.",
          v,
        ];
      if (screened(g, { x: p.x, y: p.y + p.eye, z: p.z }, hullCenter(v)))
        return [
          "绕开烟幕 / NO LOCK",
          "烟幕会干扰锁定，绕开或等烟散开。",
          "Clear the smoke to restore a lock.",
          v,
        ];
      const shots = Math.ceil(v.health / GEAR[RIFT].damage);
      if (p.reloadTime > 0)
        return [
          "裂甲装填中 / RELOAD",
          "保持瞄准，自动装填后继续发射。",
          "Keep your sights on the tank. RIFT reloads automatically.",
          v,
        ];
      if (!p.inventory[RIFT].mag && !p.inventory[RIFT].reserve)
        return [
          "补充弹药 / REFILL",
          "靠近绿色补给箱按 E，再按 R 装填。",
          "Resupply with E at a green crate. Press R to reload.",
          g.world.supplies.reduce((a, b) =>
            distance(a, p) < distance(b, p) ? a : b,
          ),
        ];
      return [
        "击破装甲 / ARMOR",
        (p.contact === v ? "已锁定，按左键发射。" : "准星变橙后按左键。") +
          "还需 " +
          shots +
          " 发。",
        "Fire on orange · " +
          shots +
          " more " +
          (shots === 1 ? "hit." : "hits."),
        v,
      ];
    }
    case "smoke":
      return [
        "烟幕掩护 / SMOKE",
        p.prepare?.smoke
          ? "松开 Y 投出，或按 X 收起。"
          : "按住 Y 预览落点，松开投烟。",
        "Hold Y for the trajectory. Release to throw.",
      ];
    case "slide":
      return [
        "冲刺滑铲 / SLIDE",
        (p.weapon === RIFT ? "按 1 换回步枪。" : "收起瞄准。") +
          "按住 Shift + W 助跑，再点按 C。",
        "Lower your sights. Sprint with Shift + W, then tap C.",
      ];
    case "board":
    case "coax": {
      if (!ride)
        return [
          "登上岩鲸 / BOARD",
          "跟随箭头靠近岩鲸坦克，按 E 登车。",
          "Follow the arrow to the Orca and board with E.",
          orca(g),
        ];
      if (!ride.power.aux.selected)
        return [
          "切换武器 / COAX",
          "按 N 从主炮切换至并列机枪。",
          "Press N to switch to the coaxial gun.",
        ];
      return [
        "机枪短点射 / BURST",
        aimTips(g, true) + "左键连射三发。",
        "Fire three shots with LMB. Press N for the cannon.",
        plates(g),
      ];
    }
  }
}

export function displayCourse(g, pos) {
  const root = document.getElementById("rangeCourse"),
    c = g.course;
  const mark = document.getElementById("practiceTarget");
  const off =
    !c || g.player.dead || (!c.current && !c.entry && g.time - c.changed > 6);
  if (root.hidden !== off) root.hidden = off;
  if (off) {
    if (!mark.hidden) mark.hidden = true;
    return;
  }
  const [title, zh, en, at] = cue(g, c.current);
  const index = c.current ? c.steps.indexOf(c.current) + 1 : c.steps.length;
  const line = c.entry ? title : index + " / " + c.steps.length + "　" + title;
  const nodes = root.children;
  for (const [i, text] of [line, zh, en].entries())
    if (nodes[i].textContent !== text) nodes[i].textContent = text;
  const target = nodes[3];
  if (target.hidden === !!at) target.hidden = !at;
  let onScreen = false;
  if (at) {
    const p = g.player;
    const azimuth = Math.atan2(at.x - p.x, p.z - at.z) + p.yaw;
    target.firstElementChild.style.transform =
      "rotate(" + azimuth.toFixed(3) + "rad)";
    const metres = Math.round(distance(p, at)) + " m";
    if (target.lastElementChild.textContent !== metres)
      target.lastElementChild.textContent = metres;
    const rise = (at.chassis?.roof ?? (at.training ? 2.06 : 1.4)) + 0.4;
    const v = pos.set(at.x, (at.y ?? 0) + rise, at.z).project(g.camera);
    onScreen =
      v.z >= -1 &&
      v.z < 1 &&
      Math.abs(v.x) < 0.93 &&
      v.y > -0.73 &&
      v.y < 0.65 &&
      (!at.dummy || g.player.contact !== at);
    if (onScreen)
      mark.style.translate =
        Math.round(v.x * innerWidth * 0.5) +
        "px " +
        Math.round(-v.y * innerHeight * 0.5) +
        "px";
  }
  if (mark.hidden === onScreen) mark.hidden = !onScreen;
  const skip = nodes[4];
  const footer = c.entry ? " 重试 / RETRY" : " 跳过本项 / SKIP";
  if (skip.lastChild.nodeValue !== footer) skip.lastChild.nodeValue = footer;
  skip.hidden = !c.current && !c.entry;
  root.classList.toggle("cleared", !c.current);
  const splits = nodes[5];
  splits.hidden = !c.entry || c.entry.start === null;
  if (!splits.hidden)
    for (const [i, node] of [...splits.children].entries()) {
      const split = c.entry.splits[i];
      const display = split == null ? "—" : split.toFixed(2);
      if (node.textContent !== display) node.textContent = display;
      node.classList.toggle("next", i === c.entry.splits.length);
      node.classList.toggle("hit", split != null);
    }
  const step = c.entry ? "entry-" + c.current : line;
  if (root.dataset.step !== step) {
    root.dataset.step = step;
    root.style.setProperty(
      "--course",
      (100 * (index - Number(!!c.current))) / c.steps.length + "%",
    );
    if (
      c.changed >= 0 &&
      !matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      root.animate(
        [
          { translate: "-8px 1px", opacity: 0.65 },
          { translate: "0", opacity: 1 },
        ],
        { duration: 185, easing: "ease-out" },
      );
  }
}
