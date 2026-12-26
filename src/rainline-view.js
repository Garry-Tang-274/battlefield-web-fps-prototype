// RL · 12 — a portable rocket rack and its reconnaissance quad.
// The simulation owns the ground centre, the launch axis and shot clock.
// Artwork is batched by joint; only a new discharge changes the cap count.
import { canvasMap, glowMap } from "./art.js?rev=20261226-r2";
import { clamp, surfaceHeight } from "./core.js?rev=20261226-r2";
import { group, half, sides, sign } from "./scenery.js?rev=20261226-r2";
import { Yard } from "./shipyard.js?rev=20261226-r2";
import { skipHidden } from "./staging.js?rev=20261226-r2";

const T = window.THREE;
const tau = 2 * Math.PI;
const ink = 0x111a20,
  seal = 0x233036,
  carbon = 0x374547,
  shell = 0x76846f;
const lichen = 0xa7b299,
  steel = 0x72828a,
  alloy = 0xc2c6b9,
  sand = 0xe1d5b8;
const safety = 0xe38a39,
  copper = 0xa75c38,
  glass = 0x255164,
  accent = 0x56cfc2;
const slots = Array.from({ length: 12 }, (_, i) => ({
  x: ((i % 4) - 1.5) * 0.154,
  y: (1 - Math.floor(i / 4)) * 0.154,
}));
const legs = [Math.PI, Math.PI / 3, -Math.PI / 3];

function joint(parent, name) {
  const node = group(parent);
  node.name = name;
  skipHidden(node);
  return node;
}

// r128 has no aggregate bounds for instances. All centres and radii here
// are relative to their own swivelling assembly, never to the world.
function repeat(parent, source, count, radius) {
  source.geometry.boundingSphere = new T.Sphere(new T.Vector3(), radius);
  const items = new T.InstancedMesh(source.geometry, source.material, count);
  items.name = source.name;
  items.castShadow = source.castShadow;
  items.receiveShadow = source.receiveShadow;
  items.frustumCulled = true;
  parent.add(items);
  return items;
}
function halo(parent, tone) {
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: tone,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  );
  glow.visible = false;
  parent.add(glow);
  return glow;
}

// A collar has a separate inner wall so the tube still reads as hollow
// from the side after its cap disappears. The rear mouths face the viewer
// when the gunner steps behind the tripod to watch the volley.
function collar(a, x, y, rear) {
  const s = rear ? 1 : -1,
    base = rear ? 0.142 : -0.63,
    lip = rear ? 0.255 : -0.74;
  const wall = rear ? carbon : steel;
  const outline = [
    [0.067, base, wall],
    [0.067, lip - 0.028 * s, wall],
    [0.073, lip - 0.022 * s, seal],
    [0.073, lip - 0.008 * s, wall],
    [0.067, lip, alloy],
    [0.053, lip, alloy],
    [0.051, lip - 0.006 * s, carbon],
    [0.051, base + 0.026 * s, ink],
  ];
  const ring = (r, z) =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = (s * tau * i) / 12;
      return [x + r * Math.cos(angle), y + r * Math.sin(angle), z];
    });
  let prev;
  for (const [r, z, color] of outline) {
    const next = ring(r, z);
    if (prev) a.loft(prev, next, color);
    prev = next;
  }
  for (let i = 1; i < prev.length - 1; i++)
    a.face(ink, prev[0], prev[i], prev[i + 1]);
}

