import { canvasMap, rainfall, srgb } from "./art.js?rev=20261226-r1";
import { clamp } from "./core.js?rev=20261226-r1";
import { clothNormals } from "./fabric.js?rev=20261226-r1";

const T = globalThis.THREE;
const smooth = T.MathUtils.smoothstep;
const cells = 13,
  steps = 6,
  span = cells * steps;
const section = [
  0, 0.026, 0.071, 0.135, 0.23, 0.35, 0.49, 0.63, 0.76, 0.87, 0.95, 1,
].map((v) => ({
  v,
  camber: Math.sin(Math.PI * v),
  thickness:
    Math.sqrt(1 - v) * (0.63 + Math.sin(Math.PI * Math.pow(v, 0.62)) * 0.69),
}));
const chord = section.length,
  layer = (span + 1) * chord;
const anchors = [2, 9];
// Each half of the 13-cell wing has seven ribs, counted in from its tip.
const branches = [
  [0, 1],
  [2, 3],
  [4, 5, 6],
];
let cloth;

function sailcloth() {
  const map = canvasMap(2048, 1024, (c, w, h) => {
    c.fillStyle = "#153c49";
    c.fillRect(0, 0, w, h);
    const cell = w / cells;
    for (const side of [-1, 1]) {
      c.save();
      if (side < 0) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.scale(cell, h);
      const panel = (color, edge) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, 1);
        c.lineTo(edge, 1);
        c.lineTo(edge - 0.91, 0.56);
        c.lineTo(edge, 0);
        c.fill();
      };
      panel("#f1e3bf", 4.38);
      panel("#ef762b", 3.24);
      panel("#153c49", 1.87);
      panel("#ef762b", 1.26);
      c.restore();
    }
    c.save();
    c.translate(w / 2, h / 2);
    c.transform(1, 0, -0.19, 1, 0, 0);
    c.fillStyle = "#f2e4bf";
    const glyph = new Path2D(
      "M -360 193 L -240 -193 H -97 L 17 193 H -93 L -113 121 H -232 L -253 193 Z M -175 -83 L -208 31 H -140 Z M 41 193 V -193 H 331 V -101 H 150 V -37 H 287 V 57 H 150 V 193 Z",
    );
    c.fill(glyph, "evenodd");
    c.fillStyle = "#ef762b";
    c.fillRect(189, 107, 96, 86);
    c.restore();
    for (let i = 0; i < cells; i++) {
      const x = i * cell,
        g = c.createLinearGradient(x, 0, x + cell, 0);
      for (const [u, v] of [
        [0, "#00162499"],
        [0.1, "#10282d34"],
        [0.43, "#e0feff1e"],
        [0.73, "#1f404b00"],
        [1, "#00142474"],
      ])
        g.addColorStop(u, v);
      c.fillStyle = g;
      c.fillRect(x, 0, cell, h);
      c.fillStyle = "#1226328b";
      c.fillRect(x - 3, 0, 6, h);
      c.fillStyle = "#fff5ca82";
      for (let y = 0; y < h; y += 9)
        for (const d of [-6, 5]) c.fillRect(x + d, y, 1.6, 5);
    }
    for (const y of [0, h - 34]) {
      c.fillStyle = "#0a222b";
      c.fillRect(0, y, w, 34);
      c.fillStyle = "#ff9634";
      c.fillRect(0, y + 12, w, 10);
      c.fillStyle = "#ffe8c384";
      for (let x = 0; x < w; x += 10) c.fillRect(x, y + 27, 6, 2);
    }
    // Reinforcement patches coincide with the lower skin's line anchors.
    for (let i = 0; i <= cells; i++)
      for (const j of anchors) {
        c.save();
        c.translate(i * cell, (1 - section[j].v) * h);
        c.fillStyle = "#102833";
        c.beginPath();
        c.moveTo(-12, -19);
        c.lineTo(12, -19);
        c.lineTo(12, 15);
        c.lineTo(0, 24);
        c.lineTo(-12, 15);
        c.fill();
        c.fillStyle = "#e59144";
        c.fillRect(-8, -13, 16, 6);
        c.beginPath();
        c.arc(0, 4, 5, 0, 2 * Math.PI);
        c.strokeStyle = "#ecd9bb";
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    for (let x = 0; x < w; x += 6) {
      c.fillStyle = x % 30 ? "#d0f0ea0b" : "#d0f0ea1a";
      c.fillRect(x, 0, 1, h);
      c.fillStyle = x % 30 ? "#1a243418" : "#1a24342e";
      c.fillRect(0, x, w, 1);
    }
  });
  map.encoding = T.sRGBEncoding;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.27,
    roughness: 0.92,
  });
}

