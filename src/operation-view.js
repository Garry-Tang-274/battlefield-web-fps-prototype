// Dynamic field props. These are visual volumes, not solid scenery: infantry
// must be able to pass under a carrier or through a collection pad.
import {
  group,
  cube,
  tube,
  beam,
  lamp,
  sides,
  half,
  sign,
  material,
  finish,
  batchScenery,
} from "./scenery.js?rev=20261226-r3";
import { KITS } from "./field-kit.js?rev=20261226-r3";
import { RADIO } from "./radio-support.js?rev=20261226-r3";
import { runView } from "./run-view.js?rev=20261226-r3";
import { relayView } from "./relay-view.js?rev=20261226-r3";
import { SIZES } from "./theatre.js?rev=20261226-r3";
import { DOCK_HEIGHT, SURGE_SPEED, flightX } from "./escort.js?rev=20261226-r3";
import {
  surfaceHeight,
  clamp,
  distance,
  damp,
} from "./core.js?rev=20261226-r3";

const T = window.THREE;
const blue = 0x49efda,
  red = 0xff5632,
  amber = 0xffae2c,
  cobalt = 0x66c9ff;
const shell = 0xdad9c4,
  alloy = 0x475a60,
  rubber = 0x192a32,
  yellow = 0xf09423;
const tint = (team) => (team === 1 ? blue : team === -1 ? red : amber);
const turn = 2 * Math.PI;
const basic = (color, opacity = 1) =>
  new T.MeshBasicMaterial({
    color,
    toneMapped: false,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  });

function ring(parent, radius, width, color, y = 0.045, opacity = 0.75) {
  const mesh = new T.Mesh(
    new T.RingGeometry(radius - width, radius, 96),
    basic(color, opacity),
  );
  mesh.rotation.x = -half;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

// Flat coloured hard-surface parts in a single vertex-coloured draw. This
// also gives every loose or carried case the very same instance geometry.
function casting(build) {
  const root = new T.Group();
  build(root);
  root.updateMatrixWorld(true);
  const vertices = [],
    normals = [],
    colors = [],
    indices = [];
  root.traverse((part) => {
    if (!part.isMesh) return;
    const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
    const start = vertices.length / 3;
    const { r, g: green, b } = part.material.color;
    for (const i of g.index.array) indices.push(start + i);
    vertices.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++)
      colors.push(r, green, b);
    g.dispose();
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}
function metal(body, shape) {
  const m = new T.Mesh(
    shape,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.34,
      roughness: 0.53,
    }),
  );
  m.receiveShadow = m.castShadow = true;
  body.add(m);
  return m;
}

