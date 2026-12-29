import { positionFleet } from "./transport.js?rev=20261229-r4";
import { districts } from "./districts.js?rev=20261229-r4";
import { reserveShips } from "./flotilla.js?rev=20261229-r4";
import { reservePanel, setPanelWalls } from "./blackout.js?rev=20261229-r4";
import { breachCover, sections } from "./breach.js?rev=20261229-r4";
import {
  ROW,
  stackAt,
  restoreStack,
  hitStack,
  settleStack,
} from "./cargo.js?rev=20261229-r4";
import { breachView, scar } from "./breach-view.js?rev=20261229-r4";
import {
  barrierBase,
  barrierHeight,
  markRun,
} from "./road-kit.js?rev=20261229-r4";
import { objective } from "./objectives.js?rev=20261229-r4";
import {
  largePoints,
  assaultPoints,
  channelBlocks,
  flooded,
  fieldLimit,
} from "./theatre.js?rev=20261229-r4";
import { paint, skipHidden } from "./staging.js?rev=20261229-r4";
import { prepareFields } from "./terrain-fields.js?rev=20261229-r4";
import { createFleet } from "./fleet.js?rev=20261229-r4";
import { riderDeck } from "./console-rig.js?rev=20261229-r4";
import { drivetrain, FLEET } from "./vehicles.js?rev=20261229-r4";
import { createTracks } from "./tracks.js?rev=20261229-r4";
import { createAirdrop } from "./airdrop.js?rev=20261229-r4";
import { createSquall } from "./squall.js?rev=20261229-r4";
import { fitOut } from "./interiors.js?rev=20261229-r4";
import {
  box,
  surfaceHeight,
  indexWalls,
  local,
} from "./core.js?rev=20261229-r4";
import { MAPS, TRACKS, railSurface } from "./maps.js?rev=20261229-r4";
import { breakwater } from "./breakwater.js?rev=20261229-r4";
import { railhead } from "./railhead.js?rev=20261229-r4";
import { floodgate } from "./floodgate.js?rev=20261229-r4";
import { shipbreak } from "./shipbreak.js?rev=20261229-r4";
import { bellmarket } from "./bellmarket.js?rev=20261229-r4";
import { resetGate } from "./gates.js?rev=20261229-r4";
import { relaySite } from "./escort.js?rev=20261229-r4";
import { model, glowMap, srgb, rainfall } from "./art.js?rev=20261229-r4";
import {
  atmosphere,
  prepareSky,
  sunlight,
} from "./atmosphere.js?rev=20261229-r4";
import { portLights } from "./harbour-light.js?rev=20261229-r4";
import { firingRange } from "./range-view.js?rev=20261229-r4";
import {
  makeGround,
  contact,
  grassCover,
  paved,
} from "./ground.js?rev=20261229-r4";
import { vegetation } from "./nature.js?rev=20261229-r4";
import {
  station,
  freight,
  harbour,
  pad,
  checkpoint,
} from "./outpost.js?rev=20261229-r4";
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
} from "./scenery.js?rev=20261229-r4";
const T = window.THREE;

// Opening deployment has its own loading screen and can paint between
// construction stages. Later map switches run synchronously: the menu's
// live renderer must never see a half-built, unbatched island.
export function stageWorld(renderer) {
  prepareFields();
  const sky = prepareSky(renderer, rainfall);
  return async (parent, map, progress) => {
    const stages = assembleWorld(parent, renderer, map, null, sky);
    for (;;) {
      const stage = stages.next();
      if (stage.done) return stage.value;
      progress?.(stage.value);
      await paint();
    }
  };
}

export function buildWorld(parent, renderer, map, sharedAir) {
  const stages = assembleWorld(parent, renderer, map, sharedAir);
  for (;;) {
    const stage = stages.next();
    if (stage.done) return stage.value;
  }
}

