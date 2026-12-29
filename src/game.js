import {
  playerBase,
  mobilePost,
  combatBay,
  embark,
  convoyStep,
  canRespawn,
  supportStep,
} from "./transport.js?rev=20261229-r4";
import {
  formSquads,
  relayTurns,
  planColumns,
  setAxis,
  linePoint,
  returnDelay,
  directRelief,
  canDirect,
  crewFocus,
} from "./squads.js?rev=20261229-r4";
import { freshPower, actionsOf } from "./drive-powers.js?rev=20261229-r4";
import { deployBattery, cancelBattery } from "./barrage.js?rev=20261229-r4";
import { barrageView } from "./barrage-view.js?rev=20261229-r4";
import {
  newRainline,
  deployRainline,
  recallRainline,
  stepRainline,
} from "./rainline.js?rev=20261229-r4";
import {
  enterSight,
  lowerSight,
  stepSight,
  steerSight,
  commitSight,
  patternKey,
  sightPlot,
  flightCamera,
  zoomDrone,
  focusOrder,
} from "./salvo-sight.js?rev=20261229-r4";
import { downlinkDisplay } from "./downlink.js?rev=20261229-r4";
import {
  newWedge,
  spendWedge,
  stepWedge,
  useWedge,
  wedgePoint,
  wedgeProgress,
  wedgePrompt,
  wedgeReadout,
} from "./wedge.js?rev=20261229-r4";
import {
  canStack,
  doorBearing,
  STACK_REACH,
} from "./door-order.js?rev=20261229-r4";
import { wedgeView } from "./wedge-view.js?rev=20261229-r4";
import {
  approachDoor,
  breachTeams,
  stepBreachTeam,
} from "./breach-team.js?rev=20261229-r4";
import { rainlineView } from "./rainline-view.js?rev=20261229-r4";
import { strikeSystem } from "./hull-fault.js?rev=20261229-r4";
import {
  AUX,
  HMG,
  withAux,
  selectAux,
  spreadAux,
  fireAux,
  mountHeight,
} from "./coaxial.js?rev=20261229-r4";
import {
  mountRound,
  gunSight,
  setPower,
} from "./fire-control.js?rev=20261229-r4";
import { pulseField } from "./pulse-field.js?rev=20261229-r4";
import { blastProps, exposure } from "./blast.js?rev=20261229-r4";
import { ranging, yawDelta } from "./gunnery.js?rev=20261229-r4";
import {
  approachSpawn,
  previewRoute,
  recordLoss,
} from "./reentry.js?rev=20261229-r4";
import { bindSorties, selectSortie } from "./sorties.js?rev=20261229-r4";
import {
  createShortcuts,
  lastSlot,
  scrollSlot,
} from "./shortcuts.js?rev=20261229-r4";
import {
  entrySeal,
  MARKET_START,
  ENTRY_START,
  PLATES,
  entryReadout,
} from "./entry-course.js?rev=20261229-r4";
import {
  createCourse,
  courseEvent,
  startEntry,
  stepEntry,
} from "./range-course.js?rev=20261229-r4";
import {
  infantryKit,
  lowMagazine,
  firingLane,
  lowCrossing,
  readySight,
  predictedPoint,
  infantryRound,
  creditRound,
} from "./fireteams.js?rev=20261229-r4";
import {
  GUNS,
  BORE_RANGE,
  changeShell,
  layGun,
  shock,
  travel,
} from "./ordnance.js?rev=20261229-r4";
import { routeTo, walkRoute } from "./steering.js?rev=20261229-r4";
import { stepStance } from "./gait.js?rev=20261229-r4";
import { footView } from "./foot-view.js?rev=20261229-r4";
import { sightProbe } from "./hit-volume.js?rev=20261229-r4";
import {
  newOrbit,
  orbitLook,
  orbitZoom,
  orbitFrame,
} from "./vehicle-camera.js?rev=20261229-r4";
import {
  acquire,
  visible,
  sightPoint,
  obstructed,
  sidestep,
  planManeuver,
  trackContact,
  watchPoint,
  volley,
  hazardEscape,
} from "./awareness.js?rev=20261229-r4";
import { screenOrders } from "./squad-screen.js?rev=20261229-r4";
import {
  requestCoverFire,
  trimCoverFire,
  coverDuty,
  coverVolley,
} from "./cover-fire.js?rev=20261229-r4";
import {
  armorFace,
  deflection,
  heavyHull,
  hullLoss,
  riftFocus,
  riftSight,
  hullCenter,
  pendingArc,
} from "./armor.js?rev=20261229-r4";
import { createFinishes } from "./finishes.js?rev=20261229-r4";
import { pauseReport } from "./pause-report.js?rev=20261229-r4";
import { fieldManual } from "./field-manual.js?rev=20261229-r4";
import { locker } from "./locker.js?rev=20261229-r4";
import { MAPS } from "./maps.js?rev=20261229-r4";
import {
  startBlackout,
  interruptPanel,
  setPanelWalls,
  reachablePanel,
  panelPrompt,
  CUT_SECONDS,
} from "./blackout.js?rev=20261229-r4";
import {
  weatherName,
  rainLevel,
  thunderCrossing,
} from "./weather.js?rev=20261229-r4";
import { orderAt, orderName, trackOrder } from "./orders.js?rev=20261229-r4";
import { createOrderWheel } from "./order-wheel.js?rev=20261229-r4";
import {
  createPlotter,
  newGuide,
  pinAt,
  setPin,
  updateGuide,
} from "./route-guide.js?rev=20261229-r4";
import {
  missionTarget,
  redeployByAir,
  hasLanes,
} from "./match-ui.js?rev=20261229-r4";
import { gateInReach, gateStep, toggleGate } from "./gates.js?rev=20261229-r4";
import { dropCargo } from "./salvage.js?rev=20261229-r4";
import {
  blastLinks,
  carriedLink,
  damageLink,
  linkPrompt,
  linkSite,
} from "./broadside.js?rev=20261229-r4";
import {
  prepareLinks,
  planRunners,
  broadsideGoal,
  linkThreat,
} from "./broadside-tactics.js?rev=20261229-r4";
import { berthShips, salvoPoint } from "./flotilla.js?rev=20261229-r4";
import { navalView } from "./naval-view.js?rev=20261229-r4";
import { SPRINT_METRES } from "./escort.js?rev=20261229-r4";
import { claimCrate, crateOffer } from "./resupply.js?rev=20261229-r4";
import { placeStation, fieldStep, KITS } from "./field-kit.js?rev=20261229-r4";
import { dispatch, radioStep, RADIO } from "./radio-support.js?rev=20261229-r4";
import {
  elimination,
  strikeRange,
  endLife,
  alliedCredit,
  CHAIN_SECONDS,
} from "./commendations.js?rev=20261229-r4";
import {
  stepRoad,
  stepAir,
  suspension,
  stationHeight,
  availableRide,
  safeExit,
} from "./vehicles.js?rev=20261229-r4";
import {
  aidState,
  AID_SECONDS,
  canPull,
  PULL_SECONDS,
  callForAid,
  stopAid,
  canRevive,
  aided,
  nearFallen,
  aidEnabled,
  tendPlayer,
  tendAlly,
  rescuingPlayer,
  releaseRescue,
  findRescues,
  tendSquad,
} from "./rescue.js?rev=20261229-r4";
import {
  motionState,
  FULL_STAMINA,
  stance,
  moveFoot,
  postureKey,
} from "./movement.js?rev=20261229-r4";
import {
  openCanopy,
  DROP_HEIGHT,
  setReef,
  approachRun,
} from "./canopy.js?rev=20261229-r4";
import { deploySection, descendMate } from "./air-section.js?rev=20261229-r4";
import {
  LIFT_HEIGHT,
  PICKUP_RANGE,
  prepareAirlift,
  liftOrder,
  stepAirlift,
  landed,
  rampPose,
} from "./airlift.js?rev=20261229-r4";
import {
  MODES,
  isRange,
  newRound,
  teamKey,
  setupPoints,
  casualty,
  saveTicket,
  tickRound,
  scorePlate,
  carries,
  HOLD_SECONDS,
  FRONT_BONUS,
} from "./modes.js?rev=20261229-r4";
import {
  handoff,
  handoffTarget,
  inbound,
  receiving,
  meeting,
  interruptSignal,
  DELIVERY_BONUS,
  RELAY_BONUS,
} from "./signal-run.js?rev=20261229-r4";
import {
  assignGoal,
  planHandoff,
  chooseSpawn,
  flankPost,
  deployGoal,
  deployHeading,
  patrolBearing,
  rallyTarget,
  following,
} from "./tactics.js?rev=20261229-r4";
import { missionProps } from "./mission-props.js?rev=20261229-r4";
import { squadPost, radioPost } from "./reinforcement.js?rev=20261229-r4";
import { exposedPost, usePost } from "./forward-post.js?rev=20261229-r4";
import { createFlight } from "./flight.js?rev=20261229-r4";
import {
  warmUp,
  warmScenes,
  paint,
  survey,
  primeGeometry,
} from "./staging.js?rev=20261229-r4";
import { createCinema } from "./cinema.js?rev=20261229-r4";
import {
  createSoldier,
  createPatrolBatch,
  createPlayerBody,
  createTarget,
  createPortrait,
  stepLength,
} from "./actors.js?rev=20261229-r4";
import { loadArt } from "./art.js?rev=20261229-r4";
import { sunlight } from "./atmosphere.js?rev=20261229-r4";
import {
  FIXED_DT,
  RECOVER_AFTER,
  WEAPONS,
  GEAR,
  RIFT,
  DIFFICULTIES,
  VERSION,
  BUILD,
} from "./config.js?rev=20261229-r4";
import {
  clamp,
  damp,
  distance,
  surfaceHeight,
  circleFree,
  yieldToPlayer,
  castWorld,
  lineOfSight,
  damageAtRange,
  createNav,
} from "./core.js?rev=20261229-r4";
import { buildWorld, stageWorld } from "./world.js?rev=20261229-r4";
import { BattlefieldAudio } from "./audio.js?rev=20261229-r4";
import { reportFor } from "./reports.js?rev=20261229-r4";
import { createWreckage } from "./wreckage.js?rev=20261229-r4";
import { Effects } from "./effects.js?rev=20261229-r4";
import { WeaponView } from "./weapon-view.js?rev=20261229-r4";
import { Interface, readSettings, $, show } from "./ui.js?rev=20261229-r4";
import { LookInput, applyLook } from "./look-input.js?rev=20261229-r4";
import { beginTrace } from "./battle-trace.js?rev=20261229-r4";
import { releaseSmoke, smokeStep, screened } from "./smoke.js?rev=20261229-r4";
import {
  chargeSource,
  eject,
  rallyScreen,
  rack,
  rackTime,
} from "./shroud.js?rev=20261229-r4";
import {
  FLARE_HEIGHT,
  interference,
  releaseFlares,
  flareCharge,
  reactToCharge,
} from "./decoys.js?rev=20261229-r4";
import { flareView } from "./flare-view.js?rev=20261229-r4";
import { smokeView } from "./smoke-view.js?rev=20261229-r4";
import { makeThrow, stepThrow, throwGuide } from "./throw.js?rev=20261229-r4";
import {
  designate,
  nearPass,
  applyPressure,
} from "./contact.js?rev=20261229-r4";
import {
  lensFov,
  rangeReading,
  ZERO,
  dialZero,
  launchRound,
  advanceRound,
  tallyRound,
} from "./ballistics.js?rev=20261229-r4";
import {
  shoulders,
  STRIKE,
  CONTACT_AT,
  strikeTarget,
} from "./close-quarters.js?rev=20261229-r4";
import {
  canSwing,
  returnFrag,
  shoutWarning,
} from "./danger.js?rev=20261229-r4";
import {
  gunState,
  armed,
  triggerMode,
  triggerDown,
  cycleMode,
  fireLabels,
  releaseTrigger,
  firePress,
  spreadOf,
  sampleDisc,
  fired,
  handleStep,
  startLoad,
  loadStep,
  loadPhase,
  aimScale,
} from "./gunplay.js?rev=20261229-r4";
import { createDebrief } from "./debrief.js?rev=20261229-r4";

const T = window.THREE;
const settings = readSettings();
const orders = createOrderWheel();
const plotter = createPlotter($("minimap"));
const look = new LookInput(),
  debugMode = new URLSearchParams(location.search).has("debug");
let patrol,
  renderer,
  scene,
  camera,
  world,
  audio,
  fx,
  wrecks,
  weaponView,
  playerBody,
  projectSmoke,
  projectFlares,
  arcGuide,
  ui,
  portrait,
  finishes,
  kit,
  trace,
  debrief,
  cinema,
  updateProps,
  naval,
  drawBarrage,
  drawRack,
  drawWedge,
  drawDownlink,
  flight;
const shortcuts = createShortcuts(settings);
const input = {
  keys: new Set(),
  prefs: settings,
  fire: false,
  aim: false,
  look: false,
  queued: 0,
  jumpBuffer: 0,
  toggleProne: false,
  slideRequest: false,
};
const inventory = (list = GEAR) =>
  list.map((w) => ({ mag: w.mag, reserve: w.reserve }));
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
  stamina: FULL_STAMINA,
  sprint: 0,
  crouched: false,
  ads: 0,
  inspect: 0,
  ...gunState(),
  selectors: [],
  zoom: 4,
  reading: null,
  scanAt: 0,
  builds: [],
  weapon: 0,
  inventory: inventory(),
  cooldown: 0,
  reloadTime: 0,
  reloadStage: false,
  switchTime: 0,
  grenades: 2,
  smokes: 2,
  prepare: null,
  pressure: 0,
  grenadeTime: 0,
  meleeTime: 0,
  fieldTime: 0,
  haul: 0,
  transfer: 0,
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
  rounds: [],
  smoke: [],
  spot: null,
  coverFire: null,
  coverReady: 0,
  call: null,
  time: 0,
  ...newRound("conquest"),
  rainline: newRainline(),
  wedge: newWedge(),
  guide: newGuide(),
  showcase: null,
  difficulty: "regular",
  interaction: "",
  world: null,
  camera: null,
};
const pulses = pulseField(game, {
  unit: hitUnit,
  hull: damageVehicle,
  brace(v) {
    audio.barrage("brace", p.ride === v ? null : v);
  },
  drillHit() {
    courseEvent(game, "direct");
  },
  fall(shot) {
    audio.rainline("fall", shot.end, shot);
  },
  launch(shot) {
    if (shot.cast.rack) {
      audio.rainline("launch", game.rainline.sight ? null : shot.origin, shot);
      return;
    }
    const inside = p.ride === shot.cast.v;
    audio.barrage("launch", inside ? null : shot.origin);
    if (inside) {
      p.shock = shock(game.time, p.shock, 0.29, shot.beat.tube % 2 ? 1 : -1);
      if (!shot.beat.tube)
        trace?.mark(
          game.time,
          "暴雨齐射 / BARRAGE",
          shot.plan.target,
          1,
          Math.round(shot.plan.metres) + " m",
          shot.origin,
          "fight",
          245,
        );
    }
  },
  incoming(shot) {
    audio.barrage("incoming", shot.end);
  },
  abort(v, reason) {
    if (v === p.ride) ui.message(reason, 1.18);
  },
  start(v, special, crew) {
    audio.pulse(v, special, crew);
    if (v.ai || crew) return;
    if (special) ui.message(actionsOf(v).skill, 1.3);
    const weight = special
      ? 0.43
      : (GUNS[v.id]?.weight ??
        (v.crewSeat ? 0.31 : v.chassis.walker ? 0.4 : 0.11));
    p.shock = shock(game.time, p.shock, weight, v.power.casts % 2 ? 1 : -1);
  },
  ready() {
    audio.ui("select");
  },
  breech() {
    audio.motion("breech");
  },
  trail(cast, from, to, dt, round) {
    fx.pulseTrail(cast, from, to, dt, round);
  },
  impact(cast, at, beat, wall, shot, linkLoss) {
    const pos = new T.Vector3(at.x, at.y, at.z);
    const c = wall?.collider;
    if (game.broadside) {
      if (cast.ap && c?.uplink)
        hitLink(c, beat.strength, cast.side, cast.actor);
      else if (linkLoss && cast.actor === p)
        confirmHit(false, false, "hull", linkLoss);
    }
    if (cast.ap) {
      if (!wall) return;
      const surface = c.vehicle
        ? "metal"
        : c.ground
          ? world.floorAt(at)
          : c.surface;
      fx.dartImpact(pos, wall.normal, surface);
      audio.impact(surface, pos);
      if (c.vehicle) audio.penetration(pos);
    } else {
      fx.pulseImpact(cast, pos, beat);
      if (cast.rack || cast.report) audio.rainline("impact", at, shot);
      else audio.resonance(at, beat.radius, beat.ride);
      if (!beat.ride)
        concuss(pos, beat.radius, Math.min(0.95, beat.strength / 145));
    }
    if (cast.ap) damageProp(c, beat.strength, cast.origin, cast.actor);
  },
  confirm(unit, at) {
    fx.hit(new T.Vector3(at.x, at.y, at.z));
  },
  breach,
});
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
        specialist: role % 4 === 2,
        gun: infantryKit(team, role, size),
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
let activeQuality, activeWeather, activeDusk;
let frozenFrame = false,
  pendingConfirm = null;
let environmentTime = 0,
  modalSource = null,
  modalReturn = "menu",
  botPathBudget = 0,
  pointerPending = false,
  rawInputActive = false,
  diagnosticTime = 0;
const v1 = new T.Vector3(),
  v2 = new T.Vector3();
const chase = { reach: null, target: new T.Vector3(), arm: new T.Vector3() };
const stepView = footView();
const frameSamples = [];
const motionTrace = [];
let frameP95 = 0,
  frameMax = 0,
  navMilliseconds = 0;

