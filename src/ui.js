import {
  WEAPONS,
  DEFAULT_SETTINGS,
  START_TICKETS,
} from "./config.js?rev=20261213-r4";
import { clamp, distance } from "./core.js?rev=20261213-r4";

export const $ = (id) => document.getElementById(id);
export const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
export function readSettings() {
  let stored = {};
  try {
    stored =
      JSON.parse(localStorage.getItem("frontline.settings.v2") || "{}") || {};
  } catch {}
  const s = { ...DEFAULT_SETTINGS };
  for (const [key, min, max] of [
    ["volume", 0, 1],
    ["sensitivity", 0.2, 2.5],
    ["fov", 65, 105],
    ["shake", 0, 1],
    ["hudScale", 0.85, 1.2],
  ])
    if (Number.isFinite(stored[key])) s[key] = clamp(stored[key], min, max);
  for (const key of ["invertY", "rawInput", "hitSound", "showFps", "rain"])
    if (typeof stored[key] === "boolean") s[key] = stored[key];
  if (["high", "balanced", "low"].includes(stored.quality))
    s.quality = stored.quality;
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !("shake" in stored)
  )
    s.shake = 0;
  return s;
}
export class Interface {
  constructor(settings, callbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.weapon = 0;
    this.mode = "conquest";
    this.messageTime = 0;
    this.scoreTime = 0;
    this.hitTime = 0;
    this.damageTime = 0;
    this.feed = [];
    this.map = $("minimap").getContext("2d");
    this.map.scale(3, 3);
    $("loadoutOptions").innerHTML = WEAPONS.map(
      (w, i) =>
        `<button class="loadout ${i === 0 ? "active" : ""}" data-weapon="${i}" aria-label="${w.name} ${w.zh} / ${w.en}" aria-pressed="${i === 0}"><small>0${i + 1}</small><i style="--pose:${i * 25}%" aria-hidden="true"></i></button>`,
    ).join("");
    $("weaponSlots").innerHTML = WEAPONS.map(
      (w, i) =>
        `<div class="weapon-slot" data-slot="${i}"><small>${i + 1}</small>${w.name}</div>`,
    ).join("");
    for (const button of document.querySelectorAll("[data-weapon]"))
      button.onclick = () => {
        this.selectWeapon(Number(button.dataset.weapon));
        callbacks.uiSound();
      };
    for (const button of document.querySelectorAll("[data-weather]")) {
      button.onclick = () => {
        settings.rain = button.dataset.weather === "squall";
        this.saveSettings();
        callbacks.weatherChanged();
        callbacks.uiSound();
      };
    }
    for (const button of document.querySelectorAll("[data-mode]"))
      button.onclick = () => {
        this.mode = button.dataset.mode;
        for (const b of document.querySelectorAll("[data-mode]")) {
          b.classList.toggle("active", b === button);
          b.setAttribute("aria-pressed", String(b === button));
        }
        $("difficulty").disabled = this.mode === "training";
        $("modeDescription").innerHTML =
          this.mode === "training"
            ? "自由练习，靶标倒下后自动复位。<br><span>Practice on resetting targets or try the scout.</span>"
            : "守住三个据点中的两个，消耗敌方增援。<br><span>Hold two objectives to drain enemy tickets.</span>";
        callbacks.uiSound();
      };
    for (const id of [
      "volume",
      "sensitivity",
      "fov",
      "shake",
      "hudScale",
      "quality",
      "invertY",
      "rawInput",
      "hitSound",
      "showFps",
    ]) {
      $(id).addEventListener("input", () => {
        settings[id] =
          $(id).type === "checkbox"
            ? $(id).checked
            : id === "quality"
              ? $(id).value
              : Number($(id).value);
        this.saveSettings();
        callbacks.settingsChanged();
      });
    }
    $("resetSettings").onclick = () => {
      Object.assign(settings, DEFAULT_SETTINGS);
      this.saveSettings();
      callbacks.settingsChanged();
    };
    this.selectWeapon(0);
    this.syncSettings();
  }
  saveSettings() {
    try {
      localStorage.setItem(
        "frontline.settings.v2",
        JSON.stringify(this.settings),
      );
    } catch {
      $("settingsMenu").querySelector(".settings-note").textContent =
        "仅本次会话生效 / Session only: browser storage is unavailable";
    }
    this.syncSettings();
  }
  syncSettings() {
    for (const button of document.querySelectorAll("[data-weather]")) {
      button.setAttribute(
        "aria-pressed",
        String(this.settings.rain === (button.dataset.weather === "squall")),
      );
    }
    for (const [key, value] of Object.entries(this.settings)) {
      if (!$(key)) continue;
      if ($(key).type === "checkbox") $(key).checked = value;
      else $(key).value = value;
      if ($(key + "Output"))
        $(key + "Output").textContent =
          key === "fov"
            ? `${value}°`
            : key === "sensitivity"
              ? `${value.toFixed(1)}×`
              : `${Math.round(value * 100)}%`;
    }
    document.documentElement.style.setProperty(
      "--hud-scale",
      this.settings.hudScale,
    );
    show("performance", this.settings.showFps);
  }
  selectWeapon(i) {
    this.weapon = i;
    const w = WEAPONS[i];
    $("loadoutName").textContent = w.name;
    $("loadoutType").textContent = `${w.zh} / ${w.en}`;
    $("weaponIndex").textContent = `0${i + 1} / 05`;
    const [zh, en] = w.description.split(" / ");
    const translation = document.createElement("span");
    translation.textContent = en;
    $("loadoutDescription").replaceChildren(zh, translation);
    $("weaponBars").innerHTML = ["威力 / DMG", "射速 / RPM", "射程 / RNG"]
      .map(
        (label, j) =>
          `<div><span>${label}</span><i><b style="width:${w.bars[j]}%"></b></i></div>`,
      )
      .join("");
    for (const b of document.querySelectorAll("[data-weapon]")) {
      const active = Number(b.dataset.weapon) === i;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    }
  }
  bindPoints(points) {
    $("pointBadges").innerHTML = points
      .map(
        (p) =>
          `<div class="point-badge" id="badge${p.id}"><span>${p.id}</span></div>`,
      )
      .join("");
    $("objectiveMarkers").innerHTML = points
      .map(
        (p) =>
          `<div class="objective-marker" id="marker${p.id}"><b>${p.id}</b><small>${p.name} / ${p.en}</small><span></span></div>`,
      )
      .join("");
    this.markers = points.map((point) => ({
      point,
      el: $("marker" + point.id),
      v: new window.THREE.Vector3(),
    }));
  }
  // Aim-sensitive graphics run at render cadence, not the roster's 30 Hz.
  project(g, sight = null) {
    const p = g.player;
    const heading = Math.round((-p.yaw * 180) / Math.PI + 360) % 360;
    if (this.heading !== heading) {
      this.heading = heading;
      const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
      const index = Math.round(heading / 45);
      $("compass").innerHTML =
        `${dirs[(index + 7) % 8]}　╎　${(heading + 330) % 360}　╎　<b>${dirs[index % 8]}　${heading}°</b>　╎　${(heading + 30) % 360}　╎　${dirs[(index + 1) % 8]}`;
    }
    const reticle = $("crosshair");
    const h = innerHeight,
      w = innerWidth;
    if (sight || g.mode === "conquest") g.camera.updateMatrixWorld();
    let aimX = 0,
      aimY = 0;
    if (sight) {
      sight.project(g.camera);
      aimX = 0.5 * w * sight.x;
      aimY = -0.5 * h * sight.y;
    }
    if (sight || this.offsetSight) {
      const offset = sight ? `${aimX.toFixed(1)}px ${aimY.toFixed(1)}px` : "";
      reticle.style.translate = $("hitmarker").style.translate = offset;
      this.offsetSight = !!sight;
    }
    reticle.style.setProperty(
      "--gap",
      `${4 + (1 - p.ads) * 5 + p.bloom * 450 + Math.hypot(p.vx, p.vz) * 0.6}px`,
    );
    reticle.classList.toggle("ads", p.ads > 0.6);
    reticle.classList.toggle("reflex", p.weapon < 2 && p.ads > 0.6);
    reticle.classList.toggle("turret", p.vehicle);
    const scoped = p.weapon === 3 && p.ads > 0.85 && !p.vehicle;
    show("scope", !p.dead && scoped);
    show("crosshair", !p.dead && !scoped && p.inspect < 0.16);
    show(
      "objectiveMarkers",
      g.mode === "conquest" && !scoped && !p.dead && p.inspect < 0.32,
    );
    if (g.mode !== "conquest" || scoped || p.dead) return;
    for (const item of this.markers) {
      const { point, v, el } = item;
      v.set(point.x, 6.6, point.z).project(g.camera);
      const d = distance(p, point);
      item.visible =
        v.z >= -1 &&
        v.z < 1 &&
        Math.abs(v.x) < 1 &&
        Math.abs(v.y) < 0.97 &&
        d > 7.85;
      el.hidden = !item.visible;
      if (!item.visible) continue;
      item.x = w * 0.5 * (1 + v.x);
      item.y = h * 0.5 * (1 - v.y);
      item.dist = Math.round(d);
    }
    for (const item of this.markers) {
      if (!item.visible) continue;
      const { el, x, y, dist } = item;
      let crowded = false,
        occluded = false;
      for (const other of this.markers) {
        if (other === item || !other.visible || Math.abs(y - other.y) > 65)
          continue;
        const dx = Math.abs(x - other.x);
        if (dx < 152) crowded = true;
        if (dx < 40 && dist > other.dist) occluded = true;
      }
      const center = Math.hypot(x - w * 0.5 - aimX, y - h * 0.5 - aimY);
      const short = crowded || center < 105 || p.ads > 0.25 || w < 900;
      const dim = occluded || center < 29 || y < 128;
      el.classList.toggle("compact", short);
      el.style.opacity = dim
        ? "0"
        : p.ads > 0.25
          ? ".32"
          : center < 70
            ? ".52"
            : ".96";
      el.style.transform = `translate3d(${x | 0}px,${y | 0}px,0) translate(-50%,-70%)`;
      if (item.shown !== dist) {
        item.shown = dist;
        el.lastElementChild.textContent = dist + " m";
      }
    }
  }

