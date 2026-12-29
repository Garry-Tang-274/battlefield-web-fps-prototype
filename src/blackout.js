// Blackout shares the front, routes, reinforcements and clock with Breakthrough.
// A technician's two hands, not a head count, move a terminal between states.
import {
  box,
  circleFree,
  distance,
  surfaceHeight,
} from "./core.js?rev=20261229-r4";

export const ARM_SECONDS = 2,
  CLEAR_SECONDS = 3,
  CUT_SECONDS = 18;
export const REACH = 2.9;
export const BLACKOUT = "断电奇袭 / BLACKOUT";
export const LAST_LIGHT = "最后 18 秒 / LAST LIGHT";
export const blackoutTitle = (b) => (b.lastLight ? LAST_LIGHT : BLACKOUT);

// Reserve these before indexing the static map. Enabling a box then only
// requires refreshing the few nav cells it overlaps, as with a gate.
export function reservePanel(q, walls) {
  const offsets = [
    [-1.9, 0.9],
    [1.5, -1.4],
    [-1.6, -1.9],
    [1.42, 2.04],
    [0, 0],
    // The centre can be a solid relay base or a hangar rack. Keep the
    // entire interaction ring within the sector, with room on both sides.
    [-3.6, 0],
    [3.6, 0],
    [0, 3.6],
    [0, -3.6],
    [-3.2, 3.2],
    [3.2, 3.2],
    [-3.2, -3.2],
    [3.2, -3.2],
  ];
  if (q.panelOffset) offsets.unshift(q.panelOffset);
  const slot = offsets.find(
    ([x, z]) =>
      Math.hypot(x, z) + REACH <= (q.radius ?? 8) &&
      circleFree(
        q.x + x,
        q.z + z,
        1.82,
        walls,
        surfaceHeight(q.x + x, q.z + z),
      ),
  );
  if (!slot) throw new Error("No space for terminal " + q.id);
  const [dx, dz] = slot;
  const x = q.x + dx,
    z = q.z + dz,
    y = surfaceHeight(x, z);
  const collider = box(x, z, 0.94, 1.38, 0.78, y, {
    surface: "metal",
    disabled: true,
  });
  walls.push(collider);
  q.socket = { x, y, z, collider };
}

export function setPanelWalls(points, enabled, refresh) {
  for (const q of points) {
    const wall = q.socket?.collider;
    if (wall && wall.disabled === enabled) {
      wall.disabled = !enabled;
      refresh(wall);
    }
  }
}

export function startBlackout(g, lastLight = false) {
  g.blackout = { events: [], armed: 0, critical: null, extra: 0 };
  for (const q of g.world.points) {
    const { x, z, y = 0 } = q.socket ?? q;
    q.panel = {
      id: q.id,
      x,
      y,
      z,
      state: "online",
      worker: null,
      work: 0,
      left: 0,
      byPlayer: false,
      stopCredited: false,
    };
  }
  // Start at the same instant as a final hack in overtime. No synthetic
  // captures, personal points, or second countdown. The existing circuit
  // resolves a repair, a same-tick tie and a cut in exactly the usual way.
  if (!lastLight || g.teamSize !== 6 || g.front) return;
  const points = g.world.points;
  g.stage = points.length - 1;
  g.remaining = 0;
  g.overtime = true;
  g.grace = CUT_SECONDS;
  Object.assign(g.blackout, {
    lastLight: true,
    armed: 1,
    critical: CUT_SECONDS,
    extra: CUT_SECONDS,
  });
  for (const q of points.slice(0, g.stage)) {
    q.owner = q.progress = g.attack;
    q.pressure = 1;
    q.panel.state = "off";
  }
  Object.assign(points[g.stage].panel, { state: "armed", left: CUT_SECONDS });
}

export const onLine = (g, q) =>
  g.front ? q.band === g.stage : q === g.world.points[g.stage];
export function panelSide(g, t) {
  return t.state === "off" ? 0 : t.state === "armed" ? -g.attack : g.attack;
}
// A clear which completes on the cut tick wins the tie. The current
// technician can still finish after the window for a fresh repair closes.
export function repairTooLate(t, progress = t.work) {
  return t.state === "armed" && t.left + 1e-8 < CLEAR_SECONDS * (1 - progress);
}
export function panelPrompt(t, waiting = false) {
  if (t.worker != null && t.worker !== "player")
    return waiting ? "候补待命 / STANDING BY" : "按住候补 / HOLD AS BACKUP";
  return t.state === "armed"
    ? "按住修复 / HOLD TO CLEAR · " + CLEAR_SECONDS + " s"
    : "按住入侵 / HOLD TO HACK · " + ARM_SECONDS + " s";
}

