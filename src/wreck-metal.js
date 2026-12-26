import { canvasMap } from "./art.js?rev=20261226-r2";
import { rng } from "./core.js?rev=20261226-r2";
const T = globalThis.THREE;

// All the skeletons share four draws, including the contact marks. Edges,
// hub recesses and heat discolouration are baked into the stamped parts.
function stamp(build) {
  const xyz = [],
    rgb = [],
    uv = [];
  function face(a, b, c, shade) {
    for (const v of [a, b, c]) {
      xyz.push(...v);
      rgb.push(shade, shade, shade);
      uv.push(v[0] + 0.5 + v[1] * 0.32, v[2] + 0.5 - v[1] * 0.38);
    }
  }
  function join(lo, hi, tint) {
    for (let i = 0; i < lo.length; i++) {
      const n = (i + 1) % lo.length;
      const s = Array.isArray(tint) ? tint[i % tint.length] : tint;
      face(lo[i], hi[i], hi[n], s);
      face(lo[i], hi[n], lo[n], s * 0.98);
    }
  }
  function cap(loop, y, tint, down = false) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i],
        b = loop[(i + 1) % loop.length];
      face([0, y, 0], down ? a : b, down ? b : a, tint);
    }
  }
  build(join, cap, face);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function rail(join, cap) {
  const cross = [
    [-0.5, -0.39],
    [-0.39, -0.5],
    [0.39, -0.5],
    [0.5, -0.39],
    [0.5, 0.39],
    [0.39, 0.5],
    [-0.39, 0.5],
    [-0.5, 0.39],
  ];
  const section = (h, w) => cross.map(([x, z]) => [x * w, h, z]);
  const bottom = section(-0.5, 1),
    edge = section(0.32, 1),
    top = section(0.5, 0.81);
  join(bottom, edge, [0.81, 0.71, 1.12, 0.69]);
  join(edge, top, 1.68);
  cap(top, 0.5, 1.03);
  cap(bottom, -0.5, 0.47, true);
}

function torn(join, cap) {
  // A folded hem with a tooth torn out. Successive layers expose a thin
  // line of bright metal even when all of the paint has burnt off.
  const edge = [
    [-0.45, -0.36, 0.09],
    [-0.27, -0.49, 0.14],
    [0.035, -0.43, 0.39],
    [0.13, -0.51, 0.41],
    [0.48, -0.45, 0.36],
    [0.47, -0.14, 0.1],
    [0.38, 0.13, -0.11],
    [0.51, 0.29, -0.19],
    [0.43, 0.49, -0.08],
    [0.09, 0.46, 0.1],
    [-0.11, 0.32, -0.1],
    [-0.26, 0.48, 0.25],
    [-0.49, 0.31, 0.41],
    [-0.47, 0.01, 0.19],
  ];
  const ring = (d, k) => edge.map(([x, z, y]) => [x * k, y + d, z * k]);
  const under = ring(-0.27, 1),
    lip = ring(-0.04, 1),
    top = ring(0.06, 0.95);
  join(under, lip, [0.58, 0.72, 0.42, 0.87]);
  join(lip, top, [1.34, 2.27, 0.72]);
  cap(under, -0.33, 0.56, true);
  cap(top, -0.08, 1.03);
}

function roadWheel(join, cap, face) {
  const ring = (r, y, teeth = 0) =>
    Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12,
        radius = r - (i % 2) * teeth;
      return [Math.cos(a) * radius, y, Math.sin(a) * radius];
    });
  const rubber = ring(0.41, -0.48);
  let lower = rubber;
  for (const [r, y, shade, teeth] of [
    [0.5, -0.29, 0.18, 0.019],
    [0.5, 0.32, [0.14, 0.23], 0.019],
    [0.43, 0.48, 0.18],
    [0.355, 0.49, 0.26],
    [0.339, 0.42, 1.65],
    [0.31, 0.39, 0.84],
    [0.282, 0.17, 0.36],
    [0.174, 0.2, 0.48],
    [0.145, 0.47, 1.1],
    [0.103, 0.52, 1.86],
  ]) {
    const upper = ring(r, y, teeth);
    join(lower, upper, shade);
    lower = upper;
  }
  cap(lower, 0.53, 0.47);
  cap(rubber, -0.48, 0.24, true);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const tip = (r, d, y) => [Math.cos(a + d) * r, y, Math.sin(a + d) * r];
    const b = tip(0.224, 0, 0.41);
    for (let k = 0; k < 4; k++) {
      const bolt = [
        [0.19, -0.11],
        [0.253, -0.13],
        [0.253, 0.13],
        [0.19, 0.11],
      ];
      face(
        b,
        tip(...bolt[(k + 1) % 4], 0.18),
        tip(...bolt[k], 0.18),
        1.2 + (k % 2) * 1.33,
      );
    }
  }
}