  message(text, seconds = 2.4) {
    $("message").textContent = text;
    $("message").style.opacity = 1;
    this.messageTime = seconds;
  }
  score(text, seconds = 1.5) {
    $("scorePop").textContent = text;
    this.scoreTime = seconds;
  }
  hit(kill = false, head = false) {
    this.hitTime = 0.17;
    $("hitmarker").classList.toggle("kill", kill);
    if (head && !kill) this.score("精准命中 / HEADSHOT");
  }
  damage(angle) {
    this.damageTime = 0.7;
    $("damageDirection").style.transform = `rotate(${angle}rad)`;
  }
  kill(killer, victim, team, weapon, head = false) {
    const el = document.createElement("div"),
      a = document.createElement("span"),
      b = document.createElement("span"),
      icon = document.createElement("span");
    a.textContent = killer;
    a.className = team === 1 ? "ally" : "enemy";
    b.textContent = victim;
    b.className = team === 1 ? "enemy" : "ally";
    icon.className = "kill-icon";
    icon.textContent = `[ ${weapon} ]`;
    el.append(a, icon, b);
    if (head) {
      const h = document.createElement("small");
      h.textContent = "◎";
      el.append(h);
    }
    $("killFeed").append(el);
    this.feed.push({ el, time: 5.5 });
    if (this.feed.length > 5) this.feed.shift().el.remove();
  }
  // First-use raster pipelines for rings, clip paths and inset shadows can
  // stall the GPU on the first aim or hit. Draw both HUD states underneath
  // the loading screen before we allow input, without changing player state.
  async warmHud(game, paint) {
    const hud = $("hud");
    hud.inert = true;
    this.project(game);
    this.update(0, game);
    show("hud");
    await paint();
    await paint();
    $("crosshair").classList.add("ads", "reflex");
    this.hit();
    this.damage(Math.PI / 4);
    this.update(0, game);
    show("scope");
    await paint();
    await paint();
    show("hud", false);
    this.reset();
    this.project(game);
    this.update(0, game);
    hud.inert = false;
  }
  reset() {
    this.messageTime = this.scoreTime = this.hitTime = this.damageTime = 0;
    for (const f of this.feed) f.el.remove();
    this.feed = [];
    $("message").textContent = "";
    $("scorePop").textContent = "";
  }
  update(dt, g) {
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.scoreTime = Math.max(0, this.scoreTime - dt);
    this.hitTime = Math.max(0, this.hitTime - dt);
    this.damageTime = Math.max(0, this.damageTime - dt);
    if (this.messageTime < 0.34)
      $("message").style.opacity = this.messageTime / 0.34;
    if (!this.messageTime) $("message").textContent = "";
    $("scorePop").style.opacity = this.scoreTime > 0 ? "1" : "0";
    $("hitmarker").style.opacity = clamp(this.hitTime * 12, 0, 1);
    $("damageDirection").style.opacity = clamp(this.damageTime * 2, 0, 0.85);
    for (let i = this.feed.length - 1; i >= 0; i--) {
      this.feed[i].time -= dt;
      if (this.feed[i].time <= 0) {
        this.feed[i].el.remove();
        this.feed.splice(i, 1);
      }
    }
    const p = g.player,
      w = WEAPONS[p.weapon],
      ammo = p.inventory[p.weapon],
      jeep = g.world.jeep;
    $("damageVignette").style.opacity = Math.max(
      this.damageTime * 0.5,
      p.health < 35 && !p.dead ? (35 - p.health) / 70 : 0,
    );
    $("healthValue").textContent = Math.ceil(
      p.vehicle ? jeep.health : p.health,
    );
    $("healthBar").style.width =
      `${clamp(p.vehicle ? jeep.health / 2.5 : p.health, 0, 100)}%`;
    $("healthBar").style.background =
      p.health < 30 && !p.vehicle ? "#eaa28a" : "";
    $("staminaBar").style.width = `${p.stamina}%`;
    $("lifeState").textContent = p.vehicle
      ? "侦察车 / SCOUT"
      : p.dead
        ? "失去信号 / DOWN"
        : p.crouched
          ? "蹲伏 / CROUCHED"
          : "步兵 / INFANTRY";
    $("ammoValue").textContent = p.vehicle
      ? Math.round((1 - jeep.heat) * 100)
      : ammo.mag;
    $("reserveValue").textContent = p.vehicle ? "∞" : ammo.reserve;
    $("weaponName").textContent = p.vehicle ? "HMG-50" : w.name;
    $("fireMode").textContent = p.vehicle
      ? "车载机枪 / TURRET"
      : w.auto
        ? "全自动 / AUTO"
        : w.id === "sg"
          ? "泵动 / PUMP"
          : "半自动 / SEMI";
    $("grenadeCount").textContent = p.grenades;
    document
      .querySelector(".ammunition")
      .classList.toggle(
        "low",
        p.vehicle ? jeep.heat > 0.8 : ammo.mag <= w.mag * 0.2,
      );
    for (const slot of document.querySelectorAll("[data-slot]"))
      slot.classList.toggle(
        "active",
        Number(slot.dataset.slot) === p.weapon && !p.vehicle,
      );
    const reload = p.reloadTime > 0 ? 1 - p.reloadTime / w.reload : 0;
    $("reloadStatus").querySelector("span").textContent =
      p.reloadTime > 0
        ? "换弹中 / RELOADING"
        : p.vehicle
          ? jeep.overheated
            ? "机枪冷却 / COOLING"
            : "热容量 / HEAT CAPACITY"
          : ammo.mag === 0
            ? ammo.reserve > 0
              ? "R 换弹 / RELOAD"
              : "E 补给 / RESUPPLY"
            : "";
    $("reloadStatus").querySelector("i").style.width =
      `${p.vehicle ? jeep.heat * 100 : reload * 100}%`;
    $("hud").classList.toggle("mounted", p.vehicle);
    show("bottomHint", !p.vehicle && (g.time < 16 || g.windowed));
    show("vehicleControls", p.vehicle);
    if (p.vehicle) {
      $("driveBearing").style.transform = `rotate(${p.yaw - jeep.yaw}rad)`;
      const speed = Math.round(jeep.speed * 3.6);
      $("groundSpeed").textContent = Math.abs(speed);
      $("driveGear").textContent = speed < 0 ? "R" : speed > 0 ? "D" : "N";
      $("driveGear").classList.toggle("reverse", speed < 0);
      $("scoutView").textContent = p.chase
        ? g.windowed
          ? "V 车内 / SEAT　Q 瞄准 / AIM"
          : "V 车内 / SEAT　右键瞄准 / RMB AIM"
        : "V 车外视角 / CHASE CAM";
    }
    show("weaponSlots", !p.vehicle);
    $("blueTickets").textContent = Math.max(0, Math.ceil(g.tickets.blue));
    $("redTickets").textContent = Math.max(0, Math.ceil(g.tickets.red));
    $("blueTicketBar").style.width =
      `${(g.tickets.blue / START_TICKETS) * 100}%`;
    $("redTicketBar").style.width = `${(g.tickets.red / START_TICKETS) * 100}%`;
    const seconds = Math.max(0, Math.ceil(g.remaining));
    $("matchTime").textContent =
      g.mode === "training"
        ? "∞"
        : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    $("modeLabel").textContent =
      g.mode === "training" ? "自由靶场 / RANGE" : "据点争夺 / CONQUEST";
    let capture = null;
    for (const point of g.world.points) {
      const badge = $("badge" + point.id);
      badge.className = `point-badge${point.owner === 1 ? " owned" : point.owner === -1 ? " enemy" : ""}${point.contested ? " contested" : ""}`;
      if (distance(p, point) < 8) capture = point;
      const marker = $("marker" + point.id);
      marker.classList.toggle("owned", point.owner === 1);
      marker.classList.toggle("enemy", point.owner === -1);
    }
    show("captureStatus", !!capture && !p.dead && g.mode !== "training");
    if (capture) {
      $("captureLabel").textContent = capture.contested
        ? `${capture.id} · 争夺中 / CONTESTED`
        : capture.owner === 1 && capture.progress >= 0.99
          ? `${capture.id} · 已控制 / SECURED`
          : `${capture.id} · 占领中 / CAPTURING`;
      $("captureBar").style.width = `${(capture.progress + 1) * 50}%`;
    }
    show("interaction", !!g.interaction && !p.dead);
    if (g.interaction)
      $("interaction").querySelector("span").textContent = g.interaction;
    document
      .querySelector(".match-header")
      .classList.toggle("range", g.mode === "training");
    if (!$("scoreboard").classList.contains("hidden")) {
      const row = (b) =>
        `<div class="roster-row${b.you ? " you" : ""}"><span>${b.name}</span><b>${b.kills || 0}</b><b>${b.deaths || 0}</b><i>${b.alive ? "●" : "−"}</i></div>`;
      const you = {
        name: "TIDE-01 · 你 / YOU",
        kills: g.stats.kills,
        deaths: g.stats.deaths,
        alive: !p.dead,
        you: true,
      };
      const blue = [
        you,
        ...(g.mode === "training" ? [] : g.bots.filter((b) => b.team === 1)),
      ].sort((a, b) => b.kills - a.kills);
      $("blueRoster").innerHTML = blue.map(row).join("");
      $("redRoster").innerHTML =
        g.mode === "training"
          ? "<p>靶场无敌军 / NO HOSTILES IN RANGE</p>"
          : g.bots
              .filter((b) => b.team === -1)
              .sort((a, b) => b.kills - a.kills)
              .map(row)
              .join("");
      $("scoreboardScore").textContent =
        `得分 / SCORE ${g.stats.score} · 占领 / CAPTURES ${g.stats.captures}`;
    }
    this.drawMap(g);
    if (p.dead) {
      const available = g.world.points.filter(
          (q) => q.owner === 1 && !q.contested,
        ),
        select = $("spawnSelect"),
        signature = available.map((q) => q.id).join("");
      if (select.dataset.points !== signature) {
        const previous = select.value;
        select.innerHTML =
          '<option value="base">联军基地 / ALLIED BASE</option>' +
          available
            .map(
              (q) =>
                `<option value="${q.id}">${q.id} · ${q.name} / ${q.en}</option>`,
            )
            .join("");
        select.value = available.some((q) => q.id === previous)
          ? previous
          : "base";
        select.dataset.points = signature;
      }
      $("respawnTimer").textContent = Math.ceil(p.respawn);
      $("redeployButton").disabled = p.respawn > 0;
      $("redeployButton").textContent =
        p.respawn > 0
          ? "等待增援 / AWAITING REINFORCEMENT"
          : "重新部署 / REDEPLOY ↗";
    }
  }
  drawMap(g) {
    const c = this.map,
      s = 224,
      scale = 1.15,
      xy = (v) => v * scale + s / 2;
    c.drawImage(this.chart, 0, 0, s, s);
    c.textAlign = "center";
    c.lineWidth = 0.6;
    c.fillStyle = "#dae9d85c";
    c.font = "5.3px Arial";
    for (let i = 0; i < 8; i++) {
      c.fillText("ABCDEFGH"[i], 14 + 28 * i, 8);
      c.fillText(String(i + 1), 5, 16 + 28 * i);
    }
    if (g.mode === "conquest") {
      c.fillStyle = "#9becd7";
      c.fillRect(xy(0) - 6, xy(75) - 1, 12, 1.6);
      c.fillStyle = "#ff9373";
      c.fillRect(xy(0) - 6, xy(-74) - 1, 12, 1.6);
    } else
      for (const target of g.targets) {
        c.fillStyle = target.alive ? "#ffbc71" : "#c8c5ba";
        c.fillRect(xy(target.x) - 1.8, xy(target.z) - 1.8, 3.6, 3.6);
      }
    c.fillStyle = "#c8a879ba";
    for (const crate of g.world.crates) {
      if (!crate.collider.disabled)
        c.fillRect(xy(crate.x) - 1, xy(crate.z) - 1, 2, 2);
    }
    const player = g.player;
    c.save();
    c.translate(xy(player.x), xy(player.z));
    c.rotate(-player.yaw);
    const arc = Math.atan(
      Math.tan((g.camera.fov * Math.PI) / 360) * g.camera.aspect,
    );
    const beam = c.createRadialGradient(0, 0, 0, 0, 0, 62);
    beam.addColorStop(0, "#fff1caba");
    beam.addColorStop(1, "#e6e5bb00");
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 62, -Math.PI * 0.5 - arc, -Math.PI * 0.5 + arc);
    c.closePath();
    c.fillStyle = beam;
    c.fill();
    c.restore();
    if (g.mode === "conquest")
      for (const p of g.world.points) {
        c.strokeStyle =
          p.owner === 1 ? "#8fdfcc" : p.owner === -1 ? "#f09c80" : "#e5ce9b";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(xy(p.x), xy(p.z), 10, 0, Math.PI * 2);
        c.fillStyle = "#071a20cd";
        c.fill();
        c.stroke();
        c.fillStyle = c.strokeStyle;
        c.textAlign = "center";
        c.font = "bold 9px Arial";
        c.fillText(p.id, xy(p.x), xy(p.z) + 3);
      }
    for (const b of g.bots) {
      if (
        !b.alive ||
        g.mode === "training" ||
        (b.team === -1 && g.time - b.lastFired > 2.2)
      )
        continue;
      c.fillStyle = b.team === 1 ? "#9be4ca" : "#ee9c7d";
      c.beginPath();
      c.arc(xy(b.x), xy(b.z), b.team === 1 ? 2 : 2.8, 0, Math.PI * 2);
      c.fill();
    }
    const j = g.world.jeep;
    if (!j.destroyed) {
      c.save();
      c.translate(xy(j.x), xy(j.z));
      c.rotate(-j.yaw);
      c.fillStyle = "#d3c69a";
      if (player.vehicle) {
        // The cone and centre arrow follow the player; cyan marks the nose.
        c.beginPath();
        c.moveTo(0, -13);
        c.lineTo(-4, -8);
        c.lineTo(4, -8);
        c.closePath();
        c.lineWidth = 1.4;
        c.strokeStyle = "#071619";
        c.stroke();
        c.fillStyle = "#92e5d2";
        c.fill();
      } else {
        c.fillRect(-2, -3, 4, 6);
        c.fillStyle = "#eafacc";
        c.fillRect(-1.8, -4.5, 3.6, 1);
      }
      c.restore();
    }
    for (const supply of g.world.supplies) {
      c.fillStyle = "#afcfab";
      c.font = "10px Arial";
      c.fillText("+", xy(supply.x), xy(supply.z) + 3);
    }
    for (const item of g.world.airdrop.drops) {
      if (!item.load.visible) continue;
      const x = xy(item.load.position.x),
        y = xy(item.load.position.z);
      c.save();
      c.translate(x, y);
      c.fillStyle = "#0c2529";
      c.fillRect(-4, -4, 8, 8);
      c.strokeStyle = "#ffc276";
      c.lineWidth = 0.9;
      c.strokeRect(-4, -4, 8, 8);
      c.fillStyle = "#ffc276";
      c.fillRect(-0.65, -2.7, 1.3, 5.4);
      c.fillRect(-2.7, -0.65, 5.4, 1.3);
      if (item.airborne) {
        c.beginPath();
        c.arc(0, -6, 5, Math.PI, Math.PI * 2);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
    for (const grenade of g.grenades) {
      c.fillStyle = "#f6be71";
      c.beginPath();
      c.arc(
        xy(grenade.mesh.position.x),
        xy(grenade.mesh.position.z),
        2,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    const p = g.player;
    c.save();
    c.translate(xy(p.x), xy(p.z));
    c.rotate(-p.yaw);
    c.fillStyle = p.dead ? "#c9b18c" : "#f3e3bc";
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(-4, 4);
    c.lineTo(0, 2);
    c.lineTo(4, 4);
    c.closePath();
    c.lineWidth = 2;
    c.strokeStyle = "#071619";
    c.stroke();
    c.fill();
    c.restore();
  }
  record(stats, won) {
    let old = { matches: 0, wins: 0, bestScore: 0 };
    try {
      const v = JSON.parse(
        localStorage.getItem("frontline.record.v2") || "null",
      );
      if (v && Number.isFinite(v.bestScore)) old = v;
    } catch {}
    const record = {
      matches: (old.matches || 0) + 1,
      wins: (old.wins || 0) + (won ? 1 : 0),
      bestScore: Math.max(old.bestScore || 0, stats.score),
    };
    try {
      localStorage.setItem("frontline.record.v2", JSON.stringify(record));
      $("bestRecord").textContent =
        `本机最佳 / PERSONAL BEST ${record.bestScore}　 ·　 胜场 / WINS ${record.wins}`;
    } catch {
      $("bestRecord").textContent =
        "本次成绩未保存：浏览器存储不可用。 / Result not saved: browser storage unavailable.";
    }
  }
}
