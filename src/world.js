import { positionFleet } from "./transport.js?rev=20261216-r8";
import { districts } from "./districts.js?rev=20261216-r8";
import { objective } from "./objectives.js?rev=20261216-r8";
import {
  largePoints,
  assaultPoints,
  channelBlocks,
  flooded,
  fieldLimit,
} from "./theatre.js?rev=20261216-r8";
import { skipHidden } from "./staging.js?rev=20261216-r8";
import { createFleet } from "./fleet.js?rev=20261216-r8";
import { drivetrain, FLEET } from "./vehicles.js?rev=20261216-r8";
import { createTracks } from "./tracks.js?rev=20261216-r8";
import { createAirdrop } from "./airdrop.js?rev=20261216-r8";
import { createSquall } from "./squall.js?rev=20261216-r8";
import { fitOut } from "./interiors.js?rev=20261216-r8";
import { box, surfaceHeight, indexWalls } from "./core.js?rev=20261216-r8";
import { MAPS, TRACKS, railSurface } from "./maps.js?rev=20261216-r8";
import { breakwater } from "./breakwater.js?rev=20261216-r8";
import { railhead } from "./railhead.js?rev=20261216-r8";
import { floodgate } from "./floodgate.js?rev=20261216-r8";
import { resetGate } from "./gates.js?rev=20261216-r8";
import { relaySite } from "./escort.js?rev=20261216-r8";
import { model, glowMap, srgb, rainfall } from "./art.js?rev=20261216-r8";
import { atmosphere, sunlight } from "./atmosphere.js?rev=20261216-r8";
import {
  makeGround,
  contact,
  grassCover,
  paved,
} from "./ground.js?rev=20261216-r8";
import { vegetation } from "./nature.js?rev=20261216-r8";
import {
  station,
  freight,
  harbour,
  pad,
  checkpoint,
} from "./outpost.js?rev=20261216-r8";
import {
  group as subgroup,
  cube,
  tube,
  sign,
  finish,
  place,
  lamp,
  sides,
  half,
  batchScenery,
  drawRegion,
} from "./scenery.js?rev=20261216-r8";
const T = window.THREE;

