import { distance } from "./core.js?rev=20261226-r3";

const raided = (q) =>
  q.owner === 1 ? q.red > 0 : q.owner === -1 && q.blue > 0;

// Losing the last defender makes "contested" false, not safe. Read the
// flag counts, never unobserved contacts outside its capture radius.
export function atRisk(g, q) {
  if (q.contested || raided(q)) return true;
  const old = g.columns?.footholds?.get(q);
  return !!(old && old.owner === q.owner && old.clearAt > g.time);
}

function available(g, b, q) {
  return (
    b.team === q.owner &&
    b.alive &&
    !b.passenger &&
    !b.insertion &&
    !b.assisting &&
    !b.rampGoal &&
    g.player.medic !== b &&
    !(g.order && b.team === 1 && !b.squad) &&
    b.column.task !== "relief" &&
    b.lane === b.column.lane
  );
}

// A lone raider can be met by two available soldiers in the lead
// squad, already on the point or within a short sprint of the circle.
export function leadCovers(g, q) {
  const intruders = q.owner === 1 ? q.red : q.blue;
  if (intruders > 1 || Math.abs(q.progress) < 0.5) return false;
  let count = 0;
  for (const b of g.bots) {
    if (
      b.column.rank === 0 &&
      b.column.post === q &&
      available(g, b, q) &&
      !b.evade &&
      distance(b, q) < q.radius + 18
    ) {
      count++;
      if (count === 2) return true;
    }
  }
  return false;
}

function selectGuard(g, q) {
  const local = g.bots.filter(
    (b) => available(g, b, q) && !b.evade && distance(b, q) < q.radius + 7,
  );
  // Prefer a marksman for overwatch and keep a close-range runner moving.
  const cost = (b) =>
    distance(b, q) + (b.gun?.id === "dmr" ? -7 : b.gun?.id === "smg" ? 5 : 0);
  local.sort((a, b) => cost(a) - cost(b));
  return {
    crew: local.slice(0, local.length >= 5 ? 2 : 1),
    // A lone survivor checks the perimeter for one reinforcement window.
    // A group covers the lead element's advance to the next district.
    until: g.time + (local.length > 1 ? 32 : 10),
  };
}

// Only a change of ownership can leave a rear guard, never the initial
// deployment or an incoming respawn. Keep the squad's objective and lane.
export function secureGround(g) {
  const posts = (g.columns.footholds ??= new Map());
  const orders = new Map();
  for (const q of g.world.points) {
    let record = posts.get(q);
    if (!record || record.owner !== q.owner) {
      const guard = record && q.owner ? selectGuard(g, q) : null;
      record = { owner: q.owner, clearAt: 0, guard };
      posts.set(q, record);
    }
    // Let a brief break in contact clear before reversing a relief column.
    if (raided(q)) record.clearAt = g.time + 4.5;
    const guard = record.guard;
    if (!guard || g.time >= guard.until || !guard.crew.length) continue;
    guard.crew = guard.crew.filter(
      (b) => available(g, b, q) && distance(b, q) < q.radius + 20,
    );
    for (const [i, b] of guard.crew.entries()) {
      if (b.column.post === q) continue;
      orders.set(b, {
        post: q,
        lane: b.column.lane,
        task: i ? "picket" : "secure",
      });
    }
  }
  return orders;
}

// Cover each other's arc; the forward picket drops inside the boundary
// if the point itself comes under pressure. Both still use normal routes.
export function securityGoal(b, q, stride, opposing) {
  const second = b.duty === "picket";
  const side = (q.x < 0 ? -1 : 1) * (second ? -1 : 1);
  const outside = second && !opposing;
  const x = q.x + q.radius * (side * (outside ? 0.92 : 0.43) + stride * 0.24);
  const z = q.z - b.team * q.radius * ((outside ? 0.88 : 0.52) + stride * 0.18);
  return { x, z, stop: 1.4 };
}
