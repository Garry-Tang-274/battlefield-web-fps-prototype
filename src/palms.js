// A coastal coconut palm, from the flared roots to the unopened spears.
// Distances are in metres. Each frond is a folded strip transported along
// its curved midrib, not a camera-facing quad.
import { clamp, rng, terrainHeight } from "./core.js?rev=20261226-r2";
import { canvasMap, rainfall, srgb } from "./art.js?rev=20261226-r2";
import { groundMeshHeight } from "./ground.js?rev=20261226-r2";

const T = window.THREE;
const { cos, sin, PI } = Math;
const turn = 2 * PI,
  spiral = 2.399963;

// Ring scars get closer together near the growing point. The stem is
// nearly straight through the part of the trunk used as infantry cover.
function bole(mesh, x, y, z, h, dx, dz, salt, simple) {
  const n = simple ? 7 : 10,
    steps = Math.floor(h * (simple ? 0.61 : 1.57));
  const angle = turn * salt;
  const phase = (i) => (i / n) * turn + angle;
  for (let j = 0; j <= steps + 2; j++) {
    const t =
      j <= steps
        ? (j / steps) * (1 - 0.45 / h)
        : 1 + ((j - steps - 2) * 0.157) / h;
    const low = (1 - t) ** 9,
      upper = t ** 14;
    const r = 0.248 - 0.102 * t + 0.113 * low + 0.084 * upper;
    const radius =
      r * (1 + 0.036 * sin(3.7 * j + angle) + 0.027 * cos(t * 17 + angle));
    const sweep = t * t * (1 + 0.387 * t * (1 - t));
    const tint =
      (0.72 + 0.161 * sin(j * 3.23 + angle) + t * 0.27) * (1 - 0.52 * upper);
    for (let i = 0; i <= n; i++) {
      const a = phase(i),
        ind = mesh.p.length / 3;
      const width = radius * (1 + (0.017 + 0.093 * low) * sin(a * 4 + t * 5));
      const px = x + dx * sweep + cos(a) * width,
        pz = z + dz * sweep + sin(a) * width;
      const py = y + h * t + 0.039 * sin(a + 6.1 * t);
      // Let the downhill side reach the same surface the player sees.
      mesh.p.push(
        px,
        j ? py : Math.min(py, groundMeshHeight(px, pz) - 0.054),
        pz,
      );
      mesh.uv.push(
        i / n,
        (t * h) / 1.4 + salt + 0.046 * sin(a * 2 + angle + t * 8.2),
      );
      const c = tint * (1 - 0.21 * low + 0.071 * sin(a * 3 + t * 11.3));
      mesh.rgb.push(c, c * (0.95 - 0.23 * upper), c * (0.88 - 0.51 * upper));
      if (i < n && j)
        mesh.idx.push(ind - n - 1, ind, ind - n, ind - n, ind, ind + 1);
    }
  }
  // The stubs of cut petioles form a fibrous collar, not a bare stump
  // with a rosette floating above it. They share the existing bark draw.
  const cap = mesh.p.length / 3 - n - 1;
  for (let i = 1; i < n - 1; i++) mesh.idx.push(cap, cap + i + 1, cap + i);
  const count = simple ? 7 : 12;
  for (let j = 0; j < count; j++) {
    const a = angle + j * spiral,
      c = cos(a),
      s = sin(a);
    const origin = mesh.p.length / 3;
    const m = j / count,
      reach = 0.373 + 0.106 * sin(j * 7.43 + angle);
    const knot = (u, v, b, light) => {
      mesh.p.push(
        x + dx + u * c - b * s,
        y + h - 0.43 + 0.43 * m + v,
        z + dz + u * s + b * c,
      );
      mesh.uv.push(0.55 + b, 0.3 + v);
      mesh.rgb.push(light, 0.648 * light, 0.321 * light);
    };
    knot(0.087, -0.323, 0, 0.38);
    knot(0.217, 0.028, -0.131, 0.7);
    knot(0.217, 0.028, 0.131, 0.49);
    knot(reach, 0.034 + 0.125 * m, 0.042, 0.91);
    mesh.idx.push(
      origin,
      origin + 3,
      origin + 1,
      origin,
      origin + 2,
      origin + 3,
      origin + 1,
      origin + 3,
      origin + 2,
    );
  }
  // Small uneven clusters beneath a few mature crowns. Use a tightly
  // cropped patch of the fibres already in the trunk material.
  if (salt < 0.46 || h < 7.3) return;
  for (let j = 0; j < (simple ? 3 : 6); j++) {
    const a = angle + (j % 3) * 0.644 + Math.floor(j / 3) * 2.82;
    const size = 0.115 + 0.025 * sin(11.3 * a);
    const reach = 0.287 + 0.04 * cos(a * 9.47);
    const base = mesh.p.length / 3;
    const px = x + dx + reach * cos(a),
      pz = z + dz + reach * sin(a);
    const py = y + h - 0.348 - 0.127 * sin(a * 7.41);
    const husk = (u, v, b) => {
      mesh.p.push(px + u * size, py + v * size, pz + b * size);
      mesh.uv.push(0.37 + u * 0.042, 0.61 + v * 0.053);
      const light = 1.21 + 0.42 * v;
      mesh.rgb.push(light, light * (0.886 + 0.346 * cos(a * 7)), light * 0.21);
    };
    husk(-1.05 * cos(a), 1.41, -1.05 * sin(a));
    husk(0.122 * cos(a), -1.34, 0.122 * sin(a));
    for (let k = 0; k < 6; k++) {
      const i = base + k + 2,
        next = base + ((k + 1) % 6) + 2;
      husk(cos(a + (k * PI) / 3), k % 2 ? 0.181 : -0.3, sin(a + (k * PI) / 3));
      mesh.idx.push(base, next, i, base + 1, i, next);
    }
  }
}

