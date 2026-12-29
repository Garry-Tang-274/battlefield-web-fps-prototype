import { clamp, rng } from "./core.js?rev=20261229-r4";
import {
  canvasMap,
  scan,
  tile,
  srgb,
  maps,
  rainfall,
} from "./art.js?rev=20261229-r4";
import { smokeTexture } from "./atmosphere.js?rev=20261229-r4";
import { tumble } from "./breach.js?rev=20261229-r4";
import {
  barrierBase,
  barrierHeight,
  roadPaint,
  roadShell,
} from "./road-kit.js?rev=20261229-r4";
const T = window.THREE;

// Project the mark onto the actual scanned surface rather than leaving a
// flat decal hovering over the sloping shoulder of a concrete block.
let fractures;
function fractureMap() {
  return canvasMap(256, 256, (c) => {
    const r = rng(32841);
    c.translate(128, 128);
    const soot = c.createRadialGradient(0, 0, 1, 0, 0, 106);
    soot.addColorStop(0, "#000000f5");
    soot.addColorStop(0.29, "#181716ae");
    soot.addColorStop(1, "#413c3900");
    c.fillStyle = soot;
    c.fillRect(-112, -112, 224, 224);
    for (let i = 0; i < 16; i++) {
      c.rotate(0.22 + r() * 0.34);
      let x = 0;
      const len = 4 + Math.floor(7 * r());
      for (let j = 0; j < len; j++) {
        const y = j * 10;
        const nx = x + (r() - 0.5) * 16;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(nx, y + 10);
        if (r() < 0.29) c.lineTo(nx + 11 * r(), y + 25 * r());
        c.lineWidth = (1 - j / len) * 3 + 0.51;
        c.strokeStyle = "#100f0ddc";
        c.stroke();
        x = nx;
      }
    }
    for (let i = 0; i < 700; i++) {
      const theta = r() * Math.PI * 2,
        d = r() ** 2 * 92,
        s = (1 - d / 98) * r() * 8;
      c.fillStyle = r() > 0.72 ? "#ffe4b975" : "#0b0805a8";
      c.fillRect(Math.cos(theta) * d, Math.sin(theta) * d, s, s * 0.68);
    }
  });
}

