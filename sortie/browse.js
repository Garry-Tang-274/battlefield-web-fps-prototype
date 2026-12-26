import { routes } from "./routes.js?rev=20261226-r3";

const byId = id => document.getElementById(id);
const shot = byId("shot");
const previous = byId("previous");
const next = byId("next");

export function updateNavigation(route) {
  const i = routes.indexOf(route);
  const at = offset => routes[(i + offset + routes.length) % routes.length];
  byId("guide-link").href = location.pathname + "#" + route.id;
  for (const [link, delta] of [[previous, -1], [next, 1]]) {
    const route = at(delta);
    link.href = "#" + route.id;
    link.title = route.title + " · " + route.en;
  }
}
previous.parentElement.hidden = byId("guide-link").hidden = false;

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.defaultPrevented || event.target.closest("input, select, textarea, [contenteditable]")) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const link = event.key === "ArrowRight" ? next : previous;
  location.hash = link.hash;
  if (event.target.closest("#choices")) {
    const target = [...byId("choices").children].find(b => "#" + b.value === link.hash);
    target?.focus();
  }
});

// Leave vertical page scrolling and browser pinch zoom to the device.
let start;
shot.addEventListener("pointerdown", event => {
  start = null;
  if (!event.isPrimary || event.pointerType !== "touch") return;
  start = event;
  shot.setPointerCapture(event.pointerId);
});
shot.addEventListener("pointercancel", () => { start = null; });
shot.addEventListener("pointerup", event => {
  if (!start || start.pointerId !== event.pointerId) return;
  const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
  start = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    location.hash = (dx < 0 ? next : previous).hash;
  }
});
