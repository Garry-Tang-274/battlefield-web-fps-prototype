// The same solid cabinet faces both approaches. Keep the meter in world
// space so the status and last seconds are readable even with H (HUD off).
import {
  group,
  cube,
  tube,
  sign,
  batchScenery,
  finish,
  sides,
} from "./scenery.js?rev=20261229-r3";
import { glowMap, canvasMap, srgb } from "./art.js?rev=20261229-r3";
import { onLine, CUT_SECONDS } from "./blackout.js?rev=20261229-r3";
import { distance } from "./core.js?rev=20261229-r3";
import { glowInMist } from "./daylight.js?rev=20261229-r3";
const T = window.THREE;

function consoleRack(parent, id) {
  const root = group(parent),
    housing = group(root);
  const coating = finish("oxide", 0x455d58, 0.69);
  cube(housing, 0, 0.085, 0, 0.94, 0.17, 0.78, 0x222d2e);
  cube(housing, 0, 0.67, 0, 0.8, 1.08, 0.61, coating);
  cube(housing, 0, 1.242, 0, 0.91, 0.086, 0.76, 0x263c40);
  cube(housing, 0, 1.294, 0, 0.86, 0.019, 0.72, 0x202b2c);
  const rim = new T.MeshStandardMaterial({
    color: srgb(0x64615b),
    emissive: srgb(0xffcb74),
    roughness: 0.34,
    metalness: 0.26,
  });
  // Rubber boots, corner guards, heat exchanger and maintenance disconnects.
  for (const k of sides) {
    // Recessed task lights, separate from the coloured status beacon.
    cube(housing, 0, 1.23, 0.38 * k, 0.812, 0.052, 0.012, 0x122021);
    cube(housing, 0.455 * k, 1.23, 0, 0.012, 0.052, 0.652, 0x122021);
    for (const offset of [-1, 0, 1]) {
      cube(
        housing,
        offset * 0.25,
        1.23,
        0.386 * k,
        0.222,
        0.028,
        0.011,
        rim,
        false,
      );
      cube(
        housing,
        0.461 * k,
        1.23,
        offset * 0.2,
        0.011,
        0.028,
        0.172,
        rim,
        false,
      );
    }
    cube(housing, 0.408 * k, 0.66, 0, 0.048, 0.93, 0.5, 0x22292a);
    for (let i = 0; i < 7; i++)
      cube(
        housing,
        0.433 * k,
        0.32 + i * 0.064,
        0,
        0.036,
        0.028,
        0.48,
        0x61706d,
      );
    for (const z of sides) {
      const u = k * 0.412,
        v = z * 0.31;
      tube(housing, u, 0.697, v, 0.033, 1.12, 0x373e40);
      for (const y of [0.227, 0.297, 1.145])
        tube(housing, u, y, v, 0.035, 0.036, 0xdc9d4a);
      cube(housing, u, 0.146, v, 0.1, 0.154, 0.098, 0x1b2224);
    }
    const face = group(housing, 0, 0, 0, k === 1 ? 0 : Math.PI);
    cube(face, 0, 0.449, 0.32, 0.702, 0.457, 0.035, 0x233338);
    for (let i = 0; i < 5; i++) {
      cube(
        face,
        -0.141,
        0.308 + i * 0.054,
        0.346,
        0.337,
        0.022,
        0.032,
        0x536263,
      );
      cube(
        face,
        0.145 + i * 0.033,
        0.36,
        0.348,
        0.011,
        0.14,
        0.025,
        i % 2 ? 0xbe5937 : 0xd2ca99,
      );
    }
    cube(face, 0.19, 0.591, 0.358, 0.166, 0.053, 0.03, 0x9b392a);
    cube(face, 0, 0.961, 0.315, 0.722, 0.418, 0.095, 0x111a1b);
    cube(face, 0, 1.174, 0.337, 0.748, 0.037, 0.094, 0x5d6b61);
    for (const x of sides) {
      for (const y of [0.285, 0.631, 0.781, 1.134]) {
        const bolt = tube(face, 0.327 * x, y, 0.367, 0.011, 0.015, 0xb6bcae);
        bolt.rotation.x = Math.PI / 2;
      }
      cube(face, 0.244 * x, 0.706, 0.332, 0.199, 0.033, 0.049, 0x151e1e);
    }
    sign(
      face,
      "BUS " + id + "  /  07",
      -0.131,
      0.595,
      0.342,
      0.353,
      0.077,
      0,
      "#d1b264",
      "#1d2a2a",
    );
    sign(face, "///", 0, 0.092, 0.394, 0.56, 0.081, 0, "#252f2e", "#f3c05b");
  }
  batchScenery(housing, null, true);
  const distant = cube(root, 0, 0.64, 0, 0.9, 1.28, 0.74, 0x445657);
  const map = canvasMap(256, 128, () => {});
  map.encoding = T.sRGBEncoding;
  const display = new T.MeshBasicMaterial({ map, toneMapped: false });
  const front = new T.Mesh(new T.PlaneGeometry(0.59, 0.303), display);
  const status = group(root);
  front.position.set(0, 0.96, 0.365);
  const back = front.clone();
  back.position.z = -0.365;
  back.rotation.y = Math.PI;
  status.add(front, back);
  const light = new T.Mesh(
    new T.BoxGeometry(0.62, 0.061, 0.29),
    new T.MeshBasicMaterial({ toneMapped: false }),
  );
  light.position.y = 1.333;
  root.add(light);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  );
  glow.material.onBeforeCompile = glowInMist;
  glow.renderOrder = -1;
  glow.position.y = 1.4;
  root.add(glow);
  let previous = "";
  const amber = srgb(0xffaa3e),
    mint = srgb(0x50ffd0),
    dark = srgb(0x11211d);
  return {
    root,
    update(g, q, near, power) {
      const t = q.panel,
        live = onLine(g, q),
        off = t.state === "off";
      root.position.set(t.x, t.y, t.z);
      housing.visible = near;
      rim.emissiveIntensity = 0.93 * power;
      distant.visible = !near;
      const alarm = t.state === "armed";
      // Amber marks a cut, cyan a restoration, regardless of team.
      // Mirror the handset on both faces, including when the HUD is off.
      const working = live && t.work > 0;
      const cutting = working ? !alarm : alarm;
      const state = off
        ? "OFFLINE"
        : !live
          ? "STANDBY"
          : alarm
            ? "TRIP"
            : "ONLINE";
      const value = alarm ? Math.ceil(t.left - 1e-8) : 0;
      const blink = 0.5 + 0.5 * Math.cos(t.left * Math.PI * 1.28);
      const colour = off || !live ? dark : cutting ? amber : mint;
      light.material.color
        .copy(colour)
        .multiplyScalar(alarm ? 0.68 + 0.32 * blink : 1);
      glow.visible = live && !off;
      glow.material.color.copy(colour);
      glow.scale.setScalar(alarm ? 1.18 + 0.54 * blink : 1.02);
      glow.material.opacity = alarm ? 0.85 : 0.5;
      status.visible = near && !off;
      if (!status.visible) return;
      const pct = Math.round(
        (t.work || (alarm ? t.left / CUT_SECONDS : 1)) * 24,
      );
      const next = state + value + (working ? ":" : ".") + pct;
      if (next === previous) return;
      previous = next;
      const c = map.image.getContext("2d");
      const ink = live ? (cutting ? "#ffc374" : "#53eacc") : "#99a996";
      c.fillStyle = "#071513";
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = ink;
      c.font = "bold 18px monospace";
      const action = working ? (alarm ? "RESTORE" : "HACK") : "PWR";
      c.fillText("AF / " + action + "  :  " + q.id, 15, 26);
      c.fillRect(15, 34, 226, 2);
      c.font = "900 43px monospace";
      c.fillText(
        alarm ? "CUT " + value + "s" : working ? "LINKING" : state,
        14,
        83,
      );
      for (let i = 0; i < 24; i++) {
        c.fillStyle = i < pct && live ? ink : "#253836";
        c.fillRect(16 + i * 9.45, 96, 7, 17);
      }
      map.needsUpdate = true;
    },
  };
}

export function gridView(scene) {
  const bank = [];
  const root = group(scene);
  return (g) => {
    // Feed every district, even when the controller itself is culled.
    const power = g.world.panelLighting(g);
    root.visible = g.phase !== "menu" && !!g.blackout;
    if (!root.visible) return;
    const points = g.world.points;
    for (let i = 0; i < Math.max(points.length, bank.length); i++) {
      const q = points[i];
      if (!q) {
        bank[i].root.visible = false;
        continue;
      }
      const item = (bank[i] ??= consoleRack(root, q.id));
      const d = distance(g.camera.position, q.panel);
      item.root.visible = d < 280;
      if (item.root.visible) item.update(g, q, d < 82, power?.[i] ?? 0);
    }
  };
}
