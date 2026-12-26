// One event per confirmed elimination, not per pellet or vehicle pulse.
// Symbols match the original Breaking Tide in-engine trailer's helmet mark.
import { clamp } from "./core.js?rev=20261226-r1";
import { CHAIN_SECONDS } from "./commendations.js?rev=20261226-r1";
const node = (id) => document.getElementById(id);
const helmet =
  "M2 9 4.4 4.7 9 2h6l4.6 2.7L22 9v5l-3.5 2.5-.9 4-4.6 1.7V19h-2v3.2l-4.6-1.7-.9-4L2 14ZM3 8l6-1h6l6 1-1-1.4L15 5.5H9L4 6.6ZM4 10l5 1 3 1.5 3-1.5 5-1-1 3-3 1.5-4-1-4 1L5 13Zm6.6 7.6h2.8L12 15Z";
const symbols = {
  unit: helmet,
  precision: helmet,
  vehicle:
    "M1 11 7 8l2-3h7l2 3h5v2h-5l4 2v2H1Zm0 5h22l-2 4H3Zm3.2 1v1.8h2V17zm4.4 0v1.8h2V17zm4.4 0v1.8h2V17zm4.4 0v1.8h2V17z",
  air: "M11 1h2l1.5 7L23 14v2l-9-2.1-.3 4.5L17 21v1.5l-5-1-5 1V21l3.3-2.6-.3-4.5L1 16v-2l8.5-6Z",
  aid: "M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z",
  plate:
    "M12 1a11 11 0 1 0 .001 22A11 11 0 0 0 12 1Zm0 3a8 8 0 1 0 .001 16A8 8 0 0 0 12 4Zm0 4a4 4 0 1 0 .001 8A4 4 0 0 0 12 8Z",
};
function insignia(kind) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.dataset.stamp = kind;
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("fill-rule", "evenodd");
  path.setAttribute("d", symbols[kind]);
  svg.appendChild(path);
  return svg;
}

