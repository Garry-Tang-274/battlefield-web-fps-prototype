import { BERTHS, salvoPoint } from "./flotilla.js?rev=20261226-r3";
import { FLIGHT_TIME } from "./broadside.js?rev=20261226-r3";
import { group } from "./scenery.js?rev=20261226-r3";
import { makeFrigate } from "./frigate.js?rev=20261226-r3";
import { navalEffects } from "./naval-effects.js?rev=20261226-r3";
import { linkView } from "./link-view.js?rev=20261226-r3";
import { clamp } from "./core.js?rev=20261226-r3";
const T = window.THREE;

// A brief director feed uses the live models and sky, never soldiers or the
// interiors of nearby buildings. It cannot reveal troop positions and never
// takes the player's mouse, camera, time scale or listening position.
function director(scene, coast, renderer) {
  const view = new T.PerspectiveCamera(43, 16 / 9, 0.24, 980);
  const panel = document.getElementById("salvoFeed");
  const caption = panel.querySelector("b"),
    clock = panel.querySelector("time");
  const hud = document.getElementById("hud");
  const viewport = new T.Vector4(),
    scissor = new T.Vector4(),
    focus = new T.Vector3();
  // The main camera owns its reflection matrix. Share the sea surface with
  // the feed, suppress that screen-space lookup during this draw only.
  const sea = scene.getObjectByName("Archipelago sea").clone(false);
  sea.layers.set(3);
  view.layers.enable(3);
  coast.add(sea);
  let x, y, w, h, oldWidth, oldHeight, rackView;
  function size(rack) {
    if (
      oldWidth === innerWidth &&
      oldHeight === innerHeight &&
      rackView === rack
    )
      return;
    rackView = rack;
    oldWidth = innerWidth;
    oldHeight = innerHeight;
    x = rack ? 30 : Math.round(clamp(innerWidth * 0.019, 17, 36));
    y = rack
      ? Math.round(clamp(innerHeight * 0.023, 18, 33) + 86)
      : Math.round(clamp(innerHeight * 0.029, 18, 40));
    w = rack
      ? Math.round(clamp(innerWidth * 0.212, 225, 372))
      : Math.round(clamp(innerWidth * 0.204, 208, 342));
    h = Math.round((w * 9) / 16);
    panel.style.left = x + "px";
    panel.style.top = y + "px";
    panel.style.width = w + "px";
    panel.style.height = h + "px";
  }
  function frame(team, lane, phase, age) {
    const start = BERTHS[team === 1 ? 0 : 1],
      target = BERTHS[team === 1 ? 1 : 0];
    const time = clamp(phase, 0, 1);
    const at = salvoPoint(team, lane, time, focus);
    if (phase < 0.31) {
      // Tower camera. The bow, vertical launch and turn are in one shot.
      view.position.set(
        start.x + team * (23 + time * 13),
        12 + time * 13,
        start.z - team * (32 + time * 20),
      );
      if (phase <= 0) focus.y = 6;
      else focus.y = at.y * 0.81 + 3.5;
      view.fov = 46;
    } else if (phase < 0.765) {
      // Signal chase. A constant metre offset keeps the round legible even
      // as its ground speed increases near the end of the dive.
      view.position.set(at.x - team * 7.8, at.y + 2.7, at.z + team * 10.9);
      focus.y -= 1.1;
      view.fov = 34;
    } else {
      const k = clamp((phase - 0.765) * 3.1 + age * 0.38, 0, 1);
      view.position.set(
        target.x + team * (43 - 9 * k),
        16 + 4 * k,
        target.z + team * (30 - 13 * k),
      );
      focus.set(
        target.x,
        8 + Math.max(0, 1 - phase) * 27 + age * 2.4,
        target.z - team * lane * 9,
      );
      view.fov = 44;
    }
    paint();
  }
  // Keep the camera bolted to a single side of the tripod. The yoke
  // turns underneath it and each actual tube flashes and loses its cap.
  function launcher(rack, time) {
    if (
      !rack.shots ||
      time > rack.shots.at(-1).start + 0.41 ||
      innerWidth <= 870 ||
      innerHeight < 575
    )
      return close();
    size(true);
    panel.hidden = false;
    panel.classList.remove("hostile");
    if (caption.textContent !== "发射架 / RL-12")
      caption.textContent = "发射架 / RL-12";
    const text = "已发 " + String(rack.fired).padStart(2, "0") + " / 12";
    if (clock.textContent !== text) clock.textContent = text;
    const angle = rack.plot.yaw,
      c = Math.cos(angle),
      s = Math.sin(angle);
    view.position.set(
      rack.x + 1.58 * c - 1.11 * s,
      rack.y + 1.96,
      rack.z - 1.58 * s - 1.11 * c,
    );
    focus.set(rack.x - 0.28 * s, rack.y + 1.14, rack.z - 0.28 * c);
    view.fov = 56;
    paint();
  }
  function paint() {
    view.lookAt(focus);
    view.updateProjectionMatrix();
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    const clipping = renderer.getScissorTest();
    const { autoUpdate, needsUpdate } = renderer.shadowMap;
    const mirror = sea.material.uniforms.mirror;
    const reflect = mirror.value;
    const bottom = innerHeight - y - h;
    try {
      renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      mirror.value = 0;
      renderer.setViewport(x, bottom, w, h);
      renderer.setScissor(x, bottom, w, h);
      renderer.setScissorTest(true);
      renderer.render(coast, view);
    } finally {
      renderer.setScissorTest(clipping);
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.shadowMap.autoUpdate = autoUpdate;
      renderer.shadowMap.needsUpdate = needsUpdate;
      mirror.value = reflect;
    }
  }
  function close() {
    if (!panel.hidden) panel.hidden = true;
  }
  function draw(g, blocked) {
    if (
      blocked ||
      g.phase !== "active" ||
      hud.classList.contains("hidden") ||
      g.player.dead ||
      g.showcase
    )
      return close();
    const sight = g.rainline.sight;
    if (sight)
      return sight.battery ? close() : launcher(g.rainline.rack, g.time);
    if (!g.broadside || g.player.ads > 0.31 || g.player.inspect > 0.1)
      return close();
    const b = g.broadside;
    let priority = -1,
      lane = 0,
      team = 0,
      t = 0,
      age = 0;
    for (const q of b.lanes) {
      const aim = q.phase === "link" && q.left <= 0.59;
      if (!aim && q.phase !== "flight") continue;
      const weight =
        (q.operator === g.player ? 6 : 0) +
        (aim ? 0.01 : 1 - q.left / FLIGHT_TIME);
      if (weight <= priority) continue;
      priority = weight;
      lane = q.lane;
      team = q.side;
      t = (aim ? 0 : 1) - q.left / FLIGHT_TIME;
    }
    for (const s of [1, -1]) {
      const hit = b.hits[s === 1 ? "blue" : "red"].at(-1);
      if (!hit || g.time - hit.time >= 1.56 || priority > 1) continue;
      age = g.time - hit.time;
      const weight = 3 - age;
      if (weight <= priority) continue;
      priority = weight;
      lane = hit.lane;
      team = s;
      t = 1;
    }
    if (!team) return close();
    size(false);
    panel.hidden = false;
    panel.classList.toggle("hostile", team === -1);
    const label =
      ["W", "M", "E"][lane + 1] +
      "　" +
      (team > 0
        ? t >= 1
          ? "敌舰中弹 / HIT"
          : "我方舰射 / STRIKE"
        : t >= 1
          ? "我舰中弹 / HIT"
          : "导弹来袭 / INBOUND");
    if (caption.textContent !== label) caption.textContent = label;
    const read =
      t < 0
        ? "LIVE"
        : t >= 1
          ? g.tickets.blue + " : " + g.tickets.red
          : ((1 - t) * FLIGHT_TIME).toFixed(1) + " s";
    if (clock.textContent !== read) clock.textContent = read;
    if (innerWidth > 870 && innerHeight >= 575) frame(team, lane, t, age);
  }
  return { draw, close };
}

export function navalView(scene, coast, renderer) {
  const ships = group(coast);
  const vessels = BERTHS.map((b) => makeFrigate(ships, b));
  const ordnance = navalEffects(ships);
  const links = linkView(scene);
  ships.visible = false;
  const feed = director(scene, coast, renderer);
  const water = scene.getObjectByName("Archipelago sea").material.uniforms;
  return {
    update(g, camera) {
      const active = !!g.broadside && g.phase !== "menu";
      water.afloat.value = Number(active);
      ships.visible = active;
      links(g, camera, active);
      if (!active) return;
      vessels[0](g.time, Math.min(1, g.tickets.red / g.goal));
      vessels[1](g.time, Math.min(1, g.tickets.blue / g.goal));
      ordnance(g.broadside, g.time);
    },
    draw: feed.draw,
  };
}