function cassette(detail) {
  const a = new Yard();
  a.slab(0, -0.22, -0.244, 0.607, 0.441, 0.802, shell, 0.026, 0.004, lichen);
  for (const d of sides) {
    const edge = d < 0 ? -0.62 : 0.134;
    a.slab(0, -0.227, edge, 0.63, 0.454, 0.054, carbon, 0.009);
    a.slab(0, 0.224, edge, 0.594, 0.012, 0.044, alloy);
  }
  if (detail) {
    a.slab(0, 0.22, -0.155, 0.32, 0.047, 0.092, carbon, 0.008, 0.002);
    a.slab(0, 0.227, 0.078, 0.358, 0.027, 0.04, ink, 0.006);
    for (const z of [-0.535, -0.195, 0.086]) {
      a.slab(0, 0.219, z, 0.625, 0.022, 0.031, steel, 0.007);
      a.slab(0, -0.239, z, 0.621, 0.021, 0.033, steel, 0.005);
    }
  }
  for (const { x, y } of slots) {
    if (detail) {
      collar(a, x, y, false);
      collar(a, x, y, true);
    } else {
      a.pipe([x, y, -0.641], [x, y, -0.733], 0.069, seal, 7);
      a.pipe([x, y, 0.15], [x, y, 0.246], 0.061, ink, 7);
    }
  }
  // Lift points, compression straps and ribs of the removable cassette.
  for (const s of sides) {
    const x = s * 0.312;
    a.slab(x, -0.172, -0.245, 0.025, 0.348, 0.681, carbon, 0.006);
    a.slab(x, -0.151, -0.242, 0.032, 0.286, 0.635, shell, 0.009);
    a.slab(x, -0.182, -0.581, 0.041, 0.367, 0.051, safety, 0.006);
    a.slab(s * 0.259, 0.22, -0.248, 0.056, 0.025, 0.719, carbon, 0.008);
    if (!detail) continue;
    // Reinforced slide rails and captive locks on the underside of the pod.
    const skid = s * 0.211;
    a.slab(skid, -0.239, -0.246, 0.052, 0.021, 0.699, carbon, 0.01);
    a.slab(skid, -0.244, -0.246, 0.023, 0.008, 0.654, steel, 0.006);
    for (const z of [-0.535, -0.195, 0.086]) {
      a.slab(skid, -0.247, z, 0.079, 0.02, 0.055, seal, 0.011);
      a.pipe(
        [skid, -0.246, z],
        [skid, -0.253, z],
        0.013,
        z < -0.5 ? safety : steel,
        6,
      );
    }
    a.slab(s * 0.088, -0.227, -0.361, 0.139, 0.011, 0.208, seal, 0.012);
    a.slab(s * 0.088, -0.232, -0.361, 0.125, 0.008, 0.194, shell, 0.009);
    for (let i = 0; i < 4; i++)
      a.slab(
        s * 0.088,
        -0.237,
        -0.417 + i * 0.037,
        0.082,
        0.009,
        0.014,
        carbon,
      );
    for (const z of [-0.535, -0.195, 0.086]) {
      a.slab(x, -0.218, z, 0.037, 0.438, 0.032, seal, 0.005);
      for (const h of [-0.185, 0.189])
        a.pipe([x, h, z], [s * 0.337, h, z], 0.011, alloy, 6);
    }
    for (let i = 0; i < 5; i++)
      a.slab(x, -0.085, -0.16 + i * 0.032, 0.041, 0.169, 0.014, carbon, 0.003);
    a.slab(s * 0.327, -0.072, -0.363, 0.015, 0.125, 0.295, seal, 0.006);
    a.slab(s * 0.334, -0.067, -0.364, 0.016, 0.11, 0.277, steel, 0.003);
    a.slab(s * 0.328, 0.086, -0.369, 0.017, 0.045, 0.317, ink, 0.005);
    a.slab(x, -0.158, -0.362, 0.052, 0.025, 0.243, seal);
    for (const z of [-0.482, -0.242]) {
      a.slab(x, -0.171, z, 0.062, 0.053, 0.034, alloy, 0.008);
      a.pipe([x, -0.143, z], [s * 0.347, -0.143, z], 0.012, carbon, 6);
    }
    for (let n = 0; n < 3; n++) {
      const z = -0.569 + n * 0.043;
      a.pipe(
        [0.263 * s, 0.231, z],
        [0.263 * s, 0.251, z],
        0.016,
        n === 0 ? safety : steel,
        6,
      );
    }
    // Offset padded carry handle, with clearance to thread a gloved hand.
    const p = s * 0.103;
    a.slab(p, 0.22, -0.346, 0.071, 0.034, 0.071, carbon, 0.012);
    a.pipe([p, 0.239, -0.346], [p, 0.318, -0.346], 0.016, steel, 8);
    a.pipe([p, 0.31, -0.346], [p * 0.76, 0.323, -0.346], 0.017, steel, 8);
    a.slab(s * 0.176, 0.221, -0.236, 0.044, 0.014, 0.655, lichen, 0.006);
    for (let k = 0; k < 5; k++)
      a.slab(s * 0.173, 0.234, -0.495 + 0.049 * k, 0.056, 0.008, 0.017, steel);
    a.slab(s * 0.121, 0.22, -0.049, 0.154, 0.028, 0.173, carbon, 0.018);
    a.slab(s * 0.12, 0.244, -0.045, 0.125, 0.011, 0.123, seal, 0.009);
    for (let k = 0; k < 4; k++)
      a.slab(s * 0.121, 0.253, -0.089 + k * 0.028, 0.116, 0.008, 0.011, steel);
  }
  if (detail) {
    a.pipe([-0.086, 0.324, -0.346], [0.086, 0.324, -0.346], 0.022, ink, 10);
    for (let i = -3; i <= 3; i++)
      a.pipe(
        [i * 0.018 - 0.002, 0.324, -0.346],
        [i * 0.018 + 0.002, 0.324, -0.346],
        0.023,
        carbon,
        10,
      );
  }
  return a.build(
    detail ? "Rainline / cassette" : "Rainline / distant cassette",
    detail,
  );
}

