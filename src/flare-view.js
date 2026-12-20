import { castWorld, surfaceHeight } from "./core.js?rev=20261220-r1";
import { FLARE_BURN } from "./decoys.js?rev=20261220-r1";
import { twilight } from "./daylight.js?rev=20261220-r1";
import { WATER } from "./theatre.js?rev=20261220-r1";

const T = window.THREE;
const step = 1 / 32,
  linger = 1.35;
// Delay, lateral throw, aft throw, lift. The three pairs share the
// release sound's beats, then peel away at different rates.
const pairs = [
  [0, 19, 8, 4.3],
  [0.155, 14, 9.2, 0.65],
  [0.32, 11, 5.7, -2],
];
// Port/starboard ejectors relative to the hull's ground datum.
const racks = {
  petrel: [0.84, 1.18, 1.16],
  kite: [1, 1.42, 1.76],
  osprey: [1.29, 1.44, 2.53],
  peregrine: [1.63, 1.32, 2.86],
};

// Build the paths once in world space. A bank, seat change or kill
// must not tow already-ejected lights around behind the airframe.
function release(id, e, walls) {
  const [span, height, tail] = racks[id];
  const s = Math.sin(e.yaw),
    c = Math.cos(e.yaw);
  const gain = id === "peregrine" ? 1.42 : id === "osprey" ? 1.16 : 1;
  const trails = [],
    dir = new T.Vector3();
  for (const [delay, side, aft, lift] of pairs)
    for (const sign of [-1, 1]) {
      const phase = side * sign + e.at * 7;
      const points = [];
      for (let i = 0; i * step < FLARE_BURN - delay + step; i++) {
        const t = i * step;
        const slip = (1 - Math.exp(-1.04 * t)) / 1.04;
        const carry = delay + (1 - Math.exp(-1.37 * t)) / 1.37;
        const across = sign * (span + gain * side * slip);
        const along = tail + gain * aft * slip;
        const p = new T.Vector3(
          e.x + c * across + s * along + e.vx * carry,
          e.y + height + e.vy * carry + lift * slip - 3.3 * t * t,
          e.z - s * across + c * along + e.vz * carry,
        );
        if (p.y < Math.max(WATER, surfaceHeight(p.x, p.z)) + 0.17) break;
        if (i && walls) {
          const a = points[i - 1];
          const distance = dir.subVectors(p, a).length();
          if (castWorld(a, dir.normalize(), walls, distance, 0.08)) break;
        }
        points.push(p);
      }
      if (points.length > 1)
        trails.push({
          points,
          phase,
          delay,
          end: Math.min((points.length - 1) * step, FLARE_BURN - delay),
        });
    }
  return trails;
}

// One instanced pass. Premultiplied smoke absorbs the background;
// the glow is additive around a denser, hot centre. No scene lights.
const vertexShader = `
  attribute vec3 startPoint, endPoint;
  attribute vec4 shape;
  varying vec2 q;
  varying vec4 data;
  uniform float haze;
  void main() {
    vec3 a = (viewMatrix * vec4(startPoint, 1.)).xyz;
    vec3 b = (viewMatrix * vec4(endPoint, 1.)).xyz;
    vec3 p = .5 * (a + b);
    float depth = -p.z;
    vec2 d = b.xy - a.xy + p.xy * (b.z - a.z) / max(.1, depth);
    float len = length(d);
    vec2 axis = len > .00001 ? d/len : vec2(1., 0.);
    float radius = shape.x + max(0.,depth) * (shape.y < 0. ? .008 : .00096);
    float reach = .5 * len / radius;
    q = position.xy * 2. * vec2(1. + reach, 1.);
    p.xy += mat2(axis, -axis.y, axis.x) * q * radius;
    float fog = haze * depth;
    data = vec4(reach,shape.y,shape.z,shape.w * exp(-fog*fog)
      * smoothstep(.3, 1.5 + radius, depth));
    gl_Position = projectionMatrix * vec4(p, 1.);
  }
`;
const fragmentShader = `
  varying vec2 q;
  varying vec4 data;
  uniform float dusk;
  void main() {
    vec2 v = vec2(max(0., abs(q.x) - data.x), q.y);
    float r2 = dot(v,v);
    if (r2 >= 1.) discard;
    float age = data.y, phase = data.z;
    if (age < 0.) {
      float hot = exp(-r2 * 195.);
      float aura = exp(-r2 * 15.) + .19 * exp(-r2 * 5.);
      vec3 flame = vec3(1.,.91,.67) * hot + vec3(1.,.25,.021) * aura * .53;
      gl_FragColor = vec4(flame, .46 * exp(-r2 * 21.));
      #include <encodings_fragment>
      gl_FragColor *= data.w * (1. - r2);
    } else {
      float n = .57 + .22 * sin(phase + q.y * 4.) + .17 * sin(phase*2.7 + q.y*7.);
      float seam = smoothstep(-.36, .36, abs(q.x) - data.x);
      float a = data.w * exp(-r2 * (4.2 + n * 2.)) * (.63 + n) * (1. - .69 * seam);
      vec3 tint = mix(vec3(.88,.865,.79),vec3(.35,.39,.46),dusk);
      tint = mix(tint, vec3(1.,.52,.19), exp(-age*11.));
      gl_FragColor = vec4(tint,a);
      #include <encodings_fragment>
      gl_FragColor.rgb *= a;
    }
  }
`;