// Four silhouettes share a single atlas. The two faces of each individual
// leaflet catch different light. Groups of wind-torn tips open irregular
// gaps; the last swatch is a particularly ragged old leaf below the crown.
export function frond() {
  const r = rng(8751);
  const map = canvasMap(2048, 1024, (c) => {
    c.lineCap = "round";
    for (let strip = 0; strip < 4; strip++) {
      const torn = strip === 3;
      const phase = 1.53 * strip;
      const mid = (y) =>
        256 + 9 * sin(phase + 0.006 * y) * sin((PI * y) / 1024);
      const pitch = [11.6, 13.56, 9.8, 14.3][strip];
      for (const side of [-1, 1]) {
        let split = 0;
        for (let y = 19 + r() * 6; y < 940; y += pitch * (0.73 + 0.56 * r())) {
          if (r() < (torn ? 0.127 : 0.031)) split = 1 + Math.floor(r() * 4);
          const broken = --split >= 0;
          if (r() < (torn ? 0.139 : 0.027)) continue;
          const t = y / 1024,
            x = mid(y);
          const reach = Math.pow(sin(t * PI), 0.734) * (173 + 56 * r());
          const length =
            (broken ? 0.16 + r() * 0.63 : 1) *
            (0.909 + 0.083 * sin(y * 0.054 + phase));
          const arc = (44 + r() * 74 + 70 * (1 - t)) * length;
          const sweep =
            arc *
            (1 -
              Math.exp(
                ((6 - y) * (0.71 + 0.13 * sin(y * 0.162 + side))) / arc,
              ));
          const tip = x + side * reach * length,
            end = y - sweep;
          const curl = 13 + 42 * r() + 8 * sin(phase + y * 0.052);
          const u = x + (tip - x) * 0.377;
          const v = y - 0.354 * sweep - curl * length * t;
          const w =
            pitch * (0.701 + 0.732 * r()) * Math.min(1, 0.56 + 0.0023 * y);
          const tone = Math.round(169 + r() * 78 - 12 * cos(y * 0.064 + side));
          const yellow = broken || r() < 0.043;
          const color = (intensity) => {
            const g = Math.round(tone * intensity);
            return (
              "rgb(" +
              Math.round(g * (yellow ? 1.19 : 0.951)) +
              "," +
              g +
              "," +
              Math.round(g * (yellow ? 0.556 : 0.809)) +
              ")"
            );
          };
          const light = r() > 0.51 ? 1 : -1;
          for (const half of [-1, 1]) {
            c.fillStyle = color(light === half ? 1 : 0.757);
            c.beginPath();
            c.moveTo(x, y);
            c.quadraticCurveTo(u, v, tip, end);
            c.quadraticCurveTo(u, v + half * w, x, y + half * 7);
            c.fill();
          }
          c.lineWidth = 1.66;
          c.strokeStyle = color(0.933);
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(u, v, tip, end);
          c.stroke();
          if (r() < (torn ? 0.55 : 0.23)) {
            c.strokeStyle = "#dec791ae";
            c.lineWidth = 1 + 1.22 * r();
            c.beginPath();
            c.moveTo(tip, end);
            c.lineTo(
              tip + side * (6 + 9 * r()),
              Math.max(3, end - 9 + 18 * r()),
            );
            c.stroke();
          }
        }
      }
      for (let y = 6; y < 1024; y += 8) {
        const w = 1.62 + (y / 1024) ** 2 * 13.6 + (y / 1024) ** 12 * 55;
        c.fillStyle = y > 861 ? "#c5b37e" : "#b6bd82";
        c.fillRect(mid(y) - 0.5 * w, y, w, 9);
        c.fillStyle = "#605330a3";
        c.fillRect(mid(y) - 0.53 * w, y, w * 0.359, 9);
      }
      c.translate(512, 0);
    }
  });
  map.encoding = T.sRGBEncoding;
  return map;
}

