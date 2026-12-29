import { box, clamp, distance } from "./core.js?rev=20261229-r4";
import { clothNormals } from "./fabric.js?rev=20261229-r4";
import { course, overhead, period } from "./flight.js?rev=20261229-r4";
import {
  group,
  cube,
  sign,
  place,
  sides,
  half,
  finish,
  batchScenery,
} from "./scenery.js?rev=20261229-r4";
import { srgb, glowMap, tile } from "./art.js?rev=20261229-r4";
import { contact } from "./ground.js?rev=20261229-r4";
import { smokeTexture } from "./atmosphere.js?rev=20261229-r4";

const T = window.THREE;
const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;
const release = 0.36,
  duration = 6.34;

// Each gore's edges meet a suspension line. A shared dynamic mesh goes from
// slack fabric to a pressurised dome and folds onto the ground in the wind.
export function parachute(scene) {
  const rig = group(scene);
  const gores = 24,
    across = 6,
    rows = 12,
    width = gores * across;
  const count = (rows + 1) * (width + 1);
  const cloth = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const colors = [],
    uv = [],
    triangles = [],
    samples = [],
    lines = [];
  const olive = srgb(0x88886a),
    orange = srgb(0xe26221),
    ivory = srgb(0xf4e7c1);
  for (let j = 0; j <= rows; j++) {
    const theta = 0.106 + (j / rows) * 1.407;
    for (let i = 0; i <= width; i++) {
      const u = i / width,
        a = u * 2 * PI;
      const f = sin((PI * (i % across)) / across);
      const r = sin(theta) * (3.71 + 0.185 * f);
      const h = 2.56 * cos(theta) + 0.163 * f * sin(theta);
      samples.push([r * cos(a), h, r * sin(a), a, j / rows]);
      uv.push(4 * u, (2 * j) / rows);
      const panel = Math.floor(i / across) % 6;
      const c = panel < 2 ? orange : panel < 4 ? ivory : olive;
      const trim =
        (i % across === 0 ? 0.48 : 1) * (j === rows || j === 0 ? 0.35 : 1);
      colors.push(c.r * trim, c.g * trim, c.b * trim);
      if (i && j) {
        const k = j * (width + 1) + i;
        triangles.push(
          k - width - 2,
          k - 1,
          k,
          k,
          k - width - 1,
          k - width - 2,
        );
      }
    }
  }
  cloth.setAttribute("position", positions);
  cloth.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  cloth.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  cloth.setIndex(triangles);
  cloth.setAttribute(
    "normal",
    new T.BufferAttribute(new Float32Array(positions.array.length), 3).setUsage(
      T.DynamicDrawUsage,
    ),
  );
  positions.setUsage(T.DynamicDrawUsage);
  const linen = tile("weave", 0xffffff, 0.95, 0, 0.24);
  linen.side = T.DoubleSide;
  linen.vertexColors = true;
  linen.transparent = true;
  const dome = new T.Mesh(cloth, linen);
  dome.frustumCulled = false;
  dome.receiveShadow = true;
  rig.add(dome);
  const cables = new T.BufferGeometry();
  const cord = new T.BufferAttribute(new Float32Array(gores * 6), 3);
  cables.setAttribute("position", cord);
  const web = new T.LineSegments(
    cables,
    new T.LineBasicMaterial({ color: srgb(0x413729), transparent: true }),
  );
  web.frustumCulled = false;
  rig.add(web);
  for (let i = 0; i < gores; i++) {
    const a = ((i + 0.5) * 2 * PI) / gores;
    lines.push([
      rows * (width + 1) + i * across,
      0.59 * Math.sign(cos(a)),
      0.45 * Math.sign(sin(a)),
    ]);
  }
  function animate(item, age) {
    rig.position.copy(item.load.position);
    const opening = ease(age, 0.46, 1.33),
      collapse = ease(age - duration, 0, 2.64);
    const expand = 0.038 + 0.962 * opening;
    const sink = 1 - ease(age - duration, 0, 2.15);
    const swing = Math.sin(age * 2.74) * 0.112 * (1 - collapse);
    const sway = item.dir * (swing - 0.59 * (1 - ease(age, 0.7, 2.1)));
    const lift = (1.27 + 4.65 * ease(age, 0.081, 0.88)) * sink;
    const drift = collapse * 4.48;
    const flutter = age * 3.83;
    const tilt = sin(sway),
      level = cos(sway);
    for (let i = 0; i < count; i++) {
      const [x, y, z, a, v] = samples[i];
      const wrinkle = 0.083 * sin(3 * a + flutter) * v * expand;
      const h = lift + y * expand * (1 - collapse);
      const roll = x * expand * (1 - 0.65 * collapse);
      const dx = roll * level + tilt * h;
      const dy = h * level - tilt * roll;
      const luff =
        collapse *
        (0.23 +
          0.153 * sin(x * 8 + z * 3 + flutter * 0.32) +
          0.062 * sin(z * 12));
      positions.setXYZ(
        i,
        dx + drift + wrinkle,
        Math.max(0.046, dy + luff),
        z * expand + wrinkle - 0.47 * collapse,
      );
    }
    positions.needsUpdate = true;
    clothNormals(cloth);
    for (const [i, [k, x, z]] of lines.entries()) {
      cord.setXYZ(i * 2, x, 1.12 * (1 - collapse) + collapse * 0.053, z);
      cord.setXYZ(
        i * 2 + 1,
        positions.getX(k),
        positions.getY(k),
        positions.getZ(k),
      );
    }
    cord.needsUpdate = true;
    linen.opacity = 1 - ease(age - duration, 2.6, 4.61);
    web.material.opacity = 0.83 * (1 - collapse);
    dome.castShadow = linen.opacity > 0.55;
  }
  rig.visible = false;
  return { rig, animate, duration };
}

