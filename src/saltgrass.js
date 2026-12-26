// Sparse, persistent tussocks on the 640 m playfield. Only a local patch
// lives on the GPU; wrapping the patch never changes the seed of a tuft.
import { rng, circleFree } from "./core.js?rev=20261226-r3";
import {
  noise,
  grassCover,
  paved,
  groundMeshHeight,
  trackCover,
  soilPatch,
} from "./ground.js?rev=20261226-r3";
import { srgb, canvasMap, rainfall } from "./art.js?rev=20261226-r3";
const T = window.THREE;
const cell = 12,
  trials = 282;
let atlas;

// Paint four distinct clump silhouettes. The curving blades and the little
// tufts of seeds are silhouettes at medium range; near the lens the player
// sees individual bending strips standing proud of the undergrowth.
function seedHeads() {
  const random = rng(18769);
  return canvasMap(1024, 256, (c) => {
    for (let row = 0; row < 4; row++) {
      c.save();
      c.translate(256 * row + 128, 256);
      for (let j = 0; j < 94; j++) {
        // Stems gather in the middle, rather than forming an opaque
        // line along each entire card when seen from above.
        const x = (random() + random() - 1) * 71;
        const head = row % 2 && j < 10;
        const y =
          -(head ? 181 + 52 * random() : 43 + random() * 148) *
          (1 - 0.48 * Math.abs(x / 80));
        const lean = x * 0.55 + (random() - 0.44) * 44;
        const base = 1.12 + random() * 2.65;
        const v = 133 + Math.floor(random() * 117);
        const tint = c.createLinearGradient(x, 0, x + lean, y);
        tint.addColorStop(0, "#382d15");
        tint.addColorStop(0.48, `rgb(${v * 0.59},${v * 0.72},${v * 0.44})`);
        tint.addColorStop(1, `rgb(${v},${v},${v * 0.82})`);
        c.fillStyle = tint;
        c.beginPath();
        c.moveTo(x - base, 0);
        c.quadraticCurveTo(x + lean * 0.26 - base, 0.65 * y, x + lean, y);
        c.quadraticCurveTo(x + lean * 0.26 + base, 0.65 * y, x + base, 0);
        c.fill();
        if (!head) continue;
        c.fillStyle = "#ffda91";
        for (let i = 0; i < 8; i++) {
          c.beginPath();
          c.ellipse(
            x + lean * (1 + i * 0.01) + (i % 2 ? 1 : -1),
            y - i * 2.15,
            1.43,
            4.7,
            lean * 0.012 + (i % 2 ? 0.59 : -0.59),
            0,
            Math.PI * 2,
          );
          c.fill();
        }
      }
      c.restore();
    }
  });
}