// Transport gusts in the same direction as the shore grass. Leave the
// petiole fixed, with a slower whole-frond bend and quicker edge flutter.
// The cast shadow must follow the same pose, including during a squall.
export function palmMaterials(map, clock) {
  const surface = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    alphaTest: 0.23,
    alphaToCoverage: true,
    side: T.DoubleSide,
    emissive: srgb(0x242b14),
  });
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map,
    alphaTest: 0.412,
    side: T.DoubleSide,
  });
  for (const mat of [surface, depth]) {
    mat.customProgramCacheKey = () => "coastal-palm";
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { clock, rain: rainfall });
      shader.vertexShader =
        "uniform float clock, rain;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        vec3 transformed=position;
        float gust=1.52*clock+dot(position.xz,vec2(.194,.074));
        float fringe=dot(position,vec3(.72,.524,.36))+uv.x*9.-5.38*clock;
        float flex=uv.y*uv.y*(.164+.296*rain);
        float drift=(.63*rain+sin(gust)+.38*sin(gust*1.72+uv.x*3.4))*flex;
        transformed.xz+=vec2(1.,.4)*drift;
        transformed.y+=.249*drift+flex*.408*sin(fringe);`,
        );
      if (mat === depth) return;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
          vec4 tint=texture2D(map,vUv);
          // Transparent texels bias averaged colours towards black at the horizon.
          tint.rgb=min(tint.rgb/max(.769,tint.a),vec3(1.));
          diffuseColor*=mapTexelToLinear(tint);`,
        )
        .replace(
          "#include <aomap_fragment>",
          `
          vec3 reverseLight = gl_FrontFacing ? vLightBack : vLightFront;
          reflectedLight.directDiffuse+=diffuseColor.rgb*reverseLight*vec3(.159,.143,.081)*getShadowMask();
          #include <aomap_fragment>`,
        );
    };
  }
  return { surface, depth };
}

