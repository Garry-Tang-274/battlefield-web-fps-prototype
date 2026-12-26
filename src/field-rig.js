// Articulated infantry. Keep the authored joint sockets, but combine the
// primitives *within* each moving joint. Both teams can then share a single
// instance buffer per joint without losing the visor, cloth and metal finishes.
import { applyFinish, model, maps, rainfall } from "./art.js?rev=20261226-r3";
import { fieldAccessories } from "./field-loadout.js?rev=20261226-r3";
import {
  supportElbow,
  throwingShoulder,
  throwingElbow,
} from "./body-motion.js?rev=20261226-r3";
import { cube, tube } from "./scenery.js?rev=20261226-r3";
import { Yard } from "./shipyard.js?rev=20261226-r3";
import { fieldCanister } from "./throw.js?rev=20261226-r3";
const T = globalThis.THREE;
const finish = {
  canvas: 0,
  camo: 1,
  polymer: 2,
  rubber: 2,
  paint: 2,
  alloy: 2,
  enamel: 2,
  patch: 3,
  visor: 4,
  glint: 5,
};

// r128's accessors return the integer, even on normalized attributes. The
// GLB also has a per-shell transform which takes those values into metres.
function decoded(a) {
  return !a.normalized
    ? 1
    : a.array instanceof Int16Array
      ? 1 / 32767
      : a.array instanceof Uint16Array
        ? 1 / 65535
        : 1 / 255;
}