function oxidised() {
  const rand = rng(47716);
  return canvasMap(
    256,
    256,
    (c) => {
      c.fillStyle = "#beb9ab";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1300; i++) {
        const x = rand() * 256,
          y = rand() * 256,
          r = 0.9 + rand() ** 4 * 33;
        const m = c.createRadialGradient(x, y, 0, x, y, r);
        m.addColorStop(
          0,
          rand() < 0.17
            ? "#b55e37ac"
            : rand() < 0.5
              ? "#30251f7f"
              : "#1d20235c",
        );
        m.addColorStop(1, "#24232100");
        c.fillStyle = m;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < 4700; i++) {
        const x = rand() * 256,
          y = rand() * 256;
        c.fillStyle = rand() < 0.36 ? "#f1e8d76f" : "#12121460";
        c.fillRect(x, y, 0.32 + rand() * 2.8, 0.48 + rand() ** 6 * 4.8);
      }
      for (let i = 0; i < 81; i++) {
        const x = rand() * 256,
          y = rand() * 256;
        c.strokeStyle = rand() < 0.5 ? "#ffcda877" : "#140c09a8";
        c.lineWidth = 0.2 + rand() * 0.83;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rand() * 19 - 3, y + rand() * 32);
        c.stroke();
      }
    },
    true,
  );
}

function scorch() {
  const rand = rng(1823);
  return canvasMap(128, 128, (c) => {
    const img = c.createImageData(128, 128);
    for (let i = 0; i < 16384; i++) {
      const x = ((i % 128) - 64) / 64,
        z = ((i >> 7) - 64) / 64;
      const r = Math.hypot(x, z),
        f = 1 - r;
      img.data[4 * i + 3] =
        Math.max(0, Math.min(1, (f * 1.53 - 0.06) * (0.75 + rand() * 0.38))) **
          1.28 *
        247;
    }
    c.putImageData(img, 0, 0);
  });
}

function wear(m, ground) {
  m.customProgramCacheKey = () => (ground ? "wreck-scorch" : "wreck-iron");
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float wear; varying float opacityK;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nopacityK=wear;",
      );
    shader.fragmentShader =
      "varying float opacityK;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n" +
          (ground
            ? "diffuseColor.a*=opacityK;"
            : "if(opacityK<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>=opacityK)discard;"),
      );
  };
  return m;
}

function batch(scene, name, geometry, material, limit) {
  const mesh = new T.InstancedMesh(geometry, material, limit);
  const opacity = new T.InstancedBufferAttribute(new Float32Array(limit), 1);
  geometry.setAttribute("wear", opacity.setUsage(T.DynamicDrawUsage));
  mesh.frustumCulled = false;
  mesh.receiveShadow = !material.transparent;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name = "Salvage / " + name;
  // r128 sizes the colour stream from count on the first setColorAt.
  mesh.setColorAt(0, new T.Color());
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  let n = 0;
  return {
    put(matrix, color, fade) {
      if (n >= limit) return;
      mesh.setMatrixAt(n, matrix);
      mesh.setColorAt(n, color);
      opacity.setX(n++, fade);
    },
    flush() {
      mesh.visible = n > 0;
      mesh.count = n;
      if (n) {
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor, opacity]) {
          attr.updateRange.count = attr.itemSize * n;
          attr.needsUpdate = true;
        }
      }
      n = 0;
    },
  };
}

export function wreckMetal(scene, slots, kits) {
  const budget = [0, 0, 0, 0];
  for (const plan of kits.values()) {
    const count = [0, 0, 0, plan.length];
    for (const part of plan) for (const item of part.items) count[item.kind]++;
    for (let i = 0; i < count.length; i++)
      budget[i] = Math.max(budget[i], count[i] * slots);
  }
  const metal = wear(
    new T.MeshStandardMaterial({
      roughness: 0.79,
      metalness: 0.34,
      vertexColors: true,
      map: oxidised(),
    }),
    false,
  );
  const ash = wear(
    new T.MeshBasicMaterial({
      map: scorch(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    true,
  );
  return [
    batch(scene, "Frame", stamp(rail), metal, budget[0]),
    batch(scene, "Armour", stamp(torn), metal, budget[1]),
    batch(scene, "Hubs", stamp(roadWheel), metal, budget[2]),
    batch(
      scene,
      "Char",
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      ash,
      budget[3],
    ),
  ];
}