function wing() {
  // Upper and lower skins join along the trailing edge. Split the leading
  // edge and close the end cells with a darker, shared-position inner lining.
  const pos = new T.BufferAttribute(new Float32Array(layer * 6), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const uv = new T.BufferAttribute(new Float32Array(layer * 4), 2);
  const faces = [],
    lining = [];
  for (let i = 0; i <= span; i++) {
    for (let j = 0; j < chord; j++) {
      const a = i * chord + j,
        b = layer + a;
      uv.setXY(a, i / span, 1 - section[j].v);
      uv.setXY(b, i / span, section[j].v);
      if (i < span && j < chord - 1) {
        faces.push(a, a + 1, a + chord, a + chord, a + 1, a + chord + 1);
        faces.push(b, b + chord, b + 1, b + chord, b + chord + 1, b + 1);
      }
      if (i < span && j === 2)
        lining.push(a, b, a + chord, a + chord, b, b + chord);
      if ((!i || i === span) && j < chord - 1)
        lining.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = (index) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", pos);
    g.setIndex(index);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 5.3, 0), 5.6);
    return g;
  };
  const skin = geometry(faces);
  skin.setAttribute("uv", uv);
  skin.setAttribute(
    "normal",
    new T.BufferAttribute(new Float32Array(layer * 6), 3).setUsage(
      T.DynamicDrawUsage,
    ),
  );
  // Visited maps are cached, so reuse the same textile and texture on all of them.
  const hull = new T.Mesh(skin, (cloth ??= sailcloth()));
  hull.castShadow = true;
  const web = new T.Mesh(
    geometry(lining),
    new T.MeshBasicMaterial({ color: srgb(0x162630), side: T.DoubleSide }),
  );
  return { skin, pos, hull, web };
}