function seals(parent) {
  const a = new Yard();
  a.pipe([0, 0, -0.666], [0, 0, -0.714], 0.049, copper, 12, 0.046);
  a.pipe([0, 0, -0.714], [0, 0, -0.723], 0.041, sand, 12, 0.033);
  a.pipe([0, 0, -0.723], [0, 0, -0.737], 0.024, safety, 9, 0.015);
  a.pipe([0, 0, 0.177], [0, 0, 0.217], 0.048, steel, 10, 0.034);
  a.pipe([0, 0, 0.216], [0, 0, 0.228], 0.029, carbon, 10, 0.023);
  a.pipe([0, 0, 0.224], [0, 0, 0.231], 0.014, safety, 8);
  const caps = repeat(parent, a.build("Rainline / loaded", false), 12, 0.84);
  const lamp = new T.Mesh(
    new T.BoxGeometry(0.008, 0.022, 0.017),
    new T.MeshBasicMaterial({ color: accent, toneMapped: false }),
  );
  lamp.name = "Rainline / indicators";
  const lights = repeat(parent, lamp, 36, 0.68);
  const m = new T.Matrix4();
  // Reverse order keeps all live tubes in one contiguous draw range.
  for (let i = 0; i < 12; i++) {
    const { x, y } = slots[11 - i];
    caps.setMatrixAt(i, m.makeTranslation(x, y, 0));
    for (let j = 0; j < 2; j++)
      lights.setMatrixAt(
        3 * i + j,
        m.makeTranslation(sides[j] * 0.34, 0.109, -0.507 + 0.025 * (11 - i)),
      );
    m.makeRotationZ(half);
    lights.setMatrixAt(
      3 * i + 2,
      m.setPosition((5.5 - i) * 0.028, 0.258, 0.078),
    );
  }
  const plate = sign(
    parent,
    "RL · 12",
    0,
    0,
    0,
    0.261,
    0.079,
    0,
    "#19292b",
    "#ffe1a3",
  );
  parent.remove(plate);
  plate.name = "Rainline / RL · 12 plates";
  const plates = repeat(parent, plate, 3, 0.63);
  for (let j = 0; j < 2; j++)
    plates.setMatrixAt(
      j,
      m
        .makeRotationY(sides[j] * half)
        .setPosition(sides[j] * 0.343, -0.012, -0.363),
    );
  plates.setMatrixAt(2, m.makeRotationX(-half).setPosition(0, 0.269, -0.155));
  return (fired, opened) => {
    caps.count = 12 - fired;
    lights.count = Math.min(caps.count, Math.round(12 * opened)) * 3;
    caps.visible = !!caps.count;
    lights.visible = !!lights.count;
  };
}

