import {
  AIRFIELD,
  mobilePost,
  embark,
  convoyStep,
  supportStep,
} from "./transport.js?rev=20261213-r5";
import { createFinishes } from "./finishes.js?rev=20261213-r5";
import { locker } from "./locker.js?rev=20261213-r5";
import { MAPS } from "./maps.js?rev=20261213-r5";
import {
  stepRoad,
  stepAir,
  availableRide,
  safeExit,
} from "./vehicles.js?rev=20261213-r5";
import {
  aidState,
  AID_SECONDS,
  callForAid,
  stopAid,
  canRevive,
  aided,
  nearFallen,
  aidEnabled,
  tendPlayer,
  tendAlly,
  rescuingPlayer,
} from "./rescue.js?rev=20261213-r5";
import { motionState, stance, moveFoot } from "./movement.js?rev=20261213-r5";
import {
  MODES,
  isRange,
  newRound,
  teamKey,
  setupPoints,
  casualty,
  tickRound,
  scorePlate,
  carries,
  FRONT_BONUS,
} from "./modes.js?rev=20261213-r5";
import {
  assignGoal,
  chooseSpawn,
  deployHeading,
  rallyTarget,
  following,
} from "./tactics.js?rev=20261213-r5";
import { missionProps } from "./mission-props.js?rev=20261213-r5";
import { createFlight } from "./flight.js?rev=20261213-r5";
import {
  warmUp,
  paint,
  survey,
  primeGeometry,
} from "./staging.js?rev=20261213-r5";
import { createCinema } from "./cinema.js?rev=20261213-r5";
import {
  createSoldier,
  createPatrolBatch,
  createPlayerBody,
  createTarget,
  createPortrait,
  stepLength,
} from "./actors.js?rev=20261213-r5";
import { loadArt } from "./art.js?rev=20261213-r5";
import { sunlight } from "./atmosphere.js?rev=20261213-r5";
import {
  FIXED_DT,
  WEAPONS,
  DIFFICULTIES,
  VERSION,
  BUILD,
} from "./config.js?rev=20261213-r5";
import {
  clamp,
  damp,
  distance,
  surfaceHeight,
  circleFree,
  local,
  moveCircle,
  yieldToPlayer,
  castWorld,
  raySphere,
  lineOfSight,
  transferAmmo,
  damageAtRange,
  createNav,
} from "./core.js?rev=20261213-r5";
import { buildWorld } from "./world.js?rev=20261213-r5";
import { BattlefieldAudio } from "./audio.js?rev=20261213-r5";
import { Effects } from "./effects.js?rev=20261213-r5";
import { WeaponView } from "./weapon-view.js?rev=20261213-r5";
import { Interface, readSettings, $, show } from "./ui.js?rev=20261213-r5";
import { LookInput, applyLook } from "./look-input.js?rev=20261213-r5";

const T = window.THREE;
const settings = readSettings();
const look = new LookInput(),
  debugMode = new URLSearchParams(location.search).has("debug");
let patrol,
  renderer,
  scene,
  camera,
  world,
  audio,
  fx,
  weaponView,
  playerBody,
  ui,
  portrait,
  finishes,
  kit,
  cinema,
  updateProps,
  flight;
const input = {
  keys: new Set(),
  fire: false,
  aim: false,
  look: false,
  queued: 0,
  jumpBuffer: 0,
  toggleProne: false,
  slideRequest: false,
};
const inventory = () =>
  WEAPONS.map((w) => ({ mag: w.mag, reserve: w.reserve }));
const p = {
  ...motionState(),
  ...aidState(),
  x: 0,
  y: 0,
  z: 68,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  pitch: 0,
  eye: 1.7,
  grounded: true,
  coyote: 0,
  health: 100,
  stamina: 100,
  sprint: 0,
  crouched: false,
  ads: 0,
  inspect: 0,
  bloom: 0,
  recoil: 0,
  recoilV: 0,
  weapon: 0,
  inventory: inventory(),
  cooldown: 0,
  reloadTime: 0,
  reloadStage: false,
  switchTime: 0,
  grenades: 2,
  grenadeTime: 0,
  meleeTime: 0,
  dead: false,
  respawn: 0,
  vehicle: false,
  ride: null,
  chase: false,
  invulnerable: 0,
  lastDamage: -99,
  gait: 0,
  strideLength: 1.79,
  land: 0,
  staminaDelay: 0,
};
const game = {
  phase: "menu",
  paused: false,
  windowed: false,
  player: p,
  bots: [],
  targets: [],
  grenades: [],
  time: 0,
  ...newRound("conquest"),
  difficulty: "regular",
  interaction: "",
  world: null,
  camera: null,
};
const sectors = new Map();
const boot = (...args) => world.tracks.boot(...args);
// Keep one skeleton per roster slot, independent of region and operation.
const squads = { blue: [], red: [] };
function allocateBots(size) {
  for (const b of game.bots) b.model.group.visible = false;
  game.bots.length = 0;
  for (const team of [1, -1]) {
    const pool = squads[teamKey(team)];
    const count = team === 1 ? size - 1 : size;
    for (let role = 0; role < count; role++) {
      const model = (pool[role] ??= createSoldier(scene, team, boot, patrol));
      model.group.visible = false;
      const id = game.bots.length;
      const name =
        (team === 1 ? "ALPHA-" : "RAVEN-") + String(role + 1).padStart(2, "0");
      game.bots.push({
        model,
        team,
        role,
        id,
        name,
        lane: [0, 0, -1, 1, -1, 1][role % 6],
        limit: world.limit,
        passenger: null,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        health: 100,
        alive: false,
        respawn: 0,
        navTime: 0,
        objective: id % 3,
        kills: 0,
        deaths: 0,
        target: null,
        path: [],
        lastFired: -99,
        lastDamage: -99,
      });
    }
  }
}
function makeNav() {
  return world.limit > 83
    ? createNav(world.navigable, 300, 2)
    : createNav(world.colliders, 80);
}
let nav,
  accumulator = 0,
  lastTime = performance.now() / 1000,
  renderTime = 0,
  hudClock = 0,
  frameCount = 0,
  fpsClock = 0,
  smoothedFps = 60,
  dryCooldown = 0;
let activeQuality, activeWeather;
let environmentTime = 0,
  modalReturn = "menu",
  botPathBudget = 0,
  pointerPending = false,
  rawInputActive = false,
  diagnosticTime = 0;
const v1 = new T.Vector3(),
  v2 = new T.Vector3();
const chase = { reach: null, target: new T.Vector3(), arm: new T.Vector3() };
const frameSamples = [];
const motionTrace = [];
let frameP95 = 0,
  frameMax = 0,
  navMilliseconds = 0;

function fail(message) {
  show("errorScreen");
  $("errorMessage").textContent = message;
}
$("retryButton").onclick = () => location.reload();
try {
  await init();
} catch (error) {
  console.error(error);
  fail(
    "无法初始化 3D 战场。请启用浏览器硬件加速后重试。 / Unable to initialize 3D. Enable browser hardware acceleration and reload.",
  );
}

