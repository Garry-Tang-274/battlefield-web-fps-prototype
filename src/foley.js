// Original foley etched into mono buffers at load time. Each contact is
// one source at runtime, including its grip, grit, after-rattle and release.
// Relative resonances and micro-delays are more distinctive than pitch alone.
import { rng } from "./core.js?rev=20261216-r7";

const hz = 32000;
const tau = (2 * Math.PI) / hz;

function take(length, random, paint) {
  const buffer = new AudioBuffer({
    numberOfChannels: 1,
    length: Math.ceil(length * hz),
    sampleRate: hz,
  });
  const row = buffer.getChannelData(0);

  // A damped mode. Most of the pitch change is in the initial contact.
  function ring(at, duration, start, end, gain, attack = 0.0007) {
    let phase = 0,
      pitch = start,
      level = gain;
    const decay = Math.exp(-6 / (duration * hz)),
      drop = Math.exp(-14 / (duration * hz)),
      from = Math.round(at * hz),
      to = Math.min(row.length, from + duration * hz);
    for (let i = from; i < to; i++) {
      phase += pitch * tau;
      pitch += (end - pitch) * (1 - drop);
      row[i] +=
        Math.sin(phase) * level * Math.min(1, (i - from) / (attack * hz));
      level *= decay;
    }
  }

  // Difference of low passes. Normalize the excitation so a low rumble
  // doesn't lose all its level compared with a bright snap.
  function rub(at, duration, lo, hi, gain, attack = 0.001) {
    const l = 1 - Math.exp(-lo * tau),
      h = 1 - Math.exp(-hi * tau),
      decay = Math.exp(-4.9 / (duration * hz)),
      from = Math.round(at * hz),
      to = Math.min(row.length, from + duration * hz);
    let top = 0,
      base = 0,
      soft = 0,
      level = gain * Math.sqrt((2 - h) / h);
    for (let i = from; i < to; i++) {
      const x = random() * 2 - 1;
      top += (x - top) * h;
      base += (x - base) * l;
      soft += (top - base - soft) * h;
      row[i] += soft * level * Math.min(1, (i - from) / (attack * hz));
      level *= decay;
    }
  }

  function grit(at, length, count, freq, level) {
    for (let i = 0; i < count; i++) {
      const d = random() ** 1.6;
      rub(
        at + d * length,
        0.008 + random() * 0.025,
        freq * 0.37,
        freq * (0.65 + random()),
        level * (1 - d) * (0.4 + random()),
        0.00035,
      );
    }
  }
  paint(ring, rub, grit, row);
  for (let i = 0; i < row.length; i++) row[i] = Math.tanh(row[i]);
  return buffer;
}