export function palm(trunks, leaves, x, z, h, r, simple = false) {
  const y = terrainHeight(x, z) - 0.15;
  const dx = (r() - 0.5) * h * 0.3,
    dz = (r() - 0.5) * h * 0.22;
  const salt = r(),
    count = (simple ? 13 : 19) + Math.round(r() * 4);
  // Later trunk positions and rock collisions depend on the original
  // placement stream. Use a private stream for all new botanical detail.
  const rand = rng(salt * 4294967296);
  const exposure = rand(),
    habit = rand(),
    curl = rand();
  const span = (0.739 + 0.024 * h) * (0.871 + 0.251 * rand());
  const skirt = 3 + Math.round(4 * exposure),
    spears = 2 + Math.round(2 * habit);
  const stemStart = trunks.idx.length;
  bole(trunks, x, y, z, h, dx, dz, salt, simple);
  (trunks.trees ??= []).push({ start: stemStart, end: trunks.idx.length });
  const start = leaves.idx.length;
  let extent = 0;
  for (let i = -skirt; i < count + spears; i++) {
    const dry = i < 0,
      bud = i >= count;
    // Five existing shape samples per full frond, including weathered ones.
    const sample = dry || bud ? rand : r;
    const length = sample(),
      rise = sample(),
      fall = sample(),
      width = sample(),
      roll = sample();
    const tier = clamp((i + 0.2 + 1.9 * (rand() - 0.5)) / count, 0, 1);
    const a = salt * turn + i * spiral + 0.367 * (rand() - 0.5);
    const c = cos(a),
      s = sin(a),
      leeward = c + 0.4 * s;
    const wind = 0.151 + 0.834 * exposure;
    const old = dry || (tier < 0.112 && rand() < exposure);
    const size =
      span *
      (dry
        ? 1.127 + length * 1.43
        : bud
          ? 1.79 + length * 1.76
          : (3.27 + 1.59 * length + 0.982 * sin(PI * tier)) *
            (1.037 - 0.234 * tier ** 5));
    const halfWidth =
      (0.67 + width * 0.367) *
      (dry ? 0.626 : bud ? 0.376 : 1 - 0.29 * tier ** 5);
    const launch = dry
      ? -0.93 + rise * 0.88
      : bud
        ? 1.24 + rise * 0.41
        : 0.085 + 1.218 * tier + 0.392 * (rise - 0.5) + 0.361 * habit;
    const end = dry
      ? -1.71 - fall * 0.312
      : bud
        ? 0.49 + fall * 0.766
        : -1.737 +
          1.809 * tier ** 1.49 +
          0.706 * (fall - 0.5) +
          0.474 * (habit - 0.49);
    const bend = (roll - 0.5) * 0.73,
      wobble = rand() * turn;
    const strip = old ? 3 : Math.floor(rand() * 3);
    const palette = old
      ? 0xbc9861
      : tier < 0.364
        ? 0x819058
        : tier < 0.807
          ? 0x95aa64
          : 0xafc871;
    const green = srgb(palette);
    const shade = (0.83 + rand() * 0.39) * (1 - 0.13 * exposure);
    green.r *= 0.702 + rand() * 0.331 + 0.279 * exposure;
    green.b *= 0.753 + 0.68 * habit;
    const n = dry || bud ? 4 : simple ? 8 : 10;
    const base = leaves.p.length / 3;
    let u = 0,
      height = 0;
    const slope = (t) =>
      launch + (end - launch) * t * (1 - (0.27 + 0.538 * curl) * (1 - t));
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        q = t * t;
      if (j) {
        const pitch = slope((j - 0.5) / n);
        u += (size / n) * cos(pitch);
        height += (size / n) * sin(pitch);
      }
      const pitch = slope(t);
      const twist = bend * (2.24 * t - 0.36) + 0.213 * sin(wobble + 7.72 * t);
      const fold =
        0.265 + 0.173 * curl + 0.265 * t + 0.084 * sin(wobble + t * 8.67);
      const radius =
        halfWidth *
        (0.557 + 0.443 * Math.min(1, t * 4.86)) *
        (1 - 0.643 * t ** 8);
      const drift = wind * q,
        side = bend * q * size * 0.41;
      const cx = x + dx + (u + 0.124) * c - side * s + drift;
      const cy = y + h + height + 0.311 * tier - 0.26 - leeward * drift * 0.323;
      const cz = z + dz + (u + 0.124) * s + side * c + drift * 0.4;
      for (let k = -1; k <= 1; k++) {
        const lateral = k * radius * cos(twist - k * fold);
        const sag = k * radius * sin(twist - k * fold);
        const px = cx - s * lateral - c * sag * sin(pitch);
        const pz = cz + c * lateral - s * sag * sin(pitch);
        const py = Math.max(
          terrainHeight(px, pz) + 3.75,
          cy + sag * cos(pitch),
        );
        leaves.p.push(px, py, pz);
        extent = Math.max(
          extent,
          (px - x - dx) ** 2 + (py - y - h) ** 2 + (pz - z - dz) ** 2,
        );
        leaves.uv.push((strip + 0.5 + k * 0.5) * 0.25, t);
        const light =
          shade *
          (0.53 + 0.69 * Math.min(1, t * 1.54)) *
          (0.74 + 0.443 * tier) *
          (1 - 0.282 * k * k);
        leaves.rgb.push(green.r * light, green.g * light, green.b * light);
        if (k < 1 && j < n) {
          const p = base + j * 3 + k + 1;
          leaves.idx.push(p, p + 1, p + 3, p + 3, p + 1, p + 4);
        }
      }
    }
  }
  (leaves.trees ??= []).push({
    center: new T.Vector3(x + dx, y + h, z + dz),
    radius: Math.sqrt(extent) + 1.18,
    start,
    end: leaves.idx.length,
    detail: 2,
  });
}

