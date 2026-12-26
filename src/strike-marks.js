import { clamp, rng } from "./core.js?rev=20261226-r2";
import { noise } from "./ground.js?rev=20261226-r2";
import { twilight } from "./daylight.js?rev=20261226-r2";

const T = window.THREE;
const MASONRY = 0,
  STEEL = 1,
  ROAD = 2,
  SOOT = 3;

// One sheet: exposed aggregate and hairline cracks, rolled steel lip,
// asphalt grit, blast soot. Leave a clear gutter around every impression.
function strikeSheet() {
  const n = 256,
    side = n * 2,
    r = rng(801);
  const data = new Uint8ClampedArray(side * side * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i - n / 2,
        y = j - n / 2;
      const radius = Math.hypot(x, y) / 122;
      if (radius >= 1) continue;
      const grain =
        noise(x * 0.052, y * 0.052) * 0.7 + noise(x * 0.161, y * 0.161) * 0.3;
      const edge = clamp((1 - radius) * 7, 0, 1);
      const d = radius + (grain - 0.5) * 0.34;
      const k = 4 * (i + j * side);
      const fleck = r();
      const lip = clamp(0.43 + y / 63 - x / 79 + 0.54 * (fleck - 0.5), 0, 1);
      const pit = radius + (grain - 0.5) * 0.101 + 0.022 * (fleck - 0.5);
      const cracks = Math.abs(
        Math.sin(Math.atan2(y, x) * 4 + grain * 1.41 + d * 2),
      );
      const split = cracks * radius < 0.029 && radius < 0.47 + grain * 0.51;
      const cut = clamp((pit - 0.085) * 9.3, 0, 1);
      const chip =
        split || pit < 0.08
          ? 7 + fleck * 15
          : 12 + cut * (27 + fleck * 44 + lip * 61 + (grain - 0.5) * 32);
      data[k] = chip;
      data[k + 1] = chip * 0.95;
      data[k + 2] = chip * 0.86;
      data[k + 3] =
        255 *
        edge *
        (pit < 0.145
          ? 1
          : split
            ? (1 - radius) * 1.48
            : d < 0.34
              ? (0.45 - d) * (2.41 + fleck * 1.96)
              : (0.91 - d) * fleck * 0.64);

      const m = k + n * 4;
      const roll = clamp(1 - Math.abs(pit - 0.187) * 21, 0, 1);
      const steel =
        pit < 0.13
          ? 8 + fleck * 14
          : 16 + fleck * 39 + roll * (0.3 + 0.69 * lip) * (87 + fleck * 134);
      data[m] = steel * 0.86;
      data[m + 1] = steel * 0.95;
      data[m + 2] = steel;
      data[m + 3] =
        255 * edge * (pit < 0.21 ? 1 : (0.87 - d) * (0.48 + 0.52 * fleck));

      const a = k + n * side * 4;
      const grit = d < 0.19 ? 16 : 38 + 117 * fleck;
      data[a] = grit;
      data[a + 1] = grit * 0.94;
      data[a + 2] = grit * 0.88;
      data[a + 3] = 255 * edge * (1 - d) * (d < 0.27 ? 1.4 : 0.51 + 0.69 * r());

      const b = a + n * 4;
      const soot = 3 + r() * 9 + Math.max(0, d) * 20;
      data[b] = soot;
      data[b + 1] = soot * 0.67;
      data[b + 2] = soot * 0.42;
      data[b + 3] =
        255 * edge * ((0.95 - d) * (0.84 + r() * 0.69) + (grain - 0.5) * 0.4);
    }
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), side, side);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Only an actual impact rewrites the buffer. Fade in simulation time so
// pausing freezes both the stain and its surroundings. Never leave the
// old per-hole mesh/material behind when the sixtieth slot wraps.
export function strikeMarks(scene) {
  const capacity = 60,
    clock = { value: 0 };
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(12 * capacity), 3);
  const print = new T.BufferAttribute(new Float32Array(16 * capacity), 4);
  geometry.setAttribute("position", position.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("printData", print.setUsage(T.DynamicDrawUsage));
  const index = [];
  for (let k = 0; k < capacity * 4; k += 4)
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  geometry.setIndex(index);
  const material = new T.ShaderMaterial({
    uniforms: { clock, sheet: { value: strikeSheet() }, dusk: twilight },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: `
      uniform float clock;
      attribute vec4 printData;
      varying vec2 mark,cell;
      varying float opacity;
      void main() {
        mark=printData.xy;
        cell=vec2(mod(printData.z,2.),floor(printData.z*.5));
        vec4 v=modelViewMatrix*vec4(position,1.);
        float projected=-v.z/projectionMatrix[1][1];
        float reach=printData.z==3.?149.:54.;
        opacity=clamp((printData.w-clock)*.56,0.,.91)*
          (1.-smoothstep(.56*reach,reach,projected));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform sampler2D sheet;
      uniform float dusk;
      varying vec2 mark,cell;
      varying float opacity;
      void main() {
        vec4 chip=texture2D(sheet,.5*(cell+clamp(mark,.009,.991)));
        chip.a*=1.-smoothstep(.195,.25,dot(mark-.5,mark-.5));
        gl_FragColor=vec4(chip.rgb*mix(vec3(1.),vec3(.52,.58,.71),dusk),chip.a*opacity);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const u = new T.Vector3(),
    v = new T.Vector3(),
    point = new T.Vector3();
  let head, last;
  function reset() {
    last = head = clock.value = 0;
    mesh.visible = false;
    geometry.setDrawRange(0, 0);
  }
  reset();
  function update(dt) {
    if (mesh.visible && (clock.value += dt) >= last) reset();
  }
  // rayBox reports an axis-aligned face. Clip *positions*, then compute
  // texture coordinates in the original footprint: an edge cuts through
  // the mark instead of squashing a whole hole into a thin strip of wall.
  function mark(at, n, width, life, surface, dir, wall) {
    if (!n.x && !n.y && !n.z) return;
    const tile =
      width > 0.5
        ? SOOT
        : surface === "metal"
          ? STEEL
          : surface === "pavement"
            ? ROAD
            : MASONRY;
    if (n.x) u.set(0, 0, -n.x);
    else u.set(n.z || 1, 0, 0);
    v.crossVectors(n, u);
    const x = dir ? u.dot(dir) : 0,
      y = dir ? v.dot(dir) : 0;
    const slide = x * x + y * y;
    const angle = Math.atan2(y, x),
      turn = Math.random() * 6.283;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const ct = Math.cos(turn),
      st = Math.sin(turn);
    const stretch = 1 + slide * (tile === STEEL ? 0.93 : 0.61);
    const radius = width * 0.5,
      bias = tile === SOOT ? 0.013 : 0.005;
    const halfU = radius * Math.hypot(c * stretch, s);
    const halfV = radius * Math.hypot(s * stretch, c);
    const base = (head++ % capacity) * 4;
    for (let i = 0; i < 4; i++) {
      point
        .copy(at)
        .addScaledVector(u, i % 2 ? halfU : -halfU)
        .addScaledVector(v, i < 2 ? -halfV : halfV);
      if (wall && !wall.ground) {
        point.x = clamp(point.x, wall.minX, wall.maxX);
        point.y = clamp(point.y, wall.minY, wall.maxY);
        point.z = clamp(point.z, wall.minZ, wall.maxZ);
      }
      position.setXYZ(
        base + i,
        point.x + bias * n.x,
        point.y + bias * n.y,
        point.z + bias * n.z,
      );
      point.sub(at);
      const du = point.dot(u) / width,
        dv = point.dot(v) / width;
      // Rotate the chipped grain independently of the elongated gouge.
      const a = (c * du + s * dv) / stretch,
        b = c * dv - s * du;
      print.setXYZW(
        base + i,
        0.5 + ct * a - st * b,
        0.5 + st * a + ct * b,
        tile,
        clock.value + life,
      );
    }
    position.needsUpdate = print.needsUpdate = mesh.visible = true;
    geometry.setDrawRange(0, Math.min(head, capacity) * 6);
    last = Math.max(last, clock.value + life);
  }
  return { update, reset, mark };
}
