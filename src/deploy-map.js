import { chartSpan } from "./theatre.js?rev=20261226-r2";
import { squadPost } from "./reinforcement.js?rev=20261226-r2";
import { spawnFocus } from "./tactics.js?rev=20261226-r2";
import { isRange } from "./modes.js?rev=20261226-r2";
import {
  mobilePost,
  playerBase,
  combatBay,
} from "./transport.js?rev=20261226-r2";
import { deployment, formatTime } from "./match-ui.js?rev=20261226-r2";
import { drawChart, laneCounts } from "./tactical-map.js?rev=20261226-r2";
import {
  lastExchange,
  reliefLane,
  spreadPosts,
} from "./reentry.js?rev=20261226-r2";

function recap($, p) {
  const loss = lastExchange(p);
  $("deathCause").textContent = loss.name + "　·　" + loss.weapon;
  $("inboundArrow").setAttribute(
    "visibility",
    loss.bearing ? "visible" : "hidden",
  );
  $("inbound").style.transform = "rotate(" + 45 * loss.arc + "deg)";
  $("lastImpact").textContent = [
    loss.head ? "头部 / HEAD" : "最后受击 / LAST HIT",
    loss.bearing,
    loss.distance != null ? loss.distance + " m" : "",
  ]
    .filter(Boolean)
    .join("　");
  $("lossDetail").textContent = loss.hits + "次 · −" + loss.lost + " HP";
  const bar = $("lossBar");
  bar.style.setProperty(
    "--final",
    (100 * loss.lost) / Math.max(1, loss.lost + loss.other) + "%",
  );
  if (loss.other) $("lossDetail").textContent += "　其他 −" + loss.other;
}

// Mark the incapacitation point and a coarse incoming sector. The arc
// stays in world space even when the attacker moves or is recycled.
function overlay(c, field, g, pins) {
  const size = field.clientWidth;
  if (size < 200) return; // Map is hidden on short screens.
  const unit = 224 / size;
  const at = (q) => ({
    x: size * (0.5 + q.x / (2 * chartSpan(true))),
    y: size * (0.5 + q.z / (2 * chartSpan(true))),
  });
  const dead = at(g.player),
    loss = g.player.incoming.at(-1);
  c.save();
  c.scale(unit, unit);
  const flags = g.escort?.lanes ?? g.world.points;
  const marks = [
    dead,
    ...flags.filter((q) => !g.front || q.band === g.stage).map(at),
  ];
  const buttons = [...pins.children];
  const anchors = buttons.map((b) => at(pin(g, b.dataset.post).point));
  const locations = spreadPosts(anchors, marks, size);
  for (const [i, b] of buttons.entries()) {
    const a = anchors[i],
      s = locations[i];
    b.style.left = (s.x / size) * 100 + "%";
    b.style.top = (s.y / size) * 100 + "%";
    if (Math.hypot(s.x - a.x, s.y - a.y) < 13) continue;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(s.x, s.y);
    c.lineWidth = 3;
    c.strokeStyle = "#0c262c";
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle =
      b.getAttribute("aria-pressed") === "true" ? "#ffdc9e" : "#8de5ce";
    c.stroke();
    c.beginPath();
    c.arc(a.x, a.y, 3, 0, 2 * Math.PI);
    c.fillStyle = c.strokeStyle;
    c.fill();
  }
  c.translate(dead.x, dead.y);
  if (loss.arc !== null) {
    const angle = (loss.arc * Math.PI) / 4 - Math.PI / 2;
    const range = Math.max(
      29,
      Math.min(72, (loss.distance * size) / (2 * chartSpan(true))),
    );
    const ink = c.createRadialGradient(0, 0, 4, 0, 0, range);
    ink.addColorStop(0, "#ff9452cf");
    ink.addColorStop(1, "#f7673444");
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, range, angle - Math.PI / 8, angle + Math.PI / 8);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
    c.beginPath();
    c.arc(0, 0, range, angle - Math.PI / 8, angle + Math.PI / 8);
    c.strokeStyle = "#ff926f";
    c.lineWidth = 2;
    c.stroke();
  }
  c.beginPath();
  c.arc(0, 0, 8, 0, 2 * Math.PI);
  c.fillStyle = "#321e20";
  c.fill();
  c.strokeStyle = "#ff926f";
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath();
  c.moveTo(-3, -3);
  c.lineTo(3, 3);
  c.moveTo(-3, 3);
  c.lineTo(3, -3);
  c.strokeStyle = "#fff0db";
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}

