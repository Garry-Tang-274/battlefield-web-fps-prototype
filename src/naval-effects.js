import { glowMap, rainfall } from "./art.js?rev=20261226-r2";
import { smokeTexture } from "./atmosphere.js?rev=20261226-r2";
import { salvoPoint, BERTHS } from "./flotilla.js?rev=20261226-r2";
import { FLIGHT_TIME } from "./broadside.js?rev=20261226-r2";
import { clamp } from "./core.js?rev=20261226-r2";
import { Yard } from "./shipyard.js?rev=20261226-r2";
const T = window.THREE;

// Sky-facing quads share three draws, even on simultaneous salvos. Rotate
// in view space, so the low-angle feed and the sea reflection see the same hit.
export function puffs(parent, capacity, hot, glow = false) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  );
  const field = (name, n) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(n * capacity), n);
    a.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const centers = field("centerAt", 3),
    sizes = field("sprite", 3),
    tones = field("wash", 4);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: hot ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { field: { value: glow ? glowMap() : smokeTexture() } },
    vertexShader: `
      attribute vec3 centerAt, sprite;
      attribute vec4 wash;
      varying vec4 vTint;
      varying vec2 vUv;
      void main() {
        vec4 center=modelViewMatrix*vec4(centerAt,1.);
        vUv=position.xy*.5+.5;
        float c=cos(sprite.z),s=sin(sprite.z);
        center.xy+=mat2(c,s,-s,c)*(position.xy*sprite.xy)*.5;
        vTint=wash;
        vTint.a*=1.-smoothstep(275.,534.,-center.z);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying vec4 vTint;
      uniform sampler2D field;
      void main(){
        vec4 tex=texture2D(field,vUv);
        gl_FragColor=vec4(tex.rgb*vTint.rgb,tex.a*vTint.a);
      }`,
  });
  const m = new T.Mesh(geometry, mat);
  m.frustumCulled = false;
  m.renderOrder = hot ? (glow ? 156 : 155) : 154;
  m.layers.enable(1);
  parent.add(m);
  let i = 0;
  return {
    put(x, y, z, width, height, angle, r, g, b, a) {
      if (a <= 0.001 || i >= capacity) return;
      centers.setXYZ(i, x, y, z);
      sizes.setXYZ(i, width, height, angle);
      tones.setXYZW(i, r, g, b, a);
      i++;
    },
    flush() {
      m.visible = !!i;
      geometry.instanceCount = i;
      if (i)
        for (const attr of [centers, sizes, tones]) {
          attr.updateRange.count = i * attr.itemSize;
          attr.needsUpdate = true;
        }
      i = 0;
    },
  };
}

export function missile() {
  const a = new Yard();
  a.pole(0, -2.05, 0, 0.24, 3.39, 0xc9d3cf, 12, 0.21);
  a.pole(0, 1.34, 0, 0.21, 0.62, 0x333d3e, 12, 0.018);
  a.pole(0, 0.7, 0, 0.231, 0.21, 0xec8738, 12);
  a.pole(0, -2.19, 0, 0.228, 0.29, 0x48545b);
  a.pole(0, -2.62, 0, 0.041, 0.48, 0xffffcc, 8, 0.19);
  for (const s of [-1, 1]) {
    for (const i of [0, 1]) {
      const pt = (x, y) => (i ? [x * s, y, 0] : [0, y, x * s]);
      const tri = [pt(0.12, -1.91), pt(0.89, -2.11), pt(0.23, -0.71)];
      a.face(0x626d71, ...tri);
      a.face(0x626d71, ...tri.reverse());
    }
  }
  return a.build("Frigate / guided round", false);
}