function boots(bank, random) {
  for (const surface of [
    "sand",
    "grass",
    "pavement",
    "slab",
    "metal",
    "water",
  ]) {
    const hard = ["slab", "metal", "pavement"].includes(surface);
    const wet = surface === "water";
    bank[surface] = Array.from({ length: 3 }, () =>
      take(wet ? 0.55 : 0.34, random, (ring, rub, grit) => {
        const toe = 0.058 + random() * 0.027;
        // Heel, sole flex, toe. The small jingle is the loose buckle.
        ring(
          0.005,
          0.157,
          hard ? 154 : 122,
          hard ? 79 : 56,
          wet ? 0.16 : 0.58,
          0.003,
        );
        rub(0, 0.18, 45, hard ? 620 : 360, 0.62, 0.003);
        rub(toe, 0.132, 150, 783, 0.37, 0.005);
        ring(toe + 0.054, 0.055, 1850, 1662, 0.046);
        switch (surface) {
          case "water":
            rub(0, 0.37, 72, 1410, 0.73, 0.023);
            rub(toe, 0.36, 700, 4300, 0.31, 0.038);
            for (let i = 0; i < 34; i++) {
              const f = 209 + random() ** 2 * 1340;
              const at = random() ** 1.8 * 0.319;
              ring(at, 0.078, f, f * 1.41, 0.124 * (1 - at * 2.36), 0.002);
            }
            break;
          case "metal":
            for (const f of [222, 354, 911, 1555])
              ring(0.002, 0.308, f * 1.016, f, 0.14);
            rub(0.004, 0.074, 1300, 7300, 0.48);
            ring(toe, 0.13, 674, 653, 0.15);
            break;
          case "slab":
            rub(0.008, 0.064, 600, 4100, 0.45);
            ring(0.018, 0.19, 378, 285, 0.21);
            rub(toe, 0.092, 410, 3160, 0.31);
            break;
          case "pavement":
            rub(0, 0.095, 690, 4130, 0.35, 0.004);
            grit(toe, 0.099, 19, 3400, 0.22);
            break;
          case "grass":
            rub(0.011, 0.28, 1360, 6400, 0.45, 0.018);
            grit(toe, 0.165, 32, 5050, 0.17);
            break;
          case "sand":
            rub(0, 0.26, 150, 1320, 0.54, 0.016);
            grit(0, 0.26, 50, 2000, 0.26);
            break;
        }
      }),
    );
  }
}

function signals(add) {
  // One dry attack reads through an action transient; the delayed clack
  // and ringing tine stay audible when the next report masks the attack.
  for (const head of [false, true]) {
    add(head ? "precise" : "hit", 0.132, (ring, rub) => {
      rub(0, 0.039, 1100, 10100, 0.83);
      ring(0, 0.064, 383, 258, 0.36);
      rub(0.018, 0.061, 780, 5650, 0.76);
      ring(0.018, 0.069, 1553, 1458, 0.24);
      if (head) ring(0.023, 0.103, 2354, 2324, 0.29);
    });
    add(head ? "precisionDown" : "down", 0.374, (ring, rub, grit) => {
      rub(0, 0.058, 340, 4420, 0.95);
      ring(0, 0.231, 147, 63, 0.65);
      grit(0.006, 0.141, 28, 4700, 0.43);
      rub(0.038, 0.11, 650, 9100, 0.88);
      ring(0.038, 0.129, 1092, 1028, 0.37);
      ring(0.041, 0.193, 673, 635, 0.25);
      ring(0.056, 0.113, 1750, 1716, 0.22);
      rub(0.073, 0.09, 1250, 5800, 0.47);
      ring(0.079, 0.156, 1462, 1445, 0.134);
      grit(0.09, 0.145, 23, 6180, 0.21);
      if (head) {
        ring(0.025, 0.227, 2170, 2154, 0.25);
        ring(0.024, 0.204, 3307, 3293, 0.116);
        ring(0.048, 0.239, 2583, 2570, 0.15);
      }
    });
    add(head ? "bullseye" : "plate", 0.365, (ring, rub) => {
      rub(0, 0.075, 618, 6320, 0.91);
      ring(0, 0.28, 231, 169, 0.55);
      for (const f of [568, 934, 2003]) ring(0.027, 0.263, f * 1.019, f, 0.24);
      if (head) ring(0.089, 0.194, 1860, 1860, 0.22);
    });
  }
  add("hull", 0.19, (ring, rub) => {
    rub(0, 0.058, 1060, 7900, 0.64);
    for (const f of [332, 708, 1803]) ring(0.021, 0.159, f * 1.08, f, 0.34);
  });
  add("vehicle", 0.64, (ring, rub, grit) => {
    ring(0, 0.42, 116, 54, 0.81);
    rub(0.015, 0.19, 141, 2710, 0.84);
    grit(0.033, 0.374, 57, 4010, 0.47);
    for (const f of [314, 736, 1250]) ring(0.061, 0.308, f * 1.021, f, 0.28);
    rub(0.058, 0.149, 891, 5760, 0.86);
    rub(0.14, 0.137, 1030, 7110, 0.71);
    ring(0.142, 0.18, 2319, 2306, 0.128);
    ring(0.18, 0.17, 1314, 1302, 0.154);
  });
  add("assist", 0.186, (ring, rub) => {
    for (const d of [0, 0.061]) {
      rub(d, 0.052, 395, 2140, 0.82);
      ring(d, 0.105, 759, 671, 0.36);
    }
  });
}

