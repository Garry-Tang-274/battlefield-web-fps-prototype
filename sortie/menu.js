import { routes, deployment } from "./routes.js?rev=20261229-r4";
import { updateNavigation } from "./browse.js?rev=20261229-r4";
import { MAPS } from "../src/maps.js?rev=20261229-r4";
import { BUILD } from "../src/config.js?rev=20261229-r4";

const $ = id => document.getElementById(id);
const ordinal = n => String(n).padStart(2, "0");
const names = { signal:"信标夺运", broadside:"舰队决战", training:"自由靶场", escort:"航标护送", salvage:"黑匣回收", conquest:"据点争夺", breakthrough:"前线推进" };

function show() {
  const route = routes.find(r => r.id === location.hash.slice(1)) || routes[0];
  const number = ordinal(routes.indexOf(route) + 1);
  updateNavigation(route);
  $("picker").value = route.id;
  for (const b of $("choices").children) {
    b.setAttribute("aria-pressed", String(b.value === route.id));
    b.querySelector("em").textContent = b.value === route.id ? "›" : "";
  }
  $("number").textContent = number + " / " + ordinal(routes.length);
  $("shot").src = "../assets/screenshots/" + route.photo + ".jpg?rev=" + BUILD;
  $("shot").alt = route.title + " · " + route.en;
  $("heading").textContent = route.title + " · " + route.en;
  $("mission").textContent = MAPS[route.map].name + " · " + (route.id === "lastlight" ? "断电奇袭" : names[route.operation]);
  $("tip").textContent = route.tip;
  $("hint").textContent = route.hint;
  $("launch").href = deployment(route, location.href);
  ++copyRequest;
  $("manual").hidden = true;
  $("message").textContent = "";
}

routes.forEach((r, i) => {
  const n = ordinal(i + 1);
  const b = document.createElement("button");
  b.type = "button";
  b.value = r.id;
  b.innerHTML = `<i>${n}</i><span><b>${r.title}</b><small>${r.en}</small></span><em aria-hidden="true"></em>`;
  b.onclick = () => { location.hash = r.id; };
  $("choices").append(b);
  $("picker").add(new Option(n + "  " + r.title + " / " + r.en, r.id));
});
$("picker").onchange = e => { location.hash = e.target.value; };
let copyRequest = 0;
async function copyLink(guide) {
  const ticket = ++copyRequest;
  const url = $(guide ? "guide-link" : "launch").href;
  const field = $("manual");
  field.hidden = true;
  $("message").textContent = "";
  try {
    await navigator.clipboard.writeText(url);
    if (ticket !== copyRequest) return;
    $("message").textContent = guide ? "已复制手册链接 · Guide link copied" : "已复制出击链接 · Deployment link copied";
  } catch {
    if (ticket !== copyRequest) return;
    $("message").textContent = "选中下面的地址，手动复制 · Copy the selected link";
    field.setAttribute("aria-label", guide ? "手册链接 / Guide link" : "出击链接 / Deployment link");
    field.value = url;
    field.hidden = false;
    field.select();
  }
}
$("copy").onclick = () => copyLink(false);
$("guide-link").onclick = event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  copyLink(true);
};
window.addEventListener("hashchange", show);
show();
