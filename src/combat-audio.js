// Offline mono takes for the field kit. A pair of firing sounds shares
// neither its excitation nor the exact resonance. Everything after load is
// a sample start, even a burst of fragments or a vehicle's volley.
import { castWorld, clamp, surfaceHeight } from "./core.js?rev=20261226-r3";

// Body (Hz), cracking edge (Hz), full tail (s), level, mechanism speed.
// The last number is independent of the fire interval: the lock can
// close before the weapon settles. The M12 is pumped by an animation event.
const kit = {
  rifle: [127, 6370, 0.321, 0.635, 1],
  smg: [192, 3110, 0.187, 0.498, 1.39],
  pistol: [254, 9160, 0.227, 0.613, 1.19],
  shotgun: [78, 3530, 0.571, 0.803, 0],
  sniper: [108, 9970, 0.747, 0.84, 0.74],
  turret: [105, 5160, 0.414, 0.714, 0.78],
};

// Its feed is baked into the port report. It never uses a soldier's
// magazine follower or empty-chamber cue.
const coax = { id: "coax", level: 0.656, cycle: 0 };

export function shotVoice(kind, hushed = false) {
  if (kind === "coax") return coax;
  const id = Object.hasOwn(kit, kind) ? kind : "rifle";
  const [, , , level, cycle] = kit[id];
  if (hushed && id !== "turret")
    return { id: "hush-" + id, level: level * 0.63, cycle };
  return { id, level, cycle };
}

// Under the short thud the listener can still pick out the action and a
// little pressure escaping the sleeve. The mechanism stays on its own bus.
export function quietBank(add, random) {
  for (const [name, [pitch, edge, span]] of Object.entries(kit)) {
    if (name === "turret") continue;
    const tail = 0.109 + span * 0.27;
    add(
      "hush-" + name,
      tail,
      (ring, rub, grit) => {
        const root = pitch * (0.92 + 0.16 * random());
        const bite = name === "shotgun" ? 1.28 : 1;
        rub(0, 0.016, 1240, Math.min(edge, 6350), 0.84 * bite, 0.00018);
        ring(0.0006, 0.039, root * 5.72, root * 2.12, 0.57, 0.00022);
        rub(0.001, 0.046, 180, 1820, 1.62, 0.0005);
        ring(0.0017, tail * 0.64, root * 1.9, root * 0.96, 1.09, 0.0014);
        rub(0.004, tail * 0.81, 46, 794, 1.25 * bite, 0.0019);
        rub(0.012, tail * 0.9, 200, 2311, 0.47, 0.003);
        grit(0.009, 0.019, 7, 2843, 0.245);
        if (name === "shotgun") {
          rub(0.023, 0.196, 87, 740, 1.18);
          ring(0.013, 0.195, 111, 64, 0.62);
        }
        if (name === "sniper") {
          rub(0.002, 0.038, 1383, 7928, 1.13, 0.0003);
          ring(0.03, 0.211, 1886, 1496, 0.27);
          rub(0.064, 0.237, 757, 3511, 0.54, 0.001);
        }
      },
      3,
    );
  }
}

// Process only the outside world. A little of the stereo field folds into
// the centre while its bright edge recedes. No added tone, no new loop.
export class FieldHearing {
  constructor(ctx, input, output) {
    this.ctx = ctx;
    const direct = ctx.createGain();
    const centre = ctx.createGain();
    centre.channelCount = 1;
    centre.channelCountMode = "explicit";
    centre.gain.value = 0;
    const shelf = ctx.createBiquadFilter();
    shelf.type = "highshelf";
    shelf.frequency.value = 1560;
    for (const path of [direct, centre]) {
      input.connect(path);
      path.connect(shelf);
    }
    shelf.connect(output);
    this.paths = [
      [direct.gain, 1, -0.78],
      [centre.gain, 0, 0.4],
      [shelf.gain, 0, -10.8],
    ];
    this.last = -1;
    this.release = 0;
  }
  depth(amount, time, ease) {
    for (const [control, rest, delta] of this.paths) {
      const target = rest + delta * amount;
      control.cancelScheduledValues(time);
      if (ease) control.setTargetAtTime(target, time, ease);
      else control.setValueAtTime(target, time);
    }
  }
  posture(down, immediate) {
    // A fatal blast can arrive in the same physics step as the fall.
    // Keep the attack and change only the destination of its recovery.
    const now = this.ctx.currentTime;
    const at = down && !immediate ? Math.max(now, this.release) : now;
    this.depth(down ? 0.37 : 0, at, immediate ? 0 : down ? 0.094 : 0.073);
    this.last = -1;
    this.release = 0;
  }
  blast({ arrival, distance, blocked }, enclosed) {
    if (blocked || distance >= 17) return;
    const depth = clamp((17 - distance) / 14, 0, 1) * (enclosed ? 0.46 : 1);
    // Keep the first crack. A salvo mustn't hold the listener under;
    // a substantially closer impact can still supersede a weak one.
    if (
      depth < 0.12 ||
      (arrival - this.last < 0.42 && depth < this.peak + 0.21)
    )
      return;
    this.last = arrival;
    this.peak = depth;
    this.release = arrival + 0.094 + depth * 0.069;
    this.depth(depth, arrival + 0.024, 0.012);
    this.depth(0, this.release, 0.068 + 0.057 * depth);
  }
}