// Three distinct devices. The map gives a dry stylus tap, the squad
// channel keys a radio, and the relay closes a much heavier contact.
function communications(add, random) {
  for (const pin of [true, false]) {
    add(pin ? "pin" : "unpin", 0.174, (ring, rub) => {
      rub(0, 0.049, 584, 4870, 0.84);
      ring(0, 0.075, 392, 284, 0.42);
      ring(0.008, 0.094, pin ? 660 : 1081, pin ? 756 : 823, 0.35);
      ring(0.038, 0.129, pin ? 1180 : 639, pin ? 1184 : 529, 0.438);
      rub(0.035, 0.061, 1410, 5750, 0.36);
      if (pin) ring(0.04, 0.086, 2077, 2023, 0.167);
    });
  }
  add("invalid", 0.194, (ring, rub) => {
    for (const at of [0, 0.079]) {
      rub(at, 0.056, 300, 1470, 0.74);
      ring(at, 0.115, 306, 244, 0.53);
      ring(at, 0.082, 662, 566, 0.31);
    }
  });
  // Squelch and the spring return bracket two short, band-limited calls.
  for (const order of [true, false]) {
    add(
      order ? "order" : "dismiss",
      order ? 0.337 : 0.283,
      (ring, rub, grit, row) => {
        const end = order ? 0.171 : 0.117;
        const release = end + 0.076;
        rub(0, 0.046, 480, 3400, 0.73);
        ring(0.004, 0.082, 468, 391, 0.49);
        grit(0.018, 0.068, 14, 2380, 0.29);
        let hi = 0,
          lo = 0,
          mid = 0,
          phase = 0;
        for (let i = 0; i < release * hz; i++) {
          const t = i / hz;
          hi += (random() - 0.5 - hi) * 0.51;
          mid += (hi - mid) * 0.61;
          lo += (mid - lo) * 0.129;
          const key = Math.max(
            0,
            Math.min(1, (t - 0.053) / 0.008, (end - t) / 0.007),
          );
          const gate = Math.min(1, t / 0.024, (release - t) / 0.014);
          const high = order ? t > 0.103 : t < 0.087;
          phase += tau * (high ? 1214 : 748);
          const tone = 0.276 * Math.sin(phase) + 0.071 * Math.sin(2 * phase);
          row[i] += gate * ((mid - lo) * (1.78 - key * 1.22) + tone * key);
        }
        rub(release, 0.044, 530, 4870, 0.68);
        ring(release, 0.086, 395, 284, 0.41);
      },
    );
  }
  add("link", 0.263, (ring, rub) => {
    rub(0, 0.092, 491, 2830, 0.84);
    ring(0, 0.123, 310, 258, 0.52);
    rub(0.083, 0.106, 721, 4260, 0.36);
    for (const at of [0.031, 0.119]) ring(at, 0.144, 1185, 1304, 0.43, 0.003);
  });
  for (const powered of [true, false]) {
    add(powered ? "powered" : "lost", 0.464, (ring, rub, grit, row) => {
      rub(0, 0.103, 226, 2980, 0.85);
      ring(0.006, 0.389, powered ? 98 : 222, powered ? 183 : 77, 0.54, 0.011);
      grit(0.028, 0.118, 24, 3170, 0.29);
      ring(0.052, 0.207, 762, 742, 0.398);
      // Mains hum catches under the contact, then dies away. The reverse
      // action stutters as the relay drops out.
      for (let i = 0; i < 0.26 * hz; i++) {
        const t = i / hz;
        const envelope = Math.min(t * 21, 1, (0.26 - t) * 13);
        const hum =
          0.097 * Math.sin(i * tau * 103) + 0.074 * Math.sin(i * tau * 311);
        row[i] +=
          hum * envelope * (powered ? 1 : Math.abs(Math.sin(i * tau * 17)));
      }
      if (powered) {
        rub(0.13, 0.174, 305, 4140, 0.51);
        ring(0.131, 0.14, 444, 284, 0.43);
        ring(0.139, 0.298, 1123, 1112, 0.51, 0.004);
        ring(0.142, 0.231, 1473, 1483, 0.22, 0.004);
      } else {
        ring(0.116, 0.241, 542, 476, 0.49);
        ring(0.207, 0.234, 336, 298, 0.48);
        rub(0.215, 0.236, 397, 2420, 0.66);
        rub(0.286, 0.103, 963, 4220, 0.51);
      }
    });
  }
}