export function navalEffects(parent) {
  const fog = puffs(parent, 312, false),
    fire = puffs(parent, 124, true),
    glints = puffs(parent, 156, true, true);
  const base = missile(),
    rockets = [base, base.clone(), base.clone()];
  for (const rocket of rockets) {
    parent.add(rocket);
    rocket.layers.enable(1);
  }
  const loc = new T.Vector3(),
    dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const clip = (v) => clamp(v, 0, 1);

  function track(s, lane, t, body, time) {
    salvoPoint(s, lane, t, body.position);
    salvoPoint(s, lane, t + 0.002, dir);
    if (t > 0.997)
      dir.copy(body.position).sub(salvoPoint(s, lane, t - 0.002, loc));
    else dir.sub(body.position);
    dir.normalize();
    body.quaternion.setFromUnitVectors(up, dir);
    const aft = loc.copy(body.position).addScaledVector(dir, -2.37);
    glints.put(aft.x, aft.y, aft.z, 6.4, 6.4, 0, 1.6, 0.74, 0.28, 0.95);
    for (let i = 1; i <= 5; i++) {
      const w = 1.51 - i * 0.19;
      loc.addScaledVector(dir, -0.47);
      glints.put(loc.x, loc.y, loc.z, w, w, 0, 2.7, 1.65, 0.55, 1);
    }
    // Age the samples in seconds, so length is independent of frame rate.
    for (let i = 0; i < 39; i++) {
      const age = i * 0.034,
        mark = t - age / FLIGHT_TIME;
      if (mark < 0) break;
      salvoPoint(s, lane, mark, loc);
      const w = 1.64 + age * 3.4;
      fog.put(
        loc.x + age * 2,
        loc.y + age * 0.56,
        loc.z + w * 0.13 * Math.sin(i * 0.83 + time * 2),
        w,
        w * 1.3,
        time * 0.53 + i * 2.4,
        1.34,
        1.37,
        1.36,
        0.72 * (1 - i / 40),
      );
    }
    if (t < 0.37) {
      const a = salvoPoint(s, lane, 0, loc),
        f = t / 0.37;
      for (let i = 0; i < 14; i++) {
        const k = i * 2.4,
          h = 2.6 + 5 * f;
        fog.put(
          a.x + Math.sin(k) * 5 * f,
          a.y + f * (2 + (i % 5)),
          a.z + Math.cos(k) * 6 * f,
          h,
          h,
          k + f,
          1.21,
          1.16,
          1.05,
          0.7 * (1 - f),
        );
      }
      glints.put(a.x, a.y + 2, a.z, 15, 15, 0, 2.2, 1.24, 0.3, clip(1 - t * 9));
    }
  }

  // One plume per hit location. Repeated strikes on the same deck reinforce
  // the burn, rather than generating an unbounded stack of transparent quads.
  function blaze(s, lane, age, t, hits) {
    const { x, z } = salvoPoint(s, lane, 1, loc);
    const y = lane === 0 ? 9.9 : lane === -1 ? 3.84 : 7.5;
    const ramp = clip(age / 1.55),
      scale = 1 + Math.min(hits - 1, 2) * 0.28;
    const storm = rainfall.value;
    for (let i = 16; i >= 0; i--) {
      const v = (t * 0.146 + i / 17 + lane + 2) % 1;
      if (v > age * 0.37 + 0.05) continue;
      const k = i * 2.37;
      const r = (6 + Math.pow(v, 0.8) * 20) * scale;
      const drift = v * v * (32 + 6 * storm);
      const shade = 0.25 + v * 0.37;
      fog.put(
        x + drift + r * 0.15 * Math.sin(k),
        y + (v * 39 + 1.3) * scale,
        z - drift * 0.34 + Math.cos(k) * r * 0.21,
        r,
        r * 1.1,
        k + v * 0.71,
        shade * 0.94,
        shade,
        shade * 1.055,
        (1 - v * v) * 0.91 * ramp,
      );
    }
    for (let i = 0; i < 9; i++) {
      const v = (t * 1.2 + i * 0.377) % 1;
      const k = i * 3.879 + lane;
      const r = scale * (5.2 - v * 2.3);
      fire.put(
        x + Math.cos(k) * 1.41 + v,
        y + v * 5.7 * scale,
        z + Math.sin(k) * 2.44,
        r,
        r * 1.45,
        k + v * 2.6,
        2.4,
        0.64 - 0.36 * v,
        0.027,
        (1 - v * v) * 0.91,
      );
    }
    glints.put(
      x,
      y + 1.4,
      z,
      19 * scale,
      14 * scale,
      0,
      1.16,
      0.34,
      0.04,
      0.67 + Math.cos(29 * t) * 0.039,
    );
    if (age > 2.38) return;
    const heat = clip(1 - age / 1.25),
      burst = clip(age / 0.33);
    glints.put(x, y + 2, z, 62, 62, 0, 1.85, 1.32, 0.85, clip(1 - age * 2.5));
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        d = burst * (3 + (i % 6)) * (0.83 + age * 0.7),
        dx = x + Math.sin(a) * d,
        dz = z + Math.cos(a) * d,
        rise = y + burst * (i % 5) * 1.6 + age * (3 + (i % 4));
      const r = 4 + burst * (6 + (i % 5)) + age * 4;
      fire.put(
        dx,
        rise,
        dz,
        r,
        r * 1.19,
        a + age,
        2.17,
        1.12 * heat,
        0.11 * heat,
        0.84 * heat,
      );
      fog.put(
        dx,
        rise + 1,
        dz,
        r * 1.36,
        r * 1.24,
        a + age * 0.53,
        0.63,
        0.57,
        0.53,
        (1 - age / 2.38) * burst * 0.55,
      );
    }
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        v = 2.8 + (i % 14),
        h = 4 + (i % 7) * 3.65;
      const yy = y + age * (h - age * 9.8);
      if (yy < -1.8) continue;
      glints.put(
        x + v * age * Math.sin(a),
        yy,
        z + v * age * Math.cos(a),
        0.57,
        2.4,
        a,
        2,
        1.24,
        0.47,
        clip(1 - age * 0.62),
      );
    }
  }
  return (b, t) => {
    for (let i = 0; i < 3; i++) {
      const q = b.lanes[i],
        body = rockets[i];
      body.visible = q?.phase === "flight";
      if (body.visible)
        track(q.side, q.lane, 1 - q.left / FLIGHT_TIME, body, t);
    }
    for (const { team } of BERTHS) {
      const list = b.hits[team === 1 ? "blue" : "red"];
      if (!list.length) continue;
      for (let lane = -1; lane <= 1; lane++) {
        let latest = -1,
          n = 0;
        for (const h of list)
          if (h.lane === lane) {
            latest = h.time;
            n++;
          }
        if (n) blaze(team, lane, t - latest, t, n);
      }
    }
    fog.flush();
    fire.flush();
    glints.flush();
  };
}