function yoke(detail) {
  const a = new Yard();
  a.slab(0, 0.487, 0, 0.765, 0.071, 0.173, carbon, 0.035, 0.007);
  for (const s of sides) {
    const x = s * 0.367;
    a.slab(x, 0.522, 0, 0.06, 0.425, 0.168, shell, 0.022, 0.006, steel, -0.026);
    a.pipe(
      [x - s * 0.047, 0.94, 0],
      [x + s * 0.054, 0.94, 0],
      0.083,
      carbon,
      14,
    );
    if (!detail) continue;
    a.pipe(
      [x + s * 0.037, 0.94, 0],
      [x + s * 0.067, 0.94, 0],
      0.059,
      steel,
      12,
    );
    a.pipe(
      [x + s * 0.059, 0.94, 0],
      [x + s * 0.074, 0.94, 0],
      0.039,
      safety,
      10,
    );
    a.pipe([x + s * 0.068, 0.94, 0], [x + s * 0.078, 0.94, 0], 0.021, seal, 6);
    for (const d of sides) {
      a.pipe(
        [s * 0.354, 0.523, d * 0.067],
        [s * 0.376, 0.886, d * 0.054],
        0.024,
        carbon,
        7,
        0.013,
      );
      a.pipe(
        [s * 0.201, 0.545, d * 0.041],
        [s * 0.363, 0.709, d * 0.025],
        0.02,
        steel,
        7,
      );
    }
    a.slab(x, 0.585, 0, 0.07, 0.071, 0.174, carbon, 0.015);
    a.slab(x, 0.616, 0, 0.076, 0.024, 0.179, safety, 0.014);
    a.slab(x, 0.726, 0, 0.068, 0.114, 0.079, steel, 0.013, 0.004);
    a.slab(x, 0.739, 0, 0.074, 0.074, 0.032, seal);
  }
  if (detail) {
    // The radio and control pendant rotate with the yoke.
    a.slab(-0.422, 0.653, 0.01, 0.113, 0.175, 0.153, seal, 0.024, 0.011);
    a.slab(-0.477, 0.676, 0.01, 0.036, 0.13, 0.139, shell, 0.01);
    a.slab(-0.497, 0.702, 0.01, 0.021, 0.063, 0.105, ink, 0.006);
    for (let i = 0; i < 3; i++)
      a.slab(
        -0.511,
        0.712,
        0.042 - i * 0.025,
        0.008,
        0.036,
        0.014,
        i === 0 ? accent : steel,
      );
    a.pipe(
      [-0.438, 0.812, 0.062],
      [-0.438, 1.028, 0.104],
      0.009,
      ink,
      7,
      0.005,
    );
    a.pipe([-0.438, 1.023, 0.104], [-0.438, 1.041, 0.108], 0.007, safety, 7);
    a.pipe([-0.42, 0.671, 0.02], [-0.42, 0.531, 0.162], 0.014, ink);
    a.pipe([-0.42, 0.531, 0.162], [-0.347, 0.47, 0.146], 0.014, ink);
    a.pipe([-0.347, 0.47, 0.146], [-0.192, 0.489, 0.093], 0.014, ink);
    a.pipe([-0.192, 0.489, 0.093], [-0.169, 0.507, 0.048], 0.014, ink);
    // Rubberised carrying strap across the captive radio cell.
    a.slab(0.258, 0.398, 0, 0.181, 0.103, 0.168, seal, 0.016);
    a.slab(0.258, 0.434, 0, 0.184, 0.017, 0.177, steel, 0.007);
    a.slab(0.272, 0.401, 0, 0.047, 0.108, 0.18, safety, 0.008);
  }
  return a.build(
    detail ? "Rainline / swivel" : "Rainline / distant swivel",
    detail,
  );
}

function bearing(detail) {
  const a = new Yard();
  a.pole(0, 0.151, 0, 0.051, 0.332, steel, 10);
  a.pole(0, 0.353, 0, 0.108, 0.122, carbon, 12, 0.114);
  a.pole(0, 0.457, 0, 0.15, 0.044, seal, 14);
  if (!detail) {
    for (const a0 of legs)
      a.pipe(
        [0, 0.435, 0],
        [0.574 * Math.sin(a0), 0.029, 0.574 * Math.cos(a0)],
        0.032,
        carbon,
        5,
      );
  } else {
    a.pole(0, 0.195, 0, 0.073, 0.052, carbon);
    a.pole(0, 0.311, 0, 0.063, 0.023, safety, 12);
    a.pole(0, 0.475, 0, 0.156, 0.017, alloy, 18);
    for (const a0 of legs) {
      const x = Math.sin(a0),
        z = Math.cos(a0);
      a.pipe(
        [x * 0.123 - z * 0.041, 0.42, z * 0.123 + x * 0.041],
        [x * 0.123 + z * 0.041, 0.42, z * 0.123 - x * 0.041],
        0.041,
        steel,
        9,
      );
    }
  }
  return a.build(
    detail ? "Rainline / bearing" : "Rainline / distant feet",
    detail,
  );
}