function carrierFrame(root) {
  // Fuselage, vented signal pack, and a recessed camera dome.
  cube(root, 0, 0, 0, 0.93, 0.36, 1.42, alloy);
  cube(root, 0, 0.19, 0, 0.74, 0.08, 1.24, shell);
  cube(root, 0, 0.04, 0, 0.96, 0.11, 1.46, rubber);
  cube(root, 0, -0.22, 0, 0.65, 0.18, 0.93, yellow);
  tube(root, 0, -0.33, 0, 0.26, 0.1, rubber, 12);
  tube(root, 0, -0.4, 0, 0.18, 0.06, alloy, 12);
  for (const s of sides) {
    cube(root, 0.345 * s, 0.19, 0, 0.1, 0.115, 1.31, yellow);
    cube(root, 0.39 * s, -0.06, 0, 0.205, 0.31, 1.3, shell);
    cube(root, 0.475 * s, -0.02, 0, 0.061, 0.19, 0.52, alloy);
    cube(root, 0, 0.022, 0.72 * s, 0.8, 0.24, 0.076, yellow);
    cube(root, 0, 0.08, 0.758 * s, 0.73, 0.105, 0.034, rubber);
    for (let n = -2; n <= 2; n++) {
      cube(
        root,
        0.512 * s,
        0,
        0.077 * n,
        0.022,
        0.12,
        0.04,
        rubber,
      ).rotation.x = 0.22;
      cube(root, n * 0.103, 0.24, 0.36 * s, 0.048, 0.028, 0.38, alloy);
    }
    for (const end of sides) {
      const a = 0.84 * s,
        b = 0.635 * end;
      for (const k of [-1, 1]) {
        beam(
          root,
          [0.32 * s, 0.07, b * 0.55 + k * 0.115],
          [a, 0.1, b],
          0.065,
          alloy,
          true,
        );
      }
      beam(
        root,
        [s * 0.26, -0.095, 0.28 * end],
        [s * 0.42, -0.39, 0.6 * end],
        0.032,
        alloy,
      );
      tube(root, a, 0.1, b, 0.095, 0.27, alloy, 12);
      tube(root, a, 0.28, b, 0.063, 0.07, yellow, 10);
      for (const [y, r, thick, c] of [
        [0.22, 0.373, 0.037, rubber],
        [0.27, 0.37, 0.022, shell],
      ]) {
        const guard = new T.Mesh(
          new T.TorusGeometry(r, thick, 6, 24),
          material(c),
        );
        guard.rotation.x = half;
        guard.position.set(a, y, b);
        root.add(guard);
      }
      for (const offset of [-1, 1]) {
        beam(
          root,
          [a, 0.04, b],
          [a + 0.27 * offset, 0.22, b + 0.25 * end],
          0.022,
          alloy,
        );
      }
    }
    beam(
      root,
      [0.42 * s, -0.39, -0.71],
      [0.42 * s, -0.39, 0.71],
      0.047,
      rubber,
    );
  }
}
function rotors() {
  return casting((root) => {
    for (let i = 0; i < 3; i++) {
      const vane = group(root, 0, 0, 0, (i * turn) / 3);
      cube(vane, 0, 0, 0.192, 0.064, 0.012, 0.3, rubber).rotation.z = 0.21;
      cube(vane, 0, 0, 0.309, 0.068, 0.016, 0.044, yellow);
    }
  });
}

