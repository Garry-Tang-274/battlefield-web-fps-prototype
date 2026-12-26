import { SHORTCUTS, WHEEL } from "./shortcuts.js?rev=20261226-r3";

const fold = (text) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/⇧/g, "shift")
    .replace(/\s*\+\s*/g, "+")
    .replace(/\s+/g, " ")
    .trim();

// A single key should find “E + S”, not every English word ending in e.
// Match each description together with the title/term that explains it.
export function manualQuery(text) {
  const words = fold(text);
  if (!words) return null;
  const terms = words
    .split(" ")
    .map((word) =>
      /^[a-z0-9]{1,2}$/.test(word) ? new RegExp("\\b" + word + "\\b") : word,
    );
  return (content) => {
    const value = fold(content);
    return terms.every((term) =>
      typeof term === "string" ? value.includes(term) : term.test(value),
    );
  };
}

function filter(page, match) {
  let heading = null,
    used = false,
    hits = 0;
  function reveal(...nodes) {
    const on =
      !match || match([heading, ...nodes].map((n) => n?.textContent).join(" "));
    for (const n of nodes) n.hidden = !on;
    if (on) {
      ++hits;
      used = true;
    }
    return on;
  }
  for (const section of page.children) {
    if (section.tagName === "H3") {
      if (heading) heading.hidden = !used;
      heading = section;
      used = false;
    } else if (section.matches(".manual-grid, dl")) {
      const before = hits;
      for (const row of section.children) {
        if (row.tagName === "DT") reveal(row, row.nextElementSibling);
        else if (row.tagName !== "DD") reveal(row);
      }
      section.hidden = hits === before;
    } else reveal(section);
  }
  if (heading) heading.hidden = !used;
  return hits;
}

export function fieldManual() {
  const el = (id) => document.getElementById(id);
  const menu = el("helpMenu"),
    scroller = menu.querySelector(".manual-pages");
  const search = el("manualSearch"),
    counter = el("manualPage");
  const chapters = [...menu.querySelectorAll(".manual-index button")];
  let active = 0;
  function render() {
    const match = manualQuery(search.value);
    let count = 0;
    chapters.forEach((button, i) => {
      const view = el(button.getAttribute("aria-controls"));
      const found = filter(view, match);
      const selected = !match && active === i;
      button.setAttribute("aria-pressed", String(selected));
      view.hidden = match ? !found : !selected;
      count += found;
    });
    counter.textContent = match
      ? "检索 / RESULTS · " + count
      : "FIELD MANUAL / 0" + (active + 1);
    el("manualEmpty").hidden = count !== 0;
    scroller.scrollTop = 0;
  }
  function read(index) {
    active = index;
    search.value = "";
    render();
  }
  chapters.forEach((b, i) => (b.onclick = () => read(i)));
  search.oninput = render;
  menu.addEventListener("keydown", (e) => {
    if (e.isComposing) return e.stopPropagation();
    if (e.code === "Slash" && e.target !== search && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      search.focus();
    }
    if (e.target === search) {
      if (e.code === "Escape" && search.value) {
        e.preventDefault();
        e.stopPropagation();
        read(active);
      } else if (e.code !== "Escape") e.stopPropagation();
    }
  });
  return (settings, vehicle, windowed, rainline = false) => {
    const {
      toggleAim,
      toggleSprint,
      toggleCrouch,
      mouseBack,
      mouseForward,
      quickQ,
      wheelCycle,
    } = settings;
    el("helpAim").textContent = windowed
      ? "拖动观察 / Drag to look"
      : toggleAim
        ? "切换瞄准 / Toggle aim"
        : "按住瞄准 / Hold to aim";
    el("helpLow").textContent = toggleCrouch
      ? "切换蹲伏 / Toggle crouch"
      : "按住蹲伏 / Hold to crouch";
    el("helpRun").textContent = toggleSprint
      ? "切换冲刺 / Toggle sprint"
      : "按住冲刺 / Hold to sprint";
    el("helpQ").textContent = windowed
      ? "切换瞄准 / Toggle aim"
      : SHORTCUTS[quickQ];
    el("helpBack").textContent = SHORTCUTS[mouseBack];
    el("helpForward").textContent = SHORTCUTS[mouseForward];
    el("helpWheel").textContent = WHEEL[wheelCycle];
    read(vehicle ? 3 : rainline ? 4 : 0);
  };
}
