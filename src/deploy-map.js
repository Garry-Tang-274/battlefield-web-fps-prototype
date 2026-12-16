import { chartSpan } from "./theatre.js?rev=20261216-r8";
import { squadPost } from "./reinforcement.js?rev=20261216-r8";
import { spawnFocus } from "./tactics.js?rev=20261216-r8";
import { isRange } from "./modes.js?rev=20261216-r8";
import {
  mobilePost,
  playerBase,
  combatBay,
} from "./transport.js?rev=20261216-r8";
import { deployment, formatTime } from "./match-ui.js?rev=20261216-r8";
import { drawChart, laneCounts } from "./tactical-map.js?rev=20261216-r8";

// Use the real survey and normal contact visibility, not replay intel.
// Pins designate deployment areas. The dropdown is also the keyboard path.
function pin(g, value) {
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
  const c = $("deploymentChart").getContext("2d");
  c.scale(3, 3);
  function button(value, name) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.post = value;
    b.title = name;
    b.setAttribute("aria-label", name);
    b.onclick = () => {
      bays.dataset.selected = "foot";
      select.value = value;
      sound();
    };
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
      $("hud").classList.toggle("reinforcing", full);
      signature = "";
      hover = null;
    }
    if (!full) return deployment(g, opening);
    const refresh = force || g.time >= next;
    if (refresh) {
      next = g.time + 0.14;
      posts = mates.map((_, i) => squadPost(g, i));
      const [west, mid, east] = laneCounts(g);
      counts.textContent =
        "友军 / ALLIES　W " + west + "　M " + mid + "　E " + east;
      $("postClock").textContent = g.overtime
        ? "加时 / OT"
        : formatTime(g.remaining);
      drawChart(c, chart, g, true);
    }
    const ready = deployment(g, opening, posts);
    const mode = bays.dataset.selected;
    const active = mode === "foot" ? select.value : null;
    if (signature !== select.dataset.points) {
      signature = select.dataset.points;
      const areas = [...select.options].filter(
        (o) => !o.value.startsWith("squad:"),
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
      if (refresh || !b.style.left) locate(b, pin(g, value).point);
      b.setAttribute("aria-pressed", String(active === value));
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