async function init() {
  if (!T) throw new Error("Three.js is unavailable");
  document.documentElement.dataset.build = BUILD;
  document.querySelector(".build-label").innerHTML =
    `SINGLE PLAYER <i></i> v${VERSION} / ${BUILD}`;
  document.querySelector("#pauseMenu .overline").textContent =
    `TACTICAL PAUSE / ${BUILD}`;
  scene = new T.Scene();
  scene.matrixAutoUpdate = false;
  camera = new T.PerspectiveCamera(
    settings.fov,
    innerWidth / innerHeight,
    0.08,
    1100,
  );
  camera.rotation.order = "YXZ";
  renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  renderer.domElement.setAttribute(
    "aria-label",
    "群岛前线战场 / Archipelago Frontline battlefield",
  );
  $("game").appendChild(renderer.domElement);
  audio = new BattlefieldAudio();
  ui = new Interface(settings, {
    settingsChanged: applySettings,
    weatherChanged: applyWeather,
    mapChanged: changeMap,
    uiSound: () => audio.ui(),
  });
  function status(percent, label) {
    $("startButton").firstElementChild.textContent =
      label + " · " + Math.round(percent) + "%";
    $("startButton").style.setProperty("--progress", percent + "%");
  }
  try {
    await loadArt((done, count) =>
      status((done / count) * 54, "载入模型 / LOADING"),
    );
    status(56, "布置岛屿 / STAGING");
    await paint();
  } catch (error) {
    console.error("Asset loading failed", error);
    fail(
      "战场资源未能完整载入。请检查连接并重新加载。 / Could not load the battlefield assets. Check your connection and retry.",
    );
    return;
  }
  world = buildWorld(scene, renderer, MAPS[ui.region]);
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle);
  game.teamSize = ui.fieldSize;
  portrait = createPortrait(scene.environment, $("inspectOperator"));
  cinema = createCinema(renderer, world.rain);
  flight = createFlight(scene);
  updateProps = missionProps(scene);
  fx = new Effects(scene);
  weaponView = new WeaponView(scene.environment);
  playerBody = createPlayerBody(scene, boot);
  finishes = createFinishes();
  for (const root of [
    portrait.body,
    playerBody.body,
    weaponView.scene,
    ...world.fleet.filter((v) => !v.ai).map((v) => v.group),
  ])
    finishes.bind(root);
  game.world = world;
  game.camera = camera;
  nav = makeNav();
  ui.bindPoints(world.points);
  applySettings();
  patrol = createPatrolBatch(scene, 32);
  allocateBots(ui.fieldSize);
  for (const [i, x, z] of [
    [0, -65, 25],
    [1, -70, 10],
    [2, -60, 0],
    [3, -65, -16],
  ]) {
    const model = createTarget(scene, i);
    model.group.visible = false;
    game.targets.push({
      id: 100 + i,
      team: -1,
      name: `靶标 / TARGET 0${i + 1}`,
      model,
      x,
      y: 0,
      z,
      yaw: Math.PI,
      health: 100,
      alive: true,
      respawn: 0,
      originX: x,
      training: true,
    });
  }
  status(60, "合成环境声 / AUDIO");
  await paint();
  audio.prepare();
  status(63, "准备光照 / LIGHTING");
  await paint();
  camera.position.set(0, 1.7, 68);
  world.update(0, 0, camera, settings.quality === "high");
  scene.add(fx.throwable);
  fx.throwable.visible = false;
  await warmUp(renderer, scene, camera, (v) =>
    status(64 + v * 17, "准备光照 / LIGHTING"),
  );
  status(82, "生成地图 / SURVEY");
  await paint();
  ui.chart = survey(renderer, scene, world);
  sectors.set(world.map.id, {
    world,
    views: new Map([[world.limit, { nav, chart: ui.chart }]]),
  });
  status(87, "整备装备 / LOADOUT");
  await paint();
  await warmUp(renderer, weaponView.scene, weaponView.camera, (v) =>
    status(87 + v * 6, "整备装备 / LOADOUT"),
  );
  primeGeometry(scene, () => cinema.battlefield(scene, camera));
  scene.remove(fx.throwable);
  fx.throwable.visible = true;
  primeGeometry(weaponView.scene, () => weaponView.render(renderer));
  // Prime the composed colour/depth passes together at the real spawn
  // angle. Their first draw can otherwise stall the first turn on ANGLE.
  await paint();
  renderer.info.reset();
  weaponView.update(0, {
    rotation: camera.quaternion,
    alive: true,
    equipped: ui.weapon,
  });
  cinema.battlefield(scene, camera);
  weaponView.render(renderer);
  status(94, "准备部署 / STANDBY");
  await paint();
  portrait.capture(renderer, scene, world.map);
  portrait.pose(ui.weapon, 0, 0, camera, world.map);
  await warmUp(renderer, portrait.scene, portrait.camera, (v) =>
    status(94 + v * 5, "准备部署 / STANDBY"),
  );
  primeGeometry(portrait.scene, () => cinema.menu(scene, camera, portrait, 0));
  await paint();
  cinema.menu(scene, camera, portrait, 0.1);
  await paint();
  await ui.warmHud(game, paint);
  kit = locker(ui, portrait, weaponView, finishes, () => world);
  $("skinButton").disabled = false;
  installControls();
  bindMenus();
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    pause();
    fail(
      "图形上下文已中断。重新加载可恢复游戏。 / Graphics context lost. Reload to restore the game.",
    );
  });
  $("game").setAttribute("aria-busy", "false");
  $("inspectOperator").removeAttribute("inert");
  $("menuSettings").disabled = $("helpButton").disabled = false;
  for (const button of document.querySelectorAll("[data-weather],[data-map]"))
    button.disabled = false;
  $("startButton").disabled = false;
  ui.refreshMode();
  $("startButton").firstElementChild.textContent = "部署出击 / DEPLOY";
  // Read-only diagnostics. No gameplay commands or hidden cheats.
  Object.defineProperty(window, "frontline", {
    value: Object.freeze({
      version: VERSION,
      snapshot: () => ({
        build: BUILD,
        phase: game.phase,
        paused: game.paused,
        mode: game.mode,
        map: world.map.id,
        teamSize: game.teamSize,
        limit: world.limit,
        roster: game.bots.length,
        kit: {
          start: ui.mode === "challenge" ? "foot" : ui.startVehicle,
          finishes: { ...finishes.picks },
        },
        weather: settings.rain ? "squall" : "sunbreak",
        windowed: game.windowed,
        time: Math.round(game.time * 10) / 10,
        remaining: Math.ceil(game.remaining),
        overtime: game.overtime,
        sector:
          game.mode === "breakthrough"
            ? (world.points[game.stage]?.id ?? "complete")
            : null,
        role:
          game.mode === "breakthrough"
            ? game.attack === 1
              ? "attack"
              : "defend"
            : null,
        order: game.order && { ...game.order },
        signal: game.signal && {
          ...game.signal,
          carrier:
            game.signal.carrier === p
              ? "player"
              : (game.signal.carrier?.id ?? null),
        },
        outcome: game.outcome && { ...game.outcome },
        player: {
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          health: p.health,
          stamina: p.stamina,
          crouched: p.crouched,
          stance: stance(p),
          eye: p.eye,
          lean: p.lean,
          focus: p.focus,
          velocity: Math.hypot(p.vx, p.vz),
          grounded: p.grounded,
          aid: Math.min(1, p.aid / AID_SECONDS),
          revived: p.revived,
          medic: p.medic?.id ?? null,
          helping: p.rescuing?.id ?? null,
          weapon: WEAPONS[p.weapon].id,
          mag: p.inventory[p.weapon]?.mag,
          reserve: p.inventory[p.weapon]?.reserve,
          inventory: p.inventory.map((a) => ({ ...a })),
          dead: p.dead,
          vehicle: p.vehicle,
          ride: p.ride?.id ?? null,
          reloading: p.reloadTime > 0,
          grenades: p.grenades,
          ads: p.ads,
          inspecting: p.inspect > 0.45,
        },
        tickets: { ...game.tickets },
        points: world.points.map((q) => ({
          id: q.id,
          owner: q.owner,
          progress: q.progress,
          contested: q.contested,
          pressure: q.pressure,
          blue: q.blue,
          red: q.red,
        })),
        bots: game.bots.map((b) => ({
          id: b.id,
          team: b.team,
          alive: b.alive,
          x: b.x,
          z: b.z,
          health: b.health,
          revived: b.revived,
          down: aidEnabled(game) && canRevive(b),
          cover: b.coverTime > 0,
          following: !!following(game, b),
          goal: b.dest && { ...b.dest },
        })),
        targets: game.targets.map((b) => ({
          x: b.x,
          z: b.z,
          alive: b.alive,
          health: b.health,
        })),
        grenades: game.grenades.length,
        airdrops: world.airdrop.drops
          .filter((d) => d.load.visible)
          .map((d) => ({
            x: d.load.position.x,
            y: d.load.position.y,
            z: d.load.position.z,
            landed: d.ready,
          })),
        intactPallets: world.crates.filter((item) => !item.collider.disabled)
          .length,
        vehicles: world.fleet
          .filter((v) => v.enabled)
          .map((v) => ({
            ai: !!v.ai,
            team: v.team,
            passengers: v.passengers?.length,
            afloat: v.afloat,
            cruise: v.cruise,
            id: v.id,
            x: v.x,
            y: v.y,
            z: v.z,
            heading: v.yaw,
            health: v.health,
            speed: v.speed,
            altitude: v.altitude,
            rpm: v.rpm,
            available: !v.destroyed,
            returning: v.returning,
            battery: v.battery,
            sport: v.sport,
            blocked: v.blocked,
            braking: v.braking,
            mounted: p.ride === v,
            exterior: p.ride === v && chase.reach !== null,
          })),
        scout: {
          speed: world.jeep.speed,
          heading: world.jeep.yaw,
          health: world.jeep.health,
          view:
            p.ride !== world.jeep
              ? null
              : chase.reach === null
                ? "seat"
                : "exterior",
          cameraDistance: chase.reach ?? 0,
          braking: world.jeep.braking,
        },
        stats: { ...game.stats },
        audio: {
          state: audio.ctx?.state || "locked",
          voices: audio.voices,
          volume: audio.volume,
          music: audio.score.state,
          peak: audio.meter(),
        },
        graphics: {
          quality: settings.quality,
          width: renderer.domElement.width,
          height: renderer.domElement.height,
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          fps: Math.round(smoothedFps),
          frameP95Ms: Math.round(frameP95 * 10) / 10,
          frameMaxMs: Math.round(frameMax * 10) / 10,
          navigationMs: Math.round(navMilliseconds * 100) / 100,
        },
        inputMode: game.windowed
          ? "windowed"
          : rawInputActive
            ? "raw"
            : "standard",
      }),
    }),
    writable: false,
  });
  requestAnimationFrame((ms) => {
    lastTime = ms / 1000;
    requestAnimationFrame(frame);
  });
}

// Static scenery is expensive to assemble. Keep a layer per visited map,
// sharing one sky, sea reflection, shadow map and set of dynamic actors.
async function changeMap(id, size = ui.fieldSize) {
  if (
    game.phase !== "menu" ||
    (world.map.id === id && game.teamSize === size) ||
    $("startButton").disabled
  )
    return;
  $("missionPanel").inert = true;
  const buttons = document.querySelectorAll(
    "[data-map],#startButton,#skinButton,#rideButton",
  );
  for (const b of buttons) b.disabled = true;
  const caption = $("startButton").firstElementChild;
  caption.textContent = "调动中 / TRANSFERRING…";
  await paint();
  try {
    const previous = world,
      changed = id !== previous.map.id;
    let active = sectors.get(id);
    const fresh = !active;
    if (changed) {
      scene.remove(previous.layer);
      if (fresh) {
        const next = buildWorld(scene, renderer, MAPS[id], previous.air);
        for (const v of next.fleet) if (!v.ai) finishes.bind(v.group);
        active = { world: next, views: new Map() };
        sectors.set(id, active);
      } else scene.add(active.world.layer);
    }
    world = game.world = active.world;
    world.scale(size, ui.mode, ui.startVehicle);
    game.teamSize = size;
    allocateBots(size);
    if (!active.views.has(world.limit)) {
      world.update(environmentTime, 0, camera, settings.quality === "high");
      active.views.set(world.limit, {
        nav: makeNav(),
        chart: survey(renderer, scene, world),
      });
    }
    const view = active.views.get(world.limit);
    nav = view.nav;
    ui.chart = view.chart;
    if (fresh)
      primeGeometry(world.layer, () => cinema.battlefield(scene, camera));
    ui.bindPoints(world.points);
    ui.bindMap(id);
    updateProps(game);
    portrait.resize();
    renderer.shadowMap.needsUpdate = true;
    caption.textContent = "部署出击 / DEPLOY";
    for (const b of buttons) b.disabled = false;
    $("missionPanel").inert = false;
    ui.refreshMode();
    ui.refreshRide();
  } catch (e) {
    console.error(e);
    fail(
      "地图加载失败，请重新加载。 / Failed to stage this map. Reload to retry.",
    );
  }
}