export function buildWorld(parent, renderer, map = MAPS.breakwater, sharedAir) {
  const scene = subgroup(parent);
  scene.matrixAutoUpdate = false;
  const colliders = [],
    destructibles = [],
    supplies = [],
    staticMap = [];
  const root = subgroup(scene);
  const rain = rainfall,
    clock = { value: 0 };
  const air = sharedAir || atmosphere(parent, renderer, rain);
  function solid(x, z, w, h, d, surface = "concrete", y = 0) {
    const b = box(x, z, w, h, d, y, { surface });
    colliders.push(b);
    staticMap.push(b);
    return b;
  }
  let serial = 203;
  function container(x, z, d, color) {
    solid(x, z, 5, 3.1, d, "metal");
    freight(root, x, z, 5, d, color, serial++);
  }
  const pallets = subgroup(scene),
    crates = [],
    breakables = [];
  const baseShade = contact(pallets, 1, 1, 0.019, 0.69);
  pallets.remove(baseShade);
  let revision = 0;
  function crate(x, z, w = 1.4, count = 2) {
    const collider = box(x, z, w, 0.526 * count, w, 0, { surface: "wood" });
    const shade = baseShade.clone();
    shade.scale.set(2.15 * w, 2.15 * w, 1);
    pallets.add(shade);
    shade.position.set(x, surfaceHeight(x, z) + 0.018, z);
    const item = { x, z, collider, health: 0, max: count * 48 };
    item.health = item.max;
    collider.crate = item;
    colliders.push(collider);
    crates.push(item);
    const index = breakables.push(item) - 1;
    Object.assign(shade.userData, { detail: "fixed", coverIndex: index });
    for (let level = 0; level < count; level++)
      for (const s of sides) {
        const row = place(
          pallets,
          "cargo",
          x,
          level * 0.526,
          z + s * w * 0.25,
          w,
          0.525,
          w * 0.49,
          s === 1 ? 0 : Math.PI,
        );
        row.traverse((part) => {
          if (part.isMesh) part.userData.coverIndex = index;
        });
      }
  }
  function breakCover(item) {
    item.collider.disabled = true;
    revision++;
  }
  const rooms = [],
    pads = [];
  function building(x, z, w, d, title, hangar = false) {
    rooms.push(box(x, z, w, 4.5, d));
    for (const side of sides) {
      solid(x + side * w * 0.5, z, 0.55, 4.5, d);
      solid(x + side * w * 0.32, z + d * 0.5, w * 0.36, 4.5, 0.55);
    }
    solid(x, z - d * 0.5, w, 4.5, 0.55);
    solid(x, z + d * 0.5, w * 0.28, 1.1, 0.55, "concrete", 3.4);
    solid(x, z, w + 1, 0.35, d + 1, "metal", 4.5);
    solid(
      x,
      z - (hangar ? 0 : 0.8),
      w * (hangar ? 0.83 : 0.7),
      hangar ? 3.46 : 2.72,
      d * (hangar ? 1 : 0.52),
      "metal",
      4.85,
    );
    station(
      root,
      x,
      z,
      w,
      d,
      hangar,
      title,
      map !== MAPS.breakwater ? (hangar ? "03" : "01") : undefined,
    );
  }
  function drumModel() {
    const group = new T.Group();
    const drum = place(group, "drum", 0, 0, 0, 0.98, 1.398, 0.98);
    drum.traverse((m) => {
      if (m.isMesh) {
        m.material = m.material.clone();
        m.material.color.copy(srgb(0xff9c72));
      }
    });
    for (const h of [0.21, 1.16])
      tube(group, 0, h, 0, 0.493, 0.076, 0xb84022, 32);
    for (const a of [0, half, Math.PI, -half]) {
      const side = subgroup(group, 0, 0, 0, a);
      sign(side, "!", 0, 0.75, 0.494, 0.24, 0.27, 0, "#aa3813").rotation.z =
        Math.PI / 4;
    }
    contact(group, 1.76, 1.76);
    return group;
  }
  const drum = drumModel();
  function barrel(x, z) {
    const b = box(x, z, 1, 1.4, 1, 0, { surface: "metal" });
    const item = { collider: b, x, z, health: 45, max: 45, exploded: false };
    const index = breakables.push(item) - 1;
    const group = drum.clone();
    group.position.set(x, 0, z);
    group.traverse((part) => {
      if (part.isMesh)
        Object.assign(part.userData, { detail: "fixed", coverIndex: index });
    });
    pallets.add(group);
    b.barrel = item;
    colliders.push(b);
    destructibles.push(item);
  }
  function supply(x, z) {
    const group = subgroup(root, x, 0, z);
    for (const a of sides)
      for (const b of sides) {
        place(
          group,
          "case",
          a * 0.503,
          0,
          b * 0.35,
          0.996,
          0.62,
          0.7,
          b === 1 ? 0 : Math.PI,
        );
        place(
          group,
          "case",
          a * 0.503,
          0.622,
          b * 0.35,
          0.996,
          0.62,
          0.7,
          b === 1 ? Math.PI : 0,
        );
      }
    for (const s of sides) {
      cube(group, s * 0.76, 0.63, 0, 0.073, 1.27, 1.47, 0x596149, false);
      sign(
        group,
        "+   AMMO",
        0,
        0.648,
        0.75 * s,
        1.16,
        0.326,
        s > 0 ? 0 : Math.PI,
        "#1f4e43",
      );
      lamp(group, s * 0.83, 1.28, 0, 0x71ffce, 0.74);
    }
    colliders.push(box(x, z, 2, 1.25, 1.5));
    supplies.push({ x, z, group });
  }

  function barrier(x, z, w, along = false) {
    const n = Math.round(w / 2.25);
    solid(x, z, along ? 0.86 : w, 1.15, along ? w : 0.86);
    for (let i = 0; i < n; i++) {
      const shift = ((i + 0.5) / n - 0.5) * w;
      place(
        root,
        "barrier",
        x + (along ? 0 : shift),
        -0.025,
        z + (along ? shift : 0),
        w / n - 0.022,
        1.175,
        0.86,
        (along ? half : 0) + (i % 2) * Math.PI,
      );
    }
  }
  function revetment(x, z, along = false) {
    const count = 6;
    const g = subgroup(root, x, 0, z, along ? half : 0);
    solid(x, z, along ? 0.66 : 4.5, 0.92, along ? 4.5 : 0.66, "sand");
    for (let j = 0; j < 5; j++) {
      const n = count - (j % 2);
      for (let k = 0; k < n; k++) {
        const wave = Math.sin((k * 7 + j * 13 + x) * 2.412);
        place(
          g,
          "sack",
          (k - n * 0.5 + 0.5) * 0.746,
          j * 0.178 - 0.024,
          wave * 0.053,
          0.624,
          0.221,
          0.766,
          half + wave * 0.095 + (k % 2) * Math.PI,
        );
      }
    }
  }
  function workshop(x, z, angle) {
    const g = subgroup(root, x, 0, z, angle);
    const along = angle === half;
    solid(x, z, along ? 0.62 : 1.32, 1.51, along ? 1.32 : 0.62, "metal");
    place(g, "utility", 0, 0.094, 0, 1.22, 1.46, 0.576);
    cube(g, 0, 0.053, 0, 1.32, 0.13, 0.612, finish("bunker"));
    const offset = 1.38;
    for (let i = 0; i < 3; i++) {
      const stand = subgroup(
        g,
        offset + i * 0.068,
        0.132 + i * 0.239,
        0.12 + i * 0.065,
      );
      stand.rotation.x = half;
      place(stand, "tyre", 0, -0.457, 0, 0.914, 0.914, 0.254).rotation.z =
        i * 1.13;
    }
    solid(
      x + (along ? 0 : Math.cos(angle) * 1.46),
      z - Math.sin(angle) * 1.46,
      1.06,
      0.737,
      1.06,
      "rubber",
    );
  }

  pad(root, 38, 28);
  for (const z of [74, -73]) {
    checkpoint(root, 0, z, z < 0);
    for (const x of [-5.75, 5.75]) solid(x, z, 0.55, 5.88, 0.55, "metal");
    solid(0, z, 11.5, 1, 0.52, "metal", 4.9);
  }
  const yard = map === MAPS.railhead;
  const build = { breakwater, railhead, floodgate }[map.id];
  const layout = build({
    root,
    pads,
    solid,
    building,
    container,
    barrier,
    crate,
    barrel,
    supply,
    workshop,
    revetment,
  });

  // Range lane and two full-height backstops.
  cube(root, -65, 0.02, 13, 16, 0.045, 73, finish("slab", 0xc2c1b8, 5), false);
  for (const [x, z, w, h, d] of [
    [-74, 12, 0.7, 2.8, 76],
    [-65, -26, 18, 4, 0.7],
  ]) {
    solid(x, z, w, h, d);
    cube(root, x, h * 0.5, z, w, h, d, finish("bunker", 0xe8e1d2, 4.8));
    cube(root, x, h, z, w + 0.18, 0.128, d + 0.21, 0x4c5757);
  }
  sign(root, "RANGE  /  50 M", -65, 3.14, -25.602, 9, 0.884);
  for (let z = -20; z < 46; z += 10) {
    cube(root, -65, 0.046, z, 14, 0.006, 0.093, 0xb5874f, false);
    sign(root, String(50 - z) + " M", -73.6, 1.38, z, 1.58, 0.52, half);
  }

  harbour(root, solid);
  const roomsDetail = rooms.map((room) =>
    fitOut(scene, room, colliders, solid),
  );
  if (layout.covered) rooms.push(layout.covered);
  const exclusions = yard
    ? TRACKS.map(([x, a, b]) => box(x, (a + b) * 0.5, 4.12, 2, b - a))
    : [];
  const sectors = largePoints(map);
  const fronts = assaultPoints(map);
  // Preserve the whole road shoulder for turns and drop-offs, not just
  // the painted asphalt. These reservations also exclude random trees.
  for (const d of sides) {
    exclusions.push(box(0, d * 249, 104, 4, 39));
    exclusions.push(box(d * 220, 0, 13, 4, 548));
    exclusions.push(box(0, d * 184, 526, 4, 10.5));
  }
  for (const q of fronts) exclusions.push(box(q.x, q.z, 10, 2, 10));
  for (const q of fronts.slice(7)) {
    exclusions.push(box(q.x - Math.sign(q.x) * 7, q.z, 39, 4, 32));
    // Keep a footpath open from the north bridge all the way into the yard.
    exclusions.push(box(q.x, q.z + 26, 4.8, 2, 27));
  }
  const animate = districts(
    {
      root,
      solid,
      rooms,
      pads,
      exclusions,
      colliders,
      container,
      barrier,
      crate,
      barrel,
      supply,
    },
    fronts,
  );
  // The northern combat pad lies in the coastal grove. Reserve its rotor
  // clearance as well as the road and the main hangars before planting.
  if (map === MAPS.floodgate) exclusions.push(box(-28, -114, 13, 5, 15));
  const aprons = [-1, 0, 1].map((lane) => {
    const { x, z } = relaySite(lane, map.id);
    return box(x, z, 12.5, 2, 12.5);
  });
  const flora = vegetation(scene, colliders, [...rooms, ...exclusions], aprons);
  makeGround(scene, colliders, rain, clock);
  const small = map.points.map((p) => objective(scene, p)),
    large = sectors.map((p) => objective(scene, p, yard && p.id === "D")),
    assault = fronts.map((p, i) =>
      i < large.length ? { ...large[i], ...p } : objective(scene, p),
    );
  let points = small;
  const drawBounds = drawRegion(sunlight);
  const selectDetail = batchScenery(root, null, true);
  const selectPallets = batchScenery(pallets, breakables, true);
  // Newly batched meshes have frozen transforms. Propagate their room
  // offsets once, or the furniture draws at the origin instead of indoors.
  scene.updateMatrixWorld(true);
  const siteSigns = [];
  root.traverse((m) => {
    if (m.userData.largeField != null) siteSigns.push(m);
  });
  const jeep = createJeep(scene, rain);
  const airdrop = createAirdrop(scene);
  colliders.push(...airdrop.drops.map((item) => item.collider));
  const showers = createSquall(scene, colliders, clock);
  indexWalls(colliders);
  const navigable = indexWalls([...colliders, ...channelBlocks()]);
  const garage = createFleet(scene, jeep, colliders);
  for (const v of garage.fleet) {
    skipHidden(v.group);
    if (v.group.distant) skipHidden(v.group.distant);
  }
  indexWalls(garage.obstacles, colliders, garage.mobile);
  for (const v of garage.fleet)
    indexWalls(
      v.obstacles,
      colliders,
      garage.mobile.filter((b) => b !== v.collider),
    );
  let limit = 83;
  function scale(teamSize, mode, selected, attack = 1) {
    for (const q of points) q.ring.visible = q.flag.visible = false;
    points = teamSize <= 6 ? small : mode === "breakthrough" ? assault : large;
    for (const m of siteSigns)
      m.visible = m.userData.largeField === teamSize > 6;
    limit = fieldLimit(teamSize);
    positionFleet(garage.fleet, teamSize, mode, selected, attack);
  }
  function indoors({ x, z, y = 0 }) {
    return rooms.some(
      (q) => y < q.maxY && x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ,
    );
  }
  function floorAt(point) {
    const { x, z } = point;
    if (flooded(x, z)) return "water";
    if (indoors(point)) return "slab";
    const pad = pads.find(
      (q) => x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ,
    );
    if (pad) return pad.surface ?? "slab";
    if (yard && railSurface(x, z)) return "metal";
    if (paved(x, z))
      return Math.abs(x + 65) < 8.5 || Math.hypot(x - 38, z - 28) < 11.95
        ? "slab"
        : "pavement";
    return grassCover(x, z) > 0.53 ? "grass" : "sand";
  }
  const tracks = createTracks(scene, { rain, floorAt, indoors });
  function update(time, dt, camera, high, active = false) {
    clock.value = time;
    showers(rain.value, high);
    // The menu visor and orthographic survey need the whole island.
    const view = active ? drawBounds(camera) : null;
    selectDetail(camera, high, 0, view);
    selectPallets(camera, high, revision, view);
    for (const detail of roomsDetail) detail(camera, high);
    air.update(time, camera, active ? tracks.clock.value : time, garage.fleet);
    flora.update(time, camera, high, view);
    layout.update(time, dt);
    animate(time);
  }
  function reset(refresh) {
    tracks.reset();
    airdrop.reset(refresh);
    for (const gate of layout.gates ?? []) resetGate(gate, refresh);
    for (const item of breakables) {
      if (item.collider.disabled) {
        item.collider.disabled = false;
        refresh(item.collider);
      }
      item.health = item.max;
      if (item.collider.barrel) item.exploded = false;
    }
    revision++;
    for (const p of points) {
      p.owner = 0;
      p.progress = 0;
      p.contested = false;
    }
    garage.stowCanopies();
  }
  return {
    layer: scene,
    air,
    map,
    root,
    airdrop,
    tracks,
    forecast: air.forecast,
    rain,
    colliders,
    ...garage,
    indoors,
    floorAt,
    destructibles,
    supplies,
    scale,
    navigable,
    get limit() {
      return limit;
    },
    get points() {
      return points;
    },
    staticMap,
    gates: layout.gates ?? [],
    vents: layout.vents ?? null,
    pallets,
    crates,
    breakCover,
    jeep,
    sun: air.sun,
    update,
    reset,
  };
}

