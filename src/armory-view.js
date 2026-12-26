// Small optional fittings built in model space, not HUD overlays. They are
// shared with the turntable and never replace the original livery materials.
import { applyFinish, canvasMap, srgb } from "./art.js?rev=20261226-r1";
import { BUILDS, profile } from "./gunplay.js?rev=20261226-r1";
import { rng } from "./core.js?rev=20261226-r1";

const T = window.THREE;

// A narrow rolled edge catches the low sun. Batch the fixed details by
// finish rather than submitting a box per latch, strap and raised rib.
function formedParts() {
  const batches = new Map();
  const template = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = new T.Vector3(),
    n = new T.Vector3();
  const { position, normal } = template.attributes;
  function block(size, at, mat, fillet = 0.0022) {
    if (!batches.has(mat))
      batches.set(mat, { xyz: [], normals: [], uv: [], indices: [] });
    const batch = batches.get(mat);
    const start = batch.xyz.length / 3;
    const r = Math.min(fillet, 0.4 * Math.min(...size));
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.set(
        Math.round(p.x * 2),
        Math.round(p.y * 2),
        Math.round(p.z * 2),
      ).normalize();
      for (let j = 0; j < 3; j++) {
        const sign = Math.sign(p.getComponent(j));
        p.setComponent(
          j,
          at[j] + sign * (size[j] * 0.5 - r) + n.getComponent(j) * r,
        );
      }
      batch.xyz.push(p.x, p.y, p.z);
      batch.normals.push(n.x, n.y, n.z);
      const scale = mat.name === "rubber" ? 4.8 : 3.9;
      batch.uv.push(
        (normal.getX(i) ? p.z : p.x) * scale,
        (normal.getY(i) ? p.z : p.y) * scale,
      );
    }
    for (const index of template.index.array) batch.indices.push(start + index);
  }
  function attach(root) {
    for (const [mat, b] of batches) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(b.xyz, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(b.normals, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(b.uv, 2));
      g.setIndex(b.indices);
      const part = new T.Mesh(g, mat);
      part.receiveShadow = true;
      root.add(part);
    }
  }
  return { block, attach };
}

