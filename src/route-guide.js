// Route hints share the infantry graph. They never steer, resite a squad,
// reveal hidden opponents or require a second simulation clock.
import { distance, clamp, surfaceHeight } from "./core.js?rev=20261226-r3";
import { activePoint } from "./modes.js?rev=20261226-r3";
import { batteryReady, plotBarrage } from "./barrage.js?rev=20261226-r3";
import { chartSpan, flooded } from "./theatre.js?rev=20261226-r3";
import { LINK_TIME } from "./escort.js?rev=20261226-r3";
import {
  RADIO,
  LINK_RADIUS,
  RELAY_RADIUS,
  radioPlan,
} from "./radio-support.js?rev=20261226-r3";

export function newGuide() {
  return { pin: null, points: [], next: 0, goal: null, metres: 0 };
}

// A chart lens clips the source survey, not the canvas. Markers, massing
// routes, support calls and destination checks all stay in world metres.
export function chartLens(large, lens, u, v, steps) {
  const outer = chartSpan(large);
  const zoom = clamp((lens?.zoom ?? 1) * 2 ** steps, 1, large ? 4 : 2);
  if (zoom === 1) return null;
  const at = cursorPoint(large, u, v, lens);
  if (!at) return lens;
  const span = outer / zoom,
    space = outer - span;
  return {
    x: clamp(at.x - (2 * u - 1) * span, -space, space),
    z: clamp(at.z - (2 * v - 1) * span, -space, space),
    zoom,
    span,
  };
}
export function cursorPoint(large, u, v, lens) {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
  const span = lens?.span ?? chartSpan(large);
  return {
    x: (lens?.x ?? 0) + (2 * u - 1) * span,
    z: (lens?.z ?? 0) + (2 * v - 1) * span,
  };
}