function makeCarrier(parent, frame, fan, letter) {
  const root = group(parent),
    body = group(root),
    wheels = [];
  metal(body, frame);
  const lights = basic(amber);
  for (const i of sides) {
    cube(body, 0, 0.08, i * 0.782, 0.62, 0.061, 0.038, lights, false);
    sign(
      body,
      "AF · " + letter,
      0,
      -0.083,
      i * 0.772,
      0.51,
      0.13,
      i === 1 ? 0 : Math.PI,
      "#243235",
      "#ffcb73",
    );
    for (const j of sides) {
      const rotor = metal(body, fan);
      rotor.castShadow = false;
      rotor.position.set(i * 0.84, 0.249, j * 0.635);
      wheels.push(rotor);
      tube(body, i * 0.84, -0.05, j * 0.635, 0.069, 0.062, lights, 10);
    }
  }
  tube(body, 0, -0.438, 0, 0.144, 0.04, lights, 16);
  const spot = lamp(body, 0, -0.485, 0, 0xffcc83, 1.2);
  const cone = new T.Mesh(
    new T.CylinderGeometry(0.135, 1.35, 3.52, 28, 1, true),
    basic(amber, 0.075),
  );
  cone.position.y = 1.83;
  root.add(cone);
  const pool = ring(root, 1.45, 0.08, amber);
  const zone = ring(root, 1, 0.011, amber, 0.085, 0.78);
  const ticks = group(root);
  for (let n = 0; n < 36; n++) {
    const post = group(ticks, 0, 0, 0, (n * turn) / 36);
    cube(
      post,
      0,
      0.056,
      0.985,
      n % 3 === 0 ? 0.024 : 0.008,
      0.016,
      0.022,
      lights,
      false,
    );
  }
  batchScenery(ticks);
  const dir = group(root);
  for (const s of sides) {
    for (let i = 0; i < 2; i++)
      cube(
        dir,
        0.36 * s,
        0.065,
        -2.75 + i * 0.48,
        0.9,
        0.025,
        0.17,
        lights,
        false,
      ).rotation.y = -0.56 * s;
  }
  // A drawn heading follows the last direction through a tie. A reversal
  // banks into the turn, rather than flipping all four rotors in one frame.
  let flight, last, heading, spin, yaw, tilt;
  body.rotation.order = "YXZ";
  return (g, q) => {
    root.visible = !!q;
    if (!q) return;
    const t = g.time,
      done = !!q.locked;
    if (q !== flight) {
      flight = q;
      last = t;
      heading = yaw = spin = tilt = 0;
    }
    const dt = clamp(t - last, 0, 0.1);
    last = t;
    const landed = done ? T.MathUtils.smoothstep(t - q.dockedAt, 0, 1.16) : 0;
    if (q.owner) heading = q.owner < 0 ? Math.PI : 0;
    const turnTo = heading - yaw;
    yaw = damp(yaw, heading, 6, dt);
    tilt = damp(tilt, -0.039 * Math.abs(q.speed), 7, dt);
    spin = (spin + (53 + Math.abs(q.speed) * 3.8) * (1 - landed) * dt) % turn;
    root.position.set(q.x, 0, q.z);
    body.position.y =
      0.47 +
      (1 - landed) * (DOCK_HEIGHT - 0.47 + 0.065 * Math.sin(3.1 * t + q.lane));
    body.rotation.x = tilt;
    body.rotation.z =
      (1 - landed) * (0.022 * Math.sin(1.6 * t + q.lane) - 0.081 * turnTo);
    body.rotation.y = yaw;
    for (let n = 0; n < 4; n++)
      wheels[n].rotation.y = spin * (n === 0 || n === 3 ? 1 : -1);
    spot.scale.setScalar((1 - landed) * (0.82 + 0.22 * Math.cos(t * 5.5)));
    zone.visible =
      dir.visible =
      cone.visible =
      pool.visible =
      ticks.visible =
        !done;
    zone.scale.setScalar(q.radius);
    ticks.scale.set(q.radius, 1, q.radius);
    ticks.updateMatrix();
    dir.rotation.y = q.owner < 0 ? Math.PI : 0;
    dir.visible = !done && !!q.owner;
    const boost = Math.abs(q.speed) >= SURGE_SPEED;
    dir.position.z = boost ? -q.owner * ((t * 2.4) % 1) : 0;
    cone.material.opacity = boost ? 0.14 : 0.075;
    pool.scale.setScalar(1 + 0.085 * Math.sin(t * 4.1));
    const color = tint(q.owner);
    lights.color.setHex(color);
    pool.material.color.setHex(color);
    cone.material.color.setHex(color);
    zone.material.color.setHex(q.contested ? amber : color);
    zone.material.opacity = q.contested ? 0.72 + 0.23 * Math.sin(7 * t) : 0.72;
  };
}

function makePad(parent, team) {
  const root = group(parent),
    color = tint(team);
  const outer = ring(root, 1, 0.032, color, 0.052, 0.8);
  const inner = ring(root, 1, 0.014, color, 0.052, 0.42);
  const stands = group(root);
  for (const s of sides) {
    const post = group(stands, 0.925 * s, 0, 0);
    const rack = group(post);
    cube(rack, 0, 0.1, 0, 0.57, 0.19, 0.49, alloy);
    cube(rack, 0, 0.53, 0, 0.25, 0.83, 0.31, finish("oxide", shell, 0.8));
    cube(rack, 0, 0.72, 0, 0.29, 0.32, 0.32, rubber);
    cube(rack, 0, 1.08, 0, 0.19, 0.22, 0.19, basic(color), false);
    lamp(rack, 0, 1.21, 0, color, 0.68);
    tube(rack, 0, 1.23, 0, 0.155, 0.046, alloy, 8);
    for (const end of sides)
      sign(
        rack,
        "AF / " + (team > 0 ? "01" : "02"),
        0,
        0.722,
        end * 0.178,
        0.55,
        0.18,
        end > 0 ? 0 : Math.PI,
        team > 0 ? "#194950" : "#883b29",
      );
    batchScenery(rack);
  }
  return (pos, radius, t, held = false) => {
    root.visible = !!pos;
    if (!pos) return;
    root.position.set(pos.x, surfaceHeight(pos.x, pos.z), pos.z);
    outer.scale.setScalar(radius);
    inner.scale.setScalar(
      (0.82 + 0.04 * Math.sin(t * (held ? 6 : 2.3))) * radius,
    );
    inner.material.opacity = held ? 0.95 : 0.43;
    for (const post of stands.children)
      post.position.x = Math.sign(post.position.x) * 0.925 * radius;
  };
}

