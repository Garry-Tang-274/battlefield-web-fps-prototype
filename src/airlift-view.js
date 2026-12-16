// OS-09: a short enclosed transfer bay under the existing split tail.
// The hinge, lamps and mirrored manifest are visual only.
import {
  applyFinish,
  canvasMap,
  glowMap,
  srgb,
} from "./art.js?rev=20261216-r8";
import { group, sides } from "./scenery.js?rev=20261216-r8";

const T = globalThis.THREE;
const seal = 0x172229,
  blue = 0x34505a,
  steel = 0x8c9996,
  deck = 0x476869,
  foam = 0xdbd4b7,
  orange = 0xe4843c;
const hinge = 0.735,
  rear = 4.205,
  rise = 1.452;

// r128 has no aggregate bounds for instances. Batch coloured plates in
// each pivot's local frame and retain bounds for the locker and culling.
function plates(parent, surface, build) {
  const parts = [];
  build((...part) => parts.push(part) - 1);
  const block = new T.BoxGeometry(1, 1, 1);
  const sheet = new T.InstancedMesh(block, surface, parts.length);
  const pose = new T.Object3D(),
    extent = new T.Box3();
  block.computeBoundingBox();
  parts.forEach(([color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0], i) => {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(rx, ry, rz, "YXZ");
    pose.updateMatrix();
    sheet.setMatrixAt(i, pose.matrix);
    sheet.setColorAt(i, srgb(color));
    extent.union(block.boundingBox.clone().applyMatrix4(pose.matrix));
  });
  block.boundingBox = extent;
  block.boundingSphere = extent.getBoundingSphere(new T.Sphere());
  sheet.frustumCulled = true;
  sheet.castShadow = sheet.receiveShadow =
    surface.isMeshStandardMaterial === true;
  parent.add(sheet);
  return sheet;
}

function frame(box) {
  box(blue, 0, 0.682, 3.105, 1.936, 0.155, 2.23);
  box(seal, 0, 0.763, 3.13, 1.773, 0.05, 2.001);
  // The rear lining fits the upward run of the original tail.
  box(seal, 0, 1.454, 3.563, 1.735, 1.914, 0.06, 0.704);
  box(blue, 0, 1.39, 3.56, 0.697, 1.396, 0.046, 0.704);
  box(seal, 0, 1.372, 3.572, 0.549, 1.298, 0.048, 0.704);
  for (let i = 0; i < 6; i++)
    box(steel, 0, 0.799, 3.102 + 0.187 * i, 1.523, 0.025, 0.026);
  box(blue, 0, 2.364, 4.087, 1.793, 0.448, 0.398, -0.226);
  box(seal, 0, 2.391, 4.285, 1.717, 0.368, 0.108, -0.226);
  box(steel, 0, 2.585, 4.23, 1.756, 0.037, 0.184, -0.226);
  box(orange, 0, 2.188, 4.298, 1.766, 0.057, 0.152, -0.226);
  for (const s of sides) {
    const x = s * 0.911;
    box(blue, x, 1.421, 3.139, 0.159, 1.474, 2.079);
    box(deck, s * 0.975, 1.39, 3.154, 0.128, 1.166, 1.948);
    box(foam, s * 1.012, 0.799, 3.161, 0.104, 0.068, 1.961);
    box(orange, s * 1.003, 1.913, 3.284, 0.121, 0.083, 1.723);
    box(blue, s * 1.04, 1.32, 3.247, 0.061, 0.075, 1.718);
    for (let i = 0; i < 4; i++) {
      const z = 2.595 + 0.411 * i;
      box(blue, s * 1.037, 1.346, z, 0.066, 1.019, 0.081, 0.24);
      for (const y of [0.943, 1.711])
        box(steel, s * 1.071, y, z + 0.24 * (y - 1.346), 0.024, 0.038, 0.038);
    }
    box(seal, x, 1.425, 4.193, 0.197, 1.51, 0.164);
    box(steel, x, 0.812, 4.225, 0.208, 0.208, 0.16);
    box(orange, x, 1.985, 4.269, 0.186, 0.186, 0.07);
    for (const y of [1.02, 1.837, 2.041])
      box(steel, x, y, 4.299, 0.06, 0.063, 0.029);
    // Grab rails and separate folded jump seats on the two sidewalls.
    box(steel, s * 0.781, 1.56, 3.918, 0.044, 0.93, 0.04);
    box(orange, s * 0.764, 1.554, 3.924, 0.057, 0.47, 0.048);
    box(blue, s * 0.607, 1.457, 3.628, 0.264, 1.276, 0.064, 0.704);
    box(orange, s * 0.516, 1.448, 3.678, 0.044, 1.029, 0.049, 0.704);
    box(steel, s * 0.519, 1.541, 3.776, 0.107, 0.104, 0.056, 0.704);
    box(blue, s * 0.677, 1.776, 4.009, 0.136, 0.199, 0.095, 0.704);
    box(blue, s * 0.696, 1.272, 3.789, 0.263, 0.112, 0.606);
    box(seal, s * 0.691, 1.349, 3.793, 0.322, 0.112, 0.609);
    box(orange, s * 0.596, 1.351, 3.79, 0.044, 0.122, 0.623);
    box(steel, s * 0.708, 1.002, 3.961, 0.044, 0.4, 0.064, -0.29);
    box(foam, s * 0.579, 0.803, 3.476, 0.054, 0.047, 1.321);
    box(blue, s * 0.644, 2.58, 3.892, 0.314, 0.16, 0.788, 0.109);
  }
}