export function canopyView(scene) {
  const canopy = new T.Group();
  const { skin, pos, hull, web } = wing();
  const lines = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 5, 1, true),
    new T.MeshStandardMaterial({ roughness: 0.91 }),
    64,
  );
  lines.instanceMatrix.setUsage(T.DynamicDrawUsage);
  lines.frustumCulled = false;
  canopy.add(hull, web, lines);
  scene.add(canopy);

  const axis = new T.Vector3(),
    pole = new T.Object3D(),
    unfurl = new T.Matrix4(),
    knot = new T.Vector3(),
    point = new T.Vector3(),
    root = new T.Vector3(),
    fork = new T.Vector3(),
    end = new T.Vector3();
  const cord = srgb(0xb3aba0),
    strap = srgb(0x222c30),
    trim = srgb(0xe68b34),
    rib = srgb(0x31515c);
  function at(v, i) {
    return v.fromBufferAttribute(pos, i).applyQuaternion(hull.quaternion);
  }
  let n,
    primed = false;
  function tie(a, b, radius, color) {
    axis.subVectors(b, a);
    pole.position.lerpVectors(a, b, 0.5);
    pole.scale.set(radius, axis.length(), radius);
    pole.quaternion.setFromUnitVectors(T.Object3D.DefaultUp, axis.normalize());
    pole.updateMatrix();
    lines.setMatrixAt(n, pole.matrix);
    if (!primed) lines.setColorAt(n, color);
    n++;
  }
  function drawCanopy(time, p) {
    canopy.position.set(p.x, p.y, p.z);
    canopy.rotation.y = p.yaw;
    const age = p.canopyAge ?? 1,
      bank = p.canopyBank ?? 0,
      dive = p.canopyDive ?? 0,
      flare = 1 - smooth(p.canopyHeight ?? 20, 0, 3.2),
      wind = 0.013 + 0.022 * rainfall.value,
      gust = wind * Math.sin(time * 2.23),
      inflation = smooth(age, 0, 0.64),
      fold = p.canopyFold ?? 0;
    // Trim the airfoil as a unit; only the suspension endpoints need the
    // matching rotation on the CPU. The player and camera stay independent.
    hull.rotation.set(
      -0.153 * dive + 0.058 * flare + gust,
      0.046 * bank,
      -0.179 * bank + wind * Math.sin(time * 3.18),
      "ZXY",
    );
    web.quaternion.copy(hull.quaternion);
    for (let i = 0; i <= span; i++) {
      const u = (i * 2) / span - 1,
        a = Math.abs(u),
        b = u * u,
        ear = fold * smooth(a, 0.37, 1),
        air = smooth(age, 0.06 + 0.25 * a, 0.47 + 0.28 * a) * (1 - 0.94 * ear),
        lobe = Math.sin(((i % steps) * Math.PI) / steps),
        x =
          4.11 *
          u *
          (0.33 + 0.67 * inflation) *
          (1 - 0.085 * fold - 0.49 * ear),
        y = 6.53 - 1.66 * b - (1 - air) * (0.77 + 1.26 * b) + 0.44 * ear,
        flutter = (wind + 0.1 * (1 - air)) * Math.sin(13 * u + time * 6.26),
        pull = clamp(u * bank - dive + flare * 0.55, 0, 1.35);
      for (let j = 0; j < chord; j++) {
        const { v, camber, thickness } = section[j];
        const m =
          y +
          0.142 * camber +
          flutter * (0.27 + v * v) -
          0.318 * pull * v * v * v;
        const z =
          (v - 0.52) * (3.36 - 0.52 * b) * (0.46 + 0.54 * air) + 0.38 * b;
        const t = thickness * (0.022 + 0.172 * air) * (0.69 + 0.47 * lobe);
        const k = i * chord + j;
        pos.setXYZ(k, x, m + t, z);
        pos.setXYZ(layer + k, x, m - t, z);
      }
    }
    if (p.insertion && age < 0.2) {
      // The folded cloth lifts out of the harness after freefall. Scale
      // around the risers, not the pilot's feet: the shoulder grips stay put.
      const k = 0.035 + 0.965 * smooth(age, 0, 0.2);
      pos.applyMatrix4(
        unfurl.makeScale(k, k, k).setPosition(0, 2.51 * (1 - k), 0),
      );
    }
    pos.needsUpdate = true;
    clothNormals(skin);
    n = 0;
    for (const side of [-1, 1]) {
      // Keep the near risers outside the foreground grip and downward frustum.
      root.set(side * 0.47, 1.47, -0.07);
      for (const row of anchors) {
        fork.set(side * 0.68, 2.34, row === anchors[0] ? -0.47 : 0.24);
        end.lerpVectors(root, fork, 0.88);
        tie(root, end, 0.009, strap);
        tie(end, fork, 0.0085, trim);
        const tip = layer + (side < 0 ? 0 : span * chord) + row;
        const stride = -side * steps * chord;
        for (const branch of branches) {
          const center = (branch[0] + branch[branch.length - 1]) * 0.5;
          at(point, tip + center * stride);
          knot.lerpVectors(fork, point, 0.54);
          tie(fork, knot, 0.0058, cord);
          for (const index of branch) {
            at(point, tip + index * stride);
            tie(knot, point, 0.0043, cord);
          }
        }
      }
      at(point, layer + (side < 0 ? 0 : span * chord) + chord - 1);
      tie(fork, point, 0.0054, trim);
    }
    for (let i = 0; i <= span; i += steps) {
      at(root, i * chord);
      at(end, layer + i * chord);
      tie(root, end, 0.019, rib);
    }
    lines.count = n;
    lines.instanceMatrix.needsUpdate = true;
  }
  drawCanopy(0, { x: 0, y: 0, z: 0, yaw: 0 });
  primed = true;
  lines.instanceColor.needsUpdate = true;
  canopy.visible = false;
  return { canopy, drawCanopy };
}