function combine(joint, surface) {
  const p = [],
    n = [],
    t = [],
    c = [],
    gear = [],
    indices = [];
  const parent = joint.matrixWorld.clone().invert(),
    local = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    v = new T.Vector3();
  joint.traverse((part) => {
    if (!part.isMesh) return;
    local.multiplyMatrices(parent, part.matrixWorld);
    normalMatrix.getNormalMatrix(local);
    const { position, normal, uv, color } = part.geometry.attributes;
    const base = p.length / 3,
      unit = decoded(position),
      albedo = color && decoded(color),
      texel = decoded(uv);
    const { name, roughness, metalness } = part.material;
    const kind = surface ?? finish[part.name] ?? finish[name] ?? finish.paint;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
        .multiplyScalar(unit)
        .applyMatrix4(local);
      p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      n.push(v.x, v.y, v.z);
      t.push(uv.getX(i) * texel, uv.getY(i) * texel);
      if (color)
        c.push(
          color.getX(i) * albedo,
          color.getY(i) * albedo,
          color.getZ(i) * albedo,
        );
      else part.material.color.toArray(c, c.length);
      gear.push(kind, roughness, metalness);
    }
    for (const index of part.geometry.index.array) indices.push(index + base);
  });
  const g = new T.BufferGeometry();
  for (const [name, data, size] of [
    ["position", p, 3],
    ["normal", n, 3],
    ["uv", t, 2],
    ["color", c, 3],
    ["finish", gear, 3],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  g.setIndex(indices);
  return g;
}

// A technician can work outside arm's reach of the solid cabinet. Give the
// off hand an actual short-range transceiver rather than tapping empty air.
function transceiver() {
  const radio = new T.Group();
  const trim = 0x252c2c;
  // The wrist joint is at the grip, below the display. Shape the waist
  // around the pads of the glove rather than drawing through the fingers.
  cube(radio, 0, 0.036, 0, 0.075, 0.201, 0.051, trim);
  cube(radio, 0, 0.091, 0, 0.092, 0.104, 0.062, 0x59645d);
  cube(radio, 0, 0.093, 0.032, 0.085, 0.091, 0.008, 0x102729);
  cube(radio, 0, 0.093, 0.037, 0.074, 0.077, 0.003, 0x23888a);
  for (const y of [0.062, 0.121])
    cube(radio, 0, y, 0.039, 0.062, 0.006, 0.003, 0x23888a).name = "glint";
  cube(radio, 0, 0.087, 0.039, 0.049, 0.008, 0.003, trim).name = "glint";
  cube(radio, -0.009, 0.098, 0.039, 0.017, 0.014, 0.003, trim).name = "glint";
  for (const s of [-1, 1]) {
    cube(radio, s * 0.041, 0.132, 0, 0.021, 0.028, 0.074, trim);
    cube(radio, s * 0.028, 0.084, -0.033, 0.013, 0.072, 0.008, trim);
  }
  cube(radio, 0, 0.097, -0.033, 0.045, 0.059, 0.008, trim);
  for (let i = 0; i < 4; i++)
    cube(radio, 0, 0.079 + i * 0.012, -0.038, 0.037, 0.006, 0.005, 0x818b84);
  cube(radio, 0.046, 0.069, 0, 0.013, 0.026, 0.026, 0xe48f30);
  cube(radio, 0, 0.055, -0.032, 0.03, 0.011, 0.005, 0xf8ab40);
  tube(radio, -0.031, 0.189, 0, 0.006, 0.094, trim);
  tube(radio, -0.031, 0.156, 0, 0.012, 0.029, trim);
  tube(radio, -0.031, 0.234, 0, 0.007, 0.006, 0xe48f30);
  tube(radio, 0.023, 0.15, 0, 0.012, 0.022, trim);
  radio.updateMatrixWorld(true);
  return combine(radio);
}

// Folded director clipped to the rucksack. The hard amber shell, black
// corner guards and twin rails echo the full-size case at the launch site.
// This is an ordinary, depth-tested joint, never a through-wall marker.
function relayCase() {
  const pack = new T.Group();
  const shellwork = new Yard();
  const shell = 0xeea443,
    edge = 0x222d30,
    metal = 0x909d9c,
    olive = 0x576363;
  const panel = (...args) => cube(pack, ...args);
  shellwork.slab(0, -0.214, 0, 0.337, 0.428, 0.086, edge, 0.023);
  shellwork.slab(0, -0.194, 0.015, 0.347, 0.388, 0.094, shell, 0.021);
  shellwork.slab(0, -0.176, 0.064, 0.273, 0.352, 0.015, olive, 0.008);
  panel(0, -0.093, 0.075, 0.162, 0.096, 0.013, edge);
  for (let i = -2; i <= 2; i++)
    panel(i * 0.027, -0.093, 0.084, 0.017, 0.072, 0.013, metal);
  panel(0, 0.087, 0.075, 0.168, 0.09, 0.014, edge);
  for (const s of [-1, 1]) {
    // Repeat the obscured IFF strips, leaving the team's colour readable
    // from behind through every geometry level.
    panel(0, 0.087 + s * 0.018, 0.084, 0.149, 0.022, 0.007, metal).name =
      "patch";
    panel(0.108 * s, 0, 0.072, 0.035, 0.408, 0.026, edge);
    panel(0.108 * s, 0.014, 0.088, 0.046, 0.059, 0.017, metal);
    panel(0.108 * s, 0.014, 0.098, 0.026, 0.032, 0.01, edge);
    panel(0.104 * s, -0.051, -0.047, 0.047, 0.238, 0.034, edge);
    panel(0.104 * s, 0.134, -0.067, 0.047, 0.101, 0.074, edge);
    tube(pack, 0.143 * s, 0.031, 0.075, 0.014, 0.437, metal, 9);
    tube(pack, 0.143 * s, 0.192, 0.075, 0.021, 0.061, edge, 9);
    // The folded aerials are visible over the shoulder from the front
    // without projecting above the operator's head.
    shellwork.pipe(
      [s * 0.143, 0.231, 0.075],
      [s * 0.204, 0.26, 0.029],
      0.014,
      metal,
    );
    shellwork.slab(s * 0.214, 0.205, 0.029, 0.044, 0.092, 0.059, edge, 0.009);
    shellwork.slab(s * 0.214, 0.218, 0.029, 0.047, 0.064, 0.063, shell, 0.009);
    panel(s * 0.214, 0.249, -0.003, 0.025, 0.014, 0.004, edge);
    for (let i = -2; i <= 2; i++)
      panel(0.175 * s, i * 0.023, 0.017, 0.006, 0.013, 0.048, edge);
    panel(0.052 * s, 0.223, 0, 0.029, 0.053, 0.033, edge);
    for (const u of [-1, 1]) {
      panel(0.151 * s, 0.176 * u, 0.007, 0.051, 0.071, 0.113, edge);
      panel(0.174 * s, 0.108 * u, 0.004, 0.017, 0.06, 0.069, metal);
      panel(0.18 * s, 0.108 * u, 0.012, 0.014, 0.037, 0.031, edge);
    }
  }
  panel(0, 0.245, 0, 0.131, 0.023, 0.033, olive);
  panel(0, 0.004, 0.074, 0.164, 0.027, 0.014, shell);
  pack.add(shellwork.build("Director housing"));
  pack.updateMatrixWorld(true);
  return combine(pack);
}

// The support sleeve and rifle are each a set of separate shells, baked
// together in operator.glb. Recover complete moving pieces once at load.
// Join coincident vertices across UV seams; never cut individual triangles.
function articulate(g, moves) {
  const p = g.attributes.position,
    idx = g.index.array;
  const seam = new Map(),
    parent = new Uint32Array(p.count);
  function root(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i) + "/" + p.getY(i) + "/" + p.getZ(i);
    parent[i] = seam.get(key) ?? i;
    seam.set(key, i);
  }
  for (let i = 0; i < idx.length; i += 3) {
    const a = root(idx[i]);
    parent[root(idx[i + 1])] = a;
    parent[root(idx[i + 2])] = a;
  }
  const mobile = new Set(),
    still = [],
    swing = [];
  for (let i = 0; i < p.count; i++) if (moves(p, i)) mobile.add(root(i));
  for (const i of idx) (mobile.has(root(i)) ? swing : still).push(i);
  const part = new T.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes))
    part.setAttribute(name, a);
  part.setIndex(swing);
  g.setIndex(still);
  return part;
}

