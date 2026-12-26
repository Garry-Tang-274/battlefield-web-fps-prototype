import {
  castWorld,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r3";
import { isRange, carries } from "./modes.js?rev=20261226-r3";
import { blastLinks } from "./broadside.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";
import { obstructed } from "./awareness.js?rev=20261226-r3";
import { WATER } from "./theatre.js?rev=20261226-r3";
import {
  GUNS,
  layGun,
  podOrigin,
  pulseTime,
  loadShell,
} from "./ordnance.js?rev=20261226-r3";
import { identify, trackGun } from "./gunnery.js?rev=20261226-r3";
import { flyRound } from "./ballistics.js?rev=20261226-r3";
import {
  dispatchBattery,
  launchArc,
  stepArc,
  stepBattery,
  warning,
} from "./barrage.js?rev=20261226-r3";
import { sightProbe } from "./hit-volume.js?rev=20261226-r3";
import { exposure } from "./blast.js?rev=20261226-r3";
import { mountedLoss } from "./armor.js?rev=20261226-r3";
import { gunReadyIn } from "./coaxial.js?rev=20261226-r3";
import {
  actionsOf,
  pattern,
  spendPower,
  refillPower,
} from "./drive-powers.js?rev=20261226-r3";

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
  const shells = [];
  const rockets = (g.rockets = []);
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
      if (screened(g, origin, pt)) continue;
      const { wall } = endpoint(origin, pt, v.obstacles);
      if (!wall || wall.collider.vehicle === u) marks.push(pt);
      if (marks.length === 4) break;
    }
    return marks;
  }
  function launch(v, origin, aim, dir, special = false, crew = false) {
    if (v.destroyed || !v.enabled || v.dummy) return false;
    const indirect = special && v.chassis.artillery;
    if (indirect && !v.barrage) return false;
    const nova = special && v.chassis.jet;
    const marks = nova ? paint(v, origin, dir) : [];
    if (nova && !marks.length) return false;
    if ((!v.ai || indirect) && !crew && !spendPower(v, special)) return false;
    const s = v.power,
      spec = actionsOf(v);
    const tracked = GUNS[v.id] && !special;
    const ap = !!tracked && s.ap;
    if (nova) s.marks = [];
    const cast = {
      v,
      report: indirect && !v.ai ? v.barrage : null,
      state: s,
      origin,
      ap,
      special,
      hit: false,
      crew,
      forwardSeat: v.id === "kite" && (v.ai || crew || v.crewSeat === 1),
      serial: s.casts,
      side: sides(v),
      actor: crew ? { ...crewMember, x: v.x, z: v.z } : v.ai ? v : p,
      label: crew
        ? "副驾 / CREW"
        : special
          ? spec.skill
          : ap
            ? v.id.toUpperCase() + " · AP"
            : spec.primary,
    };
    if (crew) {
      s.crewCasts++;
    } else if (v.ai) {
      s.flash = 1;
      if (!indirect) s.casts++;
    } else {
      p.invulnerable = 0;
      p.lastShot = g.time;
      g.stats.shots++;
    }
    v.lastFired = g.time;
    s.firedAt = g.time;
    v.report = { x: v.x, y: v.y + v.chassis.roof * 0.87, z: v.z };
    for (const beat of pattern(v, special, crew, marks)) {
      if (beat.arc) {
        const shot = launchArc(g, cast, beat);
        rockets.push(shot);
        cast.report?.shots.push(shot);
        continue;
      }
      if (tracked) {
        const shot = loadShell(cast, aim, beat);
        shells.push(shot);
        io.trail(cast, origin, aim, shot.gun.range / shot.gun.velocity, shot);
        continue;
      }
      if (beat.ring) cast.caught ??= new Set();
      let at = beat.ring
        ? { x: v.x, y: v.y + 0.63, z: v.z }
        : beat.target || offset(origin, aim, dir, beat);
      // The two arms of the pincer skim the surface instead of vanishing
      // below the channel. Never mutate the shared centre reticle point.
      if (v.chassis.foil && at.y < WATER + 0.32)
        at = { ...at, y: WATER + 0.32 };
      const duration = beat.ride ? 0 : pulseTime(length(origin, at));
      pending.push({
        cast,
        beat,
        at,
        when: g.time + beat.delay,
        duration,
        flying: false,
      });
    }
    if (!indirect) io.start(v, special, crew);
    return true;
  }

  function hurt(cast, unit, amount, at, centre = false) {
    const { actor, v, label } = cast;
    const before = unit.health;
    if (unit.chassis) {
      if (unit.destroyed || !unit.enabled) return;
      const siege =
        cast.ap ||
        !!cast.rack ||
        v.chassis.combat ||
        (v.chassis.jet && cast.special);
      if (
        io.hull(
          unit,
          mountedLoss(cast, unit, amount),
          actor,
          siege ? "siege" : "pulse",
          centre || cast.rack ? cast : null,
        ) === false
      )
        return;
    } else {
      if (unit === p ? p.dead || p.invulnerable > 0 : !unit.alive) return;
      io.unit(unit, amount, actor, label, false, cast.origin);
    }
    const report = cast.rack ?? cast.report;
    if (report && before > unit.health) {
      // Applied damage only: exclude armor mitigation, cover and overkill.
      report.damage += before - unit.health;
      if (unit.dummy && cast.rack) io.drillHit?.();
    }
    credit(cast, unit, at);
  }
  function credit(cast, unit, at) {
    const { state, v } = cast;
    state.lastHit = g.time;
    if (cast.hit) return;
    if (
      cast.actor === p &&
      (cast.rack || (v.chassis.artillery && cast.special))
    )
      g.stats.salvoHits++;
    if (cast.crew) {
      g.stats.crewHits++;
      if (state.crewAim) state.crewAim.hit = true;
    } else if (cast.rack) {
      g.stats.hits++;
      io.confirm(unit, at);
    } else if (!v.ai) {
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
    // Resolve all sight lines before a wreck or a collapsing stack can
    // change them. The firing hull is not a shield against its own ring.
    const walls = beat.ride
      ? v.obstacles
      : (g.world.obstacles ?? g.world.colliders);
    const affected = [];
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
      if (d >= beat.radius) continue;
      const exposed =
        direct || unit === event.contact
          ? 1
          : unit.chassis || unit.training
            ? Number(lineOfSight(sample, pt, g.world.colliders))
            : exposure(sample, unit, walls);
      if (!exposed) continue;
      const strength = beat.ring
        ? beat.strength
        : beat.strength * (1 - 0.87 * Math.pow(d / beat.radius, 1.65));
      affected.push({ unit, pt, amount: strength * exposed, centre: d <= 1.5 });
      cast.caught?.add(unit);
      linked?.add(unit);
    }
    const report = cast.rack ?? cast.report;
    const damage = report?.damage;
    // Relays have their own colliders and health, outside the unit list.
    // Credit the actual loss, including when the mast is the only target.
    const linkLoss = g.broadside
      ? blastLinks(
          g,
          sample,
          beat.radius,
          beat.strength * 1.6,
          side,
          cast.actor,
        )
      : 0;
    if (linkLoss && report) report.damage += linkLoss;
    io.impact(cast, sample, beat, wall, event, linkLoss);
    for (const { unit, pt, amount, centre } of affected)
      hurt(cast, unit, amount, pt, centre);
    if (linkLoss && (cast.rack || (v.chassis.artillery && cast.special)))
      credit(cast, null, sample);
    // The drone counts effective rockets, not targets. Accuracy and merit
    // credit above remain one hit per complete fire order.
    if (report) {
      event.applied = report.damage - damage;
      if (event.applied > 0) report.hits++;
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

  // The same visibility, danger and friendly checks apply to the initial
  // sighting and the release check. Never substitute a replacement target
  // in the last check before firing.
  function observe(v, current = null, confirm = false) {
    const from = { x: v.x, y: v.y + v.chassis.roof * 0.87, z: v.z };
    const air = v.id === "kite";
    const mount = air || GUNS[v.id];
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
      if (confirm && unit !== current) continue;
      const pt = pointOf(unit);
      const d = length(from, pt);
      // An unarmed jumper is a local threat, not a reason to abandon a
      // firefight. An armed aircraft keeps the full anti-air engagement.
      if (unit.para && d > (v.chassis.air ? 60 : 46)) continue;
      const delay = mount ? identify(g, unit, d, air) : 0;
      if (!Number.isFinite(delay)) continue;
      const priority =
        d *
        (unit === current ? 0.78 : 1) *
        (unit.para
          ? 2.25
          : unit.chassis && v.chassis.combat
            ? 0.53
            : unit.arc > 0 || carries(g, unit)
              ? 0.72
              : 1);
      // Smoke breaks selection, not a projectile already on its way.
      // An AI crew should also wait for a friendly crossing its muzzle.
      if (
        d > reach ||
        priority >= best ||
        screened(g, from, pt) ||
        obstructed(g, v, unit, from, pt)
      )
        continue;
      const bore = mount ? layGun(v, pt) : null;
      const muzzle = bore?.origin ?? from;
      if (
        bore &&
        (bore.limited ||
          obstructed(g, v, unit, muzzle, pt) ||
          screened(g, muzzle, pt) ||
          !lineOfSight(from, pt, g.world.colliders))
      )
        continue;
      const { wall } = endpoint(muzzle, pt, v.obstacles);
      if (!wall || wall.collider.vehicle === unit) {
        pick = { unit, point: pt, from, bore, delay };
        best = priority;
      }
    }
    return pick;
  }

  // Supply vehicles and the player's own observer use timed pulses.
  function convoy(v, crew = false) {
    const state = v.power;
    if (
      g.time < state.next ||
      v.dummy ||
      (!v.chassis.combat && v.wait > 0 && !v.inbound)
    )
      return;
    state.cycling = false;
    state.next = g.time + 0.46;
    if (v.chassis.air && (v.altitude < 3 || v.returning)) return;
    const scan = observe(v);
    const glider = scan?.unit.para;
    // A moving canopy needs two successive clear observations. Breaking
    // sight or crossing an ally cancels the estimate, not damage on impact.
    if (glider && !(state.canopyUntil >= g.time)) {
      state.canopyUntil = g.time + 0.6;
      return;
    }
    state.canopyUntil = -1;
    if (!scan) return;
    const { from, point: pick } = scan;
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
    launch(v, scan.bore?.origin ?? from, pick, null, false, crew);
    state.cycling = true;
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

  function stepShells(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const shot = shells[i],
        { cast, beat } = shot;
      const result = flyRound(shot, dt, (at, d, n) =>
        sightProbe(g, at, d, n, cast.actor, cast.v),
      );
      if (!result.done) continue;
      shells.splice(i, 1);
      shot.ended = true;
      const { hit, dir } = result;
      const wall = hit.target ? null : hit.env;
      // Keep the blast on the near side of cover. The hull that fired is
      // ignored, not whatever the player happens to be driving now.
      const at = shot.at;
      if (wall) {
        const back = Math.min(0.085, shot.distance);
        at.x -= dir.x * back;
        at.y -= dir.y * back;
        at.z -= dir.z * back;
      }
      if (shot.ap) {
        if (!wall && !hit.target) continue;
        io.impact(cast, at, beat, wall);
        const unit = hit.target ?? wall?.collider?.vehicle;
        if (unit && targets(cast.v, -cast.side).includes(unit))
          hurt(cast, unit, unit.chassis ? shot.damage : 115, at, true);
      } else {
        resolve({ cast, beat, at, wall, contact: hit.target });
        io.breach?.(at, beat.strength, beat.radius, cast, wall);
      }
    }
  }

  function stepRockets() {
    const danger = !p.dead && warning(g, p, 1, 1.25);
    if (danger && !danger.cast.warned) {
      io.incoming?.(danger);
      danger.cast.warned = true;
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const shot = rockets[i];
      if (g.time < shot.start) continue;
      const { cast, beat, plan } = shot;
      if (!shot.airborne) {
        // A wreck invalidates only the tubes still in the launcher.
        if (cast.rack) {
          cast.rack.fired++;
          cast.rack.flashAt = g.time;
        } else if (
          cast.v.destroyed ||
          !cast.v.enabled ||
          cast.v.power !== cast.state
        ) {
          rockets.splice(i, 1);
          continue;
        }
        shot.airborne = true;
        if (cast.report) cast.report.fired++;
        plan.last = beat.tube;
        plan.flashAt = g.time;
        io.launch?.(shot);
      }
      if (
        (cast.rack || cast.report) &&
        !shot.approaching &&
        g.time >= shot.start + shot.duration - 0.5
      ) {
        shot.approaching = true;
        io.fall?.(shot);
      }
      if (!stepArc(g, shot)) continue;
      shot.impactAt = g.time;
      rockets.splice(i, 1);
      resolve(shot);
      io.breach?.(shot.at, beat.strength, beat.radius, cast, shot.wall);
    }
  }

  function step(dt) {
    for (const v of g.world.fleet) {
      if (v.destroyed || !v.enabled) continue;
      const gun = p.ride === v && GUNS[v.id] && actionsOf(v);
      const loading = gun && gunReadyIn(v, gun) > 0;
      const ready = refillPower(v, dt, g.time);
      if (v.chassis.artillery) {
        if (v.ai) dispatchBattery(g, v);
        if (v.barrage) stepBattery(g, v, dt, launch, io);
        if (ready && p.ride === v) io.ready(v);
      } else if (v.ai && (GUNS[v.id] || v.id === "kite"))
        trackGun(g, v, dt, observe, launch);
      else if (v.ai) convoy(v);
      else if (p.ride === v) {
        if (loading && !gunReadyIn(v, gun)) io.breech?.();
        if (ready) io.ready(v);
        if (v.id === "kite" && !v.crewSeat && !isRange(g.mode)) convoy(v, true);
      }
    }
    stepShells(dt);
    if (rockets.length) stepRockets();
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
          // Advance a moving pod for the second pulse, never the target.
          // The first beam has its own origin and is already in flight.
          const muzzle = cast.forwardSeat ? podOrigin(v) : origin;
          Object.assign(event, endpoint(muzzle, event.at, v.obstacles));
          if (cast.forwardSeat)
            event.duration = pulseTime(length(muzzle, event.at));
          io.trail(cast, muzzle, event.at, event.duration);
          event.flying = true;
          event.when += event.duration;
          continue;
        }
      }
      pending.splice(i, 1);
      resolve(event);
      // Break the defense only after it has absorbed this pulse. Subsequent
      // shots can use the new opening.
      if (beat.strength > 0)
        io.breach?.(event.at, beat.strength, beat.radius, cast, event.wall);
    }
  }
  return {
    launch,
    shells,
    step,
    paint,
    reset() {
      pending.length = 0;
      shells.length = 0;
      rockets.length = 0;
    },
  };
}
