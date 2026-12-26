import { DIFFICULTIES, GEAR } from "./config.js?rev=20261226-r3";
import { distance, lineOfSight } from "./core.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";
import { launchRound } from "./ballistics.js?rev=20261226-r3";

// Logical roster positions include the human leader, even though the blue
// AI array does not. Slot 2 always keeps its rifle and RIFT specialist job.
export function infantryKit(team, role, size) {
  const n = role + (size > 6 && team === 1 ? 1 : 0);
  if (size > 6 ? n % 4 === 1 : n === 1) return GEAR[1];
  if (n % 8 === 3) return GEAR[3];
  return GEAR[0];
}

// Keep the catalogue's cadence, magazines, falloff, voice and movement.
// AI lethality is tuned separately: even a veteran S-82 headshot is <50.
const profiles = {};
for (const [level, difficulty] of Object.entries(DIFFICULTIES)) {
  profiles[level] = {};
  for (const [gun, damage, head] of [
    [GEAR[0], 15, 1.5],
    [GEAR[1], 11, 1.5],
    [GEAR[3], 30, 1.35],
  ]) {
    profiles[level][gun.id] = {
      ...gun,
      damage: damage * difficulty.damage,
      head,
    };
  }
}

// Difficulty prices a duel with the player, not every exchange across
// the map. Relay fire, covering fire and bot duels use the same baseline.
export function engagement(g, b, target) {
  return b.team === -1 &&
    target &&
    (target === g.player || target === g.player.ride)
    ? g.difficulty
    : "regular";
}

export function infantryWeapon(g, b, target = b.target) {
  return profiles[engagement(g, b, target)][b.gun?.id ?? "ar"];
}

export function lowMagazine(b) {
  return b.mag <= (b.gun ?? GEAR[0]).mag * 0.25;
}

// Observation range is deliberately shorter than bullet travel. A VX-9
// closes the gap rather than announcing itself at the far end of a street.
export function infantryReach(b) {
  return b.gun?.id === "smg" ? 42 : b.gun?.id === "dmr" ? 92 : 60;
}

export const OPTIC_MIN = 14;

// The lead pair can cross under a shouldered rifle. Read the actual bore,
// never the opponent, navigation goal or the centre of the monitor. The
// same eased knee bend moves the helmet, muzzle and hit volumes together.
export function firingLane(g) {
  const p = g.player;
  if (
    p.dead ||
    p.vehicle ||
    p.para ||
    p.reloadTime ||
    p.switchTime ||
    p.operating ||
    p.rescuing ||
    p.prepare ||
    p.vault ||
    p.dive ||
    (p.ads <= 0.52 && g.time - p.lastShot >= 0.16)
  )
    return null;
  return {
    x: p.x + p.offsetX,
    y: p.y + p.eye,
    z: p.z + p.offsetZ,
    dx: -Math.sin(p.yaw + p.sideKick),
    dz: -Math.cos(p.yaw + p.sideKick),
    slope: Math.tan(p.pitch + p.recoil),
  };
}

export function lowCrossing(g, b, lane) {
  if (
    b.team !== 1 ||
    !b.alive ||
    b.insertion ||
    b.passenger ||
    b.evade ||
    b.assisting ||
    b.operating ||
    b.screenCast ||
    b.arc ||
    b === g.player.medic
  )
    return false;
  const now = g.time;
  if (lane && now >= (b.checkLaneAt ?? 0)) {
    const x = b.x - lane.x,
      z = b.z - lane.z;
    const along = x * lane.dx + z * lane.dz;
    const gap = x * lane.dz - z * lane.dx;
    // A runner needs to dip before the helmet enters the line. Only
    // consider the next short step, not a projection of the entire path.
    const next =
      gap + 0.17 * ((b.strideX || 0) * lane.dz - (b.strideZ || 0) * lane.dx);
    const y = lane.y + lane.slope * along - b.y;
    if (
      along > 0.6 &&
      along < 14 &&
      y > 1.31 &&
      y < 1.94 &&
      (Math.abs(gap) < 0.51 || gap * next <= 0 || Math.abs(next) < 0.51)
    ) {
      b.checkLaneAt = now + 0.083;
      const at = { x: b.x, y: b.y + y, z: b.z };
      if (!screened(g, lane, at) && lineOfSight(lane, at, g.world.obstacles))
        b.crossLowUntil = now + 0.39;
    }
  }
  return now < b.crossLowUntil;
}