// The two hoists share a travel time, not a reversed recording: the
// powered lift strains upwards and the descending gate brakes to a stop.
function plant(add, random) {
  for (const up of [false, true]) {
    add(up ? "gateUp" : "gateDown", 2.08, (ring, rub, grit, row) => {
      rock(ring, rub, 0, 0.64);
      ring(0.034, 0.35, 447, 381, 0.28);
      rub(0.047, 0.38, 820, 5390, 0.67, 0.025);
      let phase = 0,
        air = 0;
      for (let i = 0; i < 1.63 * hz; i++) {
        const t = i / hz;
        const pull = Math.min(1, t / 0.31, (1.63 - t) / 0.29);
        const drive = (up ? 42 + 31 * t : 73 - 21 * t) * (0.53 + 0.47 * pull);
        phase += tau * drive;
        air += (random() - 0.5 - air) * 0.117;
        const gear = 0.8 + 0.2 * Math.cos(phase / 6);
        row[i] +=
          pull *
          gear *
          (0.27 * Math.sin(phase) +
            0.19 * Math.sin(phase * 2.14) +
            0.057 * Math.sin(phase * 6.33) +
            1.07 * air);
      }
      for (let i = 0; i < 9; i++) {
        const at = 0.16 + i * 0.153 + random() * 0.031;
        ring(at, 0.16, 202, 138, 0.16);
        rub(at, 0.088, 330, 2440, 0.38);
      }
      rub(1.383, 0.415, 650, 6720, 0.53, 0.053);
      ring(1.563, 0.127, 775, 726, 0.14);
      rub(1.559, 0.11, 427, 4420, 0.63);
      rock(ring, rub, 1.634, up ? 0.91 : 1.39);
      for (const f of [159, 340, 962])
        ring(1.65, 0.38, f * 1.03, f, f > 500 ? 0.11 : 0.28);
      rub(1.708, 0.124, 370, 2840, 0.64);
      grit(1.654, 0.274, 42, 4220, 0.44);
    });
  }
  // Integer cycles over the loop and a short fade on the noise only.
  add("fan", 3, (_ring, _rub, _grit, row) => {
    let air = 0,
      body = 0,
      wash = 0;
    for (let i = 0; i < row.length; i++) {
      const phase = (2 * Math.PI * i) / row.length;
      const wind = random() - 0.5;
      air += (wind - air) * 0.095;
      body += (wind - body) * 0.032;
      wash += (air - wash) * 0.157;
      const rush =
        0.71 + 0.23 * Math.sin(5 * phase) + 0.06 * Math.sin(2 * phase);
      const fade = Math.min(1, i / 262, (row.length - i) / 262);
      row[i] =
        rush *
        (fade * (1.67 * wash + 2.11 * body) +
          0.116 * Math.sin(158 * phase) +
          0.082 * Math.sin(325 * phase) +
          0.043 * Math.sin(486 * phase));
    }
  });
}