function applyWeather() {
  if (activeWeather === settings.rain) return;
  activeWeather = settings.rain;
  world.forecast(settings.rain);
  weaponView.forecast(settings.rain, scene.environment, world.sun);
  portrait.forecast(settings.rain, scene.environment);
  audio.forecast(settings.rain);
}
// Keep text and input in CSS pixels. Budget only the 3D framebuffer on
// high-density screens; the high preset retains native resolution up to 1.5x.
function sizeRenderer() {
  const quality = settings.quality;
  const pixels = quality === "balanced" ? 1920 * 1080 : 1366 * 768;
  const scale =
    quality === "high"
      ? 1.5
      : Math.min(1, Math.sqrt(pixels / Math.max(1, innerWidth * innerHeight)));
  const ratio = Math.min(devicePixelRatio, scale);
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  cinema.resize();
  portrait.resize();
}
function applySettings() {
  audio.setVolume(settings.volume);
  audio.score.volume(settings.music);
  applyWeather();
  if (activeQuality !== settings.quality) {
    const high = settings.quality === "high",
      shadows = settings.quality !== "low";
    activeQuality = settings.quality;
    // Changing the light counts invalidates Three r128's cached shader variants;
    // only turning off shadowMap would leave a stale shadow texture on surfaces.
    for (const light of [world.sun, weaponView.sun, portrait.key]) {
      light.castShadow = shadows;
      const shadow = light.shadow;
      const width = Math.min(
        renderer.capabilities.maxTextureSize,
        light === world.sun
          ? high
            ? 4096
            : 2048
          : high
            ? light === portrait.key
              ? 1536
              : 1024
            : 768,
      );
      if (!shadows || width !== shadow.mapSize.x) {
        shadow.map?.dispose();
        shadow.map = null;
        shadow.mapSize.set(width, width);
      }
    }
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.needsUpdate = true;
    sizeRenderer();
  }
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  ui?.syncSettings();
}
function clearInput() {
  input.keys.clear();
  input.fire = input.aim = input.look = false;
  input.queued = input.jumpBuffer = 0;
  input.toggleProne = input.slideRequest = false;
  look.reset();
}
function locked() {
  return document.pointerLockElement === renderer.domElement;
}
async function lockPointer() {
  if (!renderer.domElement.requestPointerLock) {
    pointerFailure();
    return;
  }
  pointerPending = true;
  rawInputActive = false;
  try {
    try {
      await renderer.domElement.requestPointerLock({
        unadjustedMovement: settings.rawInput,
      });
      rawInputActive = settings.rawInput;
    } catch (error) {
      if (error.name !== "NotSupportedError" || !settings.rawInput) throw error;
      await renderer.domElement.requestPointerLock();
      ui.message(
        "浏览器不支持原始输入，已使用标准鼠标输入。 / Raw input unsupported. Using standard pointer input.",
        3,
      );
    }
  } catch (error) {
    pointerFailure(error);
  } finally {
    pointerPending = false;
  }
}
function pointerFailure(error) {
  if (game.phase !== "active" || p.dead || game.windowed) return;
  pause();
  show("windowedButton");
  $("pauseHint").textContent =
    "浏览器未能锁定鼠标。可重试，或选择窗口操作。 / Pointer capture unavailable. Retry or use windowed controls.";
  if (error) console.info("Pointer capture:", error.name, error.message);
}
function hideScreens() {
  for (const id of [
    "menu",
    "pauseMenu",
    "settingsMenu",
    "helpMenu",
    "deathScreen",
    "endScreen",
  ])
    show(id, false);
}
function startMatch() {
  audio.unlock().then((ok) => {
    if (!ok)
      ui.message(
        "音频不可用，游戏仍可继续。 / Audio unavailable; the game can continue.",
        4,
      );
  });
  clearInput();
  hideScreens();
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle);
  world.reset(nav.refresh);
  fx.reset();
  ui.reset();
  motionTrace.length = 0;
  game.windowed = false;
  show("windowedButton", false);
  show("scoreboard", false);
  document.querySelector(".minimap-frame").classList.remove("expanded");
  $("bottomHint").textContent =
    "WASD 移动 / MOVE　⇧ 冲刺 / SPRINT　R 换弹 / RELOAD　ESC 暂停 / PAUSE";
  game.phase = "active";
  game.paused = false;
  hudClock = 1 / 30;
  game.interaction = "";
  frameSamples.length = 0;
  frameCount = fpsClock = frameP95 = frameMax = 0;
  Object.assign(game, newRound(ui.mode, ui.attack, ui.fieldSize), {
    outcome: null,
  });
  game.difficulty = $("difficulty").value;
  game.time = 0;
  audio.flyover(null);
  game.grenades.forEach((g) => scene.remove(g.mesh));
  game.grenades = [];
  accumulator = 0;
  allocateBots(isRange(game.mode) ? 0 : game.teamSize);
  setupPoints(game, world.points);
  p.dead = true;
  p.lastShot = -99;
  resetPlayer(ui.weapon, playerSpawn());
  for (const bot of game.bots) {
    bot.model.group.visible = false;
    if (!isRange(game.mode)) respawnBot(bot, true);
  }
  for (const target of game.targets) {
    target.x = target.originX;
    target.health = game.mode === "challenge" ? 1 : 100;
    target.alive = isRange(game.mode);
    target.respawn = 0;
    target.model.group.visible = target.alive;
    target.y = surfaceHeight(target.x, target.z);
    target.model.group.position.set(target.x, target.y, target.z);
    target.model.group.rotation.set(0, Math.PI, 0);
    target.model.hinge.rotation.x = 0;
  }
  updateProps(game);
  ui.start(game);
  show("hud");
  document.body.classList.add("playing");
  const mount =
    game.mode !== "challenge" &&
    world.fleet.find((v) => v.enabled && !v.ai && v.id === ui.startVehicle);
  if (mount) board(mount);
  else if (game.mode === "skirmish")
    ui.message(
      `全队率先取得 ${game.goal} 次击倒 / FIRST TEAM TO ${game.goal}`,
      3.6,
    );
  else ui.message(MODES[game.mode].briefing ?? frontBriefing(), 3.6);
  audio.ui("capture");
  lastTime = performance.now() / 1000;
  lockPointer();
}
function frontBriefing() {
  const q = world.points[game.stage];
  return (
    (game.attack === 1 ? "突破 / TAKE " : "防守 / DEFEND ") +
    q.id +
    " · " +
    q.name +
    " / " +
    q.en
  );
}
function playerSpawn(requested = null) {
  if (isRange(game.mode)) return { x: -65, z: 44, yaw: 0 };
  const start = { x: 0, z: 68, yaw: 0 };
  if (
    !requested &&
    (game.mode === "signal" ||
      (game.mode === "conquest" && game.teamSize === 6) ||
      (game.mode === "skirmish" && game.teamSize > 6 && !game.time)) &&
    circleFree(0, 68, 0.8, world.obstacles) &&
    !game.bots.some(
      (b) => b.alive && distance(b, start) < (b.team === 1 ? 2 : 14),
    )
  )
    return start;
  const spot =
    chooseSpawn(game, nav, 1, 0, game.time === 0, requested) ??
    (requested ? playerSpawn() : start);
  return { ...spot, yaw: deployHeading(game, spot, 1) };
}
function resetPlayer(weapon, spawn) {
  Object.assign(p, {
    ...motionState(),
    ...aidState(),
    limit: world.limit,
    resupplyAt: 0,
    x: spawn.x,
    z: spawn.z,
    y: surfaceHeight(spawn.x, spawn.z),
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spawn.yaw,
    pitch: 0,
    eye: 1.7,
    health: 100,
    stamina: 100,
    sprint: 0,
    crouched: false,
    ads: 0,
    inspect: 0,
    bloom: 0,
    recoil: 0,
    recoilV: 0,
    weapon,
    cooldown: 0.2,
    reloadTime: 0,
    switchTime: 0,
    grenades: game.mode === "challenge" ? 0 : 2,
    grenadeTime: 0,
    meleeTime: 0,
    dead: false,
    respawn: 0,
    vehicle: false,
    ride: null,
    chase: false,
    invulnerable: 2.5,
    lastDamage: -99,
    gait: 0,
    strideLength: 1.79,
    land: 0,
    staminaDelay: 0,
    grounded: true,
    coyote: 0.12,
  });
  p.inventory = inventory();
  playerBody.reset();
  camera.fov = settings.fov;
  weaponView.select(weapon);
  weaponView.update(1 / 60, { alive: true });
  show("deathScreen", false);
  clearInput();
  updateCamera(1 / 60);
}
function respawnBot(b, initial = false, requested = null) {
  b.passenger = null;
  const lane =
    game.teamSize > 6
      ? b.lane
      : initial
        ? (b.id % 3) - 1
        : Math.floor(Math.random() * 3) - 1;
  const spawn = (requested &&
    chooseSpawn(game, nav, b.team, lane, initial, requested)) ||
    chooseSpawn(game, nav, b.team, lane, initial) || { x: 0, z: 68 * b.team };
  Object.assign(b, {
    x: spawn.x,
    z: spawn.z,
    y: surfaceHeight(spawn.x, spawn.z),
    yaw: deployHeading(game, spawn, b.team),
    dest: null,
    revived: false,
    health: 100,
    alive: true,
    respawn: 0,
    navTime: Math.random(),
    thinkTime: Math.random() * 0.3,
    shotTime: 0,
    reloadTime: 0,
    mag: 24,
    burst: 0,
    burstPause: 0,
    reaction: 0,
    target: null,
    path: [],
    walk: (b.id * 0.731) % (2 * stepLength),
    flash: 0,
    lastFired: -99,
    lastDamage: -99,
    underFire: 0,
    coverTime: 0,
    coverDest: null,
    tacticTime: Math.random() * 2,
    playerHit: -99,
  });
  b.model.group.visible = true;
  b.model.group.position.set(b.x, b.y, b.z);
  b.model.group.rotation.set(0, b.yaw, 0);
  b.moving = false;
  b.motionX = 0;
  b.motionZ = b.team === 1 ? -1 : 1;
  b.fallTime = 0;
  b.model.reset();
  if (!initial) b.objective = (b.objective + 1) % 3;
  else {
    b.objective = b.id % 3;
    b.kills = 0;
    b.deaths = 0;
  }
  if (!requested) embark(game, b);
}
function pause() {
  if (game.phase !== "active" || game.paused) return;
  game.paused = true;
  show("hud");
  clearInput();
  audio.pause();
  $("pauseHint").textContent = "战场已暂停。 / The battlefield is paused.";
  show("windowedButton", false);
  show("pauseMenu");
  show("deathScreen", false);
  show("scoreboard", false);
  if (locked()) document.exitPointerLock();
}
function resume() {
  if (game.phase !== "active") return;
  show("pauseMenu", false);
  show("settingsMenu", false);
  show("helpMenu", false);
  game.paused = false;
  clearInput();
  lastTime = performance.now() / 1000;
  audio.unlock();
  if (p.dead) show("deathScreen");
  else if (!game.windowed) lockPointer();
}
function returnToMenu() {
  game.phase = "menu";
  game.paused = false;
  game.windowed = rawInputActive = false;
  clearInput();
  audio.flyover(null);
  audio.engineSpeed(0, false);
  audio.setListener({ x: 0, y: 1.62, z: 0 }, 0);
  audio.score.follow(game);
  audio.unlock();
  hideScreens();
  show("menu");
  flight(null);
  portrait.reset();
  playerBody.reset();
  portrait.resize();
  show("hud", false);
  document.body.classList.remove("playing");
  if (locked()) document.exitPointerLock();
  game.bots.forEach((b) => (b.model.group.visible = false));
  game.targets.forEach((b) => (b.model.group.visible = false));
  game.grenades.forEach((g) => scene.remove(g.mesh));
  game.grenades = [];
  fx.reset();
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle);
  world.reset(nav.refresh);
  updateProps(game);
}
function openModal(id) {
  modalReturn = game.phase === "active" ? "pauseMenu" : "menu";
  if (game.phase === "active") pause();
  show(modalReturn, false);
  show(id);
  $(id).querySelector("button,input,select")?.focus();
}
function closeModal(id) {
  show(id, false);
  show(modalReturn);
  if (modalReturn === "menu") portrait.resize();
  $(modalReturn).querySelector("button:not(:disabled)")?.focus();
}
function bindMenus() {
  const player = $("musicToggle");
  player.disabled = false;
  function enableAudio(e) {
    if (game.phase === "menu" && !audio.active && !player.contains(e.target))
      audio.unlock();
  }
  document.addEventListener("pointerdown", enableAudio, { capture: true });
  document.addEventListener("keydown", enableAudio, { capture: true });
  let previousMusic = settings.music || 0.6;
  player.onclick = () => {
    if (audio.score.status === "failed") audio.score.status = "locked";
    else if (audio.active && settings.music) {
      previousMusic = settings.music;
      settings.music = 0;
    } else if (!settings.music) settings.music = previousMusic;
    ui.saveSettings();
    audio.score.volume(settings.music);
    audio.unlock();
    audio.score.start();
  };
  $("startButton").onclick = startMatch;
  $("resumeButton").onclick = resume;
  $("windowedButton").onclick = () => {
    game.windowed = true;
    resume();
    $("bottomHint").textContent =
      "WASD 移动 / MOVE · 右键拖动 / RMB DRAG LOOK · Q 瞄准 / AIM · P 暂停 / PAUSE";
    ui.message(
      "窗口操作：右键拖动观察，Q 切换瞄准。 / WINDOWED: RMB drag to look. Q toggles aim.",
      5,
    );
  };
  $("menuSettings").onclick = $("pauseSettings").onclick = () =>
    openModal("settingsMenu");
  $("helpButton").onclick = $("pauseHelp").onclick = () =>
    openModal("helpMenu");
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => closeModal(b.dataset.close);
  $("pauseButton").onclick = pause;
  $("returnButton").onclick = $("endReturn").onclick = returnToMenu;
  $("restartButton").onclick = $("playAgain").onclick = startMatch;
  $("redeployButton").onclick = redeploy;
  $("aidReturn").onclick = returnToFight;
}
function installControls() {
  document.addEventListener("keydown", (e) => {
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!$("settingsMenu").classList.contains("hidden")) {
        closeModal("settingsMenu");
        return;
      }
      if (!$("helpMenu").classList.contains("hidden")) {
        closeModal("helpMenu");
        return;
      }
      if (kit.open && e.code === "Escape") {
        kit.close();
        return;
      }
      if (game.phase === "active" && !e.repeat) {
        if (game.paused && e.code === "KeyP") resume();
        else pause();
      }
      return;
    }
    if (game.phase !== "active" || game.paused) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (p.dead) {
      if (e.code === "Space" && p.respawn <= 0) {
        e.preventDefault();
        redeploy();
      }
      return;
    }
    if (!locked() && !game.windowed) return;
    if (
      [
        "Space",
        "Tab",
        "ControlLeft",
        "ControlRight",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ].includes(e.code)
    )
      e.preventDefault();
    input.keys.add(e.code);
    if (e.code === "Tab") show("scoreboard");
    if (e.repeat) return;
    if (e.code === "KeyZ" && !p.vehicle) input.toggleProne = true;
    if (["KeyC", "ControlLeft", "ControlRight"].includes(e.code) && !p.vehicle)
      input.slideRequest = true;
    if (e.code === "Space" && !p.vehicle) input.jumpBuffer = 0.15;
    if (e.code === "KeyQ" && game.windowed) input.aim = !input.aim;
    if (e.code === "KeyR") {
      if (p.ride?.chassis.air && p.ride.altitude > 0)
        p.ride.autoLand = !p.ride.autoLand;
      else reload();
    }
    if (e.code === "KeyB" && p.ride && p.ride.horn <= 0) {
      p.ride.horn = 0.78;
      audio.horn(p.ride.id);
    }
    if (e.code === "Space" && p.ride) p.ride.autoLand = false;
    if (e.code === "KeyE") interact();
    if (e.code === "KeyT" && !isRange(game.mode)) rally();
    if (e.code === "KeyX" && game.order) clearOrder();
    if (e.code === "KeyG") throwGrenade();
    if (e.code === "KeyV") {
      if (p.vehicle) p.chase = !p.chase;
      else melee();
    }
    if (e.code === "KeyH") $("hud").classList.toggle("hidden");
    if (e.code === "Tab" || e.code === "KeyM") show("hud");
    if (e.code === "KeyM")
      document.querySelector(".minimap-frame").classList.toggle("expanded");
    if (/^Digit[1-5]$/.test(e.code)) switchWeapon(Number(e.code.slice(5)) - 1);
  });
  document.addEventListener("keyup", (e) => {
    input.keys.delete(e.code);
    if (e.code === "Tab") show("scoreboard", false);
  });
  document.addEventListener("mousemove", (e) => {
    if (game.phase !== "active" || game.paused || p.dead) return;
    if (locked()) look.relative(e.movementX, e.movementY);
    else if (game.windowed && input.look) look.drag(e.clientX, e.clientY);
  });
  document.addEventListener("mousedown", (e) => {
    if (
      game.phase !== "active" ||
      game.paused ||
      p.dead ||
      (!locked() && !game.windowed)
    )
      return;
    if (e.button === 0) {
      input.fire = true;
      input.queued = 0.25;
    }
    if (e.button === 2) {
      input.look = true;
      if (game.windowed) look.beginDrag(e.clientX, e.clientY);
      else input.aim = true;
    }
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) input.fire = false;
    if (e.button === 2) {
      input.look = false;
      look.endDrag();
      if (!game.windowed) input.aim = false;
    }
  });
  renderer.domElement.addEventListener("contextmenu", (e) =>
    e.preventDefault(),
  );
  renderer.domElement.addEventListener(
    "wheel",
    (e) => {
      if ((!locked() && !game.windowed) || game.paused || p.dead) return;
      e.preventDefault();
      if (p.switchTime <= 0)
        switchWeapon((p.weapon + (e.deltaY > 0 ? 1 : 4)) % 5);
    },
    { passive: false },
  );
  document.addEventListener("pointerlockchange", () => {
    look.reset(locked());
    if (
      !locked() &&
      !game.windowed &&
      game.phase === "active" &&
      !game.paused &&
      !p.dead
    )
      pause();
  });
  document.addEventListener("pointerlockerror", () => {
    if (!pointerPending) pointerFailure();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (game.phase === "active") pause();
      else audio.pause();
    } else if (game.phase !== "active" && audio.ctx) audio.unlock();
  });
  window.addEventListener("blur", () => pause());
  window.addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    weaponView.resize();
    sizeRenderer();
  });
}