function tripod(parent) {
  // A constant-length outer sleeve slides over the chrome piston. Only
  // the exposed rod travels as each foot follows the local ground height.
  const a = new Yard();
  a.pole(0, 0, 0, 0.029, 0.213, carbon, 8);
  a.pole(0, 0.017, 0, 0.032, 0.031, steel, 8);
  a.pole(0, 0.054, 0, 0.03, 0.119, shell, 8);
  a.pole(0, 0.193, 0, 0.034, 0.024, safety, 8);
  a.pole(0, 0.215, 0, 0.031, 0.021, seal, 8);
  const piston = new Yard();
  piston.pole(0, 0, 0, 0.019, 0.938, alloy, 8);
  piston.pole(0, 0.811, 0, 0.024, 0.163, carbon, 8);
  piston.pole(0, 0.93, 0, 0.031, 0.07, seal, 8);
  const b = new Yard();
  b.slab(0, 0.004, 0, 0.119, 0.028, 0.145, ink, 0.019);
  b.slab(0, 0.029, 0, 0.114, 0.029, 0.138, shell, 0.021, 0.012);
  b.pipe([-0.049, 0.063, 0], [0.049, 0.063, 0], 0.027, carbon, 8);
  b.slab(0, 0.047, 0.052, 0.088, 0.019, 0.014, safety);
  const c = new Yard();
  c.pole(0, 0, 0, 0.013, 1, carbon, 6);
  c.pole(0, 0.084, 0, 0.016, 0.428, steel, 6);
  const stands = repeat(parent, a.build("Rainline / folding legs"), 3, 0.74);
  const rods = repeat(parent, piston.build("Rainline / pistons"), 3, 0.74);
  const pads = repeat(parent, b.build("Rainline / feet"), 3, 0.74);
  const links = repeat(parent, c.build("Rainline / spreaders"), 3, 0.74);
  const from = new T.Vector3(),
    to = new T.Vector3(),
    delta = new T.Vector3();
  const up = new T.Vector3(0, 1, 0),
    pose = new T.Object3D();
  function align(batch, i) {
    delta.subVectors(to, from);
    pose.position.copy(from);
    pose.scale.set(1, delta.length(), 1);
    pose.quaternion.setFromUnitVectors(up, delta.normalize());
    pose.updateMatrix();
    batch.setMatrixAt(i, pose.matrix);
  }
  let angle, spread, x0, z0;
  return (q, heading) => {
    const k = q.opened;
    if (k === spread && angle === heading && x0 === q.x && z0 === q.z) return;
    angle = heading;
    spread = k;
    x0 = q.x;
    z0 = q.z;
    const r = 0.19 + 0.397 * k * k * (3 - 2 * k);
    const centre = surfaceHeight(x0, z0);
    for (let i = 0; i < legs.length; i++) {
      const theta = legs[i],
        x = Math.sin(theta),
        z = Math.cos(theta);
      const h = surfaceHeight(
        x0 + r * Math.sin(angle + theta),
        z0 + r * Math.cos(angle + theta),
      );
      const y = clamp(h - centre, -0.13, 0.106);
      pose.scale.setScalar(1);
      pose.position.set(r * x, y, r * z);
      pose.rotation.set(0, theta, 0);
      pose.updateMatrix();
      pads.setMatrixAt(i, pose.matrix);
      from.set(0.123 * x, 0.42, 0.123 * z);
      to.set(r * x, 0.064 + y, r * z);
      align(rods, i);
      pose.scale.y = 1;
      pose.updateMatrix();
      stands.setMatrixAt(i, pose.matrix);
      to.lerp(from, 0.396);
      from.set(0.048 * x, 0.216, 0.048 * z);
      align(links, i);
    }
    for (const m of [pads, stands, links, rods])
      m.instanceMatrix.needsUpdate = true;
  };
}

