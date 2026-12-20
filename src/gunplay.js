import { clamp, transferAmmo } from "./core.js?rev=20261220-r1";
import { GEAR, RIFT } from "./config.js?rev=20261220-r1";

// Handling is independent of the player's input angles. Kick rises quickly,
// then decays to the *current* aim, never to a saved yaw from before a turn.
const tuning = {
  ar: {
    raise: 0.166,
    draw: 0.28,
    spring: 16,
    side: 0.22,
    bloom: 0.0044,
    recover: 6.9,
  },
  smg: {
    raise: 0.125,
    draw: 0.23,
    spring: 19,
    side: 0.33,
    bloom: 0.0041,
    recover: 8.8,
  },
  sg: {
    raise: 0.183,
    draw: 0.31,
    spring: 13,
    side: 0.12,
    bloom: 0.011,
    recover: 7,
  },
  dmr: {
    raise: 0.242,
    draw: 0.35,
    spring: 14,
    side: 0.16,
    bloom: 0.012,
    recover: 6.5,
  },
  pistol: {
    raise: 0.102,
    draw: 0.18,
    spring: 20,
    side: 0.23,
    bloom: 0.0064,
    recover: 9.6,
  },
  rift: { raise: 0.23, draw: 0.37, spring: 15, side: 0, bloom: 0, recover: 7 },
};

export const BUILDS = [
  {
    name: "标准 / STANDARD",
    color: 0xc8bb95,
    hint: "标准操控与精度。 / Balanced handling and precision.",
    raise: 1,
    kick: 1,
    spread: 1,
    hip: 1,
    move: 1,
    draw: 1,
  },
  {
    name: "轻捷 / RUSH",
    color: 0xffa452,
    hint: "举枪更快，移动腰射更稳；连射上扬增大。 / Fast draw and hip fire, stronger recoil.",
    raise: 0.76,
    kick: 1.21,
    spread: 1.15,
    hip: 0.74,
    move: 1.045,
    draw: 0.77,
  },
  {
    name: "稳固 / ANCHOR",
    color: 0x85e3cc,
    hint: "开镜更稳，减轻后坐；举枪与移动较慢。 / Less kick and tighter aim, slower handling.",
    raise: 1.25,
    kick: 0.72,
    spread: 0.72,
    hip: 1.18,
    move: 0.94,
    draw: 1.17,
  },
  {
    name: "潜行 / HUSH",
    color: 0xadbfea,
    hushed: true,
    hint: "弱化声光，举枪较慢。蹲行绕到侧翼。 / Quieter report, less flash. Crouch to flank.",
    raise: 1.13,
    kick: 0.93,
    spread: 1,
    hip: 1.12,
    move: 0.985,
    draw: 1.15,
  },
];
const profiles = GEAR.map((w, i) =>
  BUILDS.map((build, j) => {
    if (i === RIFT) build = BUILDS[0];
    const t = tuning[w.id];
    const raise = t.raise * build.raise;
    return {
      ...w,
      ...t,
      raise,
      build: i === RIFT ? 0 : j,
      hushed: !!build.hushed,
      extension: build.hushed ? [0.169, 0.146, 0.139, 0.154, 0.118][i] : 0,
      // The listed time is time to 90% alignment, not an arbitrary speed stat.
      aimSpeed: Math.log(10) / raise,
      draw: t.draw * build.draw,
      mobility: w.mobility * build.move,
      recoil: (w.recoil || 0) * build.kick,
      spread: (w.spread || 0) * build.hip,
      adsSpread: (w.adsSpread || 0) * build.spread,
    };
  }),
);
export const profile = (slot, build = 0) =>
  profiles[slot][build] || profiles[slot][0];
export const armed = (p) => profile(p.weapon, p.builds?.[p.weapon]);
export const fireLabels = {
  auto: "全自动 / AUTO",
  burst: "三连发 / BURST",
  semi: "半自动 / SEMI",
  pump: "泵动 / PUMP",
  rift: "反装甲 / ANTI-ARMOR",
};