function inReach(p, t, reachable) {
  return (
    !repairTooLate(t, t.worker === "player" ? t.work : 0) &&
    distance(p, t) <= REACH &&
    (!reachable || reachable(p, t))
  );
}

export function reachablePanel(g, reachable) {
  if (!g.blackout) return null;
  for (const q of g.world.points) {
    const t = q.panel;
    if (
      onLine(g, q) &&
      panelSide(g, t) === 1 &&
      inReach(g.player, t, reachable)
    )
      return t;
  }
  return null;
}

const injured = (g, b) => g.time - b.lastDamage < 0.4;
// Check before stamping lastDamage. A burst can land several times before
// stepPanel clears the worker, but interrupts at most one actual hold.
export function interruptPanel(g, unit, source) {
  if (
    !g.blackout ||
    source !== g.player ||
    unit.team !== -1 ||
    !unit.operating ||
    injured(g, unit)
  )
    return null;
  for (const q of g.world.points) {
    const t = q.panel;
    if (!onLine(g, q) || t.worker !== unit.id || !t.work) continue;
    // Pay for breaking the first hold, not for farming the same cabinet.
    // The normal injury and handover rules still decide who works next.
    const points = t.stopCredited ? 0 : 50;
    t.stopCredited = true;
    g.stats.interrupts++;
    g.stats.score += points;
    return { panel: t, points };
  }
  return null;
}

function canWork(g, p) {
  return (
    !p.dead &&
    !p.vehicle &&
    !p.para &&
    !p.vault &&
    !p.slide &&
    !p.dive &&
    !p.swimming &&
    p.grounded !== false &&
    !p.rescuing &&
    !p.prepare &&
    !p.reloadTime &&
    !p.switchTime &&
    !p.meleeTime &&
    !p.grenadeTime &&
    !(p.fieldTime > 0.16) &&
    !injured(g, p)
  );
}

function operator(g, q, reachable) {
  const t = q.panel,
    side = panelSide(g, t),
    p = g.player;
  const ready =
    side === 1 && p.using === t.id && canWork(g, p) && inReach(p, t, reachable);
  if (ready && (t.worker == null || t.worker === "player")) return p;
  let best = null,
    cost = Infinity;
  for (const b of g.bots) {
    if (
      b.team !== side ||
      !b.alive ||
      b.passenger ||
      b.insertion ||
      b.evade ||
      b.assisting ||
      b === p.medic ||
      b.rampGoal ||
      b.pressure > 0.42 ||
      injured(g, b) ||
      (b.coverTime > 0 && ["break", "shelter"].includes(b.coverDest?.kind))
    )
      continue;
    const dx = b.x - t.x,
      dz = b.z - t.z,
      d2 = dx * dx + dz * dz;
    if (d2 > REACH * REACH || repairTooLate(t, b.id === t.worker ? t.work : 0))
      continue;
    const rank =
      b.id === t.worker
        ? -100
        : b.panelJob?.q === q && b.panelJob.role === "operator"
          ? -10
          : d2;
    if (rank < cost && (!reachable || reachable(b, t))) {
      best = b;
      cost = rank;
    }
  }
  // Holding E beside a working ally queues a relief, never a progress
  // reset. If that ally is interrupted, the player starts a fresh hold.
  return ready && best?.id !== t.worker ? p : best;
}

function report(g, q, kind, personal, present) {
  const team = kind === "clear" ? -g.attack : g.attack,
    s = g.stats;
  let points = 0;
  if (kind === "cut") {
    if (team === 1 && (personal || present)) {
      s.captures++;
      points = personal ? 180 : 100;
    }
    if (personal) s.cuts++;
  } else if (personal) {
    if (kind === "clear") {
      s.clears++;
      points = 200;
    } else {
      s.hacks++;
      points = 80;
    }
  }
  s.score += points;
  g.blackout.events.push({
    kind,
    id: q.id,
    team,
    personal,
    points,
    at: q.panel,
  });
}