function fail(message) {
  $("menu").inert = true;
  show("errorScreen");
  $("errorMessage").textContent = message;
  $("retryButton").focus();
}
try {
  if ($("errorScreen").classList.contains("hidden")) await init();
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
    chartLens: () => plotter.lens,
    approach: (point) => previewRoute(game, nav, point, armed(p).mobility),
    transmission: () => audio.dispatchState?.id,
    uiSound: () => audio.ui(),
  });
  function status(percent, label) {
    if ($("launchStage").textContent !== label)
      $("launchStage").textContent = label;
    if (!percent) return;
    $("launchPercent").textContent = Math.round(percent) + "%";
    $("launchProgress").value = percent;
  }
  const deployWorld = stageWorld(renderer);
  try {
    const loading = "载入模型与材质 / LOADING ASSETS";
    status(0, loading);
    await loadArt((done, count) => status((done / count) * 54, loading));
    status(56, "布置岛屿 / STAGING");
    await paint();
  } catch (error) {
    console.error("Asset loading failed", error);
    fail(
      "战场资源未能完整载入。请检查连接并重新加载。 / Could not load the battlefield assets. Check your connection and retry.",
    );
    return;
  }
  world = await deployWorld(scene, MAPS[ui.region], (v) =>
    status(56 + 3.5 * v, "布置岛屿 / STAGING"),
  );
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle, ui.attack);
  game.teamSize = ui.fieldSize;
  game.world = world;
  game.camera = camera;
  ui.bindPoints(world.points);
  camera.position.set(0, 1.7, 68);
  // Rasterising the sight, hit arcs and pressure tint can outlive the last
  // loading frame. Start them while the loadout and patrol are still to build.
  await ui.warmHud(game, paint);
  portrait = createPortrait(scene.environment, $("inspectOperator"));
  cinema = createCinema(renderer, world.rain, world.sun);
  flight = createFlight(scene);
  naval = navalView(scene, world.air.coast, renderer);
  // The launcher is shared by the battlefield and the compact director
  // scene. Its firing sequence, trails and seals are stepped only once.
  drawBarrage = barrageView(world.air.coast);
  drawRack = rainlineView(world.air.coast);
  drawWedge = wedgeView(scene);
  drawDownlink = downlinkDisplay(settings);
  updateProps = missionProps(scene);
  fx = new Effects(scene, world.air.coast, (at, type, wall) =>
    audio.casing(
      wall.ground ? world.floorAt(at) : wall.surface || "metal",
      at,
      type,
    ),
  );
  wrecks = createWreckage(scene, (core, water, force) => {
    // A secondary impact is audiovisual only. The hull destruction has
    // already accounted for its blast, score and casualties.
    const at = new T.Vector3(core.x, core.y + 0.24, core.z);
    audio.crash(at, water, force);
    fx.blastFront(at, 0.92 + force * 0.86, water, !core.support);
    if (water) fx.ripple(at, 5 + force * 5, 1.35, 0xdffaff, 0.52);
    else concuss(at, 6, force * 0.43);
  });
  projectSmoke = smokeView(scene);
  projectFlares = flareView(scene);
  arcGuide = throwGuide(scene);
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
  nav = makeNav();
  applySettings();
  await paint();
  // The window can change during shader and geometry warm-up.
  window.addEventListener("resize", sizeRenderer);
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
      originZ: z,
      training: true,
    });
  }
  const lighting = "准备光照与音效 / LIGHT & SOUND";
  status(60, lighting);
  await paint();
  scene.add(fx.throwable);
  fx.throwable.visible = false;
  // All three lighting rigs are complete now. Submit them before preparing
  // audio, but wait for all the shared materials before drawing any rig.
  let island = 0,
    gear = 0,
    studio = 0;
  const progress = () =>
    status(60 + island * 13 + gear * 4 + studio * 4, lighting);
  const lightingReady = Promise.all([
    warmUp(renderer, scene, camera, (v) => {
      island = v;
      progress();
    }),
    warmUp(renderer, weaponView.scene, weaponView.camera, (v) => {
      gear = v;
      progress();
    }),
    warmUp(
      renderer,
      portrait.scene,
      portrait.camera,
      (v) => {
        studio = v;
        progress();
      },
      world.fleet.filter((v) => !v.ai).map((v) => v.group),
    ),
  ]);
  audio.prepare();
  await lightingReady;
  world.update(0, 0, camera, settings.quality === "high");
  status(82, "生成地图 / SURVEY");
  await paint();
  ui.chart = survey(renderer, scene, world);
  ui.drawMap(game);
  sectors.set(world.map.id, {
    world,
    views: new Map([[world.limit, { nav, chart: ui.chart }]]),
  });
  status(87, "整备装备 / LOADOUT");
  await paint();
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
  primeGeometry(portrait.scene, () => cinema.menu(scene, camera, portrait, 0));
  status(99, "准备部署 / STANDBY");
  await paint();
  cinema.menu(scene, camera, portrait, 0.1);
  await paint();
  kit = locker(ui, portrait, weaponView, finishes, () => world);
  debrief = createDebrief();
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
  $("launch").remove();
  $("game").setAttribute("aria-busy", "false");
  $("inspectOperator").removeAttribute("inert");
  portrait.resize();
  $("menuSettings").disabled = $("helpButton").disabled = false;
  for (const button of document.querySelectorAll(
    "[data-weather],[data-map],#lightSwitch,#featuredButton",
  ))
    button.disabled = false;
  $("startButton").disabled = false;
  ui.refreshMode();
  // Read-only diagnostics. No gameplay commands or hidden cheats.
  Object.defineProperty(window, "frontline", {
    value: Object.freeze({
      version: VERSION,
      snapshot: () => ({
        build: BUILD,
        phase: game.phase,
        paused: game.paused,
        mode: game.mode,
        lastLight: !!ui.lastLight,
        selection: {
          mode: ui.mode,
          blackout: ui.mode === "breakthrough" && ui.blackout,
          drill: ui.mode === "training" && ui.drill,
          size: ui.fieldSize,
          axis: hasLanes(ui.mode, ui.fieldSize) ? ui.axis : null,
          attack: ui.attack,
        },
        map: world.map.id,
        gates: world.gates.map(({ code, x, z, open, moving, lift }) => ({
          code,
          x,
          z,
          open,
          moving,
          lift,
        })),
        teamSize: game.teamSize,
        limit: world.limit,
        roster: game.bots.length,
        kit: {
          start: ui.mode === "challenge" ? "foot" : ui.startVehicle,
          airborne: ui.airborne,
          finishes: { ...finishes.picks },
          merits: { ...finishes.book },
          field: ui.fieldKit,
        },
        weather: weatherName(settings),
        light: settings.dusk ? "dusk" : "day",
        rainLevel: world.rain.value,
        windowed: game.windowed,
        course: game.course && {
          step: game.course.current,
          total: game.course.steps.length,
          cleared: game.course.done.size - game.course.skipped,
          skipped: game.course.skipped,
          entry: entryReadout(game),
        },
        time: Math.round(game.time * 10) / 10,
        remaining: Math.ceil(game.remaining),
        overtime: game.overtime,
        blackout: game.blackout && {
          lastLight: !!game.blackout.lastLight,
          armed: game.blackout.armed,
          critical: game.blackout.critical,
          grace: game.grace,
        },
        axis: game.axis,
        front: game.front && { ...game.front, stage: game.stage },
        command: game.columns && {
          shifts: game.columns.shifts,
          saves: game.columns.saves,
          relief: game.columns.relief && {
            ...game.columns.relief,
            post: game.columns.relief.post.id,
          },
        },
        sector: game.front
          ? world.points
              .filter((q) => q.band === game.stage)
              .map((q) => q.id)
              .join("") || "complete"
          : game.mode === "breakthrough"
            ? (world.points[game.stage]?.id ?? "complete")
            : null,
        role:
          game.mode === "breakthrough"
            ? game.attack === 1
              ? "attack"
              : "defend"
            : null,
        order: game.order && { ...game.order },
        mapOpen: plotter.open,
        chartZoom: plotter.lens?.zoom ?? 1,
        radio: game.radio && {
          charge: game.radio.charge,
          readyIn: Math.max(0, game.radio.ready - game.time),
          preview: game.radio.preview && structuredClone(game.radio.preview),
          flight: game.radio.flight && structuredClone(game.radio.flight),
        },
        guide: {
          pin: game.guide.pin && {
            id: game.guide.pin.id,
            x: game.guide.pin.at.x,
            z: game.guide.pin.at.z,
          },
          points: game.guide.points.map(({ x, z }) => ({ x, z })),
          metres: Math.round(game.guide.metres),
        },
        escort:
          game.escort?.lanes.map((q) => ({
            ...q,
            relay: q.relay && { ...q.relay },
          })) ?? null,
        escortSprint: game.escort?.sprint ? { ...game.escort.sprint } : null,
        broadside: game.broadside && {
          line: game.broadside.line,
          closing: game.broadside.closing,
          lanes: game.broadside.lanes.map((q) => ({
            id: q.id,
            x: q.x,
            y: q.y,
            z: q.z,
            phase: q.phase,
            side: q.side,
            left: q.left,
            health: q.health,
            dropped: q.dropped,
            work: q.work,
            carrier: q.carrier === p ? "player" : (q.carrier?.id ?? null),
          })),
        },
        wedge: wedgeReadout(game),
        rainline: {
          readyIn: Math.max(0, game.rainline.ready - game.time),
          status: game.rainline.sight
            ? "air"
            : game.rainline.equipped
              ? "deploy"
              : "off",
          rack: game.rainline.rack && {
            x: game.rainline.rack.x,
            z: game.rainline.rack.z,
            fired: game.rainline.rack.fired,
            sweep: game.rainline.rack.plot?.span ?? 0,
            hits: game.rainline.rack.hits,
            damage: Math.round(game.rainline.rack.damage),
            impacts:
              game.rainline.rack.shots?.filter((r) => r.impactAt != null)
                .length ?? 0,
          },
          drone: sightSnapshot(),
          airborne: game.rockets.filter((r) => r.airborne && r.cast.rack)
            .length,
        },
        battery: p.ride?.chassis.artillery
          ? {
              deployed: p.ride.brace,
              line: !!p.ride.power.line,
              target: p.ride.barrage ? { ...p.ride.barrage.target } : null,
              last: p.ride.barrage?.last ?? -1,
              rockets: game.rockets
                .filter((r) => r.airborne && r.cast.v === p.ride)
                .map((r) => ({ at: { ...r.at }, aim: { ...r.end } })),
            }
          : null,
        salvage: game.salvage && {
          items: game.salvage.items.map((c) => ({ ...c })),
          depots: game.salvage.depots.map((b) => ({ ...b })),
        },
        field: {
          kit: game.field.kit,
          readyIn: Math.max(0, game.field.ready - game.time),
          station: game.field.station && { ...game.field.station },
          pings: game.field.pings
            .filter((q) => q.until > game.time)
            .map((q) => ({ ...q })),
        },
        chain:
          game.time - game.combat.last <= CHAIN_SECONDS ? game.combat.chain : 0,
        orbit: p.ride?.orbit ? { ...p.ride.orbit } : null,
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
          canopy: p.para
            ? {
                height: p.canopyHeight,
                age: p.canopyAge,
                bank: p.canopyBank,
                dive: p.canopyDive,
                folded: p.canopyFold,
                sink: -p.vy,
                landing: p.canopyLanding && { ...p.canopyLanding },
              }
            : null,
          aid: Math.min(1, p.aid / AID_SECONDS),
          revived: p.revived,
          medic: p.medic?.id ?? null,
          helping: p.rescuing?.id ?? null,
          pulling: p.towing,
          operating: p.operating ? p.using : null,
          work: p.work,
          weapon: GEAR[p.weapon].id,
          contact: p.contact?.id ?? null,
          aspect: p.contact ? p.aspect : null,
          mag: p.inventory[p.weapon]?.mag,
          reserve: p.inventory[p.weapon]?.reserve,
          inventory: p.inventory.map((a) => ({ ...a })),
          build: armed(p).build,
          mode: triggerMode(p),
          optic:
            p.weapon === 3 && !p.ride
              ? {
                  power: p.zoom,
                  metres: p.reading,
                  zero: game.mode === "challenge" ? null : p.zero,
                }
              : null,
          fireControl: p.sensor && !p.dead && p.ride ? { ...p.sensor } : null,
          flying: game.rounds.length,
          kick: [p.recoil, p.sideKick],
          spread: spreadOf(p),
          support: p.rest,
          tucked: p.close,
          salvo: p.salvo,
          reloadPhase: loadPhase(p),
          dead: p.dead,
          vehicle: p.vehicle,
          ride: p.ride?.id ?? null,
          reloading: p.reloadTime > 0,
          grenades: p.grenades,
          smokes: p.smokes,
          preparing: p.prepare ? (p.prepare.smoke ? "smoke" : "frag") : null,
          pressure: p.pressure,
          ads: p.ads,
          inspecting: p.inspect > 0.45,
          fieldTime: p.fieldTime,
          haul: p.haul,
          transfer: p.transfer,
        },
        tickets: { ...game.tickets },
        points: world.points.map((q) => ({
          id: q.id,
          x: q.x,
          z: q.z,
          radius: q.radius ?? 8,
          band: q.band,
          panel: game.blackout && q.panel ? { ...q.panel } : null,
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
          squad: b.squad,
          lane: b.lane,
          duty: b.duty,
          post: b.post?.id,
          specialist: !!b.specialist,
          gun: b.gun.name,
          mag: b.mag ?? b.gun.mag,
          sightHold: b.sightHold ?? 0,
          charging: b.arc > 0,
          evading: !!b.evade,
          focus: b.target === p ? "player" : b.target?.id,
          aboard: b.passenger?.id,
          boarding: !!b.rampGoal,
          airborne: !!b.insertion,
          y: b.y,
          helping: b.assisting?.id,
          moving: b.moving,
          lives: b.lives,
          deaths: b.deaths,
          kills: b.kills,
          alive: b.alive,
          haul: b.haul,
          banked: b.banked,
          x: b.x,
          z: b.z,
          health: b.health,
          revived: b.revived,
          down: aidEnabled(game) && canRevive(b),
          cover: b.coverTime > 0,
          maneuver: b.coverTime > 0 ? b.coverDest?.kind : null,
          panelRole: b.panelJob?.role,
          panelDest: b.panelJob?.q.id,
          operating: !!b.operating,
          pressure: b.pressure,
          duck: b.duck,
          lastFired: b.lastFired,
          watch: b.recalled?.kind,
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
        smoke: game.smoke.map((c) => ({ ...c })),
        spot: game.spot && { ...game.spot },
        coverFire: game.coverFire && {
          x: game.coverFire.x,
          y: game.coverFire.y,
          z: game.coverFire.z,
          until: game.coverFire.until,
          shots: game.coverFire.shots,
          shooters: game.coverFire.shooters.map((s) => s.id),
        },
        coverReadyIn: Math.max(0, game.coverReady - game.time),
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
        intactBarriers: world.barricades?.filter((b) => !b.collider.disabled)
          .length,
        vehicles: world.fleet
          .filter((v) => v.enabled)
          .map((v) => ({
            ai: !!v.ai,
            team: v.team,
            passengers: v.passengers?.length,
            airlift: v.airlift && {
              ready: v.airlift.ready,
              boarding: v.airlift.boarding,
              door: v.airlift.door,
              unloading: v.airlift.unloading,
              preview: v.airlift.preview && { ...v.airlift.preview },
            },
            power: v.power && {
              ...v.power,
              shroudHits: v.power.shroudHits?.map((hit) => ({ ...hit })),
              decoys: v.power.decoys && { ...v.power.decoys },
              fault: v.power.fault && { ...v.power.fault },
              aux: withAux(v) ? { ...v.power.aux } : undefined,
            },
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
            flight: v.jetPhase,
            turnAssist: v.jetTurn,
            autoLand: v.autoLand,
            rpm: v.rpm,
            available: !v.destroyed,
            returning: v.returning,
            battery: v.battery,
            sport: v.sport,
            drift: v.drift,
            airDrift: v.airDrift,
            flare: v.flare,
            brace: v.brace,
            stride: v.stride,
            foil: v.foil,
            blocked: v.blocked,
            braking: v.braking,
            mounted: p.ride === v,
            crewSeat: v.crewSeat,
            dummy: !!v.dummy,
            armor: heavyHull(v),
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
          dispatch: audio.dispatchState?.id ?? null,
          peak: audio.meter(),
        },
        graphics: {
          showcase: game.showcase && { ...game.showcase },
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
async function changeMap(id, size = ui.fieldSize, remember = true) {
  if (
    game.phase !== "menu" ||
    ui.qualityStage ||
    (world.map.id === id && game.teamSize === size) ||
    $("startButton").disabled
  )
    return;
  $("missionPanel").inert = true;
  const buttons = document.querySelectorAll(
    "[data-map],#startButton,#skinButton,#rideButton,#featuredButton,#menuSettings",
  );
  for (const b of buttons) b.disabled = true;
  const caption = $("startButton").firstElementChild;
  caption.textContent = "调动中 / TRANSFERRING…";
  await paint();
  try {
    const previous = world,
      changed = id !== previous.map.id;
    rememberLighting();
    let active = sectors.get(id);
    const fresh = !active;
    if (changed) {
      wrecks.reset();
      scene.remove(previous.layer);
      if (fresh) {
        const next = buildWorld(scene, renderer, MAPS[id], previous.air);
        for (const v of next.fleet) if (!v.ai) finishes.bind(v.group);
        active = { world: next, views: new Map() };
        sectors.set(id, active);
      } else scene.add(active.world.layer);
    }
    world = game.world = active.world;
    if (changed) activeDusk = undefined;
    applyWeather();
    world.scale(size, ui.mode, ui.startVehicle, ui.attack);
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
    if (!active.lighting?.has(renderer.shadowMap.enabled)) {
      primeGeometry(world.layer, () => cinema.battlefield(scene, camera));
      rememberLighting();
    }
    ui.bindPoints(world.points);
    ui.bindMap(id, changed && remember);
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
  const wet = rainLevel(settings, game.phase === "menu" ? 0 : game.time);
  if (activeWeather === wet && activeDusk === settings.dusk) return;
  activeWeather = wet;
  activeDusk = settings.dusk;
  world.forecast(wet, settings.dusk);
  weaponView.forecast(wet, scene.environment, world.sun, settings.dusk);
  if (wet === 0 || wet === 1)
    portrait.forecast(wet, scene.environment, settings.dusk);
  audio.forecast(wet, settings.dusk);
}
// Keep text and input in CSS pixels. Budget only the 3D framebuffer on
// high-density screens; the high preset retains native resolution up to 1.5x.
function sizeRenderer() {
  if (ui?.qualityStage) return;
  frozenFrame = false;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  weaponView.resize();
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

function rememberLighting() {
  const sector = sectors.get(world.map.id);
  const lighting = (sector.lighting ??= new Set());
  return lighting.add(renderer.shadowMap.enabled);
}

function enableShadows(enabled) {
  renderer.shadowMap.enabled = enabled;
  for (const light of [world.sun, weaponView.sun, portrait.key])
    light.castShadow = enabled;
}

// The program key in r128 depends on shadow-casting light counts, not on
// shadow resolution. Prime both hidden and visible materials on the first
// crossing to/from Performance. Keep the last frame on screen while the
// driver links; even the menu shares materials with the battlefield.
async function stageLighting(shadows) {
  const menu = $("settingsMenu");
  const note = menu.querySelector(".settings-note");
  const label = document.createElement("strong");
  label.setAttribute("role", "status");
  label.style.color = "var(--sand)";
  const stage = (ui.qualityStage = {
    close: false,
    percent: 0,
    update() {
      const action = this.close
        ? "就绪后返回 / RETURN WHEN READY"
        : "准备光照 / LIGHTING";
      label.textContent = `　·　${action} ${this.percent}%`;
      if (!label.isConnected) note.append(label);
    },
  });
  menu.setAttribute("aria-busy", "true");
  stage.update();
  try {
    await paint();
    if (shadows === (settings.quality !== "low")) {
      enableShadows(shadows);
      // Submit the post-process passes too, without clearing the canvas.
      if (shadows) cinema.resize();
      const rigs = [
        { scene, camera, exhibits: [fx.throwable, fx.canister] },
        weaponView,
        {
          scene: portrait.scene,
          camera: portrait.camera,
          exhibits: world.fleet.filter((v) => !v.ai).map((v) => v.group),
        },
      ];
      await warmScenes(renderer, rigs, (value) => {
        stage.percent = Math.round(value * 100);
        stage.update();
      });
      // A cancelled switch has linked programs, but its depth and dusk
      // passes have not drawn yet. Keep the next switch on the warm path.
      if (shadows === (settings.quality !== "low")) rememberLighting();
    }
  } finally {
    enableShadows(activeQuality !== "low");
    ui.qualityStage = null;
    menu.removeAttribute("aria-busy");
    label.remove();
  }
  // Apply the latest input, including a reset or a resize during the wait.
  if (activeQuality === settings.quality) sizeRenderer();
  applySettings();
  // The dusk volume is a separate depth pass. Update the island lighting
  // without advancing time, then prime that pass before returning control.
  if (shadows && renderer.shadowMap.enabled) {
    const active = game.phase === "active";
    world.update(environmentTime, 0, camera, activeQuality === "high", active);
    cinema.battlefield(scene, camera, p.inspect, game.smoke);
    if (!active) cinema.menu(scene, camera, portrait, environmentTime);
    else if (!p.dead && !p.vehicle && !game.rainline.sight)
      weaponView.render(renderer);
  }
  if (stage.close) closeModal("settingsMenu");
}

function applySettings() {
  frozenFrame = false;
  audio.setVolume(settings.volume);
  audio.setDispatch(settings.dispatchVoice);
  audio.score.volume(settings.music);
  ui?.syncSettings();
  if (ui?.qualityStage) {
    ui.qualityStage.update();
    return;
  }
  applyWeather();
  if (activeQuality !== settings.quality) {
    const high = settings.quality === "high",
      shadows = settings.quality !== "low";
    if (
      activeQuality &&
      renderer.shadowMap.enabled !== shadows &&
      !rememberLighting().has(shadows)
    ) {
      stageLighting(shadows).catch((error) => {
        if (renderer.getContext().isContextLost()) return;
        console.error("Lighting preparation failed", error);
        fail(
          "无法准备光照，请重新加载。 / Unable to prepare lighting. Reload to retry.",
        );
      });
      return;
    }
    activeQuality = settings.quality;
    fx.lowDetail = !shadows;
    // Changing the light counts invalidates Three r128's cached shader variants;
    // only turning off shadowMap would leave a stale shadow texture on surfaces.
    enableShadows(shadows);
    for (const light of [world.sun, weaponView.sun, portrait.key]) {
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
    renderer.shadowMap.needsUpdate = true;
    sizeRenderer();
  }
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
}
function clearInput() {
  const sight = game.rainline.sight;
  if (sight) {
    sight.keys.clear();
    sight.downAt = null;
    sight.speed = sight.held = 0;
  }
  p.using = null;
  game.call = null;
  setReef(p, false);
  cancelThrow();
  releaseTrigger(p);
  if (game.showcase) chase.reach = null;
  game.showcase = null;
  orders.cancel();
  plotter.close();
  shortcuts.clear();
  input.keys.clear();
  input.fire = input.aim = input.look = false;
  input.queued = input.jumpBuffer = 0;
  input.toggleProne = input.slideRequest = false;
  input.runLatch = input.crouchLatch = false;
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
  const canRetry = !!renderer.domElement.requestPointerLock;
  show("resumeButton", canRetry);
  $("pauseHint").textContent = canRetry
    ? "未能锁定鼠标。可重试，或选择窗口操作。 / Retry capture or use windowed controls."
    : game.rainline.equipped || p.ride?.chassis.artillery
      ? "右键俯瞰，WASD 移动落区，左键齐射。 / RMB sight · WASD move zone · LMB fire."
      : "窗口操作：右键拖动观察，Q 切换瞄准。 / Drag RMB to look. Q toggles aim.";
  if (error) console.info("Pointer capture:", error.name, error.message);
}
function hideScreens() {
  trace = null;
  debrief.bind(null);
  for (const id of [
    "menu",
    "pauseMenu",
    "settingsMenu",
    "helpMenu",
    "featuredMenu",
    "deathScreen",
    "endScreen",
    "reviewScreen",
  ])
    show(id, false);
}
function resetHullCombat(v) {
  v.watch = null;
  v.power = freshPower();
  v.tagUntil = v.playerHit = v.lastFired = v.lastDamage = -99;
  v.report = null;
}
function resetDeployables() {
  game.wedge = newWedge();
  game.sappers = null;
  drawWedge(game);
  game.rainline = newRainline();
  drawRack(null, game.time, camera);
  drawDownlink(game);
  audio.downlink(null);
}
function startMatch() {
  deployMatch(false);
}
function deployMatch(retryEntry) {
  const previous = retryEntry ? game.course.entry : null;
  const keepInput =
    retryEntry || (game.windowed && game.blackout?.lastLight && ui.lastLight);
  frozenFrame = false;
  pendingConfirm = null;
  audio.unlock().then((ok) => {
    if (!ok)
      ui.message(
        "音频不可用，游戏仍可继续。 / Audio unavailable; the game can continue.",
        4,
      );
  });
  clearInput();
  hideScreens();
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle, ui.attack);
  berthShips(world, ui.mode === "broadside");
  world.fleet.forEach(resetHullCombat);
  pulses.reset();
  resetDeployables();
  world.reset(nav.refresh);
  fx.reset();
  wrecks.reset();
  ui.reset();
  motionTrace.length = 0;
  if (!keepInput) game.windowed = false;
  show("windowedButton", false);
  show("scoreboard", false);
  if (!keepInput)
    $("bottomHint").textContent = isRange(ui.mode)
      ? "WASD 移动 / MOVE　⇧ 冲刺 / SPRINT　R 换弹 / RELOAD　ESC 暂停 / PAUSE"
      : "WASD 移动 / MOVE　⇧ 冲刺 / SPRINT　长按 T 小队指令 / HOLD T　ESC 暂停 / PAUSE";
  game.phase = "active";
  game.paused = false;
  hudClock = 1 / 30;
  game.interaction = "";
  frameSamples.length = 0;
  frameCount = fpsClock = frameP95 = frameMax = 0;
  Object.assign(
    game,
    newRound(ui.mode, ui.attack, ui.fieldSize, world.map.id),
    {
      outcome: null,
      axis: hasLanes(ui.mode, ui.fieldSize) ? ui.axis : 0,
    },
  );
  game.difficulty = $("difficulty").value;
  pendingConfirm = null;
  game.time = 0;
  game.course =
    ui.mode === "training" && ui.drill
      ? createCourse(ui.fieldSize > 6, ui.rocketDrill, ui.entryDrill, previous)
      : null;
  applyWeather();
  audio.clearFront(true);
  audio.flyover(null);
  audio.fans(null);
  audio.carrierSound(null);
  audio.glide(null);
  game.grenades.forEach((g) => scene.remove(g.mesh));
  game.grenades = [];
  game.rounds.length = 0;
  game.smoke.length = 0;
  game.spot = null;
  game.spotAt = -99;
  game.coverFire = game.call = null;
  game.coverReady = 0;
  game.lowCall = false;
  projectSmoke(game);
  projectFlares(game);
  accumulator = 0;
  allocateBots(isRange(game.mode) ? 0 : game.teamSize);
  setupPoints(game, world.points);
  if (game.broadside) prepareLinks(game, nav);
  if (game.mode === "breakthrough" && ui.blackout) {
    setPanelWalls(world.points, true, nav.refresh);
    startBlackout(game, ui.lastLight);
  }
  game.sappers = breachTeams(game);
  ui.bindPoints(world.points, game);
  audio.score.follow(game);
  formSquads(game);
  game.botTurns = game.signal ? relayTurns(game.bots) : game.bots;
  p.dead = true;
  p.lastShot = -99;
  p.selectors = [];
  p.zoom = 4;
  p.zero = ZERO;
  // High Noon opens on the western approach only once. Respawns and
  // ordinary Conquest starts still use the safe deployment search.
  const opening = ui.marketApproach ? MARKET_START : playerSpawn();
  const start =
    game.columns && ui.airborne
      ? approachRun(
          opening,
          deployGoal(game, opening, 1, game.axis),
          world.obstacles,
          world.rain.value,
          world.limit,
          game.front ? null : game.axis,
        )
      : opening;
  resetPlayer(ui.weapon, start, ui.airborne);
  for (const bot of game.bots) {
    bot.model.group.visible = false;
    if (!isRange(game.mode)) respawnBot(bot, true);
  }
  deploySection(game, nav);
  for (const target of game.targets) {
    const plate = game.course?.entry && PLATES[target.id - 100];
    target.x = plate ? plate.x : target.originX;
    target.z = plate ? plate.z : target.originZ;
    target.yaw = plate ? plate.yaw : Math.PI;
    target.health = game.mode === "challenge" ? 1 : plate ? 50 : 100;
    target.alive = isRange(game.mode) && !plate;
    target.respawn = 0;
    target.model.group.visible = target.alive;
    target.y = surfaceHeight(target.x, target.z);
    target.model.group.position.set(target.x, target.y, target.z);
    target.model.group.rotation.set(0, target.yaw, 0);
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
  else if (game.course?.rocket) equipRainline();
  else if (ui.marketApproach)
    ui.message("穿过 131 号店，侧攻 B / FLANK B THROUGH SHOP 131", 3.6);
  else if (game.mode === "skirmish")
    ui.message(
      `全队率先取得 ${game.goal} 次击倒 / FIRST TEAM TO ${game.goal}`,
      3.6,
    );
  else if (!game.course)
    ui.message(MODES[game.mode].briefing ?? frontBriefing(), 3.6);
  trace = beginTrace(game);
  if (p.para) trace?.mark(game.time, "空降 / AIR DROP", p);
  audio.ui("capture");
  lastTime = performance.now() / 1000;
  if (!keepInput) lockPointer();
}
function frontBriefing() {
  if (game.blackout?.lastLight)
    return game.attack === 1
      ? "命中抢修员就能打断 / HIT THE TECHNICIAN TO INTERRUPT"
      : "Y 投烟 · 靠近 C 按住 E 3 秒 / Y SMOKE · HOLD E AT C FOR 3 s";
  if (game.blackout) {
    const site = game.front
      ? linePoint(game, game.axis)
      : world.points[game.stage];
    return (
      site.id +
      "　·　" +
      (game.attack === 1
        ? "按住 E 入侵 · 掩护 " + CUT_SECONDS + " 秒 / HACK & GUARD"
        : "保卫终端 · 遇袭按住 E 修复 / HOLD E TO CLEAR")
    );
  }
  if (game.front) {
    const q = linePoint(game, game.axis);
    return (
      (game.attack === 1
        ? "夺取两点并保持 " + HOLD_SECONDS + " 秒"
        : "夺回据点 · 阻止敌军控二") +
      "　·　" +
      q.id +
      " " +
      q.name +
      " / " +
      (game.attack === 1 ? "TAKE TWO" : "DEFEND")
    );
  }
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
function playerSpawn(requested = null, lane = game.axis) {
  if (game.course?.entry) return { ...ENTRY_START };
  if (isRange(game.mode)) return { x: -65, z: 44, yaw: 0 };
  const start = { x: 0, z: 68, yaw: 0 };
  if (
    !requested &&
    game.mode === "signal" &&
    circleFree(0, 68, 0.8, world.obstacles) &&
    !game.bots.some(
      (b) => b.alive && distance(b, start) < (b.team === 1 ? 2 : 14),
    )
  )
    return start;
  const returning =
    game.mode === "breakthrough" &&
    game.teamSize === 6 &&
    game.time > 0 &&
    (!requested || requested.flank);
  let spot = returning
    ? approachSpawn(game, nav, requested)
    : chooseSpawn(game, nav, 1, lane, game.time === 0, requested);
  // Only the opening deployment may fall back to HQ. When returning,
  // never silently reinterpret an occupied post as another route.
  if (!spot && (requested || (game.time > 0 && game.teamSize > 6))) return null;
  if (!spot && game.teamSize > 6)
    spot = chooseSpawn(game, nav, 1, 0, false, playerBase(game));
  if (!spot) return game.teamSize > 6 ? null : start;
  return { ...spot, yaw: spot.yaw ?? deployHeading(game, spot, 1, lane) };
}
function resetPlayer(weapon, spawn, airborne = false) {
  stepView.reset();
  audio.casualty("deploy");
  p.incoming = [];
  p.lifeStart = game.time;
  game.guide = newGuide();
  ui.resetLife();
  p.fieldKit = game.field.kit = ui.fieldKit;
  Object.assign(p, {
    ...motionState(),
    ...aidState(),
    limit: world.limit,
    sensor: null,
    seatFocus: 0,
    shock: null,
    reading: null,
    scanAt: 0,
    resupplyAt: 0,
    crateReady: 0,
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
    stamina: FULL_STAMINA,
    sprint: 0,
    crouched: false,
    ads: 0,
    inspect: 0,
    ...gunState(),
    builds: game.mode === "challenge" ? [] : [...ui.builds],
    weapon,
    cooldown: 0.2,
    reloadTime: 0,
    switchTime: 0,
    grenades: game.mode === "challenge" ? 0 : 2,
    smokes: game.mode === "challenge" ? 0 : 2,
    prepare: null,
    using: null,
    operating: false,
    work: 0,
    pressure: 0,
    stressAt: -99,
    lastShot: -99,
    report: null,
    stepReport: null,
    grenadeTime: 0,
    meleeTime: 0,
    fieldTime: 0,
    haul: 0,
    transfer: 0,
    dead: false,
    respawn: 0,
    vehicle: false,
    ride: null,
    chase: false,
    contact: null,
    armorAlert: 0,
    chargeAlert: 0,
    ricochetAt: 0,
    invulnerable: 2.5,
    dropCallUntil:
      airborne && !isRange(game.mode) && settings.dispatchVoice
        ? game.time + 1.2
        : 0,
    lastDamage: -99,
    gait: 0,
    strideLength: 1.79,
    land: 0,
    staminaDelay: 0,
    grounded: true,
    coyote: 0.12,
  });
  p.inventory = inventory(game.mode === "challenge" ? WEAPONS : GEAR);
  if (airborne) {
    // No mid-life warp, free objective credit or automatic steering.
    p.y += DROP_HEIGHT;
    openCanopy(p, true);
  }
  playerBody.reset();
  camera.fov = settings.fov;
  weaponView.setBuilds(p.builds);
  weaponView.select(weapon);
  weaponView.update(1 / 60, { alive: !p.para, motion: p });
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
        ? game.mode === "conquest"
          ? -b.lane * b.team * Math.sign(world.points[0].x)
          : (b.id % 3) - 1
        : Math.floor(Math.random() * 3) - 1;
  if (!requested && !(b.team === 1 && b.squad === 0) && embark(game, b)) return;
  const beacon = !initial && !requested && radioPost(game, b)?.spot;
  const spawn =
    beacon ||
    chooseSpawn(game, nav, b.team, lane, initial, requested, Math.random, b);
  if (!spawn) {
    // A blocked unloading bay cannot send a passenger across the map.
    // Re-enter the reinforcement queue just like a lost transport.
    b.alive = false;
    b.respawn = requested ? 4 : 1.2;
    b.fallTime = 0;
    b.revived = true;
    b.model.group.visible = false;
    return;
  }
  Object.assign(b, {
    x: spawn.x,
    z: spawn.z,
    y: surfaceHeight(spawn.x, spawn.z),
    yaw: deployHeading(game, spawn, b.team, lane),
    lives: (b.lives ?? 0) + 1,
    insertion: null,
    touchdownAt: -99,
    arcAt: game.time + 1.5,
    arc: 0,
    evade: null,
    assisting: null,
    assistTime: 0,
    helper: null,
    duck: 0,
    checkLaneAt: 0,
    crossLowUntil: 0,
    recalled: null,
    track: null,
    stalled: 0,
    strideX: 0,
    strideZ: 0,
    strideHit: -99,
    stance: null,
    dest: null,
    revived: false,
    health: 100,
    alive: true,
    respawn: 0,
    navTime: Math.random(),
    thinkTime: Math.random() * 0.3,
    shotTime: 0,
    reloadTime: 0,
    mag: b.gun.mag,
    sightHold: 0,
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
    pressure: 0,
    stressAt: -99,
    pinnedUntil: -1,
    report: null,
    stepReport: null,
    coverTime: 0,
    panelJob: null,
    relayAim: null,
    operating: false,
    coverDest: null,
    tacticTime: Math.random() * 2,
    playerHit: -99,
    tagUntil: -1,
    haul: 0,
    transfer: 0,
  });
  b.model.group.visible = true;
  b.model.group.position.set(b.x, b.y, b.z);
  b.model.group.rotation.set(0, b.yaw, 0);
  b.moving = false;
  b.motionX = 0;
  b.motionZ = b.team === 1 ? -1 : 1;
  b.fallTime = 0;
  b.model.reset();
  if (beacon) {
    usePost(game, b);
    trace?.mark(
      game.time,
      "前哨增援 / REINFORCE",
      b,
      1,
      b.name,
      null,
      "support",
      1,
    );
    ui.score("前哨增援 / REINFORCE　" + b.name + " +25");
  }
}
function pause() {
  if (game.phase !== "active" || game.paused) return;
  game.paused = true;
  audio.downlink(null);
  pendingConfirm = null;
  clearInput();
  audio.pause();
  $("pauseHint").textContent = "";
  pauseReport(game, finishes);
  show("resumeButton");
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
  pendingConfirm = null;
  game.guide = newGuide();
  game.course = null;
  game.phase = "menu";
  berthShips(world, false);
  naval.update(game, camera);
  drawBarrage(game);
  applyWeather();
  audio.clearFront();
  game.paused = false;
  game.windowed = rawInputActive = false;
  clearInput();
  audio.flyover(null);
  audio.fans(null);
  audio.carrierSound(null);
  audio.glide(null);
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
  game.rounds.length = 0;
  game.smoke.length = 0;
  game.spot = null;
  game.spotAt = -99;
  game.coverFire = game.call = null;
  game.coverReady = 0;
  projectSmoke(game);
  projectFlares(game);
  fx.reset();
  wrecks.reset();
  pulses.reset();
  resetDeployables();
  world.scale(ui.fieldSize, ui.mode, ui.startVehicle, ui.attack);
  world.reset(nav.refresh);
  updateProps(game);
}
function openModal(id) {
  modalSource = document.activeElement;
  if (id === "settingsMenu") $("settingPages").firstElementChild.click();
  modalReturn = game.phase === "active" ? "pauseMenu" : "menu";
  if (game.phase === "active") pause();
  show(modalReturn, false);
  show(id);
  const first =
    id === "helpMenu"
      ? ".manual-index [aria-pressed=true]"
      : "button,input,select";
  $(id).querySelector(first)?.focus({ preventScroll: true });
}
function closeModal(id) {
  if (id === "settingsMenu" && ui.qualityStage) {
    ui.qualityStage.close = true;
    ui.qualityStage.update();
    return;
  }
  show(id, false);
  show(modalReturn);
  if (modalReturn === "menu") portrait.resize();
  if ($(modalReturn).contains(modalSource))
    modalSource.focus({ preventScroll: true });
  else $(modalReturn).querySelector("button:not(:disabled)")?.focus();
  modalSource = null;
}
function bindMenus() {
  $("featuredButton").onclick = () => {
    ui.callbacks.uiSound();
    openModal("featuredMenu");
  };
  bindSorties(async (id) => {
    closeModal("featuredMenu");
    const map = selectSortie(ui, id);
    ui.refreshMode();
    ui.syncSettings();
    ui.callbacks.uiSound();
    applyWeather();
    await changeMap(map, ui.fieldSize, false);
    $("startButton").focus({ preventScroll: true });
  });
  for (const b of $("supportPanel").querySelectorAll("button"))
    b.onclick = () => {
      b.blur();
      if (plotter.planning && !game.paused && game.radio)
        chooseSupport(b.dataset.call);
    };
  const player = $("musicToggle");
  player.disabled = false;
  function enableAudio(e) {
    if (game.phase === "menu" && !audio.active && !player.contains(e.target))
      audio.unlock();
  }
  document.addEventListener("pointerdown", enableAudio, { capture: true });
  document.addEventListener("keydown", enableAudio, { capture: true });
  player.onclick = () => {
    if (audio.score.status === "playing") {
      audio.score.stop();
      return;
    }
    if (!settings.music) {
      settings.music = 0.6;
      ui.saveSettings();
    }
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
      "右键拖动 / RMB DRAG · Q 瞄准 / AIM · " +
      (isRange(game.mode) ? "WASD 移动 / MOVE" : "长按 T 小队指令 / HOLD T") +
      " · P 暂停 / PAUSE";
    // The strip already teaches drag/aim. Keep the briefing, first
    // terminal or flight instructions that were queued during capture.
    if (game.mode === "training" && !p.ride && !game.course && !p.para)
      ui.message("6 反装甲 · 7 无人机火箭炮 / 6 RIFT · 7 ROCKET SALVO", 3.6);
  };
  $("menuSettings").onclick = $("pauseSettings").onclick = () =>
    openModal("settingsMenu");
  const readManual = fieldManual();
  $("helpButton").onclick = $("pauseHelp").onclick = () => {
    const active = game.phase === "active";
    readManual(
      settings,
      active ? p.vehicle : ui.startVehicle !== "foot",
      active && game.windowed,
      active ? game.rainline.equipped : ui.rocketDrill,
    );
    openModal("helpMenu");
  };
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => closeModal(b.dataset.close);
  $("pauseButton").onclick = pause;
  $("returnButton").onclick = $("endReturn").onclick = returnToMenu;
  $("restartButton").onclick = $("playAgain").onclick = startMatch;
  $("switchSide").onclick = () => {
    if (game.phase !== "ended" || !game.blackout?.lastLight) return;
    ui.attack = -game.attack;
    ui.refreshMode();
    startMatch();
  };
  $("redeployButton").onclick = redeploy;
  $("aidReturn").onclick = returnToFight;
}
function chooseSupport(kind) {
  plotter.select(kind);
  audio.radio("select");
}
function plotDestination(action) {
  if (plotter.request) {
    if (action === "clear") {
      chooseSupport(null);
      return;
    }
    if (action !== "pin") return;
    const plan = dispatch(game, plotter.request, plotter.point(game));
    if (!plan || plan.reason) {
      audio.comms("invalid");
      if (plan?.reason) ui.message(plan.reason, 1.5);
      return;
    }
    const def = RADIO[plan.kind];
    trace?.mark(game.time, def.name, plan, 1, "−" + def.cost, null, "support");
    plotter.close();
    audio.radio("send");
    if (plan.kind === "breach") audio.dispatch("inbound");
    ui.message(def.name + "　·　" + def.delay + " s", 1.75);
    return;
  }
  if (action === "clear") {
    if (game.guide.pin) {
      setPin(game.guide, null);
      audio.comms("unpin");
    }
    return;
  }
  const pin = pinAt(game, nav, plotter.point(game));
  if (!pin) {
    audio.comms("invalid");
    ui.message(
      p.ride?.chassis.artillery
        ? "战区外 / OUT OF BOUNDS"
        : "请选择可通行的陆地 / PICK OPEN GROUND",
      1.5,
    );
    return;
  }
  if (action === "rally") {
    if (pin.relayId && pin.at.team) {
      audio.comms("invalid");
      ui.message(
        "供能中 / RELAY ACTIVE · " + Math.ceil(pin.at.until - game.time) + " s",
        1.5,
      );
      return;
    }
    issueOrder("rally", {
      x: pin.at.x,
      z: pin.at.z,
      label: pin.label,
      relayId: pin.relayId,
    });
    return;
  }
  setPin(game.guide, pin);
  audio.comms("pin");
}
function installControls() {
  $("minimap").oncontextmenu = (e) => e.preventDefault();
  $("minimap").addEventListener(
    "wheel",
    (e) => {
      if (!plotter.planning || !game.windowed || game.paused || !e.deltaY)
        return;
      e.preventDefault();
      plotter.move(e, false);
      plotter.zoom(-e.deltaY);
    },
    { passive: false },
  );
  document.addEventListener("keydown", (e) => {
    if (debrief.active) return debrief.key(e);
    if (
      game.phase === "ended" &&
      game.blackout?.lastLight &&
      e.code === "KeyK" &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      startMatch();
      return;
    }
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!$("featuredMenu").classList.contains("hidden")) {
        closeModal("featuredMenu");
        return;
      }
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
        if (game.paused && e.code === "KeyP") {
          if (
            !renderer.domElement.requestPointerLock &&
            !game.windowed &&
            !p.dead
          )
            $("windowedButton").click();
          else resume();
        } else pause();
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
      if (
        !e.repeat &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        (e.code === "Digit1" || e.code === "Digit2") &&
        !$("approachPosts").hidden
      ) {
        e.preventDefault();
        $("approachPosts").children[e.code === "Digit1" ? 0 : 1].click();
        return;
      }
      if (e.code === "KeyE" && !e.repeat && aided(p)) {
        e.preventDefault();
        returnToFight();
        return;
      }
      if (e.code === "Space" && p.respawn <= 0 && !e.repeat) {
        e.preventDefault();
        if (!$("redeployButton").disabled) redeploy();
      }
      return;
    }
    if (!locked() && !game.windowed) return;
    press(e, e.code);
  });
  function press(e, button) {
    // In the sight Q is a rotation key, not the infantry quick slot.
    const code = shortcuts.press(
      button,
      game.windowed || !!game.rainline.sight,
      e.repeat,
    );
    if (!code) return;
    if (code === "KeyX" && orders.pending) orders.cancel();
    if (
      orders.open &&
      !["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft", "ShiftRight"].includes(
        code,
      )
    ) {
      const arrow = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(
        code,
      );
      if (arrow >= 0 && !e.repeat) orders.choose(arrow);
      e.preventDefault();
      return;
    }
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
      ].includes(code)
    )
      e.preventDefault();
    if (game.rainline.sight) {
      if (!e.repeat) droneKey(code);
      return;
    }
    // A movement key held while leaving a sight must be released before
    // it can move the soldier or cancel a vehicle's brace.
    if (e.repeat && !input.keys.has(code)) return;
    if (game.rainline.equipped) {
      if (code === "Digit7" || code === "Digit8") return;
      if (["KeyX", "Backquote", "KeyE"].includes(code)) return exitDrone();
      if (code === "KeyQ" && game.windowed) return aimSalvo();
      if (!["Tab", "KeyK", "KeyH", "ShiftLeft", "ShiftRight"].includes(code)) {
        recallRainline(game);
        hudClock = 1 / 30;
      }
    }
    input.keys.add(code);
    if (code === "Tab") show("scoreboard");
    if (e.repeat) return;
    if (code === "KeyM") {
      game.call = null;
      setReef(p, false);
      p.using = null;
      cancelThrow();
      releaseTrigger(p);
      if (game.showcase) chase.reach = null;
      game.showcase = null;
      show("hud");
      orders.cancel();
      input.fire = input.aim = input.look = false;
      input.queued = 0;
      look.reset();
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
        input.keys.delete(key);
      if (plotter.open) plotter.close();
      else plotter.show(game);
      hudClock = 1 / 30;
      return;
    }
    if (plotter.planning) {
      if (
        [
          "Minus",
          "Equal",
          "Digit0",
          "NumpadSubtract",
          "NumpadAdd",
          "Numpad0",
        ].includes(code) &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        plotter.zoom(
          code.endsWith("0")
            ? 0
            : code === "Minus" || code === "NumpadSubtract"
              ? -1
              : 1,
        );
        return;
      }
      if (code === "KeyR" && plotter.rotate()) {
        audio.radio("select");
        return;
      }
      if (!plotter.request && p.ride?.chassis.artillery) {
        if (code === "KeyR") return rotateBarrage();
        if (code === "KeyG") {
          const point =
            game.guide.pin?.at ?? pinAt(game, nav, plotter.point(game))?.at;
          if (!point && !p.ride.barrage) return audio.comms("invalid");
          if (callBarrage(p.ride, point)) plotter.close();
          return;
        }
      }
      if (game.radio && /^Digit[4-6]$/.test(code)) {
        chooseSupport(
          ["supply", "screen", "breach"][Number(code.slice(5)) - 4],
        );
        return;
      }
      if (plotter.request && code === "KeyX") {
        chooseSupport(null);
        return;
      }
      if (code === "Enter" || code === "Delete" || code === "Backspace") {
        e.preventDefault();
        return plotDestination(code === "Enter" ? "pin" : "clear");
      }
      if (code === "KeyT") {
        if (!p.vehicle && !isRange(game.mode)) plotDestination("rally");
        return;
      }
      if (code === "KeyH" || code === "KeyE") plotter.close();
      else if (
        code !== "KeyX" &&
        !(/^Digit[1-3]$/.test(code) && canDirect(game))
      )
        return;
    }
    if (/^Digit[1-3]$/.test(code) && canDirect(game) && plotter.open) {
      const response = directRelief(game, Number(code.slice(5)) - 2);
      if (response) {
        trace?.mark(
          game.time,
          "调动增援 / RELIEF",
          response.post,
          1,
          response.post.id,
        );
        audio.comms("order");
      } else audio.comms("invalid");
      return;
    }
    if (p.ride && (code === "KeyI" || (game.showcase && code === "KeyV"))) {
      game.showcase = game.showcase ? null : newOrbit(p.ride);
      look.reset();
      input.fire = input.look = input.aim = false;
      input.queued = 0;
      chase.reach = null;
      hudClock = 1 / 30;
      audio.ui("select");
      return;
    }
    if (game.showcase) {
      if (code === "KeyF") game.showcase = newOrbit(p.ride);
      if (
        ["KeyQ", "KeyT", "KeyG", "KeyF", "KeyN"].includes(code) ||
        (code === "KeyY" && !p.ride?.chassis.air)
      )
        return;
    }
    if (
      code === "KeyK" &&
      game.course?.entry &&
      !game.showcase &&
      !plotter.open
    )
      return deployMatch(true);
    if (code === "KeyK" && game.course?.current && !game.showcase) {
      courseEvent(game, "skip");
      audio.ui("select");
      return;
    }
    if (
      p.prepare &&
      (["KeyX", "KeyB", "KeyE", "KeyR", "KeyV", "KeyT"].includes(code) ||
        /^Digit[1-6]$/.test(code))
    ) {
      cancelThrow();
      if (code === "KeyX") return;
    }
    if (
      p.using &&
      ([
        "KeyG",
        "KeyY",
        "KeyB",
        "KeyR",
        "KeyV",
        "KeyT",
        "KeyX",
        "Space",
        "Backquote",
      ].includes(code) ||
        /^Digit[1-6]$/.test(code))
    )
      p.using = null;
    if (code === "Digit7" && !p.vehicle) return equipRainline();
    if (code === "Digit8" && !p.vehicle && !plotter.open) return operateWedge();
    if (code === "KeyZ" && p.ride?.id === "kite") changeSeat();
    if (code === "KeyZ" && p.ride?.airlift) {
      const event = liftOrder(game, nav, p.ride);
      if (event) liftEvent(event, p.ride);
    }
    if (code === "KeyZ" && !p.vehicle) input.toggleProne = true;
    postureKey(input, p, code);
    if (code === "Space" && !p.vehicle) {
      if (p.para) {
        if (setReef(p, true)) audio.motion("cloth");
      } else input.jumpBuffer = 0.15;
    }
    if (code === "KeyQ" && game.windowed && !p.para) input.aim = !input.aim;
    if (
      input.aim &&
      !game.showcase &&
      (p.ride || (p.weapon === 3 && !p.para && game.mode !== "challenge")) &&
      ["Equal", "NumpadAdd", "Minus", "NumpadSubtract"].includes(code)
    ) {
      const direction = code === "Equal" || code === "NumpadAdd" ? 1 : -1;
      if (p.ride) {
        if (setPower(p, direction)) audio.radio("select");
      } else {
        const zero = dialZero(p.zero, direction);
        if (p.zero !== zero) audio.radio("select");
        p.zero = zero;
      }
      return;
    }
    if (code === "KeyR") {
      if (!game.showcase && p.ride?.chassis.artillery) return rotateBarrage();
      if (!game.showcase && changeShell(p.ride)) {
        input.queued = 0;
        input.fire = false;
        audio.motion("chamber");
        ui.message(
          p.ride.power.ap
            ? "穿甲弹 · 直击装甲 / AP · DIRECT HIT"
            : "高爆弹 · 范围爆破 / HE · BLAST",
          1.35,
        );
        return;
      }
      if (p.ride?.crewSeat) changeSeat();
      if (
        p.ride?.chassis.air &&
        (p.ride.altitude > 0 || p.ride.jetPhase === "launch")
      )
        p.ride.autoLand = !p.ride.autoLand;
      else reload();
    }
    if (code === "KeyB" && p.ride && p.ride.horn <= 0) {
      p.ride.horn = 0.78;
      audio.horn(p.ride.id);
    }
    if (code === "KeyB" && !p.vehicle && game.mode !== "challenge")
      deployStation();
    if (code === "Space" && p.ride) p.ride.autoLand = false;
    if (code === "KeyE") interact();
    if (code === "KeyT" && (!isRange(game.mode) || p.ride?.crewSeat)) {
      if (p.vehicle) rally();
      else orders.begin();
    }
    if (code === "KeyX") {
      if (!p.vehicle && (game.call || game.coverFire)) {
        game.call = null;
        if (game.coverFire) game.coverFire.until = game.time;
        audio.comms("dismiss");
      } else if (p.ride?.crewSeat) {
        p.ride.orbit = null;
        p.ride.holdPosition = true;
        ui.message("定点悬停 / HOLD POSITION", 1.6);
      } else if (game.order) {
        clearOrder();
        audio.comms("dismiss");
      }
    }
    if (code === "KeyG" && p.ride) castPower(true);
    if (code === "KeyY" && p.ride?.chassis.air) {
      const salvo = releaseFlares(game, p.ride);
      if (salvo) {
        audio.flares();
        const cue = salvo.broken
          ? "已摆脱锁定 / LOCK BROKEN"
          : "干扰弹释放 / FLARES OUT";
        ui.message(cue, 1.5);
        trace?.mark(
          game.time,
          "燧花 / FLARES",
          salvo.pack,
          1,
          "",
          null,
          "support",
        );
      } else {
        const delay = flareCharge(game, p.ride);
        ui.message(
          delay
            ? "干扰弹冷却 / FLARES　" + Math.ceil(delay) + " s"
            : "升至 " + FLARE_HEIGHT + " m / CLIMB TO " + FLARE_HEIGHT + " m",
          1,
        );
      }
    }
    if (code === "KeyY" && rack(p.ride)) {
      const at = eject(game, p.ride, chargeSource(game) ?? ranging(game));
      if (at) {
        audio.motion("shell");
        audio.smoke(at);
        ui.message("已施放烟幕 · 趁机转移 / SMOKE OUT · RELOCATE", 1.5);
        trace?.mark(game.time, "车载烟幕 / SCREEN", at, 1, "", null, "support");
      } else
        ui.message(
          "烟幕冷却 / SMOKE　" + Math.ceil(rackTime(game, p.ride)) + " s",
          0.8,
        );
    }
    if ((code === "KeyG" || code === "KeyY") && !p.ride)
      readyThrow(code === "KeyY");
    if (code === "KeyJ") spotTarget("KeyJ");
    if (code === "KeyN" && p.ride && selectAux(p.ride)) {
      input.queued = 0;
      input.fire = false;
      audio.radio("select");
      ui.message(
        p.ride.power.aux.selected
          ? AUX[p.ride.id].code + "　·　并列机枪 / COAX"
          : actionsOf(p.ride).primary,
        1,
      );
    }
    if (
      code === "KeyN" &&
      !p.vehicle &&
      !p.para &&
      !p.prepare &&
      !p.reloadTime &&
      !p.rescuing &&
      !p.switchTime
    ) {
      if (p.weapon === 3) {
        p.zoom = p.zoom === 4 ? 7 : 4;
        audio.radio("select");
        if (p.ads <= 0.85) ui.message("S-82　·　" + p.zoom + "×", 0.9);
        return;
      }
      const next = cycleMode(p);
      if (next) {
        input.fire = false;
        input.queued = 0;
        audio.radio("select");
        ui.message(armed(p).name + "　·　" + fireLabels[next], 1.1);
      }
    }
    if (code === "KeyV") {
      if (p.vehicle) p.chase = !p.chase;
      else melee();
    }
    if (code === "KeyH") $("hud").classList.toggle("hidden");
    if (code === "Tab") show("hud");
    if (/^Digit[1-6]$/.test(code)) switchWeapon(Number(code.slice(5)) - 1);
    if (code === "Backquote") switchWeapon(lastSlot(p));
  }
  document.addEventListener("keyup", (e) => release(e.code));
  function release(button) {
    const code = shortcuts.release(button);
    if (!code) return;
    input.keys.delete(code);
    game.rainline.sight?.keys.delete(code);
    if (code === "KeyJ") releaseCall("KeyJ");
    if (code === "Space") setReef(p, false);
    if (code === "KeyE") p.using = null;
    if (p.prepare && code === (p.prepare.smoke ? "KeyY" : "KeyG"))
      finishThrow();
    if (code === "KeyT" && orders.pending) {
      const kind = orders.release();
      if (kind === "release") {
        clearOrder();
        audio.comms("dismiss");
        ui.message("小队自由行动 / SQUAD RELEASED", 1.6);
      } else if (kind === "rally") rally();
      else if (kind) issueOrder(kind);
    }
    if (code === "Tab") show("scoreboard", false);
  }
  document.addEventListener("mousemove", (e) => {
    if (game.phase !== "active" || game.paused || p.dead) return;
    if (game.rainline.sight) return;
    if (orders.open) return orders.move(e.movementX, e.movementY);
    if (plotter.planning) return plotter.move(e, locked());
    if (locked()) look.relative(e.movementX, e.movementY);
    else if (game.windowed && input.look) look.drag(e.clientX, e.clientY);
  });
  document.addEventListener("mousedown", (e) => {
    if (e.button === 3 || e.button === 4) {
      if (game.phase !== "active" || game.paused) return;
      e.preventDefault();
      if (
        !p.dead &&
        !orders.open &&
        !plotter.planning &&
        (locked() || (game.windowed && e.target === renderer.domElement))
      )
        press(e, "Mouse" + e.button);
      return;
    }
    if (
      orders.open ||
      game.phase !== "active" ||
      game.paused ||
      p.dead ||
      (!locked() && !game.windowed)
    )
      return;
    if (plotter.planning) {
      if ((e.button === 0 || e.button === 2) && plotter.move(e, locked())) {
        e.preventDefault();
        plotDestination(e.button === 0 ? "pin" : "clear");
      }
      return;
    }
    if (e.target !== renderer.domElement && !locked()) return;
    const { sight, equipped } = game.rainline;
    if (sight) {
      e.preventDefault();
      if (e.button === 2) exitDrone(false);
      else if (e.button === 0) sendSalvo();
      return;
    }
    if (
      e.button === 2 &&
      !game.showcase &&
      (equipped || (p.ride?.chassis.artillery && !e.shiftKey))
    ) {
      e.preventDefault();
      return aimSalvo(e.timeStamp);
    }
    if (equipped) {
      e.preventDefault();
      if (e.button === 0) ui.message("先按右键俯瞰 / RMB TO AIM", 1);
      return;
    }
    if (e.button === 1) {
      e.preventDefault();
      spotTarget("mouse");
      return;
    }
    if (p.prepare && e.button === 0) {
      cancelThrow();
      return;
    }
    if ((p.para || game.showcase) && e.button === 0) return;
    if (e.button === 0) {
      p.using = null;
      if (firePress(p, input)) audio.motion("cloth");
    }
    if (e.button === 2) {
      input.look = true;
      if (game.windowed) look.beginDrag(e.clientX, e.clientY);
      else if (!p.para && !game.showcase)
        input.aim = settings.toggleAim ? !input.aim : true;
    }
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 3 || e.button === 4) {
      if (game.phase === "active" && !game.paused) e.preventDefault();
      release("Mouse" + e.button);
      return;
    }
    if (e.button === 1) releaseCall("mouse");
    const sight = game.rainline.sight;
    if (e.button === 2 && sight && sight.downAt != null) {
      // A quick click toggles, a held RMB behaves like normal ADS.
      if (!settings.toggleAim && e.timeStamp - sight.downAt >= 320)
        exitDrone(false);
      else sight.downAt = null;
    }
    if (e.button === 0) input.fire = false;
    if (e.button === 2) {
      input.look = false;
      look.endDrag();
      if (!game.windowed && !settings.toggleAim) input.aim = false;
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
      if (game.rainline.sight) return zoomDrone(game, camera.aspect, -e.deltaY);
      if (game.rainline.equipped && settings.wheelCycle !== "off") {
        return exitDrone();
      }
      if (orders.open) return orders.rotate(e.deltaY);
      if (plotter.planning) return plotter.zoom(-e.deltaY);
      if (game.showcase)
        return orbitZoom(
          game.showcase,
          e.deltaY * (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? 180 : 1),
        );
      if (p.ride && input.aim) {
        if (setPower(p, -e.deltaY)) audio.radio("select");
        return;
      }
      if (p.switchTime <= 0)
        switchWeapon(scrollSlot(p, e.deltaY, settings.wheelCycle));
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
}

function sightSnapshot() {
  const s = game.rainline.sight;
  if (!s) return null;
  const plot = sightPlot(game);
  return {
    x: s.x,
    z: s.z,
    zoom: s.zoom,
    weapon: s.battery ? "squall" : "rainline",
    centre: { ...plot.centre },
    marks: plot.marks.map((m) => ({ ...m })),
    reason: plot.reason ?? null,
    locked: !!s.order,
    fired: s.order?.fired ?? 0,
    hits: s.order?.hits ?? 0,
    damage: Math.round(s.order?.damage ?? 0),
    impacts: s.order?.shots.filter((t) => t.impactAt != null).length ?? 0,
  };
}

function equipRainline() {
  if (game.rainline.equipped) return;
  const result = deployRainline(game);
  if (result !== true) return ui.message(result, 1.4);
  clearInput();
  show("hud");
  show("scoreboard", false);
  hudClock = 1 / 30;
  audio.motion("cloth");
}
function aimSalvo(downAt) {
  if (!enterSight(game, camera.aspect)) return;
  clearInput();
  show("hud");
  show("scoreboard", false);
  hudClock = 1 / 30;
  const s = game.rainline.sight;
  s.downAt = downAt;
  if (!s.battery) courseEvent(game, "drone");
  audio.rainline("deploy");
}
function exitDrone(stow = true) {
  if (stow) recallRainline(game);
  else lowerSight(game);
  drawDownlink(game);
  audio.downlink(null);
  clearInput();
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  hudClock = 1 / 30;
}
function sendSalvo() {
  const { sight, rack } = game.rainline;
  const result = commitSight(game);
  if (result !== true) {
    if (result) {
      // A live range, speed or reload warning clears the instant it is
      // resolved. Only latch a failure found during the release check.
      if (!sightPlot(game).reason) {
        sight.error = result;
        sight.errorUntil = game.time + 1;
      }
      audio.comms("invalid");
    }
    return;
  }
  sight.errorUntil = 0;
  // Keep the impact zone in view if the trigger was pressed mid-pan.
  sight.keys.clear();
  sight.panned = false;
  audio.rainline("mark");
  if (sight.battery) return;
  p.lastShot = game.time;
  p.report = { x: rack.x, y: rack.y + 0.94, z: rack.z };
  courseEvent(game, "salvo");
  trace?.mark(
    game.time,
    "雷幕覆盖 / RAINLINE",
    rack.plot.centre,
    1,
    Math.round(rack.plot.metres) + " m",
    rack,
    "fight",
    350,
  );
}
function droneKey(code) {
  const { sight } = game.rainline;
  if (["Digit7", "KeyX", "Backquote"].includes(code)) return exitDrone();
  if (!sight.battery && /^Digit[1-6]$/.test(code)) {
    exitDrone();
    return switchWeapon(Number(code.slice(5)) - 1);
  }
  if (code === "KeyG" && sight.battery) {
    if (cancelBattery(game, sight.battery)) audio.comms("dismiss");
    return;
  }
  if (steerSight(game, code, camera.aspect)) return;
  if (patternKey(game, code, camera.aspect)) return audio.radio("select");
  if (code === "KeyF" && focusOrder(game, camera.aspect))
    return audio.ui("select");
  if (code === "Enter" || code === "Space") return sendSalvo();
  if (code === "Equal" || code === "NumpadAdd")
    return zoomDrone(game, camera.aspect, 1);
  if (code === "Minus" || code === "NumpadSubtract")
    return zoomDrone(game, camera.aspect, -1);
}
function deployStation() {
  const result = placeStation(game);
  if (result === "deployed") {
    trace?.mark(game.time, KITS[game.field.kit].label, game.field.station);
    input.queued = 0;
    input.aim = false;
    p.inspect = 0;
    audio.field("deploy");
    ui.message(
      KITS[game.field.kit].label + " · " + KITS[game.field.kit].life + " s",
      1.6,
    );
  } else if (result === "charging") {
    ui.message(
      "支援冷却 / RECHARGING · " +
        Math.ceil(game.field.ready - game.time) +
        " s",
      1.2,
    );
  } else if (result === "ground") {
    ui.message("请在开阔地面部署 / FIND CLEAR GROUND", 1.5);
  } else if (result === "zone") {
    ui.message("远离任务区再设前哨 / PLACE OUTSIDE THE OBJECTIVE", 1.8);
  } else ui.message("当前无法部署 / BUSY", 0.8);
}
function switchWeapon(index) {
  if (
    !p.inventory[index] ||
    p.vehicle ||
    p.para ||
    p.dead ||
    p.vault ||
    p.dive ||
    p.fieldTime > 0.16 ||
    p.rescuing ||
    index === p.weapon
  )
    return;
  cancelThrow();
  p.contact = null;
  p.using = null;
  p.rest = "";
  p.close = p.braced = 0;
  p.previousWeapon = p.weapon;
  p.weapon = index;
  p.reloadTime = 0;
  releaseTrigger(p);
  input.queued = 0;
  p.pumpAt = 0;
  p.pattern = 0;
  p.switchTime = p.switchSpan = armed(p).draw;
  p.cooldown = Math.max(0, (p.lockedUntil[index] || 0) - game.time);
  p.ads = 0;
  p.bloom = 0;
  audio.motion("equip");
}
function reload() {
  if (
    p.dead ||
    p.vehicle ||
    p.para ||
    p.vault ||
    p.dive ||
    p.fieldTime > 0.16 ||
    p.rescuing ||
    p.reloadTime > 0 ||
    p.meleeTime > 0
  )
    return;
  const w = armed(p);
  if (p.pumpAt || p.grenadeTime || p.switchTime || !startLoad(p, w)) return;
  input.queued = 0;
  // moveFoot lowers the sight until the hands are free. Retain a held
  // physical button, not a previous toggle or a windowed look drag.
  if (game.windowed || settings.toggleAim || !input.look) input.aim = false;
  audio.reload(0);
}
function aimDirection() {
  return new T.Vector3(0, 0, -1).applyEuler(
    new T.Euler(p.pitch + p.recoil, p.yaw + p.sideKick, 0, "YXZ"),
  );
}
function eyeOf(unit) {
  return sightPoint(game, unit);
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
  for (const b of game.bots) if (b.id < (game.columns ? 3 : 2)) b.navTime = 0;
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
  if (!p.vehicle && surface?.collider?.barricade?.kind === "seal") {
    const hit = wedgePoint(game, origin, dir, STACK_REACH);
    if (canStack(game, hit, origin)) return issueOrder("stack", hit);
  }
  const dest = rallyTarget(game, origin, dir, surface?.distance ?? 52);
  if (p.ride?.crewSeat) {
    audio.ui("capture");
    p.ride.holdPosition = false;
    p.ride.orbit = dest;
    ui.message("盘旋点 / ORBIT　" + dest.label + " · X 悬停 / HOLD", 2);
    return;
  }
  issueOrder("rally", dest);
}
function issueOrder(kind, marker) {
  const order = orderAt(game, kind, marker);
  if (!order) {
    ui.message("无法在此下令 / ORDER UNAVAILABLE HERE", 1.5);
    audio.comms("invalid");
    return;
  }
  audio.comms("order");
  game.order = order;
  const title = "小队" + orderName(order);
  trace?.mark(game.time, title, order, 1, order.label);
  let answered = false;
  for (const b of game.bots) {
    if (!following(game, b)) continue;
    b.navTime = 0;
    if (
      b.alive &&
      !b.passenger &&
      !b.insertion &&
      !b.assisting &&
      b !== p.medic
    )
      answered = true;
  }
  if (answered)
    audio.dispatch(
      kind === "guard" ? "hold" : kind === "follow" ? "follow" : "rally",
    );
  ui.message(
    title + (order.label ? "　" + order.label : "") + " · X 取消 / CANCEL",
    2,
  );
}
function units() {
  return isRange(game.mode) ? game.targets : game.bots;
}
function activeColliders(ignoreVehicle = false) {
  return ignoreVehicle && p.ride ? p.ride.obstacles : world.obstacles;
}
function traceSight(
  origin,
  dir,
  range,
  source,
  omitHull = source === p ? p.ride : null,
  pierced = null,
) {
  return sightProbe(game, origin, dir, range, source, omitHull, pierced);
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
  const hit = traceSight(origin, dir, range, source);
  return resolveShot(
    origin,
    dir,
    hit,
    baseDamage,
    team,
    source,
    weapon,
    headMultiplier,
    falloff,
  );
}
function resolveShot(
  origin,
  dir,
  hit,
  baseDamage,
  team,
  source,
  weapon,
  headMultiplier,
  falloff,
  round = null,
) {
  const { env, length, target, head } = hit;
  const retained = round?.pierced?.retained ?? 1;
  baseDamage *= retained;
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
        ? retained * damageAtRange(falloff, round?.distance ?? length, head)
        : baseDamage * (head ? headMultiplier : 1);
      hitUnit(
        target,
        hit.lower ? damage * 0.75 : damage,
        source,
        weapon,
        head,
        round?.origin ?? origin,
        end,
        !!round?.pierced,
      );
      if (
        target.training &&
        !target.alive &&
        source === p &&
        WEAPONS.some((w) => w.name === weapon)
      )
        courseEvent(game, "plate");
      fx.hit(end, head, dir, !!target.training);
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
        !env.collider.uplink &&
        !env.collider.barricade &&
        !env.collider.crate &&
        !env.collider.airdrop &&
        !env.collider.vehicle,
      dir,
      env.collider,
    );
    audio.impact(surface, end);
    if (env.collider.uplink)
      effectiveHit = hitLink(
        env.collider,
        falloff
          ? retained * damageAtRange(falloff, round?.distance ?? length)
          : baseDamage,
        team,
        source,
      );
    if (env.collider.crate)
      damageCrate(
        env.collider.crate,
        baseDamage,
        round?.origin ?? origin,
        end.y,
      );
    if (env.collider.barrel)
      damageBarrel(env.collider.barrel, baseDamage, source);
    if (env.collider.vehicle) {
      const hull = env.collider.vehicle;
      effectiveHit = damageVehicle(hull, baseDamage, source, "light");
      if (
        !effectiveHit &&
        source === p &&
        heavyHull(hull) &&
        hull.team < 0 &&
        game.time >= p.ricochetAt
      ) {
        p.ricochetAt = game.time + 0.074;
        const reflection = deflection(end, dir, env.normal, world.obstacles);
        if (reflection) {
          const { from, dir: d, length } = reflection;
          fx.tracer(
            from,
            new T.Vector3().copy(from).addScaledVector(d, length),
          );
          audio.ricochet(from, d, length);
        }
      }
      if (
        !effectiveHit &&
        source === p &&
        heavyHull(hull) &&
        hull.team < 0 &&
        p.armorAlert < game.time
      ) {
        p.armorAlert = game.time + 2.2;
        ui.message(
          p.ride?.power.aux.selected
            ? "装甲弹开 · N 主炮 / ARMORED · N MAIN"
            : p.ride
              ? "装甲阻挡 · G 特技 / ARMORED · G SKILL"
              : "装甲弹开 · 6 裂甲 / ARMORED · 6 RIFT",
          1.75,
        );
      }
    }
  }
  if (team === -1 && !round && target !== p) {
    grazePlayer(origin, dir, length);
  } else if (source === p && !round) {
    pinPass(origin, dir, length, target);
  }
  if (!round) {
    const coax = source === p && falloff?.code === weapon;
    const muzzle = new T.Vector3(
      origin.x,
      origin.y - (coax ? 0 : source === p ? 0.13 : 0.18),
      origin.z,
    ).addScaledVector(
      dir,
      Math.min(length, coax ? 1.38 : source === p ? 0.7 : 0.55),
    );
    fx.tracer(muzzle, end, team === -1);
  }
  return {
    hit: effectiveHit,
    head,
    killed:
      effectiveHit &&
      (target
        ? target !== p && !target.alive
        : !!env?.collider.vehicle?.destroyed),
  };
}
function grazePlayer(origin, dir, length, min = 0.6, report = origin) {
  if (p.dead || p.vehicle) return false;
  const pass = nearPass(game, eyeOf(p), origin, dir, length, min);
  if (!pass) return false;
  audio.pass(pass.pos, dir);
  if (p.invulnerable <= 0) {
    applyPressure(game, p, pass.gain);
    ui.feedback.graze(Math.atan2(report.x - p.x, p.z - report.z));
  }
  return true;
}
function pinPass(origin, dir, length, target, min = 0.6, personal = true) {
  if (isRange(game.mode)) return;
  const reach = length + 2.25;
  for (const b of game.bots) {
    if (
      !b.alive ||
      b.team !== -1 ||
      b === target ||
      Math.abs(b.x - origin.x) > reach ||
      Math.abs(b.z - origin.z) > reach
    )
      continue;
    const pass = nearPass(game, eyeOf(b), origin, dir, length, min);
    if (pass) applyPressure(game, b, pass.gain, personal);
  }
}

const probeFlight = (from, dir, range, pierced) =>
  traceSight(from, dir, range, p, null, pierced);
function roundContact(r, { from, dir, hit, done }, entering) {
  const near = from === r.origin ? 0.6 : 0;
  if (!r.shooter || r.covering)
    pinPass(from, dir, hit.length, hit.target, near, !r.shooter);
  else if (r.source.team === -1 && !r.passed && hit.target !== p)
    r.passed = grazePlayer(from, dir, hit.length, near, r.origin);
  if (!done || (!hit.target && !hit.env)) return;
  const gun = r.gun;
  const result = resolveShot(
    from,
    dir,
    hit,
    gun.damage,
    r.shooter ? r.source.team : 1,
    r.shooter ? r.source : p,
    gun.name ?? gun.code,
    gun.head,
    gun === HMG ? null : gun,
    r,
  );
  if (entering) return;
  if (r.shooter) {
    creditRound(r);
  } else if (tallyRound(r, result.hit)) {
    game.stats.hits++;
    if (r.mount) {
      game.stats.vehicleHits++;
      r.circuit.lastHit = game.time;
    }
  }
}
function updateRounds(dt) {
  let active = 0;
  // Keep trigger order when several pellets reach the same thin cover.
  for (let i = 0; i < game.rounds.length; i++) {
    const r = game.rounds[i];
    const probe =
      r.shooter || r.mount
        ? (at, d, n, pierced) =>
            traceSight(at, d, n, r.shooter ?? p, r.mount ?? null, pierced)
        : probeFlight;
    if (!advanceRound(r, dt, probe, roundContact)) game.rounds[active++] = r;
  }
  game.rounds.length = active;
}
// RIFT is carried separately from the five starting weapons. It only
// consumes a cell on a visible hostile vehicle, never on a person.
function arcStrike(unit, vehicle) {
  const from = eyeOf(unit),
    at = hullCenter(vehicle);
  unit.report = { ...from };
  fx.arc(from, at, unit === p);
  audio.rift(unit === p ? null : from);
  const human = unit === p;
  const loss = human
    ? GEAR[RIFT].damage
    : vehicle === p.ride
      ? 74 * DIFFICULTIES[game.difficulty].damage
      : 96;
  if (damageVehicle(vehicle, loss, unit, "rift", { origin: from }) && human) {
    game.stats.hits++;
    game.stats.armorHits++;
  }
}
function fireRift(ammo) {
  input.queued = 0;
  const target = riftFocus(game, eyeOf(p), aimDirection());
  if (!target) {
    ui.message(
      interference(game, p.contact)
        ? "干扰中 · 等待锁定 / WAIT FOR LOCK"
        : "仅对敌方载具生效 / ENEMY VEHICLES ONLY",
      1.12,
    );
    audio.empty();
    return false;
  }
  ammo.mag--;
  game.stats.shots++;
  p.lastShot = game.time;
  p.invulnerable = 0;
  p.cooldown = 0.42;
  p.land = 0.64;
  weaponView.fire(1.19);
  arcStrike(p, target);
  if (ammo.reserve) reload();
  return true;
}
function playerFire() {
  if (
    p.vault ||
    p.dive ||
    p.rescuing ||
    p.operating ||
    p.using ||
    p.fieldTime > 0.16
  )
    return false;
  if (
    p.dead ||
    p.cooldown > 0 ||
    p.reloadTime > 0 ||
    p.switchTime > 0 ||
    p.meleeTime > 0 ||
    p.grenadeTime > 0.25 ||
    p.prepare ||
    p.sprint > 0.38
  )
    return false;
  if (p.para) return false;
  if (p.vehicle) {
    if (p.ride.power.aux.swap > 0 || game.showcase) return false;
    if (p.ride.power.aux.selected) return coaxFire();
    return p.ride === world.jeep ? turretFire() : castPower(false);
  }
  const w = armed(p),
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
  if (p.weapon === RIFT) return fireRift(a);
  a.mag--;
  p.invulnerable = 0;
  game.stats.shots++;
  const origin = eyeOf(p),
    dir = aimDirection();
  let anyHit = false;
  const spread = spreadOf(p, w);
  const turn = w.pellets > 1 ? Math.random() * Math.PI * 2 : 0;
  const group = w.pellets > 1 ? { hit: false } : null;
  for (let n = 0; n < w.pellets; n++) {
    const pellet = sampleDisc(n, w.pellets, turn);
    const angle = pellet.theta,
      radius = spread * pellet.r;
    const yaw = p.yaw + p.sideKick;
    v1.set(Math.cos(yaw), 0, -Math.sin(yaw));
    v2.crossVectors(v1, dir).normalize();
    const ray = dir
      .clone()
      .addScaledVector(v1, Math.cos(angle) * radius)
      .addScaledVector(v2, Math.sin(angle) * radius)
      .normalize();
    // Time Trial keeps its instant one-hit plates and streak timing.
    if (game.mode !== "challenge") {
      game.rounds.push(
        launchRound(origin, ray, w, group, w.id === "dmr" ? p.zero : w.zero),
      );
      continue;
    }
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
  }
  if (!anyHit && game.mode === "challenge") game.stats.streak = 0;
  if (anyHit) game.stats.hits++;
  fired(p, w, game.time);
  weaponView.fire(w.recoil / 0.018);
  p.lastShot = game.time;
  p.report = { ...origin, hushed: w.hushed };
  audio.gun(w.sound, null, a.mag, w.hushed);
  if (w.id !== "sg") fx.shell(new T.Vector3().copy(origin), p.yaw, w.id, p);
  input.queued = 0;
  return true;
}
// Many pellets, or several overlapping fields, can land within one render.
// Keep all damage and awards but only play the most important confirmation.
function confirmHit(
  kill,
  head,
  kind,
  amount,
  target,
  chain = 0,
  through = false,
) {
  if (kind !== "assist") ui.hit(kill, head, kind, amount, target, through);
  if (!settings.hitSound) return;
  const rank = kind === "assist" ? 0 : kill ? 4 + (head ? 1 : 0) : head ? 2 : 1;
  if (
    !pendingConfirm ||
    rank >= pendingConfirm.rank ||
    (kill && chain > pendingConfirm.chain)
  )
    pendingConfirm = { kill, head, chain, kind, rank };
}
function breakUpload(unit, source) {
  const stop = interruptSignal(game, unit, source);
  if (!stop) return;
  const { progress, personal, points } = stop;
  const allied = game.signal.side === 1;
  const label = allied ? "我方传输中断 / LINK LOST" : "打断传输 / SYNC STOPPED";
  const pct = Math.floor(progress * 100);
  const bonus = points ? "　+" + points : "";
  trace?.mark(
    game.time,
    label,
    unit,
    -game.signal.side,
    (pct || "<1") + "%" + bonus,
    null,
    personal ? "objective" : "turn",
    progress,
  );
  if (personal || unit === p) {
    ui.message(label + bonus, 1.35);
    if (!personal || settings.hitSound) audio.radio("cutout");
  }
}
function hitUnit(
  unit,
  amount,
  source,
  weapon,
  head = false,
  shotFrom = null,
  impact = unit,
  through = false,
) {
  if (!(amount > 0)) return;
  if (unit === p) {
    if (p.dead || p.invulnerable > 0) return;
    if (game.signal?.carrier === p) breakUpload(p, source);
    if (game.rainline.sight || game.rainline.equipped) {
      exitDrone();
      ui.message("本体受击 · 退出遥控 / UNDER FIRE", 1.5);
    }
    input.keys.delete("KeyI");
    const old = p.health;
    p.health = Math.max(0, p.health - amount);
    p.lastDamage = game.time;
    if (source && source !== p) applyPressure(game, p, 0.32);
    const origin = shotFrom ?? source;
    recordLoss(game, old - p.health, source, weapon, origin, head);
    trace?.impact(game, origin, through);
    const dir = origin ? Math.atan2(origin.x - p.x, p.z - origin.z) : -p.yaw;
    if (source && source !== p) ui.damage(dir);
    if (old - p.health > 3) audio.hurt(dir + p.yaw, p.health);
    if (p.health <= 0) die(source);
    return;
  }
  if (!unit.alive) return;
  if (
    unit.training &&
    game.course?.entry &&
    (source !== p || !WEAPONS.some((w) => w.name === weapon))
  )
    return;
  if (game.signal?.carrier === unit) breakUpload(unit, source);
  const stop = unit.operating && interruptPanel(game, unit, source);
  if (stop) {
    const { panel, points } = stop;
    const action =
      panel.state === "armed"
        ? "打断修复 / REPAIR STOPPED"
        : "打断入侵 / HACK STOPPED";
    const bonus = points ? "　+" + points : "";
    ui.message(panel.id + "　·　" + action + bonus, 1.5);
    if (settings.hitSound) audio.radio("cutout");
    if (!game.blackout.lastLight)
      trace?.mark(
        game.time,
        action,
        panel,
        1,
        panel.id + bonus,
        null,
        "objective",
        points,
      );
  }
  const lost = Math.min(unit.health, amount);
  unit.health -= lost;
  if (!unit.training && lost >= 10 && game.time - unit.strideHit > 1)
    unit.strideHit = game.time;
  unit.lastDamage = game.time;
  if (!unit.training)
    unit.downAxis = unit.model.impact(
      unit,
      shotFrom ?? source,
      amount,
      head,
      activeColliders(),
    );
  unit.underFire = 2;
  if (!unit.training) applyPressure(game, unit, 0.54, source === p);
  if (source === p) unit.playerHit = game.time;
  if (unit.health > 0) {
    if (source === p)
      confirmHit(
        false,
        head,
        unit.training ? "plate" : "unit",
        lost,
        unit,
        0,
        through,
      );
    return;
  }
  unit.alive = false;
  unit.fallTime = 0;
  unit.pulled = unit.pullTime = 0;
  unit.respawn = unit.training
    ? game.mode === "challenge"
      ? 1.25
      : 2.2
    : returnDelay(game, unit);
  if (!unit.training) {
    releaseRescue(unit);
    unit.arc = 0;
    unit.evade = null;
    unit.target = null;
    unit.model.muzzle.visible = false;
    unit.deaths++;
    if (source && source !== p) source.kills = (source.kills || 0) + 1;
  }
  if (unit.training) {
    const trial = game.mode === "challenge";
    const earned = trial
      ? scorePlate(game.stats, head, game.time, game.splits)
      : 50;
    if (!trial) {
      game.stats.score += 50;
      game.stats.kills++;
    }
    ui.feedback.award({
      kind: "plate",
      weapon,
      title: head ? "靶心 / BULLSEYE" : "倒靶 / TARGET DOWN",
      note: trial ? "连击 / CHAIN ×" + game.stats.streak : "",
      distance: strikeRange(shotFrom ?? p, impact),
      total: earned,
    });
    confirmHit(true, head, "plate", lost, unit, 0, through);
    return;
  }
  casualty(game, unit.team);
  ui.kill(
    source === p
      ? "你 / YOU"
      : source?.name || source?.chassis?.code || "爆炸 / BLAST",
    unit.name,
    source?.team ?? 1,
    weapon,
    head,
  );
  if (source === p) {
    const result = elimination(
      game,
      unit,
      weapon,
      head,
      shotFrom,
      impact,
      through,
    );
    trace?.mark(
      game.time,
      result.title,
      unit,
      1,
      result.distance + " m",
      shotFrom ?? p,
      "fight",
      result.chain * 1000 + (head ? 450 : 0) + result.distance,
    );
    ui.feedback.award(result);
    confirmHit(true, head, "unit", lost, unit, result.chain, through);
  } else {
    const result = alliedCredit(game, unit, source);
    if (result) {
      trace?.mark(
        game.time,
        result.title,
        unit,
        1,
        "+" + result.points,
        null,
        "support",
      );
      ui.score(result.title + " +" + result.points);
      confirmHit(false, false, "assist");
    }
  }
  if (game.salvage)
    dropCargo(game, unit, (source === p ? 1 : source?.team) === -unit.team);
}
function die(source) {
  spendWedge(game);
  if (game.rainline.sight || game.rainline.equipped) exitDrone();
  audio.casualty("down");
  trace?.down(game);
  const grounded = p.grounded && !p.vehicle;
  endLife(game, source);
  if (game.salvage) dropCargo(game, p, source?.team === -1);
  p.dead = true;
  callForAid(game, grounded);
  if (p.ride?.chassis.air && !p.ride.destroyed && p.ride.altitude > 0.25)
    p.ride.returning = true;
  p.ride = null;
  p.contact = null;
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
  casualty(game, 1);
  show("deathScreen");
  ui.deployment(game);
  if (locked()) document.exitPointerLock();
}
function returnToFight() {
  if (game.paused || game.phase !== "active" || !aided(p)) return;
  if (!circleFree(p.x, p.z, 0.4, activeColliders(), p.y, 1.82)) {
    stopAid(p);
    return;
  }
  stopAid(p);
  saveTicket(game, 1);
  audio.casualty("revived");
  p.incoming = [];
  p.lifeStart = game.time;
  Object.assign(p, motionState(), {
    revived: true,
    health: 64,
    pressure: 0,
    stressAt: -99,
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
    ...gunState(),
    land: 0,
  });
  clearInput();
  show("deathScreen", false);
  ui.resetLife();
  ui.message(
    game.mode === "conquest"
      ? "获救 · 返还 1 增援 / REVIVED · +1 TICKET"
      : "队友已将你救起 / BACK ON YOUR FEET",
    2,
  );
  trace?.mark(game.time, "被救起 / REVIVED", p);
  audio.unlock();
  if (!game.windowed) lockPointer();
}
function redeploy() {
  if (!p.dead || p.respawn > 0 || game.phase !== "active" || game.paused)
    return;
  const bay = $("combatBays").dataset.selected;
  if (bay && bay !== "foot") {
    const ride = combatBay(game, bay)?.vehicle;
    if (!ride) return;
    stopAid(p);
    resetPlayer(p.weapon, ride);
    board(ride);
    trace?.mark(game.time, "载具增援 / MOUNTED", p, 1, ride.chassis.code);
    audio.unlock();
    if (!game.windowed) lockPointer();
    return;
  }
  const choice = $("spawnSelect").value;
  if (!choice) return;
  const join = /^squad:([0-2])$/.exec(choice);
  if (join || choice === "post") {
    const id = join && Number(join[1]);
    const start = (join ? squadPost(game, id) : radioPost(game))?.spot;
    if (!start) {
      ui.deployment(game, false);
      audio.empty();
      return;
    }
    stopAid(p);
    if (!join) {
      if (game.columns) setAxis(game, game.field.station.lane);
      usePost(game);
    }
    resetPlayer(p.weapon, start);
    const name = join ? game.bots[id].name : "前哨 / POST";
    trace?.mark(game.time, "小队增援 / REJOIN", p, 1, name);
    ui.message(
      join ? "已加入小队 / REJOINED　" + name : "抵达前哨 / ON STATION",
      2,
    );
    audio.unlock();
    if (!game.windowed) lockPointer();
    return;
  }
  const point =
    game.mode === "conquest" &&
    world.points.find((q) => q.id === choice && q.owner === 1 && !q.contested);
  const route = game.columns && /^lane:(-1|0|1)$/.test(choice);
  const lane = route ? Number(choice.slice(5)) : game.axis;
  const flank = flankPost(game);
  const focus =
    choice === "base" && game.teamSize > 6
      ? playerBase(game)
      : choice === "bison"
        ? mobilePost(game)
        : choice === flank?.value
          ? flank
          : point || null;
  const start =
    (route || choice === "front" || choice === "base" || focus) &&
    !(route && game.escort?.lanes[lane + 1].locked) &&
    playerSpawn(focus, lane);
  if (!start) {
    ui.blockPost(game, choice);
    audio.empty();
    return;
  }
  if (route) setAxis(game, lane);
  stopAid(p);
  const airborne =
    choice.startsWith("lane:") &&
    hasLanes(game.mode, game.teamSize) &&
    redeployByAir();
  resetPlayer(p.weapon, start, airborne);
  const sidePost = focus?.flank
    ? "侧路增援 / FLANK　" + world.points[game.stage].id
    : null;
  trace?.mark(
    game.time,
    airborne ? "空降 / AIR DROP" : (sidePost ?? "步兵增援 / REDEPLOY"),
    p,
  );
  game.paused = false;
  audio.unlock();
  ui.message(
    airborne
      ? "伞降增援 / AIR DROP"
      : (sidePost ?? "增援已抵达 / REINFORCEMENTS DEPLOYED"),
    2,
  );
  if (!game.windowed) lockPointer();
}
function spotTarget(key) {
  if (
    game.call ||
    p.dead ||
    p.para ||
    p.rescuing ||
    game.showcase ||
    game.mode === "challenge"
  )
    return;
  const hold = !p.vehicle && !p.prepare && !p.using && !isRange(game.mode);
  // Tapping never waits for the long-press timer. A second press may
  // request cover even while a previous five-second contact is on screen.
  if (hold)
    game.call = {
      key,
      started: game.time,
      due: game.time + 0.4,
      missed: false,
    };
  if (game.time - game.spotAt < 0.65) return;
  const { origin, dir } = p.ride
    ? driveAim()
    : { origin: eyeOf(p), dir: aimDirection() };
  const traceHit = traceSight(origin, dir, 240, p);
  const spot = designate(game, origin, dir, traceHit);
  game.spotAt = game.time;
  if (!spot) {
    if (hold) game.call.missed = true;
    else ui.message("瞄准可见的敌人 / NO VISUAL", 0.88);
    return;
  }
  audio.radio("spot");
  game.stats.spots++;
}
function releaseCall(key) {
  if (game.call?.key !== key) return;
  if (game.call.missed)
    ui.message("未发现目标 · 长按呼叫掩护 / NO VISUAL · HOLD FOR COVER", 1.35);
  game.call = null;
}
function updateCall() {
  if (
    p.dead ||
    p.vehicle ||
    p.para ||
    p.rescuing ||
    p.prepare ||
    p.using ||
    p.vault ||
    p.dive ||
    plotter.planning ||
    orders.open ||
    game.showcase
  ) {
    game.call = null;
    return;
  }
  if (game.time < game.call.due) return;
  game.call = null;
  if (game.time < game.coverReady) {
    audio.comms("invalid");
    ui.message(
      "小队火力冷却 / COVER IN　" +
        Math.ceil(game.coverReady - game.time) +
        " s",
      1.2,
    );
    return;
  }
  const origin = eyeOf(p),
    dir = aimDirection();
  const hit = traceSight(origin, dir, 100, p);
  const order = requestCoverFire(game, origin, dir, hit, nav);
  if (!order) {
    audio.comms("invalid");
    ui.message(
      !hit.target && !hit.env
        ? "瞄准近处掩体 / AIM AT NEARBY COVER"
        : "队员无法开火 / NO CLEAR SHOT",
      1.35,
    );
    return;
  }
  game.coverFire = order;
  game.coverReady = game.time + 14;
  audio.comms("order");
  audio.dispatch("cover");
  trace?.mark(
    game.time,
    "火力掩护 / COVERING FIRE",
    order,
    1,
    "",
    null,
    "support",
  );
}
function cancelThrow() {
  if (!p.prepare) return;
  arcGuide.hide();
  p.prepare = null;
}
function canThrow() {
  return !(
    p.para ||
    p.vault ||
    p.dive ||
    p.fieldTime > 0.16 ||
    p.rescuing ||
    p.dead ||
    p.vehicle ||
    p.grenadeTime > 0 ||
    p.meleeTime > 0 ||
    p.switchTime > 0 ||
    game.mode === "challenge" ||
    game.phase !== "active" ||
    game.paused ||
    plotter.planning ||
    orders.open
  );
}
function readyThrow(smoke) {
  if (p.prepare || !canThrow()) return;
  if (!(smoke ? p.smokes : p.grenades)) {
    ui.message(smoke ? "烟幕耗尽 / NO SMOKE" : "手雷耗尽 / NO FRAGS", 1.1);
    return;
  }
  p.prepare = { smoke, start: game.time, weight: 0 };
  releaseTrigger(p);
  p.reloadTime = 0;
  input.queued = 0;
  input.fire = input.aim = false;
}
function finishThrow() {
  const { smoke, start } = p.prepare;
  cancelThrow();
  if (!canThrow()) return;
  if (smoke) p.smokes--;
  else p.grenades--;
  p.grenadeTime = game.time - start > 0.14 ? 0.476 : 0.7;
  p.invulnerable = 0;
  releaseProp(makeThrow(eyeOf(p), aimDirection(), p, smoke, activeColliders()));
  audio.motion("throw");
}
function releaseProp(g) {
  const mesh = (g.smoke ? fx.canister : fx.throwable).clone();
  mesh.position.copy(g.at);
  g.mesh = mesh;
  g.at = mesh.position;
  scene.add(mesh);
  game.grenades.push(g);
}
function melee() {
  if (!canSwing(p)) return;
  releaseTrigger(p);
  p.meleeTime = STRIKE;
  input.queued = 0;
  p.reloadTime = 0;
  p.invulnerable = 0;
  audio.motion("melee");
}
function strike() {
  if (returnFrag(game)) {
    audio.motion("strike");
    ui.score("手雷击回 / RETURNED", 0.93);
    trace?.mark(game.time, "击回 / RETURN", p, 1, "", null, "support", 1);
    p.land = Math.max(p.land, 0.51);
    return;
  }
  const contact = strikeTarget(
    eyeOf(p),
    aimDirection(),
    units(),
    world.obstacles,
  );
  if (!contact) return;
  hitUnit(contact.u, 110, p, "近战 / MELEE");
  fx.hit(new T.Vector3().copy(contact.at));
  audio.motion("strike");
  p.land = Math.max(p.land, 0.65);
}

// Store a sound at ground contact, not a reference to the moving body.
// This must run for AI outside the player's audible radius and on mute.
function footReport(u, kind, surface = world.floorAt(u)) {
  if (u.stepReport?.kind === "land" && game.time - u.stepReport.time < 0.08)
    return surface;
  u.stepReport = {
    x: u.x,
    y: u.y + 0.18,
    z: u.z,
    time: game.time,
    kind,
    surface,
  };
  return surface;
}
function footCue(cue, damage = 0) {
  if (cue === "mantle") {
    game.combat.action = "攀上高台 / MANTLE";
    game.combat.actionUntil = game.time + 2.1;
    audio.motion("vault", p.vault.wall.surface);
    return;
  }
  if (cue === "plant" || cue === "settle") {
    const floor = p.vault?.wall?.surface ?? world.floorAt(p);
    audio.step(
      footReport(p, cue === "plant" ? "run" : "step", floor),
      cue === "plant",
    );
    return;
  }
  if (cue === "touchdown") {
    game.combat.action = damage ? "重着陆 / HARD LANDING" : "伞降 / AIR DROP";
    game.combat.actionUntil = game.time + 2.4;
    trace?.mark(game.time, "落地 / LANDED", p);
    audio.jump(true, footReport(p, "land"), p.land);
    if (damage) {
      ui.message("重着陆 · 提前松开空格 / HARD LANDING · RELEASE EARLIER", 1.8);
      if (!isRange(game.mode))
        hitUnit(p, damage, null, "重着陆 / HARD LANDING");
    }
    return;
  }
  if (cue === "dive" || cue === "vault" || cue === "slide") {
    if (cue === "slide") courseEvent(game, "slide");
    game.combat.action =
      cue === "dive"
        ? "飞扑 / DIVE"
        : cue === "vault"
          ? "翻越 / VAULT"
          : "滑铲 / SLIDE";
    game.combat.actionUntil = game.time + 1.65;
  }
  if (cue === "diveLand" || cue === "slide")
    footReport(p, cue === "slide" ? "run" : "land");
  if (cue === "step" || cue === "run")
    audio.step(footReport(p, cue), cue === "run");
  else if (cue === "dust") fx.dust(new T.Vector3(p.x, 0.08, p.z));
  else if (cue === "land" || cue === "jump") {
    audio.jump(
      cue === "land",
      footReport(p, cue === "land" ? "land" : "step"),
      p.land,
    );
  } else audio.motion(cue, world.floorAt(p));
  if (cue === "crouch" && p.towing)
    audio.motion("pull", footReport(p, "step", world.floorAt(p.rescuing)));
  if (damage > 0) hitUnit(p, damage, null, "坠落 / FALL");
}
function updatePlayer(dt) {
  p.pressure = Math.max(0, p.pressure - dt * 0.49);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  const w = armed(p);
  handleStep(p, w, dt);
  p.aimSpeed = w.aimSpeed;
  if (p.prepare)
    p.prepare.weight = Math.min(1, (game.time - p.prepare.start) / 0.213);
  p.switchTime = Math.max(0, p.switchTime - dt);
  p.grenadeTime = Math.max(0, p.grenadeTime - dt);
  const swinging = p.meleeTime > STRIKE - CONTACT_AT;
  p.meleeTime = Math.max(0, p.meleeTime - dt);
  p.fieldTime = Math.max(0, p.fieldTime - dt);
  dryCooldown = Math.max(0, dryCooldown - dt);
  input.queued = Math.max(0, input.queued - dt);
  input.jumpBuffer = Math.max(0, input.jumpBuffer - dt);
  p.land = damp(p.land, 0, 10, dt);
  if (p.dead) {
    p.respawn = Math.max(0, p.respawn - dt);
    const before = p.aid;
    tendPlayer(game, activeColliders(), dt);
    if (before === 0 && p.aid > 0) audio.dispatch("reviving");
    return;
  }
  if (p.rescuing) {
    const pulling = p.towing;
    const recovered = tendAlly(
      game,
      activeColliders(),
      input.keys.has("KeyE") &&
        !input.fire &&
        !plotter.planning &&
        !orders.open,
      dt,
      input.keys.has("KeyS") && !input.keys.has("KeyW"),
    );
    if (p.towing !== pulling) audio.motion("cloth");
    if (p.towing) {
      const ally = p.rescuing;
      ally.model.group.position.set(ally.x, ally.y, ally.z);
      ally.model.group.rotation.y = ally.yaw;
    }
    if (recovered) {
      const label =
        recovered.pulled >= 1.5 ? "救出队友 / EXTRACTION" : "救援 / REVIVE";
      trace?.mark(game.time, label, recovered, 1, "+120", null, "rescue");
      recovered.model.group.visible = true;
      recovered.model.reset();
      audio.ui("capture");
      audio.dispatch("thanks");
      ui.feedback.award({
        kind: "aid",
        title: label,
        note: [
          recovered.pulled >= 1.5 && Math.round(recovered.pulled) + " m",
          game.mode === "conquest" && "增援 +1 / TICKET",
        ]
          .filter(Boolean)
          .join(" · "),
        victim: recovered.name,
        total: 120,
      });
    }
  }
  if (p.pumpAt && game.time >= p.pumpAt) {
    p.pumpAt = 0;
    audio.motion("pump");
    fx.shell(new T.Vector3().copy(eyeOf(p)), p.yaw, "sg", p);
  }
  const load = loadStep(p, w, dt, input.queued > 0);
  if (load === "shell") audio.motion("shell");
  else if (load) audio.reload(load === "seat" ? 1 : 2, p.tacticalLoad);
  const k = input.keys;
  if (game.windowed && !orders.open && !plotter.planning) {
    const side = Number(k.has("ArrowLeft")) - Number(k.has("ArrowRight"));
    const up = Number(k.has("ArrowUp")) - Number(k.has("ArrowDown"));
    if (game.showcase)
      orbitLook(game.showcase, -side * dt * 575, up * dt * 365, 1);
    else {
      if (side || up) p.dropView = false;
      p.yaw += side * dt * 1.4;
      p.pitch = clamp(p.pitch + up * dt, -1.45, 1.45);
    }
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
    if (p.vault || p.dive || p.fieldTime > 0.16) releaseTrigger(p);
    if (!p.dead) {
      shoulders(p, eyeOf(p), aimDirection(), dt, activeColliders());
      if (swinging && p.meleeTime <= STRIKE - CONTACT_AT && !p.vault && !p.dive)
        strike();
    }
    if (game.mode === "challenge") {
      p.x = clamp(p.x, -71.35, -58.65);
      p.z = clamp(p.z, 40, 48);
    }
  }
  if (game.time - p.lastDamage > RECOVER_AFTER)
    p.health = Math.min(100, p.health + dt * 12);
  if (triggerDown(p, input) && (locked() || game.windowed)) playerFire();
}
// A padded boom retracts immediately at walls and eases back out when
// clear. Never smooth mouse angles or write the camera offset back to aim.
function driveAim() {
  const origin = eyeOf(p);
  const dir = aimDirection();
  const v = p.ride;
  if (v !== world.jeep) {
    const eyeZ = v.crewSeat ? v.chassis.crewEyeZ : v.chassis.eyeZ;
    origin.x += Math.sin(v.yaw) * eyeZ;
    origin.z += Math.cos(v.yaw) * eyeZ;
  }
  const range = v === world.jeep ? 180 : v.chassis.air ? 425 : BORE_RANGE;
  const { length, env, target } = traceSight(origin, dir, range, p);
  const at = new T.Vector3().copy(origin).addScaledVector(dir, length);
  return {
    origin,
    dir,
    at,
    length,
    range,
    contact: target ? null : env?.collider.vehicle,
  };
}
// Resolve parallax before drawing the reticle. What the sight sees above
// a low parapet might not be what the shorter, lower barrel can hit.
function mainAim() {
  const v = p.ride,
    sight = driveAim(),
    spec = GUNS[v.id];
  if (v.chassis.artillery) {
    const origin = new T.Vector3(
      v.x - 2.11 * Math.sin(v.yaw),
      v.y + 2.77,
      v.z - 2.11 * Math.cos(v.yaw),
    );
    const dir = sight.at.clone().sub(origin).normalize();
    const hit = traceSight(origin, dir, BORE_RANGE, p);
    return {
      origin,
      dir,
      at: origin.clone().addScaledVector(dir, hit.length),
      length: hit.length,
      range: BORE_RANGE,
      contact: hit.target ? null : hit.env?.collider.vehicle,
    };
  }
  if (!spec) return sight;
  const gun = layGun(v, sight.at);
  const { origin, dir } = gun;
  const hit = traceSight(origin, dir, BORE_RANGE, p);
  const at = sight.at.copy(origin).addScaledVector(dir, hit.length);
  v.laid = {
    yaw: gun.yaw,
    pitch: gun.pitch,
    limited: gun.limited,
    masked: hit.length < spec.barrel + 0.15,
    metres:
      hit.length < BORE_RANGE && !screened(game, origin, at)
        ? Math.round(hit.length + spec.pivot)
        : null,
  };
  return {
    origin,
    dir,
    at,
    length: hit.length,
    range: BORE_RANGE,
    contact: hit.target ? null : hit.env?.collider.vehicle,
  };
}
// The optic picks the requested point. The actual shot must travel from
// the mount (not the camera) to that point, including any intervening cover.
function auxAim(preview = false) {
  const v = p.ride,
    spec = AUX[v.id];
  const sight = driveAim();
  const [x, , z] = spec.at;
  v.group.updateWorldMatrix(true, false);
  const origin = v.group.localToWorld(new T.Vector3(x, mountHeight(v), z));
  const dir = sight.at.clone().sub(origin);
  if (dir.lengthSq() < 0.001) dir.copy(sight.dir);
  else dir.normalize();
  if (!preview) return { origin, dir };
  const hit = traceSight(origin, dir, spec.range, p);
  const at = origin.clone().addScaledVector(dir, hit.length);
  return {
    origin,
    dir,
    at,
    length: hit.length,
    range: spec.range,
    contact: hit.target ? null : hit.env?.collider.vehicle,
  };
}
function rotateBarrage() {
  if (p.ride.barrage) return;
  p.ride.power.line = !p.ride.power.line;
  audio.radio("select");
  ui.message(p.ride.power.line ? "横列覆盖 / LINE" : "集中覆盖 / CLUSTER", 1);
}
function callBarrage(v, point) {
  if (cancelBattery(game, v)) {
    ui.message("取消架设 / CANCELLED", 1);
    audio.comms("dismiss");
    return true;
  }
  if (v.barrage) return false;
  if (!point) {
    const sight = driveAim();
    if (sight.length < sight.range) point = sight.at;
  }
  const ready = deployBattery(game, v, point);
  if (ready !== true) {
    if (ready) ui.message(ready, 1.45);
    audio.comms("invalid");
    return false;
  }
  input.queued = 0;
  input.fire = false;
  audio.radio("send");
  return true;
}
function castPower(special) {
  const v = p.ride;
  if (!v || v.destroyed || p.dead || (v === world.jeep && !special))
    return false;
  if (v.chassis.artillery) {
    if (special) return callBarrage(v, game.guide.pin?.at);
    if (v.barrage) return false;
  }
  if (special && v.power.charge < 1) {
    const action = actionsOf(v);
    ui.message(
      action.skill +
        " · " +
        Math.ceil((1 - v.power.charge) * action.recharge) +
        " s",
      0.8,
    );
    return false;
  }
  if (!special && (v.power.locked || v.power.cooldown > 0)) return false;
  const { origin, dir, at } = special ? driveAim() : mainAim();
  const used = pulses.launch(v, origin, at, dir, special);
  if (!used && special && v.chassis.jet)
    ui.message(
      v.altitude < 9
        ? "星阵 · 升至 9 m / CLIMB TO 9 m"
        : "星阵 · 视野内暂无标记 / NO NOVA MARKS",
      1.1,
    );
  if (used && !special) input.queued = 0;
  return used;
}
function chaseScout(dt, kick) {
  const origin = eyeOf(p);
  // Give the two wings room in chase view. No effect on cockpit, mouse
  // angles, the world-space aim point, or the player's reduced-motion view.
  const age = game.time - (p.ride.airlift?.jumpTime ?? -99);
  const spread =
    age < 4.8
      ? T.MathUtils.smoothstep(age, 0, 0.96) *
        (1 - T.MathUtils.smoothstep(age, 2.7, 4.8)) *
        Math.min(1, settings.shake)
      : 0;
  const lift = (p.ride.chassis.air ? 0.397 : 0.355) - 0.47 * p.pitch;
  const arm = chase.arm.set(
    Math.sin(p.yaw) * Math.cos(lift),
    Math.sin(lift),
    Math.cos(p.yaw) * Math.cos(lift),
  );
  const desired =
    p.ride.chassis.boom +
    spread * 10.4 +
    Math.abs(p.ride.speed) * 0.047 +
    (78 - settings.fov) * 0.044;
  const extension = kick * 0.39;
  const hit = castWorld(
    origin,
    arm,
    p.ride.obstacles,
    desired + extension,
    0.34,
  );
  const limit = hit?.distance ?? desired;
  chase.reach = Math.min(limit, damp(chase.reach ?? limit, desired, 6, dt));
  const blend = clamp(chase.reach / 3.6, 0, 1);
  camera.position
    .copy(origin)
    .addScaledVector(
      arm,
      Math.min(hit?.distance ?? Infinity, chase.reach + extension),
    );
  camera.rotation.x -=
    ((p.ride.chassis.air ? 0.277 : 0.195) + 0.37 * p.pitch + spread * 0.089) *
    blend;
}
function updateCamera(dt, foot = p) {
  const view = game.rainline.sight;
  if (view) {
    flightCamera(game, camera);
    audio.setListener(
      { x: view.x, y: surfaceHeight(view.x, view.z) + 8, z: view.z },
      0,
      false,
      world.colliders,
      p,
      true,
    );
    audio.downlink(view);
    return;
  }
  const shot = game.showcase && p.ride && orbitFrame(game.showcase, p.ride, dt);
  const exterior = game.showcase ? !!shot : p.vehicle && p.chase && !input.aim;
  const focus = p.ride && !p.dead && input.aim && !game.showcase;
  p.seatFocus = damp(p.seatFocus ?? 0, focus ? 1 : 0, 19, dt);
  p.sensor = null;
  p.aspect = null;
  if (!exterior) chase.reach = null;
  if (p.dead) {
    camera.position.set(p.x, p.y + 1.05, p.z);
    audio.setListener(
      camera.position,
      p.yaw,
      world.indoors(p),
      world.colliders,
      p,
    );
    camera.rotation.set(-0.08, p.yaw, 0.12);
    return;
  }
  const shake = settings.shake,
    kick = shot ? 0 : travel(p.shock, game.time, shake),
    bob =
      p.grounded && !p.slide && !p.dive
        ? Math.sin(2 * foot.gait - 0.41) *
          Math.min(0.025, Math.hypot(p.vx, p.vz) * 0.004)
        : 0;
  // At full aim use the same origin as sightPoint. Even millimetres of
  // cosmetic vertical travel can shift a near edge across a magnified sight.
  camera.position.set(
    foot.x + p.offsetX,
    foot.y + foot.eye + (bob - p.land * 0.035) * shake * (1 - p.ads),
    foot.z + p.offsetZ,
  );
  camera.rotation.set(
    p.pitch + p.recoil,
    p.yaw + p.sideKick,
    -p.lean * 0.132 +
      (-p.land * 0.008 + p.slideWeight * 0.067 - p.climb * 0.068) * shake,
  );
  if (p.para) {
    p.contact = null;
    camera.rotation.z +=
      shake * (0.018 * Math.sin(p.canopyAge * 2.3) - 0.071 * p.canopyBank);
    camera.rotation.x +=
      shake * (0.008 * Math.sin(p.canopyAge * 2.9) - 0.033 * p.canopyDive);
  } else if (p.ride) {
    const car = p.ride;
    if (car.power.aux.selected) car.laid = null;
    const solution = car.power.aux.selected ? auxAim(true) : mainAim();
    const { at, contact, origin, dir } = solution;
    if (focus) p.sensor = gunSight(game, solution);
    if (
      car.chassis.jet &&
      car.power.charge === 1 &&
      game.time >= car.power.next
    ) {
      car.power.marks = pulses.paint(car, origin, dir);
      car.power.next = game.time + 0.075;
    }
    p.contact =
      contact?.team < 0 && !screened(game, origin, at) ? contact : null;
    if (car.chassis.tracked && !car.power.aux.selected && car.power.ap)
      p.aspect = armorFace(p.contact, origin);
    if (exterior || car !== world.jeep || focus) chase.target.copy(at);
    if (shot) {
      chase.reach = game.showcase.reach;
      camera.position.set(shot.x, shot.y, shot.z);
      camera.rotation.set(shot.pitch, shot.yaw, 0);
    } else if (exterior) chaseScout(dt, kick);
    else {
      const eyeZ = car.crewSeat ? car.chassis.crewEyeZ : car.chassis.eyeZ;
      car.group.updateWorldMatrix(true, false);
      car.group.localToWorld(camera.position.set(0, p.eye, eyeZ ?? 0));
      camera.position.y += car.bump * 0.5 * shake - 0.029 * kick;
      // A stabilised optic takes out the chassis tilt, not mouse input.
      camera.rotation.x += car.pitch * 0.67 * (1 - p.seatFocus);
      camera.rotation.z += car.roll * 0.87 * (1 - p.seatFocus);
    }
  } else if (p.weapon === RIFT) {
    const origin = eyeOf(p);
    p.contact = riftSight(game, origin, aimDirection());
    p.aspect = armorFace(p.contact, origin);
  } else p.contact = null;
  if (!p.vehicle && p.weapon === 3 && p.ads > 0.85) {
    if (game.time >= p.scanAt) {
      const from = eyeOf(p),
        dir = aimDirection();
      const hit = traceSight(from, dir, GEAR[3].range, p);
      p.reading = rangeReading(game, from, dir, hit);
      p.scanAt = game.time + 0.055;
    }
  } else {
    p.reading = null;
    p.scanAt = 0;
  }
  const adsFov =
    p.weapon === 3 ? lensFov(settings.fov, p.zoom) : GEAR[p.weapon].adsFov;
  const targetFov = shot
    ? Math.min(settings.fov, 62)
    : focus
      ? lensFov(settings.fov, p.seatPower)
      : (settings.fov +
          (p.para
            ? 3 + 4 * p.canopyDive + 6 * p.canopyFold
            : p.ride?.chassis.jet && p.ride.sport
              ? 9
              : p.vehicle
                ? 3
                : p.sprint * 7)) *
          (1 - p.ads) +
        adsFov * p.ads * (p.weapon === 3 ? 1 : 1 - 0.105 * p.focus);
  // Roll and focal length only. Never feed a tremor back into look input,
  // the shot direction, a scoped zero or a passenger's tracking solution.
  if (kick) camera.rotation.z += 0.012 * p.shock.side * kick;
  camera.fov = damp(
    camera.fov,
    targetFov + kick * (p.ads > 0.2 ? 0.38 : p.ride ? 1.88 : 1.21),
    p.vehicle ? 13 : 34,
    dt,
  );
  camera.updateProjectionMatrix();
  audio.setListener(
    camera.position,
    shot ? shot.yaw : p.yaw,
    world.indoors(p),
    world.colliders,
    p,
    exterior,
  );
}
function coaxFire() {
  const v = p.ride;
  if (!fireAux(v)) return false;
  if (v.id === "orca") courseEvent(game, "coax");
  const spec = AUX[v.id],
    state = v.power.aux;
  const { origin, dir } = auxAim();
  const disc = sampleDisc(0, 1, 0);
  const jitter = spreadAux(v) * disc.r;
  v1.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
  v2.crossVectors(v1, dir).normalize();
  dir
    .addScaledVector(v1, Math.cos(disc.theta) * jitter)
    .addScaledVector(v2, Math.sin(disc.theta) * jitter)
    .normalize();
  p.invulnerable = 0;
  game.stats.shots++;
  game.rounds.push(mountRound(v, origin, dir, spec));
  p.lastShot = game.time;
  v.lastFired = game.time;
  p.report = v.report = { ...origin };
  p.recoilV += 0.092 + state.heat * 0.038;
  audio.gun("coax");
  if (state.lock) ui.message("机枪过热 · N 主炮 / COAX HOT · N MAIN", 1.35);
  input.queued = 0;
  return true;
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
  j.power.casts++;
  p.invulnerable = 0;
  const origin = eyeOf(p),
    dir = aimDirection();
  dir.x += (Math.random() - 0.5) * 0.012;
  dir.y += (Math.random() - 0.5) * 0.012;
  dir.normalize();
  game.rounds.push(mountRound(j, origin, dir, HMG));
  p.lastShot = game.time;
  j.lastFired = game.time;
  p.report = j.report = { ...origin };
  audio.gun("turret");
  p.recoilV += 0.4;
  input.queued = 0;
  return true;
}
function changeSeat() {
  const j = p.ride;
  j.crewSeat = 1 - j.crewSeat;
  j.autoLand = false;
  j.orbit = null;
  j.holdPosition = false;
  input.fire = input.aim = false;
  input.queued = 0;
  p.eye = stationHeight(j);
  audio.motion("cloth");
  audio.ui("select");
  ui.message(
    j.crewSeat
      ? "火控席 · AI 操驾　T 盘旋 / ORBIT　X 悬停 / HOLD"
      : "驾驶席 · AI 协同开火 / AI GUNNER",
    2.5,
  );
}
const sightBrake = new Set(["Space"]);
function updateVehicle(dt) {
  const j = p.ride,
    k = game.rainline.sight?.battery === j ? sightBrake : input.keys;
  if (j.chassis.air) {
    const turn = stepAir(
      j,
      k,
      dt,
      world.rain.value,
      game.time,
      game.bots,
      crewFocus(game),
    );
    if (!j.crewSeat) p.yaw += turn;
    j.sync();
  } else {
    if (j.chassis.walker) j.aimYaw = p.yaw;
    if (
      j.barrage &&
      (k.has("KeyW") || k.has("KeyS") || k.has("KeyA") || k.has("KeyD"))
    )
      cancelBattery(game, j);
    const { wall, impact, travel, turn } = stepRoad(
      j,
      k,
      dt,
      world.floorAt(j),
      world.rain.value,
      game.time,
    );
    if (j !== world.jeep && !j.chassis.combat) p.yaw += turn;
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
  if (k.has("KeyF") && !game.showcase) {
    const offset = j.yaw - p.yaw;
    p.yaw += damp(0, Math.atan2(Math.sin(offset), Math.cos(offset)), 9, dt);
  }
  clampView();
  p.x = j.x;
  p.z = j.z;
  p.y = j.y;
  p.eye = stationHeight(j);
  if (j.chassis.combat || withAux(j)) {
    j.aimYaw = p.yaw;
    j.aimPitch = p.pitch;
  }
  if (j === world.jeep) {
    j.turret.rotation.y = p.yaw - j.yaw;
    j.turret.rotation.x = p.pitch;
  }
}
function clampView() {
  p.pitch =
    p.ride === world.jeep
      ? clamp(p.pitch, -0.44, 0.71)
      : clamp(p.pitch, p.ride.chassis.air ? -1.42 : -1.08, 0.61);
}
function damageVehicle(
  j,
  amount,
  source,
  kind = "collision",
  cast = null,
  blastAt = null,
) {
  const loss = hullLoss(game, j, amount, source, kind, cast);
  if (!loss) return false;
  const lost = Math.min(j.health, loss);
  const origin = blastAt ?? cast?.origin ?? source;
  j.health -= lost;
  if (j === p.ride) {
    if (origin) ui.damage(Math.atan2(origin.x - p.x, p.z - origin.z));
    if (game.time - (j.lastDamage ?? -10) > 0.32) audio.impact("metal", j);
    p.land = Math.max(p.land, clamp(loss * 0.011, 0.12, 1.45));
    p.shock = shock(
      game.time,
      p.shock,
      clamp(loss / 128, 0.07, 0.95),
      origin
        ? (origin.x - j.x) * Math.cos(p.yaw) -
            (origin.z - j.z) * Math.sin(p.yaw)
        : 1,
    );
  }
  j.lastDamage = game.time;
  if (j.health > 0) {
    const fault = strikeSystem(game, j, source, kind, cast);
    if (j.ai && source && (kind === "rift" || cast)) {
      if (kind === "rift" && j.chassis.air && releaseFlares(game, j))
        audio.flares(j);
      const at = rallyScreen(
        game,
        j,
        cast?.origin ?? eyeOf(source),
        lost,
        cast,
      );
      if (at) audio.smoke(at);
    }
    if (source === p && j.ai && j.team < 0) {
      j.playerHit = game.time;
      confirmHit(false, false, "hull", lost, j);
    }
    if (fault && source === p) {
      game.stats.disruptions++;
      game.stats.score += 40;
      game.stats.support += 40;
      const label =
        fault === "drive" ? "动力干扰 / DRIVE HIT" : "供弹干扰 / FEED HIT";
      ui.score(label + "　+40", 1.6);
      trace?.mark(
        game.time,
        label,
        j,
        1,
        j.chassis.code,
        cast?.origin ?? p,
        "armor",
      );
    } else if (fault && j === p.ride) {
      ui.message(
        fault === "drive"
          ? "动力受损 · 寻找掩体 / DRIVE IMPAIRED"
          : "主炮回充减慢 / SLOW RECHARGE",
        1.8,
      );
      audio.comms("invalid");
    } else if (
      source === p &&
      j.ai &&
      j.team < 0 &&
      p.contact !== j &&
      !((cast?.rack || cast?.report) && game.rainline.sight) &&
      (kind === "rift" || kind === "siege")
    )
      ui.score(
        j.chassis.code +
          "　−" +
          Math.round(loss) +
          "　·　" +
          Math.ceil((100 * j.health) / j.chassis.health) +
          "%",
        1.25,
      );
    return true;
  }
  j.destroyed = true;
  j.power.fault = null;
  if (!j.dummy) wrecks.burst(j, game.time);
  j.group.visible = false;
  j.speed = 0;
  j.respawn = j.dummy ? 5 : j.chassis.combat ? 25 : 22;
  j.collider.disabled = true;
  j.returning = false;
  if (j.ai && j.team < 0 && (source === p || source?.crew)) {
    trace?.mark(
      game.time,
      "摧毁载具 / DESTROYED",
      j,
      1,
      j.chassis.code,
      source === p ? (cast?.origin ?? p) : null,
      "armor",
      1,
    );
    game.stats.vehicles++;
    const bonus = j.dummy ? 0 : j.chassis.combat ? 320 : 180;
    game.stats.score += bonus;
    ui.feedback.award({
      kind: j.chassis.air ? "air" : "vehicle",
      title: j.dummy
        ? "装甲靶击破 / ARMOR TARGET"
        : j.chassis.air
          ? "击落 / AIRCRAFT DOWN"
          : "摧毁载具 / VEHICLE DOWN",
      weapon: j.chassis.code,
      total: bonus,
      distance: strikeRange(origin, hullCenter(j)),
      note: source?.crew
        ? "协同 / CREW"
        : (cast?.ap || kind === "rift") && armorFace(j, origin) === "rear"
          ? "背袭 / REAR HIT"
          : "",
    });
    confirmHit(true, false, "vehicle", lost, j);
  }
  if (
    j.ai &&
    j.team < 0 &&
    !j.dummy &&
    source?.team === 1 &&
    !source.crew &&
    source !== p
  ) {
    const assist = alliedCredit(game, j, source);
    if (assist) {
      ui.score(assist.title + " +" + assist.points);
      trace?.mark(game.time, assist.title, j, 1, j.chassis.code);
      confirmHit(false, false, "assist");
    }
  }
  if (j.dummy) {
    if (kind === "rift" && source === p) courseEvent(game, "armor");
    const at = new T.Vector3(j.x, j.y + 1, j.z);
    fx.explosion(at);
    audio.explosion(at);
    return true;
  }
  if (p.ride === j) {
    p.invulnerable = 0;
    const weapon =
      kind === "rift"
        ? "裂甲 / RIFT"
        : cast?.ap
          ? cast.label
          : "载具爆炸 / VEHICLE BLAST";
    hitUnit(p, 150, source, weapon, false, origin ?? p);
  }
  explode(new T.Vector3(j.x, j.y + 1, j.z), source, 10, 110);
  return true;
}
function liftEvent(event, at) {
  if (event === "delivered") {
    ui.score(at.name + "　空运抵达 / AIRLIFT +60", 1.7);
    trace?.mark(
      game.time,
      "空运抵达 / AIRLIFT",
      at,
      1,
      at.name + " +60",
      null,
      "rescue",
    );
    return;
  }
  const issue = {
    height: "停稳，或升至 " + LIFT_HEIGHT + " m / PARK OR CLIMB",
    park: "降落停稳后接人 / LAND AND STOP",
    empty: "附近无可登机的队员 / NO PICKUP WITHIN " + PICKUP_RANGE + " m",
    blocked: "落点受阻，队员留舱 / BLOCKED · STILL ABOARD",
  }[event];
  if (issue) {
    if (p.ride === at) {
      ui.message(issue, 1.65);
      audio.comms("invalid");
    }
    return;
  }
  audio.airlift(event, at);
  if (event === "drop" || event === "ashore") {
    trace?.mark(
      game.time,
      event === "drop" ? "队员跳伞 / JUMP" : "队员离舱 / DISEMBARK",
      at,
      1,
      at.name,
    );
    return;
  }
  if (p.ride !== at) return;
  if (event === "release")
    ui.message(
      at.airlift.unloading === "air"
        ? "队员离机 / JUMP"
        : "后舱开启 / DISEMBARK",
      1.2,
    );
  if (event === "boarding")
    ui.message("队员正赶往后舱 · Z 取消 / BOARDING · Z CANCEL", 1.8);
  if (event === "boarded")
    ui.message("队员已登机 / ABOARD　" + at.airlift.count + " / 2", 1.3);
  if (event === "cancel") ui.message("接驳结束 / PICKUP ENDED", 1.1);
}
function board(j) {
  if (j.id === "orca") courseEvent(game, "board");
  prepareAirlift(game, j);
  j.crewSeat = 0;
  j.orbit = null;
  j.holdPosition = false;
  Object.assign(p, motionState(), {
    ride: j,
    mountYaw: null,
    shock: null,
    vehicle: true,
    meleeTime: 0,
    grenadeTime: 0,
    chase: j !== world.jeep,
    seatPower: 2,
    seatFocus: 0,
    sensor: null,
    crouched: false,
    vx: 0,
    vy: 0,
    vz: 0,
    land: 0,
    grounded: true,
    ads: 0,
    ...gunState(),
    reloadTime: 0,
    sprint: 0,
    inspect: 0,
    yaw: j.yaw,
    pitch: j.chassis.jet
      ? -0.24
      : j.chassis.air
        ? -0.12
        : j === world.jeep
          ? 0
          : -0.025,
    eye: stationHeight(j),
    x: j.x,
    y: j.y,
    z: j.z,
  });
  chase.reach = null;
  clearInput();
  audio.motion("cloth");
  ui.message(
    j.chassis.artillery
      ? "右键俯瞰 · WASD 移动落区 · 左键齐射 / RMB SIGHT · WASD MOVE · LMB FIRE"
      : j.chassis.walker
        ? "WASD 平移 · 空格锚定 · N 机枪 / STRAFE · SPACE BRACE · N COAX"
        : j.id === "marlin"
          ? game.teamSize <= 6
            ? "近距仅陆行 · G 合潮 / LAND ONLY · G PINCER"
            : "水面 W + ⇧ 起翼 · G 合潮 / W + SHIFT FOIL · G PINCER"
          : j.chassis.jet
            ? "空格起飞 · W/S 变速 · A/D 转弯 · R 返航 / SPACE TO LAUNCH"
            : j.id === "kite"
              ? "空格升空 · Z 换座 · N 机枪 / LIFT · Z SWAP · N COAX"
              : j.id === "orca"
                ? "左键崩雷 · N 机枪 · G 熔核 / LMB THUNDER · N COAX · G MELTDOWN"
                : j.airlift
                  ? "空格升空 · Z 接驳与伞降 / SPACE LIFT · Z SQUAD"
                  : j.chassis.tilt
                    ? "空格升空 · 高于 7 m 按 W + ⇧ 巡航 / SPACE LIFT · W + SHIFT CRUISE"
                    : j.chassis.air
                      ? "空格升空 · C 下降 · R 自动降落 / SPACE LIFT · C DOWN · R LAND"
                      : j.chassis.tracked
                        ? "N 机枪 · 停稳下车建立部署点 / N COAX · PARK & EXIT TO DEPLOY"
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
    openCanopy(p);
    trace?.mark(game.time, "离机 / BAIL OUT", p);
    j.returning = true;
    j.autoLand = false;
  } else {
    j.sport = false;
    j.brace = j.foil = 0;
    j.stepX = j.stepZ = j.stepTurn = 0;
    j.speed = j.steering = j.drift = 0;
    if (j.chassis.jet) {
      j.jetPhase = "parked";
      j.autoLand = j.jetTurn = false;
      j.vertical = j.altitude = 0;
      j.y = surfaceHeight(j.x, j.z);
      j.sync();
    }
  }
  j.crewSeat = 0;
  j.orbit = null;
  p.contact = null;
  clearInput();
  audio.engineSpeed(0, false);
  ui.message(
    flying ? "降落伞展开 · WASD 滑翔 / GLIDE · WASD" : "已下车 / DISMOUNTED",
    2,
  );
}
function findInteraction() {
  if (
    p.dead ||
    p.vehicle ||
    p.para ||
    p.vault ||
    p.dive ||
    p.fieldTime > 0.16 ||
    p.slide
  )
    return "";
  if (p.towing)
    return (
      "后拖 / DRAG　" +
      Math.max(0, PULL_SECONDS - p.rescuing.pullTime).toFixed(1) +
      " s　·　松 S 救援 / RELEASE S"
    );
  if (p.rescuing)
    return (
      "救援中 / REVIVING　" + Math.floor((p.aid / AID_SECONDS) * 100) + "%"
    );
  const prompt = linkPrompt(game);
  if (prompt) return prompt;
  const panel = reachablePanel(game, signalReachable);
  if (panel) {
    if (p.operating)
      return (
        panel.id +
        "　" +
        (panel.state === "armed" ? "修复 / CLEAR" : "入侵 / HACK") +
        "　" +
        Math.floor(p.work * 100) +
        "%"
      );
    if (p.using && game.time - p.lastDamage < 0.4)
      return "受击中断 · 保持按住 / INTERRUPTED";
    return panel.id + "　" + panelPrompt(panel, p.using === panel.id);
  }
  const ally = nearFallen(game, activeColliders());
  if (ally)
    return canPull(p, ally)
      ? "按住救援 / REVIVE　·　S 后拖 / DRAG"
      : "按住救援队友 / HOLD TO REVIVE";
  const mate = handoffTarget(game);
  if (mate)
    return {
      handoff: true,
      label:
        (game.signal.carrier === p
          ? "交出信标 / PASS TO "
          : "接过信标 / TAKE FROM ") + mate.name,
    };
  const gate = gateInReach(game);
  if (gate)
    return gate.open
      ? "关闭侧闸 / CLOSE GATE " + gate.code
      : "升起侧闸 / LIFT GATE " + gate.code;
  const ride = availableRide(game);
  if (ride) return "驾驶 / PILOT　" + ride.chassis.name;
  const drop = nearbyDrop();
  if (drop || world.supplies.some((s) => distance(p, s) < 3.8))
    return crateOffer(game, drop);
  return "";
}
function nearbyDrop() {
  return world.airdrop.drops.find(
    (item) => item.ready && distance(item, p) < 3.8,
  );
}
function interact() {
  if (
    p.dead ||
    p.para ||
    p.vault ||
    p.dive ||
    p.fieldTime > 0.16 ||
    p.slide ||
    p.meleeTime
  )
    return;
  if (p.vehicle) {
    leave();
    return;
  }
  const link = carriedLink(game);
  const panel =
    link && linkSite(game, link, p)
      ? link
      : reachablePanel(game, signalReachable);
  if (panel && !p.rescuing) {
    releaseTrigger(p);
    p.using = panel.id;
    p.reloadTime = input.queued = 0;
    input.aim = input.fire = false;
    audio.radio("select");
    return;
  }
  const down = nearFallen(game, activeColliders());
  if (down) {
    releaseTrigger(p);
    p.rescuing = down;
    p.aid = p.reloadTime = 0;
    input.aim = false;
    input.queued = 0;
    audio.motion("cloth");
    return;
  }
  const relay = handoff(game);
  if (relay) {
    const { taking, mate } = relay;
    const label = taking ? "接过信标 / RECEIVED" : "交出信标 / PASSED";
    trace?.mark(game.time, label, game.signal, 1, mate.name, null, "support");
    audio.motion(taking ? "takeCase" : "passCase");
    audio.comms("link");
    ui.message(
      taking
        ? "信标在手 · 返回蓝圈 / RETURN TO BLUE"
        : "掩护 / COVER　" + mate.name,
      1.8,
    );
    return;
  }
  const gate = gateInReach(game);
  if (gate) {
    if (toggleGate(game, gate)) {
      trace?.mark(
        game.time,
        gate.open ? "开闸 / OPEN" : "落闸 / CLOSE",
        gate,
        1,
        gate.code,
      );
      audio.gate(gate, gate.open);
      ui.message(
        gate.open
          ? "侧闸升起 / OPENING " + gate.code
          : "侧闸下降 / CLOSING " + gate.code,
        1.6,
      );
    } else ui.message("通道有人或载具 / GATE OBSTRUCTED", 1.3);
    return;
  }
  const j = availableRide(game);
  if (j) {
    board(j);
    return;
  }
  const drop = nearbyDrop();
  if (drop || world.supplies.some((s) => distance(p, s) < 3.8)) {
    const supplied = claimCrate(game, drop);
    if (!supplied) return;
    if (drop) {
      drop.hide();
      nav.refresh(drop.collider);
    }
    audio.motion("supply");
    ui.message(
      drop ? "空投已领取 · 手雷 × 3 / AIRDROP SECURED" : supplied + " ✓",
      2,
    );
  }
}

function perceive(bot) {
  const best = acquire(game, bot);
  if (best && game.mode === "skirmish")
    game.intel[teamKey(bot.team)] = {
      x: best.x,
      z: best.z,
      until: game.time + 6,
    };
  if ((game.grenades.length || game.rockets.length) && !bot.evade) {
    bot.evade = hazardEscape(game, bot);
    if (bot.evade) bot.navTime = 0;
  }
  return best;
}
function updateBots(dt) {
  if (game.order) {
    const before = game.order.kind;
    if (!trackOrder(game, dt)) clearOrder();
    else if (before === "stack" && game.order.kind === "clear") {
      audio.comms("order");
      ui.message("小队突入 / SQUAD MOVING IN", 1.55);
    } else if (
      game.order.kind === "stack" &&
      game.order.ready === game.order.count &&
      !game.order.calledIn
    ) {
      game.order.calledIn = true;
      audio.comms("order");
      ui.message("门侧就位 / IN POSITION", 1.25);
    }
  }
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
      if (!target.alive && game.course?.entry?.start !== null) {
        target.respawn -= dt;
        target.model.hinge.rotation.x = damp(
          target.model.hinge.rotation.x,
          Math.PI * 0.48,
          9,
          dt,
        );
        if (!game.course?.entry && target.respawn <= 0) {
          target.alive = true;
          target.health = trial ? 1 : 100;
          target.model.hinge.rotation.x = 0;
        }
      }
    }
    return;
  }
  planColumns(game);
  if (game.broadside) planRunners(game);
  findRescues(game);
  const prop = screenOrders(game);
  if (prop) releaseProp(prop);
  trimCoverFire(game);
  if (game.signal) planHandoff(game);
  const lane = firingLane(game);
  for (const bot of game.botTurns) {
    if (bot.passenger) continue;
    if (bot.insertion) {
      const leaping = !!bot.insertion.exit;
      if (descendMate(game, nav, bot, dt)) {
        audio.step(footReport(bot, "land"), true, bot);
        if (landed(game, bot)) liftEvent("delivered", bot);
      } else if (leaping && !bot.insertion.exit) liftEvent("drop", bot);
      bot.model.group.position.set(bot.x, bot.y, bot.z);
      bot.model.group.rotation.set(0, bot.yaw, 0);
      continue;
    }
    bot.flash = Math.max(0, bot.flash - dt);
    bot.model.muzzle.visible = bot.flash > 0;
    if (!bot.alive) {
      bot.sightHold = 0;
      bot.respawn -= dt;
      bot.fallTime += dt;
      if (bot.model.group.visible)
        bot.model.fall(
          bot,
          Math.min(1.35, bot.fallTime),
          camera,
          (p.rescuing === bot ? p.aid : bot.helper?.assistTime || 0) /
            AID_SECONDS,
        );
      if (bot.fallTime > 2.4 && !(aidEnabled(game) && canRevive(bot, bot.team)))
        bot.model.group.visible = false;
      if (bot.respawn <= 0) {
        if (bot.helper) releaseRescue(bot.helper);
        respawnBot(bot);
      }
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
    bot.pressure = Math.max(0, (bot.pressure || 0) - dt * 0.26);
    if (bot.evade && bot.evade.until <= game.time) {
      bot.evade = null;
      bot.navTime = 0;
    }
    if (bot.reloadTime > 0) {
      bot.reloadTime -= dt;
      if (bot.reloadTime <= 0) bot.mag = bot.gun.mag;
    }
    if (game.time - bot.lastDamage > 8)
      bot.health = Math.min(100, bot.health + dt * 6);
    const scanDue = bot.thinkTime <= 0;
    if (scanDue) {
      perceive(bot);
      bot.thinkTime =
        (bot.underFire || bot.pressure > 0.42 ? 0.15 : 0.24) +
        Math.random() * 0.14;
    } else trackContact(game, bot);
    const enemy = bot.target;
    const helped = tendSquad(game, bot, activeColliders(), dt);
    if (helped) {
      helped.model.group.visible = true;
      helped.model.reset();
      if (helped.team === 1 && distance(helped, p) < 21) audio.ui("select");
    }
    const covering = game.coverFire && coverDuty(game, bot, nav);
    if (
      !covering &&
      !bot.screenCast &&
      (scanDue || (bot.coverDest && bot.coverTime <= 0))
    )
      planManeuver(game, bot, nav);
    const action = bot.coverTime > 0 && bot.coverDest?.kind;
    const retreat = action === "shelter" || action === "break";
    const operating = bot.operating && !bot.evade && !retreat;
    const lull =
      action === "shelter" || (!enemy && game.time - bot.lastFired > 3);
    if (
      bot.reloadTime <= 0 &&
      !covering &&
      !bot.evade &&
      !bot.assisting &&
      !operating &&
      !bot.screenCast &&
      !rescuingPlayer(p, bot) &&
      !bot.arc &&
      (bot.mag <= 0 || (lowMagazine(bot) && lull))
    ) {
      bot.reloadTime = bot.gun.reload;
      bot.burst = 0;
    }
    if (
      (!covering || covering.move) &&
      (bot.navTime <= 0 || !bot.dest) &&
      botPathBudget > 0
    ) {
      const takeCover =
        bot.coverTime > 0 &&
        bot.coverDest &&
        !carries(game, bot) &&
        !bot.rampGoal;
      const goal =
        covering?.move ||
        (bot.evade
          ? { x: bot.evade.x, z: bot.evade.z, stop: 1 }
          : rescuingPlayer(p, bot)
            ? { x: p.x, z: p.z, stop: 1.8 }
            : bot.assisting
              ? { x: bot.assisting.x, z: bot.assisting.z, stop: 1.65 }
              : takeCover
                ? bot.coverDest
                : bot.rampGoal ||
                  (game.broadside && !following(game, bot)
                    ? broadsideGoal(game, bot)
                    : assignGoal(game, bot, nav)));
      botPathBudget--;
      const started = performance.now();
      routeTo(game, nav, bot, goal);
      navMilliseconds += performance.now() - started;
      bot.navTime = receiving(game, bot)
        ? 0.18
        : following(game, bot) && game.order.kind === "follow"
          ? 0.36 + Math.random() * 0.16
          : (game.signal || game.escort || game.salvage || game.broadside
              ? 0.64
              : 1.26) +
            Math.random() * 0.51;
      if (game.sappers && !covering && !takeCover) approachDoor(game, nav, bot);
    }
    let next = bot.path[0];
    if (next && distance(bot, next) < 0.127) {
      bot.path.shift();
      next = bot.path[0];
    }
    const kit = game.sappers?.[bot.team];
    const task = kit?.task?.operator === bot ? kit.task : null;
    const planting = task && distance(bot, task.at) <= 0.5;
    const oldX = bot.x,
      oldZ = bot.z;
    const meet = meeting(game, bot);
    if (
      !planting &&
      !operating &&
      !bot.screenCast &&
      (!covering || covering.move)
    )
      walkRoute(game, bot, next, activeColliders(), dt, meet);
    else bot.strideX = bot.strideZ = 0;
    if (!p.dead && (!operating || p.vehicle) && Math.abs(p.y - bot.y) < 2)
      yieldToPlayer(
        bot,
        p,
        p.ride || world.jeep,
        activeColliders(p.vehicle),
        dt,
      );
    const travelled = Math.hypot(bot.x - oldX, bot.z - oldZ);
    const moving = travelled > 0.000001;
    const helping = bot.assistTime > 0 || (rescuingPlayer(p, bot) && p.aid > 0);
    const onDoor =
      game.order?.panel != null && bot.dest?.doorPost && following(game, bot);
    const crouching =
      !covering &&
      (helping ||
        operating ||
        planting ||
        (onDoor && !moving && bot.id === 1) ||
        (!moving && (retreat || action === "support" || bot.pressure > 0.42)) ||
        (!moving && enemy && (bot.underFire > 0 || bot.gun.id === "dmr")));
    const crossing = !covering && lowCrossing(game, bot, lane);
    const depth = helping || retreat || operating || crossing ? 0.49 : 0.31;
    bot.duck = damp(
      bot.duck,
      crouching || crossing ? depth : 0,
      crossing ? 14 : 10,
      dt,
    );
    if (moving) {
      bot.motionX = (bot.x - oldX) / travelled;
      bot.motionZ = (bot.z - oldZ) / travelled;
      const step = Math.floor(bot.walk / stepLength);
      bot.walk += travelled;
      if (Math.floor(bot.walk / stepLength) !== step && bot.duck < 0.2) {
        const run = travelled > dt * 5.4;
        const floor = footReport(bot, run ? "run" : "step");
        if (distance(bot, p) < 19) audio.step(floor, run, bot);
      }
    }
    if (game.broadside && scanDue)
      bot.relayAim = linkThreat(game, bot, eyeOf(bot));
    const watch = meet
      ? p
      : planting
        ? task.item
        : covering
          ? covering.point
          : operating
            ? (bot.panelJob?.q || bot.post || world.points[game.stage])?.panel
            : helping
              ? bot.assisting || p
              : bot.screenCast ||
                bot.relayAim ||
                watchPoint(game, bot, moving ? next : null);
    const scan =
      ((bot.slot ?? bot.role % 4) - 1.5) * 0.44 +
      Math.sin(game.time * 0.91 + bot.id) * 0.52;
    const desiredYaw = watch
      ? Math.atan2(bot.x - watch.x, bot.z - watch.z)
      : onDoor
        ? doorBearing(game.order, bot, game.time)
        : (game.order?.kind === "guard" && following(game, bot)
            ? game.order.heading
            : patrolBearing(game, bot)) + scan;
    const turn = desiredYaw - bot.yaw;
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    bot.yaw += delta * Math.min(1, dt * 9);
    bot.y = surfaceHeight(bot.x, bot.z);
    bot.model.group.position.set(bot.x, bot.y, bot.z);
    bot.model.group.rotation.set(0, bot.yaw, 0);
    bot.moving = moving;
    if (!moving) bot.strideX = bot.strideZ = 0;
    stepStance(bot, dt, helping || !!planting, !!covering, meet);
    if (planting) continue;
    if (covering) {
      const fire = coverVolley(game, bot, covering, moving, delta, dt);
      if (fire) fireInfantry(bot, eyeOf(bot), fire.to, fire.rhythm, dt, true);
      continue;
    }
    if (
      bot.screenCast ||
      meet ||
      operating ||
      retreat ||
      (moving && action === "bound") ||
      bot.pressure > 0.68
    ) {
      bot.sightHold = bot.arc = 0;
      continue;
    }
    if (bot.relayAim && !helping && !bot.evade) {
      bot.arc = bot.sightHold = 0;
      if (
        bot.reaction > 0 ||
        bot.mag <= 0 ||
        bot.shotTime > 0 ||
        bot.burstPause > 0 ||
        bot.reloadTime > 0 ||
        Math.abs(delta) > 0.18
      )
        continue;
      const from = eyeOf(bot);
      const at = linkThreat(game, bot, from);
      if (!at || obstructed(game, bot, null, from, at)) {
        bot.relayAim = null;
        continue;
      }
      at.y += 0.24;
      fireInfantry(bot, from, at, volley(game, bot, at, moving), dt);
      continue;
    }
    if (enemy?.chassis && bot.specialist && game.time >= bot.arcAt) {
      bot.sightHold = 0;
      if (
        helping ||
        bot.evade ||
        Math.abs(delta) > 0.5 ||
        !visible(game, bot, enemy)
      )
        bot.arc = 0;
      else if (obstructed(game, bot, enemy)) {
        bot.arc = 0;
        sidestep(game, bot, enemy, nav);
      } else if (pendingArc(game, bot, enemy, dt)) arcStrike(bot, enemy);
      continue;
    }
    if (
      helping ||
      bot.evade ||
      !enemy ||
      Math.abs(delta) >= (bot.gun.id === "dmr" ? 0.14 : 0.47) ||
      (enemy.chassis && heavyHull(enemy)) ||
      bot.reaction > 0 ||
      bot.shotTime > 0 ||
      bot.burstPause > 0 ||
      bot.reloadTime > 0 ||
      bot.mag <= 0
    ) {
      bot.sightHold = 0;
      continue;
    }
    // Check crossing allies at each observation during the optic warning.
    // Every actual shot, including the first after smoke, gets a fresh ray.
    const observe = !bot.sightHold || bot.recalled?.time === game.time;
    const ready = readySight(bot, enemy, moving, dt);
    if (!ready && (!observe || !bot.sightHold)) continue;
    if (!visible(game, bot, enemy)) {
      bot.sightHold = 0;
      continue;
    }
    if (obstructed(game, bot, enemy)) {
      bot.sightHold = 0;
      bot.shotTime = 0.24;
      sidestep(game, bot, enemy, nav);
      continue;
    }
    if (!ready) continue;
    const from = eyeOf(bot);
    fireInfantry(
      bot,
      from,
      predictedPoint(game, bot, from, eyeOf(enemy)),
      volley(game, bot, enemy, moving),
      dt,
    );
  }
}

// Both directed and autonomous bursts draw from the same magazine, use the
// same projectile simulation, and credit hits to the actual shooter.
function fireInfantry(bot, from, to, rhythm, dt, covering = false) {
  const gun = rhythm.gun,
    dir = new T.Vector3(
      to.x - from.x,
      to.y - from.y - (covering ? 0 : 0.24),
      to.z - from.z,
    ).normalize(),
    spread = rhythm.spread;
  dir.x += (Math.random() - 0.5) * spread * 2;
  dir.y += (Math.random() - 0.5) * spread * 1.35;
  dir.z += (Math.random() - 0.5) * spread * 2;
  dir.normalize();
  const round = infantryRound(from, dir, gun, bot);
  if (covering) round.covering = true;
  game.rounds.push(round);
  bot.mag--;
  bot.sightHold = 0;
  // Preserve sub-tick cadence within a burst without storing idle time.
  bot.shotTime =
    rhythm.interval + (bot.burst ? Math.max(-dt, bot.shotTime) : 0);
  bot.lastFired = game.time;
  bot.report = { x: bot.x, y: bot.y + 1.3, z: bot.z, hushed: false };
  bot.flash = Math.min(0.06, rhythm.interval * 0.52);
  audio.gun(gun.sound, from, bot.mag);
  bot.burst++;
  if (bot.burst >= rhythm.count) {
    bot.burst = 0;
    bot.burstPause = rhythm.pause + Math.random() * 0.61;
  }
}
function signalReachable(unit, s) {
  if (s.state) {
    // Stop just outside the nearest face of the solid terminal. Its own
    // casing must not count as a wall between the technician and controls.
    const eye = eyeOf(unit),
      dx = eye.x - s.x,
      dz = eye.z - s.z;
    const u = 1 / Math.max(1, Math.abs(dx) / 0.49, Math.abs(dz) / 0.41);
    return (
      Math.abs(unit.y - s.y) < 1.4 &&
      lineOfSight(
        eye,
        { x: s.x + dx * u, y: s.y + 1.1, z: s.z + dz * u },
        activeColliders(),
      )
    );
  }
  const floor = s === game.signal ? surfaceHeight(s.x, s.z) : (s.y ?? 0);
  return (
    Math.abs(unit.y - floor) < 1.4 &&
    lineOfSight(
      eyeOf(unit),
      { x: s.x, y: floor + 0.52, z: s.z },
      activeColliders(),
    )
  );
}
function terminalEvents(event) {
  const a = game.blackout;
  for (const q of world.points)
    if (q.panel.state === "armed") audio.countdown(q.panel, q.panel.left);
  if (!a.events.length) return;
  let report = null;
  for (const e of a.events) {
    const { kind, id, at, team, personal, points } = e;
    const title =
      kind === "arm"
        ? "入侵成功 / HACKED"
        : kind === "clear"
          ? "电路恢复 / RESTORED"
          : "电源切断 / OFFLINE";
    trace?.mark(
      game.time,
      title,
      at,
      team,
      id,
      null,
      points ? "objective" : kind === "arm" ? "post" : "turn",
      points,
    );
    if (kind === "cut") {
      const spark = new T.Vector3(at.x, at.y + 1.3, at.z);
      fx.impact(spark, new T.Vector3(0, 0.75, 0), "metal", false);
      audio.blackout(spark);
      if (game.order?.label === id) clearOrder();
      if (p.ride?.orbit?.label === id) p.ride.orbit = null;
    }
    if (points) ui.score(title + " +" + points, 1.5);
    if (
      !report ||
      personal ||
      (!report.personal && distance(at, p) < distance(report.at, p))
    )
      report = e;
  }
  if (!event || event.type === "overtime") planColumns(game, true);
  const { id, kind, team } = report;
  if (kind === "arm") {
    audio.radio("arm");
    audio.dispatch(team === 1 ? "linked" : "defend");
    ui.message(
      id +
        (team === 1 ? " 终端已入侵 · 守住 " : " 遭入侵 · 徒步按住 E 修复　") +
        CUT_SECONDS +
        " s",
      2.6,
    );
  } else if (kind === "clear") {
    audio.radio("clear");
    if (team === 1) audio.dispatch("cleared");
    ui.message(
      id +
        (team === 1
          ? " 入侵已排除 / RESTORED"
          : " 电路已恢复 · 重新入侵 / RETRY"),
      2.2,
    );
  } else ui.message(id + " 已断电 / OFFLINE", 2);
}
function hitLink(collider, amount, side, actor) {
  const q = game.broadside.lanes.find((t) => t.id === collider.uplink);
  const lost = damageLink(game, q, amount, side, actor);
  if (lost && actor === p) confirmHit(!q.health, false, "hull", lost, q);
  return !!lost;
}
function splashLinks(pos, radius, damage, side, actor) {
  const lost = blastLinks(game, pos, radius, damage, side, actor);
  if (lost && actor === p) confirmHit(false, false, "hull", lost);
}
const linkCalls = {
  take: "拾取火控器 / PICKUP",
  drop: "火控器掉落 / DROPPED",
  arm: "火控器架设 / LINK ONLINE",
  cut: "火控器击毁 / LINK DENIED",
  launch: "导弹离舰 / LAUNCH",
  impact: "旗舰命中 / SHIP HIT",
  cover: "掩护发射 / COVER",
};
function broadsideEvents() {
  const { lanes, events } = game.broadside;
  for (const q of lanes) if (q.phase === "link") audio.countdown(q, q.left);
  if (!events.length) return;
  for (const e of events) {
    const { kind, team, player, id, lane } = e;
    const here = lane === game.axis || distance(e, p) < 70;
    const at = kind === "impact" ? salvoPoint(team, lane, 1) : e;
    if (linkCalls[kind] && (player || !["take", "drop"].includes(kind)))
      trace?.mark(
        game.time,
        linkCalls[kind],
        at,
        kind === "cut" ? -team : team,
        id,
        player && kind === "cut" ? p : null,
        player ? "objective" : "post",
      );
    if (kind === "take" && player) {
      audio.field("collect");
      ui.message(
        "火控器在手 · 越过北线，露天长按 E / CROSS NORTH · HOLD E OUTDOORS",
        3.1,
      );
    } else if (kind === "arm") {
      if (player) ui.score("火控器架设 / LINK ONLINE +125");
      if (here || player) {
        audio.field("deposit");
        ui.message(
          id +
            (team > 0
              ? " · 保护蓝色天线 / DEFEND LINK"
              : " · 开火击毁红色天线 / SHOOT RED LINK"),
          2.3,
        );
      }
    } else if (kind === "cut") {
      const center = new T.Vector3(e.x, e.y + 0.9, e.z);
      fx.blastFront(center, 0.65, false, true);
      audio.resonance(center, 4);
      if (player) ui.score("阻止发射 / DENIED +225");
      if (here || player)
        ui.message(
          id +
            (team > 0
              ? " · 我方天线失联 / LINK LOST"
              : " · 已拦截敌方发射 / LAUNCH DENIED"),
          1.85,
        );
    } else if (kind === "launch") {
      if (player) ui.score("制导成功 / MISSILE AWAY +375");
      const from = salvoPoint(team, lane, 0);
      fx.blastFront(new T.Vector3(from.x, from.y, from.z), 1.1, false, true);
      audio.naval("launch", from, team, lane);
    } else if (kind === "impact") {
      const center = new T.Vector3(at.x, at.y, at.z);
      fx.explosion(center);
      fx.blastFront(center, 2.4, false, true);
      audio.naval("impact", center, team, lane);
      concuss(center, 30, 0.7);
    } else if (kind === "cover") ui.score("掩护发射 / ESCORT +125");
  }
  events.length = 0;
}
function updateObjectives(dt) {
  const uploading = game.signal?.uplink;
  const falling = game.signal && inbound(game.signal);
  const assists = game.stats.assists;
  const deliveries = game.stats.deliveries;
  const event = tickRound(game, dt, signalReachable);
  if (game.signal) {
    if (falling && !game.signal.delay) {
      const { x, z } = game.signal;
      audio.touchdown({ x, y: surfaceHeight(x, z), z });
      trace?.mark(game.time, "信标落地 / LANDED", game.signal, 0);
    }
    if (!uploading && game.signal.uplink && !p.dead)
      audio.comms(game.signal.side === 1 ? "link" : "lost");
    if (game.stats.deliveries > deliveries)
      ui.score("亲自送达 / UPLINK +" + DELIVERY_BONUS);
    else if (game.stats.assists > assists)
      ui.score(
        (game.signal.relayScored
          ? "接力送达 / RELAY +"
          : "护送成功 / ESCORT +") + RELAY_BONUS,
      );
  }
  if (game.broadside) broadsideEvents();
  if (
    !game.lowCall &&
    game.mode === "conquest" &&
    game.tickets.blue > 0 &&
    game.tickets.blue <= game.bank * 0.1 &&
    !event?.winner
  ) {
    game.lowCall = true;
    audio.dispatch("low");
  }
  if (game.blackout) terminalEvents(event);
  if (game.escort) {
    for (const { point: q, team } of game.escort.links) {
      const r = q.relay;
      if (team) {
        trace?.mark(
          game.time,
          "中继供能 / RELAY ONLINE",
          r,
          team,
          q.id,
          null,
          r.present && team === 1 ? "objective" : "post",
        );
        if (r.present) ui.score("接通中继 / LINKED +100");
      }
      // Only the local lane needs a live radio call, even if three relays
      // switch in one tick. Remote connections still appear on the map.
      if (!p.dead && (r.present || (team && distance(p, q) < 55))) {
        audio.comms(team === 1 ? "powered" : team === -1 ? "lost" : "link");
        if (team && !r.present)
          ui.message(
            q.id +
              (team > 0
                ? " · 我方供能 / ALLIED BOOST"
                : " · 敌方供能 / RIVAL BOOST"),
            1.9,
          );
      }
    }
    for (const order of [game.order, p.ride?.orbit]) {
      if (!order?.label) continue;
      const q = game.escort.lanes.find((q) => q.id === order.label);
      if (!q || q.locked) {
        if (order === game.order) clearOrder();
        else p.ride.orbit = null;
      } else {
        order.x = q.x;
        order.z = q.z;
      }
    }
  }
  if (!event) return;
  trace?.objective(game, event);
  if (!("winner" in event)) {
    const call = reportFor(game, event);
    if (call) audio.dispatch(call);
  }
  if (event.type === "deposit") {
    ui.score("黑匣入库 / BANKED ×" + event.count + " +" + 150 * event.count);
    audio.field("deposit");
  } else if (event.type === "dock") {
    audio.field("dock");
    if (event.sprint)
      ui.message(
        "1 : 1　决胜航标 · 先累计推进 " +
          SPRINT_METRES +
          " m 或送达 / SPRINT OR DOCK",
        5,
      );
    else
      ui.message(
        event.point.id +
          (event.team === 1
            ? " 送达，转向下一航标 / DELIVERED"
            : " 失守，支援其他航标 / LOST"),
        2.6,
      );
    if (event.team === 1 && event.present) ui.score("护航完成 / ESCORT +250");
    planColumns(game, true);
  }
  if ("winner" in event) {
    endMatch(event);
    return;
  }
  const { type, team, point, present } = event;
  if (
    world.chime &&
    (type === "capture" || type === "advance") &&
    point?.id === (game.teamSize > 6 ? "D" : "B")
  )
    audio.toll(world.chime);
  if (type === "dock" || type === "deposit") return;
  if (type === "escort") {
    ui.score("推进 10 m / ESCORT +40", 1.25);
    return;
  }
  if (type === "collect") {
    audio.field("collect");
    ui.message(
      "拾取黑匣 ×" + event.count + " · 返回蓝色回收站 / RETURN TO BLUE",
      2,
    );
    return;
  }
  const friendly = team === 1;
  if (type === "capture") {
    if (friendly) {
      ui.message(point.id + " " + point.name + " 已控制 / OBJECTIVE SECURED");
      audio.ui("capture");
      if (present) ui.score("据点占领 / CAPTURE +250");
    } else
      ui.message(
        point.id +
          " " +
          point.name +
          (game.front && game.attack === 1
            ? " 敌军夺回 / RETAKEN"
            : " 已失守 / OBJECTIVE LOST"),
      );
    return;
  }
  audio.ui("capture");
  if (type === "overtime") {
    ui.message(
      game.blackout
        ? game.attack === 1
          ? "加时 · 掩护最后一次入侵 / FINAL HACK"
          : "加时 · 保卫电网 / HOLD THE GRID"
        : game.front
          ? game.attack === 1
            ? "最后攻势 · 保持两点 / LAST PUSH"
            : "加时 · 阻止夺点 / OVERTIME"
          : game.mode === "breakthrough"
            ? "最后推进 · 不要离开据点 / LAST PUSH"
            : "加时 / OVERTIME",
      2.6,
    );
    return;
  }
  if (type === "advance") {
    if (p.ride?.orbit?.label) p.ride.orbit = null;
    if (game.front) {
      audio.lineChange(game.attack === 1);
      // Retask the field, never respawn it. Orders for the previous
      // objective expire, while a manual rally in transit is preserved.
      if (game.order?.label) clearOrder();
      planColumns(game, true);
      const q = linePoint(game, game.axis);
      const dist = Math.round(distance(p, q));
      ui.message(
        (game.attack === 1 ? "防线突破 · 向前推进" : "防线失守 · 回防") +
          "　" +
          q.id +
          " " +
          q.name +
          "　" +
          dist +
          " m　+" +
          FRONT_BONUS +
          " s",
        4.6,
      );
      return;
    }
    clearOrder();
    resetPaths();
    ui.message(frontBriefing() + "　+" + FRONT_BONUS + " s", 4.2);
    return;
  }
  if (game.columns) planColumns(game, true);
  else resetPaths();
  if (type === "pickup") {
    ui.message(
      carries(game, p)
        ? "返回蓝圈 · E 交给队友 / RETURN OR PASS [E]"
        : friendly
          ? "护送我方信标 / ESCORT THE COURIER"
          : p.vehicle || game.rainline.sight || plotter.open
            ? "拦截敌方信标 / INTERCEPT THE COURIER"
            : "按住 T 选右侧截击 / HOLD T → CUTOFF",
    );
  } else if (type === "drop") ui.message("信标掉落 / BEACON DROPPED");
  else if (type === "return") ui.message("信标已回到中心 / BEACON RESET");
  else if (type === "delivery") {
    audio.comms(friendly ? "powered" : "lost");
    ui.message(
      friendly
        ? "联军传输完成 / ALLIED UPLINK +1"
        : "敌方传输完成 / HOSTILE UPLINK +1",
    );
  }
}
function updateGrenades(dt) {
  for (let i = game.grenades.length - 1; i >= 0; i--) {
    const g = game.grenades[i];
    const hit = stepThrow(g, activeColliders(), dt);
    if (g.fuse <= 0) {
      if (g.smoke) {
        if (releaseSmoke(game, g.at, g.source !== p)) {
          audio.smoke(g.at);
          if (g.source === p) {
            courseEvent(game, "smoke");
            trace?.mark(
              game.time,
              "烟幕展开 / SMOKE",
              g.at,
              1,
              "",
              null,
              "support",
            );
          }
        }
      } else
        explode(
          g.at.clone(),
          g.source,
          10,
          125,
          g.counter ? "击回 / RETURN" : "手雷 / FRAG",
        );
      scene.remove(g.mesh);
      game.grenades.splice(i, 1);
      continue;
    }
    if (hit)
      audio.bounce(
        hit.ground ? world.floorAt(g.at) : hit.surface || "metal",
        g.at,
        g.bounces,
      );
    if (!g.atRest) {
      g.mesh.rotation.x += Math.hypot(g.v.x, g.v.y, g.v.z) * dt;
      g.mesh.rotation.z += dt * 4;
    }
  }
}
function damageCrate(item, amount, origin, height) {
  const broken = world.hitCargo(item, amount, height);
  if (!broken) return;
  if (item.collider.disabled) refreshBreach(item.collider);
  fx.breakCrate(broken, origin, world.colliders);
  audio.breakWood(broken);
}
function damageBarrel(item, amount, source) {
  if (item.exploded) return;
  item.health -= amount;
  if (item.health <= 0) {
    item.exploded = true;
    world.breakCover(item);
    nav.refresh(item.collider);
    explode(new T.Vector3(item.x, 0.8, item.z), source, 9, 105);
  }
}
function playOpening(report) {
  const at = new T.Vector3().copy(report);
  fx.blastFront(at, 0.7, false, true);
  audio.wedge("open", at);
  concuss(at, 4, 0.38);
}
function operateWedge() {
  const item = game.wedge.placed?.item;
  const result = useWedge(game, eyeOf(p), aimDirection(), refreshBreach);
  hudClock = 1 / 30;
  if (result === "plant") {
    releaseTrigger(p);
    input.queued = 0;
    input.aim = input.fire = false;
    p.inspect = 0;
    audio.wedge("plant", game.wedge.placed.at);
    if (game.course?.entry && entrySeal(game.wedge.placed.item))
      courseEvent(game, "plant");
  } else if (result === "open") {
    const at = game.wedge.report;
    audio.wedge("switch");
    playOpening(at);
    if (game.course?.entry && entrySeal(item)) startEntry(game);
    trace?.mark(game.time, "破门 / BREACH", at, 1);
    ui.score("通路已开 / BREACHED", 1.25);
  } else if (result === "recycle") {
    ui.message(
      "破门楔 / WEDGE · " + Math.ceil(game.wedge.ready - game.time) + " s",
      1,
    );
  } else if (result === "aim") {
    ui.message(
      "靠近并瞄准黄叉、矮路障或沙袋 / AIM AT BREAKABLE COVER · 2.4 m",
      1.8,
    );
  } else if (result === "ground") {
    ui.message("请在地面安装 / PLANT ON FOOT", 1.3);
  } else if (
    result === "arming" ||
    (result === "busy" && p.fieldTime && game.wedge.placed)
  ) {
    ui.message("等待绿灯 / WAIT FOR GREEN", 0.55);
  }
}
function refreshBreach(wall) {
  nav.refresh(wall);
  trace?.openCover(game, wall);
  const at = { x: (wall.minX + wall.maxX) / 2, z: (wall.minZ + wall.maxZ) / 2 };
  for (const bot of game.bots)
    if (distance(bot, at) < 36) {
      bot.navTime = 0;
      bot.routeUntil = 0;
    }
}
function lostPost(at, line = false) {
  const text = line ? "前哨撤收 / POST WITHDRAWN" : "前哨失效 / POST LOST";
  trace?.mark(game.time, text, at, -1);
  ui.message(text, 1.5);
}
function damageProp(wall, amount, from, source) {
  if (wall?.crate) damageCrate(wall.crate, amount, from);
  if (wall?.barrel) damageBarrel(wall.barrel, amount, source);
}
function breach(pos, strength, radius, cast, wall) {
  const highExplosive = cast && !cast.special && GUNS[cast.v.id];
  const props = highExplosive
    ? blastProps(world.colliders, pos, strength, radius)
    : null;
  if (exposedPost(game, pos, strength, radius)) {
    lostPost(game.field.station);
    game.field.station = null;
  }
  const count = world.breach(pos, strength, radius, refreshBreach);
  if (count) audio.breach(pos, count);
  if (props) {
    for (const { collider, amount } of props)
      damageProp(
        collider,
        collider === wall?.collider ? strength : amount,
        pos,
        cast.actor,
      );
  } else if (cast)
    damageProp(wall?.collider, strength, cast.origin, cast.actor);
  return count;
}
function breaker(at) {
  const pos = new T.Vector3().copy(at);
  fx.blastFront(pos, 1.23, false, true);
  fx.ripple(pos, 9, 0.63, 0xffcf8d, 0.56);
  audio.resonance(pos, 9);
  concuss(at, 9, 0.65);
  return breach(at, 284, 16);
}
function concuss(pos, radius, strength) {
  if (p.dead) return;
  const eye = eyeOf(p),
    dx = pos.x - eye.x,
    dz = pos.z - eye.z;
  const range = Math.hypot(dx, dz, pos.y - eye.y),
    reach = radius * 2.5 + 6;
  if (range > reach) return;
  const occlusion = lineOfSight(eye, pos, world.colliders) ? 1 : 0.19;
  const weight = strength * occlusion * (1 - range / reach);
  p.shock = shock(
    game.time,
    p.shock,
    weight,
    dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw),
  );
}
function explode(pos, source, radius, damage, weapon = "爆炸 / BLAST") {
  fx.explosion(pos);
  audio.explosion(pos);
  const from = {
    x: pos.x,
    y: Math.max(surfaceHeight(pos.x, pos.z) + 0.21, pos.y + 0.035),
    z: pos.z,
  };
  const props = blastProps(world.colliders, from, damage, radius, 2.38);
  if (game.broadside)
    splashLinks(
      from,
      radius,
      damage * 2.4,
      source === p ? 1 : source?.team,
      source,
    );
  const hulls = [];
  for (const j of world.fleet) {
    if (!j.enabled || j.destroyed) continue;
    const at = hullCenter(j),
      d = Math.hypot(at.x - pos.x, at.y - pos.y, at.z - pos.z);
    if (d < radius && lineOfSight(from, at, j.obstacles))
      hulls.push({ j, amount: damage * (1 - d / radius) });
  }
  for (const unit of [...units(), p]) {
    if (
      (unit !== p && !unit.alive) ||
      (unit === p && (p.dead || p.ride || isRange(game.mode)))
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
    if (d > radius * 1.52) continue;
    const fraction = exposure(from, unit, world.obstacles);
    if (!fraction) continue;
    if (!unit.training && !(unit === p && p.invulnerable > 0))
      applyPressure(
        game,
        unit,
        (0.86 - (d / radius) * 0.27) * Math.sqrt(fraction),
        source === p,
      );
    if (d > radius) continue;
    hitUnit(
      unit,
      damage * fraction * (1 - d / radius) * (unit === source ? 0.75 : 1),
      source,
      weapon,
      false,
      unit === p ? pos : null,
    );
  }
  concuss(pos, radius, Math.min(1, damage / 105));
  breach(pos, damage, radius);
  for (const { collider, amount } of props)
    damageProp(collider, amount, pos, source);
  for (const { j, amount } of hulls)
    damageVehicle(j, amount, source, "blast", null, pos);
}
function updateWorldState(dt) {
  for (const gate of world.gates) {
    if (!gate.moving) continue;
    const reopened = gateStep(game, gate, dt, (wall) => {
      nav.refresh(wall);
      for (const bot of game.bots)
        if (distance(bot, gate) < 30) bot.navTime = 0;
    });
    if (reopened) {
      audio.gate(gate, true);
      ui.message("通道受阻 · 侧闸重开 / GATE REOPENING", 1.6);
    }
  }
  const j = world.jeep;
  j.cooldown = Math.max(0, j.cooldown - dt);
  j.heat = Math.max(0, j.heat - dt * (j.overheated ? 0.18 : 0.12));
  if (j.heat < 0.2) j.overheated = false;
  j.flashTime = Math.max(0, j.flashTime - dt);
  j.flash.visible = j.flashTime > 0;
  for (const vehicle of world.fleet) {
    if (!vehicle.enabled) continue;
    if (vehicle.ai) convoyStep(game, vehicle, dt, respawnBot);
    if (vehicle.ai && reactToCharge(game, vehicle)) audio.flares(vehicle);
    if (vehicle.airlift) stepAirlift(game, nav, vehicle, dt, liftEvent);
    vehicle.horn = Math.max(0, vehicle.horn - dt);
    vehicle.impactLock = Math.max(0, vehicle.impactLock - dt);
    if (vehicle.destroyed) {
      vehicle.respawn -= dt;
      if (vehicle.respawn <= 0 && canRespawn(game, vehicle)) {
        vehicle.reset();
        resetHullCombat(vehicle);
      }
    } else if (!vehicle.ai && p.ride !== vehicle) {
      if (vehicle.returning) {
        stepAir(vehicle, input.keys, dt, world.rain.value, game.time, [
          p,
          ...game.bots,
        ]);
        vehicle.sync();
      } else if (vehicle.afloat) {
        vehicle.braking = false;
        vehicle.rpm = Math.max(0, vehicle.rpm - dt * 0.42);
        suspension(
          vehicle,
          vehicle.x,
          vehicle.z,
          vehicle.speed,
          1,
          dt,
          game.time,
          world.rain.value,
        );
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
  pulses.step(dt);
  const pulse = fieldStep(game, GEAR);
  if (pulse?.lost) lostPost(pulse.at, pulse.lost === "line");
  else if (pulse) {
    if (
      distance(game.field.station, p) < 18 &&
      (pulse.count || pulse.cue === "scan")
    )
      audio.field(pulse.cue);
    if (pulse.score) ui.score("战地支援 / SUPPORT +" + pulse.score, 1.5);
  }
  if (!isRange(game.mode)) world.airdrop.step(game, nav, audio);
  const call = radioStep(game, dt, breaker);
  if (call === "arrive") {
    const f = game.radio.flight;
    audio.radio("arrive");
    audio.dispatch(f.kind === "screen" ? "smoke" : "supply");
    if (f.kind === "screen")
      audio.smoke(f.sites[Math.floor(f.sites.length / 2)]);
    ui.message(
      f.kind === "screen"
        ? "烟幕已展开 / SCREEN DEPLOYED"
        : "补给机抵达 · 靠近补给 / SUPPLY ON STATION",
      2.1,
    );
  } else if (call === "breached") {
    const f = game.radio.flight;
    audio.radio("arrive");
    const line = f.cleared
      ? "障碍清除 / CLEARED ×" + f.cleared
      : "压制结束 / PASS COMPLETE";
    ui.message(line, 1.8);
    trace?.mark(game.time, line, f, 1, "", null, "support", 2);
  } else if (call === "supplied") {
    audio.motion("supply");
    ui.message("空中补给 / RESUPPLIED", 1.15);
  }
  world.tracks.update(game.time, p.vehicle && !p.ride.chassis.air);
  if (supportStep(game, dt, GEAR)) ui.message("补给完成 / RESUPPLIED", 1.8);
  fx.vehicle(p.ride || j, dt, world.rain.value > 0.25, world.fleet, p);
  audio.engineSpeed(p.ride?.speed || 0, p.vehicle, p.ride);
  const jet = game.radio?.flight?.jet;
  audio.convoy(jet ? world.fleet.concat(jet) : world.fleet);
  game.interaction = findInteraction();
}
function endMatch(event) {
  if (game.rainline.sight || game.rainline.equipped) exitDrone();
  game.outcome = event;
  game.phase = "ended";
  trace?.finish(game);
  debrief.bind(trace, ui.chart);
  audio.clearFront(false, !!game.broadside);
  if (event.winner) audio.dispatch(reportFor(game, event));
  audio.score.follow(game);
  audio.flyover(null);
  audio.fans(null);
  audio.carrierSound(null);
  audio.glide(null);
  game.paused = false;
  clearInput();
  show("deathScreen", false);
  show("scoreboard", false);
  audio.engineSpeed(0, false);
  if (locked()) document.exitPointerLock();
  ui.results(game);
  kit.reportRound(game);
  ui.update(0, game);
  show("endScreen");
  audio.ui("capture");
}
function simulate(dt) {
  // Snapshot the last completed tick including any input between ticks.
  // A marked event must seek to its resulting score, not the previous one.
  trace?.sample(game);
  const before = game.time;
  game.time += dt;
  if (settings.dynamicWeather) {
    world.rain.value = rainLevel(settings, game.time);
    const side = thunderCrossing(before, game.time);
    if (side) audio.thunder(side);
  }
  smokeStep(game);
  world.stepCargo(dt);
  if (game.spot && game.time >= game.spot.until) game.spot = null;
  const wedge = stepWedge(game);
  if (wedge === "armed") audio.wedge("armed");
  if (wedge === "lost" && !p.dead)
    ui.message("掩体已破坏 · 破门楔失效 / WEDGE LOST", 1.6);
  if (game.sappers)
    for (const team of [1, -1]) {
      const kit = game.sappers[team];
      const event = stepBreachTeam(game, kit, refreshBreach);
      if (event === "plant") audio.wedge("plant", kit.placed.at);
      if (event === "open") playOpening(kit.report);
    }
  stepRainline(game);
  stepSight(game, dt, camera.aspect);
  updatePlayer(dt);
  const { sight, rack, equipped } = game.rainline;
  if (
    (equipped &&
      (game.time >= rack.returnAt ||
        carries(game, p) ||
        p.vehicle ||
        distance(rack.anchor, p) > 0.92)) ||
    (sight?.battery &&
      (p.ride !== sight.battery ||
        sight.battery.destroyed ||
        game.time >= sight.order?.returnAt))
  )
    exitDrone();
  if (game.call) updateCall();
  updateBots(dt);
  updateRounds(dt);
  updateGrenades(dt);
  updateWorldState(dt);
  if (game.course?.entry && stepEntry(game)) {
    const { elapsed, record } = game.course.entry;
    audio.ui("capture");
    ui.score(
      (record ? "新纪录 / BEST " : "完成 / TIME ") + elapsed.toFixed(2) + " s",
      2.7,
    );
  }
  updateObjectives(dt);
  fx.update(
    dt,
    world.obstacles,
    pulses.shells.length ? game.rounds.concat(pulses.shells) : game.rounds,
  );
}
function frame(nowMs) {
  requestAnimationFrame(frame);
  // A queued frame timestamp can predate a click that started or resumed
  // play. Never rewind the frame clock across that boundary.
  const now = Math.max(lastTime, nowMs / 1000),
    actualElapsed = now - lastTime,
    elapsed = clamp(actualElapsed, 0, 0.1);
  lastTime = now;
  if (ui.qualityStage) return;
  if (debrief.active) return debrief.update(elapsed);
  // The DOM overlays and replay canvas do not need another 3D frame when
  // the simulation is stopped. Resize/quality changes invalidate this frame.
  const stopped = game.paused || game.phase === "ended";
  if (stopped && frozenFrame) return;
  frozenFrame = stopped;
  renderTime += elapsed;
  const running = game.phase === "active" && !game.paused;
  if (running) {
    if (orders.update(game)) {
      releaseTrigger(p);
      input.fire = false;
      input.queued = 0;
      input.look = false;
      look.endDrag();
      audio.ui("select");
    }
    navMilliseconds = 0;
    const motion = look.consume(),
      adsFactor = aimScale(p, settings, camera.fov);
    if (motion.dx || motion.dy) p.dropView = false;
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
    if (game.showcase)
      orbitLook(
        game.showcase,
        motion.dx,
        motion.dy,
        settings.sensitivity,
        settings.invertY,
      );
    else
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
    if (!game.showcase) weaponView.look(motion.dx, motion.dy);
    botPathBudget = game.teamSize > 6 ? 3 : 1;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 12 && game.phase === "active") {
      stepView.before(p);
      simulate(FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (
      game.grenades.length &&
      game.phase === "active" &&
      settings.dispatchVoice &&
      shoutWarning(game)
    )
      audio.dispatch("grenade");
    if (
      game.phase === "active" &&
      ui.updateLock(game) &&
      p.chargeAlert <= game.time
    ) {
      audio.lockAlarm();
      audio.dispatch("lock");
      p.chargeAlert = game.time + 2.6;
    }
    if (pendingConfirm) {
      const { kill, head, chain, kind } = pendingConfirm;
      pendingConfirm = null;
      if (settings.hitSound) audio.confirm(kill, head, chain, kind);
    }
    environmentTime += elapsed;
    if (settings.dynamicWeather) applyWeather();
    const foot = stepView.sample(p, accumulator / FIXED_DT);
    updateCamera(elapsed, foot);
    // The optic stays one-to-one with the mouse. Sound follows only
    // rotation relative to the hull, once per rendered frame.
    const mount =
      !p.dead && p.ride?.laid && !p.ride.power.aux.selected ? p.ride : null;
    const yaw = mount?.laid.yaw ?? null;
    audio.traverse(
      mount,
      yaw !== null && p.mountYaw != null && elapsed > 0
        ? yawDelta(yaw, p.mountYaw) / elapsed
        : 0,
    );
    p.mountYaw = yaw;
    wrecks.update(game.time, world, camera);
    naval.update(game, camera);
    drawBarrage(game);
    drawRack(game.rainline.rack, game.time, camera);
    drawWedge(game);
    drawDownlink(game);
    fx.project(camera);
    projectSmoke(game);
    projectFlares(game);
    if (p.prepare && game.time - p.prepare.start >= 0.14)
      arcGuide.update(game, eyeOf(p), aimDirection());
    world.update(
      environmentTime,
      elapsed,
      camera,
      settings.quality === "high",
      true,
    );
    updateProps(game);
    world.vehicles(
      game.time,
      elapsed,
      p,
      chase.reach !== null,
      game.bots,
      camera,
    );
    if (!isRange(game.mode))
      world.airdrop.draw(game.time, camera, settings.quality === "high");
    audio.flyover(
      flight(game.phase === "active" && !isRange(game.mode) ? game.time : null),
    );
    audio.fans(game.phase === "active" ? world.vents : null);
    if (game.escort && game.phase === "active")
      audio.carrierSound(game.escort.lanes);
    // The first windowed deployment pauses for input selection. Don't
    // lose the opening snap while the audio context is still resuming.
    const gliding = p.para && !p.dead && game.phase === "active";
    if (gliding && p.openingCue && audio.ctx?.state === "running") {
      p.openingCue = false;
      audio.motion("canopy");
    }
    if (gliding && p.flareCue) {
      p.flareCue = false;
      audio.motion("canopy");
    }
    if (gliding && game.time < p.dropCallUntil && audio.dispatch("drop"))
      p.dropCallUntil = 0;
    audio.glide(gliding ? p : null);
    const canInspect =
      !p.para &&
      !p.vault &&
      !p.dive &&
      p.fieldTime <= 0.16 &&
      !p.slide &&
      !p.rescuing &&
      !p.operating &&
      !p.dead &&
      !p.vehicle &&
      !input.fire &&
      !input.aim &&
      !p.prepare &&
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
      motion: p,
      deviceChannel: game.broadside
        ? p.using
        : game.attack === -1
          ? "repair"
          : "grid",
      radio: game.rainline.equipped ? game.rainline.rack.opened : null,
      wedge: wedgeProgress(game),
      signal: game.signal,
      view: camera,
      shake: settings.shake,
      gait: foot.gait,
      vault: p.climb,
      slide: p.slideWeight,
      lean: p.lean,
      prone: p.prone,
      rescue: p.rescuing || p.operating || game.rainline.equipped ? 1 : 0,
      inspect: p.inspect,
      rotation: camera.quaternion,
      shade: !!castWorld(camera.position, sunlight, world.colliders, 60),
      ads: p.ads,
      sprint: p.sprint,
      speed: Math.hypot(p.vx, p.vz),
      time: renderTime,
      reload: loadPhase(p),
      equipped: p.weapon,
      charged: p.inventory[p.weapon].mag > 0,
      switching: p.switchTime / p.switchSpan,
      clock: game.time,
      land: p.land,
      melee: p.meleeTime / STRIKE,
      grenade: p.prepare
        ? Math.max(0, 1 - (game.time - p.prepare.start) * 2.3, 0.68)
        : p.grenadeTime / 0.7,
      scoped: p.weapon === 3 && p.ads > 0.85,
      alive: !p.dead && !p.vehicle && !p.para,
    });
    if (game.phase === "active") {
      if (plotter.planning) plotter.update(game, nav, input.keys, elapsed);
      if (game.time >= game.guide.next) {
        const started = performance.now();
        updateGuide(game, nav, missionTarget(game));
        navMilliseconds += performance.now() - started;
      }
    }
    if (!game.showcase && !game.rainline.sight)
      ui.project(
        game,
        p.ride && (chase.reach !== null || p.ride !== world.jeep || p.sensor)
          ? chase.target
          : null,
      );
    hudClock += elapsed;
    if (hudClock >= 1 / 30) {
      if (!game.interaction && !plotter.open && !orders.open)
        game.interaction = wedgePrompt(game, eyeOf(p), aimDirection()) ?? "";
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
      if (bot.passenger?.airlift) {
        const pose = rampPose(bot, game.time);
        const body = bot.model.group;
        body.visible = !!pose;
        if (pose) {
          const plane = bot.passenger.group;
          body.position
            .set(pose.x, pose.y, pose.z)
            .applyQuaternion(plane.quaternion)
            .add(plane.position);
          body.rotation.set(0, pose.yaw, 0);
          bot.model.pose({ ...bot, ...pose }, game.time, elapsed, camera);
        }
      } else if (bot.alive || bot.insertion)
        bot.model.pose(
          bot,
          game.time,
          elapsed,
          camera,
          rescuingPlayer(p, bot) && p.aid > 0,
          !p.dead && (bot.target === p || (p.ride && bot.target === p.ride)),
          carriedLink(game, bot),
        );
    }
  patrol.sync(
    game.bots,
    camera,
    world.fleet,
    running &&
      !game.rainline.sight &&
      !p.dead &&
      !$("hud").classList.contains("hidden"),
  );
  renderer.info.reset();
  if (game.phase === "menu")
    cinema.menu(scene, camera, portrait, environmentTime);
  else cinema.battlefield(scene, camera, p.inspect, game.smoke);
  if (game.phase === "active" && !game.rainline.sight && !p.dead && !p.vehicle)
    weaponView.render(renderer);
  naval.draw(
    game,
    game.paused ||
      plotter.planning ||
      !$("scoreboard").classList.contains("hidden"),
  );
  frameCount++;
  fpsClock += actualElapsed;
  frameSamples.push(actualElapsed * 1000);
  if (frameSamples.length > 120) frameSamples.shift();
  if (stopped || now - diagnosticTime > (debugMode ? 0.2 : 0.25)) {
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
        button.disabled = state === "loading";
        button.setAttribute("aria-pressed", String(playing));
        button.firstElementChild.textContent = playing ? "Ⅱ" : "▶";
        button.lastElementChild.textContent =
          state === "loading"
            ? "载入 / LOADING"
            : state === "failed"
              ? "重试 / RETRY"
              : playing
                ? "停止 / STOP"
                : "试听 / PLAY";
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
