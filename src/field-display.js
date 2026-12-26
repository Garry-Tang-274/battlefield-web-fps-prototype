// Adjust information density, never aim, controls or movement. Shared state
// is sampled at HUD cadence; the bearing tape follows the view each frame.
import { isRange } from "./modes.js?rev=20261226-r2";
import { sightProbe } from "./hit-volume.js?rev=20261226-r2";
import { screened } from "./smoke.js?rev=20261226-r2";

const degrees = 180 / Math.PI;
const compassPoints = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const wrap = (a) => a - 360 * Math.floor(a / 360);

export function bearing(yaw) {
  const angle = wrap(-yaw * degrees);
  const heading = Math.round(angle) % 360;
  return { angle, heading, name: compassPoints[Math.round(heading / 45) % 8] };
}

// The centre readout stays still. Each neighbouring tick is a real bearing,
// not a fixed number painted next to the heading. Extra ticks at both ends
// keep the visible strip continuous across north.
function headingTape(root) {
  const ticks = document.createElement("div");
  ticks.className = "heading-strip";
  for (let angle = -75; angle <= 435; angle += 15) {
    const mark = document.createElement("span");
    const m = wrap(angle);
    mark.textContent = m % 45 ? m : compassPoints[m / 45];
    mark.className = m % 45 ? "" : "pole";
    mark.style.left = angle * 3 + "px";
    ticks.append(mark);
  }
  const label = document.createElement("b"),
    goal = document.createElement("i");
  root.replaceChildren(ticks, label, goal);
  let last = -1,
    previous = -1;
  return (yaw, turn) => {
    const { angle, heading, name } = bearing(yaw);
    const x = Math.round(angle * 3);
    if (previous !== x) {
      ticks.style.transform = "translate3d(" + -x + "px,0,0)";
      previous = x;
    }
    if (heading !== last) {
      label.textContent = name + "  " + String(heading).padStart(3, "0") + "°";
      last = heading;
    }
    const show = turn != null && Math.cos(turn) > 0.574;
    if (goal.hidden === show) goal.hidden = !show;
    if (show)
      goal.style.translate =
        Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) * degrees * 3) +
        "px";
  };
}

// A single friendly readout only when the crosshair actually intersects
// a uniform. Smoke, the nearest body, or a wall terminates recognition.
export function identify(g, origin, dir) {
  const hit = sightProbe(g, origin, dir, 50, g.player);
  if (hit.target?.team !== 1) return null;
  const end = {
    x: origin.x + dir.x * hit.length,
    y: origin.y + dir.y * hit.length,
    z: origin.z + dir.z * hit.length,
  };
  return !screened(g, origin, end) ? hit.target : null;
}

export function createFieldDisplay() {
  const hud = document.getElementById("hud");
  const updateTape = headingTape(document.getElementById("compass"));
  const belt = document.getElementById("magazine");
  const tag = document.getElementById("friendlyID");
  const dir = new window.THREE.Vector3();
  const slots = Array.from(document.querySelectorAll("[data-slot]"));
  let subject, seen, kit, until, attach, gun, rounds, terminal;
  function reset() {
    attach = gun = subject = kit = null;
    seen = until = 0;
    tag.hidden = true;
    for (const slot of slots) slot.classList.remove("active");
  }
  reset();

  function friend(g, p) {
    const b =
      g.phase === "active" &&
      !p.dead &&
      !p.para &&
      !p.vehicle &&
      !p.rescuing &&
      !p.operating &&
      !p.prepare &&
      p.inspect < 0.1 &&
      p.sprint < 0.55 &&
      !isRange(g.mode)
        ? identify(g, g.camera.position, g.camera.getWorldDirection(dir))
        : null;
    if (b !== subject) {
      seen = g.time;
      subject = b;
    }
    const show = !!b && g.time - seen >= 0.1;
    if (tag.hidden === show) tag.hidden = !show;
    if (!show) return;
    const covering = g.coverFire?.shooters.some((s) => s.id === b.id);
    const role = covering ? "掩护 / COVER" : b.specialist ? "RIFT" : b.gun.name;
    const text = b.name + "　" + role;
    if (text !== tag.firstElementChild.textContent)
      tag.firstElementChild.textContent = text;
    tag.classList.toggle("wing", b.id < (g.teamSize > 6 ? 3 : 2));
    tag.lastElementChild.style.transform = "scaleX(" + b.health / 100 + ")";
  }

  function update(g, w, ammo) {
    const p = g.player;
    const equipped = !!g.rainline?.equipped;
    const changed =
      equipped !== terminal ||
      w !== gun ||
      attach !== p.ride ||
      kit !== p.ride?.crewSeat;
    if (changed) {
      terminal = equipped;
      gun = w;
      attach = p.ride;
      kit = p.ride?.crewSeat;
      until = g.time + (p.vehicle ? 9 : 2.1);
      for (const slot of slots)
        slot.classList.toggle(
          "active",
          !p.vehicle && !equipped && Number(slot.dataset.slot) === p.weapon,
        );
    }
    const guide =
      equipped ||
      g.time < 12 ||
      !!g.course?.current ||
      p.para ||
      p.inspect > 0.12 ||
      p.switchTime > 0 ||
      g.time < until;
    hud.classList.toggle("familiar", !guide);
    hud.classList.toggle("sighted", p.ads > 0.54 || !!p.sensor);
    if (!p.vehicle && (changed || rounds !== ammo.mag)) {
      rounds = ammo.mag;
      belt.style.setProperty("--count", w.mag);
      belt.style.setProperty("--fill", (100 * rounds) / w.mag + "%");
      belt.classList.toggle("short", rounds <= Math.max(1, w.mag * 0.2));
    }
    friend(g, p);
  }
  return { updateTape, update, reset };
}