function trim(root, slot, build) {
  const compact = slot === 1,
    pistol = slot === 4,
    pump = slot === 2;
  const body = new T.Group();
  body.name = "package" + build;
  body.visible = false;
  root.add(body);
  const fast = build === 1;
  const accent = BUILDS[build].color;
  const { block, attach } = formedParts();
  const ink = new T.MeshStandardMaterial({
    color: srgb(accent),
    emissive: srgb(accent),
    emissiveIntensity: 0.053,
    metalness: 0.32,
    roughness: 0.54,
  });
  const shell = new T.MeshStandardMaterial({
    name: "alloy",
    color: srgb(fast ? 0x49473e : 0x464f52),
    metalness: 0.62,
    roughness: 0.46,
  });
  const packing = new T.MeshStandardMaterial({
    name: "rubber",
    color: srgb(0x282d2e),
    roughness: 0.77,
  });
  applyFinish(shell, "patina", 0.29, false);
  applyFinish(packing, "hide", 0.33, false);
  const x = pistol ? -0.027 : -0.041;
  const z = pistol
    ? -0.119
    : pump
      ? -0.101
      : slot === 3
        ? -0.163
        : compact
          ? -0.123
          : -0.17;
  const h = pistol ? -0.034 : pump ? 0.005 : 0.006;
  const depth = pistol ? 0.058 : fast ? 0.081 : 0.126;
  const height = pistol ? 0.021 : fast ? 0.028 : 0.034;
  // Raised side panel, two latches, recessed enamel inset.
  block([0.012, height + 0.005, depth], [x, h, z], packing);
  block([0.013, height, depth - 0.004], [x - 0.002, h, z], shell);
  for (const s of [-1, 1]) {
    block(
      [0.012, height * 0.71, 0.008],
      [x - 0.005, h, z + s * (depth * 0.5 - 0.009)],
      ink,
    );
  }
  const badge = canvasMap(384, 96, (c) => {
    c.fillStyle = "#242b2a";
    c.fillRect(0, 0, 384, 96);
    c.fillStyle = "#" + accent.toString(16);
    c.font = "900 italic 62px Arial";
    c.fillText(fast ? "R  /  07" : "A  /  12", 18, 71);
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.moveTo(242 + k * 31, 76);
      c.lineTo(266 + k * 31, 18);
      c.lineTo(283 + k * 31, 18);
      c.lineTo(259 + k * 31, 76);
      c.fill();
    }
  });
  badge.encoding = T.sRGBEncoding;
  const label = new T.Mesh(
    new T.PlaneGeometry(depth * 0.59, height * 0.65),
    new T.MeshStandardMaterial({ map: badge, roughness: 0.63 }),
  );
  label.rotation.y = -Math.PI / 2;
  label.position.set(x - 0.0086, h, z);
  body.add(label);
  if (!pistol) {
    const tail = compact ? 0.245 : 0.296;
    const width = compact ? 0.062 : 0.08;
    // Low-profile strap for Rush, a broader cheek pad for Anchor.
    if (!fast) {
      block([width, 0.021, 0.105], [0, 0.024, tail], packing, 0.007);
      block([width + 0.002, 0.014, 0.101], [0, 0.028, tail], shell, 0.005);
      for (let k = -4; k <= 4; k++)
        block(
          [0.005, 0.0028, 0.092],
          [k * 0.0076, 0.0346, tail],
          packing,
          0.001,
        );
    }
    for (const sign of [-1, 1])
      block(
        [width + 0.003, fast ? 0.039 : 0.024, 0.009],
        [0, fast ? 0.01 : 0.022, tail + sign * 0.031],
        ink,
      );
    // The M12's isolated rear posts sit 27 mm off-axis. The wider optic
    // mounts would leave these inserts floating beside the receiver.
    for (const s of [-1, 1]) {
      const rx = pump ? 0.027 : compact ? 0.035 : 0.041;
      const ry = pump ? 0.05 : compact ? 0.069 : slot === 3 ? 0.021 : 0.078;
      const rz = pump ? 0.1166 : compact ? 0.037 : slot === 3 ? 0.144 : 0.055;
      block([0.003, 0.005, 0.003], [s * rx, ry, rz], ink);
    }
  } else {
    for (const s of [-1, 1])
      block([0.004, 0.011, 0.007], [0.023 * s, 0.03, 0.053], ink);
  }
  attach(body);
}

// Local to the authored barrel, shared between the turntable and the
// current firing pose. A sleeve moves both the smoke and the last glint.
const tips = [-0.565, -0.403, -0.619, -0.795, -0.172, -0.47];
export function muzzle(i, build) {
  return tips[i] - profile(i, build).extension;
}

