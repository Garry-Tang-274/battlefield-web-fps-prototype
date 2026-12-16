// Route hints share the infantry graph. They never steer, resite a squad,
// reveal hidden opponents or require a second simulation clock.
import { distance, clamp, surfaceHeight } from "./core.js?rev=20261216-r8";
import { activePoint } from "./modes.js?rev=20261216-r8";
import { chartSpan, flooded } from "./theatre.js?rev=20261216-r8";
import { LINK_TIME } from "./escort.js?rev=20261216-r8";

export function newGuide() {
  return { pin: null, points: [], next: 0, goal: null, metres: 0 };
}

export function cursorPoint(large, u, v) {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
  const span = chartSpan(large);
  return { x: (2 * u - 1) * span, z: (2 * v - 1) * span };
}

// Attach a pin to a known destination, not a stale snapshot of the drone.
// Free pins snap by at most a few metres, never through open water.
export function pinAt(g, nav, point) {
  if (!point || g.mode === "challenge") return null;
  const large = g.world.limit > 83;
  let pin = null,
    best = large ? 13 : 4.8;
  function offer(at, id, label = "", relayId = "") {
    const d = distance(point, at);
    if (d >= best) return;
    best = d;
    pin = { at, id, label, relayId };
  }
  if (g.escort)
    for (const q of g.escort.lanes) {
      if (q.locked) continue;
      offer(q, "Flight" + q.id, q.id);
      if (q.relay) offer(q.relay, "Relay" + q.id, "", q.id);
    }
  if (g.mode === "conquest" || g.mode === "breakthrough")
    for (const q of g.world.points) if (activePoint(g, q)) offer(q, q.id, q.id);
  if (pin) return pin;
  if (
    Math.max(Math.abs(point.x), Math.abs(point.z)) > nav.size ||
    flooded(point.x, point.z)
  )
    return null;
  const at = nav.anchor(point, large ? 6 : 3.5);
  return at ? { at, id: "Pin", label: "", relayId: "" } : null;
}

export function setPin(guide, pin) {
  guide.pin = pin;
  guide.next = 0;
  guide.goal = null;
  guide.points.length = 0;
  guide.metres = 0;
}

const footRadius = 0.399; // the player's 0.4 m capsule, allowing contact
function clearLeg(nav, g, end) {
  return nav.clear(g.player, end, g.world.mobile, footRadius);
}

export function updateGuide(g, nav, objective) {
  const guide = g.guide,
    p = g.player;
  if (g.time < guide.next) return;
  guide.next = g.time + 0.22;
  const pin = guide.pin;
  if (
    pin &&
    ((!p.dead &&
      !p.para &&
      distance(p, pin.at) < (pin.at.radius ?? 4) &&
      p.y < surfaceHeight(p.x, p.z) + 3 &&
      (pin.id !== "Pin" || p.vehicle || clearLeg(nav, g, pin.at))) ||
      pin.at.locked ||
      (pin.label && !g.escort && !activePoint(g, pin.at)) ||
      (pin.relayId &&
        g.escort.lanes.some((q) => q.id === pin.relayId && q.locked)))
  )
    setPin(guide, null);
  const q = guide.pin?.at || objective;
  const onFoot = !p.dead && !p.vehicle && !p.para && !p.swimming;
  if (!q || !onFoot || (!guide.pin && distance(p, q) < (q.radius ?? 3))) {
    guide.points.length = 0;
    guide.goal = null;
    guide.metres = 0;
    return;
  }
  const steps = guide.points;
  // Discard a turn only after the shortcut is open. Near a wall, even a
  // one-metre bend can be the difference between the door and a dead end.
  while (steps.length > 1 && clearLeg(nav, g, steps[1])) steps.shift();
  const moved = !guide.goal || distance(q, guide.goal) > 3;
  if (
    moved ||
    g.time >= guide.expires ||
    (steps.length && !clearLeg(nav, g, steps[0]))
  ) {
    guide.points = nav.route(p, q, g.world.mobile, footRadius);
    guide.goal = { x: q.x, z: q.z };
    guide.expires = g.time + (guide.points.length ? 2.8 : 0.7);
  }
  // A detour rounds the destination to a cell. Once in sight of a
  // moving target, track it instead of that stale cell.
  const end = guide.points.at(-1);
  if (
    end &&
    distance(end, q) > 0.02 &&
    distance(end, q) < 4 &&
    nav.clear(guide.points.at(-2) || p, q, g.world.mobile, footRadius)
  ) {
    end.x = q.x;
    end.z = q.z;
  }
  let metres = 0,
    prev = p;
  for (const at of guide.points) {
    metres += distance(prev, at);
    prev = at;
  }
  guide.metres = metres;
}