function switchWeapon(index) {
  if (p.vehicle || p.dead || p.vault || p.rescuing || index === p.weapon)
    return;
  p.weapon = index;
  p.reloadTime = 0;
  p.switchTime = 0.3;
  p.cooldown = Math.max(p.cooldown, 0.2);
  p.ads = 0;
  p.bloom = 0;
  audio.reload(0);
}
function reload() {
  if (
    p.dead ||
    p.vehicle ||
    p.vault ||
    p.rescuing ||
    p.reloadTime > 0 ||
    p.meleeTime > 0
  )
    return;
  const w = WEAPONS[p.weapon],
    a = p.inventory[p.weapon];
  if (a.mag >= w.mag || a.reserve === 0) return;
  p.reloadTime = w.reload;
  p.reloadStage = false;
  input.aim = false;
  audio.reload(0);
}
function aimDirection() {
  return new T.Vector3(0, 0, -1).applyEuler(
    new T.Euler(p.pitch + p.recoil, p.yaw, 0, "YXZ"),
  );
}
function eyeOf(unit) {
  return {
    x: unit.x + (unit === p ? p.offsetX : 0),
    y: (unit.y || 0) + (unit === p ? p.eye : 1.5),
    z: unit.z + (unit === p ? p.offsetZ : 0),
  };
}
function resetPaths() {
  for (const b of game.bots) {
    b.navTime = 0;
    b.path = [];
    b.dest = null;
  }
}
function clearOrder() {
  game.order = null;
  for (const b of game.bots) if (b.id < 2) b.navTime = 0;
}
function rally() {
  const origin = eyeOf(p),
    dir = aimDirection();
  const surface = castWorld(
    origin,
    dir,
    activeColliders(p.vehicle),
    world.limit > 83 ? 220 : 75,
    0,
    surfaceHeight,
  );
  game.order = {
    ...rallyTarget(game, origin, dir, surface?.distance ?? 52),
    until: game.time + 22,
  };
  for (const b of game.bots) if (b.id < 2) b.navTime = 0;
  audio.ui("capture");
  ui.message(
    "小队集结 " + game.order.label + " / REGROUP · X 取消 / CANCEL",
    2,
  );
}
function units() {
  return isRange(game.mode) ? game.targets : game.bots;
}
function activeColliders(ignoreVehicle = false) {
  return ignoreVehicle && p.ride ? p.ride.obstacles : world.obstacles;
}
function rayUnit(origin, dir, unit, range) {
  let best = null;
  const feet = unit.y || 0;
  const player = unit === p,
    eye = player ? p.eye : 1.72;
  const low = player && eye < 0.8;
  for (const [height, r, head] of low
    ? [
        [1, 0.205, true],
        [0.65, 0.24, false],
        [0.48, 0.22, false],
      ]
    : [
        [1, 0.23, true],
        [0.715, 0.34, false],
        [0.42, 0.33, false],
      ]) {
    const offset = player ? height : 0;
    const hit = raySphere(
      origin,
      dir,
      {
        x: unit.x + offset * p.offsetX,
        y: feet + eye * height,
        z: unit.z + offset * p.offsetZ,
      },
      r,
      range,
    );
    if (hit !== null && (!best || hit < best.distance))
      best = { distance: hit, head };
  }
  return best;
}
// The exterior view projects the same line of sight as the seat. Only
// shootRay applies hit effects or changes game state.
function traceSight(origin, dir, range, source) {
  const env = castWorld(
    origin,
    dir,
    activeColliders(source === p && p.vehicle),
    range,
    0,
    surfaceHeight,
  );
  let length = env?.distance ?? range,
    target = null,
    head = false;
  for (const unit of [...units(), p]) {
    if (
      unit === source ||
      (unit === p && (p.dead || isRange(game.mode))) ||
      (unit !== p && !unit.alive)
    )
      continue;
    const hit = rayUnit(origin, dir, unit, length);
    if (hit && hit.distance < length) {
      length = hit.distance;
      target = unit;
      head = hit.head;
    }
  }
  return { env, length, target, head };
}
function shootRay(
  origin,
  dir,
  range,
  baseDamage,
  team,
  source,
  weapon,
  headMultiplier = 2,
  falloff = null,
) {
  const { env, length, target, head } = traceSight(origin, dir, range, source);
  const end = new T.Vector3(
    origin.x + dir.x * length,
    origin.y + dir.y * length,
    origin.z + dir.z * length,
  );
  let effectiveHit = false;
  if (target) {
    if (
      (target.team !== team && target !== p) ||
      (target === p && team !== 1)
    ) {
      const damage = falloff
        ? damageAtRange(falloff, length, head)
        : baseDamage * (head ? headMultiplier : 1);
      hitUnit(target, damage, source, weapon, head);
      fx.hit(end, head);
      effectiveHit = true;
    }
  } else if (env) {
    const surface = env.collider.ground
      ? world.floorAt(end)
      : env.collider.surface;
    fx.impact(
      end,
      new T.Vector3(env.normal.x, env.normal.y, env.normal.z),
      surface,
      !env.collider.barrel &&
        !env.collider.crate &&
        !env.collider.airdrop &&
        !env.collider.vehicle,
    );
    audio.impact(surface, end);
    if (env.collider.crate) damageCrate(env.collider.crate, baseDamage, origin);
    if (env.collider.barrel)
      damageBarrel(env.collider.barrel, baseDamage, source);
    if (env.collider.vehicle)
      damageVehicle(env.collider.vehicle, baseDamage, source);
  }
  const muzzle =
    source === p
      ? new T.Vector3(origin.x, origin.y - 0.13, origin.z).addScaledVector(
          dir,
          0.7,
        )
      : new T.Vector3(origin.x, origin.y - 0.18, origin.z).addScaledVector(
          dir,
          0.55,
        );
  if (team === -1 && target !== p && !p.dead) {
    const offset = v1.subVectors(camera.position, origin);
    const along = offset.dot(dir);
    if (
      along > 0 &&
      along < length &&
      offset.lengthSq() - along * along < 2.9
    ) {
      audio.pass(v2.copy(origin).addScaledVector(dir, along));
    }
  }
  fx.tracer(muzzle, end, team === -1);
  return {
    hit: effectiveHit,
    head,
    killed: !!target && target !== p && !target.alive,
  };
}
function playerFire() {
  if (p.vault || p.rescuing) return false;
  if (
    p.dead ||
    p.cooldown > 0 ||
    p.reloadTime > 0 ||
    p.switchTime > 0 ||
    p.meleeTime > 0 ||
    p.grenadeTime > 0.25 ||
    p.sprint > 0.38
  )
    return false;
  if (p.para) return false;
  if (p.vehicle) return p.ride === world.jeep && turretFire();
  const w = WEAPONS[p.weapon],
    a = p.inventory[p.weapon];
  if (a.mag <= 0) {
    if (dryCooldown <= 0) {
      audio.empty();
      dryCooldown = 0.35;
      if (a.reserve === 0)
        ui.message(
          "弹药耗尽 · 寻找绿色补给箱 / OUT OF AMMO · Find a green supply crate",
          2,
        );
    }
    if (a.reserve > 0) reload();
    input.queued = 0;
    return false;
  }
  a.mag--;
  p.cooldown = w.interval;
  p.invulnerable = 0;
  game.stats.shots++;
  const origin = eyeOf(p),
    dir = aimDirection();
  let anyHit = false,
    head = false,
    killed = false;
  const move = Math.hypot(p.vx, p.vz),
    spread =
      w.spread * (1 - p.ads) +
      w.adsSpread * p.ads +
      (p.grounded ? 0 : 0.022) +
      p.bloom +
      (1 - p.ads * 0.8) * move * 0.0012;
  for (let n = 0; n < w.pellets; n++) {
    const radius = Math.sqrt(Math.random()) * spread,
      angle = Math.random() * Math.PI * 2;
    v1.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    v2.crossVectors(v1, dir).normalize();
    const ray = dir
      .clone()
      .addScaledVector(v1, Math.cos(angle) * radius)
      .addScaledVector(v2, Math.sin(angle) * radius)
      .normalize();
    const result = shootRay(
      origin,
      ray,
      w.range,
      w.damage,
      1,
      p,
      w.name,
      w.head,
      w,
    );
    anyHit ||= result.hit;
    head ||= result.head && result.hit;
    killed ||= result.killed;
  }
  if (!anyHit && game.mode === "challenge") game.stats.streak = 0;
  if (anyHit) {
    game.stats.hits++;
    if (!killed) {
      ui.hit(false, head);
      if (settings.hitSound) audio.confirm(false, head);
    } else ui.hit(true, head);
  }
  p.bloom = clamp(p.bloom + 0.003 * (1 - p.ads * 0.7), 0, 0.025);
  p.recoilV += w.recoil * 24 * (1 - p.ads * 0.4);
  p.yaw += (Math.random() - 0.5) * w.recoil * 0.17;
  weaponView.fire(w.recoil / 0.018);
  p.lastShot = game.time;
  audio.gun(w.sound);
  fx.shell(new T.Vector3(p.x, p.y + p.eye - 0.15, p.z), p.yaw);
  input.queued = 0;
  return true;
}
function hitUnit(unit, amount, source, weapon, head = false) {
  if (unit === p) {
    if (p.dead || p.invulnerable > 0) return;
    input.keys.delete("KeyI");
    const old = p.health;
    p.health = Math.max(0, p.health - amount);
    p.lastDamage = game.time;
    const dir = source
      ? Math.atan2(source.x - p.x, -(source.z - p.z)) + p.yaw
      : 0;
    ui.damage(dir);
    if (old - p.health > 3) audio.hurt();
    if (p.health <= 0) die(source, weapon);
    return;
  }
  if (!unit.alive) return;
  unit.health -= amount;
  unit.lastDamage = game.time;
  unit.underFire = 2;
  if (source === p) unit.playerHit = game.time;
  if (unit.health > 0) return;
  unit.alive = false;
  unit.fallTime = 0;
  unit.respawn = unit.training
    ? game.mode === "challenge"
      ? 1.25
      : 2.2
    : (game.mode === "skirmish" ? 3.8 : 6) + Math.random() * 2;
  if (!unit.training) {
    unit.model.marker.visible = false;
    unit.model.muzzle.visible = false;
    unit.deaths++;
    if (source && source !== p) source.kills = (source.kills || 0) + 1;
  }
  if (unit.training) {
    if (game.mode === "challenge") {
      const earned = scorePlate(game.stats, head);
      ui.score(
        (head ? "精准 / BULLSEYE" : "命中 / HIT") +
          " +" +
          earned +
          "  ·  ×" +
          game.stats.streak,
      );
    } else {
      game.stats.score += 50;
      game.stats.kills++;
      ui.score(
        "靶标命中 / TARGET DOWN +50" + (head ? "\n精准射击 / HEADSHOT" : ""),
      );
    }
    ui.hit(true, head);
    if (settings.hitSound) audio.confirm(true, head);
    return;
  }
  casualty(game, unit.team);
  ui.kill(
    source === p ? "你 / YOU" : source?.name || "爆炸 / BLAST",
    unit.name,
    source?.team ?? 1,
    weapon,
    head,
  );
  if (source === p) {
    game.stats.score += head ? 150 : 100;
    game.stats.kills++;
    if (head) game.stats.headshots++;
    ui.score(
      `${head ? "精准击杀 / HEADSHOT" : "击杀确认 / ELIMINATION"} +${head ? 150 : 100}`,
    );
    ui.hit(true, head);
    if (settings.hitSound) audio.confirm(true, head);
  } else if (game.time - unit.playerHit < 8 && unit.team === -1) {
    game.stats.assists++;
    game.stats.score += 40;
    ui.score("协助击杀 / ASSIST +40");
  }
}
function die(source, weapon) {
  const grounded = p.grounded && !p.vehicle;
  p.dead = true;
  callForAid(game, grounded);
  if (p.ride?.chassis.air && !p.ride.destroyed && p.ride.altitude > 0.25)
    p.ride.returning = true;
  p.ride = null;
  p.para = false;
  p.health = 0;
  p.vehicle = false;
  p.inspect = 0;
  p.respawn = game.mode === "skirmish" ? 3 : 5;
  show("hud");
  clearInput();
  show("scoreboard", false);
  p.reloadTime = 0;
  game.stats.deaths++;
  if (source && source !== p) source.kills = (source.kills || 0) + 1;
  casualty(game, 1, true);
  $("deathCause").textContent =
    `${source?.name || "环境 / ENVIRONMENT"} · ${weapon}`;
  ui.deployment(game);
  show("deathScreen");
  if (locked()) document.exitPointerLock();
}
function returnToFight() {
  if (game.paused || game.phase !== "active" || !aided(p)) return;
  if (!circleFree(p.x, p.z, 0.4, activeColliders(), p.y, 1.82)) {
    stopAid(p);
    return;
  }
  stopAid(p);
  Object.assign(p, motionState(), {
    revived: true,
    health: 64,
    invulnerable: 1.4,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    lastDamage: game.time,
    dead: false,
    respawn: 0,
    ads: 0,
    sprint: 0,
    crouched: true,
    eye: 1.08,
    recoil: 0,
    recoilV: 0,
    land: 0,
  });
  clearInput();
  show("deathScreen", false);
  ui.message("队友已将你救起 / BACK ON YOUR FEET", 2);
  audio.unlock();
  if (!game.windowed) lockPointer();
}
function redeploy() {
  if (!p.dead || p.respawn > 0 || game.phase !== "active") return;
  stopAid(p);
  const point =
    game.mode === "conquest" &&
    world.points.find(
      (q) => q.id === $("spawnSelect").value && q.owner === 1 && !q.contested,
    );
  const choice = $("spawnSelect").value;
  const focus =
    choice === "base" && game.teamSize > 6
      ? AIRFIELD
      : choice === "bison"
        ? mobilePost(game)
        : point || null;
  resetPlayer(p.weapon, playerSpawn(focus));
  game.paused = false;
  audio.unlock();
  ui.message("增援已抵达 / REINFORCEMENTS DEPLOYED", 2);
  if (!game.windowed) lockPointer();
}
function throwGrenade() {
  if (p.para || p.vault || p.rescuing) return;
  if (
    p.dead ||
    p.vehicle ||
    p.grenades <= 0 ||
    p.grenadeTime > 0 ||
    p.meleeTime > 0
  )
    return;
  p.grenades--;
  p.grenadeTime = 0.7;
  p.reloadTime = 0;
  p.invulnerable = 0;
  const dir = aimDirection(),
    origin = new T.Vector3(p.x, p.y + p.eye - 0.1, p.z);
  const blocked = castWorld(origin, dir, activeColliders(), 0.68, 0.11);
  origin.addScaledVector(
    dir,
    blocked ? Math.max(0, blocked.distance - 0.03) : 0.65,
  );
  const mesh = fx.throwable.clone();
  mesh.position.copy(origin);
  scene.add(mesh);
  game.grenades.push({
    mesh,
    v: dir.multiplyScalar(18).add(new T.Vector3(p.vx * 0.5, 4, p.vz * 0.5)),
    fuse: 2.8,
    source: p,
    bounces: 0,
  });
  audio.reload(1);
}
function melee() {
  if (p.para || p.vault || p.rescuing) return;
  if (p.dead || p.vehicle || p.meleeTime > 0 || p.grenadeTime > 0) return;
  p.meleeTime = 0.52;
  p.reloadTime = 0;
  p.invulnerable = 0;
  audio.jump(false);
  const origin = eyeOf(p),
    dir = aimDirection();
  let closest = null,
    range = 2.5;
  for (const b of units()) {
    if (!b.alive || b.team === 1) continue;
    const dx = b.x - p.x,
      dz = b.z - p.z,
      d = Math.hypot(dx, dz);
    if (
      d < range &&
      (dx * dir.x + dz * dir.z) / Math.max(d, 0.01) > 0.65 &&
      lineOfSight(origin, eyeOf(b), world.colliders)
    ) {
      closest = b;
      range = d;
    }
  }
  if (closest) {
    hitUnit(closest, 110, p, "近战 / MELEE");
    fx.hit(new T.Vector3(closest.x, 1.3, closest.z));
    ui.hit(true);
    if (settings.hitSound) audio.confirm(true);
  }
}