let wrap;
function sleeve(body, i) {
  if (!wrap) {
    wrap = canvasMap(768, 192, (c) => {
      c.fillStyle = "#31383c";
      c.fillRect(0, 0, 768, 192);
      for (let n = -196; n < 768; n += 10) {
        c.lineWidth = 3;
        c.strokeStyle = "#454a4b";
        c.beginPath();
        c.moveTo(n, 0);
        c.lineTo(n + 192, 192);
        c.stroke();
      }
      for (const x of [60, 444]) {
        c.fillStyle = "#232a30";
        c.fillRect(x, 64, 252, 60);
        c.fillStyle = "#bacad9";
        c.font = "bold 38px monospace";
        c.fillText("H / 38", x + 18, 106);
        for (let k = 0; k < 4; k++) c.fillRect(x + 176 + k * 15, 79, 8, 29);
      }
      for (const [y, h, color] of [
        [0, 24, "#1f2225"],
        [148, 44, "#1e2428"],
        [151, 5, "#859abe"],
        [15, 6, "#575a5b"],
        [178, 4, "#595d5d"],
      ]) {
        c.fillStyle = color;
        c.fillRect(0, y, 768, h);
      }
    });
    wrap.encoding = T.sRGBEncoding;
  }
  const r = i === 4 ? 0.021 : i === 2 ? 0.035 : 0.033;
  const length = tips[i] - muzzle(i, 3) + (i === 4 ? 0.004 : 0.023);
  const rings = [
    [0.38, 0],
    [0.91, 0],
    [1, 0.015],
    [1, 0.06],
    [0.95, 0.071],
    [0.95, 0.099],
    [1, 0.11],
    [1, 0.74],
    [0.95, 0.76],
    [0.96, 0.79],
    [1.02, 0.8],
    [1.02, 0.85],
    [0.94, 0.86],
    [0.94, 0.94],
    [1, 0.95],
    [1, 0.98],
    [0.89, 1],
    [0.45, 1],
    [0.42, 0.97],
    [0.42, 0.85],
    [0, 0.85],
  ];
  const shape = new T.LatheGeometry(
    rings.map(([a, b]) => new T.Vector2(a * r, b * length)),
    32,
  );
  const uv = shape.attributes.uv;
  for (let j = 0; j < uv.count; j++) uv.setY(j, rings[j % rings.length][1]);
  const skin = new T.MeshStandardMaterial({
    map: wrap,
    metalness: 0.54,
    roughness: 0.51,
  });
  const cover = new T.Mesh(shape, skin);
  cover.rotation.x = -Math.PI / 2;
  cover.rotation.y = 0.5 * Math.PI;
  cover.position.set(
    0,
    i === 4 ? 0.025 : i === 2 ? 0.003 : 0,
    muzzle(i, 3) + length,
  );
  cover.name = "package3";
  cover.visible = false;
  body.add(cover);
}
export function fittings(body, i) {
  if (i >= 5) return;
  trim(body, i, 1);
  trim(body, i, 2);
  sleeve(body, i);
}

export function showBuild(root, build) {
  for (let i = 1; i < BUILDS.length; i++) {
    const part = root.getObjectByName("package" + i);
    if (part) part.visible = build === i;
  }
}

