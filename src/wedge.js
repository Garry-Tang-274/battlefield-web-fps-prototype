import { clamp, lineOfSight } from "./core.js?rev=20261229-r1";
import { sightProbe } from "./hit-volume.js?rev=20261229-r1";
import { canStack, STACK_REACH } from "./door-order.js?rev=20261229-r1";
import { applyPressure } from "./contact.js?rev=20261229-r1";

// A single remote tool for an opening, not a second fragmentation grenade.
// All times belong to the match, including the cooldown after a lost device.
export const REACH = 2.4,
  ARM = 0.65,
  RECYCLE = 18,
  PRACTICE = 4;
export const newWedge = () => ({
  placed: null,
  ready: 0,
  opened: 0,
  report: null,
});

function handsFree(g) {
  const p = g.player;
  return (
    g.mode !== "challenge" &&
    !p.dead &&
    !p.ride &&
    !p.vehicle &&
    !p.para &&
    !p.vault &&
    !p.dive &&
    !p.slide &&
    !p.rescuing &&
    !p.prepare &&
    !p.operating &&
    !p.using &&
    !p.meleeTime &&
    !p.grenadeTime &&
    !p.fieldTime &&
    !p.switchTime &&
    !p.reloadTime &&
    !p.pumpAt &&
    !g.rainline?.equipped
  );
}

// The plate is fixed to the face that was actually hit. Low sections have
// sloping sides, so clip the tool onto the upper rail instead.
export function wedgePoint(g, eye, dir, reach = REACH, actor = g.player) {
  const { env, target } = sightProbe(g, eye, dir, reach, actor);
  const item = env?.collider.barricade;
  if (!item || target || env.distance <= 0) return null;
  const b = item.collider;
  const tall = item.kind === "seal",
    along = item.row.along;
  if (tall && !(along ? env.normal.x : env.normal.z)) return null;
  const at = { x: item.x, y: b.maxY, z: item.z };
  const axis = along ? "z" : "x";
  const low = along ? b.minZ : b.minX,
    high = along ? b.maxZ : b.maxX;
  at[axis] = clamp(
    eye[axis] + env.distance * dir[axis],
    low + 0.19,
    high - 0.19,
  );
  if (tall) {
    const side = along ? "x" : "z";
    at[side] = eye[side] + env.distance * dir[side];
    at.y = clamp(eye.y + env.distance * dir.y, b.minY + 0.21, b.maxY - 0.21);
  }
  return {
    item,
    at,
    normal: tall ? env.normal : { x: 0, y: 1, z: 0 },
    range: env.distance,
  };
}

export function wedgePrompt(g, eye, dir) {
  const w = g.wedge;
  if (
    !handsFree(g) ||
    w.ready > g.time ||
    !g.player.grounded ||
    g.player.swimming
  )
    return null;
  if (w.placed) {
    if (g.time < w.placed.armed || g.time > w.placed.armed + 3.5) return null;
    return { key: "8", label: "遥控破拆 / TRIGGER" };
  }
  // Manual stack orders also work in modes without autonomous sappers.
  const stack = g.world.map?.id === "bellmarket" && g.bots.length && !g.order;
  const hit = wedgePoint(g, eye, dir, stack ? STACK_REACH : 5.5);
  if (!hit) return null;
  const seal = hit.item.kind === "seal";
  if (hit.range > REACH) {
    if (!g.order && canStack(g, hit, eye))
      return { key: "T", label: "小队门侧待命 / STACK UP" };
    return seal && hit.range <= 5.5
      ? { key: "8", label: "靠近黄叉封板 / MOVE CLOSER" }
      : null;
  }
  return {
    key: "8",
    label: seal ? "安装破门楔 / PLANT WEDGE" : "破拆掩体 / PLANT WEDGE",
  };
}

export function spendWedge(g) {
  if (!g.wedge.placed) return;
  g.wedge.placed = null;
  g.wedge.ready = g.time + (g.mode === "training" ? PRACTICE : RECYCLE);
}

export function stepWedge(g) {
  const w = g.wedge;
  if (w.report && g.time - w.report.time > 0.45) w.report = null;
  if (!w.placed) return;
  if (w.placed.item.collider.disabled || g.player.dead) {
    spendWedge(g);
    return "lost";
  }
  if (!w.placed.lit && g.time >= w.placed.armed) {
    w.placed.lit = true;
    return "armed";
  }
}

// Pressure travels through the opening *after* the targeted panel is gone.
// A second wall still protects the next room. No hit, damage or kill credit.
function pressure(g, at, u, actor) {
  if (
    u === g.player
      ? u.dead || u.vehicle
      : !u.alive || u.passenger || u.insertion
  )
    return;
  if (
    u !== actor &&
    (u === g.player ? 1 : u.team) === (actor === g.player ? 1 : actor.team)
  )
    return;
  const target = { x: u.x, y: u.y + (u === g.player ? u.eye : 1.15), z: u.z };
  const d = Math.hypot(target.x - at.x, target.y - at.y, target.z - at.z);
  if (d < 5 && lineOfSight(at, target, g.world.obstacles))
    applyPressure(g, u, 0.94 * (1 - d / 5));
}

export function openWedge(g, w, actor, hit, refresh) {
  const { item, at } = hit;
  if (item.collider.disabled) return "lost";
  g.world.cut(item, at, refresh);
  w.opened++;
  w.report = { ...at, time: g.time, kind: "breach" };
  pressure(g, at, g.player, actor);
  for (const b of g.bots) pressure(g, at, b, actor);
  return "open";
}

export function useWedge(g, eye, dir, refresh) {
  const w = g.wedge,
    p = g.player;
  if (g.mode === "challenge") return "trial";
  if (!handsFree(g)) return "busy";
  if (w.ready > g.time) return "recycle";
  if (w.placed) {
    const hit = w.placed;
    if (g.time < hit.armed) return "arming";
    spendWedge(g);
    return openWedge(g, w, p, hit, refresh);
  }
  if (!p.grounded || p.swimming) return "ground";
  const hit = wedgePoint(g, eye, dir);
  if (!hit) return "aim";
  w.placed = { ...hit, armed: g.time + ARM, lit: false };
  p.invulnerable = 0;
  p.fieldTime = 0.52;
  return "plant";
}

export function wedgeProgress(g) {
  const hit = g.wedge.placed;
  if (!hit) return null;
  return hit.lit ? 1 : clamp(1 - (hit.armed - g.time) / ARM, 0, 1);
}

export function wedgeReadout(g) {
  const { placed, ready, opened } = g.wedge;
  return {
    state:
      g.mode === "challenge"
        ? "off"
        : placed
          ? g.time >= placed.armed
            ? "armed"
            : "arming"
          : g.time < ready
            ? "charging"
            : "ready",
    readyIn: Math.max(0, (placed?.armed ?? ready) - g.time),
    at: placed ? { ...placed.at } : null,
    kind: placed?.item.kind ?? null,
    opened,
    teams: g.sappers ? [g.sappers[1].opened, g.sappers[-1].opened] : null,
    panels: g.world.barricades
      .filter((b) => b.kind === "seal")
      .map(({ x, z, collider: b, health, row }) => ({
        x,
        z,
        along: row.along,
        open: !!b.disabled,
        health,
      })),
  };
}