function caseShell(root) {
  cube(root, 0, 0.195, 0, 0.63, 0.35, 0.384, rubber);
  cube(root, 0, 0.27, 0, 0.635, 0.13, 0.39, yellow);
  cube(root, 0, 0.38, 0, 0.64, 0.068, 0.398, alloy);
  cube(root, 0, 0.414, 0, 0.465, 0.023, 0.32, yellow);
  for (const s of sides) {
    cube(root, 0.26 * s, 0.213, 0, 0.076, 0.425, 0.427, alloy);
    cube(root, 0.24 * s, 0.245, 0, 0.027, 0.388, 0.438, shell);
    cube(root, 0.085 * s, 0.47, 0, 0.027, 0.082, 0.036, rubber);
    for (const b of sides) {
      cube(root, 0.156 * s, 0.27, 0.207 * b, 0.066, 0.129, 0.029, rubber);
      cube(root, 0.156 * s, 0.3, 0.225 * b, 0.052, 0.04, 0.016, shell);
      cube(root, 0.32 * s, 0.2, 0.13 * b, 0.028, 0.26, 0.05, yellow);
    }
  }
  cube(root, 0, 0.523, 0, 0.201, 0.038, 0.039, alloy);
}

function cases(parent) {
  const maximum = 2 * Math.max(...SIZES) + 6;
  function batch(geometry, material, limit) {
    const batch = new T.InstancedMesh(geometry, material, limit);
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(batch);
    return batch;
  }
  const packet = batch(
    casting(caseShell),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.57,
      metalness: 0.29,
    }),
    2 * maximum,
  );
  packet.receiveShadow = packet.castShadow = true;
  const glow = batch(
    new T.RingGeometry(0.625, 0.713, 36),
    basic(amber, 0.81),
    maximum,
  );
  const arrow = batch(new T.OctahedronGeometry(0.117), basic(amber), maximum);
  const indicator = batch(
    new T.BoxGeometry(0.18, 0.042, 0.409),
    basic(amber),
    maximum,
  );
  const point = new T.Object3D();
  function set(mesh, x, y, z, pitch, yaw, scale) {
    point.position.set(x, y, z);
    point.rotation.set(pitch, yaw, 0);
    point.scale.setScalar(scale);
    point.updateMatrix();
    mesh.setMatrixAt(mesh.count++, point.matrix);
  }
  const all = [packet, glow, arrow, indicator];
  return (g) => {
    for (const m of all) m.count = 0;
    for (const item of g.salvage.items) {
      if (distance(item, g.player) > 145) continue;
      const { x, y, z } = item;
      const scale =
        clamp((item.expires - g.time) * 3, 0, 1) * (item.count > 1 ? 1.2 : 1);
      const t = g.time * 4 + item.id;
      const yaw = 0.39 + item.id * 1.74;
      set(packet, x, y + 0.036, z, 0, yaw, scale);
      set(indicator, x, y + 0.036 + 0.259 * scale, z, 0, yaw, scale);
      set(glow, x, y + 0.061, z, -half, 0, scale * (1.16 + 0.11 * Math.sin(t)));
      set(arrow, x, y + 0.98 + 0.078 * Math.sin(t), z, 0, t * 0.5, scale);
    }
    for (const b of g.bots) {
      if (!b.alive || !b.haul || distance(g.player, b) > 82) continue;
      set(
        packet,
        b.x + 0.35 * Math.sin(b.yaw),
        b.y + 0.85 - b.duck + 0.023 * Math.cos(5 * b.walk),
        b.z + 0.35 * Math.cos(b.yaw),
        0,
        b.yaw,
        0.69,
      );
    }
    for (const m of all) m.instanceMatrix.needsUpdate = true;
  };
}

