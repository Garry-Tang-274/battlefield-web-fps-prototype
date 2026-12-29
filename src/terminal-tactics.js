// A blackout assignment is an intention only. The mode decides who is
// actually in reach, who has line of sight and whether work completes.
import { clamp, distance } from "./core.js?rev=20261229-r3";
import { repairTooLate } from "./blackout.js?rev=20261229-r3";

export function redirectOffline(g, groups) {
  const open = g.world.points.filter(
    (q) => q.band === g.stage && q.panel && q.panel.state !== "off",
  );
  if (!open.length) return;
  // Keep the original lane on the column. Displaced squads take a bridge;
  // the next line restores the three approaches without moving survivors.
  const load = new Map(
    open.map((q) => [q, groups.filter((s) => s.post === q).length]),
  );
  for (const s of groups) {
    if (s.post?.panel?.state !== "off") {
      s.diversion = null;
      continue;
    }
    const old = s.diversion;
    if (!load.has(old)) {
      let score = Infinity;
      for (const q of open) {
        const cost = distance(q, s.post) + 185 * load.get(q);
        if (cost < score) {
          score = cost;
          s.diversion = q;
        }
      }
      s.contact = null;
      g.columns.shifts++;
    }
    s.post = s.diversion;
    s.rank = load.get(s.post);
    load.set(s.post, s.rank + 1);
    s.task = s.team === g.attack ? "advance" : "hold";
  }
}

function setJob(b, q, role, slot = 0) {
  const old = b.panelJob;
  if (
    old?.q === q &&
    old?.role === role &&
    old?.state === q?.panel.state &&
    old?.slot === slot
  )
    return;
  b.panelJob = q ? { q, role, slot, state: q.panel.state } : null;
  b.navTime = 0;
}

function available(g, b) {
  return (
    b.alive &&
    !b.passenger &&
    !b.insertion &&
    !b.evade &&
    !b.assisting &&
    b !== g.player.medic &&
    !b.rampGoal &&
    !(g.order && b.team === 1 && b.id < (g.columns ? 3 : 2))
  );
}

function rank(g, b, q) {
  if (b.operating) return -1000;
  const prior = b.panelJob?.q === q;
  const staying = prior && b.panelJob.role === "operator";
  const onDeck = prior && b.panelJob.role === "reserve";
  const gap = distance(b, q.panel);
  const retreat =
    b.coverTime > 0 &&
    (b.coverDest?.kind === "shelter" || b.coverDest?.kind === "break");
  const interrupted =
    b.pressure > 0.42 || g.time - b.lastDamage < 0.4 || retreat;
  // Stay committed across minor distance changes. A casualty, an active
  // retreat, or a blocked route lets the standby soldier take over.
  return (
    gap +
    (b.stalled > 0.7 ? 30 : 0) +
    (interrupted ? 13 : 0) +
    (b.health < 40 ? 2 : 0) -
    (staying ? 4.8 : onDeck ? 1.8 : 0)
  );
}

function guardAngle(slot, dir) {
  return ((slot % 6) * Math.PI) / 3 + Math.floor(slot / 6) * 0.54 + dir * 0.32;
}

// A walkable spot can belong to an isolated patch of the grid. Check near
// the next route refresh, not while a new assignment is still queued.
function cutOff(g, b) {
  if (
    !g.front ||
    !(b.navTime > 0 && b.navTime < 0.48) ||
    b.path?.length !== 0 ||
    !b.dest ||
    b.coverTime > 0 ||
    distance(b, b.dest) <= 5
  )
    return false;
  const goal = panelGoal(g, b);
  // openGoal can shift an occupied post by up to nine metres.
  return b.dest.stop === goal.stop && distance(goal, b.dest) <= 9.1;
}