export function triggerMode(p) {
  if (p.weapon === RIFT) return "rift";
  const w = GEAR[p.weapon];
  if (!w.auto) return w.id === "sg" ? "pump" : "semi";
  return p.selectors?.[p.weapon] || "auto";
}

export function cycleMode(p) {
  if (!GEAR[p.weapon].auto || p.salvo > 0) return null;
  const current = triggerMode(p);
  return (p.selectors[p.weapon] =
    current === "auto" ? "burst" : current === "burst" ? "semi" : "auto");
}
export function gunState() {
  return {
    bloom: 0,
    recoil: 0,
    recoilV: 0,
    sideKick: 0,
    sideV: 0,
    pattern: 0,
    salvo: 0,
    cadence: 0,
    switchSpan: 0.3,
    reloadSpan: 0,
    tacticalLoad: false,
    loadStep: 0,
    pumpAt: 0,
    lockedUntil: [],
    settleAt: -99,
    braced: 0,
    close: 0,
    rest: "",
    previousWeapon: null,
  };
}

export function releaseTrigger(p) {
  p.salvo = 0;
  p.cadence = 0;
}

export function triggerDown(p, input) {
  return (
    input.queued > 0 ||
    (!p.vehicle && p.salvo > 0) ||
    (input.fire && (p.vehicle || triggerMode(p) === "auto"))
  );
}

export function spreadOf(p, w = armed(p)) {
  const aimed = p.ads;
  const movement = Math.min(10, Math.hypot(p.vx, p.vz));
  const base = w.spread * (1 - aimed) + w.adsSpread * aimed;
  const stance = !p.grounded
    ? 1.18
    : p.slide
      ? 1.17
      : p.prone
        ? 0.7
        : p.crouched
          ? 0.85
          : 1;
  const focus = 1 - 0.64 * aimed * p.focus;
  const mobility = (1 - 0.79 * aimed) * movement * 0.0012;
  if (w.id === "sg")
    return base + mobility + p.bloom + (!p.grounded ? 0.014 : 0);
  return (
    (base + p.bloom + mobility) *
      stance *
      focus *
      (1 - 0.31 * (p.braced ?? 0)) +
    (!p.grounded ? 0.021 : 0)
  );
}

// Equal-area rings keep the centre pellet and one pellet per sector. The
// small jitter varies each group without ever losing the entire centre.
export function sampleDisc(index, count, turn, random = Math.random) {
  if (count === 1)
    return { r: Math.sqrt(random()), theta: random() * 2 * Math.PI };
  if (!index) return { r: 0, theta: 0 };
  const r = (index % 2 ? 0.51 : 0.87) + 0.16 * (random() - 0.5);
  return {
    r,
    theta: turn + ((index + random() * 0.42) * 2 * Math.PI) / (count - 1),
  };
}

const drift = [
  0.14, 0.31, 0.74, 0.96, 0.48, -0.17, -0.62, -0.9, -0.58, 0.02, 0.46, 0.79,
];
export function fired(p, w, time) {
  if (time > p.settleAt) p.pattern = 0;
  const n = p.pattern++;
  p.settleAt = time + Math.max(0.3, w.interval * 1.72);
  const mount =
    (1 - 0.42 * p.ads) *
    (1 - 0.3 * p.focus) *
    (!p.grounded ? 1.17 : p.prone ? 0.61 : p.crouched ? 0.81 : 1);
  const impulse =
    w.recoil * w.spring * Math.E * mount * (1 - 0.38 * (p.braced ?? 0));
  p.recoilV += impulse * (n === 0 ? 0.82 : 1 + Math.min(0.27, n * 0.043));
  p.sideV += impulse * w.side * drift[n % drift.length];
  p.bloom = Math.min(0.026, p.bloom + w.bloom * mount * (1 - 0.44 * p.ads));
  const mode = triggerMode(p);
  if (mode === "burst") p.salvo = p.salvo === 0 ? 2 : p.salvo - 1;
  if (!p.inventory[p.weapon].mag) p.salvo = 0;
  const cycle = mode === "burst" && !p.salvo ? 0.213 : w.interval;
  p.cooldown = cycle - (mode === "semi" || mode === "pump" ? 0 : p.cadence);
  p.lockedUntil[p.weapon] = time + p.cooldown;
  p.cadence = 0;
  if (w.id === "sg") p.pumpAt = time + 0.218;
}