function buildStation(root, id, color) {
  const box = group(root);
  const led = basic(color);
  cube(box, 0, 0.18, 0, 0.74, 0.28, 0.52, finish("oxide", alloy, 0.5));
  cube(box, 0, 0.33, 0, 0.75, 0.06, 0.54, rubber);
  for (const s of sides) {
    cube(box, s * 0.28, 0.21, 0, 0.074, 0.41, 0.56, shell);
    cube(box, s * 0.28, 0.31, 0, 0.077, 0.044, 0.57, led, false);
    sign(
      box,
      { recon: "SCAN", medic: "AID", tech: "TECH", post: "FWD" }[id],
      0,
      0.2,
      0.27 * s,
      0.33,
      0.101,
      s === 1 ? 0 : Math.PI,
      "#12212d",
    );
    for (const n of sides) {
      beam(
        box,
        [s * 0.31, 0.28, n * 0.2],
        [s * 0.44, 0.05, n * 0.33],
        0.04,
        rubber,
      );
      tube(box, s * 0.44, 0.038, n * 0.33, 0.08, 0.05, alloy, 7);
    }
  }
  tube(box, 0, 0.39, 0, 0.23, 0.063, alloy, 12);
  if (id === "post") {
    // Telescopic link mast and directional aerial. The two struts fold
    // out with the case, leaving the ground passable.
    for (const s of sides) {
      beam(box, [s * 0.25, 0.39, -0.02], [0, 0.96, 0], 0.023, shell);
      cube(box, 0.205 * s, 0.496, 0, 0.111, 0.191, 0.294, rubber);
      for (let i = 0; i < 5; i++)
        cube(
          box,
          0.205 * s,
          0.436 + i * 0.032,
          0.147,
          0.09,
          0.019,
          0.021,
          alloy,
        );
      tube(box, 0.213 * s, 0.714, -0.124, 0.013, 0.36, shell, 7);
      tube(box, 0.213 * s, 0.95, -0.124, 0.007, 0.18, alloy, 7);
    }
    tube(box, 0, 0.686, 0, 0.065, 0.574, alloy, 10);
    for (let i = 0; i < 3; i++) {
      tube(box, 0, 0.995 + i * 0.226, 0, 0.05 - i * 0.01, 0.248, shell, 9);
      tube(box, 0, 1.078 + i * 0.226, 0, 0.06 - i * 0.01, 0.041, rubber, 9);
    }
    tube(box, 0, 1.563, 0, 0.044, 0.048, led, 9);
  } else if (id === "tech") {
    for (const s of sides) {
      tube(box, 0.153 * s, 0.61, 0, 0.103, 0.41, yellow, 12);
      for (const y of [0.46, 0.57, 0.68, 0.79])
        tube(box, 0.153 * s, y, 0, 0.121, 0.062, alloy, 12);
      tube(box, 0.153 * s, 0.847, 0, 0.097, 0.054, led, 12);
    }
  } else {
    const top = id === "recon" ? 1.6 : 0.72;
    tube(box, 0, (0.41 + top) * 0.5, 0, 0.042, top - 0.41, alloy, 10);
    if (id === "medic") {
      cube(box, 0, top, 0, 0.42, 0.129, 0.108, led, false);
      cube(box, 0, top, 0, 0.129, 0.42, 0.112, led, false);
    } else {
      tube(box, 0, 0.99, 0, 0.063, 0.2, shell, 10);
      tube(box, 0, 1.12, 0, 0.05, 0.06, led, 10);
    }
  }
  batchScenery(box);
  const spinner = group(root, 0, 1.6);
  if (id === "post") {
    beam(spinner, [0, 0, 0.29], [0, 0, -0.31], 0.021, alloy);
    for (let i = 0; i < 5; i++) {
      const length = 0.34 - 0.049 * i;
      beam(
        spinner,
        [-length, 0, 0.245 - i * 0.123],
        [length, 0, 0.245 - i * 0.123],
        0.014,
        i ? alloy : led,
      );
    }
    batchScenery(spinner);
  } else if (id === "recon") {
    cube(spinner, 0, 0, 0, 0.68, 0.14, 0.11, alloy);
    cube(spinner, 0, 0, -0.064, 0.62, 0.056, 0.021, led, false);
    cube(spinner, 0, 0, 0.064, 0.62, 0.056, 0.021, led, false);
  }
  const flare = lamp(
    root,
    0,
    id === "recon" ? 1.74 : id === "post" ? 1.56 : id === "tech" ? 0.83 : 0.716,
    0,
    color,
    0.74,
  );
  return { spinner, flare };
}