// Foreground discharges; subsequent hits are timed by the live projectile,
// so a shot stopped by a wall never plays out a salvo at the old target.
export function powerVoice(v, crew) {
  switch (v.id) {
    case "orca":
      return ["cannon", 1.05, 0.914];
    case "bison":
      return ["cannon", 0.844, 1.174];
    case "bastion":
      return ["shock", 0.94, v.brace === 1 ? 0.793 : 1.07];
    case "marlin":
      return ["jet", 0.728, v.afloat ? 1.25 : 0.978];
    case "kite":
      return v.crewSeat && !crew
        ? ["cannon", 0.76, 1.41]
        : ["arc", 0.626, 1.23];
    case "peregrine":
      return ["jet", 0.667, 1.68];
    case "osprey":
      return ["jet", 0.825, 0.753];
    case "ray":
      return ["shock", 0.704, 1.241];
    case "mako":
      return ["arc", 0.549, 1.44];
    case "swift":
      return ["arc", 0.493, 1.68];
    case "atlas":
      return ["shock", 0.647, 1.43];
    case "petrel":
      return ["arc", 0.607, 1.09];
    default:
      return ["turret", 0.71, 1.1];
  }
}

// Keep the listener's immediate shelter even for a source on the other
// island. One ray, with the terrain and the same moving faces as sight.
// A thin screen transmits more than masonry. Grazing a top or side edge
// lets in a little more of the crack without losing the physical block.
export function soundShadow(ear, source, d, walls) {
  if (!walls?.length || d <= 0.1) return 0;
  const dir = {
    x: (source.x - ear.x) / d,
    y: ((source.y ?? 0) - ear.y) / d,
    z: (source.z - ear.z) / d,
  };
  const hit = castWorld(
    ear,
    dir,
    walls,
    Math.min(72, d - 0.1),
    0,
    surfaceHeight,
  );
  if (!hit) return 0;
  const { collider: b, normal: n, distance: r } = hit;
  if (b.ground) return 1;
  const opacity =
    b.surface === "wood" ? 0.55 : b.surface === "metal" ? 0.91 : 1;
  if (n.y || !(n.x || n.z)) return opacity;
  const lateral = n.x ? ear.z + dir.z * r : ear.x + dir.x * r;
  const gap = Math.min(
    b.maxY - ear.y - dir.y * r,
    lateral - (n.x ? b.minZ : b.minX),
    (n.x ? b.maxZ : b.maxX) - lateral,
  );
  return opacity * (0.23 + 0.77 * clamp(gap / 0.62, 0, 1));
}

// One return from each side, and a short roof response under cover. Query the live
// geometry only for the local shot. Doors, crates and walls disappear from
// this path at exactly the same time they disappear from the sightline.
export function reflections(ear, walls, inside = false) {
  if (!walls?.length) return [];
  const c = Math.cos(ear.yaw),
    s = Math.sin(ear.yaw);
  const taps = [];
  for (const side of [-1, 1]) {
    let closest = inside ? 29 : 74,
      tap;
    for (const bearing of [0.24, 1.19, 2.33]) {
      const right = Math.sin(bearing) * side,
        forward = Math.cos(bearing);
      const dir = {
        x: right * c - forward * s,
        y: 0,
        z: -right * s - forward * c,
      };
      const hit = castWorld(ear, dir, walls, closest);
      if (!hit || hit.distance < 0.24) continue;
      const { distance: d, normal, collider } = hit;
      const incidence = Math.abs(dir.x * normal.x + dir.z * normal.z);
      if (incidence < 0.31) continue;
      closest = d;
      const wood = collider.surface === "wood";
      const plate = collider.surface === "metal";
      const far = d >= 29;
      const hardness = wood ? 0.52 : plate ? 1.21 : 1;
      tap = {
        name: far
          ? "shoreReturn"
          : plate
            ? "steelReturn"
            : wood
              ? "timberReturn"
              : "return",
        gain: (hardness * (far ? 0.797 : 0.559) * incidence) / (1 + d * 0.043),
        rate: far ? 1.19 - d * 0.0051 : clamp(1.03 - d * 0.011, 0.72, 1.04),
        pan: right * 0.91,
        delay: (d * 2) / 343,
      };
    }
    if (tap) taps.push(tap);
  }
  if (inside) {
    const d = castWorld(ear, { x: 0, y: 1, z: 0 }, walls, 12)?.distance;
    if (d > 0.16)
      taps.push({
        name: "roomReturn",
        gain: 0.886 / (1 + 0.063 * d),
        rate: clamp(1.146 - 0.054 * d, 0.76, 1.12),
        pan: 0,
        delay: (2 * d) / 343,
      });
  }
  return taps;
}

// Diffuse bounces are baked rather than spawning a delay line for every
// rifle. Each return costs one voice, whether it's timber or a shipyard.
export function returnBank(add) {
  add(
    "steelReturn",
    0.342,
    (ring, rub, grit) => {
      rub(0, 0.094, 421, 8137, 1.84, 0.00027);
      rub(0.003, 0.162, 124, 2061, 1.23, 0.00094);
      ring(0.001, 0.172, 715, 673, 0.457);
      ring(0.002, 0.216, 1453, 1421, 0.299);
      ring(0.003, 0.128, 3297, 3281, 0.183);
      rub(0.018, 0.173, 916, 5940, 0.967);
      ring(0.032, 0.282, 341, 329, 0.362, 0.005);
      grit(0.023, 0.136, 33, 7120, 0.514);
      rub(0.053, 0.252, 91, 1336, 0.839, 0.008);
    },
    2,
  );
  add(
    "timberReturn",
    0.18,
    (ring, rub, grit) => {
      rub(0, 0.061, 183, 2210, 1.59, 0.00084);
      ring(0.002, 0.097, 287, 151, 0.857);
      ring(0.004, 0.085, 613, 394, 0.427);
      rub(0.018, 0.131, 71, 1170, 1.36);
      grit(0.024, 0.085, 24, 2523, 0.586);
    },
    2,
  );
  add(
    "roomReturn",
    0.548,
    (ring, rub) => {
      // Low modes build after several rapid slaps from the ceiling.
      for (const t of [0, 0.012, 0.021, 0.037, 0.057, 0.086, 0.127, 0.171]) {
        const level = 1 / (1 + 13 * t);
        rub(t, 0.073, 236, 4582, 1.479 * level, 0.00054);
        rub(t + 0.004, 0.126, 108, 1114, 1.59 * level, 0.003);
      }
      for (const f of [94, 153, 196, 312, 583])
        ring(0.01, 0.417, f * 1.031, f, 0.347, 0.013);
      rub(0.064, 0.456, 74, 985, 1.69, 0.031);
      rub(0.144, 0.272, 497, 3217, 0.548, 0.023);
      rub(0.098, 0.227, 314, 3531, 0.771, 0.004);
      rub(0.168, 0.283, 134, 1798, 0.643, 0.007);
      ring(0.073, 0.443, 243, 217, 0.263, 0.017);
    },
    2,
  );
  add(
    "shoreReturn",
    0.674,
    (ring, rub) => {
      for (const t of [0, 0.037, 0.081, 0.132, 0.187]) {
        const level = 1.22 / (1 + 7 * t);
        rub(t, 0.141, 137, 2384, level, 0.003);
        rub(t + 0.009, 0.224, 49, 531, level * 1.39, 0.013);
      }
      ring(0.008, 0.236, 173, 98, 0.406, 0.006);
      rub(0.138, 0.516, 66, 864, 1.014, 0.039);
    },
    2,
    24000,
  );
}