// The authored S-82 ocular is closed. During cheek weld, keep the world
// already rendered behind it: a colourless depth disc clears the bore of
// foreground meshes only. There is no second scene render or aiming ray.
export function scopeWindow(root, height) {
  const radius = 0.045,
    plane = 0.221; // just in front of the 46 mm lens
  const iris = new T.Mesh(
    new T.CircleGeometry(radius, 64),
    new T.MeshBasicMaterial({ colorWrite: false }),
  );
  iris.renderOrder = -1;
  const shade = new T.Mesh(
    new T.RingGeometry(0.049, 0.95, 64),
    new T.MeshBasicMaterial({
      color: srgb(0x02080a),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  shade.renderOrder = 4;
  iris.position.set(0, height, plane);
  shade.position.copy(iris.position);
  iris.visible = shade.visible = false;
  root.add(iris, shade);
  const eye = new T.Vector3();
  const ease = T.MathUtils.smoothstep;
  return {
    // Match the HUD scope diameter (81% of the shorter screen dimension).
    depth(camera) {
      return (
        plane +
        (radius * camera.projectionMatrix.elements[5]) /
          (0.81 * Math.min(1, camera.aspect))
      );
    },
    update(active) {
      iris.visible = shade.visible = false;
      if (!active) return;
      // Follow the actual outgoing mesh on a quick switch. Its ADS timer
      // has already reset even though the optic is still in front of us.
      eye
        .copy(iris.position)
        .applyQuaternion(root.quaternion)
        .add(root.position);
      const open = 1 - ease(Math.hypot(eye.x, eye.y), 0.04, 0.104);
      if (open <= 0 || eye.z >= 0) return;
      iris.visible = true;
      iris.scale.setScalar(open);
      const dim = open * ease(eye.z, -0.196, -0.102);
      shade.material.opacity = dim;
      shade.visible = dim > 0;
    },
  };
}

// A single texture contains the illuminated core, asymmetrical flame lobes
// and a few incandescent flecks. Rotate per shot rather than re-drawing it.
let flash;
export function flashAtlas() {
  if (flash) return flash;
  flash = canvasMap(256, 256, (c) => {
    const random = rng(2601);
    c.translate(128, 128);
    c.globalCompositeOperation = "lighter";
    function bloom(x, y, size, rx, ry, tint) {
      c.save();
      c.scale(rx, ry);
      const g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, "rgba(255,255,240," + tint + ")");
      g.addColorStop(0.19, "rgba(255,221,146," + tint * 0.82 + ")");
      g.addColorStop(0.48, "rgba(255,124,38," + tint * 0.43 + ")");
      g.addColorStop(0.77, "rgba(236,70,22," + tint * 0.08 + ")");
      g.addColorStop(1, "rgba(233,60,12,0)");
      c.fillStyle = g;
      c.fillRect(x - size, y - size, size * 2, size * 2);
      c.restore();
    }
    bloom(0, 0, 124, 1, 1, 0.41);
    for (let i = 0; i < 11; i++) {
      c.rotate(0.4 + random() * 0.36);
      bloom(10, 0, 20 + random() * 35, 1.81, 0.24 + random() * 0.37, 0.62);
    }
    bloom(0, 0, 43, 1, 1, 0.98);
    for (let i = 0; i < 43; i++) {
      c.rotate(random() * 3);
      bloom(41 + random() * 56, 0, 1 + random() * 6, 1, 0.37, 0.65);
    }
  });
  flash.encoding = T.sRGBEncoding;
  return flash;
}

// In-hand props are close to the camera. Keep a separate, inexpensive
// silhouette for the tumbling object once it leaves the hand.
function canister(screen) {
  const item = new T.Group();
  const tint = screen ? "#56d2de" : "#ebb14e";
  const map = canvasMap(1024, 512, (c) => {
    const random = rng(screen ? 187 : 562);
    c.fillStyle = screen ? "#637477" : "#384132";
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 8700; i++) {
      c.fillStyle = i % 2 ? "#cdd0b21a" : "#1216102c";
      c.fillRect(random() * 1024, random() * 512, random() * 4, random() * 3);
    }
    for (const y of [18, 62, 390, 411, 476]) {
      c.fillStyle = "#141b1d73";
      c.fillRect(0, y, 1024, 5);
      c.fillStyle = "#f3f7e520";
      c.fillRect(0, y + 5, 1024, 3);
    }
    c.fillStyle = tint;
    c.fillRect(0, 104, 1024, screen ? 46 : 18);
    c.fillRect(0, 165, 1024, 4);
    c.fillRect(0, 352, 1024, 7);
    c.textAlign = "center";
    for (const x of [128, 384, 640, 896]) {
      c.fillStyle = screen ? "#09242a" : "#20241c";
      c.fillRect(x - 115, 194, 230, 133);
      c.fillStyle = tint;
      c.font = "900 70px Arial";
      c.fillText(screen ? "S-12" : "F-07", x, 261);
      c.font = "bold 32px monospace";
      c.fillText(screen ? "AF / SMOKE" : "AF / FRAG", x, 309);
      for (let j = 0; j < 30; j++)
        c.fillRect(x - 105 + j * 7, 368, 1 + 4 * random(), 14 + 3 * random());
      for (let i = -3; i < 4; i++) {
        c.beginPath();
        c.moveTo(x + i * 29 - 5, 467);
        c.lineTo(x + i * 29 + 9, 427);
        c.lineTo(x + i * 29 + 20, 427);
        c.lineTo(x + i * 29 + 6, 467);
        c.fill();
      }
    }
    for (let i = 0; i < 190; i++) {
      const a = random() * 1024,
        b = random() * 512;
      c.fillStyle = "#101f1d4b";
      c.fillRect(a, b, random() * 12, random() * 3);
    }
  });
  map.encoding = T.sRGBEncoding;
  const polymer = new T.MeshStandardMaterial({
    color: srgb(0x242c2d),
    metalness: 0.38,
    roughness: 0.62,
  });
  const alloy = new T.MeshStandardMaterial({
    color: srgb(0x76817c),
    metalness: 0.77,
    roughness: 0.42,
  });
  const trim = new T.MeshStandardMaterial({
    color: srgb(screen ? 0x69dae6 : 0xedb757),
    metalness: 0.24,
    roughness: 0.5,
  });
  function part(geometry, material, x, y, z, tilt = 0) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.z = tilt;
    item.add(m);
    return m;
  }
  const r = screen ? 0.069 : 0.077;
  const top = screen ? 0.108 : 0.074;
  const bottom = screen ? -0.114 : -0.085;
  const body = part(
    new T.CylinderGeometry(r, r, top - bottom, 36),
    new T.MeshStandardMaterial({
      map,
      metalness: 0.27,
      roughness: 0.72,
    }),
    0,
    (top + bottom) / 2,
    0,
  );
  body.rotation.y = Math.PI * 0.2;
  const rim = (radius, h, y, material) =>
    part(new T.CylinderGeometry(radius, radius, h, 32), material, 0, y, 0);
  rim(r + 0.002, 0.019, bottom, polymer);
  rim(r + 0.003, 0.005, bottom + 0.011, alloy);
  rim(r + 0.002, 0.009, top, polymer);
  part(new T.CylinderGeometry(0.049, r, 0.028, 32), alloy, 0, top + 0.016, 0);
  rim(0.053, 0.012, top + 0.03, polymer);
  rim(0.048, 0.006, top + 0.038, trim);
  rim(0.044, 0.02, top + 0.05, polymer);
  // Raised ridges on the cap are real geometry so specular glints move
  // with the player's hand, even on the low graphics tier.
  const ridges = new T.InstancedMesh(
    new T.BoxGeometry(0.005, 0.012, 0.006),
    alloy,
    24,
  );
  const placement = new T.Matrix4();
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12;
    placement.makeRotationY(angle);
    placement.setPosition(
      0.044 * Math.sin(angle),
      top + 0.05,
      0.044 * Math.cos(angle),
    );
    ridges.setMatrixAt(i, placement);
  }
  item.add(ridges);
  part(new T.BoxGeometry(0.069, 0.029, 0.038), polymer, -0.006, top + 0.073, 0);
  part(new T.BoxGeometry(0.079, 0.008, 0.031), alloy, 0.009, top + 0.088, 0);
  part(
    new T.BoxGeometry(0.008, 0.096, 0.031),
    alloy,
    0.066,
    top + 0.043,
    0,
    0.41,
  );
  part(
    new T.BoxGeometry(0.012, 0.126, 0.031),
    polymer,
    0.085,
    top - 0.061,
    0,
    0.045,
  );
  part(
    new T.CylinderGeometry(0.009, 0.009, 0.045, 12),
    alloy,
    -0.026,
    top + 0.072,
    0.002,
  ).rotation.x = 1.57;
  part(
    new T.TorusGeometry(0.029, 0.0026, 8, 32),
    alloy,
    -0.035,
    top + 0.049,
    0.049,
  ).rotation.y = -0.53;
  item.scale.setScalar(0.55);
  item.position.set(-0.003, -0.005, 0);
  item.rotation.set(0.169, -0.18, -0.39);
  return item;
}