// Keep the wrinkles and occlusion of the filled sacks, replace the printed
// cement label with field canvas. Thrown sacks share the same material.
function canvasBag(source) {
  const mat = source.clone();
  mat.map = maps.get("weave");
  mat.color.copy(srgb(0xab9d77));
  return mat;
}
export function scar(m, first, detail) {
  if (
    !first.barricade ||
    first.barricade.kind === "seal" ||
    m.material.transparent
  )
    return;
  const sack = first.surface === "sand";
  const distant = detail === "silhouette";
  if (distant) {
    if (sack) return;
    m.geometry = roadShell();
    m.material = scan("barrier").getObjectByName(
      "concrete_road_barrier_02",
    ).material;
  }
  fractures ??= fractureMap();
  const signs = roadPaint();
  const mat = (m.material = sack ? canvasBag(m.material) : m.material.clone());
  mat.customProgramCacheKey = () => "breach";
  mat.onBeforeCompile = (s) => {
    s.uniforms.fractures = { value: fractures };
    s.uniforms.roadSigns = { value: signs };
    s.uniforms.abrasion = { value: maps.get("wear") };
    s.uniforms.rainfall = rainfall;
    s.uniforms.isBag = { value: sack };
    s.uniforms.midHeight = {
      value: sack ? 0 : barrierBase + barrierHeight / 2,
    };
    // A scan spans -1..1; the short proxy's matrix already scales by 0.98.
    s.uniforms.halfSpan = { value: distant ? 0.5 / 0.98 : 1 };
    // One instance stream for both intact and damaged cover. The sign
    // selects the street axis; the fractional part carries the severity.
    const common = "varying vec4 vBlock; uniform bool isBag;\n";
    s.vertexShader =
      common +
      "uniform float halfSpan,midHeight;\n" +
      s.vertexShader.replace(
        "#include <color_vertex>",
        `
      vec3 at=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec3 center=instanceMatrix[3].xyz;
      vec3 local=at-center;
      bool along=instanceColor.z<0.;
      float label=abs(instanceColor.z);
      float depth=fract(label)*2.;
      vec2 p=vec2(along?at.z:at.x,at.y)-instanceColor.xy;
      float side=along?-local.x:local.z;
      float u=(along?local.z:local.x)/(halfSpan*length(instanceMatrix[0].xz));
      if(isBag) u=fract(dot(center,vec3(1.7,2.34,1.19)));
      vBlock=vec4(u,local.y+midHeight,side,floor(label)-1.);
      vColor=vec3(p,depth);`,
      );
    s.fragmentShader =
      common +
      "uniform sampler2D fractures, roadSigns, abrasion; uniform float rainfall;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      float rim=smoothstep(.82,1.,abs(vBlock.x));
      if(isBag){
        vec3 cloth=mix(vec3(.58,.62,.53),vec3(1.18,1.04,.9),vBlock.x);
        diffuseColor.rgb*=cloth*(.53+.47*smoothstep(-.1225,.0075,vBlock.y));
      }else{
        float slot=floor(vBlock.w+.5), h=vBlock.y;
        float outer=slot<4.?sign(vBlock.z):(slot<8.?-1.:1.);
        float u=vBlock.x*outer;
        float wrap=rim*(.36-abs(vBlock.z))*.24;
        vec2 uv=clamp(vec2(.5+.399*u+wrap*sign(u),h),.025,.975);
        uv=(uv+vec2(mod(slot,4.),step(3.5,slot)))*vec2(.25,.5);
        vec4 enamel=texture2D(roadSigns,uv);
        vec3 wear=texture2D(abrasion,vec2(vBlock.x+.37*vBlock.z,h)+slot*.174).rgb;
        vec3 pigment=enamel.rgb*enamel.rgb*(.51+diffuseColor.rgb*1.29);
        float coverage=clamp(.44+.84*wear.r-wear.g-.5*wear.b,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment,enamel.a*coverage);
        float foot=1.-smoothstep(.01,.24,h+.13*(wear.r-.5));
        diffuseColor.rgb*=vec3(1.)-foot*vec3(.54,.59,.63);
        diffuseColor.rgb*=(.87+.2*wear.r-.16*rim);
      }
      diffuseColor.rgb*=1.-.23*rainfall;
      if(vColor.z>0.){
        vec2 d=vColor.xy;
        d.x+=isBag?.66*(abs(vBlock.z)-.27):sign(vBlock.x)*rim*(.31-abs(vBlock.z));
        vec4 mark=texture2D(fractures,.5+d/(.65+1.16*vColor.z));
        diffuseColor.rgb=mix(diffuseColor.rgb,mark.rgb*.42,mark.a*(.64+.36*vColor.z));
      }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor*=1.-rainfall*(isBag?.09:.28);",
        );
  };
  m.setColorAt(0, new T.Color());
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  return (i, b) => {
    const { hit, row, max, health, coat = 0 } = b.barricade;
    const u = hit ? Math.fround(row.along ? hit.z : hit.x) : 0;
    const v = hit ? Math.fround(hit.y) : 0;
    const code = 1 + coat + (1 - health / max) * 0.5;
    const amount = Math.fround(code * (row.along ? -1 : 1));
    const a = m.instanceColor;
    if (a.getX(i) === u && a.getY(i) === v && a.getZ(i) === amount) return;
    a.setXYZ(i, u, v, amount);
    a.needsUpdate = true;
  };
}

function fragments() {
  const geo = new T.DodecahedronGeometry(0.56);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = 0.85 + 0.22 * Math.sin(x * 19 + y * 23 + z * 11);
    p.setXYZ(i, x * k + z * 0.19, y * k, z * k);
    uv.setXY(i, uv.getX(i) * 0.42, uv.getY(i) * 0.42);
  }
  geo.computeVertexNormals();
  return geo;
}

function chalk() {
  const mat = new T.MeshBasicMaterial({
    map: smokeTexture(),
    transparent: true,
    depthWrite: false,
  });
  // The unused third scale of a flat billboard carries local opacity.
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying float opacityK;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nopacityK=length(instanceMatrix[2].xyz);",
      );
    s.fragmentShader =
      "varying float opacityK;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.a*=opacityK;",
      );
  };
  return mat;
}