// Attach a pin to a known destination, not a stale snapshot of the drone.
// Free pins snap by at most a few metres, never through open water.
export function pinAt(g, nav, point) {
  if (!point || g.mode === "challenge") return null;
  // Indirect fire uses the exact grid coordinate, including a jetty, roof
  // or waterline. It must not home in on a nearby running case carrier.
  if (g.player.ride?.chassis.artillery) {
    const { x, z } = point;
    return Math.max(Math.abs(x), Math.abs(z)) <= g.world.limit
      ? {
          id: "Pin",
          at: { x, z, y: surfaceHeight(x, z) },
          label: "",
          relayId: "",
          salvo: true,
        }
      : null;
  }
  const large = g.world.limit > 83;
  let pin = null,
    best = large ? 13 : 4.8;
  function offer(at, id, label = "", relayId = "") {
    const d = distance(point, at);
    if (d >= best) return;
    best = d;
    pin = { at, id, label, relayId };
  }
  if (g.broadside)
    for (const q of g.broadside.lanes) {
      if (q.phase !== "flight") offer(q, "Ship" + q.id, q.id);
    }
  if (g.escort)
    for (const q of g.escort.lanes) {
      if (q.locked) continue;
      offer(q, "Flight" + q.id, q.id);
      if (q.relay) offer(q.relay, "Relay" + q.id, "", q.id);
    }
  if (g.mode === "conquest" || g.mode === "breakthrough")
    for (const q of g.world.points)
      if (activePoint(g, q) && q.panel?.state !== "off")
        offer(q.panel ?? q, q.id, q.id);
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
    ((pin.salvo && !p.ride?.chassis.artillery) ||
      (!p.dead &&
        !p.para &&
        distance(p, pin.at) < (pin.at.radius ?? 4) &&
        p.y < surfaceHeight(p.x, p.z) + 3 &&
        (pin.id !== "Pin" || p.vehicle || clearLeg(nav, g, pin.at))) ||
      pin.at.locked ||
      pin.at.phase === "flight" ||
      (pin.label &&
        !g.broadside &&
        !g.escort &&
        !activePoint(
          g,
          g.blackout ? g.world.points.find((q) => q.id === pin.label) : pin.at,
        )) ||
      pin.at.state === "off" ||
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
  const scale = document.getElementById("chartScale");
  const readout = document.getElementById("chartReadout");
  const panel = document.getElementById("supportPanel");
  const bar = panel.querySelector("i");
  const available = document.getElementById("supportCharge");
  const help = document.getElementById("supportHint");
  const calls = panel.querySelectorAll("button");
  const labels = document.querySelectorAll("#chartTools span");
  let radio = null,
    artillery = false,
    request = null,
    lens = null,
    large = false;
  function select(kind) {
    request = request === kind ? null : kind;
    if (radio) {
      radio.preview = null;
      radio.along = false;
    }
    refresh = 0;
    frame.classList.toggle("transmitting", !!request);
    for (const b of calls)
      b.setAttribute("aria-pressed", String(b.dataset.call === request));
    labels[0].innerHTML = request
      ? "<kbd>左键</kbd> 确认 <small>LMB · SEND</small>"
      : artillery
        ? "<kbd>左键</kbd> 标点 <small>MARK</small>　<kbd>G</kbd> 齐射 <small>FIRE</small>"
        : "<kbd>左键</kbd> 标路 <small>LMB · ROUTE</small>";
    labels[1].innerHTML = request
      ? "<kbd>右键</kbd> 取消 <small>RMB · CANCEL</small>"
      : "<kbd>右键</kbd> 清除 <small>RMB · CLEAR</small>";
  }
  function updateRadio(g, at) {
    const n = Math.floor(radio.charge);
    if (available.textContent !== String(n)) {
      available.textContent = n;
      bar.style.width = n + "%";
    }
    const time = Math.ceil(radio.ready - g.time);
    for (const b of calls)
      b.classList.toggle(
        "depleted",
        time > 0 || n < RADIO[b.dataset.call].cost,
      );
    const direction = radio.along ? "纵向 / ALONG" : "横向 / ACROSS";
    const hint =
      time > 0
        ? "航线冷却 · " + time + " s / RECHARGING"
        : request === "supply"
          ? "5 秒抵达 · 补给 20 秒<br>Ammo, health & repairs"
          : request === "screen"
            ? "3 秒布烟 · 双向遮蔽<br>R 切换 · " + direction
            : request === "breach"
              ? "6 秒破障 · 压制火力<br>R 切换 · " + direction
              : "目标行动、助攻可充能<br>Earn by helping the team";
    if (help.dataset.hint !== hint) {
      help.dataset.hint = hint;
      help.innerHTML = hint;
    }
    if (!request) return "";
    const preview = (radio.preview = radioPlan(g, request, at));
    cursor.classList.toggle("blocked", !!preview?.reason);
    return (
      preview?.reason ||
      RADIO[request].name + " · " + RADIO[request].delay + " s"
    );
  }
  let u = 0.5,
    v = 0.5,
    planning = false,
    refresh = 0;
  const place = (x, y) => {
    u = clamp(x, 0, 1);
    v = clamp(y, 0, 1);
    cursor.style.left = u * 100 + "%";
    cursor.style.top = v * 100 + "%";
    const pt = cursorPoint(large, u, v, lens);
    const cellIndex = (value) =>
      clamp(Math.floor(4 + (4 * value) / chartSpan(large)), 0, 7);
    const cell = "ABCDEFGH"[cellIndex(pt.x)] + (cellIndex(pt.z) + 1);
    if (grid.textContent !== cell) grid.textContent = cell;
  };
  return {
    get open() {
      return frame.classList.contains("expanded");
    },
    get planning() {
      return planning;
    },
    get request() {
      return request;
    },
    get lens() {
      return lens;
    },
    rotate() {
      if (request !== "screen" && request !== "breach") return false;
      radio.along = !radio.along;
      refresh = 0;
      return true;
    },
    zoom(delta) {
      if (!planning) return;
      lens = delta ? chartLens(large, lens, u, v, Math.sign(delta)) : null;
      place(u, v);
      scale.textContent = lens
        ? lens.zoom + "× · 0 复位 / RESET"
        : "1× · 滚轮 / ZOOM";
      frame.classList.toggle("enlarged", !!lens);
      refresh = 0;
    },
    select,
    point(g) {
      return cursorPoint(g.world.limit > 83, u, v, lens);
    },
    close() {
      if (request) select(null);
      radio = null;
      panel.hidden = true;
      planning = false;
      lens = null;
      frame.classList.remove("expanded", "planning", "enlarged");
      readout.hidden = true;
    },
    show(g) {
      frame.classList.add("expanded");
      planning = g.mode !== "challenge";
      if (!planning) return;
      large = g.world.limit > 83;
      this.zoom(0);
      refresh = 0;
      radio = g.radio;
      panel.hidden = !radio;
      artillery = !!g.player.ride?.chassis.artillery;
      select(null);
      if (radio) {
        panel.title =
          "本人 " +
          LINK_RADIUS +
          " m · 友军步兵 " +
          RELAY_RADIUS +
          " m / LINK RANGE";
      }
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
      const at = this.point(g);
      const pin = request ? null : pinAt(g, nav, at);
      if (!request) cursor.classList.toggle("blocked", !pin);
      const q = pin?.at;
      let label = radio ? updateRadio(g, at) : "";
      if (!request && g.player.ride?.chassis.artillery) {
        const v = g.player.ride;
        const mark = g.guide.pin?.at ?? pin?.at;
        const plan = plotBarrage(v, mark);
        const status = batteryReady(v);
        label =
          v.barrage && !v.barrage.launched && v.barrage.release == null
            ? "架设中 · G 取消 / CANCEL"
            : status ||
              plan.reason ||
              (g.guide.pin ? "已标 / PIN　" : "") +
                Math.round(plan.metres) +
                " m · " +
                plan.flight.toFixed(1) +
                " s　R " +
                (v.power.line ? "横列 / LINE" : "集中 / BOX");
        cursor.classList.toggle("blocked", !pin || !!plan.reason);
      } else if (!label && !pin) label = "不可标记 / NO ROUTE";
      else if (pin?.relayId)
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
      else if (pin?.label)
        label =
          pin.label +
          " · " +
          (g.broadside
            ? q.phase === "link"
              ? "制导 / LINK · " + Math.ceil(q.left) + " s"
              : q.phase === "reset"
                ? "重置 / RESET"
                : q.side
                  ? "携带者 / RUNNER"
                  : "火控器 / PICK UP"
            : g.escort
              ? "航标 / DRONE　" + q.blue + " : " + q.red
              : g.blackout
                ? q.state === "armed"
                  ? "断电 / CUT · " + Math.ceil(q.left) + " s"
                  : "终端 / GRID"
                : q.name + " / " + q.en);
      readout.hidden = !label;
      if (!label) return;
      if (label !== readout.textContent) readout.textContent = label;
      const margin = Math.min(0.5, (artillery ? 126 : 94) / canvas.clientWidth);
      readout.style.left = clamp(u, margin, 1 - margin) * 100 + "%";
      readout.style.top = 100 * v + "%";
      readout.classList.toggle("below", v < 0.26);
    },
  };
}