function footCue(cue, damage = 0) {
  if (cue === "step" || cue === "run")
    audio.step(world.floorAt(p), cue === "run");
  else if (cue === "dust") fx.dust(new T.Vector3(p.x, 0.08, p.z));
  else if (cue === "land" || cue === "jump") {
    audio.jump(cue === "land");
    if (damage > 0) hitUnit(p, damage, null, "坠落 / FALL");
  } else audio.motion(cue, world.floorAt(p));
}
function updatePlayer(dt) {
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.switchTime = Math.max(0, p.switchTime - dt);
  p.grenadeTime = Math.max(0, p.grenadeTime - dt);
  p.meleeTime = Math.max(0, p.meleeTime - dt);
  dryCooldown = Math.max(0, dryCooldown - dt);
  input.queued = Math.max(0, input.queued - dt);
  input.jumpBuffer = Math.max(0, input.jumpBuffer - dt);
  p.bloom = damp(p.bloom, 0, 7, dt);
  p.recoilV += (-95 * p.recoil - 17 * p.recoilV) * dt;
  p.recoil = clamp(p.recoil + p.recoilV * dt, -0.01, 0.4);
  p.land = damp(p.land, 0, 10, dt);
  if (p.dead) {
    p.respawn = Math.max(0, p.respawn - dt);
    tendPlayer(game, activeColliders(), dt);
    return;
  }
  if (p.rescuing) {
    const recovered = tendAlly(
      game,
      activeColliders(),
      input.keys.has("KeyE") && !input.fire,
      dt,
    );
    if (recovered) {
      recovered.model.group.visible = true;
      recovered.model.reset();
      audio.ui("capture");
      ui.score("救援 / REVIVE +120");
    }
  }
  const w = WEAPONS[p.weapon];
  if (p.reloadTime > 0) {
    p.reloadTime = Math.max(0, p.reloadTime - dt);
    if (!p.reloadStage && p.reloadTime < w.reload * 0.28) {
      p.reloadStage = true;
      audio.reload(1);
    }
    if (p.reloadTime === 0) {
      p.inventory[p.weapon] = transferAmmo(
        p.inventory[p.weapon].mag,
        p.inventory[p.weapon].reserve,
        w.mag,
      );
      audio.reload(1);
    }
  }
  const k = input.keys;
  if (game.windowed) {
    p.yaw +=
      (Number(k.has("ArrowLeft")) - Number(k.has("ArrowRight"))) * dt * 1.4;
    p.pitch = clamp(
      p.pitch + (Number(k.has("ArrowUp")) - Number(k.has("ArrowDown"))) * dt,
      -1.45,
      1.45,
    );
  }
  if (p.vehicle) {
    updateVehicle(dt);
    p.ads = damp(p.ads, 0, 15, dt);
    p.sprint = 0;
  } else {
    moveFoot(
      p,
      input,
      dt,
      w.mobility,
      activeColliders(),
      world.floorAt(p),
      world.rain.value,
      footCue,
    );
    if (game.mode === "challenge") {
      p.x = clamp(p.x, -71.35, -58.65);
      p.z = clamp(p.z, 40, 48);
    }
  }
  if (game.time - p.lastDamage > 6)
    p.health = Math.min(100, p.health + dt * 12);
  if (
    (((p.vehicle || w.auto) && input.fire) || input.queued > 0) &&
    (locked() || game.windowed)
  )
    playerFire();
}
// A padded boom retracts immediately at walls and eases back out when
// clear. Never smooth mouse angles or write the camera offset back to aim.
function chaseScout(dt) {
  const origin = eyeOf(p);
  const dir = aimDirection();
  const { length } = traceSight(origin, dir, 180, p);
  chase.target.copy(origin).addScaledVector(dir, length);
  const lift = (p.ride.chassis.air ? 0.397 : 0.355) - 0.47 * p.pitch;
  const arm = chase.arm.set(
    Math.sin(p.yaw) * Math.cos(lift),
    Math.sin(lift),
    Math.cos(p.yaw) * Math.cos(lift),
  );
  const desired =
    p.ride.chassis.boom +
    Math.abs(p.ride.speed) * 0.047 +
    (78 - settings.fov) * 0.044;
  const hit = castWorld(origin, arm, p.ride.obstacles, desired, 0.34);
  const limit = hit?.distance ?? desired;
  chase.reach = Math.min(limit, damp(chase.reach ?? limit, desired, 6, dt));
  const blend = clamp(chase.reach / 3.6, 0, 1);
  camera.position.copy(origin).addScaledVector(arm, chase.reach);
  camera.rotation.x -=
    ((p.ride.chassis.air ? 0.277 : 0.195) + 0.37 * p.pitch) * blend;
}
function updateCamera(dt) {
  const exterior = p.vehicle && p.chase && !input.aim;
  if (!exterior) chase.reach = null;
  if (p.dead) {
    audio.setListener(p, p.yaw, world.indoors(p));
    camera.position.set(p.x, p.y + 1.05, p.z);
    camera.rotation.set(-0.08, p.yaw, 0.12);
    return;
  }
  const shake = settings.shake,
    bob =
      p.grounded && !p.slide
        ? Math.sin(2 * p.gait - 0.41) *
          Math.min(0.025, Math.hypot(p.vx, p.vz) * 0.004) *
          (1 - p.ads * 0.7)
        : 0;
  camera.position.set(
    p.x + p.offsetX,
    p.y + p.eye + bob * shake - p.land * 0.035 * shake,
    p.z + p.offsetZ,
  );
  camera.rotation.set(
    p.pitch + p.recoil,
    p.yaw,
    -p.lean * 0.132 +
      (-p.land * 0.008 + p.slideWeight * 0.067 - p.climb * 0.068) * shake,
  );
  if (p.ride) {
    const car = p.ride;
    if (exterior) chaseScout(dt);
    else {
      car.group.localToWorld(
        camera.position.set(0, car.chassis.eye, car.chassis.eyeZ ?? 0),
      );
      camera.position.y += car.bump * 0.5 * shake;
      camera.rotation.x += car.pitch * 0.67;
      camera.rotation.z += car.roll * 0.87;
    }
  }
  const adsFov =
    p.weapon === 3
      ? (Math.atan(Math.tan((settings.fov * Math.PI) / 360) / 4) * 360) /
        Math.PI
      : WEAPONS[p.weapon].adsFov;
  const targetFov =
    (settings.fov + (p.vehicle ? 3 : p.sprint * 7)) * (1 - p.ads) +
    adsFov * p.ads * (1 - 0.105 * p.focus);
  camera.fov = damp(camera.fov, targetFov, 13, dt);
  camera.updateProjectionMatrix();
  audio.setListener(camera.position, p.yaw, world.indoors(p));
}
function turretFire() {
  const j = world.jeep;
  if (j.overheated || j.cooldown > 0) return false;
  p.cooldown = 0.1;
  j.cooldown = 0.1;
  j.heat = Math.min(1, j.heat + 0.065);
  j.flashTime = 0.055;
  if (j.heat >= 0.99) {
    j.overheated = true;
    ui.message("机枪过热 / TURRET OVERHEATED", 1.5);
  }
  game.stats.shots++;
  const origin = eyeOf(p),
    dir = aimDirection();
  dir.x += (Math.random() - 0.5) * 0.012;
  dir.y += (Math.random() - 0.5) * 0.012;
  dir.normalize();
  const result = shootRay(origin, dir, 180, 36, 1, p, "HMG-50", 2);
  if (result.hit) {
    game.stats.hits++;
    ui.hit();
    if (settings.hitSound) audio.confirm();
  }
  p.lastShot = game.time;
  audio.gun("turret");
  p.recoilV += 0.4;
  input.queued = 0;
  return true;
}
function updateVehicle(dt) {
  const j = p.ride,
    k = input.keys;
  if (j.chassis.air) {
    p.yaw += stepAir(j, k, dt, world.rain.value, game.time, game.bots);
    j.sync();
  } else {
    const { wall, impact, travel, turn } = stepRoad(
      j,
      k,
      dt,
      world.floorAt(j),
      world.rain.value,
      game.time,
    );
    if (j !== world.jeep) p.yaw += turn;
    if (wall) {
      if (impact > 4.8 && wall.crate) damageCrate(wall.crate, Infinity, j);
      else if (impact > 5 && j.impactLock <= 0) {
        j.impactLock = 0.42;
        if (impact > 8) damageVehicle(j, (impact - 5) * 2, null);
        audio.impact("metal", { x: j.x, y: 1.82, z: j.z });
        p.land = Math.min(2, impact * 0.1);
      }
    }
    if (j.destroyed || p.dead) return;
    const roll = (travel * Math.sign(j.speed)) / j.chassis.radius;
    j.wheels.forEach((wheel, i) => {
      wheel.rotation.x -= roll;
      if (i % 2 === 0)
        wheel.rotation.y = damp(wheel.rotation.y, j.steering * 0.35, 8, dt);
      wheel.position.y =
        j.chassis.radius -
        j.bump * 0.55 -
        (j.pitch - j.grade) * -wheel.position.z * 0.7 -
        (j.roll - j.bank) * wheel.position.x * 0.75;
    });
    j.sync();
    j.group.rotation.z = j.roll;
    j.group.rotation.x = j.pitch;
    world.tracks.drive(j, j.braking);
  }
  // Existing scout steering remains independent from the mouse. The bike
  // and aircraft turn their seat with the frame, plus free look.
  if (k.has("KeyF")) {
    const offset = j.yaw - p.yaw;
    p.yaw += damp(0, Math.atan2(Math.sin(offset), Math.cos(offset)), 9, dt);
  }
  clampView();
  p.x = j.x;
  p.z = j.z;
  p.y = j.y;
  p.eye = j.chassis.eye;
  if (j === world.jeep) {
    j.turret.rotation.y = p.yaw - j.yaw;
    j.turret.rotation.x = p.pitch;
  }
}
function clampView() {
  p.pitch =
    p.ride === world.jeep
      ? clamp(p.pitch, -0.44, 0.71)
      : clamp(p.pitch, -1.08, 0.61);
}
function damageVehicle(j, amount, source) {
  if (j.destroyed) return;
  j.health = Math.max(0, j.health - amount);
  if (j.health > 0) return;
  j.destroyed = true;
  j.group.visible = false;
  j.speed = 0;
  j.respawn = 22;
  j.collider.disabled = true;
  j.returning = false;
  explode(new T.Vector3(j.x, j.y + 1, j.z), source, 10, 110);
  if (p.ride === j) {
    p.invulnerable = 0;
    hitUnit(p, 150, null, "载具爆炸 / VEHICLE BLAST");
  }
}
function board(j) {
  Object.assign(p, motionState(), {
    ride: j,
    vehicle: true,
    chase: j !== world.jeep,
    crouched: false,
    vx: 0,
    vy: 0,
    vz: 0,
    land: 0,
    grounded: true,
    ads: 0,
    reloadTime: 0,
    sprint: 0,
    inspect: 0,
    yaw: j.yaw,
    pitch: j.chassis.air ? -0.12 : 0,
    eye: j.chassis.eye,
    x: j.x,
    y: j.y,
    z: j.z,
  });
  chase.reach = null;
  clearInput();
  audio.motion("cloth");
  ui.message(
    j.chassis.tilt
      ? "空格升空 · 高于 7 m 按 W + ⇧ 巡航 / SPACE LIFT · W + SHIFT CRUISE"
      : j.chassis.air
        ? "空格升空 · C 下降 · R 自动降落 / SPACE LIFT · C DOWN · R LAND"
        : j.chassis.tracked
          ? "停稳下车建立机动部署点 / PARK AND EXIT TO DEPLOY"
          : j.id === "atlas"
            ? "停车补给附近友军 / PARK TO RESUPPLY ALLIES"
            : j.chassis.amphibious
              ? "水陆通行 · A / D 原地转向 / AMPHIBIOUS · PIVOT"
              : j.chassis.boost
                ? "⇧ 加速 · 空格制动 · V 视角 / BOOST · BRAKE · CAMERA"
                : "V 切换视角 · 按住 F 跟随车头 / V CAMERA · HOLD F TO ALIGN",
    3.6,
  );
}
function leave() {
  const j = p.ride;
  const flying = j.chassis.air && j.altitude > 0.17;
  if (flying && j.altitude < 9) {
    ui.message("降落后离机，或升至 9 米跳伞 / LAND OR CLIMB TO 9 m", 2);
    return;
  }
  const exit = safeExit(j, activeColliders(), game.bots);
  if (!exit) {
    ui.message("出口受阻 / EXIT BLOCKED", 1.5);
    return;
  }
  Object.assign(p, {
    ride: null,
    vehicle: false,
    chase: false,
    eye: 1.7,
    x: exit.x,
    z: exit.z,
    y: flying ? j.y : surfaceHeight(exit.x, exit.z),
    grounded: !flying,
    para: flying,
    vx: 0,
    vy: 0,
    vz: 0,
  });
  if (flying) {
    j.returning = true;
    j.autoLand = false;
    audio.motion("slide", "grass");
  } else j.speed = j.steering = j.drift = 0;
  clearInput();
  audio.engineSpeed(0, false);
  ui.message(
    flying ? "降落伞展开 · WASD 滑翔 / GLIDE · WASD" : "已下车 / DISMOUNTED",
    2,
  );
}
function findInteraction() {
  if (p.dead || p.vehicle || p.vault || p.slide) return "";
  if (p.rescuing)
    return (
      "救援中 / REVIVING　" + Math.floor((p.aid / AID_SECONDS) * 100) + "%"
    );
  if (nearFallen(game, activeColliders()))
    return "按住救援队友 / HOLD TO REVIVE";
  const ride = availableRide(game);
  if (ride) return "驾驶 / PILOT　" + ride.chassis.name;
  if (nearbyDrop()) return "领取空投 · 额外手雷 / CLAIM AIRDROP";
  if (world.supplies.some((s) => distance(p, s) < 3.8))
    return "补充弹药与手雷 / RESUPPLY";
  return "";
}
function nearbyDrop() {
  return world.airdrop.drops.find(
    (item) => item.ready && distance(item, p) < 3.8,
  );
}
function interact() {
  if (p.dead || p.vault || p.slide) return;
  if (p.vehicle) {
    leave();
    return;
  }
  const down = nearFallen(game, activeColliders());
  if (down) {
    p.rescuing = down;
    p.aid = p.reloadTime = 0;
    input.queued = 0;
    audio.motion("cloth");
    return;
  }
  const j = availableRide(game);
  if (j) {
    board(j);
    return;
  }
  const drop = nearbyDrop();
  if (drop || world.supplies.some((s) => distance(p, s) < 3.8)) {
    for (let i = 0; i < WEAPONS.length; i++)
      p.inventory[i].reserve = WEAPONS[i].reserve;
    p.grenades = Math.max(p.grenades, drop ? 3 : 2);
    p.health = 100;
    if (drop) {
      p.stamina = 100;
      drop.hide();
      nav.refresh(drop.collider);
    }
    audio.reload(1);
    ui.message(
      drop
        ? "空投已领取 · 手雷 × 3 / AIRDROP SECURED"
        : "弹药、手雷与医疗补给已就绪 / AMMO, FRAGS & HEALTH RESTORED",
      2,
    );
  }
}