function batch(parent, name, capacity, geometry, material) {
  const m = new T.InstancedMesh(geometry, material, capacity);
  m.name = name;
  m.visible = false;
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = !material.transparent;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.setColorAt(0, new T.Color());
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  m.count = 0;
  parent.add(m);
  const list = [];
  let next = 0;
  function take() {
    const i = next++ % capacity;
    return (list[i] ??= { tint: new T.Color() });
  }
  function publish(n) {
    m.visible = !!n;
    m.count = n;
    if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  return {
    m,
    list,
    take,
    publish,
    reset() {
      list.length = next = 0;
      publish(0);
    },
  };
}

function residue() {
  const map = canvasMap(256, 128, (c) => {
    const r = rng(24272);
    c.scale(2, 1);
    const wash = c.createRadialGradient(64, 64, 7, 64, 64, 64);
    wash.addColorStop(0, "#ffffffa3");
    wash.addColorStop(0.6, "#ffffff48");
    wash.addColorStop(1, "#ffffff00");
    c.fillStyle = wash;
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 690; i++) {
      const x = 6 + r() * 116,
        y = 63 + (r() + r() - 1) * 59;
      const radius = 1 - Math.hypot(x - 64, y - 64) / 65;
      if (radius <= 0) continue;
      c.fillStyle = r() > 0.74 ? "#ffffff76" : "#ffffffdf";
      c.fillRect(x, y, 0.37 + r() * radius * 2.4, 0.74 + r() * radius * 4);
    }
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}
export function breachView(parent, walls, rain, capacity) {
  const stone = batch(parent, "Spall", 192, fragments(), tile("shale"));
  const scanBag = scan("sack").getObjectByName("cement_bag");
  const bags = batch(
    parent,
    "Loose sacks",
    38,
    scanBag.geometry,
    canvasBag(scanBag.material),
  );
  const bagSize = scanBag.geometry.boundingBox.getSize(new T.Vector3());
  const dust = batch(parent, "Dust", 56, new T.PlaneGeometry(), chalk());
  const stains = batch(
    parent,
    "Buried dust",
    capacity,
    new T.PlaneGeometry(),
    residue(),
  );
  const pose = new T.Object3D(),
    eye = new T.Vector3(),
    r = rng(233718);
  let active = false;
  function scatter(item, origin, power) {
    const { hit, row, collider: b } = item;
    const sand = item.kind === "revetment",
      tall = item.kind === "seal",
      down = b.disabled;
    if (down) {
      pose.position.set(item.x, item.y + 0.019, item.z);
      pose.rotation.set(-Math.PI / 2, row.along ? Math.PI / 2 : 0, 0, "YXZ");
      pose.scale.set(item.span * 1.53, 2.12, 1);
      pose.updateMatrix();
      const n = stains.m.count;
      stains.m.setMatrixAt(n, pose.matrix);
      stains.m.setColorAt(n, srgb(sand ? 0x564326 : 0x12171a));
      stains.publish(n + 1);
    }
    if (eye.distanceToSquared(item) > 132 ** 2) return;
    const kick = clamp(power / 108, 0.44, 1.52);
    const axis = row.along ? "x" : "z";
    const side = Math.sign(origin[axis] - item[axis]) || 1;
    function place(q) {
      const shift = (r() - 0.5) * (down ? item.span * 0.83 : 0.32);
      const normal = down ? (r() - 0.5) * 0.42 : side * (sand ? 0.51 : 0.6);
      q.x = (down ? item.x : hit.x) + (row.along ? normal : shift);
      q.z = (down ? item.z : hit.z) + (row.along ? shift : normal);
      q.y = down
        ? item.y + 0.18 + r() * (tall ? 2.55 : 0.68)
        : clamp(hit.y, item.y + 0.19, b.maxY);
      const speed = kick / (0.66 + Math.hypot(q.x - origin.x, q.z - origin.z));
      q.vx = (q.x - origin.x) * speed * 2.7;
      q.vz = (q.z - origin.z) * speed * 2.7;
    }
    active = true;
    for (let i = 0; i < (down ? 23 : 5); i++) {
      const soft = down && sand && i < 7;
      const q = (soft ? bags : stone).take();
      place(q);
      const hefty = down && i < (tall ? 6 : 8);
      q.size = soft
        ? 0.49 + r() * 0.28
        : hefty
          ? tall
            ? 0.22 + r() * 0.29
            : 0.29 + r() * 0.39
          : 0.044 + r() * 0.119;
      q.height =
        q.size * (soft ? 0.22 : tall ? 0.12 + r() * 0.17 : 0.24 + r() * 0.28);
      q.depth = q.size * (soft ? 0.81 : 0.37 + r() * 0.54);
      q.soft = soft;
      q.rest = false;
      // Large pieces drop close to the original plinth. Faster gravel
      // sprays radially and skips over the apron.
      const speed = hefty ? 0.19 + r() * 0.57 : 1 + r() * 1.7;
      q.vx = q.vx * speed + (r() - 0.5) * speed * 3;
      q.vz = q.vz * speed + (r() - 0.5) * speed * 3;
      q.vy = 0.97 + speed * (0.75 + r() * 1.42);
      q.angle = r() * Math.PI;
      q.spin = (r() - 0.5) * 26;
      q.yaw = r() * Math.PI * 2;
      q.tint
        .setHex(
          soft
            ? 0xefece4
            : sand
              ? 0xf4d194
              : tall
                ? i % 4
                  ? 0x79968c
                  : 0xf6b943
                : 0xe7eaf0,
        )
        .convertSRGBToLinear()
        .multiplyScalar((0.42 + r() * 0.94) * (1 - rain.value * 0.22));
    }
    for (let i = 0; i < (down ? 10 : 3); i++) {
      const q = dust.take();
      place(q);
      q.t = 0;
      q.life =
        (down ? 1.1 + r() * 0.79 : 0.36 + r() * 0.38) * (1 - rain.value * 0.29);
      q.size = down ? 1.23 + r() * 1.68 : 0.52 + r() * 0.74;
      q.vy = 0.32 + r() * 0.98;
      q.roll = r() * Math.PI * 2;
      q.tint
        .copy(srgb(sand ? 0xc09a70 : 0xbab7ae))
        .multiplyScalar((0.47 + r() * 0.32) * (1 - 0.53 * rain.value));
    }
  }
  function update(dt, camera) {
    eye.copy(camera.position);
    if (!active) return;
    active = false;
    for (const pool of [stone, bags]) {
      let n = 0;
      for (const q of pool.list) {
        tumble(q, dt, walls);
        if (!q.rest) active = true;
        pose.position.copy(q);
        pose.rotation.set(
          q.rest ? 0 : q.angle,
          q.yaw,
          q.rest ? 0 : q.angle * 0.7,
          "YXZ",
        );
        if (q.soft) pose.scale.set(q.depth, q.height, q.size).divide(bagSize);
        else pose.scale.set(q.size, q.height, q.depth);
        pose.updateMatrix();
        pool.m.setMatrixAt(n, pose.matrix);
        pool.m.setColorAt(n++, q.tint);
      }
      pool.publish(n);
    }
    let n = 0;
    for (const q of dust.list) {
      q.t += dt;
      if (q.t >= q.life) continue;
      active = true;
      const u = q.t / q.life,
        reach = (1 - Math.exp(-q.t * 3.6)) * 0.39;
      pose.position.set(
        q.x + q.vx * reach + q.t * 0.83,
        q.y + q.vy * q.t,
        q.z + q.vz * reach,
      );
      pose.quaternion.copy(camera.quaternion);
      pose.rotateZ(q.roll + 0.33 * q.t);
      const size = q.size * (0.41 + Math.sqrt(u) * 1.08);
      const alpha =
        0.74 *
        (1 - u) ** 2 *
        clamp((eye.distanceTo(pose.position) - 0.31) * 1.8, 0, 1);
      if (alpha < 0.01) continue;
      pose.scale.set(size, size, alpha);
      pose.updateMatrix();
      dust.m.setMatrixAt(n, pose.matrix);
      dust.m.setColorAt(n++, q.tint);
    }
    dust.publish(n);
  }
  function reset() {
    active = false;
    for (const pool of [dust, bags, stone, stains]) pool.reset();
  }
  return { scatter, update, reset };
}