function parcel(scene, x, y, z, dir) {
  const load = group(scene);
  const tie = finish("weave", 0xd57c2e, 0.63);
  const skid = finish("patina", 0x514c43, 1.13);
  const cases = group(load);
  for (const side of sides) {
    place(
      cases,
      "case",
      0,
      0.132,
      side * 0.268,
      1.516,
      0.895,
      0.536,
      side > 0 ? 0 : PI,
    );
    cube(cases, side * 0.595, 0.073, 0, 0.163, 0.146, 1.19, skid);
    cube(cases, side * 0.779, 0.63, 0, 0.056, 0.94, 0.12, tie);
    sign(
      cases,
      "AF   /   AID",
      0,
      0.604,
      side * 0.568,
      0.73,
      0.212,
      side > 0 ? 0 : PI,
      "#28372e",
    );
    sign(
      cases,
      "+",
      side * 0.818,
      0.607,
      0,
      0.36,
      0.37,
      side * half,
      "#b55321",
    );
    for (const other of sides) {
      cube(cases, side * 0.582, 0.561, other * 0.56, 0.085, 1.055, 0.044, tie);
      cube(
        cases,
        side * 0.582,
        0.327,
        other * 0.587,
        0.123,
        0.114,
        0.026,
        0x3d4336,
      );
    }
    cube(cases, side * 0.582, 1.086, 0, 0.085, 0.063, 1.15, tie);
  }
  cube(cases, 0, 1.111, 0, 1.58, 0.051, 0.116, tie);
  cube(cases, 0, 1.03, 0, 1.522, 0.098, 1.099, finish("weave", 0x737355, 1.39));
  cube(cases, 0, 0.143, 0, 1.59, 0.067, 1.142, skid);
  const select = batchScenery(cases);
  const light = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xff921a,
    }),
  );
  light.position.set(0.582, 1.184, 0);
  load.add(light);
  const shadow = contact(scene, 3.18, 2.59, y + 0.014, 0.82);
  shadow.position.set(x, y + 0.014, z);
  const start = course(new T.Vector3(), dir, release);
  start.x -= dir * 3.89;
  start.y -= 1.65;
  start.z -= 1.77;
  const smoke = [];
  for (let i = 0; i < 14; i++) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: smokeTexture(),
        transparent: true,
        depthWrite: false,
        rotation: i * 2.399,
        color: srgb(i < 4 ? 0xff8a20 : 0xe67328),
      }),
    );
    scene.add(sprite);
    sprite.visible = false;
    smoke.push(sprite);
  }
  load.visible = shadow.visible = false;
  const collider = box(x, z, 1.57, 1.14 + y, 1.15, 0, {
    surface: "metal",
    disabled: true,
    airdrop: true,
  });
  const item = {
    x,
    y,
    z,
    dir,
    load,
    collider,
    start,
    airborne: false,
    ready: false,
    at: 0,
  };
  item.draw = (age, camera, high) => {
    const t = clamp(age, 0, duration),
      u = t / duration;
    // The first second is free fall. After inflation the cargo has very
    // little horizontal speed and descends at a nearly constant rate.
    const brake =
      (0.84 * (1 - Math.exp(-1.35 * t))) / (1 - Math.exp(-1.35 * duration)) +
      0.16 * u;
    const pendulum = sin(u * PI) * sin(t * 2.81);
    const h =
      t < 1
        ? start.y - 4.72 * t * t
        : T.MathUtils.lerp(start.y - 4.72, y, (t - 1) / (duration - 1));
    const settled = Math.max(0, age - duration);
    const bounce =
      Math.max(0, sin(settled * 21)) * 0.117 * Math.exp(-settled * 6.1);
    load.position.set(
      T.MathUtils.lerp(start.x, x, brake) + dir * pendulum * 0.42,
      h + bounce,
      T.MathUtils.lerp(start.z, z, brake) + pendulum * 0.32,
    );
    load.rotation.set(
      pendulum * 0.089,
      pendulum * 0.23,
      dir * pendulum * 0.153,
    );
    light.scale.setScalar(0.29 + 1.3 * Math.max(0, cos(age * 7.73)) ** 8);
    select(camera, high);
    shadow.visible = age > duration - 0.6;
    shadow.material.opacity = 0.84 * ease(age, duration - 0.6, duration);
    for (const [i, m] of smoke.entries()) {
      const rise = (settled * 0.34 + i / 14) % 1;
      m.visible = item.ready && settled < 29 && rise < settled * 0.34;
      if (!m.visible) continue;
      m.position.set(
        x + 0.55 + rise * rise * 2.85 + rise * sin(6 * rise + age) * 0.43,
        y + 1.19 + rise * 6,
        z + 0.38 * sin(5 * rise + age * 0.49),
      );
      const size = 0.36 + rise * 3.36;
      m.scale.set(size, size * 1.34, 1);
      m.material.opacity = 0.81 * (1 - rise) * (1 - ease(settled, 19, 29));
      m.material.rotation = 2.399 * i + 0.19 * age;
    }
  };
  item.hide = () => {
    item.airborne = item.ready = load.visible = shadow.visible = false;
    collider.disabled = true;
    for (const p of smoke) p.visible = false;
  };
  return item;
}

