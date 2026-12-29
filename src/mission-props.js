import {
  group,
  cube,
  tube,
  sign,
  lamp,
  sides,
  half,
  place,
  batchScenery,
  finish,
} from "./scenery.js?rev=20261229-r2";
import { EXIT, EXIT_RADIUS } from "./entry-course.js?rev=20261229-r2";
import { showObjective } from "./objectives.js?rev=20261229-r2";
import { gridView } from "./grid-view.js?rev=20261229-r2";
import { operationView } from "./operation-view.js?rev=20261229-r2";
import { home, HOME_RADIUS, UPLINK_TIME } from "./modes.js?rev=20261229-r2";
import { surfaceHeight } from "./core.js?rev=20261229-r2";
const T = window.THREE;

function receiver(parent, team) {
  const pos = home(team),
    base = group(parent, pos.x, 0, pos.z),
    color = team === 1 ? 0x65fbe4 : 0xff774d;
  const circle = new T.Mesh(
    new T.RingGeometry(HOME_RADIUS - 0.17, HOME_RADIUS, 96),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  base.add(circle);
  circle.position.y = 0.028;
  circle.rotation.x = -half;
  for (const x of sides) {
    const rack = group(base, x * 4.3, 0, team * 2.3);
    cube(rack, 0, 0.14, 0, 0.48, 0.28, 0.48, 0x333e3b);
    tube(rack, 0, 0.88, 0, 0.086, 1.27, 0x535955);
    for (const y of [0.5, 0.87, 1.24])
      tube(rack, 0, y, 0, 0.093, 0.12, 0xf5c77d);
    lamp(rack, 0, 1.57, 0, color, 1.05);
    for (const d of sides)
      sign(
        rack,
        "SYNC",
        0,
        1.16,
        0.098 * d,
        0.62,
        0.21,
        d === 1 ? 0 : Math.PI,
        team === 1 ? "#036454" : "#893825",
      );
  }
  return circle;
}
function createCase(parent) {
  const pack = group(parent);
  const g = group(pack, 0, 0, 0);
  place(g, "case", 0, 0.014, 0, 0.79, 0.48, 0.48);
  for (const side of sides) {
    cube(
      g,
      side * 0.24,
      0.251,
      0,
      0.08,
      0.508,
      0.506,
      finish("oxide", 0xf0b050, 0.4),
    );
    sign(
      g,
      "LINK",
      0,
      0.237,
      0.25 * side,
      0.33,
      0.124,
      side === 1 ? 0 : Math.PI,
      "#dd9635",
      "#0b2025",
    );
    tube(g, 0.307 * side, 0.66, 0, 0.016, 0.39, 0x2c3334, 8);
    tube(g, side * 0.307, 0.858, 0, 0.025, 0.052, 0xeab468, 8);
  }
  cube(g, 0, 0.52, 0, 0.265, 0.066, 0.164, 0x182723);
  const lens = lamp(pack, 0, 0.595, 0, 0xffb627, 1.55);
  batchScenery(g);
  return { pack, lens };
}
function rangeRails(parent) {
  const lane = group(parent);
  for (const z of [25, 10, 0, -16]) {
    for (const s of sides)
      cube(lane, -65, 0.073, z + s * 0.157, 14, 0.05, 0.042, 0x3a4447);
    for (let i = -6; i < 7; i++)
      cube(lane, -65 + i, 0.055, z, 0.19, 0.035, 0.43, 0x455254);
  }
  cube(lane, -65, 0.052, 39.6, 14, 0.014, 0.143, 0xd99b42);
  for (const side of sides) {
    cube(lane, -65 + side * 6.6, 0.062, 44, 0.078, 0.033, 8.8, 0xd99b42);
    lamp(lane, -65 + side * 6.6, 0.114, 39.6, 0xffb755, 0.7);
  }
  batchScenery(lane);
  return lane;
}
export function missionProps(scene) {
  const operations = operationView(scene);
  const grid = gridView(scene);
  const relay = group(scene),
    receivers = sides.map((side) => receiver(relay, side)),
    kit = createCase(relay),
    rails = rangeRails(scene);
  const finish = new T.Mesh(
    new T.RingGeometry(EXIT_RADIUS - 0.16, EXIT_RADIUS, 64),
    new T.MeshBasicMaterial({
      color: 0x68ffdb,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  finish.rotation.x = -half;
  finish.position.set(EXIT.x, 0.052, EXIT.z);
  scene.add(finish);
  finish.visible = relay.visible = rails.visible = false;
  return function update(g) {
    operations(g);
    grid(g);
    const active = g.phase === "active";
    for (const q of g.world.points) showObjective(g, q);
    rails.visible = active && g.mode === "challenge";
    finish.visible = active && g.course?.current === "exit";
    if (finish.visible)
      finish.material.opacity = 0.78 + 0.22 * Math.sin(g.time * 7);
    const s = g.signal;
    relay.visible = active && !!s;
    if (!relay.visible) return;
    for (let i = 0; i < 2; i++) {
      const p = s.side === sides[i] ? s.uplink / UPLINK_TIME : 0;
      receivers[i].material.opacity = 0.61 + 0.34 * p;
    }
    const { pack, lens } = kit;
    pack.visible = s.carrier !== g.player && (s.delay <= 0 || s.resetIn > 0);
    if (!pack.visible) return;
    lens.scale.setScalar(1.28 + 0.51 * Math.sin(g.time * 6));
    if (s.carrier) {
      const b = s.carrier;
      pack.rotation.y = b.yaw;
      pack.scale.setScalar(0.76);
      pack.position.set(
        b.x + 0.39 * Math.sin(b.yaw),
        b.y + 1.06 + 0.018 * Math.cos(b.walk * 6),
        b.z + 0.39 * Math.cos(b.yaw),
      );
    } else {
      pack.position.set(s.x, surfaceHeight(s.x, s.z) + 0.02, s.z);
      pack.rotation.y = -0.31;
      pack.scale.setScalar(1);
    }
  };
}