// Only the exposed feed tray needs geometry. A spent magazine comes out
// empty; the replacement's jacket catches light between two rolled lips.
export function feedTray(mag, index) {
  const pistol = index === 4,
    short = pistol || index === 1;
  const r = short ? 0.0048 : 0.0059,
    length = short ? 0.029 : index === 3 ? 0.068 : 0.057;
  const tray = new T.Group();
  tray.position.set(0, pistol ? 0.134 : 0.021, pistol ? -0.03 : 0.004);
  tray.rotation.x = -Math.PI / 2 + (pistol ? -0.22 : 0.18);
  tray.visible = false;
  mag.add(tray);
  const { block, attach } = formedParts();
  const steel = new T.MeshStandardMaterial({
    color: srgb(0x384046),
    roughness: 0.33,
    metalness: 0.65,
  });
  const width = pistol ? 0.03 : 0.036,
    depth = pistol ? 0.034 : index === 1 ? 0.041 : 0.075;
  block([width, depth, 0.002], [0, 0, -r * 0.55], steel, 0.0007);
  for (const s of [-1, 1]) {
    block(
      [0.004, depth * 0.76, 0.009],
      [s * (width * 0.5 - 0.002), -depth * 0.116, 0],
      steel,
      0.0012,
    );
    block(
      [0.008, depth * 0.51, 0.003],
      [s * (width * 0.5 - 0.004), -depth * 0.218, 0.003],
      steel,
      0.0009,
    );
  }
  attach(tray);
  const profile = [
    [0, 0],
    [r, 0],
    [r, 0.043],
    [r * 0.84, 0.054],
    [r * 0.84, 0.077],
    [r, 0.085],
    [r, 0.63],
    [r * 0.71, 0.705],
    [r * 0.71, 0.774],
    [r * 0.64, 0.778],
    [r * 0.62, 0.84],
    [r * 0.43, 0.948],
    [r * 0.18, 0.995],
    [0, 1],
  ].map(([x, y]) => new T.Vector2(x, (y - 0.5) * length));
  const geometry = new T.LatheGeometry(profile, 14);
  const brass = srgb(0xe2b960),
    copper = srgb(0xbd6736),
    colors = [];
  for (let k = 0; k < geometry.attributes.position.count; k++) {
    const tint = k % profile.length < 9 ? brass : copper;
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const round = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.73,
      roughness: 0.3,
    }),
  );
  round.position.x = -r * 0.68;
  tray.add(round);
  return { tray, round };
}

