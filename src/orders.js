// Ground orders affect only the player's own squad. An order carries
// coordinates, never a live actor reference; ordinary nav, aid and evasion
// remain in charge of actually getting each teammate there.
import { clamp, distance } from "./core.js?rev=20261229-r4";
import { activePoint, carries, home } from "./modes.js?rev=20261229-r4";
import { cutoff } from "./signal-run.js?rev=20261229-r4";
import { salvageTarget } from "./salvage.js?rev=20261229-r4";
import {
  doorOrder,
  doorSlot,
  trackDoor,
} from "./door-order.js?rev=20261229-r4";
import { flooded } from "./theatre.js?rev=20261229-r4";

export const orderNames = {
  rally: "集结 / RALLY",
  stack: "门侧待命 / STACK",
  clear: "突入 / CLEAR",
  task: "任务 / OBJECTIVE",
  follow: "随行 / FOLLOW",
  guard: "驻守 / HOLD",
  release: "自由行动 / RELEASE",
};
export const orderName = (order) =>
  order?.cutoff
    ? "截击 / CUTOFF"
    : (orderNames[order?.kind] ?? orderNames.rally);

// An objective with an attached order gets one combined world marker. A
// separate rally on the ground, or an orbit, still needs its own marker.
export function orderedMarker(g, order) {
  if (!order || order.cutoff) return null;
  if (order.relayId) return "Relay" + order.relayId;
  if (order.label)
    return g.broadside
      ? "Ship" + order.label
      : g.escort
        ? "Flight" + order.label
        : order.label;
  if (order.kind !== "task") return null;
  if (g.signal) return carries(g, g.player) ? "Home" : "Link";
  if (g.salvage) return g.player.haul ? "Bank" : "Cargo";
  return null;
}

function nearest(list, player) {
  let choice,
    best = Infinity;
  for (const item of list) {
    const d = distance(item, player);
    if (d < best) {
      best = d;
      choice = item;
    }
  }
  return choice;
}

// Prioritize unsecured flags. Escort and signal orders follow the moving
// objective; a bank or dropped case is chosen again when the cargo changes.
function task(g) {
  const p = g.player;
  if (g.broadside) return nearest(g.broadside.lanes, p);
  if (g.escort)
    return nearest(
      g.escort.lanes.filter((q) => !q.locked),
      p,
    );
  if (g.salvage) return salvageTarget(g);
  if (g.signal?.side === -1) return cutoff(g.signal, 16);
  if (g.signal) return carries(g, p) ? home(1) : g.signal;
  const flags = g.world.points.filter((q) => activePoint(g, q));
  if (g.blackout) {
    const panels = flags.map((q) => q.panel).filter((t) => t.state !== "off");
    // Cover or clear the closest live breach. Don't march back to a
    // cabinet that has already gone dark on an otherwise active line.
    return (
      nearest(
        panels.filter((t) => t.state === "armed"),
        p,
      ) || nearest(panels, p)
    );
  }
  return (
    nearest(
      flags.filter((q) => q.owner !== 1 || q.contested),
      p,
    ) || nearest(flags, p)
  );
}

export function orderAt(g, kind, marker) {
  if (kind === "stack") return marker ? doorOrder(g, marker) : null;
  const p = g.player;
  const dest = kind === "rally" ? marker : kind === "task" ? task(g) : p;
  if (
    !dest ||
    (kind === "rally" &&
      dest.relayId &&
      !g.escort?.lanes.some(
        (q) => q.id === dest.relayId && !q.locked && q.relay && !q.relay.team,
      )) ||
    (dest === p && (p.vehicle || p.para || p.swimming || flooded(p.x, p.z)))
  )
    return null;
  const duration =
    kind === "follow" ? 60 : kind === "guard" ? 45 : g.columns ? 36 : 22;
  return {
    kind,
    x: dest.x,
    z: dest.z,
    heading: p.yaw,
    ...(kind === "task" && g.signal && { cutoff: g.signal.side === -1 }),
    relayId: kind === "rally" ? dest.relayId : undefined,
    label:
      kind === "rally"
        ? dest.label
        : kind === "task" && !g.salvage
          ? (dest.id ?? "")
          : "",
    until: g.time + duration,
    nextUpdate: g.time + 0.5,
  };
}

export function trackOrder(g, dt) {
  const o = g.order,
    p = g.player;
  if (g.time >= o.until) return false;
  if (o.panel != null) return trackDoor(g, o);
  if (o.relayId) {
    const q = g.escort?.lanes.find((q) => q.id === o.relayId);
    if (!q || q.locked || !q.relay || q.relay.team) return false;
  }
  if (o.kind === "follow") {
    if (p.dead || p.vehicle) return false;
    // Wait on the bank rather than telling infantry to walk into a strait.
    if (!p.swimming && !p.para && !flooded(p.x, p.z)) {
      o.x = p.x;
      o.z = p.z;
      // A glance over the shoulder must not swap both formation slots.
      if (Math.hypot(p.vx, p.vz) > 2) {
        const turn = Math.atan2(-p.vx, -p.vz) - o.heading;
        o.heading += clamp(
          Math.atan2(Math.sin(turn), Math.cos(turn)),
          -dt * 2,
          dt * 2,
        );
      }
    }
  } else if (
    o.kind === "task" &&
    (g.signal || g.salvage || g.broadside) &&
    (g.time >= o.nextUpdate ||
      (g.signal && !!o.cutoff !== (g.signal.side === -1)))
  ) {
    if (p.dead) return false;
    const dest = g.broadside?.lanes.find((q) => q.id === o.label) || task(g);
    o.x = dest.x;
    o.z = dest.z;
    if (g.signal) o.cutoff = g.signal.side === -1;
    o.nextUpdate = g.time + 0.5;
  }
  return true;
}

export function squadSlot(g, b, nav) {
  if (g.order.panel != null) return doorSlot(g, b, nav);
  const o = g.order,
    side = b.id === 2 ? 0 : b.id === 1 ? -1 : 1;
  const follow = o.kind === "follow",
    guard = o.kind === "guard";
  const lateral = side * (guard ? 5.7 : 3.3);
  const depth = follow
    ? side
      ? 2.8
      : 6.25
    : guard
      ? side
        ? -2
        : 5.6
      : side
        ? 0
        : 3.4;
  const angle = follow || guard ? o.heading : 0;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const edge = g.teamSize > 6 ? 295 : 78;
  return {
    x: clamp(o.x + c * lateral + s * depth, -edge, edge),
    z: clamp(o.z - s * lateral + c * depth, -edge, edge),
    stop: follow ? 1.25 : 1.9,
  };
}