function* assembleWorld(
  parent,
  renderer,
  map = MAPS.breakwater,
  sharedAir,
  sky,
) {
  const scene = subgroup(parent);
  scene.matrixAutoUpdate = false;
  const colliders = [],
    destructibles = [],
    supplies = [],
    staticMap = [];
  const root = subgroup(scene);
  const rain = rainfall,
    clock = { value: 0 };
  const air = sharedAir || atmosphere(parent, renderer, rain, sky);
  yield 0.14;
  function solid(x, z, w, h, d, surface = "concrete", y = 0) {
    const b = box(x, z, w, h, d, y, { surface });
    colliders.push(b);
    staticMap.push(b);
    return b;
  }
  let serial = 203;
  function container(x, z, d, color) {
    solid(x, z, 5, 3.1, d, "metal").freight = true;
    freight(root, x, z, 5, d, color, serial++);
  }
  const pallets = subgroup(scene),
    crates = [],
    barricades = [],
    breakables = [];
  const baseShade = contact(pallets, 1, 1, 0.019, 0.69);
  pallets.remove(baseShade);
  let revision = 0;
  const falling = new Set();
  function crate(x, z, w = 1.4, count = 2) {
    const item = stackAt(x, z, w, count);
    const shade = baseShade.clone();
    shade.scale.set(2.15 * w, 2.15 * w, 1);
    pallets.add(shade);
    shade.position.set(x, surfaceHeight(x, z) + 0.018, z);
    colliders.push(item.collider);
    crates.push(item);
    const index = breakables.push(item) - 1;
    Object.assign(shade.userData, { detail: "fixed", coverIndex: index });
    for (let level = 0; level < count; level++)
      for (const s of sides) {
        const row = place(
          pallets,
          "cargo",
          x,
          level * ROW,
          z + s * w * 0.25,
          w,
          0.525,
          w * 0.49,
          s === 1 ? 0 : Math.PI,
        );
        row.traverse((part) => {
          if (part.isMesh)
            Object.assign(part.userData, { coverIndex: index, row: level });
        });
      }
  }
  function hitCargo(item, amount, height) {
    const broken = hitStack(item, amount, height);
    if (broken) {
      if (item.collider.pieces) falling.add(item);
      else falling.delete(item);
      revision++;
    }
    return broken;
  }
  function stepCargo(dt) {
    if (!falling.size) return;
    for (const item of falling)
      if (!settleStack(item, dt)) falling.delete(item);
    revision++;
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

  function registerCover(item, g) {
    const { collider: b, span } = item;
    const shade = baseShade.clone();
    shade.scale.set(span * 1.77, item.kind === "barrier" ? 2.13 : 1.67, 1);
    shade.position.set(0, 0.018, 0);
    shade.userData.detail = "fixed";
    g.add(shade);
    colliders.push(b);
    barricades.push(item);
    const index = breakables.push(item) - 1;
    g.traverse((part) => {
      if (!part.isMesh) return;
      part.userData.detail ??= "fixed";
      part.userData.coverIndex = index;
    });
  }
  function barrier(x, z, w, along = false) {
    const pieces = sections(x, z, w, along);
    markRun(pieces);
    for (const [i, item] of pieces.entries()) {
      const g = subgroup(pallets, item.x, item.y, item.z, along ? half : 0);
      place(
        g,
        "barrier",
        0,
        barrierBase,
        0,
        item.span - 0.022,
        barrierHeight,
        0.86,
        (i % 2) * Math.PI,
      );
      registerCover(item, g);
    }
  }
  function revetment(x, z, along = false) {
    for (const [i, item] of sections(x, z, 4.5, along, true).entries()) {
      const g = subgroup(pallets, item.x, item.y, item.z, along ? half : 0);
      for (let j = 0; j < 5; j++) {
        // Stagger the seams within each bay. No bag bridges two independent
        // colliders, so losing either half doesn't leave a floating row.
        const widths =
          j % 2
            ? i
              ? [0.51, 0.87, 0.87]
              : [0.87, 0.87, 0.51]
            : [0.75, 0.75, 0.75];
        let edge = -item.span / 2;
        for (const [k, w] of widths.entries()) {
          const wave = Math.sin((i * 17 + k * 7 + j * 13 + x) * 2.412);
          place(
            g,
            "sack",
            edge + w / 2,
            j * 0.178 - (j ? 0.024 : 0.046),
            wave * 0.053,
            0.624,
            j ? 0.221 : 0.243,
            w + 0.014,
            half + wave * 0.095 + (k % 2) * Math.PI,
          );
          edge += w;
        }
      }
      registerCover(item, g);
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
  const build = { breakwater, railhead, floodgate, shipbreak, bellmarket }[
    map.id
  ];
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
    panel(item, paint) {
      const g = subgroup(
        pallets,
        item.x,
        item.y,
        item.z,
        item.row.along ? half : 0,
      );
      paint(g);
      registerCover(item, g);
    },
  });
  yield 0.28;

  // The dock road passes through a break in the western side wall.
  for (const [a, b] of layout.rangeSide ?? [[-26, 50]])
    solid(-74, (a + b) / 2, 0.7, 2.8, b - a);
  solid(-65, -26, 18, 4, 0.7);
  firingRange(root, rain, layout.rangeSide);

  harbour(root, solid);
  const roomsDetail = rooms.map((room) =>
    fitOut(scene, room, colliders, solid),
  );
  if (layout.covered) rooms.push(layout.covered);
  if (layout.interiors) rooms.push(...layout.interiors);
  const exclusions = yard
    ? TRACKS.map(([x, a, b]) => box(x, (a + b) * 0.5, 4.12, 2, b - a))
    : [];
  if (layout.exclusions) exclusions.push(...layout.exclusions);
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
  yield 0.42;
  // The northern combat pad lies in the coastal grove. Reserve its rotor
  // clearance as well as the road and the main hangars before planting.
  if (map === MAPS.floodgate) exclusions.push(box(-28, -114, 13, 5, 15));
  const aprons = [-1, 0, 1].map((lane) => {
    const { x, z } = relaySite(lane, map.id);
    return box(x, z, 12.5, 2, 12.5);
  });
  // The southern field can host all three rotorcraft, even the wide tilt
  // rotor. Keep tall seed heads out of its painted touchdown circle.
  const tilt = FLEET.osprey;
  aprons.push(box(tilt.x, tilt.z, 2 * tilt.rotor, 2, 2 * tilt.rotor));
  const flora = vegetation(scene, colliders, [...rooms, ...exclusions], aprons);
  yield 0.65;
  const selectGround = makeGround(
    scene,
    colliders,
    rain,
    clock,
    sharedAir ? null : air.coast,
    layout.pavedDistrict,
  );
  yield 0.76;
  const small = map.points.map((p) => objective(scene, p)),
    large = sectors.map((p) => objective(scene, p, yard && p.id === "D")),
    assault = fronts.map((p, i) =>
      i < large.length ? { ...large[i], ...p } : objective(scene, p),
    );
  const circuits = [...small, ...assault];
  for (const q of circuits) reservePanel(q, colliders);
  let points = small;
  const drawBounds = drawRegion(sunlight, air.sun);
  const lamps = portLights(root, scene, parent);
  const selectDetail = batchScenery(root, null, true);
  const selectPallets = batchScenery(pallets, breakables, true, scar);
  yield 0.86;
  const rubble = breachView(pallets, colliders, rain, barricades.length);
  function cut(item, at, refresh) {
    item.health = 0;
    item.hit = { ...at };
    breakCover(item);
    refresh(item.collider);
    rubble.scatter(item, at, item.max);
  }
  function breach(at, strength, radius, refresh) {
    return breachCover(
      colliders,
      at,
      strength,
      radius,
      refresh,
      (item, origin, power) => {
        revision++;
        rubble.scatter(item, origin, power);
      },
    );
  }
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
  const moorings = reserveShips(colliders);
  indexWalls(colliders);
  const navigable = indexWalls([...colliders, ...channelBlocks()]);
  const garage = createFleet(scene, jeep, colliders, drawBounds);
  yield 0.98;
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
    positionFleet(garage.fleet, teamSize, mode, selected, attack, fronts[0]);
  }
  function roomAt({ x, z, y = 0 }) {
    return rooms.find(
      (q) => y < q.maxY && x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ,
    );
  }
  const indoors = (point) => !!roomAt(point);
  function floorAt(point) {
    const { x, z } = point;
    if (point.y > 0.43 && !point.chassis) {
      for (const b of local(colliders, x - 0.3, z - 0.3, x + 0.3, z + 0.3)) {
        if (
          !b.disabled &&
          (b.crate || b.freight) &&
          Math.abs(b.maxY - point.y) < 0.07 &&
          x + 0.3 > b.minX &&
          x - 0.3 < b.maxX &&
          z + 0.3 > b.minZ &&
          z - 0.3 < b.maxZ
        )
          return b.surface;
      }
    }
    if (flooded(x, z)) return "water";
    const room = roomAt(point);
    if (room) return room.surface ?? "slab";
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
    lamps(renderer.capabilities.isWebGL2 && renderer.shadowMap.enabled);
    showers(rain.value, high);
    // The menu visor and orthographic survey need the whole island.
    const view = active ? drawBounds(camera) : null;
    selectGround(view);
    selectDetail(camera, high, 0, view);
    selectPallets(camera, high, revision, view);
    rubble.update(dt, camera);
    for (const detail of roomsDetail) detail(camera, high);
    air.update(time, camera, active ? tracks.clock.value : time, garage.fleet);
    flora.update(time, camera, high, view, garage.fleet);
    layout.update(time, dt);
    animate(time);
  }
  function reset(refresh) {
    lamps.power();
    setPanelWalls(circuits, false, refresh);
    tracks.reset();
    rubble.reset();
    airdrop.reset(refresh);
    falling.clear();
    for (const gate of layout.gates ?? []) resetGate(gate, refresh);
    for (const item of breakables) {
      if (item.rows) {
        const removed = item.collider.disabled;
        restoreStack(item);
        if (removed) refresh(item.collider);
        continue;
      }
      if (item.collider.disabled) {
        item.collider.disabled = false;
        refresh(item.collider);
      }
      item.health = item.max;
      if (item.collider.barricade) item.hit = null;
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
    panelLighting: lamps.power,
    air,
    map,
    root,
    airdrop,
    tracks,
    forecast: air.forecast,
    rain,
    colliders,
    moorings,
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
    hitCargo,
    stepCargo,
    barricades,
    chime: layout.chime,
    cut,
    breach,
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
  const scoutView = riderDeck(group, FLEET.scout, turret);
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
      scoutView(null);
      this.sync();
    },
    lights(p, exterior) {
      scoutView(p?.ride === this && !exterior ? p : null);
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