function launcher(parent) {
  const root = group(parent);
  const body = joint(root, "Rainline / support"),
    proxy = bearing(false);
  const turn = group(root),
    frame = yoke(true),
    frameProxy = yoke(false);
  body.add(bearing(true));
  root.add(proxy);
  turn.add(frame, frameProxy);
  const feet = tripod(body);
  const axis = group(turn, 0, 0.94, 0);
  axis.name = "Rainline / trunnion";
  const pod = joint(axis, "Rainline / payload"),
    distant = cassette(false);
  pod.add(cassette(true));
  axis.add(distant);
  const remaining = seals(pod);
  const front = halo(axis, 0xffcc78),
    rear = halo(axis, 0xff9a4e);
  return (q, t, eye, focal, fresh) => {
    // Fix the footprint when the rack is set. Sweep the upper assembly,
    // not the feet, as the sequencer lays successive shots along a strip.
    if (fresh || root.position.x !== q.x || root.position.z !== q.z) {
      body.rotation.y = proxy.rotation.y = q.yaw;
    }
    root.position.copy(q);
    turn.rotation.y = q.yaw;
    const age = t - q.flashAt;
    // Short spring return on the upper carriage only. Fully seated
    // before the next tube is laid, without kicking the player's camera.
    const recoil =
      age < 0.17 ? Math.sin((Math.PI * age) / 0.17) * (1 - age / 0.17) : 0;
    axis.position.set(0, 0.94 - 0.028 * recoil, 0.044 * recoil);
    axis.rotation.x = q.elevation + 0.044 * recoil;
    const limit = focal * (body.visible ? 31 : 27);
    const close =
      (q.shots && t <= q.shots.at(-1).start + 0.41) ||
      eye.distanceToSquared(q) < limit * limit;
    frame.visible = pod.visible = body.visible = close;
    frameProxy.visible = proxy.visible = distant.visible = !close;
    if (close) {
      feet(q, body.rotation.y);
      remaining(q.fired, q.opened);
    }
    front.visible = rear.visible = q.fired > 0 && age >= 0 && age < 0.145;
    if (front.visible) {
      const { x, y } = slots[q.fired - 1],
        power = 1 - age / 0.145;
      front.position.set(x, y, -0.778);
      rear.position.set(x, y, 0.291);
      front.scale.setScalar(0.14 + 0.542 * power);
      rear.scale.setScalar(0.18 + 0.533 * power);
      front.material.opacity = 0.81 * power;
      rear.material.opacity = power * power;
    }
  };
}

function guard(a, x, z, s, d) {
  // Sweep a continuous section so the thin outer rail stays closed when
  // silhouetted against the sky on takeoff.
  let prev;
  for (let k = -10; k <= 10; k++) {
    const theta = tau / 8 + k * 0.129;
    const at = (r, h) => [
      x + r * s * Math.sin(theta),
      h,
      z + r * d * Math.cos(theta),
    ];
    const rim = [
      at(0.179, 0.054),
      at(0.179, 0.066),
      at(0.189, 0.066),
      at(0.189, 0.054),
    ];
    if (s * d < 0) rim.reverse();
    if (prev) a.loft(prev, rim, carbon, k === 10 ? carbon : null);
    else a.face(carbon, rim[3], rim[2], rim[1], rim[0]);
    if (Math.abs(k) === 8)
      a.pipe([x, 0.014, z], at(0.184, 0.06), 0.005, steel, 5);
    prev = rim;
  }
}