function field(parent) {
  const root = group(parent);
  const colors = { medic: blue, tech: amber, recon: cobalt, post: 0xcebeff };
  const models = Object.fromEntries(
    Object.entries(colors).map(([id, color]) => {
      const base = group(root);
      return [id, { base, ...buildStation(base, id, color) }];
    }),
  );
  const radius = ring(root, 1, 0.008, blue, 0.058);
  const wave = ring(root, 1, 0.022, blue, 0.066);
  return (g, at) => {
    root.visible = !!at;
    if (!at) return;
    const def = KITS[at.id];
    const t = g.time - at.placed;
    const post = at.id === "post";
    const f = post
      ? (t % 2.6) / 2.6
      : clamp((g.time - at.last) / def.interval, 0, 1);
    const color = at.jammed ? red : colors[at.id];
    root.position.set(at.x, at.y, at.z);
    for (const [id, model] of Object.entries(models))
      model.base.visible = id === at.id;
    const model = models[at.id];
    model.base.scale.y = 0.24 + 0.76 * clamp(t * 4.8, 0, 1);
    model.spinner.rotation.y = post ? at.yaw : t * 3.7;
    model.flare.scale.setScalar(0.72 + 0.57 * (1 - f));
    model.flare.visible = !at.jammed;
    radius.visible = at.id !== "recon";
    radius.scale.setScalar(def.radius);
    radius.material.color.setHex(color);
    radius.material.opacity = 0.34;
    wave.visible = f < 1;
    wave.material.color.setHex(color);
    wave.material.opacity = (1 - f) * 0.46;
    wave.scale.setScalar(0.45 + f * def.radius);
  };
}

function courier(scene, frame, fan) {
  const root = group(scene);
  const ship = group(root),
    body = group(ship);
  metal(body, frame);
  const cargo = group(body);
  cube(cargo, 0, -0.51, 0, 0.9, 0.28, 1.21, 0x2f544f);
  for (const k of sides) {
    cube(cargo, 0.32 * k, -0.522, 0, 0.083, 0.33, 1.24, 0xcea85d);
    cube(cargo, 0, -0.56, 0.627 * k, 0.47, 0.038, 0.027, 0x76fff5, false);
    sign(
      cargo,
      "S-07",
      0,
      -0.45,
      0.631 * k,
      0.38,
      0.107,
      k === 1 ? 0 : Math.PI,
      "#143e42",
      "#92f2d1",
    );
  }
  batchScenery(cargo, null, true);
  const wheels = [];
  for (const k of sides)
    for (const j of sides) {
      const rotor = metal(body, fan);
      rotor.position.set(k * 0.84, 0.249, j * 0.635);
      rotor.castShadow = false;
      wheels.push(rotor);
    }
  const lens = lamp(ship, 0, -0.71, 0, 0x69ffe0, 0.9);
  const disc = ring(root, RADIO.supply.radius, 0.115, blue, 0.065, 0.7);
  const ping = ring(root, 0.85, 0.036, cobalt, 0.081, 0.6);
  const cone = new T.Mesh(
    new T.CylinderGeometry(0.3, 1.75, 3.38, 24, 1, true),
    basic(blue, 0.077),
  );
  cone.position.y = 1.72;
  root.add(cone);
  const trail = new T.Mesh(
    new T.CylinderGeometry(0.044, 0.068, 2.8, 8),
    basic(0xffce7a, 0.8),
  );
  return { root, trail, ship, body, wheels, lens, disc, ping, cone };
}

