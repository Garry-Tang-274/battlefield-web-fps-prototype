// Original foley etched into mono buffers at load time. Each contact is
// one source at runtime, including its grip, grit, after-rattle and release.
// Relative resonances and micro-delays are more distinctive than pitch alone.
import { rng } from "./core.js?rev=20261229-r3";
import {
  combatBank,
  quietBank,
  returnBank,
} from "./combat-audio.js?rev=20261229-r3";
import { coastalBank } from "./coast-audio.js?rev=20261229-r3";
import { navalBank } from "./audio-naval.js?rev=20261229-r3";
import { barrageBank } from "./audio-barrage.js?rev=20261229-r3";
import { rainlineBank } from "./audio-rainline.js?rev=20261229-r3";

const hz = 32000;
const tau = (2 * Math.PI) / hz;

function take(length, random, paint, noise, rate) {
  const radians = (Math.PI * 2) / rate;
  const buffer = new AudioBuffer({
    numberOfChannels: 1,
    length: Math.ceil(length * rate),
    sampleRate: rate,
  });
  const row = buffer.getChannelData(0);

  // A damped mode. Most of the pitch change is in the initial contact.
  function ring(at, duration, start, end, gain, attack = 0.0007) {
    let phase = 0,
      pitch = start,
      level = gain;
    const decay = Math.exp(-6 / (duration * rate)),
      drop = Math.exp(-14 / (duration * rate)),
      from = Math.round(at * rate),
      to = Math.min(row.length, from + duration * rate);
    for (let i = from; i < to; i++) {
      phase += pitch * radians;
      pitch += (end - pitch) * (1 - drop);
      row[i] +=
        Math.sin(phase) * level * Math.min(1, (i - from) / (attack * rate));
      level *= decay;
    }
  }

  // Difference of low passes. Normalize the excitation so a low rumble
  // doesn't lose all its level compared with a bright snap.
  function rub(at, duration, lo, hi, gain, attack = 0.001) {
    const l = 1 - Math.exp(-lo * radians),
      h = 1 - Math.exp(-hi * radians),
      decay = Math.exp(-4.9 / (duration * rate)),
      from = Math.round(at * rate),
      to = Math.min(row.length, from + duration * rate);
    let cursor = Math.floor(random() * noise.length),
      top = 0,
      base = 0,
      soft = 0,
      level = gain * Math.sqrt((2 - h) / h);
    for (let i = from; i < to; i++) {
      const x = noise[cursor++ & (noise.length - 1)];
      top += (x - top) * h;
      base += (x - base) * l;
      soft += (top - base - soft) * h;
      row[i] += soft * level * Math.min(1, (i - from) / (attack * rate));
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
  paint(ring, rub, grit, row, rate);
  for (let i = 0; i < row.length; i++) row[i] = Math.tanh(row[i]);
  return buffer;
}

function boots(add, random) {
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
    add(
      surface,
      wet ? 0.55 : 0.34,
      (ring, rub, grit) => {
        const toe = 0.049 + random() * 0.036;
        // Heel, sole flex, toe. The small jingle is the loose buckle.
        ring(
          0.005,
          0.157,
          (hard ? 152 : 114) * (0.78 + 3.4 * toe),
          hard ? 72 : 54,
          wet ? 0.16 : hard ? 0.49 : 0.423,
          hard ? 0.005 : 0.009,
        );
        rub(0, 0.192, 51, hard ? 648 : 387, 0.655, hard ? 0.006 : 0.01);
        rub(toe, 0.189, 161, 846, 0.44, 0.014);
        ring(toe + 0.062, 0.076, 1850, 1662, 0.032, 0.002);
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
            rub(0.008, 0.077, 600, 4100, 0.47, 0.003);
            ring(0.018, 0.19, 378, 285, 0.21);
            rub(toe, 0.135, 410, 3160, 0.34, 0.011);
            break;
          case "pavement":
            rub(0, 0.139, 690, 4130, 0.38, 0.008);
            grit(toe, 0.138, 19, 3130, 0.19);
            break;
          case "grass":
            rub(0.009, 0.313, 1090, 5760, 0.42, 0.036);
            grit(toe, 0.207, 32, 5050, 0.153);
            break;
          case "sand":
            rub(0, 0.289, 150, 1320, 0.52, 0.026);
            grit(toe * 0.33, 0.248, 50, 2370, 0.224);
            break;
        }
      },
      3,
    );
  }
}