function tuft(close) {
  const pos = [],
    normals = [],
    uv = [],
    indices = [],
    r = rng(5426);
  for (let j = 0; j < (close ? 12 : 4); j++) {
    const a = j * 2.39996,
      s = Math.sin(a),
      c = Math.cos(a);
    const rad = close ? 0.063 + 0.27 * r() : 0.079 + 0.02 * j;
    const width = close ? 0.005 + 0.007 * r() : 0.367;
    const height = close ? 0.15 + 0.25 * r() : 0.326 + 0.065 * r();
    const bend = close ? 0.037 + 0.18 * r() : 0.095;
    const i = pos.length / 3;
    for (let k = 0; k <= 2; k += close ? 1 : 2) {
      const t = k * 0.5;
      const h = height * t,
        d = rad + bend * t * t;
      const w = width * (close ? 1 - 0.92 * t * t : 1);
      for (const side of [-1, 1]) {
        pos.push(c * d - s * w * side, h, s * d + c * w * side);
        normals.push(c * 0.48, 0.876, s * 0.48);
        uv.push(close ? 0.5 + 0.5 * side : (j + 0.5 + 0.5 * side) * 0.25, t);
      }
    }
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    if (close) indices.push(i + 2, i + 4, i + 3, i + 3, i + 4, i + 5);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

function patch(root, clock, close, pressure) {
  const reach = { value: close ? 11 : 36 };
  const material = new T.MeshLambertMaterial({
    map: close ? null : (atlas ??= seedHeads()),
    side: T.DoubleSide,
    alphaTest: close ? 0 : 0.36,
    alphaToCoverage: !close,
    emissive: srgb(0x171b12),
  });
  material.customProgramCacheKey = () => (close ? "salt-blades" : "salt-hay");
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clock, rain: rainfall, reach, ...pressure });
    s.vertexShader =
      `
      uniform float clock, rain, reach;
      uniform vec4 wash[4];
      uniform int rotors;
      varying float tip;
    ` +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 base=instanceMatrix[3].xyz;
      // r128 does not set cameraPosition for Lambert materials.
      float d=length((viewMatrix*vec4(base,1.)).xyz);
      float fade=1.-smoothstep(.59*reach,reach,d);
      #ifdef USE_MAP
        // Short, isolated plants underfoot already have individual blades.
        // Let those carry the silhouette, not the straight card roots.
        float shortStem=1.-smoothstep(.47,.84,instanceMatrix[1].y);
        fade*=1.-shortStem*(1.-smoothstep(3.,6.,d));
      #endif
      tip=uv.y;
      vec3 transformed=position;
      transformed.y*=fade;
      // Collapse the entire card at the scatter limit. Just flattening
      // its top leaves dark crosses floating over embankments.
      transformed.xz*=smoothstep(0.,.39,fade);
      float wave=clock*1.61+base.x*.52+base.z*.33;
      // Both edges of a blade have the same normal, not the same U.
      // Bending by UV used to pull a sub-millimetre tip into a wide fan
      // in a gust. Keep the length by lowering the tip as it leans.
      float phase=dot(normal.xz,vec2(.83,1.14));
      float gust=.448+.7*sin(wave)+(.28+.41*rain)*sin(wave*1.63+phase);
      float bend=tip*tip*gust*(.051+.082*rain);
      vec2 drift=vec2(1.,.4)*bend*fade;
      transformed.y*=1.-min(.45,6.8*bend*bend);
      for(int i=0;i<4;i++){
        if(i>=rotors)break;
        vec2 offset=base.xz-wash[i].xy;
        float metres=length(offset);
        float force=(1.-smoothstep(.22,1.,metres*wash[i].z))*wash[i].w;
        drift+=force*fade*tip*tip*(.31+.033*sin(wave*4.1))*offset/max(.31,metres);
        transformed.y*=1.-.68*force;
      }
      // Turn the breeze into tuft space so the field moves as one front,
      // rather than all clumps leaning in their own random directions.
      mat2 axes=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
      transformed.xz+=drift*axes*(instanceMatrix[1].y/dot(axes[0],axes[0]));
    `,
      );
    s.fragmentShader =
      "varying float tip;\n" +
      s.fragmentShader
        .replace(
          "reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert",
          `
        reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,max(vLightFront,vLightBack),.78);
        reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert`,
        )
        .replace(
          "#include <aomap_fragment>",
          `
        reflectedLight.directDiffuse*=.53+.79*tip;
        reflectedLight.indirectDiffuse*=.49+.77*tip;
        #include <aomap_fragment>
      `,
        );
  };
  const radius = close ? 1 : 3;
  const mesh = new T.InstancedMesh(
    tuft(close),
    material,
    (radius * 2 + 1) ** 2 * trials,
  );
  mesh.setColorAt(0, new T.Color());
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  root.add(mesh);
  return { mesh, reach, radius, tiles: [] };
}

function grow(x, z, walls) {
  const r = rng(107193 + x * 671 + z);
  const grade = new T.Vector2();
  const matrices = [],
    colours = [];
  let bottom = Infinity,
    top = -Infinity;
  for (let i = 0; i < trials; i++) {
    const px = (x + r()) * cell,
      pz = (z + r()) * cell;
    if (paved(px, pz)) continue;
    const cover = grassCover(px, pz);
    if (cover < 0.12 || r() > cover + 0.15 || !circleFree(px, pz, 0.39, walls))
      continue;
    const y = groundMeshHeight(px, pz, grade);
    if (y < -0.44) continue;
    const a = r() * Math.PI * 2;
    const size = 0.59 + r() * 0.68;
    const height = (0.59 + 0.65 * cover) * (0.51 + 0.66 * r());
    const dry = noise(px * 0.24, pz * 0.24) + 0.26 * r() - 0.077 * cover;
    const value = 0.45 + 0.56 * r();
    // Retain the stable seed sequence. Let exposed patches grow shorter,
    // with the densest stands confined to the sheltered side of a wash.
    const soil = soilPatch(px, pz);
    const patch = T.MathUtils.smoothstep(
      soil + 0.53 * cover - 0.33 * dry,
      0.18,
      0.99,
    );
    const scale = trackCover(px, pz) * (0.53 + 0.64 * patch);
    if (scale < 0.22) continue;
    const h = height * Math.min(1, scale);
    const width = Math.min(size, height * 1.36) * scale;
    const c = width * Math.cos(a),
      s = width * Math.sin(a);
    // Shear only the base into the ground plane. The blades continue to
    // grow upright and receive the same rotor wash and wind as the flats.
    const dx = c * grade.x + s * grade.y,
      dz = c * grade.y - s * grade.x;
    matrices.push(c, dx, s, 0, 0, h, 0, 0, -s, dz, c, 0, px, y - 0.018, pz, 1);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
    colours.push(
      (0.18 + 0.35 * dry) * value,
      (0.28 + 0.15 * dry) * value,
      (0.097 + 0.09 * dry) * value,
    );
  }
  if (!matrices.length) return null;
  return {
    matrices: new Float32Array(matrices),
    colours: new Float32Array(colours),
    center: new T.Vector3(
      (x + 0.5) * cell,
      (bottom + top) / 2,
      (z + 0.5) * cell,
    ),
    // Allow for the sheared foot, individual tips and full rotor wash.
    radius: Math.hypot(cell * Math.SQRT1_2, (top - bottom) / 2) + 2.1,
  };
}

export function saltgrass(root, walls, clock) {
  const pressure = {
    wash: { value: Array.from({ length: 4 }, () => new T.Vector4()) },
    rotors: { value: 0 },
  };
  const cells = new Map(),
    patches = [
      patch(root, clock, true, pressure),
      patch(root, clock, false, pressure),
    ];
  let lastKey, lastView;
  return (camera, high, fleet, view) => {
    // Rotor wash follows the hull even when the camera is stationary.
    // Idle or high aircraft must not flatten a patch on the ground.
    const { wash, rotors } = pressure;
    rotors.value = 0;
    for (const craft of fleet) {
      const radius = craft.chassis.rotor;
      if (!radius || !craft.enabled || craft.destroyed || !(craft.rpm > 0.16))
        continue;
      const force =
        craft.rpm *
        (1 - T.MathUtils.smoothstep(craft.altitude, 1.5, radius * 2.35));
      if (
        force <= 0 ||
        (craft.x - camera.position.x) ** 2 +
          (craft.z - camera.position.z) ** 2 >
          54 ** 2
      )
        continue;
      wash.value[rotors.value++].set(
        craft.x,
        craft.z,
        1 / (radius * 1.75),
        force,
      );
      if (rotors.value === wash.value.length) break;
    }
    const x = Math.floor(camera.position.x / cell),
      z = Math.floor(camera.position.z / cell);
    const key = (x * 128 + z) * 2 + Number(high);
    const moved = key !== lastKey;
    if (!moved && lastView === view?.serial) return;
    lastKey = key;
    lastView = view?.serial;
    for (const { mesh, reach, radius, tiles } of patches) {
      const n = high ? radius : Math.min(2, radius);
      reach.value = radius === 1 ? (high ? 11 : 8) : n * cell;
      if (moved) {
        tiles.length = 0;
        for (let u = x - n; u <= x + n; u++)
          for (let v = z - n; v <= z + n; v++) {
            const id = u * 128 + v;
            if (!cells.has(id)) cells.set(id, grow(u, v, walls));
            const tile = cells.get(id);
            if (tile) tiles.push({ tile, visible: true });
          }
      }
      let changed = moved;
      for (const entry of tiles) {
        const { tile } = entry;
        const visible =
          !view ||
          (camera.position.distanceToSquared(tile.center) <
            (reach.value + tile.radius + 1) ** 2 &&
            view.visible(tile, false));
        if (visible !== entry.visible) changed = true;
        entry.visible = visible;
      }
      if (!changed) continue;
      let count = 0;
      for (const { tile, visible } of tiles) {
        if (!visible) continue;
        mesh.instanceMatrix.array.set(tile.matrices, count * 16);
        mesh.instanceColor.array.set(tile.colours, count * 3);
        count += tile.colours.length / 3;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (!count) continue;
      mesh.instanceMatrix.updateRange.count = count * 16;
      mesh.instanceColor.updateRange.count = count * 3;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  };
}