// Keep UV seams and hard normals on the original vertices. Only nearby
// positions collapse to their common centre. Thin arm bands and the muzzle
// get a finer grid so they survive at the second and third levels.
function cluster(source, grain, patchGrain = grain * 0.41) {
  const { position, finish } = source.attributes;
  const groups = new Map(),
    byIndex = [];
  for (let i = 0; i < position.count; i++) {
    const kind = finish.getX(i),
      size = kind === 3 ? patchGrain : grain;
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const key =
      ((kind * 1024 + Math.round(x / size)) * 1024 + Math.round(y / size)) *
        1024 +
      Math.round(z / size);
    let v = groups.get(key);
    if (!v) groups.set(key, (v = { x: 0, y: 0, z: 0, n: 0, id: groups.size }));
    v.x += x;
    v.y += y;
    v.z += z;
    v.n++;
    byIndex.push(v);
  }
  const merged = position.clone();
  for (let i = 0; i < byIndex.length; i++) {
    const a = byIndex[i];
    merged.setXYZ(i, a.x / a.n, a.y / a.n, a.z / a.n);
  }
  const keep = [],
    seen = new Set(),
    idx = source.index.array,
    base = groups.size;
  for (let i = 0; i < idx.length; i += 3) {
    const a = byIndex[idx[i]].id,
      b = byIndex[idx[i + 1]].id,
      c = byIndex[idx[i + 2]].id;
    if (a === b || a === c || b === c) continue;
    const lo = Math.min(a, b, c),
      hi = Math.max(a, b, c);
    const key = (lo * base + (a + b + c - lo - hi)) * base + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const result = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(source.attributes))
    result.setAttribute(name, attr);
  result.setAttribute("position", merged);
  result.setIndex(keep);
  return result;
}