// Distant fronds keep their root, tip and orientation but skip every
// other rib. Switch only the affected index buffer, not the geometry or
// the material. The main view and the shadow sweep use the same result.
export function palmDetail(mesh, trees) {
  const g = mesh.geometry,
    index = g.index;
  const all = index.array.slice(),
    coarse = new all.constructor(all.length / 2);
  // Every frond has an even number of two-sided folds: 3 vertices per
  // cross-section and 12 indices per longitudinal step.
  for (let i = 0; i < all.length; i += 24) {
    const p = all[i];
    coarse.set(
      [
        p,
        p + 1,
        p + 6,
        p + 6,
        p + 1,
        p + 7,
        p + 1,
        p + 2,
        p + 7,
        p + 7,
        p + 2,
        p + 8,
      ],
      i / 2,
    );
  }
  index.setUsage(T.DynamicDrawUsage);
  return (camera, high, view) => {
    const reach = camera.projectionMatrix.elements[5] * (high ? 42 : 27);
    let changed = false;
    for (const tree of trees) {
      const range = reach + tree.radius + (tree.detail === 2 ? 6 : 0);
      const level =
        view && !view.visible(tree, true)
          ? 0
          : camera.position.distanceToSquared(tree.center) < range ** 2
            ? 2
            : 1;
      if (level !== tree.detail) changed = true;
      tree.detail = level;
    }
    if (!changed) return;
    let count = 0;
    for (const { start, end, detail } of trees) {
      if (!detail) continue;
      const parts =
        detail === 2
          ? all.subarray(start, end)
          : coarse.subarray(start / 2, end / 2);
      index.array.set(parts, count);
      count += parts.length;
    }
    mesh.visible = count > 0;
    g.setDrawRange(0, count);
    if (count) {
      index.updateRange.count = count;
      index.needsUpdate = true;
    }
  };
}
