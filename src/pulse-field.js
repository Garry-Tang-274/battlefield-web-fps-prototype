import {
  castWorld,
  clamp,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261216-r8";
import { isRange } from "./modes.js?rev=20261216-r8";
import { WATER } from "./theatre.js?rev=20261216-r8";
import {
  actionsOf,
  pattern,
  spendPower,
  refillPower,
} from "./drive-powers.js?rev=20261216-r8";

const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const pointOf = (u) => ({
  x: u.x,
  z: u.z,
  y:
    u.y +
    (u.chassis
      ? u.chassis.roof * 0.54
      : u.eye
        ? u.eye * 0.68
        : 1.09 - (u.duck || 0)),
});
const sides = (v) => (v.ai ? v.team : 1);
const crewMember = { name: "KITE · 02", team: 1, crew: true };
function endpoint(a, b, walls) {
  const d = length(a, b);
  if (d < 0.001) return { at: a };
  const dir = { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d };
  const wall = castWorld(a, dir, walls, d + 0.015, 0, surfaceHeight);
  const r = Math.max(0, (wall?.distance ?? d) - 0.09);
  const at = { x: a.x + dir.x * r, y: a.y + dir.y * r, z: a.z + dir.z * r };
  return { at, wall };
}
function offset(origin, aim, dir, beat) {
  if (!beat.across && !beat.along) return aim;
  const scale = Math.max(0.01, Math.hypot(dir.x, dir.z));
  const along = Math.max(
    beat.along,
    4 - Math.hypot(aim.x - origin.x, aim.z - origin.z),
  );
  const x = aim.x + (dir.x * along - dir.z * beat.across) / scale;
  const z = aim.z + (dir.z * along + dir.x * beat.across) / scale;
  return { x, z, y: surfaceHeight(x, z) + 0.55 };
}

// Step and resolve on the simulation clock. Aim is sampled once per cast;
// a moving character can leave a later pulse, and cover stops splash.
export function pulseField(g, io) {
  const pending = [];
  const p = g.player;

  function targets(v, team) {
    const list =
      isRange(g.mode) && team === -1 ? g.targets.filter((u) => u.alive) : [];
    for (const b of g.bots) if (b.team === team && b.alive) list.push(b);
    for (const ride of g.world.fleet) {
      if (
        ride === v ||
        !ride.ai ||
        ride.team !== team ||
        !ride.enabled ||
        ride.destroyed
      )
        continue;
      list.push(ride);
    }
    if (team === 1 && !p.dead && p.invulnerable <= 0 && p.ride !== v)
      list.push(p.ride || p);
    return list;
  }

  // Nova paints at most four unobstructed game pieces near the camera's
  // centre. Snapshot the marks on cast: there is no tracking through cover.
  function paint(v, origin, dir) {
    if (v.altitude < 9) return [];
    const picks = [];
    for (const u of targets(v, -1)) {
      const pt = pointOf(u);
      const d = length(pt, origin);
      if (d < 1 || d > 218) continue;
      const dot =
        ((pt.x - origin.x) * dir.x +
          (pt.y - origin.y) * dir.y +
          (pt.z - origin.z) * dir.z) /
        d;
      if (dot < 0.866) continue;
      picks.push({
        u,
        pt,
        priority: (1 - dot) * 4 + d / 400 - (u.chassis ? 0.32 : 0),
      });
    }
    const marks = [];
    for (const { u, pt } of picks.sort((a, b) => a.priority - b.priority)) {
      const { wall } = endpoint(origin, pt, v.obstacles);
      if (!wall || wall.collider.vehicle === u) marks.push(pt);
      if (marks.length === 4) break;
    }
    return marks;
  }
  function launch(v, origin, aim, dir, special = false, crew = false) {
    if (v.destroyed || !v.enabled || v.dummy) return false;
    const nova = special && v.chassis.jet;
    const marks = nova ? paint(v, origin, dir) : [];
    if (nova && !marks.length) return false;
    if (!v.ai && !crew && !spendPower(v, special)) return false;
    const s = v.power,
      spec = actionsOf(v);
    if (nova) s.marks = [];
    const cast = {
      v,
      state: s,
      origin,
      special,
      hit: false,
      crew,
      forwardSeat: v.id === "kite" && (v.ai || crew || v.crewSeat === 1),
      serial: s.casts,
      side: sides(v),
      actor: crew ? { ...crewMember, x: v.x, z: v.z } : v.ai ? v : p,
      label: crew ? "副驾 / CREW" : special ? spec.skill : spec.primary,
    };
    if (crew) {
      s.crewCasts++;
    } else if (v.ai) {
      s.flash = 1;
      s.casts++;
    } else {
      p.invulnerable = 0;
      p.lastShot = g.time;
      g.stats.shots++;
    }
    v.lastFired = g.time;
    for (const beat of pattern(v, special, crew, marks)) {
      if (beat.ring) cast.caught ??= new Set();
      let at = beat.ring
        ? { x: v.x, y: v.y + 0.63, z: v.z }
        : beat.target || offset(origin, aim, dir, beat);
      // The two arms of the pincer skim the surface instead of vanishing
      // below the channel. Never mutate the shared centre reticle point.
      if (v.chassis.foil && at.y < WATER + 0.32)
        at = { ...at, y: WATER + 0.32 };
      const duration = beat.ride
        ? 0
        : clamp(length(origin, at) / 515, 0.05, 0.34);
      pending.push({
        cast,
        beat,
        at,
        when: g.time + beat.delay,
        duration,
        flying: false,
      });
    }
    io.start(v, special, crew);
    return true;
  }

  function hurt(cast, unit, amount, at) {
    const { actor, v, state, label } = cast;
    if (unit.chassis) {
      if (unit.destroyed || !unit.enabled) return;
      const siege = v.chassis.combat || (v.chassis.jet && cast.special);
      if (
        io.hull(unit, amount * 1.24, actor, siege ? "siege" : "pulse") === false
      )
        return;
    } else {
      if (unit === p ? p.dead || p.invulnerable > 0 : !unit.alive) return;
      io.unit(unit, amount, actor, label);
    }
    state.lastHit = g.time;
    if (cast.crew && !cast.hit) {
      g.stats.crewHits++;
      if (state.crewAim) state.crewAim.hit = true;
    } else if (!v.ai && !cast.hit) {
      g.stats.hits++;
      g.stats.vehicleHits++;
      if (
        v.id === "atlas" &&
        !cast.special &&
        v.power === state &&
        !v.destroyed
      )
        v.health = Math.min(v.chassis.health, v.health + 9);
      io.confirm(unit, at);
    }
    cast.hit = true;
  }
  function resolve(event) {
    const { beat, cast, at, wall } = event;
    const { v, side } = cast;
    const sample = {
      ...at,
      y: Math.max(at.y, surfaceHeight(at.x, at.z) + 0.45),
    };
    io.impact(cast, sample, beat, wall);
    if (beat.heal) {
      for (const u of [v, ...targets(v, side)]) {
        if (
          u.destroyed ||
          length(sample, pointOf(u)) > beat.radius ||
          !lineOfSight(sample, pointOf(u), g.world.colliders)
        )
          continue;
        u.health = Math.min(u.chassis?.health ?? 100, u.health + beat.heal);
      }
    }
    const rivals = targets(v, -side),
      linked = beat.links ? new Set() : null;
    for (const unit of rivals) {
      if (cast.caught?.has(unit)) continue;
      const pt = pointOf(unit);
      const direct =
        wall?.collider?.vehicle === unit &&
        length(at, pt) <
          Math.hypot(
            unit.chassis.halfLength,
            unit.chassis.halfWidth,
            unit.chassis.roof * 0.65,
          );
      const d = direct ? 0 : length(sample, pt);
      if (
        d >= beat.radius ||
        (!direct && !lineOfSight(sample, pt, g.world.colliders))
      )
        continue;
      const strength = beat.ring
        ? beat.strength
        : beat.strength * (1 - 0.87 * Math.pow(d / beat.radius, 1.65));
      hurt(cast, unit, strength, pt);
      cast.caught?.add(unit);
      linked?.add(unit);
    }
    if (!linked) return;
    let prev = sample;
    for (let i = 0; i < beat.links; i++) {
      let pick = null,
        best = 16;
      for (const unit of rivals) {
        if (linked.has(unit)) continue;
        const pt = pointOf(unit),
          d = length(prev, pt);
        if (d < best && lineOfSight(prev, pt, g.world.colliders)) {
          pick = unit;
          best = d;
        }
      }
      if (!pick) break;
      const pt = pointOf(pick);
      io.trail(cast, prev, pt, 0.09);
      hurt(cast, pick, 78 - i * 10, pt);
      linked.add(pick);
      prev = pt;
    }
  }

  // Shuttles remain transports first. Their low-frequency return pulses
  // require a visible opposing unit; the vehicle cannot see through scenery.
  function convoy(v, crew = false) {
    const state = v.power;
    if (
      g.time < state.next ||
      v.dummy ||
      (!v.chassis.combat && v.wait > 0 && !v.inbound)
    )
      return;
    state.next = g.time + 0.46;
    if (v.chassis.air && (v.altitude < 3 || v.returning)) return;
    const from = { x: v.x, y: v.y + v.chassis.roof * 0.87, z: v.z };
    let pick = null,
      best = Infinity;
    const reach = v.chassis.combat
      ? v.chassis.air
        ? 103
        : 95
      : v.chassis.tracked
        ? 56
        : 41;
    for (const unit of targets(v, -sides(v))) {
      const pt = pointOf(unit);
      const d = length(from, pt);
      const priority = d * (unit.chassis && v.chassis.combat ? 0.53 : 1);
      if (d > reach || priority >= best) continue;
      const { wall } = endpoint(from, pt, v.obstacles);
      if (!wall || wall.collider.vehicle === unit) {
        pick = pt;
        best = priority;
      }
    }
    if (!pick) return;
    const dx = from.x - pick.x,
      dz = from.z - pick.z;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(pick.y - from.y, Math.hypot(dx, dz));
    // The pilot keeps free look. The front observer keeps the bearing of
    // its own last action even while the pilot turns the camera.
    if (crew) state.crewAim = { yaw, pitch, time: g.time, hit: false };
    else {
      v.aimYaw = yaw;
      v.aimPitch = pitch;
    }
    launch(v, from, pick, null, false, crew);
    state.next =
      g.time +
      (crew
        ? 2.25
        : v.chassis.combat
          ? v.chassis.air
            ? 3.4
            : 3.85
          : v.chassis.tracked
            ? 2.9
            : 3.55);
  }

  function step(dt) {
    for (const v of g.world.fleet) {
      if (v.destroyed || !v.enabled) continue;
      const ready = refillPower(v, dt);
      if (v.ai) convoy(v);
      else if (p.ride === v) {
        if (ready) io.ready(v);
        if (v.id === "kite" && !v.crewSeat && !isRange(g.mode)) convoy(v, true);
      }
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      const event = pending[i];
      if (g.time < event.when) continue;
      const { cast, beat } = event;
      const { v, state, origin } = cast;
      if (!event.flying) {
        if (
          v.destroyed ||
          v.power !== state ||
          (beat.ride && p.ride !== v) ||
          (cast.crew && (v.crewSeat || p.ride !== v))
        ) {
          pending.splice(i, 1);
          continue;
        }
        if (beat.ride) {
          if (!beat.ring) event.at = pointOf(v);
        } else {
          Object.assign(event, endpoint(origin, event.at, v.obstacles));
          io.trail(cast, origin, event.at, event.duration);
          event.flying = true;
          event.when += event.duration;
          continue;
        }
      }
      pending.splice(i, 1);
      resolve(event);
    }
  }
  return {
    launch,
    step,
    paint,
    reset() {
      pending.length = 0;
    },
  };
}