// A short compression pulse followed by rarefaction. Unlike a swept
// sine it has a single push and pull. Duration follows the bore rather
// than the length of the reverberant tail.
function pressure(row, rate, start, root, gain) {
  const at = Math.round(rate * start),
    k = (2 * Math.PI * root) / rate;
  const end = Math.min(row.length, at + Math.ceil(10 / k));
  const decay = Math.exp(-k);
  let level = gain;
  for (let i = at; i < end; i++) {
    const n = i - at;
    row[i] += Math.min(1, n / 4) * (1 - n * k) * level;
    level *= decay;
  }
}

function reports(add, random) {
  for (const [name, [pitch, edge, span]] of Object.entries(kit)) {
    add(
      name,
      span,
      (ring, rub, grit, row, rate) => {
        const root = pitch * (0.945 + 0.111 * random());
        const crack = 0.004 + random() * 0.003;
        const top = edge * (0.84 + 0.32 * random());
        // Air crack, gas, low kick, body, scattered roll. Offset the low
        // end so the first audible contact stays sharp on small speakers.
        const bite = name === "smg" ? 0.49 : name === "shotgun" ? 0.77 : 1;
        pressure(row, rate, 0, root * 4.3, 1.48 * bite);
        pressure(row, rate, 0.002, root * 0.78, 2.14);
        pressure(row, rate, crack * 1.6, root * 0.575, -1.347);
        rub(0, 0.016, 1300, 13300, 2.236 * bite, 0.00012);
        rub(0.0006, 0.029, 290, top, 1.892 * bite, 0.00019);
        ring(0.0014, 0.058, root * 4.8, root * 2.15, 0.556, 0.00021);
        rub(crack, span * 0.385, 336, top * 0.79, 1.08, 0.0008);
        rub(crack * 0.8, span * 0.715, 54, 820, 1.06, 0.0014);
        ring(0.003, span * 0.54, root * 1.52, root * 0.78, 0.856, 0.0019);
        rub(
          0.007,
          span * 0.77,
          23,
          root * 1.8,
          name === "pistol" ? 0.61 : 1.16,
          0.003,
        );
        ring(crack, span * 0.43, root * 2.47, root * 1.52, 0.397, 0.0021);
        rub(0.016, span * 0.53, 174, top * 0.44, 0.76, 0.005);
        // A second, slower pressure front under a short hard crack.
        // Keep the upper action free; it carries through small speakers.
        if (name === "rifle" || name === "turret" || name === "sniper") {
          ring(0.005, 0.201, root * 0.98, root * 0.55, 0.811, 0.003);
          ring(crack, 0.077, root * 11.8, root * 6.72, 0.314, 0.0003);
        }
        if (name === "rifle") {
          // Short, offset port snap with space for the returning bolt.
          pressure(row, rate, 0.013 + crack, root * 2.72, 1.24);
          ring(0.014, 0.068, root * 8.6, root * 6.26, 0.25);
          ring(0.032, 0.136, root * 2.9, root * 1.39, 0.293, 0.003);
        }
        if (name === "smg") {
          ring(0.008, 0.126, 314, 155, 0.68);
          ring(0.018, 0.064, 1112, 683, 0.394);
          rub(0.024, 0.076, 1425, 5446, 0.91);
          pressure(row, rate, 0.031, root * 1.14, 1.268);
        }
        if (name === "pistol") {
          rub(0.004, 0.061, 2621, 10280, 1.1);
          ring(0.017, 0.084, 1431, 1134, 0.247);
          ring(0.027, 0.112, 621, 431, 0.341);
          pressure(row, rate, 0.028, root * 0.86, 1.46);
          ring(0.041, 0.067, 2268, 2173, 0.223);
        }
        if (name === "shotgun") {
          // A broad, ragged double crack instead of a deeper rifle hit.
          rub(0.012, 0.136, 240, 6010, 1.31, 0.002);
          rub(0.034, 0.182, 483, 2713, 1.24, 0.003);
          pressure(row, rate, 0.019 + crack, root * 0.817, 1.773);
          ring(0.024, 0.341, 161, 58, 0.807, 0.002);
          ring(0.057, 0.192, 891, 371, 0.287, 0.004);
          grit(0.015, 0.099, 21, 4400, 0.38);
          rub(0.081, 0.41, 69, 710, 0.92, 0.016);
        }
        if (name === "sniper") {
          rub(0.003, 0.048, 2250, 11500, 1.369);
          pressure(row, rate, 0.012, root * 2.47, 1.616);
          ring(0.017, 0.263, 203, 66, 0.66, 0.001);
          ring(0.008, 0.127, 1995, 1632, 0.267);
          rub(0.097, 0.258, 327, 4711, 0.934, 0.001);
          rub(0.191, 0.471, 162, 1856, 0.67, 0.013);
          ring(0.126, 0.163, 2483, 2153, 0.172);
        }
        if (name === "turret") {
          pressure(row, rate, 0.021, root * 0.824, 1.383);
          ring(0.024, 0.227, 197, 113, 0.644);
          ring(0.046, 0.117, 1107, 984, 0.317);
          rub(0.012, 0.115, 852, 5616, 1.21);
          ring(0.053, 0.177, 713, 658, 0.31);
          rub(0.057, 0.13, 168, 3397, 0.92);
        }
        // The airy return is diffuse, not a second identical round.
        const lag = span * (0.172 + random() * 0.077);
        rub(lag, span * 0.67, 180, 2540, 0.485, 0.008);
        rub(lag * 1.86, span * 0.51, 70, 983, 0.372, 0.013);
      },
      3,
    );
  }
  add(
    "return",
    0.165,
    (ring, rub) => {
      rub(0, 0.084, 139, 3915, 1.29, 0.0014);
      rub(0.012, 0.142, 41, 815, 1.46, 0.003);
      ring(0.004, 0.106, 193, 95, 0.52);
      rub(0.022, 0.118, 480, 3811, 0.64, 0.002);
    },
    2,
  );
}