// A small timber deck over an air gap. The plank answers the first
// knock, then the loose slat slips a little as the foot rolls forward.
function freight(add, random) {
  add(
    "wood",
    0.36,
    (ring, rub, grit) => {
      const toe = 0.058 + random() * 0.025;
      const plank = 0.92 + random() * 0.16;
      ring(0.004, 0.145, 139, 72, 0.386, 0.002);
      rub(0, 0.14, 58, 689, 0.43, 0.002);
      rub(0.001, 0.066, 730, 4410, 0.685);
      ring(0.001, 0.151, 232 * plank, 202 * plank, 0.458);
      ring(0.003, 0.106, 528 * plank, 512 * plank, 0.31);
      ring(0.002, 0.064, 1020 * plank, 911 * plank, 0.248);
      rub(0.028, 0.043, 740, 4870, 0.55);
      ring(0.028, 0.097, 722, 682, 0.293);
      ring(0.028, 0.082, 1551, 1497, 0.161);
      rub(toe, 0.133, 134, 901, 0.308, 0.005);
      ring(toe, 0.102, 423, 395, 0.211);
      rub(toe + 0.011, 0.133, 839, 3120, 0.23, 0.011);
      grit(toe + 0.024, 0.138, 15, 1630, 0.166);
      const settle = toe + 0.038 + 0.027 * random();
      for (let i = 0; i < 4; i++) {
        const at = settle + i * 0.009 + 0.005 * random();
        const note = plank * (764 + random() * 520);
        ring(at, 0.034, note, note * 0.97, 0.068);
        rub(at, 0.028, 687, 3910, 0.172);
      }
      ring(settle, 0.105, 249 * plank, 215 * plank, 0.181);
      ring(toe + 0.071, 0.064, 1661, 1532, 0.048);
    },
    3,
  );

  // The palm hits the rim, then the glove slides under load. The knee
  // and the final footfall are separate contacts from the movement arc.
  for (const steel of [false, true]) {
    add(
      steel ? "gripMetal" : "gripWood",
      0.356,
      (ring, rub, grit) => {
        rub(0, 0.069, 174, 2960, 0.61);
        ring(0.001, 0.121, 273, 137, 0.33);
        rub(0.037, 0.294, 311, steel ? 3960 : 1832, 0.57, 0.042);
        if (steel) {
          for (const f of [223, 541, 1182, 1920])
            ring(0.002, 0.307, f * 1.026, f, f > 650 ? 0.267 : 0.302);
          rub(0.002, 0.053, 1829, 7510, 0.427);
          ring(0.104, 0.129, 1314, 993, 0.129, 0.013);
        } else {
          ring(0.003, 0.138, 374, 315, 0.543);
          ring(0.004, 0.098, 864, 771, 0.361);
          ring(0.023, 0.127, 537, 468, 0.498);
          grit(0.069, 0.216, 19, 2171, 0.293);
          for (let i = 0; i < 5; i++) {
            const at = 0.074 + 0.008 * i + i * i * 0.002;
            ring(at, 0.043, 579 + random() * 247, 661, 0.115);
            rub(at, 0.061, 684, 3420, 0.194);
          }
        }
      },
      2,
    );
  }
}