function perceive(bot) {
  const candidates = game.bots.filter((b) => b.team !== bot.team && b.alive);
  if (bot.team === -1 && !p.dead && p.invulnerable <= 0) candidates.push(p);
  let best = null,
    score = Infinity;
  for (const enemy of candidates) {
    const d = distance(bot, enemy);
    if (d > 60 || d >= score || enemy.y - bot.y > 8) continue;
    if (
      lineOfSight(
        eyeOf(bot),
        eyeOf(enemy),
        activeColliders(p.vehicle && enemy === p),
      )
    ) {
      best = enemy;
      score = d;
    }
  }
  if (best !== bot.target) {
    bot.reaction =
      DIFFICULTIES[game.difficulty].reaction + (bot.team === 1 ? 0.1 : 0);
    bot.burst = 0;
  }
  bot.target = best;
  if (best && game.mode === "skirmish")
    game.intel[teamKey(bot.team)] = {
      x: best.x,
      z: best.z,
      until: game.time + 6,
    };
  return best;
}
function seekCover(bot, enemy) {
  let best = null,
    bestScore = Infinity;
  for (const b of [
    ...local(world.colliders, bot.x - 14, bot.z - 14, bot.x + 14, bot.z + 14),
  ]) {
    if (
      b.disabled ||
      b.maxY < 1.45 ||
      b.maxY > 6 ||
      Math.hypot((b.minX + b.maxX) / 2 - bot.x, (b.minZ + b.maxZ) / 2 - bot.z) >
        13
    )
      continue;
    const candidates = [
      { x: b.minX - 0.85, z: b.minZ - 0.85 },
      { x: b.maxX + 0.85, z: b.minZ - 0.85 },
      { x: b.minX - 0.85, z: b.maxZ + 0.85 },
      { x: b.maxX + 0.85, z: b.maxZ + 0.85 },
    ];
    for (const c of candidates) {
      const dist = distance(bot, c);
      if (dist > 11 || dist < 1 || !circleFree(c.x, c.z, 0.55, world.colliders))
        continue;
      const score = dist + distance(c, enemy) * 0.03;
      if (score >= bestScore) continue;
      if (
        !lineOfSight(eyeOf(enemy), { x: c.x, y: 1.2, z: c.z }, world.colliders)
      ) {
        best = c;
        bestScore = score;
      }
    }
  }
  return best;
}
function updateBots(dt) {
  if (isRange(game.mode)) {
    const trial = game.mode === "challenge";
    for (const target of game.targets) {
      if (trial && target.alive) {
        const i = target.id - 100;
        target.x =
          target.originX +
          Math.sin(game.time * (0.88 + 0.13 * i) + i * 1.3) *
            [3.8, 1.51, 1.45, 5.65][i];
        target.model.group.position.x = target.x;
      }
      if (!target.alive) {
        target.respawn -= dt;
        target.model.hinge.rotation.x = damp(
          target.model.hinge.rotation.x,
          Math.PI * 0.48,
          9,
          dt,
        );
        if (target.respawn <= 0) {
          target.alive = true;
          target.health = trial ? 1 : 100;
          target.model.hinge.rotation.x = 0;
        }
      }
    }
    return;
  }
  if (game.order && game.time >= game.order.until) clearOrder();
  for (const bot of game.bots) {
    if (bot.passenger) continue;
    bot.flash = Math.max(0, bot.flash - dt);
    bot.model.muzzle.visible = bot.flash > 0;
    bot.model.marker.visible = bot.alive && bot.team === 1;
    if (!bot.alive) {
      bot.respawn -= dt;
      bot.fallTime += dt;
      if (bot.model.group.visible)
        bot.model.fall(bot, Math.min(1.35, bot.fallTime), camera);
      if (bot.fallTime > 2.4 && !(aidEnabled(game) && canRevive(bot)))
        bot.model.group.visible = false;
      if (bot.respawn <= 0) respawnBot(bot);
      continue;
    }
    bot.thinkTime -= dt;
    bot.navTime -= dt;
    bot.shotTime -= dt;
    bot.burstPause -= dt;
    bot.reaction -= dt;
    bot.coverTime -= dt;
    bot.tacticTime -= dt;
    bot.underFire = Math.max(0, bot.underFire - dt);
    if (bot.reloadTime > 0) {
      bot.reloadTime -= dt;
      if (bot.reloadTime <= 0) bot.mag = 24;
    }
    if (game.time - bot.lastDamage > 8)
      bot.health = Math.min(100, bot.health + dt * 6);
    if (bot.thinkTime <= 0) {
      perceive(bot);
      bot.thinkTime = 0.24 + Math.random() * 0.14;
    }
    const enemy = bot.target;
    if (enemy && bot.tacticTime <= 0 && bot.underFire > 0) {
      bot.coverDest = seekCover(bot, enemy);
      bot.coverTime = bot.coverDest ? 2.5 + Math.random() : 0;
      bot.tacticTime = 5 + Math.random() * 3;
      if (bot.coverDest) bot.navTime = 0;
    }
    if ((bot.navTime <= 0 || !bot.dest) && botPathBudget > 0) {
      const takeCover =
        bot.coverTime > 0 && bot.coverDest && !carries(game, bot);
      bot.dest = rescuingPlayer(p, bot)
        ? { x: p.x, z: p.z, stop: 1.8 }
        : takeCover
          ? { ...bot.coverDest, stop: 1.15 }
          : assignGoal(game, bot);
      botPathBudget--;
      const started = performance.now();
      bot.path = nav.route(bot, bot.dest, world.mobile);
      navMilliseconds += performance.now() - started;
      bot.navTime = (game.signal ? 0.64 : 1.26) + Math.random() * 0.51;
    }
    let next = bot.path[0];
    if (next && distance(bot, next) < 0.127) {
      bot.path.shift();
      next = bot.path[0];
    }
    const stop = !bot.dest || distance(bot, bot.dest) < bot.dest.stop;
    const oldX = bot.x,
      oldZ = bot.z;
    const advancing = Boolean(next) && !stop;
    if (advancing) {
      const dx = next.x - bot.x,
        dz = next.z - bot.z,
        d = Math.hypot(dx, dz) || 1,
        speed = carries(game, bot)
          ? 4.8
          : enemy
            ? 2.95
            : game.teamSize > 6 && distance(bot, bot.dest) > 38
              ? 5.8
              : game.mode === "conquest"
                ? 3.6
                : 4.15;
      let sx = 0,
        sz = 0;
      for (const other of game.bots) {
        if (
          other === bot ||
          !other.alive ||
          Math.abs(bot.x - other.x) > 1.2 ||
          Math.abs(bot.z - other.z) > 1.2
        )
          continue;
        const dist = distance(bot, other);
        if (dist > 0 && dist < 1.2) {
          sx += ((bot.x - other.x) / dist) * (1.2 - dist);
          sz += ((bot.z - other.z) / dist) * (1.2 - dist);
        }
      }
      moveCircle(
        bot,
        ((dx / d) * speed + sx) * dt,
        ((dz / d) * speed + sz) * dt,
        0.43,
        activeColliders(),
        bot.y,
        1.8,
        world.limit - 3,
      );
    }
    if (Math.abs(p.y - bot.y) < 2)
      yieldToPlayer(
        bot,
        p,
        p.ride || world.jeep,
        activeColliders(p.vehicle),
        dt,
      );
    const travelled = Math.hypot(bot.x - oldX, bot.z - oldZ);
    const moving = travelled > 0.000001;
    if (advancing && !moving) bot.navTime = Math.min(bot.navTime, 0.26);
    if (moving) {
      bot.motionX = (bot.x - oldX) / travelled;
      bot.motionZ = (bot.z - oldZ) / travelled;
      const step = Math.floor(bot.walk / stepLength);
      bot.walk += travelled;
      if (Math.floor(bot.walk / stepLength) !== step && distance(bot, p) < 19)
        audio.step(world.floorAt(bot), false, bot);
    }
    const desiredYaw = enemy
      ? Math.atan2(bot.x - enemy.x, bot.z - enemy.z)
      : next
        ? Math.atan2(bot.x - next.x, bot.z - next.z)
        : bot.yaw;
    const turn = desiredYaw - bot.yaw;
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    bot.yaw += delta * Math.min(1, dt * 9);
    bot.y = surfaceHeight(bot.x, bot.z);
    bot.model.group.position.set(bot.x, bot.y, bot.z);
    bot.model.group.rotation.set(0, bot.yaw, 0);
    bot.moving = moving;
    if (
      !(rescuingPlayer(p, bot) && p.aid > 0) &&
      enemy &&
      (enemy === p ? !p.dead && p.invulnerable <= 0 : enemy.alive) &&
      bot.reaction <= 0 &&
      bot.shotTime <= 0 &&
      bot.burstPause <= 0 &&
      bot.reloadTime <= 0 &&
      lineOfSight(
        eyeOf(bot),
        eyeOf(enemy),
        activeColliders(p.vehicle && enemy === p),
      )
    ) {
      if (bot.mag <= 0) {
        bot.reloadTime = 2.4;
        continue;
      }
      const diff = DIFFICULTIES[game.difficulty],
        from = eyeOf(bot),
        to = eyeOf(enemy),
        dir = new T.Vector3(
          to.x - from.x,
          to.y - from.y - 0.24,
          to.z - from.z,
        ).normalize(),
        spread = bot.team === -1 ? diff.spread : 0.056;
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 1.35;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();
      shootRay(
        from,
        dir,
        80,
        (bot.team === -1 ? diff.damage : 1) * 15,
        bot.team,
        bot,
        "AR-4",
        1.5,
      );
      bot.mag--;
      bot.shotTime = 0.17;
      bot.lastFired = game.time;
      bot.flash = 0.065;
      audio.gun("rifle", from);
      bot.burst++;
      if (bot.burst >= 3) {
        bot.burst = 0;
        bot.burstPause = 0.65 + Math.random() * 0.8;
      }
    }
  }
}
function signalReachable(unit, s) {
  return (
    unit.y < 1.4 &&
    lineOfSight(eyeOf(unit), { x: s.x, y: 0.52, z: s.z }, activeColliders())
  );
}
function updateObjectives(dt) {
  const event = tickRound(game, dt, signalReachable);
  if (!event) return;
  if ("winner" in event) {
    endMatch(event);
    return;
  }
  const { type, team, point, present } = event;
  const friendly = team === 1;
  if (type === "capture") {
    if (friendly) {
      ui.message(point.id + " " + point.name + " 已控制 / OBJECTIVE SECURED");
      audio.ui("capture");
      if (present) ui.score("据点占领 / CAPTURE +250");
    } else ui.message(point.id + " " + point.name + " 已失守 / OBJECTIVE LOST");
    return;
  }
  audio.ui("capture");
  if (type === "overtime") {
    ui.message(
      game.mode === "breakthrough"
        ? "最后推进 · 不要离开据点 / LAST PUSH"
        : "加时 / OVERTIME",
      2.6,
    );
    return;
  }
  resetPaths();
  if (type === "advance") {
    clearOrder();
    if (game.teamSize > 6) {
      // The next sector may be on another island. Regroup squads together,
      // leaving drivers in command and preserving existing casualty timers.
      if (!p.dead && !p.vehicle && !p.para) {
        stopAid(p);
        resetPlayer(p.weapon, playerSpawn());
      }
      for (const b of game.bots) if (b.alive) respawnBot(b);
    }
    ui.message(frontBriefing() + "　+" + FRONT_BONUS + " s", 4.2);
  } else if (type === "pickup") {
    ui.message(
      carries(game, p)
        ? "已携带 · 返回蓝色接收区 / RETURN TO BLUE"
        : friendly
          ? "护送我方信标 / ESCORT THE COURIER"
          : "拦截敌方信标 / INTERCEPT THE COURIER",
    );
  } else if (type === "drop") ui.message("信标掉落 / BEACON DROPPED");
  else if (type === "return") ui.message("信标已回到中心 / BEACON RESET");
  else if (type === "delivery")
    ui.message(
      friendly
        ? "联军传输完成 / ALLIED UPLINK +1"
        : "敌方传输完成 / HOSTILE UPLINK +1",
    );
}
function updateGrenades(dt) {
  for (let i = game.grenades.length - 1; i >= 0; i--) {
    const g = game.grenades[i];
    g.fuse -= dt;
    if (g.fuse <= 0) {
      explode(g.mesh.position.clone(), g.source, 10, 125);
      scene.remove(g.mesh);
      game.grenades.splice(i, 1);
      continue;
    }
    if (g.atRest && !g.support?.disabled) continue;
    g.atRest = false;
    g.v.y -= 17 * dt;
    const step = g.v.clone().multiplyScalar(dt),
      length = step.length();
    if (length > 0.00001) {
      const hit = castWorld(
        g.mesh.position,
        step.clone().normalize(),
        activeColliders(),
        length + 0.005,
        0.11,
        surfaceHeight,
      );
      if (hit) {
        const normal = new T.Vector3(hit.normal.x, hit.normal.y, hit.normal.z);
        g.mesh.position.addScaledVector(
          step.clone().normalize(),
          Math.max(0, hit.distance - 0.02),
        );
        g.mesh.position.addScaledVector(normal, 0.025);
        g.v.addScaledVector(normal, -1.48 * g.v.dot(normal));
        g.v.multiplyScalar(normal.y > 0.5 ? 0.68 : 0.82);
        if (normal.y > 0.5 && g.v.length() < 0.76) {
          g.atRest = true;
          g.support = hit.collider;
        }
        g.bounces++;
        if (g.bounces < 5) audio.impact("metal", g.mesh.position);
      } else g.mesh.position.add(step);
    }
    const floor = surfaceHeight(g.mesh.position.x, g.mesh.position.z) + 0.12;
    if (g.mesh.position.y < floor) {
      g.mesh.position.y = floor;
      g.v.y = Math.abs(g.v.y) * 0.4;
      g.v.x *= 0.95;
      g.v.z *= 0.95;
    }
    g.mesh.rotation.x += g.v.length() * dt;
    g.mesh.rotation.z += dt * 4;
  }
}
function damageCrate(item, amount, origin) {
  if (item.collider.disabled) return;
  item.health -= amount;
  if (item.health > 0) return;
  world.openCrate(item);
  nav.refresh(item.collider);
  fx.breakCrate(item, origin, world.colliders);
  audio.breakWood({ x: item.x, y: 0.72, z: item.z });
}
function damageBarrel(item, amount, source) {
  if (item.exploded) return;
  item.health -= amount;
  if (item.health <= 0) {
    item.exploded = true;
    item.group.visible = false;
    item.collider.disabled = true;
    nav.refresh(item.collider);
    explode(new T.Vector3(item.x, 0.8, item.z), source, 9, 105);
  }
}
function explode(pos, source, radius, damage) {
  fx.explosion(pos);
  audio.explosion(pos);
  for (const unit of [...units(), p]) {
    if (
      (unit !== p && !unit.alive) ||
      (unit === p && (p.dead || isRange(game.mode)))
    )
      continue;
    if (
      source &&
      unit !== source &&
      (unit === p ? 1 : unit.team) === (source === p ? 1 : source.team)
    )
      continue;
    const target = eyeOf(unit),
      d = Math.hypot(target.x - pos.x, target.y - pos.y, target.z - pos.z);
    if (d > radius) continue;
    const from = { x: pos.x, y: Math.max(0.4, pos.y + 0.15), z: pos.z };
    if (!lineOfSight(from, target, world.colliders)) continue;
    hitUnit(
      unit,
      damage * (1 - d / radius) * (unit === source ? 0.75 : 1),
      source,
      "爆炸 / BLAST",
    );
    if (source === p && unit !== p) {
      ui.hit();
      if (settings.hitSound) audio.confirm();
    }
  }
  for (const crate of world.crates) {
    if (crate.collider.disabled) continue;
    const d = Math.hypot(crate.x - pos.x, crate.z - pos.z, 0.6 - pos.y);
    if (d < radius) damageCrate(crate, damage * (1 - d / radius) * 2.38, pos);
  }
  for (const barrel of world.destructibles)
    if (
      !barrel.exploded &&
      Math.hypot(barrel.x - pos.x, barrel.z - pos.z) < radius * 0.75
    )
      damageBarrel(barrel, damage, source);
  for (const j of world.fleet)
    if (
      j.enabled &&
      !j.destroyed &&
      Math.hypot(j.x - pos.x, j.y + 1 - pos.y, j.z - pos.z) < radius
    )
      damageVehicle(j, damage * 0.6, source);
  const d = Math.hypot(p.x - pos.x, p.z - pos.z);
  if (d < 20) p.land = Math.min(3, (20 - d) / 6);
}
function updateWorldState(dt) {
  const j = world.jeep;
  j.cooldown = Math.max(0, j.cooldown - dt);
  j.heat = Math.max(0, j.heat - dt * (j.overheated ? 0.18 : 0.12));
  if (j.heat < 0.2) j.overheated = false;
  j.flashTime = Math.max(0, j.flashTime - dt);
  j.flash.visible = j.flashTime > 0;
  for (const vehicle of world.fleet) {
    if (!vehicle.enabled) continue;
    if (vehicle.ai) convoyStep(game, vehicle, dt, respawnBot);
    vehicle.horn = Math.max(0, vehicle.horn - dt);
    vehicle.impactLock = Math.max(0, vehicle.impactLock - dt);
    if (vehicle.destroyed) {
      vehicle.respawn -= dt;
      const spot = vehicle.base;
      if (
        vehicle.respawn <= 0 &&
        distance(p, spot) > 4 &&
        !game.bots.some((b) => b.alive && distance(b, spot) < 3.8) &&
        !world.fleet.some(
          (v) => v.enabled && !v.destroyed && distance(v, spot) < 5,
        )
      )
        vehicle.reset();
    } else if (!vehicle.ai && p.ride !== vehicle) {
      if (vehicle.returning) {
        stepAir(vehicle, input.keys, dt, world.rain.value, game.time, [
          p,
          ...game.bots,
        ]);
        vehicle.sync();
      } else {
        vehicle.braking = false;
        vehicle.speed *= Math.exp(-dt * 4);
        vehicle.rpm = Math.max(0, vehicle.rpm - dt * 0.42);
        vehicle.group.rotation.z = vehicle.roll = damp(
          vehicle.roll,
          vehicle.bank,
          8,
          dt,
        );
        vehicle.group.rotation.x = vehicle.pitch = damp(
          vehicle.pitch,
          vehicle.grade,
          8,
          dt,
        );
      }
    }
  }
  if (!isRange(game.mode)) world.airdrop.step(game, nav, audio);
  world.tracks.update(game.time, p.vehicle && !p.ride.chassis.air);
  if (supportStep(game, dt, WEAPONS)) ui.message("补给完成 / RESUPPLIED", 1.8);
  fx.vehicle(p.ride || j, dt, world.rain.value > 0.25, world.fleet, p);
  audio.engineSpeed(p.ride?.speed || 0, p.vehicle, p.ride);
  audio.convoy(world.fleet);
  game.interaction = findInteraction();
}
function endMatch(event) {
  game.outcome = event;
  game.phase = "ended";
  audio.flyover(null);
  game.paused = false;
  clearInput();
  show("deathScreen", false);
  show("scoreboard", false);
  audio.engineSpeed(0, false);
  if (locked()) document.exitPointerLock();
  ui.results(game);
  ui.update(0, game);
  show("endScreen");
  audio.ui("capture");
}
function simulate(dt) {
  game.time += dt;
  updatePlayer(dt);
  updateBots(dt);
  updateGrenades(dt);
  updateWorldState(dt);
  updateObjectives(dt);
  fx.update(dt);
}
function frame(nowMs) {
  requestAnimationFrame(frame);
  // A queued frame timestamp can predate a click that started or resumed
  // play. Never rewind the frame clock across that boundary.
  const now = Math.max(lastTime, nowMs / 1000),
    actualElapsed = now - lastTime,
    elapsed = clamp(actualElapsed, 0, 0.1);
  lastTime = now;
  renderTime += elapsed;
  const running = game.phase === "active" && !game.paused;
  if (running) {
    navMilliseconds = 0;
    const motion = look.consume(),
      adsFactor = p.weapon === 3 ? 1 - p.ads * 0.72 : 1 - p.ads * 0.3;
    if (motion.events) {
      motionTrace.push({
        t: Math.round(now * 1000),
        ms: Math.round(actualElapsed * 1000),
        yaw: p.yaw,
        pitch: p.pitch,
        dx: motion.dx,
        dy: motion.dy,
        events: motion.events,
        packets: look.lastPackets,
      });
      if (motionTrace.length > 90) motionTrace.shift();
    }
    Object.assign(
      p,
      applyLook(
        p.yaw,
        p.pitch,
        motion.dx,
        motion.dy,
        settings.sensitivity,
        settings.invertY,
        adsFactor,
      ),
    );
    if (p.vehicle) clampView();
    weaponView.look(motion.dx, motion.dy);
    botPathBudget = game.teamSize > 6 ? 3 : 1;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 12 && game.phase === "active") {
      simulate(FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }
    environmentTime += elapsed;
    updateCamera(elapsed);
    world.update(environmentTime, elapsed, camera, settings.quality === "high");
    updateProps(game);
    world.vehicles(game.time, elapsed, p, chase.reach !== null);
    if (!isRange(game.mode))
      world.airdrop.draw(game.time, camera, settings.quality === "high");
    audio.flyover(flight(!isRange(game.mode) ? game.time : null));
    const canInspect =
      !p.para &&
      !p.vault &&
      !p.slide &&
      !p.rescuing &&
      !p.dead &&
      !p.vehicle &&
      !input.fire &&
      !input.aim &&
      !p.meleeTime &&
      !p.grenadeTime &&
      !p.reloadTime &&
      !p.switchTime &&
      p.sprint < 0.18 &&
      p.cooldown <= 0;
    p.inspect = canInspect
      ? damp(p.inspect, input.keys.has("KeyI") ? 1 : 0, 9, elapsed)
      : 0;
    playerBody.pose(p, elapsed, renderer.shadowMap.enabled);
    weaponView.update(elapsed, {
      gait: p.gait,
      vault: p.climb,
      slide: p.slideWeight,
      lean: p.lean,
      prone: p.prone,
      rescue: p.rescuing ? 1 : 0,
      inspect: p.inspect,
      rotation: camera.quaternion,
      shade: !!castWorld(camera.position, sunlight, world.colliders, 60),
      ads: p.ads,
      sprint: p.sprint,
      speed: Math.hypot(p.vx, p.vz),
      time: renderTime,
      reload:
        p.reloadTime > 0 ? 1 - p.reloadTime / WEAPONS[p.weapon].reload : 0,
      equipped: p.weapon,
      switching: p.switchTime / 0.3,
      clock: game.time,
      land: p.land,
      melee: p.meleeTime / 0.52,
      grenade: p.grenadeTime / 0.7,
      scoped: p.weapon === 3 && p.ads > 0.85,
      alive: !p.dead && !p.vehicle && !p.para,
    });
    ui.project(game, chase.reach === null ? null : chase.target);
    hudClock += elapsed;
    if (hudClock >= 1 / 30) {
      ui.update(hudClock, game);
      hudClock = 0;
    }
  } else if (game.phase === "menu") {
    environmentTime += elapsed;
    portrait.capture(renderer, scene, world.map);
    portrait.pose(ui.weapon, environmentTime, elapsed, camera, world.map);
    world.update(environmentTime, elapsed, camera, settings.quality === "high");
    accumulator = 0;
  } else accumulator = 0;

  if (running && !isRange(game.mode))
    for (const bot of game.bots) {
      if (bot.alive) bot.model.pose(bot, game.time, elapsed, camera);
    }
  patrol.sync(game.bots, camera);
  renderer.info.reset();
  if (game.phase === "menu")
    cinema.menu(scene, camera, portrait, environmentTime);
  else cinema.battlefield(scene, camera, p.inspect);
  if (game.phase === "active" && !p.dead && !p.vehicle && !p.para)
    weaponView.render(renderer);
  frameCount++;
  fpsClock += actualElapsed;
  frameSamples.push(actualElapsed * 1000);
  if (frameSamples.length > 120) frameSamples.shift();
  if (now - diagnosticTime > (debugMode ? 0.2 : 0.25)) {
    diagnosticTime = now;
    if (!game.paused) audio.score.follow(game);
    if (game.phase === "menu") {
      const button = $("musicToggle"),
        { status } = audio.score;
      const playing = !!(
        audio.active &&
        settings.music &&
        status === "playing"
      );
      const state = settings.music ? status : "muted";
      if (button.dataset.state !== state) {
        button.dataset.state = state;
        button.setAttribute("aria-pressed", String(playing));
        button.firstElementChild.textContent = playing ? "Ⅱ" : "▶";
        button.lastElementChild.textContent =
          state === "loading"
            ? "载入 / LOADING"
            : state === "failed"
              ? "重试 / RETRY"
              : playing
                ? "静音 / MUTE"
                : "播放 / PLAY";
      }
    }
    $("game").dataset.telemetry = JSON.stringify(window.frontline.snapshot());
    $("game").dataset.inputTrace = JSON.stringify(motionTrace);
  }
  if (fpsClock >= 1) {
    const sorted = [...frameSamples].sort((a, b) => a - b);
    frameP95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    frameMax = sorted.at(-1) || 0;
    smoothedFps = frameCount / fpsClock;
    frameCount = 0;
    fpsClock = 0;
    if (settings.showFps)
      $("performance").textContent =
        `${Math.round(smoothedFps)} FPS · ${renderer.info.render.calls} CALLS`;
  }
}
