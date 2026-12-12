import { canvasMap } from "./art.js?rev=20261213-r4";
import { rng, surfaceHeight } from "./core.js?rev=20261213-r4";

const T = window.THREE;

// The left half is a boot sole. The right half is a repeating run of six
// tyre lugs, with the same alternating slant as the scout wheels.
function impressions() {
  return canvasMap(512, 384, (c) => {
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
    const pixels = c.getImageData(0, 0, 512, 384);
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
  const indices = [];
  for (let i = 0; i < count * 4; i += 4)
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geometry.setIndex(indices);
  const clock = { value: 0 };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock, ink: { value: impressions() } },
      vertexShader: `
      uniform float clock;
      attribute vec4 history;
      varying vec2 coords;
      varying float strength;
      varying float silt;
      void main() {
        coords=uv;
        silt=history.w;
        float t=(clock-history.x)*history.y;
        strength=history.z*(1.-smoothstep(.48,1.,t))*
          (1.-smoothstep(23.,43.,distance(position,cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 coords;
      varying float strength;
      varying float silt;
      uniform sampler2D ink;
      void main() {
        vec3 falloff=mix(vec3(.038,.031,.024),vec3(.318,.277,.211),silt);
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
  const rear = [null, null];
  function reset() {
    head = 0;
    rear.fill(null);
    geometry.setDrawRange(0, 0);
    clock.value = 0;
  }
  function stamp(a, b, tyre, grip = 0) {
    const h = surfaceHeight(b.x, b.z);
    if (Math.abs(h - surfaceHeight(a.x, a.z)) > 0.01) return;
    const floor = world.floorAt(b);
    const soft = floor === "grass" || floor === "sand";
    const wet = !!world.rain.value;
    if (!soft && !wet && !tyre) return;
    const opacity = tyre
      ? (soft ? 0.74 : wet ? 0.47 : 0.14) + grip
      : soft
        ? 0.84
        : world.indoors(b)
          ? 0.14
          : 0.59;
    const silt = floor === "grass" ? 0.39 : soft || tyre ? 0 : 1;
    const duration = tyre ? 9 : soft ? 17 : 5;
    const base = (head++ % count) * 4;
    for (let i = 0; i < 4; i++) {
      const p = i < 2 ? a : b;
      const side = i % 2 ? 1 : -1;
      position.setXYZ(
        base + i,
        p.x + side * p.dx,
        h + 0.007,
        p.z + side * p.dz,
      );
      uv.setXY(
        base + i,
        (tyre ? 0.75 : 0.25) + side * 0.247,
        i < 2 ? 0.002 : 0.998,
      );
      history.setXYZW(
        base + i,
        clock.value,
        1 / duration,
        Math.min(1, opacity),
        silt,
      );
    }
    geometry.setDrawRange(0, Math.min(head, count) * 6);
    position.needsUpdate = uv.needsUpdate = history.needsUpdate = true;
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
      false,
    );
  }
  function drive(scout, braking) {
    const c = Math.cos(scout.yaw),
      s = Math.sin(scout.yaw);
    const grip = braking
      ? Math.min(0.66, Math.abs(scout.speed) * 0.091)
      : Math.min(0.32, Math.abs(scout.drift) * 0.16);
    // Join each end to the previous wheel cross-section, not the centre
    // of the car. This keeps arcs continuous, also when reversing.
    for (let i = 0; i < 2; i++) {
      const wheel = scout.wheels[i * 2 + 1].position;
      const x = scout.x + wheel.x * c + wheel.z * s;
      const z = scout.z - wheel.x * s + wheel.z * c;
      const last = rear[i];
      const d = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
      if (d < 0.4) continue;
      const next = { x, z, dx: 0.224 * c, dz: -0.224 * s };
      if (d < 0.83) stamp(last, next, true, grip);
      rear[i] = next;
    }
  }
  function update(time, driving) {
    clock.value = time;
    if (!driving) rear.fill(null);
  }
  reset();
  return { boot, drive, update, reset };
}
