import { routes, deployment } from "./routes.js?rev=20261226-r2";
import { MAPS } from "../src/maps.js?rev=20261226-r2";
import { BUILD } from "../src/config.js?rev=20261226-r2";

const $ = id => document.getElementById(id);
const ordinal = n => String(n).padStart(2, "0");
const names = { broadside:"舰队决战", training:"自由靶场", escort:"航标护送", salvage:"黑匣回收", conquest:"据点争夺", breakthrough:"前线推进" };

function show() {
  const route = routes.find(r => r.id === location.hash.slice(1)) || routes[0];
  const number = ordinal(routes.indexOf(route) + 1);
  $("picker").value = route.id;
  for (const b of $("choices").children) {
    b.setAttribute("aria-pressed", String(b.value === route.id));
    b.querySelector("em").textContent = b.value === route.id ? "›" : "";
  }
  $("number").textContent = number + " / " + ordinal(routes.length);
  $("shot").src = "../assets/screenshots/" + route.photo + ".jpg?rev=" + BUILD;
  $("shot").alt = route.title + " · " + route.en;
  $("heading").textContent = route.title + " · " + route.en;
  $("mission").textContent = MAPS[route.map].name + " · " + names[route.operation];
  $("tip").textContent = route.tip;
  $("hint").textContent = route.hint;
  $("launch").href = deployment(route, location.href);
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
$("copy").onclick = async () => {
  const url = $("launch").href;
  try {
    await navigator.clipboard.writeText(url);
    if (url === $("launch").href) $("message").textContent = "已复制，可在电脑上打开。";
  } catch {
    if (url !== $("launch").href) return;
    $("message").textContent = "选中下面的地址，手动复制：";
    $("manual").value = url;
    $("manual").hidden = false;
    $("manual").select();
  }
};
window.addEventListener("hashchange", show);
show();