function createJeep(scene, rain) {
  const group = model("scout");
  scene.add(group);
  const wheels = [],
    tyre = group.getObjectByName("wheel"),
    turret = group.getObjectByName("turret");
  tyre.parent.remove(tyre);
  // Wheel pivots are separated from mirror transforms so steer never flips the tread.
  for (const dir of sides)
    for (const z of [-1.333, 1.331]) {
      const pivot = subgroup(group, dir * 1.105, 0.491, z);
      pivot.rotation.order = "YXZ";
      const wheel = tyre.clone();
      wheel.position.set(0, 0, 0);
      if (dir > 0) wheel.rotation.y = Math.PI;
      pivot.add(wheel);
      wheels.push(pivot);
    }
  const spare = tyre.clone();
  spare.position.set(0, 1.08, 2.142);
  spare.rotation.y = half;
  group.add(spare);
  turret.rotation.order = "YXZ";
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: 0xffae59,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  flash.scale.setScalar(0.64);
  flash.position.set(0, 0.306, -1.46);
  flash.visible = false;
  turret.add(flash);
  const footprint = subgroup(scene);
  const tail = new T.MeshBasicMaterial({ toneMapped: false });
  const backing = tail.clone();
  const halo = new T.SpriteMaterial({
    map: glowMap(),
    color: 0xff1b08,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  // The tyre shadows and reflected tail lights lie flat even when the
  // suspension pitches forward under braking.
  const spill = new T.MeshBasicMaterial({
    map: glowMap(),
    color: 0xff270a,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  sign(group, "AF  07", 0, 0.48, 2.161, 0.58, 0.153, 0, "#20282c", "#f9e9b1");
  for (const s of sides) {
    const red = new T.Sprite(halo);
    red.position.set(s * 0.838, 0.89, 2.23);
    red.scale.set(0.97, 0.75, 1);
    group.add(red);
    cube(group, s * 0.838, 0.887, 2.202, 0.153, 0.062, 0.01, tail, false);
    cube(group, s * 0.838, 0.77, 2.202, 0.153, 0.062, 0.01, backing, false);
    const reflection = new T.Mesh(new T.PlaneGeometry(1.08, 2.89), spill);
    reflection.rotation.x = -half;
    reflection.position.set(s * 0.838, 0.017, 2.85);
    footprint.add(reflection);
    const label = subgroup(group, s * 1.053, 0.946, -0.064, s * half);
    sign(label, "SC  /  07", 0, 0, 0, 0.45, 0.138, 0, "#4a4b38");
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap(),
        color: 0xffcb7d,
        transparent: true,
        depthWrite: false,
        opacity: 0.61,
        blending: T.AdditiveBlending,
      }),
    );
    light.scale.setScalar(1.28);
    light.position.set(s * 0.753, 0.911, -2.307);
    group.add(light);
  }
  contact(footprint, 4.07, 6.43, 0.032, 0.86);
  contact(footprint, 3.08, 5.11, 0.042, 0.71);
  const collider = box(10, 61, 2.7, 2.15, 4.5, 0, { surface: "metal" });
  const state = {
    id: "scout",
    team: 1,
    chassis: FLEET.scout,
    base: { x: 10, z: 61, yaw: 0 },
    limit: 83,
    enabled: true,
    group,
    turret,
    wheels,
    flash,
    collider,
    x: 10,
    z: 61,
    yaw: 0,
    speed: 0,
    steering: 0,
    drift: 0,
    braking: false,
    health: 250,
    destroyed: false,
    respawn: 0,
    heat: 0,
    cooldown: 0,
    flashTime: 0,
    reset() {
      Object.assign(this, drivetrain(), { y: 0 });
      Object.assign(this, this.base);
      this.speed = this.steering = this.drift = 0;
      this.braking = false;
      this.health = 250;
      this.destroyed = false;
      this.respawn = 0;
      this.heat = this.cooldown = this.flashTime = 0;
      this.overheated = false;
      this.group.rotation.set(0, 0, 0);
      turret.rotation.set(0, 0, 0, "YXZ");
      for (const wheel of wheels) wheel.rotation.set(0, 0, 0, "YXZ");
      flash.visible = false;
      this.group.visible = this.enabled;
      this.sync();
    },
    lights() {
      footprint.visible = this.enabled && !this.destroyed;
      const reverse = this.speed < -0.4;
      tail.color.setHex(this.braking ? 0xff3211 : 0x912008);
      backing.color.setHex(reverse ? 0xefedcf : 0x300f09);
      halo.opacity = this.braking ? 0.94 : 0.23;
      spill.color.setHex(reverse ? 0xffedd7 : 0xff270a);
      spill.opacity =
        (reverse || this.braking ? 0.53 : 0.084) * (0.38 + 0.62 * rain.value);
    },
    sync() {
      this.group.position.set(this.x, this.y + this.bump, this.z);
      this.group.rotation.y = this.yaw;
      footprint.position.copy(this.group.position);
      footprint.rotation.y = this.yaw;
      const w =
          Math.abs(Math.cos(this.yaw)) * 2.7 +
          Math.abs(Math.sin(this.yaw)) * 4.5,
        d =
          Math.abs(Math.sin(this.yaw)) * 2.7 +
          Math.abs(Math.cos(this.yaw)) * 4.5;
      Object.assign(
        this.collider,
        box(this.x, this.z, w, 2.15, d, this.group.position.y),
        {
          disabled: !this.enabled || this.destroyed,
          vehicle: this,
          noVault: true,
        },
      );
    },
  };
  group.rotation.order = "YXZ";
  state.reset();
  state.lights();
  return state;
}
