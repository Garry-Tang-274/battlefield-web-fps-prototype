import { chartSpan } from "./theatre.js?rev=20261229-r3";
import { squadPost } from "./reinforcement.js?rev=20261229-r3";
import { spawnFocus } from "./tactics.js?rev=20261229-r3";
import { isRange } from "./modes.js?rev=20261229-r3";
import {
  mobilePost,
  playerBase,
  combatBay,
} from "./transport.js?rev=20261229-r3";
import { deployment, formatTime } from "./match-ui.js?rev=20261229-r3";
import { drawChart, laneCounts } from "./tactical-map.js?rev=20261229-r3";
import {
  lastExchange,
  otherSector,
  arrivalReading,
  approachLens,
  closePosts,
  reliefLane,
  spreadPosts,
} from "./reentry.js?rev=20261229-r3";

function recap($, p, second) {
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
  if (loss.other) {
    const sector =
      second && Math.round(second.hpLoss) === loss.other
        ? second.bearing
        : "其他";
    $("lossDetail").textContent += "　" + sector + " −" + loss.other;
  }
}

// Mark the incapacitation point and a coarse incoming sector. The arc
// stays in world space even when the attacker moves or is recycled.
function overlay(c, field, g, pins, posts, lens, trail, second) {
  const size = field.clientWidth;
  if (size < 200) return; // Map is hidden on short screens.
  const unit = 224 / size;
  const metres = size / (2 * (lens?.span ?? chartSpan(true)));
  const at = (q) => ({
    x: size / 2 + (q.x - (lens?.x ?? 0)) * metres,
    y: size / 2 + (q.z - (lens?.z ?? 0)) * metres,
  });
  const dead = at(g.player),
    loss = g.player.incoming.at(-1);
  c.save();
  c.scale(unit, unit);
  const flags = g.escort?.lanes ?? g.world.points;
  const marks = [
    dead,
    ...flags
      .filter((q) => !g.front || q.band === g.stage)
      .map((q) => at(q.panel ?? q)),
  ];
  const buttons = [...pins.children];
  const anchors = posts.map(at);
  const locations = spreadPosts(anchors, marks, size);
  if (lens) {
    const q = g.world.points[g.stage];
    const goal = at(q.panel ?? q);
    const radius = 9.3 / unit + 4;
    if (trail) {
      c.save();
      // Keep the objective's letter visible when the path runs to its centre.
      c.beginPath();
      c.rect(0, 0, size, size);
      c.moveTo(goal.x + radius, goal.y);
      c.arc(goal.x, goal.y, radius, 0, 2 * Math.PI);
      c.clip("evenodd");
      c.beginPath();
      for (const p of trail.points) {
        const v = at(p);
        c.lineTo(v.x, v.y);
      }
      c.lineJoin = c.lineCap = "round";
      c.lineWidth = 5;
      c.strokeStyle = "#0c262cdb";
      c.stroke();
      c.setLineDash([6, 5]);
      c.lineWidth = 2.5;
      c.strokeStyle = "#ffdc9e";
      c.stroke();
      const start = at(trail.points[0]);
      c.setLineDash([]);
      c.beginPath();
      c.arc(start.x, start.y, 4, 0, 2 * Math.PI);
      c.fillStyle = "#0c262c";
      c.fill();
      c.stroke();
      c.restore();
    }
    c.beginPath();
    c.arc(goal.x, goal.y, radius, 0, 2 * Math.PI);
    c.strokeStyle = "#ffdc9e";
    c.lineWidth = 2;
    c.stroke();
  }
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
  for (const hit of [second, loss]) {
    if (hit?.arc == null) continue;
    const primary = hit === loss;
    const angle = (hit.arc * Math.PI) / 4 - Math.PI / 2;
    const range = Math.max(
      29,
      Math.min(primary ? 72 : 57, hit.distance * metres),
    );
    const ink = c.createRadialGradient(0, 0, 4, 0, 0, range);
    ink.addColorStop(0, primary ? "#ff9452cf" : "#ffdec0a6");
    ink.addColorStop(1, primary ? "#f7673444" : "#ffdec018");
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, range, angle - Math.PI / 8, angle + Math.PI / 8);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
    c.beginPath();
    c.arc(0, 0, range, angle - Math.PI / 8, angle + Math.PI / 8);
    c.setLineDash(primary ? [] : [4, 3]);
    c.strokeStyle = primary ? "#ff926f" : "#ffdec0";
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
function pin(g, value, approaches) {
  const entry = approaches.find((p) => p.value === value);
  if (entry) return entry;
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

export function createDeployMap(sound, approach) {
  const $ = (id) => document.getElementById(id);
  const screen = $("deployMap"),
    pins = $("deploymentPins"),
    group = $("squadPosts"),
    paths = $("approachPosts");
  const bays = $("combatBays"),
    select = $("spawnSelect"),
    ring = $("joinRing");
  const counts = $("postCounts");
  const field = $("deploymentChart"),
    c = field.getContext("2d");
  const response = $("reliefLane"),
    arrival = $("routeArrival"),
    estimate = $("routeEstimate");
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
    posts = [],
    approaches = [],
    sector,
    second,
    selected,
    trail,
    reroute;
  return (g, chart, opening = false, force = false) => {
    const full = g.teamSize > 6 && !isRange(g.mode);
    if (opening || sector !== g.stage) {
      sector = g.stage;
      approaches = closePosts(g);
      selected = trail = null;
      reroute = 0;
      estimate.hidden = arrival.hidden = true;
      paths.hidden = !approaches.length;
      group.hidden = !full;
      screen.hidden = !full && !approaches.length;
      $("hud").classList.toggle("reinforcing", !screen.hidden);
      paths.replaceChildren(
        ...approaches.map((p) => {
          const b = button(p.value, p.title + "　" + p.detail);
          const key = document.createElement("kbd");
          key.textContent = p.key;
          b.setAttribute("aria-keyshortcuts", p.key);
          const detail = document.createElement("small");
          detail.textContent = p.detail;
          b.append(key, p.title, detail);
          return b;
        }),
      );
    }
    if (opening) {
      second = otherSector(g.player);
      recap($, g.player, second);
      response.hidden = ring.hidden = true;
      posts = [];
      signature = "";
      hover = null;
    }
    if (screen.hidden) return deployment(g, opening);
    let refresh = opening || force || g.time >= next;
    if (refresh && full) {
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
    }
    const ready = deployment(g, opening, posts, approaches);
    const mode = bays.dataset.selected;
    const active = mode === "foot" ? select.value : null;
    if (signature !== select.dataset.points || (!full && active !== selected))
      refresh = true;
    if (refresh) {
      next = g.time + 0.14;
      if (!full) {
        const q = g.world.points[g.stage];
        const cutting = q.panel?.state === "armed";
        const role = g.attack === 1 ? "进攻 / ATK" : "防守 / DEF";
        counts.textContent =
          role +
          "　" +
          q.id +
          " · " +
          q.name +
          (cutting ? "　⚡ " + Math.ceil(q.panel.left) + " s" : "");
      }
      $("postClock").textContent = g.overtime
        ? "加时 / OT"
        : formatTime(g.remaining);
    }
    if (!response.hidden)
      response.setAttribute("aria-pressed", String(response.value === active));
    if (signature !== select.dataset.points) {
      signature = select.dataset.points;
      reroute = 0;
      const areas = [...select.options].filter(
        (o) => o.value && !o.value.startsWith("squad:"),
      );
      pins.replaceChildren(
        ...areas.map((o) => {
          const b = button(o.value, o.text);
          b.textContent = pin(g, o.value, approaches).label;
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
    if (refresh && !full) {
      // Compact windows omit the chart. The dropdown must still compare
      // both sprints and the selected post must keep its live ETA.
      if (g.time >= reroute) {
        for (const [i, post] of approaches.entries()) {
          post.trail = approach(post.point);
          const button = paths.children[i];
          const detail =
            post.detail +
            (post.trail ? " · ≈" + post.trail.seconds.toFixed(1) + " s" : "");
          const name = post.title + "　" + detail;
          if (button.lastElementChild.textContent !== detail) {
            button.lastElementChild.textContent = detail;
            button.title = name;
            button.setAttribute("aria-label", name);
          }
          const option = [...select.options].find(
            (o) => o.value === post.value,
          );
          const title = post.key + "　" + name;
          if (option && option.text !== title) option.text = title;
        }
        reroute = g.time + 0.8;
      }
      trail = approaches.find((p) => p.value === active)?.trail;
      estimate.hidden = arrival.hidden = !trail;
      const label = trail ? "步程 / ROUTE ≈ " + trail.metres + " m" : "";
      if (estimate.textContent !== label) estimate.textContent = label;
      if (trail) {
        const reading = arrivalReading(g, trail.seconds);
        if (arrival.textContent !== reading.label)
          arrival.textContent = reading.label;
        if (arrival.dataset.tone !== reading.tone)
          arrival.dataset.tone = reading.tone;
      }
    }
    if (refresh && field.clientWidth) {
      const anchors = [...pins.children].map(
        (b) => pin(g, b.dataset.post, approaches).point,
      );
      const q = g.world.points[g.stage];
      const lens = full
        ? null
        : approachLens([g.player, q.panel ?? q, ...anchors]);
      drawChart(c, chart, g, true, lens);
      overlay(c, field, g, pins, anchors, lens, trail, second);
    }
    selected = active;
    if (!full) {
      for (const b of paths.children)
        b.setAttribute("aria-pressed", String(active === b.dataset.post));
      return ready;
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