// Pair of retracting winch straps. Their sockets stay on the jamb;
// only the outboard ends swing with the gate.
function hatch(bay, paint) {
  let cables;
  const casing = plates(bay, paint, (box) => {
    frame(box);
    cables = sides.map((s) =>
      box(steel, s * 0.823, 1.95, 4.233, 0.021, 0.15, 0.031),
    );
  });
  casing.geometry.boundingSphere.radius += 1.19;
  casing.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const gate = plates(bay, paint, ramp);
  gate.position.set(0, hinge, rear);
  const cable = new T.Object3D();
  let previous;
  return (open) => {
    if (open === previous) return;
    previous = open;
    const angle = 2.045 * open;
    gate.rotation.x = angle;
    const dy = 2.041 - (hinge + 1.169 * Math.cos(angle)),
      dz = 4.209 - (rear + 1.169 * Math.sin(angle));
    cable.rotation.x = Math.atan2(dz, dy);
    cable.scale.set(0.021, Math.hypot(dy, dz), 0.03);
    for (let i = 0; i < 2; i++) {
      cable.position.set(sides[i] * 0.802, 2.041 - 0.5 * dy, 4.209 - 0.5 * dz);
      cable.updateMatrix();
      casing.setMatrixAt(cables[i], cable.matrix);
    }
    casing.instanceMatrix.needsUpdate = true;
  };
}

function ramp(box) {
  box(blue, 0, rise / 2, 0, 1.611, rise, 0.086);
  box(deck, 0, 0.732, 0.044, 1.402, 1.267, 0.033);
  for (const s of sides) {
    box(steel, s * 0.771, 0.712, 0, 0.064, 1.391, 0.122);
    box(orange, s * 0.701, 0.711, 0.052, 0.036, 1.31, 0.035);
    box(seal, s * 0.632, 0.711, -0.046, 0.156, 1.344, 0.037);
    box(foam, s * 0.731, 0.715, -0.049, 0.034, 1.3, 0.033);
    box(blue, s * 0.506, 0.724, 0.066, 0.084, 1.302, 0.042);
    for (let i = 0; i < 8; i++) {
      box(
        orange,
        s * 0.629,
        0.151 + i * 0.159,
        -0.069,
        0.126,
        0.076,
        0.015,
        0,
        0,
        s * 0.416,
      );
      box(steel, s * 0.506, 0.141 + i * 0.16, 0.091, 0.033, 0.034, 0.019);
    }
    for (const y of [0.491, 0.819])
      box(foam, s * 0.184, y, 0.082, 0.429, 0.077, 0.043, 0, 0, s * 0.54);
  }
  for (let i = 0; i < 10; i++)
    box(steel, 0, 0.115 + i * 0.132, -0.055, 1.061, 0.047, 0.034);
  box(orange, 0, 1.401, 0, 1.47, 0.101, 0.112);
  box(seal, 0, 0.081, 0.043, 1.41, 0.125, 0.091);
  for (const s of [-1, 0, 1])
    box(steel, s * 0.486, 0.077, 0.091, 0.268, 0.136, 0.074);
}

const board = ["BOARD", "#ffb242"],
  go = ["GO", "#61ffba"],
  hold = ["HOLD", "#ff6545"],
  idle = ["IDLE", "#829b9c"];