export function createAirdrop(scene) {
  const canopy = parachute(scene);
  const drops = [
    parcel(scene, 38, 0.122, 28, 1),
    parcel(scene, -34, 0.014, 6, -1),
  ];
  let pass = 0;
  function step(game, nav, audio) {
    const { time, player, bots, world } = game;
    const at = pass * period + overhead + release;
    if (time >= at) {
      const item = drops[pass++ % 2];
      // An unclaimed pallet remains available instead of spawning a duplicate.
      if (!item.ready) {
        item.at = at;
        item.load.visible = item.airborne = true;
      }
    }
    for (const item of drops) {
      if (item.airborne && time - item.at >= duration) {
        item.airborne = false;
        item.ready = true;
        audio.touchdown(item);
      }
      if (!item.ready || !item.collider.disabled) continue;
      // Never insert a solid collider around an occupant of the landing zone.
      if (!player.dead && distance(player, item) < 1.72) continue;
      if (
        world.fleet.some(
          (j) => !j.destroyed && j.altitude < 3 && distance(j, item) < 3.71,
        )
      )
        continue;
      if (bots.some((b) => b.alive && distance(b, item) < 1.72)) continue;
      item.collider.disabled = false;
      nav.refresh(item.collider);
    }
  }
  function draw(time, camera, high) {
    canopy.rig.visible = false;
    for (const item of drops) {
      if (!item.load.visible) continue;
      const age = time - item.at;
      item.draw(age, camera, high);
      if (age > 0.065 && age < duration + 4.61) {
        canopy.rig.visible = true;
        canopy.animate(item, age);
      }
    }
  }
  function reset(refresh) {
    pass = 0;
    canopy.rig.visible = false;
    for (const item of drops) {
      const solid = !item.collider.disabled;
      item.hide();
      if (solid) refresh(item.collider);
    }
  }
  return { drops, step, draw, reset };
}