// The excess slice at the end of a cooldown belongs to the next held shot.
// Discard it on idle ticks, so tapping after a long gap cannot stack shots.
export function handleStep(p, w, dt) {
  p.cadence = p.cooldown > 0 ? Math.max(0, dt - p.cooldown) : 0;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.bloom *= Math.exp(-w.recover * dt);
  const k = p.vehicle ? 14 : w.spring,
    decay = Math.exp(-k * dt);
  const rise = p.recoilV + k * p.recoil;
  const twist = p.sideV + k * p.sideKick;
  p.recoil = clamp((p.recoil + rise * dt) * decay, 0, 0.245);
  p.recoilV = (p.recoilV - k * rise * dt) * decay;
  p.sideKick = (p.sideKick + twist * dt) * decay;
  p.sideV = (p.sideV - k * twist * dt) * decay;
}

export function startLoad(p, w) {
  const a = p.inventory[p.weapon];
  if (a.mag >= w.mag || a.reserve <= 0 || p.reloadTime > 0) return false;
  releaseTrigger(p);
  p.reloadStage = false;
  p.loadStep = 0;
  // Leaving a round chambered skips the bolt cycle. The magazine and
  // reserve still transfer together at close, never at the audio cue.
  p.tacticalLoad = a.mag > 0 && w.id !== "sg" && w.id !== "rift";
  p.reloadSpan = p.reloadTime =
    w.id === "sg" ? 0.59 : p.tacticalLoad ? w.reload * 0.82 : w.reload;
  return true;
}

export function loadStep(p, w, dt, waitingShot = false) {
  if (p.reloadTime <= 0) return;
  const left = p.reloadTime - dt;
  p.reloadTime = Math.max(0, left);
  const a = p.inventory[p.weapon];
  if (w.id === "sg") {
    if (left > 0) return;
    a.mag++;
    a.reserve--;
    p.loadStep++;
    if (a.mag < w.mag && a.reserve > 0 && !waitingShot) {
      p.reloadSpan = 0.395;
      p.reloadTime = Math.max(0, p.reloadSpan + left);
    }
    return "shell";
  }
  if (left <= 0) {
    Object.assign(a, transferAmmo(a.mag, a.reserve, w.mag));
    return "close";
  }
  if (!p.reloadStage && p.reloadTime < p.reloadSpan * 0.28) {
    p.reloadStage = true;
    return "seat";
  }
}

// Do not discard an entire reload for a press that would finish later
// than the reload itself. An M12 can still abandon the remaining shells.
export function firePress(p, input) {
  input.fire = true;
  input.queued = p.sprint > 0.38 || p.switchTime > 0 ? 0.16 : 0.096;
  const ammo = p.inventory[p.weapon];
  if (!(p.reloadTime > 0 && ammo.mag > 0)) return false;
  if (p.reloadTime <= 0.055) return false;
  p.reloadTime = 0;
  p.cooldown = Math.max(0.055, p.cooldown);
  return true;
}

export function loadPhase(p) {
  return p.reloadTime > 0 ? 1 - p.reloadTime / p.reloadSpan : 0;
}

export function aimScale(p, settings, fov) {
  const zoom =
    Math.tan((fov * Math.PI) / 360) / Math.tan((settings.fov * Math.PI) / 360);
  const ads = p.vehicle ? clamp((settings.fov - fov) / 18, 0, 1) : p.ads;
  return 1 + (Math.min(1, zoom) * (settings.aimSensitivity ?? 1) - 1) * ads;
}
