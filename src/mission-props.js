import {
  group,
  cube,
  lamp,
  sides,
  half,
  batchScenery,
} from "./scenery.js?rev=20261229-r4";
import { EXIT, EXIT_RADIUS } from "./entry-course.js?rev=20261229-r4";
import { showObjective } from "./objectives.js?rev=20261229-r4";
import { gridView } from "./grid-view.js?rev=20261229-r4";
import { operationView } from "./operation-view.js?rev=20261229-r4";
import { signalView } from "./signal-view.js?rev=20261229-r4";
const T = window.THREE;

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
  const signal = signalView(scene);
  const rails = rangeRails(scene);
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
  finish.visible = rails.visible = false;
  return function update(g) {
    operations(g);
    grid(g);
    const active = g.phase === "active";
    for (const q of g.world.points) showObjective(g, q);
    rails.visible = active && g.mode === "challenge";
    finish.visible = active && g.course?.current === "exit";
    if (finish.visible)
      finish.material.opacity = 0.78 + 0.22 * Math.sin(g.time * 7);
    signal(g);
  };
}