// With native pointer lock, relative mouse packets move a chart reticle.
// In windowed play, use the real canvas bounds, including the HUD scale.
export function createPlotter(canvas) {
  const frame = canvas.parentElement;
  const cursor = document.getElementById("chartCursor");
  const grid = document.getElementById("chartGrid");
  const readout = document.getElementById("chartReadout");
  let u = 0.5,
    v = 0.5,
    planning = false,
    refresh = 0;
  const place = (x, y) => {
    u = clamp(x, 0, 1);
    v = clamp(y, 0, 1);
    cursor.style.left = u * 100 + "%";
    cursor.style.top = v * 100 + "%";
    const cell =
      "ABCDEFGH"[Math.min(7, Math.floor(8 * u))] +
      Math.min(8, 1 + Math.floor(8 * v));
    if (grid.textContent !== cell) grid.textContent = cell;
  };
  return {
    get open() {
      return frame.classList.contains("expanded");
    },
    get planning() {
      return planning;
    },
    point(g) {
      return cursorPoint(g.world.limit > 83, u, v);
    },
    close() {
      planning = false;
      frame.classList.remove("expanded", "planning");
      readout.hidden = true;
    },
    show(g) {
      frame.classList.add("expanded");
      planning = g.mode !== "challenge";
      if (!planning) return;
      refresh = 0;
      frame.classList.add("planning");
      document.getElementById("chartRally").hidden = !!(
        g.player.vehicle || g.mode === "training"
      );
      const start = g.guide.pin?.at || g.player;
      const width = 2 * chartSpan(g.world.limit > 83);
      place(0.5 + start.x / width, 0.5 + start.z / width);
    },
    move(e, locked) {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      if (locked) {
        if (e.type === "mousemove")
          place(u + e.movementX / r.width, v + e.movementY / r.height);
      } else {
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          return false;
        place((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      }
      return true;
    },
    update(g, nav, k, dt) {
      const x = Number(k.has("ArrowRight")) - Number(k.has("ArrowLeft"));
      const y = Number(k.has("ArrowDown")) - Number(k.has("ArrowUp"));
      if (x || y) place(u + x * dt * 0.44, v + y * dt * 0.44);
      if (g.time < refresh) return;
      refresh = g.time + 0.06;
      const pin = pinAt(g, nav, this.point(g));
      cursor.classList.toggle("blocked", !pin);
      const q = pin?.at;
      let label = "";
      if (!pin) label = "不可标记 / NO ROUTE";
      else if (pin.relayId)
        label =
          pin.relayId +
          " · " +
          (q.team
            ? (q.team > 0 ? "我方 / ALLIED " : "敌方 / RIVAL ") +
              Math.ceil(q.until - g.time) +
              " s"
            : q.contested
              ? "争夺 / CONTESTED"
              : "供能站 / RELAY · " + LINK_TIME + " s");
      else if (pin.label)
        label =
          pin.label +
          " · " +
          (g.escort
            ? "航标 / DRONE　" + q.blue + " : " + q.red
            : q.name + " / " + q.en);
      readout.hidden = !label;
      if (!label) return;
      if (label !== readout.textContent) readout.textContent = label;
      const margin = Math.min(0.5, 94 / canvas.clientWidth);
      readout.style.left = clamp(u, margin, 1 - margin) * 100 + "%";
      readout.style.top = 100 * v + "%";
      readout.classList.toggle("below", v < 0.26);
    },
  };
}