function parachute(add, random) {
  // Deployment is a single envelope: unfurl, inflation snap, then the
  // harness taking the pilot's weight. It never repeats during descent.
  add("inflate", 0.83, (ring, rub, grit) => {
    rub(0, 0.501, 221, 2560, 0.87, 0.043);
    rub(0.027, 0.612, 48, 612, 1.63, 0.129);
    grit(0.049, 0.183, 28, 2480, 0.297);
    rub(0.124, 0.578, 79, 2280, 0.94, 0.092);
    rub(0.185, 0.493, 26, 293, 1.24, 0.045);
    ring(0.221, 0.382, 108, 47, 0.88, 0.016);
    rub(0.234, 0.223, 133, 1971, 0.58, 0.012);
    for (const at of [0.294, 0.367]) {
      rub(at, 0.194, 237, 1980, 0.64, 0.006);
      ring(at, 0.113, 623, 786, 0.26);
      ring(at + 0.012, 0.124, 1637, 1542, 0.122);
    }
    rub(0.322, 0.486, 80, 850, 0.74, 0.079);
  });
  // A short creak when a control line first takes tension, not a squeak
  // on every steering frame.
  add("riser", 0.312, (ring, rub, grit) => {
    rub(0, 0.219, 183, 1480, 0.77, 0.016);
    grit(0.031, 0.132, 28, 2180, 0.4);
    for (let i = 0; i < 6; i++) {
      const t = 0.037 + 0.012 * i + i * i * 0.0018;
      ring(t, 0.082, 257 + i * 47, 329 + i * 52, 0.218);
      rub(t, 0.053, 476, 3640, 0.46);
    }
    ring(0.174, 0.098, 872, 815, 0.112);
    rub(0.178, 0.126, 130, 734, 0.77);
  });
  // Irregular groups of folds catching and releasing. Leave both ends
  // quiet to allow seamless speed changes over a long drop.
  add("silk", 3.74, (ring, rub, grit) => {
    for (const at of [0.047, 0.686, 1.119, 1.873, 2.219, 2.996]) {
      const size = 0.42 + 0.55 * random();
      rub(at, 0.714, 42, 476, 0.84 * size, 0.081);
      const folds = 2 + Math.floor(random() * 2);
      for (let i = 0; i < folds; i++) {
        const t = at + 0.108 * i + 0.08 * random();
        const level = size * (0.46 + 0.54 * random());
        rub(t, 0.364, 73, 1130, 1.28 * level, 0.039);
        rub(t + 0.042, 0.142, 435, 2550, 0.46 * level, 0.013);
        ring(t + 0.038, 0.203, 145 + 40 * random(), 58, 0.54 * level, 0.009);
        grit(t + 0.027, 0.112, 5, 1430, 0.147 * level);
      }
    }
  });
}