function quad(detail) {
  const a = new Yard();
  a.slab(0, -0.044, 0, 0.174, 0.096, 0.289, carbon, 0.034, 0.005);
  a.slab(0, 0.033, 0, 0.18, 0.042, 0.293, lichen, 0.031, 0.015, shell, 0.012);
  a.slab(0, -0.038, 0, 0.185, 0.024, 0.302, ink, 0.036);
  a.slab(0, 0.072, 0, 0.137, 0.011, 0.147, safety, 0.019);
  for (const s of sides) {
    for (const d of sides) {
      const x = s * 0.224,
        z = 0.201 * d;
      a.pipe(
        [s * 0.065, -0.005, d * 0.089],
        [x, 0.025, z],
        0.024,
        seal,
        7,
        0.017,
      );
      a.pole(x, 0.005, z, 0.038, 0.06, shell, 9, 0.031);
      if (!detail) {
        a.pole(x, 0.066, z, 0.112, 0.005, ink, 7);
        continue;
      }
      a.pipe([s * 0.043, -0.008, d * 0.021], [x, 0.027, z], 0.012, steel, 6);
      a.pipe(
        [s * 0.049, 0.028, d * 0.084],
        [0.149 * s, 0.029, d * 0.15],
        0.025,
        carbon,
        8,
        0.017,
      );
      a.pole(0.113 * s, 0.029, 0.12 * d, 0.019, 0.023, alloy, 8);
      a.pole(0.113 * s, 0.05, 0.12 * d, 0.013, 0.006, seal, 6);
      a.pipe([x, 0.008, z], [x, -0.006, z], 0.042, carbon, 12, 0.036);
      a.pipe([x, -0.005, z], [x, -0.014, z], 0.022, seal, 8, 0.017);
      a.pole(x, 0.046, z, 0.036, 0.021, seal, 12);
      a.pole(x, 0.056, z, 0.037, 0.006, d > 0 ? copper : safety, 12);
      a.pole(x, 0.063, z, 0.021, 0.025, steel, 10);
      a.pole(x, 0.083, z, 0.022, 0.016, seal, 10, 0.013);
      a.pole(x, 0.098, z, 0.009, 0.005, alloy, 6);
      guard(a, x, z, s, d);
      a.pipe(
        [s * 0.048, -0.034, d * 0.072],
        [s * 0.083, -0.116, d * 0.096],
        0.009,
        steel,
        6,
      );
    }
    if (!detail) continue;
    a.pipe(
      [s * 0.083, -0.116, -0.125],
      [s * 0.083, -0.116, 0.127],
      0.014,
      ink,
      8,
    );
    a.pipe(
      [s * 0.083, -0.116, -0.116],
      [s * 0.083, -0.116, -0.134],
      0.016,
      carbon,
      8,
      0.013,
    );
    a.slab(s * 0.082, 0.003, 0, 0.036, 0.034, 0.187, carbon, 0.014);
    a.slab(
      s * 0.082,
      0.015,
      0.069,
      0.037,
      0.011,
      0.042,
      s > 0 ? accent : 0xdb4f38,
      0.004,
    );
    for (let i = 0; i < 6; i++)
      a.slab(s * 0.1, 0.004, -0.069 + 0.018 * i, 0.006, 0.017, 0.008, ink);
    a.pipe([s * 0.046, 0.037, 0.128], [s * 0.08, 0.107, 0.198], 0.006, seal, 6);
    a.pipe(
      [s * 0.08, 0.107, 0.198],
      [s * 0.082, 0.113, 0.206],
      0.008,
      safety,
      6,
    );
    a.slab(s * 0.055, 0.081, 0.003, 0.013, 0.01, 0.146, seal, 0.004);
    a.slab(s * 0.049, -0.065, -0.132, 0.012, 0.066, 0.048, steel, 0.005);
  }
  if (detail) {
    a.slab(0, 0.082, 0, 0.07, 0.013, 0.091, carbon, 0.009);
    a.slab(0, -0.049, 0.031, 0.099, 0.01, 0.133, seal, 0.01);
    for (let j = 0; j < 5; j++)
      a.slab(0, -0.052, -0.012 + j * 0.02, 0.076, 0.006, 0.009, ink);
    for (let k = 0; k < 3; k++)
      a.slab(0, 0.095, -0.026 + 0.024 * k, 0.049, 0.005, 0.009, alloy, 0.003);
    a.slab(0, -0.023, 0.152, 0.111, 0.053, 0.02, carbon, 0.006);
    a.slab(0, -0.014, 0.164, 0.072, 0.014, 0.007, safety);
    a.slab(0, 0.004, -0.148, 0.13, 0.05, 0.021, ink, 0.006);
    for (const s of sides) {
      a.pipe(
        [s * 0.04, 0.029, -0.153],
        [s * 0.04, 0.029, -0.166],
        0.014,
        alloy,
        12,
      );
      a.pipe(
        [s * 0.04, 0.029, -0.165],
        [s * 0.04, 0.029, -0.17],
        0.011,
        glass,
        12,
        0.009,
      );
      a.pipe(
        [s * 0.04, 0.029, -0.169],
        [s * 0.04, 0.029, -0.171],
        0.006,
        ink,
        9,
      );
      a.pipe(
        [s * 0.05, -0.056, -0.136],
        [s * 0.064, -0.056, -0.136],
        0.026,
        seal,
        10,
      );
      a.pipe(
        [s * 0.061, -0.056, -0.136],
        [s * 0.067, -0.056, -0.136],
        0.012,
        steel,
        6,
      );
    }
    a.pipe([-0.057, -0.056, -0.136], [0.057, -0.056, -0.136], 0.021, ink, 9);
    a.slab(0, -0.097, -0.133, 0.083, 0.088, 0.098, carbon, 0.013, 0.006);
    a.pipe([0, -0.055, -0.167], [0, -0.058, -0.192], 0.041, seal, 14);
    a.pipe([0, -0.058, -0.191], [0, -0.06, -0.202], 0.035, safety, 14);
    a.pipe([0, -0.06, -0.201], [0, -0.061, -0.207], 0.031, ink, 14);
    a.pipe([0, -0.061, -0.205], [0, -0.062, -0.212], 0.025, glass, 14, 0.022);
    a.pipe([-0.006, -0.055, -0.21], [-0.006, -0.055, -0.213], 0.006, accent, 8);
  }
  return a.build(
    detail ? "Rainline / airframe" : "Rainline / distant airframe",
    detail,
  );
}