function mechanisms(add, random) {
  // Webbing sliding across cloth, then cheek and shoulder settling.
  // Run the whole gesture faster on a light build, slower on a heavy one.
  add("sight", 0.263, (ring, rub, grit) => {
    rub(0, 0.181, 132, 1238, 0.983, 0.026);
    rub(0.016, 0.169, 571, 3813, 0.519, 0.029);
    grit(0.032, 0.071, 16, 3741, 0.206);
    rub(0.113, 0.121, 193, 2521, 0.851);
    ring(0.116, 0.136, 332, 149, 0.426);
    ring(0.119, 0.086, 1267, 1175, 0.149);
  });
  // A loose casing makes several little contacts on hard ground. Leave
  // these off the report: soft surfaces absorb the fall.
  add("plip", 0.236, (ring, rub) => {
    rub(0, 0.17, 387, 3140, 1.12);
    ring(0.009, 0.09, 397, 933, 0.478);
    ring(0.027, 0.092, 893, 1561, 0.31);
    rub(0.032, 0.192, 831, 4610, 0.712, 0.015);
  });
  add("husk", 0.156, (ring, rub, grit) => {
    rub(0, 0.073, 221, 3853, 1.17);
    ring(0.001, 0.09, 938, 769, 0.323);
    grit(0.006, 0.112, 14, 3498, 0.42);
  });
  add("spent", 0.292, (ring, rub) => {
    rub(0, 0.063, 470, 5189, 1.26);
    ring(0.001, 0.11, 1270, 1141, 0.51);
    ring(0.002, 0.134, 627, 528, 0.463);
    rub(0.134, 0.079, 253, 4470, 0.66);
    ring(0.137, 0.137, 836, 778, 0.262);
  });
  add(
    "brass",
    0.364,
    (ring, rub) => {
      for (const t of [0, 0.127 + random() * 0.041, 0.234 + random() * 0.027]) {
        const level = 1 - t * 2.79;
        rub(t, 0.059, 1680, 8770, 0.936 * level);
        ring(t, 0.094, 1511, 1486, 0.538 * level);
        ring(t, 0.126, 2463, 2443, 0.419 * level);
        ring(t + 0.003, 0.088, 4872, 4760, 0.283 * level);
      }
    },
    2,
  );
  // Bolt travel, magazine follower, then the harder lock on the last
  // round. They are heard on the shooter's side, never on a distant bot.
  for (const id of ["cycle", "low", "lock"]) {
    add(
      id,
      0.192,
      (ring, rub, grit) => {
        const rear = 0.009 + random() * 0.005,
          front = 0.033 + random() * 0.004;
        rub(0, 0.048, 516, 4690, 0.86);
        ring(0.004, 0.067, 778, 714, 0.27);
        rub(rear, 0.068, 730, 6170, 0.73);
        grit(rear, 0.039, 9, 7310, 0.27);
        rub(front, 0.082, 192, 5110, 1.16);
        ring(front, 0.111, 1274, 1231, 0.274);
        if (id === "cycle") return;
        ring(front, 0.125, 3021, 2976, 0.39);
        ring(front + 0.004, 0.133, 1877, 1840, 0.47);
        rub(front + 0.009, 0.079, 1643, 8960, 0.72);
        if (id === "lock") {
          rub(0.063, 0.095, 206, 2290, 1.29);
          ring(0.064, 0.108, 621, 526, 0.58);
          rub(0.081, 0.092, 1921, 8890, 0.83);
        }
      },
      2,
    );
  }
  add("empty", 0.122, (ring, rub) => {
    rub(0, 0.046, 519, 7189, 0.981);
    ring(0, 0.054, 983, 753, 0.298);
    rub(0.022, 0.078, 337, 4223, 1.17);
    ring(0.023, 0.084, 541, 423, 0.42);
    ring(0.025, 0.096, 3117, 2933, 0.197);
  });
  add("select", 0.184, (ring, rub, grit) => {
    rub(0, 0.043, 398, 2673, 0.95);
    ring(0.006, 0.052, 1027, 923, 0.33);
    grit(0.016, 0.022, 7, 5540, 0.17);
    rub(0.041, 0.079, 754, 6704, 1.3);
    ring(0.042, 0.127, 1824, 1739, 0.32);
    ring(0.043, 0.136, 677, 577, 0.41);
  });
  add("eject", 0.404, (ring, rub, grit) => {
    rub(0, 0.087, 341, 3300, 1.04);
    ring(0, 0.075, 853, 734, 0.31);
    ring(0.017, 0.081, 2346, 2090, 0.19);
    rub(0.047, 0.238, 309, 3150, 1.08, 0.041);
    grit(0.08, 0.164, 24, 3940, 0.42);
    rub(0.099, 0.117, 144, 2015, 0.73);
    rub(0.214, 0.174, 360, 2973, 0.731, 0.013);
    ring(0.226, 0.089, 640, 502, 0.341);
    ring(0.231, 0.137, 1702, 1511, 0.192);
  });
  add("insert", 0.337, (ring, rub, grit) => {
    rub(0, 0.168, 217, 2118, 1.21, 0.037);
    grit(0.023, 0.074, 23, 5640, 0.29);
    rub(0.076, 0.182, 128, 4325, 1.37);
    ring(0.076, 0.243, 307, 147, 0.724);
    ring(0.084, 0.104, 1523, 1470, 0.32);
    rub(0.101, 0.106, 1734, 7730, 0.97);
    ring(0.157, 0.149, 747, 621, 0.34);
    rub(0.16, 0.134, 618, 3628, 0.78);
  });
  add(
    "shell",
    0.311,
    (ring, rub, grit) => {
      rub(0, 0.147, 391, 2840, 1.18, 0.015);
      grit(0.023, 0.082, 9, 4230, 0.29);
      ring(0.024, 0.13, 2307, 2239, 0.22);
      rub(0.073, 0.127, 700, 4200, 1.15);
      ring(0.073, 0.162, 587, 437, 0.457);
      rub(0.132, 0.13, 412, 5200, 0.87);
      ring(0.133, 0.153, 1319, 1244, 0.386);
      ring(0.141, 0.157, 2968, 2917, 0.137);
    },
    2,
  );
  add("pump", 0.376, (ring, rub, grit) => {
    for (const at of [0, 0.144]) {
      rub(at, 0.171, 262, 2635, 1.26, 0.031);
      grit(at + 0.019, 0.072, 24, 5230, 0.32);
      rub(at + 0.057, 0.112, 615, 7120, 1.19);
      ring(at + 0.056, 0.162, at ? 531 : 369, at ? 493 : 217, 0.47);
      ring(at + 0.058, 0.092, 1471, 1261, 0.29);
    }
    rub(0.214, 0.136, 141, 1230, 0.96);
    ring(0.221, 0.119, 1874, 1791, 0.24);
  });
}

