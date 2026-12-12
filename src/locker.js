import { COLLECTION } from "./finishes.js?rev=20261213-r5";
import { loadout } from "./art.js?rev=20261213-r5";
import { FLEET } from "./vehicles.js?rev=20261213-r5";
import { WEAPONS } from "./config.js?rev=20261213-r5";

const $ = (id) => document.getElementById(id);
const caption = {
  operator: ["潮汐小队 · 01", "TIDE-01"],
  foot: ["徒步", "ON FOOT"],
  swift: ["雨燕摩托", "SWIFT"],
  mako: ["越野车", "MAKO"],
  scout: ["侦察车", "SCOUT"],
  bison: ["履带车", "BISON"],
  atlas: ["补给车", "ATLAS"],
  ray: ["气垫船", "RAY"],
  petrel: ["直升机", "PETREL"],
  osprey: ["倾转机", "OSPREY"],
};
// Side views keep similar names and colourways easy to tell apart.
const icons = {
  foot: '<circle cx="18" cy="4" r="2.1"/><path d="m16 8-3 6 5 3 2 5m-7-8-2 5-4 2m2-9 3-4h4l3 5 4-1"/>',
  swift:
    '<circle cx="6" cy="17" r="3.7"/><circle cx="25" cy="17" r="3.7"/><path d="m3 9 8 1 4-2 5 1-6 8H6l5-7m5-6h4l5 13m-3-8 4-1"/>',
  mako: '<circle cx="7" cy="17" r="4.1"/><circle cx="25" cy="17" r="4.1"/><path d="M2 12l3-3h4l4 2h4l3-3h7l3 4M11 17h10M6 8V5H2M21 8l-2-4h-3"/>',
  scout:
    '<circle cx="8" cy="18" r="3.3"/><circle cx="24" cy="18" r="3.3"/><path d="M4 18H2v-7h6l4-6h9l3 5h6v8h-2m-7 0h-10M8 11h15M16 5v6"/>',
  bison:
    '<path d="M7 13h18a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 1 0-7ZM2 11l6-6h18l4 6M9 6v4h5V6m5-1V3h5v2M9 16.5h.1m6.9 0h.1m6.9 0h.1"/>',
  atlas:
    '<circle cx="24" cy="18" r="2.8"/><circle cx="14" cy="18" r="2.8"/><circle cx="7" cy="18" r="2.8"/><path d="M2 15V5h16v10m3-2V7h5l4 5v5h-3M21 12h8M7 10h6m-3-3v6"/>',
  ray: '<path d="M3 14h25l2 4-4 2H6l-4-2Zm8 0V8h9l5 6m-9-6v6M4 6h5v8H4Zm2-2v2M3 17h26"/>',
  petrel:
    '<path d="M3 8v6m0-3 9 1 3-4h7c4 0 7 3 7 7l-3 2H15Zm16-3v3M9 5h20M16 21h11m-8-4v4m5-4v4m-2-13v5h6"/>',
  osprey:
    '<path d="M3 8v6l10 4h11l6-3-4-4H9ZM6 4h10M11 4v3M9 11V7h4v4M17 4h10M22 4v3M20 11V7h4v4m-11 7v2m11-2v2"/>',
};
const hints = {
  operator: [
    "更换作战服、背心和第一人称袖口。",
    "Applies to your uniform, vest and sleeves.",
  ],
  equipment: [
    "选择首发装备，分别保存每一件的涂装。",
    "Start with the selected item. Each has its own finish.",
  ],
  foot: [
    "徒步出发，靠近载具按 E 上车。",
    "Press E near a vehicle to board after deployment.",
  ],
  scout: [
    "侦察车出发 · V 切换视角，F 回正。",
    "Armoured scout · V for chase camera, F to centre.",
  ],
  swift: [
    "轻量摩托 · 过弯侧倾，W + Shift 快速穿插。",
    "Lean into turns · W + Shift to boost.",
  ],
  mako: [
    "轻型越野车出发 · Shift 加速，空格制动。",
    "Electric quad · Shift to boost, Space to brake.",
  ],
  bison: [
    "驶离基地，在安全处停稳并下车，开放部署。",
    "Park in a safe spot and exit to enable respawns.",
  ],
  atlas: [
    "停稳后，靠近卡车的步兵自动获得补给。",
    "Park to resupply nearby infantry automatically.",
  ],
  ray: [
    "跨越海峡 · A/D 原地转向，空格制动。",
    "Cross land and water · A/D pivot · Space brake.",
  ],
  petrel: [
    "运输直升机出发 · 空格升空，C 下降，R 降落。",
    "Transport helicopter · Space up, C down, R land.",
  ],
  osprey: [
    "空格升空，7 米以上按住 W + Shift 巡航。",
    "Space to lift · W + Shift above 7 m for cruise.",
  ],
};
export function locker(ui, portrait, view, finishes, getWorld) {
  let category = null,
    slot,
    invoker;
  const samples = view.models.map((model) => model.group.clone());
  try {
    const stored = JSON.parse(localStorage.getItem("frontline.garage.v1"));
    if (stored) {
      if (Object.hasOwn(FLEET, stored.ride)) ui.startVehicle = stored.ride;
      if (loadout.includes(stored.gear))
        ui.selectWeapon(loadout.indexOf(stored.gear));
    }
  } catch {}
  ui.startVehicle ??= "foot";
  const slots = Object.keys(caption).slice(1);
  const buttons = (list, fn) => list.map(fn).join("");
  const active = (b, v) => b.setAttribute("aria-pressed", String(v));
  const sound = () => ui.callbacks.uiSound();
  const save = () => {
    try {
      localStorage.setItem(
        "frontline.garage.v1",
        JSON.stringify({ ride: ui.startVehicle, gear: loadout[ui.weapon] }),
      );
      return true;
    } catch {
      return false;
    }
  };
  ui.onWeaponChanged = save;
  ui.refreshRide = () => {
    const trial = ui.mode === "challenge";
    $("rideName").textContent = trial
      ? "仅徒步 / ON FOOT"
      : ui.startVehicle === "foot"
        ? "载具 / VEHICLES"
        : caption[ui.startVehicle].join(" / ");
    $("rideButton").disabled = trial || $("startButton").disabled;
    $("rideButton").setAttribute(
      "aria-label",
      "选择出发载具 / Choose vehicle · " +
        caption[trial ? "foot" : ui.startVehicle].join(" / "),
    );
    $("rideButton").title = trial
      ? "限时挑战仅限徒步 / Trial is on foot"
      : "选择载具 / DEPLOYMENT VEHICLE";
    document.querySelector('[data-category="vehicle"]').disabled = trial;
  };
  ui.refreshRide();
  $("kitVehicles").innerHTML = buttons(
    slots,
    (k) =>
      `<button data-ride="${k}"><svg viewBox="0 0 32 24" aria-hidden="true">${icons[k]}</svg><span>${caption[k][0]}<small>${caption[k][1]}</small></span></button>`,
  );
  $("kitWeapons").innerHTML = buttons(
    WEAPONS,
    (w, i) =>
      `<button class="loadout" data-gear="${i}" aria-label="${w.name}"><small>0${i + 1}</small><i aria-hidden="true" style="--pose:${i * 25}%"></i></button>`,
  );
  $("patterns").innerHTML = buttons(
    COLLECTION,
    ([zh, en], i) =>
      `<button data-finish="${i}"><canvas width="320" height="104"></canvas><span>${zh}<small>${en}</small></span></button>`,
  );
  for (const b of document.querySelectorAll("[data-finish]")) {
    const i = Number(b.dataset.finish);
    b.querySelector("canvas")
      .getContext("2d")
      .drawImage(finishes.textures[i].image, 0, 76, 512, 166, 0, 0, 320, 104);
    b.onclick = () => paint(slot, i);
  }
  const equipped = () => {
    const i = finishes.picks[slot];
    for (const b of document.querySelectorAll("[data-finish]"))
      active(b, Number(b.dataset.finish) === i);
    $("kitCount").textContent = "0" + (i + 1) + " / 0" + COLLECTION.length;
  };
  function paint(key, i) {
    const ok = finishes.wear(key, i);
    equipped();
    sound();
    $("kitStatus").textContent = !ok
      ? "仅本次 / SESSION ONLY"
      : key === "all"
        ? "全套已应用 / MATCHED"
        : "已保存 / SAVED";
  }
  function choose(tab) {
    category = tab;
    const gear = category === "equipment",
      ride = category === "vehicle",
      car = ui.startVehicle;
    for (const b of document.querySelectorAll("[data-category]"))
      active(b, b.dataset.category === tab);
    for (const b of document.querySelectorAll("[data-gear]")) {
      const on = Number(b.dataset.gear) === ui.weapon;
      b.classList.toggle("active", on);
      active(b, on);
    }
    for (const b of document.querySelectorAll("[data-ride]"))
      active(b, b.dataset.ride === car);
    $("kitWeapons").classList.toggle("hidden", !gear);
    $("kitVehicles").classList.toggle("hidden", !ride);
    $("lockerPanel").classList.toggle("garage", ride);
    $("kitStatus").textContent = "";
    const w = WEAPONS[ui.weapon];
    const [name, code] = gear
      ? [w.name, w.zh + " / " + w.en]
      : ride
        ? car === "foot"
          ? caption.foot
          : [
              FLEET[car].name.split(" / ")[0],
              caption[car][1] + "    /    " + FLEET[car].code,
            ]
        : caption.operator;
    $("kitName").textContent = name;
    $("kitCall").textContent = code;
    const [zh, en] = hints[ride ? car : tab];
    const sub = document.createElement("span");
    sub.textContent = en;
    $("kitHelp").replaceChildren(zh, sub);
    const drive = ride && car !== "foot";
    slot = drive ? car : gear ? loadout[ui.weapon] : "operator";
    const source = drive
      ? getWorld().fleet.find((v) => !v.ai && v.id === car).group
      : gear
        ? samples[ui.weapon]
        : null;
    portrait.display(slot, source, drive);
    equipped();
    sound();
  }
  function open(tab) {
    invoker = tab === "vehicle" ? "rideButton" : "skinButton";
    $("menu").classList.add("outfitting");
    $("missionPanel").classList.add("hidden");
    $("lockerPanel").classList.remove("hidden");
    choose(tab);
    $("kitBack").focus({ preventScroll: true });
    $("menu").scrollTop = 0;
  }
  function close() {
    if (!category) return;
    category = null;
    $("menu").classList.remove("outfitting");
    $("lockerPanel").classList.add("hidden");
    $("missionPanel").classList.remove("hidden");
    portrait.display(null);
    $(invoker).focus({ preventScroll: true });
    sound();
  }
  for (const b of document.querySelectorAll("[data-category]"))
    b.onclick = () => choose(b.dataset.category);
  for (const b of document.querySelectorAll("[data-gear]"))
    b.onclick = () => {
      ui.selectWeapon(Number(b.dataset.gear));
      choose("equipment");
    };
  for (const b of document.querySelectorAll("[data-ride]"))
    b.onclick = () => {
      ui.startVehicle = b.dataset.ride;
      ui.refreshRide();
      const ok = save();
      choose("vehicle");
      $("kitStatus").textContent = ok
        ? "出发方式已保存 / SAVED"
        : "仅本次 / SESSION ONLY";
    };
  $("matchKit").onclick = () => paint("all", finishes.picks[slot]);
  $("skinButton").onclick = () => open("operator");
  $("rideButton").onclick = () => open("vehicle");
  $("kitDone").onclick = $("kitBack").onclick = close;
  return {
    close,
    get open() {
      return category !== null;
    },
  };
}
