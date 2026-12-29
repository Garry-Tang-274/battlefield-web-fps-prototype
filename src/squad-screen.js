import {
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261229-r4";
import { carriedLink } from "./broadside.js?rev=20261229-r4";
import { sightPoint } from "./awareness.js?rev=20261229-r4";
import { carries, isRange } from "./modes.js?rev=20261229-r4";
import { receiving, home, HOME_RADIUS } from "./signal-run.js?rev=20261229-r4";
import { flooded } from "./theatre.js?rev=20261229-r4";
import { AID_SECONDS, aidEnabled } from "./rescue.js?rev=20261229-r4";
import { MAX_CLOUDS, screened } from "./smoke.js?rev=20261229-r4";
import { makeThrow, predictThrow } from "./throw.js?rev=20261229-r4";
import {
  fragStock,
  fragThrow,
  planFrag,
  spendFrag,
} from "./frag-tactics.js?rev=20261229-r4";

// One short, interruptible action, never a spawned curtain. An ally is
// still needed to do the work and every shooter still needs a clear sight.
const WINDUP = 0.48;
const FOLLOW_THROUGH = 0.34;

function room(g) {
  const flight = g.radio?.flight;
  const incoming =
    flight?.kind === "screen" ? flight.sites.length - flight.sent : 0;
  let busy = incoming + g.smoke.length;
  for (const prop of g.grenades) if (prop.smoke) busy++;
  return busy < MAX_CLOUDS - 1;
}

function available(g, b, frag = false) {
  const spent = frag ? b.fragLife : b.screenLife;
  const retry = frag ? b.retryFrag : b.retryScreen;
  if (frag && (b.para || b.vehicle || b.ride || b.invulnerable > 0 || b.runner))
    return false;
  return (
    b.alive &&
    !b.passenger &&
    !b.insertion &&
    !b.rampGoal &&
    spent !== (b.lives ?? 0) &&
    !(retry > g.time) &&
    !b.evade &&
    !b.assisting &&
    b !== g.player.medic &&
    !b.operating &&
    b.panelJob?.role !== "operator" &&
    !carries(g, b) &&
    !receiving(g, b) &&
    !b.arc &&
    !(b.reloadTime > 0) &&
    !(b.pressure > 0.52) &&
    !(
      b.coverTime > 0 &&
      ["shelter", "break", "bound"].includes(b.coverDest?.kind)
    )
  );
}

// The endpoint to protect is the casualty, not the approaching medic.
// An operator can be covered on the way in, not just in the last frame
// before completing the panel. A normal advance must actually be pinned.
function request(g, u, committed = null) {
  const p = g.player;
  const lead = committed ? 0 : WINDUP;
  if (
    u === p
      ? p.dead || p.vehicle
      : !u.alive || u.evade || u.insertion || u.passenger
  )
    return null;
  const down = u === p ? p.rescuing : u === p.medic && p.dead ? p : u.assisting;
  if (down) {
    const progress = u === p || down === p ? p.aid : u.assistTime;
    if (progress + lead > AID_SECONDS - 0.85 || distance(u, down) > 14)
      return null;
    return {
      kind: "rescue",
      target: down,
      urgency: down === p || u === p ? 10 : 7,
    };
  }
  const pressured =
    u.underFire > lead ||
    u.pressure > 0.16 + lead * 0.26 ||
    g.time - u.lastDamage + lead < 2;
  // Cover a retreat, not the receiver itself. A late toss wouldn't
  // bloom before the runner arrives. Recheck possession at release.
  if (g.signal?.carrier === u && pressured && !u.swimming && !u.para) {
    const end = home(g.signal.side);
    end.y = surfaceHeight(end.x, end.z) + 1.08;
    if (distance(u, end) > HOME_RADIUS + 5)
      return { kind: "relay", target: u, urgency: 5, end };
  }
  // A single shared case has no other lane to divert defenders.
  if (g.broadside && g.teamSize === 6) {
    const link = carriedLink(g, u);
    if (
      link &&
      -link.side * u.z >= g.broadside.line - 9 &&
      (u.operating || pressured || committed?.kind === "link")
    )
      return { kind: "link", target: u, urgency: u.operating ? 8 : 6 };
    return null;
  }
  if (g.mode !== "breakthrough") return null;
  if (g.blackout) {
    const panel = u.panelJob?.q.panel;
    if (
      u.operating ||
      (u.panelJob?.role === "operator" &&
        panel &&
        panel.state !== "off" &&
        distance(u, panel) < (pressured ? 13 : 7))
    ) {
      return { kind: "panel", target: u, urgency: u.operating ? 8 : 6 };
    }
  } else if (pressured && u !== p) {
    const q = g.front ? u.post : g.world.points[g.stage];
    if (!q || q.locked || (q.owner === u.team && !q.contested)) return null;
    const d = distance(u, q);
    const advance = (q.x - u.x) * u.motionX + (q.z - u.z) * u.motionZ;
    // Starting a rush requires movement toward the objective. Once a
    // partner is winding up, a short halt under fire still needs cover.
    const advancing = u.moving && advance > d * 0.4;
    if (d < q.radius + 14 && (advancing || committed?.post === q))
      return { kind: "push", target: u, post: q, urgency: 3 };
  }
  return null;
}

function open(g, a, b) {
  return !screened(g, a, b) && lineOfSight(a, b, g.world.obstacles);
}

// Use a conservative cloud smaller than the fully billowed one for the
// useful screen, and its full footprint when protecting a human fire lane.
function blocks(at, a, b, radius) {
  const cloud = {
    x: at.x,
    y: at.y + 0.32 * radius,
    z: at.z,
    radius,
    density: 1,
  };
  return screened({ smoke: [cloud] }, a, b);
}
function inTheWay(g, b, at) {
  if (g.smoke.some((c) => distance(c, at) < 13)) return true;
  const p = g.player;
  if (b.team !== 1 || p.dead) return false;
  const gap = distance(at, p);
  if (
    (gap < 32 && p.prepare?.smoke) ||
    g.grenades.some(
      (gr) => gr.smoke && gr.source === p && distance(gr.at, at) < 32,
    ) ||
    (gap < 7 && Math.abs(p.y - at.y) < 4)
  )
    return true;
  if (!(p.ads > 0.2 || g.time - p.lastShot < 1.2)) return false;
  const eye = sightPoint(g, p),
    reach = 75 * Math.cos(p.pitch);
  return blocks(
    at,
    eye,
    {
      x: eye.x - Math.sin(p.yaw) * reach,
      y: eye.y + 75 * Math.sin(p.pitch),
      z: eye.z - Math.cos(p.yaw) * reach,
    },
    6.1,
  );
}

function protectedPoint(target) {
  return { x: target.x, y: target.y + 1.08, z: target.z };
}

function observed(g, eye, point, at, threat, u, job) {
  return (
    open(g, point, threat) &&
    open(g, eye, point) &&
    open(g, eye, at) &&
    (job.kind !== "rescue" || open(g, eye, sightPoint(g, u)))
  );
}

function choose(g, state) {
  let best = null,
    score = -Infinity;
  function consider(u) {
    const team = u === g.player ? 1 : u.team;
    if (state.ready[team] > g.time) return;
    const job = request(g, u);
    if (!job) return;
    const point = protectedPoint(job.target);
    for (const b of g.bots) {
      if (
        b === u ||
        b.team !== team ||
        !available(g, b) ||
        g.time - b.lastFired < 0.13 ||
        distance(b, point) > 16
      )
        continue;
      const eye = sightPoint(g, b);
      // Only frozen, recent observations. No lookup of enemy positions,
      // stats or targets; a heard report keeps its quantised bearing.
      for (const threat of [b.recalled, u.recalled, b.column?.contact]) {
        if (
          !threat ||
          !(threat.until > g.time + WINDUP) ||
          !(g.time - threat.time <= (threat.kind === "sound" ? 0.75 : 1.15))
        )
          continue;
        const d = distance(point, threat);
        if (d < 12 || d > 54) continue;
        const fraction = Math.min(0.52, 8.5 / d);
        const x = point.x + (threat.x - point.x) * fraction,
          z = point.z + (threat.z - point.z) * fraction;
        const at = { x, y: surfaceHeight(x, z) + 0.15, z };
        const range = distance(b, at);
        if (
          range < 6 ||
          range > 21.5 ||
          Math.abs(at.y - b.y) > 2.1 ||
          flooded(x, z)
        )
          continue;
        const rank =
          job.urgency +
          (u.column && u.column === b.column ? 0.8 : 0) -
          (g.time - threat.time) -
          (threat.kind === "sound" ? 0.8 : 0) -
          range * 0.045;
        if (
          rank <= score ||
          state.sites.some((s) => distance(s, at) < 20) ||
          inTheWay(g, b, at) ||
          (job.end && blocks(at, point, job.end, 6.1)) ||
          !blocks(at, point, threat, 4.2) ||
          !observed(g, eye, point, at, threat, u, job)
        )
          continue;
        best = { b, u, job, threat, at };
        score = rank;
      }
    }
  }
  consider(g.player);
  for (const u of g.bots) consider(u);
  return best;
}

function throwElevation(b, at) {
  return clamp(
    (distance(b, at) - 13.3) / 24 + (at.y - 0.15 - b.y + b.duck) * 0.07,
    -0.48,
    0.39,
  );
}

function toss(g, plan, pitch) {
  const { b, job, threat, at } = plan;
  const eye = sightPoint(g, b),
    point = protectedPoint(job.target);
  const d = distance(b, at);
  if (d < 5 || d > 22) return null;
  // A low toss with a short skid. This estimate only chooses elevation;
  // verify the live bounce, headroom and intervening cover before release.
  const dir = {
    x: ((at.x - b.x) / d) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: ((at.z - b.z) / d) * Math.cos(pitch),
  };
  const prop = makeThrow(eye, dir, { vx: 0, vz: 0 }, true, g.world.obstacles);
  const preview = { ...prop, at: { ...prop.at }, v: { ...prop.v } };
  const end = predictThrow(preview, g.world.obstacles, () => {});
  if (
    distance(at, end) > 2.5 ||
    Math.abs(at.y - end.y) > 1 ||
    flooded(end.x, end.z) ||
    inTheWay(g, b, end) ||
    (job.end && blocks(end, point, job.end, 6.1)) ||
    !blocks(end, point, threat, 4.2) ||
    !open(g, eye, end)
  )
    return null;
  prop.source = b;
  return prop;
}

function launch(g, plan) {
  const { b, u, job, threat, at } = plan;
  const current = request(g, u, job);
  if (
    !current ||
    current.kind !== job.kind ||
    current.target !== job.target ||
    !room(g) ||
    g.time >= threat.until ||
    !observed(
      g,
      sightPoint(g, b),
      protectedPoint(job.target),
      at,
      threat,
      u,
      job,
    )
  )
    return null;
  b.screenCast.pitch = throwElevation(b, at);
  return toss(g, plan, b.screenCast.pitch);
}

// Plan at squad cadence, not once per bot per frame. Both teams share
// the same launch rules and local cooldown, with independent team stocks.
export function screenOrders(g) {
  if (isRange(g.mode)) return null;
  if (!g.screenPlan || g.screenPlan.first !== g.bots[0])
    g.screenPlan = {
      first: g.bots[0],
      next: 0,
      ready: { 1: 0, "-1": 0 },
      sites: [],
      frags: fragStock(),
      pending: null,
    };
  const state = g.screenPlan;
  if (state.pending) {
    const { b, at } = state.pending,
      action = b.screenCast;
    if (
      !b.alive ||
      b.insertion ||
      b.passenger ||
      b.evade ||
      g.time >= action.at + FOLLOW_THROUGH
    ) {
      b.screenCast = state.pending = null;
      return null;
    }
    if (action.sent) return null;
    const frag = !action.smoke;
    const interrupted =
      frag &&
      (b.target !== state.pending.target ||
        b.lastDamage >= state.pending.began);
    const valid = !interrupted && available(g, b, frag);
    if (valid && g.time < action.at) return null;
    const prop =
      valid && (frag ? fragThrow(g, state.pending) : launch(g, state.pending));
    if (!prop) {
      b.screenCast = state.pending = null;
      if (frag) b.retryFrag = g.time + 2.6;
      else {
        b.retryScreen = g.time + 2.6;
        state.next = g.time + 0.32;
      }
      return null;
    }
    action.sent = true;
    if (frag) spendFrag(g, state.frags, state.pending);
    else {
      b.screenLife = b.lives ?? 0;
      state.ready[b.team] = g.time + (g.teamSize > 6 ? 21 : 28);
      state.sites.push({ x: at.x, z: at.z, until: g.time + 32 });
    }
    return prop;
  }
  if (g.time < state.next) return null;
  state.next = g.time + 0.32;
  // Rescue and objective screens have first call on the throwing action,
  // even when both grenade stocks are available.
  let plan = null;
  if (
    aidEnabled(g) &&
    (g.time >= state.ready[1] || g.time >= state.ready[-1]) &&
    room(g)
  ) {
    state.sites = state.sites.filter((s) => s.until > g.time);
    plan = choose(g, state);
  }
  const smoke = !!plan;
  if (!plan) plan = planFrag(g, state.frags, available);
  if (!plan) return null;
  const pitch = smoke ? throwElevation(plan.b, plan.at) : plan.pitch;
  if (!(smoke ? toss(g, plan, pitch) : fragThrow(g, plan))) {
    if (smoke) plan.b.retryScreen = g.time + 1.4;
    else plan.b.retryFrag = g.time + 1.4;
    return null;
  }
  state.pending = plan;
  plan.b.burst = 0;
  plan.b.screenCast = {
    ...plan.at,
    pitch,
    smoke,
    kind: smoke ? plan.job.kind : "frag",
    at: g.time + WINDUP,
    sent: false,
  };
  return null;
}