function signals(add) {
  // One dry attack reads through an action transient; the delayed clack
  // and ringing tine stay audible when the next report masks the attack.
  for (const head of [false, true]) {
    add(head ? "precise" : "hit", 0.178, (ring, rub) => {
      rub(0, 0.031, 1350, 10760, 1.53, 0.00017);
      ring(0, 0.079, 486, 167, 0.734, 0.00031);
      ring(0.004, 0.123, 254, 102, 0.669);
      rub(0.014, 0.066, 488, 5290, 1.392, 0.00032);
      ring(0.014, 0.064, 1733, 1484, 0.431);
      ring(0.018, 0.047, 907, 761, 0.375);
      if (head) {
        ring(0.028, 0.146, 2412, 2324, 0.568, 0.00029);
        ring(0.029, 0.103, 3521, 3486, 0.194);
        ring(0.036, 0.118, 1184, 1166, 0.247);
      }
    });
    add(head ? "precisionDown" : "down", 0.493, (ring, rub, grit) => {
      rub(0, 0.041, 580, 8540, 1.497, 0.00019);
      ring(0, 0.254, 213, 65, 0.93);
      ring(0.003, 0.076, 859, 367, 0.475);
      grit(0.004, 0.122, 28, 6973, 0.569);
      rub(0.031, 0.098, 610, 7640, 1.13, 0.00044);
      ring(0.031, 0.113, 1179, 1028, 0.437);
      ring(0.033, 0.177, 693, 634, 0.309);
      ring(0.038, 0.147, 286, 134, 0.544);
      ring(0.047, 0.089, 1850, 1716, 0.183);
      rub(0.071, 0.088, 1250, 7000, 0.603);
      // A short, upward answer cuts through the next round in a burst.
      // The chain pitch moves both parts together, without starting music.
      ring(0.107, 0.196, 1543, 1466, 0.362);
      ring(0.111, 0.37, 745, 733, 0.283, 0.004);
      ring(0.107, 0.333, 153, 61, 0.693, 0.004);
      rub(0.105, 0.273, 148, 2380, 1.097, 0.0006);
      grit(0.11, 0.274, 23, 5840, 0.441);
      if (head) {
        ring(0.022, 0.187, 2281, 2199, 0.365);
        ring(0.023, 0.149, 3331, 3293, 0.158);
        ring(0.131, 0.345, 2211, 2199, 0.267, 0.004);
        ring(0.134, 0.355, 1106, 1099, 0.265, 0.009);
      }
    });
    add(head ? "bullseye" : "plate", 0.489, (ring, rub) => {
      // A dropped plate hits its stop a moment after the strike. The
      // small centre section carries a brighter pair of ringing modes.
      rub(0, 0.075, 618, 6320, 1.01);
      ring(0, 0.28, 231, 169, 0.59);
      for (const f of [568, 934, 2003]) ring(0.007, 0.263, f * 1.019, f, 0.29);
      ring(0.073, 0.126, 487, 263, 0.421);
      ring(0.074, 0.115, 1913, 1731, 0.211);
      ring(0.074, 0.226, 948, 934, 0.274);
      if (head) {
        ring(0.034, 0.4, 1767, 1760, 0.431, 0.004);
        ring(0.097, 0.38, 2657, 2640, 0.327, 0.003);
        ring(0.097, 0.341, 1331, 1320, 0.261, 0.005);
      }
    });
  }
  // First contact on a plate still standing. Keep this separate from
  // hull damage, even if the next round knocks the plate over.
  add("plateTap", 0.207, (ring) => {
    ring(0, 0.064, 3172, 2419, 0.371, 0.00019);
    for (const f of [568, 934, 2003, 3125])
      ring(0.002, 0.201, f * 1.017, f, 0.329);
    ring(0.029, 0.171, 2017, 2003, 0.36);
  });
  add("hull", 0.19, (ring, rub) => {
    rub(0, 0.067, 730, 6800, 1.21, 0.00022);
    ring(0.002, 0.143, 341, 141, 0.723);
    for (const f of [332, 708, 1803]) ring(0.019, 0.159, f * 1.08, f, 0.322);
  });
  add("vehicle", 0.64, (ring, rub, grit) => {
    ring(0, 0.42, 138, 54, 0.987);
    rub(0.008, 0.226, 118, 3260, 1.153);
    ring(0.046, 0.284, 247, 101, 0.84);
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
  // Spot, dispatch and on-station share a radio squelch, but not a call
  // sign. The short spot confirmation remains legible during a reply.
  for (const [kind, first, second, gap] of [
    ["spot", 1218, 1588, 0.058],
    ["send", 472, 943, 0.113],
    ["arrive", 1416, 943, 0.158],
  ]) {
    add(kind, gap + 0.314, (ring, rub, grit) => {
      rub(0, 0.063, 521, 3198, 0.98);
      ring(0.002, 0.077, 564, 414, 0.47);
      rub(0.01, 0.22 + gap, 689, 3650, 0.66, 0.043);
      for (const [at, f] of [
        [0.03, first],
        [gap + 0.027, second],
      ]) {
        ring(at, 0.183, f * 1.006, f, 0.623, 0.005);
        ring(at, 0.172, f * 2.051, f * 2.031, 0.166, 0.002);
      }
      if (kind === "arrive") ring(gap + 0.126, 0.15, 949, 943, 0.55, 0.003);
      grit(gap + 0.164, 0.12, 19, 3060, 0.32);
      rub(gap + 0.175, 0.136, 760, 3750, 0.813);
    });
  }
  for (const armed of [true, false]) {
    add(armed ? "arm" : "clear", 0.54, (ring, rub, grit) => {
      rub(0, 0.127, 210, 3600, 0.74);
      ring(0, 0.184, 236, 141, 0.73);
      grit(0.013, 0.19, 18, 3750, 0.31);
      for (let i = 0; i < 3; i++) {
        const f = 551 * (armed ? 2 + i : 4 - i),
          t = 0.061 + 0.103 * i;
        rub(t, 0.064, 840, 4600, 0.61);
        ring(t, 0.224, f * 1.008, f, 0.58, 0.003);
        ring(t, 0.27, f * 0.501, f * 0.5, 0.23, 0.007);
      }
    });
  }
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
  // Draw an independent window for each band instead of generating white
  // noise per sample on the loading frame. Longer than the longest take;
  // the shared scratch buffer can be released once the bank is painted.
  const noise = new Float32Array(1 << 18);
  for (let i = 0; i < noise.length; i++) noise[i] = random() * 2 - 1;
  const add = (id, length, paint, count = 1, rate = hz) => {
    bank[id] = Array.from({ length: count }, () =>
      take(length, random, paint, noise, rate),
    );
  };
  boots(add, random);
  signals(add);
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
  combatBank(add, random);
  coastalBank(add, random);
  // The hit has already sounded. Follow it with sling travel and the
  // weight of a soft pack hitting the ground, then a small loose fitting.
  add("fallKit", 0.863, (ring, rub, grit) => {
    rub(0.012, 0.44, 133, 1490, 1.13, 0.088);
    rub(0.129, 0.274, 513, 2600, 0.52, 0.054);
    grit(0.108, 0.197, 17, 2460, 0.177);
    rub(0.241, 0.423, 47, 364, 1.36, 0.017);
    ring(0.249, 0.346, 123, 48, 0.894, 0.013);
    rub(0.279, 0.236, 132, 1108, 0.683, 0.041);
    rub(0.315, 0.504, 317, 2611, 0.85, 0.083);
    grit(0.319, 0.354, 31, 2670, 0.155);
    ring(0.369, 0.095, 854, 758, 0.221);
    ring(0.373, 0.136, 1733, 1682, 0.124);
    ring(0.451, 0.092, 1186, 1033, 0.159);
    rub(0.506, 0.34, 238, 1751, 0.44, 0.044);
  });
  // A short intake of air under a cloth pull. The buckle closes as the
  // body comes upright, with no artificial "health restored" chime.
  add("riseKit", 0.858, (ring, rub, grit, row) => {
    // Shape a single rush of air through two moving mouth resonances.
    for (const [lo, hi, width, level] of [
      [443, 782, 294, 0.239],
      [1141, 1820, 405, 0.142],
    ]) {
      const pole = Math.exp(-0.5 * tau * width);
      const gain = level * Math.sqrt(1 - pole * pole);
      let y = 0,
        z = 0;
      for (let i = 0; i < 0.492 * hz; i++) {
        const u = i / (0.492 * hz);
        const at = lo + (hi - lo) * u * (2 - u);
        const v =
          noise[i] + 2 * pole * Math.cos(tau * at) * y - pole * pole * z;
        const env = Math.min(1, 4.1 * u) * (1 - u * u) ** 2;
        row[i] += (v - z) * gain * env;
        z = y;
        y = v;
      }
    }
    rub(0, 0.322, 610, 2450, 0.408, 0.073);
    rub(0.147, 0.371, 940, 3128, 0.378, 0.107);
    rub(0.264, 0.442, 171, 1133, 1.064, 0.098);
    rub(0.357, 0.383, 522, 2893, 0.76, 0.056);
    grit(0.361, 0.219, 32, 2340, 0.178);
    ring(0.492, 0.114, 680, 523, 0.189);
    ring(0.499, 0.088, 1280, 1079, 0.114);
    rub(0.494, 0.117, 293, 2167, 0.391);
    rub(0.529, 0.315, 193, 1170, 0.45, 0.048);
  });
  freight(add, random);
  quietBank(add, random);
  // Electric traverse, two lugs passing under load, then the stop. The
  // closing thunk is a separate take: feed damage can delay it in play.
  add("rammer", 0.73, (ring, rub, grit) => {
    rub(0, 0.146, 220, 2850, 0.78);
    ring(0.009, 0.181, 1120, 596, 0.25);
    ring(0.019, 0.18, 183, 120, 0.51);
    rub(0.07, 0.59, 105, 930, 0.8, 0.065);
    ring(0.074, 0.48, 275, 353, 0.12, 0.035);
    for (let i = 0; i < 9; i++) {
      const t = 0.095 + i * 0.046;
      rub(t, 0.13, 502, 2360, 0.22, 0.014);
      ring(t, 0.115, 162 + 17 * i, 182 + 14 * i, 0.16);
    }
    grit(0.091, 0.383, 22, 3600, 0.18);
    for (const t of [0.271, 0.463]) {
      rub(t, 0.15, 230, 5902, 0.69);
      ring(t + 0.012, 0.214, 537, 410, 0.28);
      ring(t + 0.015, 0.209, 1979, 1864, 0.076);
      rub(t + 0.023, 0.179, 66, 493, 0.74);
    }
  });
  add("breech", 0.375, (ring, rub, grit) => {
    rub(0, 0.151, 403, 5300, 0.94);
    ring(0.006, 0.16, 1226, 762, 0.32);
    rub(0.022, 0.253, 72, 850, 1.11);
    ring(0.021, 0.327, 157, 72, 0.98);
    grit(0.029, 0.178, 18, 3703, 0.325);
    ring(0.082, 0.205, 1012, 941, 0.14);
  });
  add("plateRing", 0.68, (ring, rub, grit) => {
    rub(0, 0.085, 1010, 8490, 1.34);
    ring(0.002, 0.255, 4271, 3443, 0.35);
    ring(0.004, 0.46, 2108, 2043, 0.46);
    rub(0.008, 0.341, 113, 1111, 1.34);
    ring(0.014, 0.51, 780, 634, 0.49);
    ring(0.018, 0.58, 268, 109, 0.86);
    grit(0.054, 0.507, 37, 4881, 0.29);
  });
  // The traverse drive turns continuously, independently of the rammer.
  // Integer orders keep the hum in phase across a one-second loop.
  add(
    "slew",
    1,
    (_ring, _rub, _grit, row) => {
      let low = 0,
        mid = 0;
      for (let i = 0; i < row.length; i++) {
        const t = (i * Math.PI * 2) / row.length;
        const tooth = 23 * t + 0.32 * Math.sin(t * 6);
        const shaft = 174 * t + 0.17 * Math.sin(tooth);
        const hiss = random() * 2 - 1;
        low += (hiss - low) * 0.074;
        mid += (hiss - mid) * 0.34;
        const edge = Math.min(1, i / 224, (row.length - i) / 224);
        row[i] =
          0.153 * Math.sin(shaft) +
          0.098 * Math.sin(shaft * 3 + 0.43 * Math.sin(t * 5)) +
          0.042 * Math.sin(shaft * 6) +
          edge *
            (1 + 0.24 * Math.sin(tooth)) *
            (0.71 * low + 0.41 * (mid - low));
      }
    },
    1,
    16000,
  );
  add("slewStop", 0.167, (ring, rub) => {
    rub(0, 0.112, 162, 941, 0.87, 0.006);
    ring(0.006, 0.153, 168, 86, 0.61, 0.004);
    rub(0.022, 0.091, 492, 3870, 0.627);
    ring(0.024, 0.103, 835, 774, 0.137);
  });
  // Heavy assemblies: a low body blow followed by progressively
  // smaller panels twisting and skipping. This is not a second blast.
  add("airframe", 1.84, (ring, rub, grit) => {
    rock(ring, rub, 0.001, 1.87);
    rub(0, 0.102, 386, 6680, 1.19, 0.0011);
    rub(0.011, 0.74, 34, 293, 2.13, 0.013);
    ring(0.018, 0.74, 91, 47, 0.94, 0.019);
    rub(0.047, 1.52, 51, 427, 1.39, 0.058);
    for (const t of [0.013, 0.057, 0.094, 0.194, 0.337, 0.592, 0.934]) {
      const power = 1.12 - 0.79 * t;
      rub(t, 0.21, 186, 2804, 1.39 * power);
      ring(t, 0.305, 247, 134 + t * 47, 0.82 * power);
      ring(t + 0.008, 0.29, 858 + 544 * t, 569 + 437 * t, 0.49 * power);
      ring(t + 0.011, 0.41, 1658, 1307 + t * 173, 0.29 * power);
      grit(t + 0.023, 0.173, 15, 5950, 0.59 * power);
    }
    rub(0.11, 0.89, 560, 4300, 0.71, 0.046);
    grit(0.31, 1.43, 118, 3420, 0.42);
    rub(0.46, 1.37, 67, 781, 0.69, 0.103);
  });
  // A water strike has a softer initial slap and a much longer curtain
  // of falling spray. Keep it distinct from swimmers and shore wash.
  add("ditching", 2.39, (ring, rub, grit) => {
    ring(0.001, 0.45, 187, 42, 1.06, 0.003);
    rub(0.002, 0.34, 55, 893, 1.57, 0.004);
    rub(0.016, 0.35, 395, 5572, 0.88, 0.016);
    rub(0.02, 1.07, 32, 194, 1.35, 0.029);
    rub(0.069, 1.57, 144, 1370, 1.33, 0.06);
    rub(0.122, 1.13, 1057, 8524, 1.06, 0.09);
    grit(0.12, 1.05, 179, 7710, 0.46);
    rub(0.35, 1.56, 315, 5560, 1.21, 0.16);
    rub(0.59, 1.79, 231, 3691, 1.17, 0.2);
    grit(0.67, 1.62, 147, 5990, 0.34);
    for (let i = 0; i < 48; i++) {
      const t = 0.28 + random() ** 1.56 * 1.57,
        f = 227 + random() * 828;
      ring(t, 0.14, f, f * 1.58, 0.28 * (1.94 - t), 0.001);
      rub(t, 0.19, 187, 3871, 0.48 * (1.94 - t), 0.007);
    }
  });
  navalBank(add, random);
  returnBank(add);
  barrageBank(add, random);
  rainlineBank(add, random);
  // The hit sound leads. A breaker snaps open, the carrier collapses and
  // a smaller spring returns. Keep it separate from the countdown pips.
  add("cutout", 0.286, (ring, rub, grit) => {
    rub(0.062, 0.049, 620, 5880, 0.82);
    ring(0.063, 0.107, 1530, 1230, 0.43);
    ring(0.067, 0.164, 704, 139, 0.8, 0.002);
    grit(0.074, 0.086, 13, 4860, 0.32);
    rub(0.163, 0.079, 310, 3180, 0.61);
    ring(0.164, 0.11, 351, 273, 0.63);
    ring(0.165, 0.096, 2173, 2037, 0.169);
  });
  return bank;
}

function rock(ring, rub, at, level) {
  ring(at, 0.36, 132, 45, level);
  rub(at, 0.31, 45, 670, 0.82 * level);
  rub(at + 0.016, 0.159, 290, 1150, 0.81 * level);
}