export class Feedback {
  constructor(settings) {
    this.settings = settings;
    this.marker = node("hitmarker");
    this.ribbon = node("award");
    this.chain = node("chainGauge");
    this.arcs = Array.from(node("damageDirection").children, (el) => ({
      el,
      time: 0,
    }));
    this.reset();
  }
  reset() {
    this.flash = this.life = this.tallyLife = 0;
    this.elapsed = this.damage = 0;
    this.totals = new WeakMap();
    this.marker.style.opacity = 0;
    this.ribbon.hidden = true;
    this.chain.hidden = true;
    this.arcs.forEach((a) => {
      a.el.hidden = true;
      a.time = 0;
    });
    node("damageTally").textContent = "";
  }
  hit(
    kill = false,
    head = false,
    kind = "unit",
    amount = 0,
    unit = null,
    through = false,
  ) {
    const marker = this.marker;
    const hull = kind === "hull" || kind === "vehicle";
    // Alternating contacts can share a frame. Count each target separately
    // even while its number gives way to a more important confirmation.
    let total = null;
    if (unit && amount > 0 && (kind !== "plate" || !kill)) {
      const previous = this.totals.get(unit);
      total = amount + (previous?.until > this.elapsed ? previous.damage : 0);
      if (kill) this.totals.delete(unit);
      else this.totals.set(unit, { damage: total, until: this.elapsed + 0.58 });
    }
    // Keep the number and the marker together through a splash hit.
    if (!kill && this.flash > 0.12 && marker.classList.contains("kill")) return;
    if (total != null) {
      this.damage = total;
      this.tallyLife = 0.58;
      const label = node("damageTally");
      label.textContent = String(Math.round(this.damage));
      label.style.opacity = "1";
      label.classList.toggle("hull", hull);
      label.classList.toggle("precision", head);
      label.classList.toggle("through", through);
      // The two segments measure recent damage from this player only.
      // They are not the target's health or a second score.
      const maximum = unit.chassis?.health ?? 100;
      const percent = (n) =>
        clamp((n * 100) / maximum, 0, 100).toFixed(1) + "%";
      label.style.setProperty("--previous", percent(total - amount));
      label.style.setProperty("--damage", percent(total));
    } else if (this.tallyLife > 0) {
      // A range plate scores points, not the previous target's damage.
      this.tallyLife = 0;
      node("damageTally").textContent = "";
    }
    if (kill && unit) this.totals.delete(unit);
    this.flash = this.full = kill ? 0.32 : 0.18;
    marker.classList.toggle("kill", kill);
    marker.classList.toggle("precision", head);
    marker.classList.toggle("through", through);
    marker.classList.toggle("armor", hull);
    marker.classList.toggle("plate", kind === "plate");
    marker.style.opacity = "1";
  }
  award({
    kind,
    stamps = [kind],
    title,
    note = "",
    distance,
    weapon = "",
    victim = "",
    total,
  }) {
    const root = this.ribbon;
    const icons = node("stamps");
    const list = stamps.map(insignia);
    icons.replaceChildren(...list);
    root.dataset.kind = kind;
    root.classList.toggle("multi", list.length > 1);
    node("awardTool").textContent = weapon.split(" / ")[0];
    node("awardName").textContent = title;
    node("awardValue").textContent = total ? "+" + total : "";
    node("awardDetail").textContent = [
      victim,
      distance != null ? distance + " m" : "",
      note,
    ]
      .filter(Boolean)
      .join("　·　");
    this.life = this.duration =
      kind === "plate" ? 1.16 : list.length > 1 ? 2.2 : 1.7;
    root.hidden = false;
    root.style.opacity = 1;
  }
  graze(azimuth) {
    this.incoming(azimuth, true);
  }
  incoming(azimuth, near = false) {
    // Store bearings in the world frame. Turning the camera keeps them
    // attached to the source, and three distinct directions can coexist.
    const arc =
      this.arcs.find((a) => a.time > 0 && Math.cos(azimuth - a.angle) > 0.9) ??
      this.arcs.reduce((old, a) => (a.time < old.time ? a : old));
    if (near && arc.time > 0 && !arc.near) return;
    arc.near = near;
    arc.el.classList.toggle("near", near);
    arc.angle = azimuth;
    arc.time = near ? 0.43 : 0.84;
    arc.el.hidden = false;
  }
  project(yaw, offset) {
    for (const a of this.arcs)
      if (a.time > 0)
        a.el.style.transform = "rotate(" + (a.angle + yaw) + "rad)";
    if (this.offset !== offset) {
      this.offset = offset;
      this.marker.style.translate = node("damageTally").style.translate =
        offset;
    }
  }
  step(dt, g) {
    // Use the match clock, including pauses, rather than a CSS timer.
    this.elapsed += dt;
    const remaining = 1 - (g.time - g.combat.last) / CHAIN_SECONDS;
    const count = g.combat.chain;
    const live =
      g.phase === "active" && !g.player.dead && count >= 2 && remaining > 0;
    if (this.chain.hidden === live) this.chain.hidden = !live;
    if (live) {
      const text = "×" + count;
      const label = this.chain.firstElementChild;
      if (label.textContent !== text) label.textContent = text;
      this.chain.style.setProperty("--remaining", remaining);
      this.chain.classList.toggle("multi", count >= 2);
    }
    for (const a of this.arcs)
      if (a.time > 0) {
        a.time = Math.max(0, a.time - dt);
        a.el.style.opacity = Math.min(0.94, a.time * 2.4);
        if (!a.time) a.el.hidden = true;
      }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt);
      const t = this.full - this.flash;
      this.marker.style.opacity = Math.min(1, this.flash * 12);
      this.marker.style.scale =
        1 + this.settings.shake * 0.49 * Math.exp(-t * 21);
      if (this.marker.classList.contains("kill")) {
        const f = clamp(t / 0.22, 0, 1);
        this.marker.style.setProperty(
          "--release",
          1 + this.settings.shake * 0.42 * f * (2 - f),
        );
        this.marker.style.setProperty("--echo", 0.92 * (1 - f * f));
      }
    }
    if (this.tallyLife > 0) {
      this.tallyLife = Math.max(0, this.tallyLife - dt);
      const tally = node("damageTally");
      tally.style.opacity = clamp(this.tallyLife * 6, 0, 1);
      tally.style.scale =
        1 +
        this.settings.shake * 0.27 * Math.exp(-(0.58 - this.tallyLife) * 28);
    }
    if (this.life > 0) {
      this.life = Math.max(0, this.life - dt);
      const t = this.duration - this.life;
      this.ribbon.style.opacity = Math.min(1, this.life * 4.6);
      this.ribbon.style.translate =
        "0 " +
        this.settings.shake *
          (13 * Math.exp(-t * 19) - 6 * Math.max(0, 1 - 5 * this.life)) +
        "px";
      node("stamps").lastElementChild.style.scale =
        1 + this.settings.shake * 0.6 * Math.exp(-t * 17);
      if (!this.life) this.ribbon.hidden = true;
    }
  }
}
