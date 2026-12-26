import { stencilMap } from "./art.js?rev=20261226-r3";
import { WATER } from "./theatre.js?rev=20261226-r3";
import { swellShader } from "./swell.js?rev=20261226-r3";
import { rng, surfaceHeight } from "./core.js?rev=20261226-r3";
import { footprint } from "./walker.js?rev=20261226-r3";

const T = window.THREE;

// A single atlas and draw call for boots, wheels, track plates and froth.
const BOOT = 0,
  TYRE = 1,
  TREAD = 2,
  FOAM = 3;
function impressions() {
  return stencilMap("track-stencil", 1024, 384, (c) => {
    c.fillStyle = "#fff";
    c.save();
    c.translate(128, 192);
    c.beginPath();
    c.ellipse(0, -76, 79, 105, 0, 0, Math.PI * 2);
    c.moveTo(68, 108);
    c.ellipse(0, 108, 68, 65, 0, 0, Math.PI * 2);
    c.clip();
    c.globalAlpha = 0.22;
    c.fillRect(-80, -183, 160, 365);
    c.globalAlpha = 0.88;
    for (let row = -6; row <= 6; row++) {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(37 * side, 29 * row);
        c.rotate(0.35 * side * (row > 0 ? 1 : -1));
        c.fillRect(-27, -9, 54, 18);
        c.restore();
        c.fillRect(side * 71 - 8, row * 29, 16, 19);
      }
    }
    c.restore();
    c.fillStyle = "rgba(255,255,255,.25)";
    c.fillRect(273, 0, 222, 384);
    c.fillStyle = "rgba(255,255,255,.86)";
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(384 + side * 55, i * 64 + 32);
        c.rotate((i % 2 ? 1 : -1) * 0.18 * side);
        c.fillRect(-48, -20, 96, 40);
        c.fillRect(55 * side - 8, -13, 16, 26);
        c.restore();
      }
    }
    const random = rng(386);
    c.fillStyle = "rgba(255,255,255,.29)";
    c.fillRect(524, 0, 232, 384);
    c.fillStyle = "rgba(255,255,255,.94)";
    for (let y = 0; y < 384; y += 96) {
      c.fillRect(518, y + 11, 244, 15);
      c.fillRect(518, y + 69, 244, 15);
      for (let i = 0; i < 3; i++) c.fillRect(526 + 79 * i, y + 29, 70, 37);
    }
    for (let i = 0; i < 1500; i++) {
      const r = 2 + random() ** 4 * 35,
        u = random() * 2 - 1,
        v = random() * 384;
      c.fillStyle = "rgba(255,255,255," + 0.51 * (1 - u * u) + ")";
      c.beginPath();
      c.ellipse(896 + u * (119 - r), v, r * 0.75, r, 0.47, 0, Math.PI * 2);
      c.fill();
    }
    const pixels = c.getImageData(0, 0, 1024, 384);
    for (let i = 3; i < pixels.data.length; i += 4)
      pixels.data[i] *= 0.36 + 0.64 * random();
    c.putImageData(pixels, 0, 0);
  });
}

