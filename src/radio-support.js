// A squad radio buys time or cover, not a remote kill. The courier never
// changes the current order, equipment slot or the physical position of a unit.
import {
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import { flooded } from "./theatre.js?rev=20261226-r1";
import { releaseSmoke } from "./smoke.js?rev=20261226-r1";
import { GEAR } from "./config.js?rev=20261226-r1";
import { repairSystem } from "./hull-fault.js?rev=20261226-r1";
import { runPlan, runStep, RUN_RADIUS } from "./breach-run.js?rev=20261226-r1";

export const RADIO = {
  supply: {
    name: "补给机 / SUPPLY",
    key: "4",
    cost: 60,
    delay: 5,
    life: 20,
    radius: 11,
  },
  screen: {
    name: "烟幕带 / SCREEN",
    key: "5",
    cost: 75,
    delay: 3,
    life: 1.2,
    radius: 5.4,
  },
  breach: {
    name: "破障航线 / BREACH",
    key: "6",
    cost: 100,
    delay: 6,
    life: 6,
    radius: RUN_RADIUS,
  },
};
export const LINK_RADIUS = 130;
export const RELAY_RADIUS = 32;
export const DISPATCH_GAP = 28;

export function newRadio() {
  return {
    charge: 100,
    ready: 0,
    flight: null,
    preview: null,
    prev: 0,
    along: false,
  };
}

// Only known allies relay a request. Check static terrain, not the presence
// of enemy soldiers or vehicles (the preview must never become a radar).
function inRange(g, at) {
  return (
    distance(g.player, at) <= LINK_RADIUS ||
    g.bots.some(
      (b) =>
        b.team === 1 &&
        b.alive &&
        !b.insertion &&
        distance(b, at) <= RELAY_RADIUS,
    )
  );
}
function ground(g, x, z, r) {
  if (Math.max(Math.abs(x), Math.abs(z)) + r > g.world.limit || flooded(x, z))
    return null;
  const y = surfaceHeight(x, z);
  return circleFree(x, z, r, g.world.colliders, y + 0.12, 41)
    ? { x, y, z }
    : null;
}
function openSite(g, at) {
  for (const d of [0, 2, 4.5, 6]) {
    for (let i = 0; i < (d ? 12 : 1); i++) {
      const a = (i * Math.PI) / 6;
      const point = ground(
        g,
        at.x + d * Math.cos(a),
        at.z + d * Math.sin(a),
        1.56,
      );
      if (point && inRange(g, point)) return point;
    }
  }
  return null;
}
export function radioPlan(g, kind, at) {
  if (!g.radio || !RADIO[kind] || !at || g.player.dead) return null;
  const def = RADIO[kind],
    r = g.radio,
    p = g.player;
  const base = { kind, x: at.x, z: at.z, sites: [], reason: "" };
  if (g.time < r.ready)
    base.reason = "冷却 / READY IN " + Math.ceil(r.ready - g.time) + "s";
  else if (r.charge < def.cost)
    base.reason = "支援点不足 / NEED " + Math.ceil(def.cost - r.charge);
  else if (!inRange(g, at)) base.reason = "超出友军范围 / OUT OF RANGE";
  else if (kind === "supply") {
    const site = openSite(g, at);
    if (!site) base.reason = "上空受阻 / NO AIRSPACE";
    else {
      Object.assign(base, site);
      base.sites.push(site);
    }
  } else {
    const d = distance(p, at);
    // A screen spans the advance, rather than hiding just the requester.
    let x = d > 1 ? (p.z - at.z) / d : Math.cos(p.yaw);
    let z = d > 1 ? (at.x - p.x) / d : -Math.sin(p.yaw);
    if (r.along) [x, z] = [z, -x];
    if (kind === "breach") return runPlan(g, base, x, z);
    for (let i = -2; i <= 2; i++) {
      const site = ground(g, at.x + 7 * i * x, at.z + 7 * i * z, 0.35);
      if (site) base.sites.push(site);
    }
    if (base.sites.length < 3) base.reason = "落点不足 / NEED OPEN SKY";
  }
  return base;
}
export function dispatch(g, kind, at) {
  // Always repeat the preview checks when confirming. A relay may be down.
  const plan = radioPlan(g, kind, at);
  if (!plan || plan.reason) return plan;
  const r = g.radio,
    def = RADIO[kind];
  r.charge -= def.cost;
  r.ready = g.time + DISPATCH_GAP;
  r.preview = null;
  g.stats.requests++;
  const arrival = g.time + def.delay;
  r.flight = {
    ...plan,
    start: g.time,
    arrival,
    end: arrival + def.life,
    arrived: false,
    sent: 0,
    next: arrival,
  };
  return plan;
}

function services(g, flight) {
  const { player: p, world: w } = g;
  const origin = { x: flight.x, y: flight.y + 2.9, z: flight.z };
  const inReach = (u, h) =>
    distance(flight, u) <= RADIO.supply.radius &&
    Math.abs(u.y - flight.y) < 2.35 &&
    lineOfSight(origin, { x: u.x, y: u.y + h, z: u.z }, w.colliders);
  let supplied = false;
  if (!p.dead && !p.vehicle && !p.para && inReach(p, p.eye)) {
    p.inventory.forEach((a, i) => {
      const before = a.reserve;
      if (before < GEAR[i].reserve)
        a.reserve = Math.min(GEAR[i].reserve, a.reserve + GEAR[i].mag);
      if (a.reserve !== before) supplied = true;
    });
    // One ordnance top-up per call, not a new grenade on every pulse.
    if (!flight.issued) {
      if (p.smokes < 2 || p.grenades < 2) supplied = true;
      p.smokes = Math.max(2, p.smokes);
      p.grenades = Math.max(2, p.grenades);
      flight.issued = true;
    }
  }
  let aided = 0;
  for (const b of g.bots) {
    if (
      b.team !== 1 ||
      !b.alive ||
      b.passenger ||
      b.insertion ||
      !inReach(b, 1.25)
    )
      continue;
    const capacity = b.gun?.mag ?? 24;
    if (b.mag < capacity / 2 && !(b.reloadTime > 0)) b.mag = capacity;
    if (g.time - b.lastDamage < 2 || b.health >= 100) continue;
    b.health = Math.min(100, b.health + 13);
    aided++;
  }
  for (const v of w.fleet) {
    if (
      !v.enabled ||
      v.destroyed ||
      v.team !== 1 ||
      v.altitude > 1 ||
      v.health >= v.chassis.health ||
      g.time - v.lastDamage < 2 ||
      !inReach(v, v.chassis.roof * 0.54)
    )
      continue;
    v.health = Math.min(v.chassis.health, v.health + 24);
    repairSystem(v);
    if (v === p.ride) supplied = true;
    else aided++;
  }
  if (
    !p.dead &&
    !p.vehicle &&
    !p.para &&
    p.health < 100 &&
    g.time - p.lastDamage >= 2 &&
    inReach(p, p.eye)
  ) {
    p.health = Math.min(100, p.health + 13);
    supplied = true;
  }
  g.stats.serviced += aided;
  return supplied;
}

export function radioStep(g, dt, impact) {
  const r = g.radio;
  if (!r) return;
  const s = g.stats;
  // Live play trickles in a small reserve. Support/assists and time on
  // objective give the fastest refill. The radio never funds its own calls.
  const total =
    s.score * 0.07 +
    s.support * 0.13 +
    s.objectiveTime * 1.05 +
    s.revives * 9 +
    s.assists * 4;
  r.charge = Math.min(
    100,
    r.charge + Math.max(0, total - r.prev) + (g.player.dead ? 0 : dt * 0.22),
  );
  r.prev = total;
  const f = r.flight;
  if (f?.kind === "breach") {
    runStep(g, f, impact);
    if (!f.arrived && f.sent === f.sites.length) {
      f.arrived = true;
      return "breached";
    }
    if (g.time >= f.end) r.flight = null;
    return;
  }
  if (!f || g.time < f.arrival) return;
  const arrived = !f.arrived;
  f.arrived = true;
  if (f.kind === "screen") {
    while (f.sent < f.sites.length && g.time >= f.arrival + f.sent * 0.21)
      releaseSmoke(g, f.sites[f.sent++]);
  } else if (g.time >= f.next && g.time < f.end) {
    f.next += 2;
    if (services(g, f) && !f.notified) {
      f.notified = true;
      if (!arrived) return "supplied";
    }
  }
  if (g.time >= f.end + (f.kind === "supply" ? 2 : 0)) r.flight = null;
  if (arrived) return "arrive";
}