function dispatchView(scene, frame, fan) {
  const smoke = group(scene);
  const { root, trail, ship, body, wheels, lens, disc, ping, cone } = courier(
    scene,
    frame,
    fan,
  );
  const signals = Array.from({ length: 5 }, () => {
    const flare = group(smoke);
    flare.add(trail.clone());
    lamp(flare, 0, -1.31, 0, 0xffc98c, 0.71);
    return flare;
  });
  return (g) => {
    const f = g.phase === "active" && g.radio?.flight;
    smoke.visible = f?.kind === "screen";
    root.visible = f?.kind === "supply";
    if (!root.visible && !smoke.visible) return;
    const t = g.time - f.arrival;
    if (smoke.visible) {
      for (let i = 0; i < signals.length; i++) {
        const m = signals[i],
          site = f.sites[i],
          left = i * 0.21 - t;
        m.visible = !!site && left >= 0 && left < 1.45;
        if (m.visible)
          m.position.set(site.x, site.y + 1.32 + left * 29, site.z);
      }
      return;
    }
    const leaving = Math.max(0, g.time - f.end);
    const descent = Math.max(0, -t);
    const service = f.arrived && !leaving;
    root.position.set(f.x, f.y, f.z);
    ship.position.y =
      4.12 +
      descent * descent * 1.53 +
      leaving * leaving * 11.1 +
      0.074 * Math.sin(g.time * 2.03);
    body.rotation.set(
      0.038 * Math.sin(t * 1.8),
      0.15 * t,
      0.032 * Math.cos(t * 2.5),
    );
    for (let i = 0; i < wheels.length; i++)
      wheels[i].rotation.y = (i % 2 === 0 ? 1 : -1) * g.time * 48;
    disc.visible = cone.visible = service;
    disc.material.opacity = 0.55 + 0.18 * Math.cos(3 * t);
    ping.visible = !leaving;
    ping.scale.setScalar(service ? 1 + 2 * ((t % 2) / 2) : 0.85 + descent);
    ping.material.opacity = service ? 0.8 - 0.4 * (t % 2) : 0.72;
    lens.scale.setScalar(service ? 0.8 + 0.34 * Math.sin(t * 7) : 1.4);
  };
}

export function operationView(scene) {
  const flights = group(scene),
    cargo = group(scene),
    ports = group(scene),
    kits = group(scene);
  const frame = casting(carrierFrame),
    fan = rotors();
  const drones = ["W", "M", "E"].map((letter) =>
    makeCarrier(flights, frame, fan, letter),
  );
  const relays = drones.map(() => relayView(flights));
  const pads = Array.from({ length: 6 }, (_, i) =>
    makePad(ports, i % 2 ? -1 : 1),
  );
  const updateCases = cases(cargo);
  const updateField = field(kits);
  const dispatch = dispatchView(scene, frame, fan);
  const run = runView(scene);
  flights.visible = cargo.visible = ports.visible = kits.visible = false;
  return (g) => {
    const active = g.phase === "active";
    dispatch(g);
    run(g);
    flights.visible = active && !!g.escort;
    cargo.visible = active && !!g.salvage;
    ports.visible = flights.visible || cargo.visible;
    kits.visible = active && !!g.field.station;
    if (kits.visible) updateField(g, g.field.station);
    if (!ports.visible) return;
    for (let i = 0; i < 3; i++) {
      const q = g.escort?.lanes[g.teamSize > 6 ? i : i === 1 ? 0 : -1];
      if (flights.visible) {
        drones[i](g, q);
        relays[i](g, q);
      }
      for (let n = 0; n < 2; n++) {
        const team = n ? -1 : 1;
        const index = i * 2 + n;
        const d = q
          ? { x: flightX(q.lane, -q.span * team), z: -q.span * team }
          : g.salvage?.depots[index];
        pads[index](
          d,
          q ? 2.85 : d?.radius,
          g.time,
          d && g.player.haul && d.team === 1,
        );
      }
    }
    if (cargo.visible) updateCases(g);
  };
}