// One bounded decal batch, even when the squad crosses fresh tracks.
// Only movement writes vertices. The match clock handles fading and pause.
export function createTracks(scene, world) {
  const count = 1536;
  const geometry = new T.BufferGeometry();
  const attribute = (name, n) => {
    const a = new T.BufferAttribute(new Float32Array(count * 4 * n), n);
    a.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const position = attribute("position", 3);
  const uv = attribute("uv", 2);
  const history = attribute("history", 4);
  const spread = attribute("spread", 2);
  const indices = [];
  for (let i = 0; i < count * 4; i += 4)
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geometry.setIndex(indices);
  const clock = { value: 0 };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock, rain: world.rain, ink: { value: impressions() } },
      vertexShader: `
      uniform float clock,rain;
      ${swellShader}
      attribute vec4 history;
      attribute vec2 spread;
      varying vec2 coords;
      varying float strength;
      varying float silt;
      void main() {
        coords=uv;
        silt=history.w;
        float t=(clock-history.x)*history.y;
        strength=history.z*(1.-smoothstep(.48,1.,t))*
          (1.-smoothstep(23.,43.,distance(position,cameraPosition)));
        vec3 world=position;
        if(silt<0.) {
          world.xz+=spread*clamp(t,0.,1.);
          world.y+=swellAt(world.xz,clock,rain);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      fragmentShader: `
      varying vec2 coords;
      varying float strength;
      varying float silt;
      uniform sampler2D ink;
      void main() {
        vec3 falloff=mix(vec3(.038,.031,.024),vec3(.318,.277,.211),silt);
        if(silt<0.)falloff=vec3(.77,.88,.87);
        gl_FragColor=vec4(falloff,strength*texture2D(ink,coords).a);
      }`,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      toneMapped: false,
    }),
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  let head = 0;
  const center = new T.Vector3();
  let trails;
  function reset() {
    head = 0;
    trails = new WeakMap();
    geometry.setDrawRange(0, 0);
    clock.value = 0;
  }
  function stamp(a, b, print, grip = 0) {
    const wake = print === FOAM,
      tyre = print !== BOOT;
    const floor = world.floorAt(b);
    if (!wake && floor === "water") return;
    if (
      !wake &&
      Math.abs(surfaceHeight(a.x, a.z) - surfaceHeight(b.x, b.z)) > 0.72
    )
      return;
    const soft = floor === "grass" || floor === "sand";
    const wet = world.rain.value;
    if (!soft && !wet && !tyre) return;
    const opacity = wake
      ? grip
      : tyre
        ? (soft ? 0.74 : 0.14 + 0.33 * wet) + grip
        : soft
          ? 0.84
          : (world.indoors(b) ? 0.14 : 0.59) * wet;
    const silt = wake ? -1 : floor === "grass" ? 0.39 : soft || tyre ? 0 : 1;
    const duration = wake ? 2.05 : tyre ? 9 : soft ? 17 : 5;
    const base = (head++ % count) * 4;
    for (let i = 0; i < 4; i++) {
      const p = i < 2 ? a : b;
      const side = i % 2 ? 1 : -1;
      const x = p.x + side * p.dx,
        z = p.z + side * p.dz;
      position.setXYZ(
        base + i,
        x,
        wake ? WATER + 0.018 : surfaceHeight(x, z) + 0.011,
        z,
      );
      uv.setXY(
        base + i,
        (print + 0.5 + side * 0.492) / 4,
        i < 2 ? 0.002 : 0.998,
      );
      if (wake) {
        // Adjacent quads share both the age and drift of their common edge.
        const drift = p.outward * 4.92 + side * 1.95;
        spread.setXY(base + i, p.dx * drift, p.dz * drift);
      }
      history.setXYZW(
        base + i,
        wake ? p.time : clock.value,
        1 / duration,
        Math.min(1, wake ? p.strength : opacity),
        silt,
      );
    }
    geometry.setDrawRange(0, Math.min(head, count) * 6);
    position.needsUpdate = uv.needsUpdate = history.needsUpdate = true;
    if (wake) spread.needsUpdate = true;
  }
  function boot(foot) {
    foot.updateWorldMatrix(true, false);
    center.set(0, 0, -0.064).applyMatrix4(foot.matrixWorld);
    if (Math.abs(center.y - surfaceHeight(center.x, center.z)) > 0.135) return;
    const basis = foot.matrixWorld.elements;
    const dx = basis[0] * 0.126,
      dz = basis[2] * 0.126;
    stamp(
      { x: center.x - dz * 1.39, z: center.z + dx * 1.39, dx, dz },
      { x: center.x + dz * 1.39, z: center.z - dx * 1.39, dx, dz },
      BOOT,
    );
  }
  function drive(j, braking) {
    const wake = j.afloat;
    if (j.chassis.air || (j.chassis.amphibious && !j.chassis.foil && !wake)) {
      trails.delete(j);
      return;
    }
    const c = Math.cos(j.yaw),
      s = Math.sin(j.yaw),
      speed = Math.abs(j.speed);
    if (j.chassis.walker) {
      if (!j.planted) return;
      // The two diagonal pads land together. These are discrete impressions,
      // not continuous caterpillar tracks stretching through the return arc.
      for (const side of [-1, 1]) {
        const { x, z } = footprint(j, side);
        const dx = 0.296 * c,
          dz = -0.296 * s;
        stamp(
          { x: x - dz * 1.13, z: z + dx * 1.13, dx, dz },
          { x: x + dz * 1.13, z: z - dx * 1.13, dx, dz },
          TREAD,
          0.13,
        );
      }
      return;
    }
    const print = wake ? FOAM : j.chassis.tracked ? TREAD : TYRE;
    const width = wake
      ? j.chassis.foil
        ? 0.73 + j.foil * 0.35
        : 0.76
      : j.chassis.tracked
        ? 0.265
        : j.chassis.bike
          ? 0.106
          : j.id === "mako"
            ? 0.143
            : 0.224;
    const grip = wake
      ? j.chassis.foil
        ? Math.min(0.76, speed * 0.031)
        : Math.min(0.42, speed * 0.025)
      : braking
        ? Math.min(0.66, speed * 0.091)
        : Math.min(0.32, Math.abs(j.drift) * 0.16);
    const count = wake
      ? j.chassis.foil
        ? 4
        : 2
      : (j.contactPatch?.length ?? 2);
    let trace = trails.get(j);
    if (!trace || trace.wake !== wake) {
      trace = { wake, rear: [] };
      trails.set(j, trace);
    }
    const { rear } = trace;
    // Join each end to its previous contact patch rather than the centre of
    // the car. The two edges of a wake spread outward as they age on the GPU.
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const bow = wake && i >= 2;
      const patch = wake
        ? null
        : (j.contactPatch?.[i] ?? j.wheels[i * 2 + 1].position);
      const u = wake
          ? side * (bow ? 1.49 : j.chassis.foil ? 1.17 : 0.97)
          : patch.x,
        // Start the strip under the hull so the stern cannot outrun the
        // last strip while it waits for the next 0.79 m sampling interval.
        v = wake
          ? Math.sign(j.speed) * (bow ? -1.29 : j.chassis.foil ? 2.41 : 2.14)
          : patch.z;
      const x = j.x + u * c + v * s,
        z = j.z - u * s + v * c;
      const last = rear[i];
      const d = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
      if (d < (wake ? 0.79 : 0.4)) continue;
      const span = bow ? 0.42 : width;
      const next = { x, z, dx: span * c, dz: -span * s, time: clock.value };
      if (wake) {
        next.outward = side * (bow ? 2.21 + speed * 0.106 : 1);
        next.strength = bow ? grip * 0.87 : grip;
      }
      if (d < (wake ? 1.43 : 0.95) && clock.value - last.time < 0.8)
        stamp(last, next, print, grip);
      rear[i] = next;
    }
  }
  function update(time) {
    clock.value = time;
  }
  reset();
  return { boot, drive, update, reset, clock };
}
