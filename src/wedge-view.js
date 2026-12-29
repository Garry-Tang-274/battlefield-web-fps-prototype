import {
  group,
  cube,
  tube,
  batchScenery,
  half,
  sign,
} from "./scenery.js?rev=20261229-r3";
import { glowMap } from "./art.js?rev=20261229-r3";

const T = window.THREE;
const black = 0x1c272b,
  orange = 0xe2922e;

// Local +Z is the service face. A single assembly follows the one active
// device, including when it is triggered from the far side of the street.
export function wedgeView(scene) {
  const own = assembly(scene),
    allied = assembly(scene),
    enemy = assembly(scene);
  return (g) => {
    own(g.wedge.placed, g.time);
    allied(g.sappers?.[1].placed, g.time);
    enemy(g.sappers?.[-1].placed, g.time);
  };
}
function assembly(scene) {
  const body = group(scene),
    plate = group(body);
  cube(plate, 0, 0, 0.021, 0.31, 0.257, 0.048, black);
  cube(plate, 0, 0, 0.059, 0.265, 0.207, 0.058, 0x4d5c56);
  cube(plate, 0, 0, 0.089, 0.223, 0.137, 0.033, black);
  for (const s of [-1, 1]) {
    cube(plate, 0.139 * s, 0, 0.063, 0.04, 0.232, 0.073, orange);
    for (const side of [-1, 1]) {
      cube(
        plate,
        0.118 * s,
        side * 0.114,
        0.048,
        0.087,
        0.049,
        0.079,
        0x394244,
      );
      tube(
        plate,
        0.117 * s,
        side * 0.113,
        0.087,
        0.011,
        0.008,
        0xcfcbb7,
        8,
      ).rotation.x = half;
    }
    for (let j = 0; j < 5; j++)
      cube(
        plate,
        s * 0.09,
        (j - 2) * 0.02,
        0.108,
        0.031,
        0.01,
        0.011,
        0x677575,
      );
  }
  sign(
    plate,
    "W  /  08",
    0,
    -0.035,
    0.106,
    0.129,
    0.038,
    0,
    "#b9b8a6",
    "#17202a",
  );
  batchScenery(plate);
  const led = new T.MeshBasicMaterial({ toneMapped: false });
  cube(body, 0, 0.025, 0.108, 0.119, 0.023, 0.013, led, false);
  const lamp = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  lamp.position.set(0, 0.025, 0.127);
  body.add(lamp);
  const normal = new T.Vector3(0, 0, 1);
  body.visible = false;
  return (placed, time) => {
    body.visible = !!placed;
    if (!placed) return;
    body.position.copy(placed.at);
    body.quaternion.setFromUnitVectors(normal, placed.normal);
    led.color.setHex(placed.lit ? 0x26ffc8 : 0xff8622);
    lamp.material.color.copy(led.color);
    lamp.material.opacity = placed.lit
      ? 0.66 + 0.26 * Math.sin(time * 6)
      : 0.47;
    lamp.scale.setScalar(placed.lit ? 0.4 : 0.29);
  };
}