function impellers(parent) {
  // A feathered sweep and a crisp leading edge survive frame rate variation
  // without a high-frequency strobe. The four hubs counter-rotate in pairs.
  const tex = canvasMap(192, 192, (c) => {
    c.translate(96, 96);
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3);
      const steps = 32;
      for (let j = 1; j <= steps; j++) {
        c.rotate(0.979 / steps);
        c.fillStyle =
          "rgba(29,38,40," + ((0.014 + (0.253 * j) / steps) * 11) / steps + ")";
        c.beginPath();
        c.moveTo(9, 4);
        c.lineTo(78, 12);
        c.lineTo(93, 6);
        c.lineTo(89, -7);
        c.lineTo(33, -3);
        c.closePath();
        c.fill();
      }
      c.fillStyle = "rgba(243,180,78,.83)";
      c.fillRect(78, -6, 9, 16);
      c.rotate(-0.979);
    }
    c.strokeStyle = "rgba(29,39,40,.13)";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(0, 0, 69, 0, tau);
    c.stroke();
  });
  tex.encoding = T.sRGBEncoding;
  const material = new T.MeshBasicMaterial({
    map: tex,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const blade = new T.Mesh(
    new T.CircleGeometry(0.1775, 24).rotateX(-half),
    material,
  );
  blade.name = "Rainline / rotor sweep";
  const fan = repeat(parent, blade, 4, 0.54);
  fan.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const m = new T.Matrix4();
  return (t) => {
    let i = 0;
    for (const s of sides)
      for (const d of sides) {
        m.makeRotationY((35 + 1.41 * i) * s * d * t + i * 0.79);
        m.setPosition(0.224 * s, 0.089, 0.201 * d);
        fan.setMatrixAt(i++, m);
      }
    fan.instanceMatrix.needsUpdate = true;
  };
}

function scout(parent) {
  const root = joint(parent, "Rainline / scout");
  const near = joint(root, "Rainline / rotors"),
    far = quad(false);
  near.add(quad(true));
  root.add(far);
  const spin = impellers(near);
  const lens = halo(near, 0x90f3f2);
  lens.position.set(-0.005, -0.056, -0.216);
  lens.visible = true;
  return (drone, t, eye, focal) => {
    root.visible = !!drone;
    if (!drone) return;
    root.position.copy(drone);
    root.rotation.set(
      0.029 * Math.sin(t * 2.28),
      drone.yaw,
      0.025 * Math.sin(t * 3.47),
      "YXZ",
    );
    const limit = focal * (near.visible ? 26 : 23);
    near.visible = eye.distanceToSquared(drone) < limit * limit;
    far.visible = !near.visible;
    if (near.visible) {
      spin(t);
      lens.scale.setScalar(0.116 + 0.015 * Math.sin(t * 4.37));
      lens.material.opacity = 0.65 + 0.11 * Math.sin(t * 4.37);
    }
  };
}

export function rainlineView(scene) {
  const root = joint(scene, "Rainline / RL · 12");
  const drawLauncher = launcher(root),
    drawScout = scout(root);
  root.visible = false;
  return function draw(state, time, camera) {
    const fresh = !root.visible;
    root.visible = !!state;
    if (!state) return;
    const focal = camera.projectionMatrix.elements[5];
    drawLauncher(state, time, camera.position, focal, fresh);
    drawScout(state.drone, time, camera.position, focal);
  };
}
