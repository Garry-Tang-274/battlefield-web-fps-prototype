import { COLLECTION, STANDARD_COUNT } from "./finishes.js?rev=20261229-r4";
import { MERITS, meritHint } from "./merits.js?rev=20261229-r4";
import { fieldGear, loadout } from "./art.js?rev=20261229-r4";
import { FLEET } from "./vehicles.js?rev=20261229-r4";
import { GEAR, RIFT } from "./config.js?rev=20261229-r4";
import { BUILDS, profile } from "./gunplay.js?rev=20261229-r4";

const $ = (id) => document.getElementById(id);
const bayNames = {
  foot: "徒步",
  squall: "火箭炮",
  bastion: "机甲",
  marlin: "双体艇",
  orca: "坦克",
  kite: "武直",
  peregrine: "战机",
};
const caption = {
  operator: ["潮汐小队 · 01", "TIDE-01"],
  foot: ["徒步", "ON FOOT"],
  squall: ["暴雨火箭炮", "SQUALL"],
  bastion: ["磐蟹机甲", "BASTION"],
  marlin: ["旗鱼双体艇", "MARLIN"],
  orca: ["主战坦克", "ORCA"],
  kite: ["双座武直", "KITE"],
  peregrine: ["游隼战机", "PEREGRINE"],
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
  squall:
    '<path d="M4 14h23l3 2-3 5H5l-3-4ZM5 13l3-5h5v5m-5-3H3m13 3v-3l3-3m-4-1L27 1l2 5-12 5ZM8 17.5h.2m5.8 0h.2m5.8 0h.2m4.8 0h.2"/>',
  bastion:
    '<path d="m8 10 1-6 3-2h8l3 2 1 6-3 3H11ZM12 6h8M9 9H5l-2 4 2 6H2m7-8-3 3 1 5H5m18-10h4l2 4-2 6h3m-7-8 3 3-1 5h2m-15-6-3 3 1 5H7m13-8 3 3-1 5h3"/>',
  marlin:
    '<path d="M2 14h9l3-4h6l3 4h7l-4 4H6ZM4 13 3 8l5 4m7-2V6h4v4m-7 5h6M3 21h7m3 0h7m3 0h5M8 16h3m11 0h3"/>',
  peregrine:
    '<path d="m16 1 2 4 1 4 11 6v2l-11-2v3l4 3v1l-7-1-7 1v-1l4-3v-3L2 17v-2l11-6 1-4Zm0 8v7"/>',
  orca: '<path d="M3 14h23l4 2-4 5H6l-4-4Zm1-2 6-7h9l4 4v3M19 6h12v2H21M8 17.5h.2m5.8 0h.2m5.8 0h.2m4.8 0h.2M11 5V3h4v2"/>',
  kite: '<path d="M2 5l4 7 8-2 4-3h4l4 4 4 2v3H16L4 14M10 4h20M20 4v3M16 9l5 3h5m-10 0H9m14 4v4m-6-4-2 4m-2 0h13M1 8h6"/>',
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
  squall: [
    "右键俯瞰，WASD 移动落区，左键四发齐射。平时左键链炮。",
    "RMB overhead · WASD move zone · LMB fire four rockets.",
  ],
  bastion: [
    "WASD 平移，空格锚定强化火力。N 机枪，G 环震。",
    "Space to brace · N coax · G Ringquake.",
  ],
  marlin: [
    "水陆两栖。水上 W + ⇧ 加速，主攻变双脉冲。G 合潮。",
    "On water: W + Shift for boost and twin pulses · G Pincer.",
  ],
  shore: [
    "近距地图仅限陆行。左键浪切，G 合潮。大图可下水。",
    "Land only here · LMB Shear · G Pincer · Full maps add water.",
  ],
  peregrine: [
    "空格起飞，W 加速回能。G 星阵同时打击最多四个金色标记。",
    "Space to launch · W recharges faster · G hits up to 4 marks.",
  ],
  orca: [
    "R 换穿甲弹打装甲，高爆弹破掩体。N 机枪，G 持续震荡。",
    "R AP / HE · N coax · G Meltdown · Y smoke.",
  ],
  kite: [
    "空格升空。Z 与 AI 交换驾驶和火控，N 切共享机枪。",
    "Space to lift · Z swap with AI · N shared coax.",
  ],
  operator: [
    "更换作战服、背心和第一人称袖口。",
    "Applies to your uniform, vest and sleeves.",
  ],
  equipment: [
    "选择首发装备，分别保存每一件的涂装。",
    "Start with the selected item. Each has its own finish.",
  ],
  rift: [
    "反装甲专用。部署后按 6 切换，不占首发装备位。",
    "Press 6 in the field. Your starting weapon stays equipped.",
  ],
  foot: [
    "徒步出发，靠近载具按 E 上车。",
    "Press E near a vehicle to board after deployment.",
  ],
  scout: [
    "左键连发，G 让同一落点连续震荡两次。",
    "LMB burst · G repeats a pulse at the same spot.",
  ],
  swift: [
    "车速越快左键越强。G 在身后留下一串电痕。",
    "Speed powers LMB · G leaves a trail of pulses.",
  ],
  mako: [
    "左键双闪，G 让电弧在附近敌人间跳跃。",
    "LMB double pulse · G arcs between nearby rivals.",
  ],
  bison: [
    "R 切换穿甲弹与高爆弹，N 机枪，G 裂地。停车可部署。",
    "R AP / HE · N coax · G Quake · Park to deploy.",
  ],
  atlas: [
    "左键命中修复车体，G 冲击敌人并恢复周围友军。",
    "Hits restore hull · G pulses and heals allies.",
  ],
  ray: [
    "左键涟漪在水面更强，G 横向掀起五道冲击。",
    "LMB grows on water · G spreads a five-part wave.",
  ],
  petrel: [
    "空格升空。左键双侧交替，G 集中释放四次脉冲。",
    "Space to lift · LMB twin pulses · G cluster.",
  ],
  osprey: [
    "空格升空，G 星列。全域战按 Z 接驳队员或空投。",
    "Space to lift · G Cascade · Z squad lift on full battlefields.",
  ],
};
export function vehicleBrief(id) {
  return [caption[id].join(" / "), ...hints[id]];
}
export function locker(ui, portrait, view, finishes, getWorld) {
  let category = null,
    slot,
    invoker;
  const samples = view.models.map((model) => model.group.clone());
  const bench = $("workbench");
  const tabBuild = document.querySelector('[data-category="build"]');
  let preferred = "foot";
  try {
    const stored = JSON.parse(localStorage.getItem("frontline.garage.v1"));
    if (stored) {
      if (Object.hasOwn(FLEET, stored.ride)) preferred = stored.ride;
      if (Array.isArray(stored.builds))
        ui.builds = ui.builds.map((_, i) => {
          const value = stored.builds[i];
          return Number.isInteger(value) && BUILDS[value] ? value : 0;
        });
      if (loadout.includes(stored.gear))
        ui.selectWeapon(loadout.indexOf(stored.gear));
    }
  } catch {}
  const slots = Object.keys(caption).slice(1);
  const buttons = (list, fn) => list.map(fn).join("");
  const active = (b, v) => b.setAttribute("aria-pressed", String(v));
  const sound = () => ui.callbacks.uiSound();
  const save = () => {
    try {
      localStorage.setItem(
        "frontline.garage.v1",
        JSON.stringify({
          ride: preferred,
          gear: loadout[ui.weapon],
          builds: ui.builds,
        }),
      );
      return true;
    } catch {
      return false;
    }
  };
  const tuneName = () => {
    const choice = ui.mode === "challenge" ? 0 : ui.builds[ui.weapon];
    $("tuneButton").textContent = choice
      ? BUILDS[choice].name + " ↗"
      : "改装 / TUNE ↗";
  };
  ui.onWeaponChanged = () => {
    tuneName();
    save();
  };
  function configure() {
    const fits = ui.mode === "challenge" ? [] : ui.builds;
    portrait.configure(fits);
    view.setBuilds(fits);
    tuneName();
  }
  function paintBench() {
    const i = ui.weapon,
      id = ui.builds[i];
    const w = profile(i, id),
      base = profile(i);
    for (const b of $("setups").children)
      active(b, Number(b.dataset.buildId) === id);
    const stat = (label, unit, value, normal, lower = true) => {
      const delta = Math.round((100 * value) / normal) - 100;
      return `<div><dt>${label}</dt><dd>${Math.round(value)} <small>${unit}</small><em class="${!delta ? "" : delta < 0 === lower ? "gain" : "cost"}">${!delta ? "—" : (delta > 0 ? "+" : "") + delta + "%"}</em></dd></div>`;
    };
    $("tuneStats").innerHTML = [
      stat("举镜 / AIM", "ms", w.raise * 1000, base.raise * 1000),
      stat("切入 / DRAW", "ms", w.draw * 1000, base.draw * 1000),
      stat("后坐 / KICK", "%", (100 * w.recoil) / base.recoil, 100),
      stat("腰射散布 / HIP", "%", (100 * w.spread) / base.spread, 100),
      stat("瞄准散布 / ADS", "%", (100 * w.adsSpread) / base.adsSpread, 100),
      stat("移速 / MOVE", "%", (100 * w.mobility) / base.mobility, 100, false),
    ].join("");
    const [zh, en] = BUILDS[id].hint.split(" / ");
    const detail = document.createElement("span");
    detail.textContent = en;
    $("tuneHint").replaceChildren(zh, detail);
  }
  $("setups").innerHTML = buttons(BUILDS, ({ name, color }, i) => {
    const [zh, en] = name.split(" / ");
    return `<button type="button" data-build-id="${i}" style="--chip:#${color.toString(16)}">${zh}<small>${en}</small></button>`;
  });
  for (const b of $("setups").children)
    b.onclick = () => {
      ui.builds[ui.weapon] = Number(b.dataset.buildId);
      paintBench();
      configure();
      $("kitStatus").textContent = save()
        ? "已保存 / SAVED"
        : "仅本次 / SESSION ONLY";
      sound();
    };
  ui.refreshRide = () => {
    const trial = ui.mode === "challenge";
    $("tuneButton").hidden = trial;
    $("tuneButton").disabled = tabBuild.disabled = trial;
    configure();
    const compact = ui.fieldSize === 6;
    const footOnly = trial || ui.lastLight;
    const ride = ui.assaultRide ?? preferred;
    ui.startVehicle =
      footOnly || (compact && FLEET[ride]?.largeOnly) ? "foot" : ride;
    for (const choice of $("kitVehicles").querySelectorAll("[data-ride]")) {
      const id = choice.dataset.ride;
      if (!FLEET[id]?.largeOnly) continue;
      choice.disabled = compact;
      choice.title = compact ? "仅大图可用 / FULL MAP ONLY" : "";
      choice.querySelector("small").textContent = compact
        ? "仅大图 / FULL"
        : caption[id][1];
    }
    $("rideName").textContent = footOnly
      ? "仅徒步 / ON FOOT"
      : ui.startVehicle === "foot"
        ? "载具 / VEHICLES"
        : caption[ui.startVehicle].join(" / ");
    $("rideButton").disabled = footOnly || $("startButton").disabled;
    $("rideButton").setAttribute(
      "aria-label",
      "选择出发载具 / Choose vehicle · " +
        caption[footOnly ? "foot" : ui.startVehicle].join(" / "),
    );
    $("rideButton").title = footOnly
      ? "本次行动仅限徒步 / On foot only"
      : "选择载具 / DEPLOYMENT VEHICLE";
    document.querySelector('[data-category="vehicle"]').disabled = footOnly;
  };
  $("kitVehicles").innerHTML = buttons(
    slots,
    (k) =>
      `<button data-ride="${k}"><svg viewBox="0 0 32 24" aria-hidden="true">${icons[k]}</svg><span>${caption[k][0]}<small>${caption[k][1]}</small></span></button>`,
  );
  const bays = $("combatBays");
  bays.innerHTML = buttons(
    ["foot", "squall", "bastion", "marlin", "orca", "kite", "peregrine"],
    (k) =>
      `<button type="button" data-bay="${k}" title="${caption[k].join(" / ")}" aria-label="${caption[k].join(" / ")}"><svg viewBox="0 0 32 24" aria-hidden="true">${icons[k]}</svg>${bayNames[k]}<small></small></button>`,
  );
  for (const b of bays.children)
    b.onclick = () => {
      bays.dataset.selected = b.dataset.bay;
      sound();
    };
  ui.refreshMode();
  $("kitWeapons").innerHTML = buttons(GEAR, (w, i) =>
    i === RIFT
      ? `<button class="loadout" data-gear="${i}" aria-label="裂甲涂装 / Rift finish"><small>06</small><svg aria-hidden="true" viewBox="0 0 48 24" fill="currentColor"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="4"/><path d="M19 7h8V4h8v3h9v9H32v4h-8v-4h-5z"/></svg></button>`
      : `<button class="loadout" data-gear="${i}" aria-label="${w.name}"><small>0${i + 1}</small><i aria-hidden="true" style="--pose:${i * 25}%"></i></button>`,
  );
  $("patterns").innerHTML = buttons(
    COLLECTION,
    ([zh, en], i) =>
      `<button data-finish="${i}"><canvas width="320" height="104"></canvas><span>${zh}<small>${en}</small></span></button>`,
  );
  const patterns = [...$("patterns").children];
  let medals = false,
    preview = null;
  for (const b of patterns) {
    const i = Number(b.dataset.finish);
    b.querySelector("canvas")
      .getContext("2d")
      .drawImage(finishes.textures[i].image, 0, 76, 512, 166, 0, 0, 320, 104);
    b.onclick = () => {
      if (finishes.available(i)) paint(slot, i);
      else {
        preview = i;
        finishes.preview(slot, i);
        $("kitStatus").textContent = "预览中 / PREVIEW";
        equipped();
        sound();
      }
    };
  }
  const equipped = () => {
    const i = finishes.picks[slot];
    let unlocked = 0;
    for (const [n, b] of patterns.entries()) {
      active(b, n === i);
      const special = n >= STANDARD_COUNT;
      const ready = finishes.available(n);
      b.classList.toggle("hidden", special !== medals);
      b.classList.toggle("locked", !ready);
      b.classList.toggle("preview", n === preview);
      const name = COLLECTION[n].slice(0, 2).join(" / ");
      b.setAttribute("aria-label", name + (ready ? "" : " · 预览 / PREVIEW"));
      if (special && ready) unlocked++;
    }
    active($("regularPatterns"), !medals);
    active($("meritPatterns"), medals);
    $("matchKit").disabled = preview != null;
    $("kitCount").textContent = medals
      ? unlocked + " / " + MERITS.length
      : (i >= STANDARD_COUNT ? "—" : "0" + (i + 1)) + " / 0" + STANDARD_COUNT;
    const hint = $("meritHint");
    hint.classList.toggle("hidden", !medals);
    if (medals) {
      const at =
        preview ??
        (i >= STANDARD_COUNT
          ? i
          : patterns.findIndex((_, n) => !finishes.available(n)));
      const row = MERITS[at - STANDARD_COUNT];
      const [zh, en] =
        row && !finishes.available(at)
          ? meritHint(finishes.book, row)
          : at === i
            ? ["已装备", "Equipped"]
            : ["已解锁 · 点选应用", "Unlocked · Select to equip"];
      const sub = document.createElement("small");
      sub.textContent = en;
      hint.replaceChildren((row ? row.name[0] + "　" : "") + zh, sub);
    }
  };
  function clearPreview() {
    if (preview == null) return;
    finishes.preview(slot);
    preview = null;
  }
  function page(show) {
    clearPreview();
    medals = show;
    $("kitStatus").textContent = "";
    equipped();
    sound();
  }
  $("regularPatterns").onclick = () => page(false);
  $("meritPatterns").onclick = () => page(true);
  function paint(key, i) {
    clearPreview();
    const ok = finishes.wear(key, i);
    equipped();
    sound();
    $("kitStatus").textContent = !ok
      ? "仅本次 / SESSION ONLY"
      : key === "all"
        ? "全套已应用 / MATCHED"
        : "已保存 / SAVED";
  }
  function choose(tab, item = ui.weapon) {
    clearPreview();
    category = tab;
    const tuning = category === "build";
    const gear = category === "equipment" || tuning,
      ride = category === "vehicle",
      car = ui.startVehicle;
    for (const b of document.querySelectorAll("[data-category]"))
      active(b, b.dataset.category === tab);
    for (const b of document.querySelectorAll("[data-gear]")) {
      const index = Number(b.dataset.gear);
      b.classList.toggle(
        "hidden",
        index === RIFT && (ui.mode === "challenge" || tuning),
      );
      const on = index === item;
      b.classList.toggle("active", on);
      active(b, on);
    }
    for (const b of document.querySelectorAll("[data-ride]"))
      active(b, b.dataset.ride === car);
    $("kitWeapons").classList.toggle("hidden", !gear);
    $("kitVehicles").classList.toggle("hidden", !ride);
    $("lockerPanel").classList.toggle("garage", ride);
    $("lockerPanel").classList.toggle("tuning", tuning);
    bench.hidden = !tuning;
    $("kitStatus").textContent = "";
    const w = GEAR[item];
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
    const vehicleHint = car === "marlin" && ui.fieldSize === 6 ? "shore" : car;
    const [zh, en] = tuning
      ? [
          "每件装备独立保存。百分比以标准配置为基准。",
          "Saved per weapon. Compared with Standard.",
        ]
      : hints[ride ? vehicleHint : gear && item === RIFT ? "rift" : tab];
    const sub = document.createElement("span");
    sub.textContent = en;
    $("kitHelp").replaceChildren(zh, sub);
    const drive = ride && car !== "foot";
    slot = drive ? car : gear ? fieldGear[item] : "operator";
    medals = finishes.picks[slot] >= STANDARD_COUNT;
    const source = drive
      ? getWorld().fleet.find((v) => !v.ai && v.id === car).group
      : gear
        ? samples[item]
        : null;
    portrait.display(slot, source, drive);
    if (gear) configure();
    if (tuning) paintBench();
    equipped();
    sound();
  }
  function open(tab) {
    invoker =
      tab === "vehicle"
        ? "rideButton"
        : tab === "build"
          ? "tuneButton"
          : "skinButton";
    $("menu").classList.add("outfitting");
    $("missionPanel").classList.add("hidden");
    $("lockerPanel").classList.remove("hidden");
    choose(tab);
    $("kitBack").focus({ preventScroll: true });
    $("menu").scrollTop = 0;
  }
  function close() {
    if (!category) return;
    clearPreview();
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
      const item = Number(b.dataset.gear);
      if (item !== RIFT) ui.selectWeapon(item);
      choose(category === "build" ? "build" : "equipment", item);
    };
  for (const b of document.querySelectorAll("[data-ride]"))
    b.onclick = () => {
      ui.assaultRide = null;
      preferred = b.dataset.ride;
      ui.refreshRide();
      const ok = save();
      choose("vehicle");
      $("kitStatus").textContent = ok
        ? "出发方式已保存 / SAVED"
        : "仅本次 / SESSION ONLY";
    };
  $("matchKit").onclick = () => paint("all", finishes.picks[slot]);
  $("skinButton").onclick = () => open("operator");
  $("tuneButton").onclick = () => open("build");
  $("rideButton").onclick = () => open("vehicle");
  $("kitDone").onclick = $("kitBack").onclick = close;
  return {
    close,
    reportRound(g) {
      const { unlocks, saved } = finishes.complete(g);
      const root = $("newPatterns");
      root.classList.toggle("hidden", !unlocks.length);
      if (!unlocks.length) return;
      const label = document.createElement("span");
      label.textContent = saved
        ? "新涂装 / UNLOCKED"
        : "本次解锁 / SESSION ONLY";
      root.replaceChildren(label);
      for (const row of unlocks) {
        const index = MERITS.indexOf(row) + STANDARD_COUNT;
        const item = document.createElement("b");
        const swatch = document.createElement("canvas");
        swatch.width = 104;
        swatch.height = 48;
        swatch
          .getContext("2d")
          .drawImage(
            finishes.textures[index].image,
            0,
            72,
            512,
            236,
            0,
            0,
            104,
            48,
          );
        item.append(swatch, row.name.join(" / "));
        root.append(item);
      }
    },
    get open() {
      return category !== null;
    },
  };
}