// Only build the warning while the firing lane is clear. Walking, taking
// pressure, changing targets or losing sight means starting over, not
// banking a nearly complete shot for the next peek.
export function readySight(b, enemy, moving, dt) {
  if (b.gun.id !== "dmr") return true;
  const range = distance(b, enemy);
  if (range < OPTIC_MIN) {
    b.sightHold = 0;
    return true;
  }
  if (moving || b.pressure > 0.22 || b.underFire > 0) {
    b.sightHold = 0;
    return false;
  }
  const seconds = 0.56 + Math.max(0, range - 24) * 0.005;
  b.sightHold = Math.min(1, b.sightHold + dt / seconds);
  return b.sightHold === 1;
}

export function volley(g, b, enemy, moving) {
  const gun = b.gun ?? GEAR[0];
  const range = distance(b, enemy);
  const pressure = b.pressure || 0;
  const steady = !moving && (b.duck > 0.22 || b.coverDest?.kind === "support");
  const base = DIFFICULTIES[engagement(g, b, enemy)].spread;
  let spread =
    base * (steady ? 0.84 : 1) * (1 + pressure * 0.85 + (b.burst || 0) * 0.046);
  let count, pause;
  if (gun.id === "smg") {
    const careful = range > 26 || pressure > 0.42;
    const close = range < 15 && !careful;
    count = careful ? 3 : close ? 6 : 4;
    pause = close ? 0.72 : careful ? 1.02 : 0.84;
    spread *= (moving ? 1.06 : 1) * (range > 26 ? 1.47 : 1.1);
  } else if (gun.id === "dmr") {
    count = 1;
    pause = gun.interval;
    spread *=
      range < OPTIC_MIN ? (moving ? 1.52 : 0.89) : range < 24 ? 0.52 : 0.27;
  } else {
    const careful = range > 36 || pressure > 0.42;
    const close = range < 13 && !careful;
    count = careful ? 2 : close ? 4 : 3;
    pause = close ? 0.88 : careful ? 0.92 : 0.84;
    spread *= (moving ? 1.18 : 1) * (range > 36 ? 0.84 : 1);
  }
  return {
    gun: infantryWeapon(g, b, enemy),
    count,
    interval: gun.interval,
    pause: pause + pressure * 0.4,
    spread,
  };
}

// Only an established track earns a partial lead. Keep room to dodge,
// especially for a sprint across a long lane or a last-second sidestep.
export function predictedPoint(g, b, from, to) {
  const drift = b.track;
  const skill = engagement(g, b, b.target);
  if (
    !drift ||
    skill === "recruit" ||
    g.time - drift.since < 0.18 ||
    b.recalled?.kind !== "sight" ||
    g.time - b.recalled.time > 0.1
  )
    return to;
  const portion =
    (skill === "veteran" ? 0.74 : 0.46) * (1 - (b.pressure || 0) * 0.77);
  const horizon = Math.min(
    0.6 / Math.max(1, Math.hypot(drift.x, drift.z)),
    (distance(from, to) / b.gun.velocity) * portion,
  );
  return { x: to.x + drift.x * horizon, y: to.y, z: to.z + drift.z * horizon };
}

// A shooter can move, fall or be recycled during flight. The shot keeps
// its launch bearing and identity; only a matching life receives kills.
export function infantryRound(from, dir, gun, b) {
  const round = launchRound(from, dir, gun);
  round.shooter = b;
  round.life = b.lives;
  round.source = { ...from, id: b.id, name: b.name, team: b.team, kills: 0 };
  return round;
}

export function creditRound(round) {
  const { shooter, source, life } = round;
  if (
    source.kills &&
    shooter.lives === life &&
    shooter.id === source.id &&
    shooter.team === source.team
  )
    shooter.kills += source.kills;
}