const jump = ["JUMP", go[1]],
  exit = ["EXIT", go[1]];
function signal(lift, count) {
  // A confirmed release consumes readiness before the ramp opens.
  if (lift?.unloading) return lift.unloading === "air" ? jump : exit;
  if (lift?.boarding) return board;
  if (!count) return idle;
  return lift.ready ? go : hold;
}
function manifest(bay, bridge) {
  const map = canvasMap(512, 96, () => {});
  map.encoding = T.sRGBEncoding;
  const screen = new T.MeshBasicMaterial({ map, toneMapped: false });
  const face = (parent, x, y, z, w, angle) => {
    const panel = new T.Mesh(new T.PlaneGeometry(w, (w * 96) / 512), screen);
    panel.position.set(x, y, z);
    panel.rotation.x = angle;
    parent.add(panel);
    return panel;
  };
  face(bay, 0, 2.408, 4.35, 1.594, -0.226);
  face(bridge, 0, -0.304, -0.743, 0.432, -0.096).name = "cargoDial";
  const c = map.image.getContext("2d");
  c.textBaseline = "middle";
  c.textAlign = "center";
  let previous, occupied;
  return (status, count) => {
    if (previous === status && occupied === count) return;
    previous = status;
    occupied = count;
    const [label, tint] = status;
    c.fillStyle = "#0c181c";
    c.fillRect(0, 0, 512, 96);
    for (let i = 0; i < 2; i++) {
      const x = 46 + i * 77;
      c.fillStyle = i < count ? "#90f1de" : "#33454b";
      c.fillRect(x - 34, 11, 68, 74);
      c.fillStyle = i < count ? "#10232a" : "#6b8287";
      c.beginPath();
      c.arc(x, 35, 13, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(x, 72, 21, Math.PI, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#ecf6e9";
    c.font = "bold 62px Consolas, Arial";
    c.fillText(count + "/2", 229, 51);
    c.fillStyle = tint;
    c.fillRect(300, 11, 200, 74);
    c.fillStyle = "#0d1a1e";
    c.font = "900 57px Arial";
    c.fillText(label, 400, 51, 183);
    c.fillStyle = "#06151e24";
    for (let y = 0; y < 96; y += 4) c.fillRect(0, y, 512, 1);
    map.needsUpdate = true;
  };
}

export function airliftView(body, bridge) {
  const bay = group(body);
  bay.name = "cargoBay";
  const paint = applyFinish(
    new T.MeshStandardMaterial({
      name: "transfer",
      metalness: 0.23,
      roughness: 0.69,
    }),
    "patina",
    0.33,
    false,
  );
  const door = hatch(bay, paint);
  const dial = manifest(bay, bridge);
  const lamp = new T.MeshBasicMaterial({ toneMapped: false });
  const lights = plates(bay, lamp, (box) => {
    for (const s of sides) {
      for (let i = 0; i < 4; i++)
        box(0xffffff, s * 0.911, 1.147 + i * 0.181, 4.297, 0.103, 0.143, 0.047);
      box(0xffffff, s * 0.644, 2.666, 3.985, 0.244, 0.043, 0.492, 0.109);
      box(0x9ebfb9, s * 0.414, 1.378, 3.615, 0.031, 1.309, 0.043, 0.704);
      box(0x709ba3, s * 0.479, 0.806, 3.625, 0.032, 0.029, 0.896);
    }
  });
  const halo = new T.PointsMaterial({
    size: 0.743,
    map: glowMap(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  halo.color = lamp.color;
  const points = new T.Points(
    new T.BufferGeometry().setFromPoints(
      sides.flatMap((s) => [
        new T.Vector3(s * 0.911, 1.46, 4.331),
        new T.Vector3(s * 0.644, 2.729, 4.053),
      ]),
    ),
    halo,
  );
  bay.add(points);
  let previous;
  return (lift, time) => {
    const count = lift?.count ?? 0;
    const status = signal(lift, count);
    dial(status, count);
    door(lift?.door ?? 0);
    if (status !== previous) {
      lights.visible = points.visible = status !== idle;
      lamp.color.setStyle(status[1]).convertSRGBToLinear();
      previous = status;
    }
    halo.opacity = status === board ? 0.41 + 0.29 * Math.sin(time * 9) : 0.51;
  };
}