function stepPanel(g, q, dt, present, reachable) {
  const t = q.panel;
  if (t.state === "off") return;
  const armed = t.state === "armed";
  const who = operator(g, q, reachable);
  const personal = who === g.player;
  const key = personal ? "player" : (who?.id ?? null);
  if (key !== t.worker || !who) t.work = 0;
  t.worker = key;
  if (who) {
    who.operating = true;
    t.work = Math.min(1, t.work + dt / (armed ? CLEAR_SECONDS : ARM_SECONDS));
    if (personal) {
      who.invulnerable = 0;
      who.work = t.work;
    }
  }
  // A completed clear wins a same-tick tie. Starting a clear does not
  // freeze the countdown, and a new worker never inherits another's time.
  if (t.work >= 1 - 1e-8) {
    t.state = armed ? "online" : "armed";
    t.left = armed ? 0 : CUT_SECONDS;
    t.byPlayer = !armed && personal;
    who.operating = false;
    if (personal) {
      who.work = 0;
      who.using = null;
    }
    t.worker = null;
    t.work = 0;
    report(g, q, armed ? "clear" : "arm", personal, present);
  } else if (armed) {
    t.left = Math.max(0, t.left - dt);
    if (t.left < 1e-8) {
      t.state = "off";
      t.left = t.work = 0;
      t.worker = null;
      if (who) who.operating = false;
      report(g, q, "cut", t.byPlayer, present);
    }
  }
  q.owner = t.state === "off" ? g.attack : -g.attack;
  q.pressure =
    t.state === "armed" ? 1 - t.left / CUT_SECONDS : t.state === "off" ? 1 : 0;
  q.progress = g.attack * (2 * q.pressure - 1);
  q.contested = t.state !== "off" && !!(q.blue && q.red);
}

function stopWork(g) {
  g.player.operating = false;
  g.player.work = 0;
  for (const b of g.bots) if (b.operating) b.operating = false;
}

export function blackoutStep(g, dt, reachable, countZone, bonus, lines) {
  const a = g.blackout,
    p = g.player,
    goals = g.front ? 2 : 1;
  a.events.length = 0;
  stopWork(g);
  let cut = 0,
    first = Infinity,
    second = Infinity;
  a.armed = 0;
  for (const q of g.world.points) {
    if (!onLine(g, q)) continue;
    const t = q.panel,
      present = countZone(g, q);
    if (present && t.state !== "off") g.stats.objectiveTime += dt;
    stepPanel(g, q, dt, present, reachable);
    if (t.state === "off") cut++;
    else if (t.state === "armed" || t.work) {
      const remaining =
        t.state === "armed" ? t.left : (1 - t.work) * ARM_SECONDS + CUT_SECONDS;
      if (t.state === "armed") a.armed++;
      second = Math.min(second, Math.max(first, remaining));
      first = Math.min(first, remaining);
    }
  }
  if (!p.operating && p.using && !reachablePanel(g, reachable)) p.using = null;
  if (g.front) g.front.held = cut;
  const finish = goals - cut === 1 ? first : second;
  a.critical = cut + a.armed < goals ? null : finish;
  if (cut >= goals) {
    for (const q of g.world.points) {
      if (!onLine(g, q)) continue;
      q.contested = false;
      q.blue = q.red = 0;
      const t = q.panel;
      // The third circuit is bypassed, not silently credited as a cut.
      if (t.state !== "off") {
        t.state = "online";
        t.left = t.work = q.pressure = 0;
        t.worker = null;
        q.progress = q.owner = -g.attack;
      }
    }
    stopWork(g);
    p.using = null;
    g.stage++;
    if (g.front)
      Object.assign(g.front, {
        held: 0,
        hold: 0,
        extra: 0,
        lastAdvance: g.time,
      });
    g.overtime = false;
    g.grace = 0;
    a.armed = a.extra = 0;
    a.critical = null;
    if (g.stage === (g.front ? lines : g.world.points.length))
      return { winner: g.attack, reason: "全线断电 / GRID OFFLINE" };
    g.remaining += bonus;
    return { type: "advance" };
  }
  if (g.remaining > 0) return null;
  // A last-second interaction counts only if the current attempts can
  // finish this line. No indefinite overtime for standing near one box.
  a.extra = g.overtime ? Math.max(0, a.extra - dt) : ARM_SECONDS + CUT_SECONDS;
  if (finish > a.extra + 1e-6) {
    stopWork(g);
    p.using = null;
    return { winner: -g.attack, reason: "电网守住了 / GRID ONLINE" };
  }
  g.grace = finish;
  if (!g.overtime) {
    g.overtime = true;
    return { type: "overtime" };
  }
  return null;
}