function uniform() {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: maps.get("weave"),
    normalMap: maps.get("weave-nr"),
    envMapIntensity: 0.81,
  });
  mat.name = "field kit";
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      finishMetal: { value: maps.get("patina") },
      metalNR: { value: maps.get("patina-nr") },
      fatigues: { value: maps.get("pattern") },
      drops: { value: maps.get("droplets") },
      rain: rainfall,
    });
    const vary = "varying vec3 kit, identity;\n";
    s.vertexShader =
      vary +
      "attribute vec3 finish;\n" +
      s.vertexShader.replace(
        "#include <color_vertex>",
        `
        vColor=color;
        kit=finish;
        identity=instanceColor;
        // A short warm or cool bounce on the forward-facing surfaces. No
        // per-soldier point lights or scene shader changes during a volley.
        identity.z*=max(-normal.z,0.)*(.085+.91*smoothstep(.12,.78,-position.z));
      `,
      );
    s.fragmentShader =
      vary +
      `
      uniform sampler2D finishMetal,metalNR,fatigues,drops;
      uniform float rain;
    ` +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        bool ally=identity.x>0.;
        bool cloth=kit.x<1.5;
        bool band=abs(kit.x-3.)<.25;
        bool lens=kit.x>3.5 && kit.x<4.5;
        vec3 clothTone=ally?vec3(.99,1.14,1.14):vec3(1.99,1.016,.67);
        vec3 dye=clothTone*mix(vec3(.88,.87,.92),vec3(1.19,1.14,1.07),identity.y);
        vec3 coat=cloth?texture2D(map,vUv).rgb:texture2D(finishMetal,vUv).rgb;
        vec3 weave=mapTexelToLinear(vec4(coat,1.)).rgb;
        vec3 nr=cloth?texture2D(normalMap,vUv).rgb:texture2D(metalNR,vUv).rgb;
        if(cloth) {
          // Offset the cloth cut per wearer, not per joint. Webbing keeps a
          // quieter, larger mottling than the sleeves, even in deep shade.
          vec2 cut=vUv*(kit.x>.5?1.:.39)+identity.y*vec2(1.29,.91);
          vec3 printTone=texture2D(fatigues,cut).rgb;
          diffuseColor.rgb*=dye*weave*(kit.x>.5 ? .29+printTone*1.77 : .895+printTone*.86);
        } else if(lens) {
          diffuseColor.rgb*=ally?vec3(.65,1.2,1.7):vec3(1.37,.74,.45);
        } else if(!band) {
          diffuseColor.rgb*=mix(vec3(.46),weave,.81);
        }
      `,
        )
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec3 beads=vec3(.5,.5,0.);
        if(rain>0.){
          beads=texture2D(drops,vUv*.719).rgb;
          beads.b*=rain;
          diffuseColor.rgb*=1.-rain*(cloth?.21:.10);
        }
        if(band) {
          vec3 stripe=ally?vec3(.037,.67,.74):vec3(1.,.121,.041);
          diffuseColor.rgb=stripe*.73;
          totalEmissiveRadiance+=stripe*.16;
        } else if(kit.x>4.5){
          totalEmissiveRadiance+=vec3(.09,.74,.91);
        } else if(lens) {
          totalEmissiveRadiance+=ally?vec3(.013,.049,.058):vec3(.071,.025,.006);
        } else if(cloth) {
          totalEmissiveRadiance+=diffuseColor.rgb*(kit.x>.5?.081:.132);
        }
        vec3 pulse=identity.z>0.?vec3(1.,.37,.064):vec3(.12,.65,1.);
        totalEmissiveRadiance+=pulse*abs(identity.z)*(.044+diffuseColor.rgb*1.15);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        float roughnessFactor=lens?.108:clamp(kit.y*(.62+.55*nr.b)-rain*.11-.51*beads.b,.12,1.);
      `,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor=kit.z;",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        vec2 xy=(nr.xy*2.-1.)*(lens?.013:(cloth?.54:.31));
        xy=mix(xy,(beads.rg*2.-1.)*.82,beads.b);
        normal=perturbNormal2Arb(-vViewPosition,normal,vec3(xy,sqrt(max(.005,1.-dot(xy,xy)))),faceDirection);
      `,
        );
  };
  return mat;
}

export function assemblePatrol(template, patrol, launcher, variants = {}) {
  template.updateMatrixWorld(true);
  patrol.updateMatrixWorld(true);
  launcher.updateMatrixWorld(true);
  const joints = [];
  function add(name, full, grain, coarse, weapon) {
    // Keep the two narrow team strips separate on the compressed rucksack.
    const patches =
      name === "chest" || name === "relayPack" ? 0.006 : undefined;
    const middle = cluster(full, grain, patches);
    const far =
      typeof coarse === "number" ? cluster(full, coarse, patches) : coarse;
    joints.push({ name, levels: [full, middle, far], weapon });
  }
  function socket(node, name) {
    const j = new T.Group();
    j.name = name;
    node.add(j);
    return j;
  }
  for (const node of template.children) {
    const name = node.name;
    const full = combine(node);
    node.clear();
    if (name === "sleeveL") {
      const wrist = socket(node, "elbowL");
      wrist.position.set(...supportElbow);
      socket(wrist, "forearm").position.copy(wrist.position).negate();
      // Only the forearm, watch and glove continue past the elbow cap.
      add(
        "forearm",
        articulate(full, (p, i) => p.getZ(i) < -0.46),
        0.033,
        0.067,
      );
    }
    if (name === "sleeveR") {
      // Keep the normal trigger arm as a single batch. Only units throwing
      // a canister need independent rotation of the right elbow.
      const pivot = socket(node, "castPivot");
      pivot.position.set(...throwingShoulder);
      const upper = socket(pivot, "castUpper");
      upper.position.copy(pivot.position).negate();
      const wrist = socket(upper, "castWrist");
      wrist.position.set(...throwingElbow);
      const lower = socket(wrist, "castLower");
      lower.position.copy(wrist.position).negate();
      upper.visible = lower.visible = false;
      const split = full.clone();
      add(
        "castLower",
        articulate(split, (p, i) => p.getZ(i) < -0.3),
        0.033,
        0.071,
      );
      add("castUpper", split, 0.033, 0.071);
      for (const name of ["canister", "fragmentation"]) {
        socket(node, name).visible = false;
        const item = combine(fieldCanister(name === "canister"));
        joints.push({ name, levels: [item, item, item] });
      }
    }
    if (name === "carried") {
      socket(node, "magazine");
      // In the weapon's own frame only its magazine extends this far down.
      add(
        "magazine",
        articulate(full, (p, i) => p.getY(i) < -0.17),
        0.019,
        0.027,
        "ar",
      );
    }
    // Keep the light authored lower body at long range. In the upper body
    // preserve the independent sleeves: the old low-detail chest had both
    // arms baked in, leaving the hands behind on every reload.
    const far = /^(hip|knee|boot)/.test(name)
      ? combine(
          patrol.getObjectByName(name),
          name.startsWith("boot") ? finish.rubber : finish.camo,
        )
      : name === "carried"
        ? 0.027
        : 0.071;
    // At 30 m the extra clasps and stitched seams are smaller than one
    // pixel. Budget the carrier separately without reducing the hand detail.
    if (name === "chest") add(name, full, 0.061, 0.105);
    else if (name === "carried") add(name, full, 0.019, far, "ar");
    else add(name, full, 0.033, far);
  }
  // The same sights, stocks and magazines as the player's view model.
  // Give each variant its own instance range but reuse the hand sockets.
  for (const [weapon, prop] of Object.entries(variants)) {
    const cassette = prop.getObjectByName("cassette");
    const magazine = new T.Group(),
      carried = new T.Group();
    carried.add(prop);
    carried.updateMatrixWorld(true);
    magazine.attach(cassette);
    magazine.updateMatrixWorld(true);
    for (const [name, root] of [
      ["carried", carried],
      ["magazine", magazine],
    ]) {
      const shape = combine(root);
      shape.scale(0.88, 0.88, 0.88).rotateY(0.119).translate(0, 0.001, -0.011);
      add(name, cluster(shape, 0.007), 0.016, 0.028, weapon);
    }
  }
  const prop = socket(template, "launcher");
  prop.position.set(0.095, 1.428, -0.47);
  prop.rotation.y = 0.119;
  prop.scale.setScalar(0.92);
  prop.visible = false;
  add("launcher", cluster(combine(launcher), 0.007), 0.015, 0.029);
  socket(template, "uplink").visible = false;
  add("uplink", transceiver(), 0.012, 0.023);
  const pack = socket(template, "relayPack");
  pack.position.set(0, 1.306, 0.43);
  pack.rotation.x = -0.136;
  pack.visible = false;
  add("relayPack", relayCase(), 0.023, 0.043);
  return { template, joints };
}

let kit, accessories;
function loadouts() {
  return (accessories ??= fieldAccessories().map(({ name, role, source }) => {
    source.updateMatrixWorld(true);
    const full = combine(source);
    // Use a finer grid on the optics so the two lenses stay separate.
    const middle = cluster(full, role === "smg" ? 0.024 : 0.037);
    return { name, role, levels: [full, middle] };
  }));
}

// The portrait uses the same merged equipment, without adding any props
// to occupied vehicles or between the first-person camera and its sights.
export function portraitKit(rig) {
  const items = loadouts().map(({ name, role, levels }) => {
    const fabric = role === "dmr";
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: fabric ? 0 : 0.38,
      roughness: fabric ? 0.9 : 0.55,
    });
    material.name = fabric ? "camo" : "alloy";
    if (fabric) material.userData.livery = "operator";
    applyFinish(
      material,
      fabric ? "weave" : "patina",
      fabric ? 0.67 : 0.31,
      fabric,
    );
    const item = new T.Mesh(levels[0], material);
    item.castShadow = item.receiveShadow = true;
    item.visible = false;
    rig.getObjectByName(name).add(item);
    return { role, item };
  });
  return (current) => {
    for (const { item, role } of items) item.visible = current === role;
  };
}

function prepare() {
  const rig = assemblePatrol(
    model("operator"),
    model("patrol"),
    model("rift"),
    { smg: model("vx"), dmr: model("s82") },
  );
  return { ...rig, equipped: rig.joints.concat(loadouts()), mat: uniform() };
}

export function patrolRig() {
  kit ??= prepare();
  return kit.template.clone();
}

export function fieldBatches(scene, capacity) {
  kit ??= prepare();
  return [0, 1, 2].map((level) =>
    // Wearables share existing joints. Only submit a batch for a role
    // actually present, and leave the long-range draw list unchanged.
    (level < 2 ? kit.equipped : kit.joints).map(
      ({ name, levels, weapon, role }) => {
        const m = new T.InstancedMesh(levels[level], kit.mat, capacity);
        m.name = name;
        m.userData.weapon = weapon;
        m.userData.role = role;
        m.userData.receivesFlash = !/^(hip|knee|boot)/.test(name);
        m.setColorAt(0, new T.Color());
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.instanceColor.setUsage(T.DynamicDrawUsage);
        m.frustumCulled = m.matrixAutoUpdate = m.visible = false;
        m.castShadow = m.receiveShadow = true;
        m.count = 0;
        scene.add(m);
        return m;
      },
    ),
  );
}
