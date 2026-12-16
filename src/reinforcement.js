import { circleFree, distance, surfaceHeight } from "./core.js?rev=20261216-r7";
import { carries, isRange } from "./modes.js?rev=20261216-r7";
import { flooded } from "./theatre.js?rev=20261216-r7";

// A rejoin is a new infantry life, never a move command. Probe the short
// walk out from a squadmate so a nearby wall cannot put the two apart.
function nearby(g, mate) {
  const walls = g.world.obstacles;
  for (const i of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const a = mate.yaw + (i * Math.PI) / 4,
      dx = 4 * Math.sin(a),
      dz = 4 * Math.cos(a);
    const x = mate.x + dx,
      z = mate.z + dz;
    if (Math.max(Math.abs(x), Math.abs(z)) > 296) continue;
    const at = { x, z, yaw: mate.yaw };
    if (g.bots.some((b) => b.alive && distance(b, at) < 2.6)) continue;
    if (
      g.world.fleet.some(
        (v) =>
          v.enabled && !v.destroyed && v.altitude < 2 && distance(v, at) < 4.5,
      )
    )
      continue;
    let pass = true,
      last = mate.y;
    for (let n = 1; n <= 10; n++) {
      const u = mate.x + (dx * n) / 10,
        v = mate.z + (dz * n) / 10,
        y = surfaceHeight(u, v);
      if (
        flooded(u, v) ||
        Math.abs(y - last) > 0.44 ||
        !circleFree(u, v, n === 10 ? 0.8 : 0.44, walls, y)
      ) {
        pass = false;
        break;
      }
      last = y;
    }
    if (pass) return at;
  }
  return null;
}

// The interface periodically refreshes these candidates. The authoritative
// check runs again in redeploy(), never trusting a cached map position.
export function squadPost(g, id) {
  const b = g.bots[id];
  if (
    !g.player.dead ||
    g.teamSize <= 6 ||
    isRange(g.mode) ||
    b?.team !== 1 ||
    b.squad !== 0 ||
    b.id !== id
  )
    return null;
  if (b.insertion) return { status: "伞降 / DROP" };
  if (b.passenger) return { status: "乘车 / RIDING" };
  if (!b.alive) return { status: "倒地 / DOWN" };
  if (carries(g, b)) return { status: "运送 / CARGO" };
  if (b.assisting || b === g.player.medic) return { status: "救援 / AID" };
  if (
    b.evade ||
    b.underFire > 0 ||
    g.time - Math.max(b.lastDamage, b.lastFired) < 3 ||
    g.bots.some(
      (other) => other.team < 0 && other.alive && distance(other, b) < 29,
    ) ||
    g.world.fleet.some(
      (v) =>
        v.enabled &&
        !v.destroyed &&
        v.team < 0 &&
        v.altitude < 14 &&
        distance(v, b) < 29,
    )
  )
    return { status: "交战 / BUSY" };
  const spot = nearby(g, b);
  return spot ? { status: "加入 / JOIN", spot } : { status: "受阻 / BLOCKED" };
}