function guardSlot(g, b, q, dir, count, occupied) {
  const dx = b.x - q.panel.x,
    dz = b.z - q.panel.z;
  const d = Math.max(1, Math.hypot(dx, dz));
  const last = b.panelJob;
  const failed = last?.q === q && last.role === "guard" ? last.slot : -1;
  // Keep at least one spare slot for a blocked approach. Smaller teams
  // need their few guards close; a full front can staff a second ring.
  const end = Math.max(
    g.teamSize >= 32 ? 12 : 6,
    Math.ceil((count + 1) / 6) * 6,
  );
  let best = 0,
    score = Infinity;
  for (let slot = 0; slot < end; slot++) {
    if (occupied.has(slot) || slot === failed) continue;
    const ring = Math.floor(slot / 6);
    const a = guardAngle(slot, dir);
    const side = (Math.sin(a) * dx + Math.cos(a) * dz) / d;
    // Keep a close cordon, but prefer the incoming wing over a shortcut
    // through the operator. On a full front, marksmen cover from depth.
    const cost =
      ring * 1.2 -
      side +
      (side < -0.83 ? 1.7 : 0) +
      (g.teamSize >= 32 && b.gun?.id === "dmr" && !ring ? 1.45 : 0);
    if (cost < score) {
      best = slot;
      score = cost;
    }
  }
  return best;
}

function postTeam(g, q, team, group) {
  if (!group.length) return;
  const act =
    (q.panel.state === "online") === (team === g.attack) &&
    !repairTooLate(q.panel);
  const playerWorking =
    team === 1 && g.player.operating && distance(g.player, q.panel) < 3;
  const scores = new Map(group.map((b) => [b, rank(g, b, q)]));
  group.sort((a, b) => scores.get(a) - scores.get(b) || a.id - b.id);
  if (act && !playerWorking) setJob(group.shift(), q, "operator");
  if (group.length) setJob(group.shift(), q, "reserve");
  // Preserve occupied guard sectors across casualties. Only a replacement
  // or a role change should make a settled cordon start running again.
  const occupied = new Set();
  const fresh = [];
  for (const b of group) {
    const job = b.panelJob;
    if (
      job?.q === q &&
      job.role === "guard" &&
      !occupied.has(job.slot) &&
      !cutOff(g, b)
    ) {
      occupied.add(job.slot);
      setJob(b, q, "guard", job.slot);
    } else fresh.push(b);
  }
  let slot = 0;
  for (const b of fresh) {
    if (g.front)
      slot = guardSlot(g, b, q, team * g.attack, group.length, occupied);
    else while (occupied.has(slot)) slot++;
    occupied.add(slot);
    setJob(b, q, "guard", slot);
  }
}

export function planPanels(g, force) {
  const ai = (g.blackout.ai ??= {});
  if (!force && ai.stage === g.stage && g.time < ai.next) return;
  ai.stage = g.stage;
  ai.next = g.time + 0.32;
  const points = g.world.points;
  const teams = new Map();
  for (const b of g.bots) {
    const q = g.front ? b.post : points[g.stage];
    if (
      !available(g, b) ||
      !q?.panel ||
      q.panel.state === "off" ||
      (g.front && q.band !== g.stage)
    ) {
      if (b.panelJob) setJob(b, null);
      continue;
    }
    if (!teams.has(q)) teams.set(q, [[], []]);
    teams.get(q)[Number(b.team < 0)].push(b);
  }
  for (const [q, [blue, red]] of teams) {
    postTeam(g, q, 1, blue);
    postTeam(g, q, -1, red);
  }
}

export function panelGoal(g, b) {
  const { q, role, slot } = b.panelJob;
  const at = q.panel;
  if (role === "operator") return { x: at.x, z: at.z, stop: 0.72, cache: true };
  const reserve = role === "reserve";
  const dir = b.team * g.attack;
  const ring = Math.floor(slot / 6);
  const angle = reserve ? dir * 1.07 : guardAngle(slot, dir);
  const broad = g.front && g.teamSize >= 32;
  const radius = reserve
    ? 5.9
    : broad
      ? 11.6 + 9 * ring
      : (g.front ? 10.4 : 8.4) + 7.2 * ring;
  const bias = reserve || broad ? 0 : at.state === "armed" ? -1.6 : 1.6;
  const edge = g.front ? 294 : 78;
  return {
    x: clamp(at.x + Math.sin(angle) * radius, -edge, edge),
    z: clamp(at.z + Math.cos(angle) * radius + dir * bias, -edge, edge),
    stop: reserve ? 0.9 : 1.4,
  };
}