function airlift(add, latch) {
  // The intercom calls share a narrow metallic overtone above the rotor
  // wash. Opening vents first; cancelling runs down into the spring catch.
  for (const open of [true, false]) {
    add(
      open ? "bayOpen" : "bayClose",
      open ? 0.436 : 0.337,
      (ring, rub, grit) => {
        rub(0, 0.087, 390, 3720, 0.77);
        ring(0.006, 0.143, 593, 471, 0.49);
        if (open) {
          rub(0.023, 0.384, 687, 4910, 0.97, 0.052);
          ring(0.029, 0.345, 122, 303, 0.53, 0.036);
          grit(0.117, 0.117, 16, 3430, 0.34);
        } else {
          rub(0.041, 0.193, 315, 2910, 0.68, 0.02);
          rub(0.164, 0.143, 165, 2457, 0.87);
          ring(0.167, 0.148, 421, 175, 0.73);
        }
        const notes = open
          ? [
              [0.081, 913],
              [0.202, 1355],
            ]
          : [
              [0.023, 1204],
              [0.109, 664],
            ];
        for (const [t, f] of notes) {
          ring(t, 0.213, f * 1.038, f, 0.49, 0.006);
          ring(t, 0.144, f * 2.13, f * 2.06, 0.163, 0.003);
        }
      },
    );
  }
  // One weight settling into the webbing; the buckle closes just after.
  add("harness", 0.358, (ring, rub, grit, row) => {
    row.set(latch, Math.round(0.113 * hz));
    ring(0, 0.248, 247, 103, 0.63, 0.004);
    rub(0, 0.259, 90, 1330, 0.92, 0.009);
    rub(0.023, 0.218, 451, 3540, 0.68, 0.049);
    grit(0.046, 0.1, 13, 3220, 0.29);
    ring(0.155, 0.187, 1444, 1362, 0.33);
  });
  add("bayGo", 0.302, (ring, rub, grit) => {
    grit(0, 0.068, 16, 3440, 0.314);
    for (const at of [0, 0.076]) {
      rub(at, 0.086, 510, 4500, 0.63);
      ring(at + 0.002, 0.134, 1776, 1732, 0.55, 0.003);
      ring(at + 0.003, 0.137, 1187, 1154, 0.46, 0.003);
    }
    rub(0.103, 0.189, 270, 2230, 0.93, 0.029);
    ring(0.114, 0.179, 430, 305, 0.38, 0.018);
  });
  // A hollow tread on the ramp followed by a lower, softer step off.
  add("ramp", 0.382, (ring, rub, grit) => {
    rub(0, 0.139, 185, 3150, 0.96, 0.003);
    for (const f of [173, 357, 935]) ring(0.004, 0.243, f * 1.08, f, 0.336);
    rub(0.018, 0.109, 1290, 5780, 0.7, 0.005);
    ring(0.023, 0.132, 1876, 1671, 0.291);
    grit(0.044, 0.208, 16, 4940, 0.39);
    rub(0.138, 0.218, 317, 2700, 0.88, 0.016);
    ring(0.144, 0.214, 172, 75, 0.81, 0.006);
    rub(0.16, 0.21, 67, 702, 0.73);
  });
}

