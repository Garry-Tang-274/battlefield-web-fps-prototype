// Vehicle actions use game-only pulse, echo and charge rules. One capacitor
// belongs to one hull, so changing seats cannot bypass a recharge.
import { newAux, coolAux, rechargeRate } from "./coaxial.js?rev=20261226-r3";
import { tickFault } from "./hull-fault.js?rev=20261226-r3";
import { BATTERY, salvoPattern } from "./barrage.js?rev=20261226-r3";
export const POWERS = {
  squall: {
    primary: "链炮 / CHAIN GUN",
    skill: "曲射齐射 / BARRAGE",
    interval: 0.217,
    cost: 0.097,
    restore: 0.214,
    recharge: BATTERY.reload,
  },
  bastion: {
    primary: "斥力 / REPULSE",
    skill: "环震 / RINGQUAKE",
    interval: 0.77,
    cost: 0.182,
    restore: 0.241,
    recharge: 14,
  },
  marlin: {
    primary: "浪切 / SHEAR",
    skill: "合潮 / PINCER",
    interval: 0.36,
    cost: 0.113,
    restore: 0.304,
    recharge: 10,
  },
  peregrine: {
    primary: "流光 / STREAK",
    skill: "星阵 / NOVA",
    interval: 0.135,
    cost: 0.081,
    restore: 0.34,
    recharge: 11,
  },
  orca: {
    primary: "崩雷 / THUNDER",
    skill: "熔核 / MELTDOWN",
    interval: 1.85,
    cost: 0.31,
    restore: 0.246,
    recharge: 14,
  },
  kite: {
    primary: "双弧 / DUAL ARC",
    skill: "蜂群 / SWARM",
    interval: 0.21,
    cost: 0.075,
    restore: 0.28,
    recharge: 11,
    second: {
      primary: "重弧 / HEAVY ARC",
      skill: "天幕 / STORM",
      interval: 0.64,
      cost: 0.14,
      restore: 0.28,
      recharge: 11,
    },
  },
  scout: {
    primary: "连发 / BURST",
    skill: "回声 / ECHO",
    recharge: 9,
  },
  swift: {
    primary: "闪击 / FLICKER",
    skill: "电痕 / SLIPSTREAM",
    interval: 0.16,
    cost: 0.083,
    restore: 0.39,
    recharge: 7,
  },
  mako: {
    primary: "双闪 / TWIN",
    skill: "连锁 / CHAIN",
    interval: 0.32,
    cost: 0.14,
    restore: 0.35,
    recharge: 8,
  },
  bison: {
    primary: "重击 / CRUSH",
    skill: "裂地 / QUAKE",
    interval: 1.38,
    cost: 0.28,
    restore: 0.22,
    recharge: 12,
  },
  atlas: {
    primary: "导流 / SIPHON",
    skill: "回潮 / REBOUND",
    interval: 0.48,
    cost: 0.155,
    restore: 0.26,
    recharge: 12,
  },
  ray: {
    primary: "涟漪 / RIPPLE",
    skill: "潮涌 / SURGE",
    interval: 0.55,
    cost: 0.19,
    restore: 0.3,
    recharge: 9,
  },
  petrel: {
    primary: "双星 / TWINS",
    skill: "星簇 / CLUSTER",
    interval: 0.19,
    cost: 0.081,
    restore: 0.25,
    recharge: 10,
  },
  osprey: {
    primary: "彗星 / COMET",
    skill: "星列 / CASCADE",
    interval: 0.86,
    cost: 0.252,
    restore: 0.24,
    recharge: 13,
  },
};
export function actionsOf(v) {
  const spec = POWERS[v.id];
  return v.crewSeat && spec.second ? spec.second : spec;
}
export function freshPower() {
  return {
    aux: newAux(),
    ap: false,
    chamber: 0,
    shroudAt: 0,
    shroudHits: [],
    decoys: null,
    fault: null,
    faultLock: 0,
    cycling: false,
    charge: 1,
    energy: 1,
    locked: false,
    recovery: 0,
    cooldown: 0,
    casts: 0,
    specials: 0,
    lastHit: -99,
    next: 0,
    flash: 0,
    specialFlash: 0,
    crewCasts: 0,
    crewAim: null,
  };
}

export function refillPower(v, dt, now) {
  const s = v.power,
    spec = actionsOf(v);
  const cycle = tickFault(v, dt, now);
  coolAux(s.aux, dt);
  s.flash = Math.max(0, s.flash - dt * 4.5);
  s.specialFlash = Math.max(0, s.specialFlash - dt * 1.35);
  const wasReady = s.charge === 1;
  s.cooldown = Math.max(0, s.cooldown - cycle);
  s.chamber = Math.max(0, s.chamber - cycle);
  s.charge = Math.min(1, s.charge + dt / spec.recharge);
  if (s.charge > 1 - 1e-8) s.charge = 1;
  if (spec.restore) {
    const free = Math.max(0, cycle - s.recovery);
    s.recovery = Math.max(0, s.recovery - cycle);
    s.energy = Math.min(1, s.energy + free * rechargeRate(v, spec));
    if (s.energy >= 0.56) s.locked = false;
  }
  return !wasReady && s.charge === 1;
}