// Use the real survey and normal contact visibility, not replay intel.
// Pins designate deployment areas. The dropdown is also the keyboard path.
function pin(g, value) {
  if (value === "post") return { point: g.field.station, label: "前哨" };
  if (value === "base") return { point: playerBase(g), label: "HQ" };
  if (value === "front") return { point: spawnFocus(g, 1), label: "前线" };
  if (value === "bison") return { point: mobilePost(g), label: "野牛" };
  if (value.startsWith("lane:")) {
    const lane = Number(value.slice(5));
    return {
      point: spawnFocus(g, 1, lane),
      label: ["西 W", "中 M", "东 E"][lane + 1],
    };
  }
  return { point: g.world.points.find((q) => q.id === value), label: value };
}
const percent = (v) => (50 + (v * 50) / chartSpan(true)).toFixed(2) + "%";
function locate(el, point) {
  el.style.left = percent(point.x);
  el.style.top = percent(point.z);
}

export function createDeployMap(sound) {
  const $ = (id) => document.getElementById(id);
  const screen = $("deployMap"),
    pins = $("deploymentPins"),
    group = $("squadPosts");
  const bays = $("combatBays"),
    select = $("spawnSelect"),
    ring = $("joinRing");
  const counts = $("postCounts");
  const field = $("deploymentChart"),
    c = field.getContext("2d");
  const response = $("reliefLane");
  c.scale(3, 3);
  function pick(value) {
    if (
      !value ||
      ![...select.options].some((o) => o.value === value && !o.disabled)
    )
      return;
    bays.dataset.selected = "foot";
    select.value = value;
    sound();
  }
  response.onclick = () => pick(response.value);
  function button(value, name) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.post = value;
    b.title = name;
    b.setAttribute("aria-label", name);
    b.onclick = () => pick(value);
    return b;
  }
  let hover = null;
  const mates = [0, 1, 2].map((i) => {
    const b = button("squad:" + i, "");
    b.append(document.createElement("b"), document.createElement("small"));
    b.onpointerenter = () => {
      hover = i;
    };
    b.onpointerleave = () => {
      hover = null;
    };
    group.appendChild(b);
    return b;
  });
  let next = 0,
    signature = "",
    posts = [];
  return (g, chart, opening = false, force = false) => {
    const full = g.teamSize > 6 && !isRange(g.mode);
    if (opening) {
      screen.hidden = !full;
      recap($, g.player);
      response.hidden = true;
      $("hud").classList.toggle("reinforcing", full);
      signature = "";
      hover = null;
    }
    if (!full) return deployment(g, opening);
    let refresh = force || g.time >= next;
    if (refresh) {
      next = g.time + 0.14;
      posts = mates.map((_, i) => squadPost(g, i));
      const [west, mid, east] = laneCounts(g);
      const lane = reliefLane(g, [west, mid, east]);
      response.hidden = !lane;
      if (lane) {
        response.value = lane.value;
        const label = "前线请求 / FRONT　　" + lane.label;
        if (response.textContent !== label) response.textContent = label;
      }
      counts.textContent =
        "友军 / ALLIES　W " + west + "　M " + mid + "　E " + east;
      $("postClock").textContent = g.overtime
        ? "加时 / OT"
        : formatTime(g.remaining);
    }
    const ready = deployment(g, opening, posts);
    const mode = bays.dataset.selected;
    const active = mode === "foot" ? select.value : null;
    if (!response.hidden)
      response.setAttribute("aria-pressed", String(response.value === active));
    if (signature !== select.dataset.points) {
      refresh = true;
      signature = select.dataset.points;
      const areas = [...select.options].filter(
        (o) => o.value && !o.value.startsWith("squad:"),
      );
      pins.replaceChildren(
        ...areas.map((o) => {
          const b = button(o.value, o.text);
          b.textContent = pin(g, o.value).label;
          return b;
        }),
      );
    }
    for (const b of pins.children) {
      const value = b.dataset.post;
      if (value === "post") {
        const opt = select.querySelector('option[value="post"]');
        b.disabled = opt.disabled;
        b.title = opt.text;
        b.setAttribute("aria-label", opt.text);
      }
      b.setAttribute("aria-pressed", String(active === value));
    }
    if (refresh) {
      drawChart(c, chart, g, true);
      overlay(c, field, g, pins);
    }
    let focus = active ? null : combatBay(g, mode)?.vehicle;
    for (const [i, b] of mates.entries()) {
      const post = posts[i];
      const chosen = active === b.dataset.post;
      if (chosen) focus = post.spot;
      b.setAttribute("aria-pressed", String(chosen));
      if (refresh) {
        const name = g.bots[i].name;
        b.firstElementChild.textContent = name;
        b.lastElementChild.textContent = post.status;
        b.setAttribute("aria-label", name + " · " + post.status);
        b.disabled = !post.spot;
      }
    }
    const preview =
      hover != null && g.bots[hover].alive && !g.bots[hover].passenger;
    if (preview) focus = g.bots[hover];
    ring.classList.toggle("preview", preview && active !== "squad:" + hover);
    ring.hidden = !focus;
    if (focus) locate(ring, focus);
    return ready;
  };
}