export function flareView(scene) {
  // Four player airframes and the two AI gunships can share the pass.
  const capacity = 6 * pairs.length * 2 * (Math.ceil(linger / step) + 5);
  const quad = new T.PlaneGeometry(1, 1);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.attributes.position);
  function attribute(key, n) {
    const a = new T.InstancedBufferAttribute(new Float32Array(capacity * n), n);
    geometry.setAttribute(key, a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const start = attribute("startPoint", 3),
    end = attribute("endPoint", 3);
  const shape = attribute("shape", 4);
  const haze = { value: 0 };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { dusk: twilight, haze },
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  geometry.instanceCount = 0;
  scene.add(mesh);

  const tracks = new Map();
  const a = new T.Vector3(),
    b = new T.Vector3();
  let count,
    last = -1;
  function segment(width, age, phase, alpha) {
    start.setXYZ(count, a.x, a.y, a.z);
    end.setXYZ(count, b.x, b.y, b.z);
    shape.setXYZW(count++, width, age, phase, alpha);
  }
  function wind(out, point, t, phase) {
    out.copy(point);
    out.x += t * (1.6 + 0.32 * Math.sin(phase));
    out.y +=
      t *
      (0.73 + 0.34 * Math.cos(phase * 0.74) + 0.084 * Math.sin(phase * 3.2));
    out.z += t * (0.44 + 0.17 * Math.sin(phase * 1.29));
  }
  function drawTrail({ points, delay, end, phase }, age) {
    const t = age - delay;
    if (t < 0 || t >= end + linger) return;
    const live = Math.min(t, end);
    const last = Math.ceil(live / step);
    const first = Math.max(0, Math.floor((t - linger) / step));
    wind(a, points[first], t - first * step, phase + first * 0.69);
    for (let i = first + 1; i <= last; i++) {
      const k = phase + i * 0.69;
      const spent = t - Math.min(live, i * step);
      if (i === last) {
        b.lerpVectors(points[i - 1], points[i], live / step - i + 1);
        wind(b, b, spent, k);
      } else wind(b, points[i], spent, k);
      const width = 0.142 + spent * (0.62 + 0.11 * Math.sin(k));
      segment(width, spent, k, 0.61 * (1 - spent / linger) ** 1.86);
      a.copy(b);
    }
    if (t <= end) {
      const burn = Math.min(1, (end - t) / 0.25);
      const flicker = 0.91 + 0.062 * Math.sin(phase + t * 41);
      // Interpolate both ends of the hot streak. Anchoring its tail
      // to the previous sample creates a sawtooth at high frame rates.
      b.copy(a);
      const behind = Math.max(0, (t - 0.023) / step);
      const j = Math.floor(behind);
      a.lerpVectors(points[j], points[j + 1], behind - j);
      segment(1.14 + 0.54 * Math.exp(-t * 19), -1, phase, flicker * burn);
    }
  }
  return function draw(game) {
    if (game.time < last || game.phase === "menu") tracks.clear();
    last = game.time;
    count = 0;
    if (game.phase !== "menu") {
      for (const v of game.world.fleet) {
        const e = v.power?.decoys;
        if (!e || game.time < e.at || game.time >= e.at + FLARE_BURN + linger)
          continue;
        if (!tracks.has(e))
          tracks.set(e, release(v.id, e, game.world.colliders));
      }
      for (const [e, trails] of tracks) {
        const age = game.time - e.at;
        if (age >= FLARE_BURN + linger) tracks.delete(e);
        else for (const trail of trails) drawTrail(trail, age);
      }
    }
    mesh.visible = count > 0;
    geometry.instanceCount = count;
    if (!count) return;
    haze.value = scene.fog?.density ?? 0;
    for (const attr of [start, end, shape]) {
      attr.updateRange.count = count * attr.itemSize;
      attr.needsUpdate = true;
    }
  };
}