// Dry contacts and displaced material are baked together, so impact cost
// is independent of surface, water drops and the number of loose stones.
function contacts(add, random) {
  add(
    "clang",
    0.452,
    (ring, rub, grit) => {
      rub(0, 0.068, 512, 5717, 1.29);
      for (const f of [487, 958, 1711, 3251])
        ring(0.002, 0.216, f * 1.021, f, 0.251);
      grit(0.032, 0.22, 23, 6095, 0.54);
      // Stationary steel rings in place. Only a real deflection earns
      // a moving whistle, never a hit on a gate or a bit of scaffolding.
      ring(0.019, 0.34, 1161, 1152, 0.168, 0.006);
      ring(0.022, 0.38, 327, 293, 0.22, 0.008);
      rub(0.073, 0.191, 920, 5870, 0.47, 0.022);
    },
    3,
  );
  add(
    "chip",
    0.42,
    (ring, rub, grit) => {
      rub(0, 0.087, 543, 8150, 1.34);
      rub(0.007, 0.174, 90, 1237, 1.39);
      ring(0.002, 0.096, 861, 479, 0.536);
      grit(0.026, 0.285, 51, 4427, 0.67);
      for (let i = 0; i < 8; i++) {
        const t = 0.034 + random() ** 2 * 0.26;
        ring(
          t,
          0.072,
          1200 + random() * 750,
          426 + random() * 273,
          0.248 * (1.1 - t * 2),
        );
        rub(t, 0.06, 1120, 5600, 0.493 * (1.1 - t * 2));
      }
    },
    3,
  );
  add(
    "splinter",
    0.34,
    (ring, rub, grit) => {
      rub(0, 0.082, 170, 3538, 1.42);
      ring(0.004, 0.17, 664, 227, 0.597);
      ring(0.019, 0.089, 861, 723, 0.37);
      rub(0.026, 0.21, 201, 1927, 1.11);
      grit(0.046, 0.231, 37, 3241, 0.58);
    },
    2,
  );
  add(
    "spatter",
    0.556,
    (ring, rub) => {
      rub(0, 0.213, 81, 1850, 1.46);
      rub(0.009, 0.26, 665, 8037, 0.881, 0.015);
      rub(0.081, 0.41, 300, 2991, 0.89, 0.035);
      for (let i = 0; i < 23; i++) {
        const f = 221 + random() ** 2 * 1751;
        const t = random() ** 1.6 * 0.41;
        ring(t, 0.079, f, f * 1.7, 0.27 * (1 - t * 2), 0.003);
      }
    },
    2,
  );
  add(
    "dirt",
    0.326,
    (ring, rub, grit) => {
      rub(0, 0.159, 124, 1722, 1.37);
      ring(0.001, 0.125, 321, 83, 0.61);
      grit(0.014, 0.264, 56, 2980, 0.63);
      rub(0.032, 0.247, 773, 5241, 0.56, 0.013);
    },
    2,
  );
  add(
    "hurt",
    0.288,
    (ring, rub, grit, row, rate) => {
      // A weave tearing close to the ear, then a heavy, muffled catch.
      rub(0, 0.049, 1184, 6910, 1.193, 0.00024);
      pressure(row, rate, 0.002, 113, 1.795);
      ring(0.003, 0.219, 191, 63, 0.963);
      rub(0.012, 0.208, 56, 745, 1.67);
      grit(0.013, 0.094, 29, 5300, 0.584);
      ring(0.02, 0.093, 627, 273, 0.449);
      pressure(row, rate, 0.046, 107, 1.15);
      rub(0.043, 0.234, 233, 1897, 1.012, 0.009);
      ring(0.052, 0.216, 117, 57, 0.598, 0.007);
    },
    2,
  );
  add(
    "whip",
    0.313,
    (ring, rub, grit) => {
      // Hard supersonic snap between the approach hiss and a tumbling buzz.
      rub(0, 0.183, 760, 5039, 1.18, 0.017);
      rub(0.016, 0.031, 2240, 12800, 1.48, 0.00017);
      rub(0.018, 0.076, 594, 5430, 1.31);
      ring(0.019, 0.079, 569, 196, 0.419);
      grit(0.022, 0.056, 13, 8100, 0.34);
      rub(0.027, 0.266, 404, 2293, 1.42, 0.029);
      ring(0.017, 0.246, 1819 + random() * 610, 521, 0.528, 0.004);
      ring(0.022, 0.218, 1312, 398, 0.237, 0.005);
      rub(0.082, 0.212, 439, 3471, 0.758, 0.031);
    },
    3,
  );
}