export function spendPower(v, special) {
  const s = v.power,
    spec = actionsOf(v);
  if (v.destroyed || !v.enabled) return false;
  if (special) {
    if (s.charge < 1) return false;
    s.charge = 0;
    s.specials++;
    s.specialFlash = 1;
  } else {
    if (!spec.cost || s.cooldown > 0 || s.locked || s.energy < spec.cost)
      return false;
    s.energy = Math.max(0, s.energy - spec.cost);
    s.locked = s.energy < spec.cost;
    s.cooldown = spec.interval;
    s.recovery = spec.interval + 0.18;
  }
  s.casts++;
  s.flash = 1;
  return true;
}

// Distances here describe the shape of the ability on the game board.
// Repeated beats share one score event, even when they touch many units.
export function pattern(v, special, crew = false, marks = []) {
  const wave = (strength, radius, delay = 0, across = 0, along = 0) => ({
    strength,
    radius,
    delay,
    across,
    along,
  });
  if (crew) return [wave(62, 4.6), wave(41, 4.6, 0.18)];
  if (v.id === "squall")
    return special ? salvoPattern(v.power.line) : [wave(48, 3.45)];
  if (v.ai) {
    if (v.id === "orca") return [wave(91, 7.6)];
    if (v.id === "kite") return [wave(32, 4.9), wave(29, 4.4, 0.22)];
    return [v.id === "bison" ? wave(47, 5.8) : wave(32, 4.8)];
  }
  if (!special) {
    switch (v.id) {
      case "bastion":
        return v.brace === 1
          ? [wave(97, 5.8), wave(69, 6.3, 0.135)]
          : [wave(86, 5.1)];
      case "marlin":
        return v.afloat && v.sport
          ? [wave(56, 4.4), wave(42, 4, 0.104)]
          : [wave(56, 4.4)];
      case "peregrine":
        return [wave(53, 5.1)];
      case "orca":
        return [wave(219, 9.7)];
      case "kite":
        return v.crewSeat
          ? [wave(91, 5.7), wave(57, 6.4, 0.11)]
          : [wave(46, 4.3)];
      case "swift":
        return [wave(33 + Math.min(19, Math.abs(v.speed) * 0.85), 2.2)];
      case "mako":
        return [wave(34, 2.8), wave(34, 3.2, 0.105)];
      case "bison":
        return [wave(132, 8.6)];
      case "atlas":
        return [wave(68, 4.8)];
      case "ray":
        return [wave(80, v.afloat ? 8 : 5.25)];
      case "petrel":
        return [wave(43, 4.5)];
      case "osprey":
        return [wave(106, 8.8)];
      default:
        return [];
    }
  }

  switch (v.id) {
    case "bastion":
      // A single expanding front. Rings farther from the player arrive
      // later and cannot strike a piece already touched by the same cast.
      return [wave(175, 7.5), wave(139, 13, 0.23), wave(113, 18.5, 0.47)].map(
        (beat) => ({ ...beat, ride: true, ring: true }),
      );
    case "marlin":
      return [
        wave(77, 6, 0, -9, -13),
        wave(77, 6, 0, 9, -13),
        wave(84, 6, 0.151, -5, -6),
        wave(84, 6, 0.151, 5, -6),
        wave(136, 8.8, 0.332),
      ];
    case "peregrine":
      return marks.map((target, i) => ({
        ...wave(152, 8.1, i * 0.055),
        target,
      }));
    case "orca":
      return [
        wave(121, 13),
        wave(102, 10, 0.66),
        wave(100, 8, 1.32),
        wave(117, 5.8, 1.98),
      ];
    case "kite":
      if (v.crewSeat)
        return [{ ...wave(142, 9.4), links: 4 }, wave(95, 8, 0.48)];
      return [0, -1, 1, -2, 2, -3, 3].map((n, i) =>
        wave(86, 6.8, i * 0.084, n * 4.4, Math.abs(n) * 3.1),
      );
    case "scout":
      return [wave(72, 6), wave(72, 8, 0.54)];
    case "swift":
      return [
        wave(88, 6),
        ...Array.from({ length: 10 }, (_, i) => ({
          ...wave(60, 7.5, i * 0.34),
          ride: true,
        })),
      ];
    case "mako":
      return [{ ...wave(110, 6.5), links: 3 }];
    case "bison":
      return [-18, -12, -6, 0].map((z, i) => wave(122, 8.5, i * 0.145, 0, z));
    case "atlas":
      return [wave(105, 8), { ...wave(95, 17), ride: true, heal: 46 }];
    case "ray":
      return [0, -1, 1, -2, 2].map((i) =>
        wave(96, 7.6, Math.abs(i) * 0.16, 7 * i, -Math.abs(i) * 2.5),
      );
    case "petrel":
      return [
        wave(98, 7.4),
        wave(90, 7, 0.12, -6, -3),
        wave(90, 7, 0.24, 6, -3),
        wave(90, 7, 0.36, 0, 6),
      ];
    case "osprey":
      return [-2, -1, 0, 1, 2].map((n, i) =>
        wave(117, 9.9, i * 0.18, 0, n * 8),
      );
  }
}