function cartridge() {
  const map = canvasMap(256, 256, (c) => {
    c.fillStyle = "#ac3624";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) {
      c.fillStyle = "#70130950";
      c.fillRect(i * 4, 0, 1.4, 256);
    }
    c.fillStyle = "#431b16";
    for (const y of [9, 17, 185, 193]) c.fillRect(0, y, 256, 4);
    c.textAlign = "center";
    for (let i = 0; i < 3; i++) {
      const x = 43 + 85 * i;
      c.fillStyle = "#f0c082";
      c.font = "900 61px Arial";
      c.fillText("12", x, 105);
      c.fillStyle = "#421810";
      c.font = "bold 29px Arial";
      c.fillText("AF", x, 137);
      c.fillRect(x - 18, 145, 36, 5);
    }
  });
  map.encoding = T.sRGBEncoding;
  const body = new T.CylinderGeometry(0.011, 0.011, 0.067, 24);
  const { normal, uv } = body.attributes;
  for (let i = 0; i < normal.count; i++)
    if (normal.getY(i)) uv.setXY(i, 0.09, 0.84);
  const shell = new T.Mesh(
    body,
    new T.MeshStandardMaterial({ map, roughness: 0.53 }),
  );
  // Seat, inset primer and rolled brass rim, in one draw.
  const profile = [
    [0, -35.9],
    [2.9, -35.9],
    [3.25, -35.6],
    [3.5, -35.6],
    [3.8, -36],
    [10.8, -36],
    [11.9, -35.4],
    [11.9, -34],
    [11.2, -33.5],
    [11.2, -22.5],
    [11, -22],
  ].map(([r, y]) => new T.Vector2(r * 0.001, y * 0.001));
  const brass = new T.LatheGeometry(profile, 24);
  const color = [],
    metal = srgb(0xd4a157),
    primer = srgb(0xb7b9ac),
    inset = srgb(0x413126);
  for (let i = 0; i < brass.attributes.position.count; i++) {
    const ring = i % profile.length;
    const tint = ring < 2 ? primer : ring < 4 ? inset : metal;
    color.push(tint.r, tint.g, tint.b);
  }
  brass.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  shell.add(
    new T.Mesh(
      brass,
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.74,
        roughness: 0.32,
      }),
    ),
  );
  return shell;
}

export function propsFor(left) {
  const frag = canister(false),
    smoke = canister(true);
  left.add(frag, smoke);
  const shell = cartridge();
  left.add(shell);
  shell.rotation.x = -1.29;
  shell.position.set(0.027, -0.003, -0.021);
  return (prepare, loading) => {
    smoke.visible = !!prepare?.smoke;
    frag.visible = !!prepare && !prepare.smoke;
    shell.visible = !!loading;
  };
}