function ordnance(add, random) {
  // Last five seconds at a live terminal. The pair in the last two
  // seconds has a different rhythm from a squad radio or a sight ping.
  for (const urgent of [false, true]) {
    add(urgent ? "urgent" : "timer", urgent ? 0.313 : 0.191, (ring, rub) => {
      for (const at of urgent ? [0, 0.118] : [0]) {
        rub(at, 0.049, 680, 5140, 0.694);
        ring(at, 0.173, 1384, 1361, 0.669, 0.004);
        ring(at, 0.152, 2794, 2741, 0.282, 0.002);
        ring(at, 0.184, 680, 687, 0.294, 0.003);
      }
    });
  }
  add("blackout", 1.916, (ring, rub, grit) => {
    // Relay rupture, a stuttering arc, then the unloaded generator
    // coasting down. This is one spatial disconnection, not a music cue.
    rub(0, 0.114, 317, 5741, 1.447);
    ring(0.006, 0.293, 348, 119, 0.819);
    rub(0.033, 0.361, 54, 543, 1.581);
    for (const at of [0.052, 0.101, 0.224, 0.256, 0.379]) {
      rub(at, 0.094, 1330, 10443, 1.29 * (1 - at));
      grit(at, 0.079, 18, 5139, 0.69 * (1 - at));
      ring(at, 0.134, 1484, 729, 0.257);
    }
    for (let n = 1; n <= 4; n++) {
      ring(0.217, 1.668, 102 * n, 27 * n, 0.766 / n, 0.059);
    }
    rub(0.196, 1.61, 65, 1083, 0.938, 0.061);
    rub(0.478, 1.39, 42, 621, 0.735, 0.064);
    grit(0.343, 1.226, 39, 3141, 0.48);
  });
  add("vent", 0.742, (ring, rub, grit) => {
    rub(0, 0.108, 481, 3111, 0.94);
    ring(0.002, 0.143, 581, 373, 0.47);
    grit(0.036, 0.125, 13, 4580, 0.29);
    rub(0.053, 0.661, 1701, 8782, 0.86, 0.016);
    rub(0.086, 0.53, 330, 3280, 1.01, 0.049);
    ring(0.15, 0.237, 2374, 931, 0.13, 0.041);
    rub(0.371, 0.327, 490, 4657, 0.52, 0.061);
  });
  add("brake", 0.587, (ring, rub, grit) => {
    rub(0, 0.394, 90, 961, 1.23, 0.014);
    rub(0.016, 0.46, 441, 5210, 0.68, 0.034);
    grit(0.026, 0.326, 42, 2931, 0.37);
    ring(0.034, 0.42, 961, 769, 0.24, 0.053);
    ring(0.069, 0.51, 1426, 1339, 0.17, 0.045);
    rub(0.32, 0.245, 264, 2193, 0.461, 0.027);
  });
  // Distinct far-field silhouettes: electrical snap, vented rush, frame
  // ringing after a pressure wave and a bank of staggered launch cells.
  add(
    "arc",
    0.416,
    (ring, rub, grit) => {
      rub(0, 0.078, 731, 9120, 1.653);
      ring(0.004, 0.116, 2847, 417, 0.456);
      ring(0.006, 0.099, 2793, 361, 0.26);
      rub(0.009, 0.271, 91, 2018, 1.53);
      ring(0.01, 0.278, 239, 66, 0.769);
      grit(0.024, 0.179, 19, 6130, 0.548);
      rub(0.065, 0.336, 117, 1625, 0.69, 0.012);
    },
    2,
  );
  add("jet", 0.58, (ring, rub, grit) => {
    rub(0, 0.164, 160, 4330, 1.29);
    ring(0.003, 0.241, 164, 54, 0.87);
    grit(0.02, 0.114, 21, 5420, 0.49);
    ring(0.037, 0.247, 336, 1483, 0.28, 0.036);
    rub(0.022, 0.476, 497, 4820, 1.47, 0.038);
    rub(0.055, 0.508, 61, 986, 1.49, 0.029);
    ring(0.086, 0.287, 832, 213, 0.19);
  });
  add("shock", 0.87, (ring, rub, grit) => {
    rub(0, 0.136, 190, 4870, 1.444);
    ring(0.003, 0.134, 415, 2082, 0.378);
    rub(0.037, 0.276, 671, 2251, 0.78);
    rub(0.058, 0.43, 71, 703, 1.93);
    ring(0.058, 0.56, 127, 43, 1.024);
    ring(0.061, 0.29, 192, 69, 0.59);
    grit(0.081, 0.354, 27, 3611, 0.411);
    rub(0.119, 0.694, 38, 359, 0.982, 0.016);
    ring(0.216, 0.477, 430, 215, 0.321);
  });
  add("salvo", 0.813, (ring, rub, grit) => {
    for (let i = 0; i < 5; i++) {
      const t = i * 0.093;
      ring(t, 0.242, 226 + 61 * i, 84, 0.52);
      rub(t, 0.223, 340, 3319, 0.963);
      rub(t + 0.018, 0.342, 723, 7101, 0.893, 0.017);
      ring(t + 0.011, 0.14, 1359 + 339 * i, 416, 0.21);
    }
    grit(0.038, 0.416, 53, 5241, 0.53);
    rub(0.123, 0.661, 49, 675, 0.916, 0.039);
  });
  for (const soft of [true, false]) {
    add(
      soft ? "sink" : "bounce",
      0.309,
      (ring, rub, grit) => {
        rub(0, 0.146, 72, soft ? 864 : 3150, 1.14);
        ring(0.001, 0.131, soft ? 267 : 586, soft ? 79 : 333, 0.73);
        grit(0.009, 0.144, 17, soft ? 1640 : 5380, 0.41);
        if (!soft) {
          ring(0.004, 0.288, 1541, 1496, 0.327);
          ring(0.018, 0.176, 2940, 2903, 0.149);
        }
        rub(0.033, 0.119, 310, 2901, 0.63);
        ring(0.033, 0.134, 710, 654, soft ? 0.13 : 0.29);
      },
      2,
    );
  }
  // Three pairs out of the rails. A pressure kick against the airframe
  // precedes the wider, lower fizz left hanging in the slipstream.
  add("flares", 1.68, (ring, rub, grit) => {
    for (const t of [0, 0.155, 0.32]) {
      rub(t, 0.075, 370, 5730, 1.32, 0.0005);
      ring(t, 0.151, 209, 73, 0.83, 0.001);
      rub(t + 0.002, 0.232, 80, 856, 1.31, 0.005);
      ring(t + 0.017, 0.102, 1132, 529, 0.193);
      grit(t + 0.053, 0.27, 42, 5870, 0.436);
      rub(t + 0.034, 0.52, 1620, 7387, 0.94, 0.023);
      rub(t + 0.069, 0.91, 258, 3183, 0.61, 0.047);
    }
    rub(0.126, 1.52, 122, 1261, 0.61, 0.18);
  });
  add("smoke", 2.49, (ring, rub, grit) => {
    // Two hard parts drop, the igniter catches, and pressure bleeds off.
    rub(0, 0.118, 390, 3810, 1.08);
    ring(0, 0.182, 507, 275, 0.597);
    ring(0.007, 0.188, 1820, 1685, 0.248);
    rub(0.069, 0.074, 758, 6807, 0.91);
    ring(0.07, 0.15, 872, 769, 0.419);
    grit(0.101, 0.21, 27, 5970, 0.44);
    rub(0.131, 0.564, 173, 1787, 1.39, 0.039);
    rub(0.154, 1.95, 900, 6740, 1.06, 0.067);
    rub(0.194, 2.27, 270, 3020, 0.85, 0.143);
    rub(0.571, 1.86, 851, 5100, 0.521, 0.218);
  });
  add(
    "blast",
    2.39,
    (ring, rub, grit) => {
      rub(0, 0.062, 1210, 10310, 1.77, 0.0002);
      rub(0.002, 0.248, 550, 3636, 1.43);
      rub(0.01, 0.439, 140, 1824, 1.49, 0.003);
      ring(0.007, 0.516, 129, 38, 1.17, 0.003);
      ring(0.019, 0.718, 83, 42, 0.592, 0.009);
      rub(0.02, 0.95, 31, 235, 1.58, 0.006);
      rub(0.054, 0.571, 91, 884, 1.26, 0.013);
      rub(0.102, 0.83, 58, 639, 0.916, 0.023);
      rub(0.21, 1.166, 43, 301, 0.93, 0.043);
      rub(0.364, 1.99, 32, 178, 0.914, 0.053);
      rub(0.617, 1.68, 49, 350, 0.753, 0.071);
      rub(0.954, 1.412, 41, 210, 0.39, 0.14);
      grit(0.073, 0.861, 75, 5300, 0.51);
      for (let i = 0; i < 9; i++) {
        const t = 0.121 + random() ** 1.53 * 1.364;
        const strength = (1 - t * 0.59) * (0.22 + 0.37 * random());
        rub(t, 0.093, 318, 2780, 0.53 * strength);
        ring(
          t,
          0.173,
          402 + random() * 1332,
          211 + random() * 871,
          0.34 * strength,
        );
        grit(t + 0.022, 0.146, 6, 4210, 0.29 * strength);
      }
    },
    3,
  );
  add(
    "cannon",
    1.157,
    (ring, rub, grit, row, rate) => {
      rub(0, 0.065, 461, 9572, 1.87, 0.00021);
      pressure(row, rate, 0.001, 71, 2.341);
      pressure(row, rate, 0.009, 51, -1.373);
      ring(0.027, 0.472, 159, 47, 0.837, 0.004);
      ring(0.003, 0.381, 181, 38, 1.13);
      rub(0.006, 0.209, 149, 3910, 1.81);
      rub(0.013, 0.592, 51, 661, 1.53);
      rub(0.054, 0.54, 138, 1940, 1.07, 0.009);
      rub(0.147, 0.989, 38, 492, 0.94, 0.026);
      grit(0.059, 0.387, 27, 4460, 0.48);
      rub(0.296, 0.274, 142, 2957, 0.536);
      ring(0.297, 0.347, 393, 236, 0.287);
      ring(0.311, 0.248, 1022, 841, 0.24);
      rub(0.39, 0.411, 336, 2645, 0.63, 0.017);
    },
    2,
  );
}