export function foleyBank() {
  const random = rng(4943),
    bank = {};
  const add = (id, length, paint) => {
    bank[id] = [take(length, random, paint)];
  };
  boots(bank, random);
  signals(add);
  add("clang", 0.327, (ring, rub, grit) => {
    rub(0, 0.071, 906, 4880, 0.98);
    for (const f of [666, 1055, 2213]) ring(0, 0.293, f * 1.041, f, 0.19);
    grit(0.032, 0.18, 12, 6095, 0.32);
  });
  add("cloth", 0.31, (ring, rub, grit) => {
    rub(0, 0.248, 210, 1310, 0.72, 0.027);
    rub(0.067, 0.184, 510, 3570, 0.44, 0.029);
    grit(0.081, 0.14, 16, 2740, 0.21);
    ring(0.135, 0.061, 1421, 1285, 0.069);
  });
  add("waterfall", 0.28, (ring, rub, grit) => {
    rub(0, 0.154, 1910, 8140, 0.57);
    grit(0.038, 0.197, 39, 4780, 0.47);
    rub(0.061, 0.209, 610, 2830, 0.37, 0.018);
  });
  add("catch", 0.27, (ring, rub, grit) => {
    rub(0, 0.062, 243, 3420, 0.85);
    ring(0, 0.096, 389, 236, 0.53);
    grit(0.038, 0.082, 17, 5780, 0.42);
    rub(0.096, 0.098, 450, 6900, 0.92);
    ring(0.097, 0.14, 1978, 1720, 0.21);
    ring(0.122, 0.093, 674, 581, 0.25);
  });
  add("latch", 0.172, (ring, rub, grit) => {
    rub(0, 0.063, 617, 4891, 0.74);
    grit(0, 0.051, 14, 4680, 0.53);
    ring(0.037, 0.091, 1110, 1031, 0.34);
    ring(0.042, 0.104, 2414, 2310, 0.19);
    rub(0.047, 0.124, 110, 1840, 1.13);
  });
  add("swish", 0.41, (ring, rub) => {
    rub(0, 0.359, 75, 620, 1.61, 0.081);
    rub(0.032, 0.354, 245, 2390, 0.72, 0.071);
    ring(0.047, 0.288, 134, 62, 0.44, 0.044);
  });
  add("skid", 0.71, (ring, rub, grit) => {
    rub(0, 0.68, 50, 741, 0.89, 0.044);
    rub(0.054, 0.599, 463, 3160, 0.41, 0.034);
    grit(0.041, 0.63, 80, 2680, 0.37);
    rock(ring, rub, 0, 0.53);
  });
  add("press", 0.62, (ring, rub, grit) => {
    rock(ring, rub, 0, 1);
    grit(0.031, 0.403, 22, 2800, 0.25);
    rub(0.135, 0.136, 770, 3990, 0.57);
    ring(0.046, 0.39, 203, 194, 0.41);
    ring(0.051, 0.438, 450, 442, 0.26);
    ring(0.148, 0.145, 1011, 998, 0.18);
    rub(0.213, 0.34, 1024, 5410, 0.26, 0.041);
  });
  add("pulse", 0.456, (ring, rub) => {
    for (const [t, level] of [
      [0, 1],
      [0.164, 0.58],
    ]) {
      ring(t, 0.26, 93, 46, level, 0.016);
      rub(t, 0.19, 24, 227, 0.52 * level, 0.016);
    }
  });
  add("breath", 0.92, (ring, rub) => {
    rub(0, 0.59, 411, 1210, 0.66, 0.126);
    rub(0.276, 0.603, 257, 892, 0.83, 0.098);
    rub(0.311, 0.51, 692, 3360, 0.36, 0.1);
  });
  plant(add, random);
  // A light electric rotor pair with slightly different speeds. The
  // tonal layers close on whole cycles, the turbulence fades at the seam.
  add("courier", 2, (_ring, _rub, _grit, row) => {
    let air = 0,
      low = 0;
    for (let i = 0; i < row.length; i++) {
      const t = (2 * Math.PI * i) / row.length;
      air += (random() - 0.5 - air) * 0.32;
      low += (air - low) * 0.078;
      const beat = 0.74 + 0.19 * Math.sin(15 * t) + 0.07 * Math.cos(11 * t);
      const fade = Math.min(1, i / 350, (row.length - 1 - i) / 350);
      row[i] =
        beat *
        (fade * (0.86 * air + 0.51 * low) +
          0.143 * Math.sin(283 * t + 0.56 * Math.sin(5 * t)) +
          0.122 * Math.sin(289 * t) +
          0.057 * Math.sin(578 * t) +
          0.026 * Math.sin(1132 * t));
    }
  });
  // A broad initial roll, then softer, lower returns off the island ridge.
  add("thunder", 4.8, (_ring, rub) => {
    rub(0, 1.4, 60, 547, 0.43, 0.063);
    rub(0.047, 3.9, 27, 155, 1.05, 0.14);
    rub(0.21, 1.15, 60, 270, 0.53, 0.057);
    rub(0.46, 3.48, 31, 123, 0.83, 0.24);
    rub(1.04, 2.89, 30, 112, 0.64, 0.19);
    rub(1.49, 3.28, 30, 90, 0.46, 0.37);
  });
  communications(add, random);
  parachute(add, random);
  airlift(add, bank.latch[0].getChannelData(0));
  return bank;
}

function rock(ring, rub, at, level) {
  ring(at, 0.36, 132, 45, level);
  rub(at, 0.31, 45, 670, 0.82 * level);
  rub(at + 0.016, 0.159, 290, 1150, 0.81 * level);
}
