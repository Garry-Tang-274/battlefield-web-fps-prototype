import {
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261216-r7";
import { flooded } from "./theatre.js?rev=20261216-r7";

// A shared clock survives redeployment and a change of role. The current
// beacon keeps its original job until it goes dark.
export const KITS = {
  medic: {
    name: "医疗 / MEDIC",
    label: "医疗站 / AID",
    hint: "治疗附近步兵，自己救人更快。 / Heal infantry, revive faster.",
    radius: 10,
    life: 14,
    interval: 1,
    cooldown: 26,
  },
  tech: {
    name: "工程 / TECH",
    label: "维修站 / REPAIR",
    hint: "恢复友方载具耐久，补充弹药。 / Repair hulls and resupply.",
    radius: 13,
    life: 16,
    interval: 2,
    cooldown: 30,
  },
  recon: {
    name: "侦察 / RECON",
    label: "侦察台 / SCAN",
    hint: "标出视野内的敌军位置。 / Pulse visible contacts onto the map.",
    radius: 48,
    life: 13,
    interval: 2.5,
    cooldown: 28,
  },
};

export function newField() {
  return { kit: "medic", ready: 0, station: null, pings: [] };
}

export function placeStation(g) {
  const p = g.player,
    f = g.field;
  if (
    g.mode === "challenge" ||
    p.vehicle ||
    p.dead ||
    p.para ||
    p.vault ||
    p.slide ||
    p.dive ||
    p.rescuing ||
    p.meleeTime ||
    p.grenadeTime ||
    p.switchTime > 0 ||
    p.reloadTime > 0 ||
    p.fieldTime > 0
  )
    return "busy";
  if (g.time < f.ready) return "charging";
  if (!p.grounded || flooded(p.x, p.z)) return "ground";
  // Drop beside the operator, not on the far side of a wall or a ledge.
  let spot;
  for (const side of [-1, 1, 0]) {
    const x = p.x + Math.cos(p.yaw) * side * 0.8 - Math.sin(p.yaw) * 0.5;
    const z = p.z - Math.sin(p.yaw) * side * 0.8 - Math.cos(p.yaw) * 0.5;
    const y = surfaceHeight(x, z);
    if (
      Math.max(Math.abs(x), Math.abs(z)) > g.world.limit ||
      flooded(x, z) ||
      Math.abs(y - p.y) > 0.45 ||
      !circleFree(x, z, 0.48, g.world.obstacles, y, 1.3) ||
      !lineOfSight(
        { x: p.x, y: p.y + 0.75, z: p.z },
        { x, y: y + 0.6, z },
        g.world.obstacles,
      )
    )
      continue;
    spot = { x, y, z };
    break;
  }
  if (!spot) return "ground";
  const def = KITS[f.kit];
  f.station = {
    ...spot,
    id: f.kit,
    placed: g.time,
    end: g.time + def.life,
    next: g.time + 0.32,
    restored: 0,
    credits: 0,
    count: 0,
    last: -10,
  };
  f.ready = g.time + def.cooldown;
  p.fieldTime = 0.52;
  g.stats.deployments++;
  return "deployed";
}

function inField(g, at, unit) {
  if (distance(at, unit) > KITS[at.id].radius) return false;
  const car = unit.chassis;
  if (car && at.id !== "recon" && unit.altitude > 1) return false;
  const y =
    unit.y + (car ? car.roof * 0.5 : unit === g.player ? unit.eye : 1.1);
  return lineOfSight(
    { x: at.x, y: at.y + (at.id === "recon" ? 1.65 : 0.64), z: at.z },
    { x: unit.x, y, z: unit.z },
    unit.obstacles || g.world.obstacles,
  );
}

export function medicalBoost(g) {
  const at = g.field?.station;
  return !!(
    at &&
    at.id === "medic" &&
    g.time < at.end &&
    inField(g, at, g.player)
  );
}

function resupply(g, unit, gear) {
  if (unit === g.player) {
    let supplied = false;
    for (let i = 0; i < unit.inventory.length; i++) {
      const ammo = unit.inventory[i],
        cap = gear[i];
      if (ammo.reserve >= cap.reserve) continue;
      ammo.reserve = Math.min(cap.reserve, ammo.reserve + cap.mag);
      supplied = true;
    }
    return supplied;
  }
  if (unit.mag >= 24 || unit.reloadTime > 0) return false;
  unit.mag = 24;
  return true;
}

export function fieldStep(g, gear) {
  const f = g.field,
    at = f.station;
  if (!at) return null;
  if (g.time >= at.end) {
    f.station = null;
    f.pings.length = 0;
    return null;
  }
  if (g.time < at.next) return null;
  const def = KITS[at.id],
    p = g.player,
    recon = at.id === "recon";
  at.last = g.time;
  at.next += def.interval;
  at.count = 0;
  f.pings.length = 0;
  function service(u, team) {
    if ((recon ? team !== -1 : team !== 1) || !inField(g, at, u)) return;
    if (recon) {
      // Report one position at the pulse, not a live handle to a moving unit.
      f.pings.push({
        x: u.x,
        z: u.z,
        y: u.y + (u.chassis?.roof ?? 1.8) + 0.42,
        hull: !!u.chassis,
        until: Math.min(at.end, g.time + 2),
      });
      u.tagUntil = g.time + 2;
      at.count++;
      return;
    }
    if (at.id === "tech" && !u.chassis) {
      if (resupply(g, u, gear)) at.count++;
      return;
    }
    if (u.chassis && at.id !== "tech") return;
    if (g.time - u.lastDamage < 0.65) return;
    const cap = u.chassis?.health ?? 100;
    const amount = Math.max(0, Math.min(cap - u.health, u.chassis ? 38 : 12));
    if (!amount) return;
    u.health += amount;
    if (u !== p) at.restored += amount;
    if (u.chassis) g.stats.repaired += amount;
    else g.stats.healed += amount;
    at.count++;
  }
  if (!p.dead && !p.vehicle) service(p, 1);
  for (const b of g.bots) if (b.alive) service(b, b.team);
  if (at.id !== "medic") {
    for (const v of g.world.fleet)
      if (v.enabled && !v.destroyed && (v.ai || !recon)) service(v, v.team);
  }
  // No points from healing oneself or topping off at the practice range.
  const earned =
    (g.mode === "training" ? 0 : Math.min(10, Math.floor(at.restored / 48))) -
    at.credits;
  at.credits += earned;
  g.stats.score += earned * 10;
  g.stats.support += earned * 10;
  return {
    cue: recon ? "scan" : "repair",
    count: at.count,
    score: earned * 10,
  };
}