function hardpoints(add, random) {
  // Short bark through a steel firing port, followed by the pawl and a
  // stripped link. Leave a pocket before the next report at 84 ms.
  add(
    "coax",
    0.23,
    (ring, rub, grit, row, rate) => {
      const bore = 157 + random() * 15;
      pressure(row, rate, 0.002, bore * 0.81, 1.778);
      pressure(row, rate, 0.012, bore * 0.72, -1.214);
      rub(0, 0.016, 1180, 9340, 1.83, 0.00016);
      rub(0.001, 0.053, 380, 5390, 1.73, 0.0003);
      ring(0.001, 0.064, 794, 425, 0.577, 0.00022);
      rub(0.003, 0.123, 63, 967, 1.54, 0.00076);
      ring(0.003, 0.129, bore * 1.37, bore * 0.77, 0.864, 0.0018);
      ring(0.006, 0.113, bore * 0.83, bore * 0.51, 0.745, 0.003);
      ring(0.008, 0.143, bore * 2.26, bore * 2.18, 0.539);
      rub(0.011, 0.068, 680, 3186, 1.192);
      rub(0.029, 0.049, 670, 5019, 1.18);
      ring(0.029, 0.074, 1440, 1341, 0.444);
      const link = 0.047 + random() * 0.007;
      rub(link, 0.054, 960, 7730, 1.109, 0.00032);
      ring(link, 0.069, 2139, 2112, 0.344);
      grit(link, 0.025, 6, 7100, 0.29);
      rub(0.057, 0.169, 118, 2172, 0.485, 0.011);
    },
    4,
  );
  // A glancing fragment tumbles as it loses speed. Its two close modes
  // beat against the slipstream instead of a clean, descending tone.
  const span = 0.394;
  add(
    "ricochet",
    span,
    (ring, rub, grit, row) => {
      const high = 2230 + random() * 573,
        low = 829 + random() * 486,
        spin = 12 + random() * 6;
      const tau = Math.PI * 2;
      let phase = 0;
      for (let i = 0; i < row.length; i++) {
        const u = i / row.length,
          fall = 1 - u;
        const flutter = Math.sin(tau * spin * u * (1 - u * 0.356));
        const pitch = low + (high - low) * fall ** 2 + flutter * 186;
        phase += (tau * pitch * span) / row.length;
        const level = Math.min(1, u * 29) * fall ** 2 * (0.72 + flutter * 0.28);
        row[i] +=
          level * (0.437 * Math.sin(phase) + 0.214 * Math.sin(phase * 1.053));
      }
      rub(0, 0.304, 1180, 7482, 1.13, 0.014);
      grit(0.006, 0.133, 17, 6710, 0.514);
      ring(0.004, 0.17, 4590, 3140, 0.21, 0.006);
      rub(0.047, 0.335, 471, 3865, 1.189, 0.026);
    },
    3,
  );
  // The blast is already playing. Follow it with shear cracks, sacks
  // slumping and a shower of aggregate; no second bass detonation. The
  // smaller pieces rebound in successively shorter, quieter hops.
  add(
    "breach",
    1.822,
    (ring, rub, grit) => {
      for (const at of [
        0,
        0.013 + random() * 0.015,
        0.052 + random() * 0.026,
      ]) {
        rub(at, 0.117, 376, 7672, 1.28, 0.0003);
        ring(at + 0.003, 0.123, 913, 382 + random() * 135, 0.393);
        grit(at + 0.004, 0.15, 24, 5850, 0.644);
        rub(at + 0.012, 0.231, 160, 1690, 0.917, 0.013);
      }
      rub(0.044, 0.862, 283, 3479, 1.45, 0.052);
      rub(0.118, 1.177, 1240, 7850, 1.197, 0.114);
      grit(0.104, 1.132, 157, 5283, 0.714);
      for (const t of [0.239, 0.354, 0.546, 0.811]) {
        const at = t + random() * 0.106;
        rub(at, 0.314, 112, 1218, 1.12 - t * 0.52, 0.011);
        ring(at + 0.006, 0.148, 326, 151, 0.44 - t * 0.21);
        grit(at + 0.031, 0.257, 14, 3420, 0.48);
      }
      for (let n = 0; n < 34; n++) {
        let t = 0.152 + random() ** 1.47 * 1.211;
        const size = random(),
          pitch = 818 + 1477 * (1 - size);
        let level = (0.46 + size * 0.363) * (1 - t * 0.37);
        for (const wait of [0, 0.116, 0.063]) {
          t += wait * (0.71 + random() * 0.614);
          rub(t, 0.067, 354, 5910, level, 0.0004);
          ring(t, 0.083, pitch * 1.19, pitch, level * 0.431);
          ring(t + 0.002, 0.064, pitch * 1.9, pitch * 1.73, level * 0.183);
          level *= 0.57;
        }
      }
    },
    2,
  );
}

export function combatBank(add, random) {
  reports(add, random);
  mechanisms(add, random);
  contacts(add, random);
  ordnance(add, random);
  hardpoints(add, random);
  // Only actual buttstock contact, not the swing. A compressed shoulder
  // takes the low thump; sling fittings and the spring answer it.
  add(
    "strike",
    0.326,
    (ring, rub, grit) => {
      rub(0, 0.049, 373, 4372, 0.981, 0.0006);
      rub(0.002, 0.185, 76, 1279, 1.526, 0.00081);
      ring(0.002, 0.139, 461, 181, 0.596);
      ring(0.004, 0.263, 184 + random() * 19, 63, 0.891, 0.002);
      rub(0.009, 0.241, 48, 481, 1.219);
      rub(0.048, 0.151, 324, 3137, 0.871, 0.019);
      grit(0.054, 0.079, 12, 5220, 0.346);
      ring(0.089, 0.136, 1146, 1097, 0.292);
      ring(0.103, 0.11, 722, 531, 0.181);
      rub(0.112, 0.198, 211, 2176, 0.62, 0.029);
    },
    2,
  );
}
