import { rng } from "./core.js?rev=20261220-r1";
import { srgb } from "./art.js?rev=20261220-r1";
const T = globalThis.THREE;

const black = 0x303037,
  coal = 0x474243,
  steel = 0x777778,
  bright = 0xb3aea0,
  rust = 0x92583b,
  brass = 0xb98453,
  rubber = 0x292931;
const sides = [-1, 1];
const axis = new T.Object3D();

// Blueprints are compiled once. Dimensions are local to the neutral hull;
// each line of armour, tail section and wheel spins as one rigid assembly.
export function wreckKit(c) {
  const parts = [];
  const rng0 = rng(Math.round(c.halfLength * 9317));
  const w = c.halfWidth,
    l = c.halfLength,
    tank = c.id === "orca";
  const paint = tank
    ? 0x485663
    : c.id === "kite"
      ? 0xa13f2e
      : c.tracked
        ? 0x5d5b48
        : c.jet
          ? 0x7b878e
          : c.tilt
            ? 0x5c625a
            : c.air
              ? 0x485f6b
              : c.amphibious
                ? 0x596868
                : 0x685e4c;
  let part;
  function body(type, x, z, lift, radius, kick, shadowX, shadowZ) {
    part = { type, x, z, lift, radius, kick, shadowX, shadowZ, items: [] };
    parts.push(part);
    return part;
  }
  function shape(
    kind,
    tint,
    x,
    y,
    z,
    width,
    height,
    depth,
    yaw = 0,
    pitch = 0,
    roll = 0,
    lod = 0,
  ) {
    axis.position.set(x, y, z);
    axis.scale.set(width, height, depth);
    axis.rotation.set(pitch, yaw, roll, "YXZ");
    axis.updateMatrix();
    part.items.push({
      kind,
      tint: srgb(tint).multiplyScalar(0.89 + rng0() * 0.24),
      matrix: axis.matrix.clone(),
      lod,
    });
  }
  const rail = (...a) => shape(0, ...a),
    panel = (...a) => shape(1, ...a);
  function wheel(x, y, z, d, h, lean = 0, yaw = 0, lod = 1) {
    shape(2, 0x929088, x, y, z, d, h, d, yaw, 0, lean, lod);
  }
  function looseWheel(x, z, d, side) {
    body("wheel", x, z, 0.44, d * 0.35, 3.45, d * 1.69, d * 1.6);
    wheel(0, d * 0.136, 0, d, d * 0.25, side * 0.085);
  }
  function slats(x, y, z, span, n, step, angle = 0) {
    for (let i = 0; i < n; i++)
      rail(
        i % 3 ? steel : coal,
        x,
        y + 0.007 * i,
        z + step * i,
        span,
        0.044,
        0.057,
        angle,
        0.33,
        0,
        2,
      );
  }
  function cable(x, y, z, length, a, bend) {
    const d = length / 7;
    for (let i = 0; i < 7; i++) {
      const arc = a + bend * Math.sin(i * 0.76),
        dx = Math.sin(arc) * d,
        dz = Math.cos(arc) * d;
      rail(
        i === 6 ? brass : rubber,
        x + dx * 0.5,
        y + 0.024 * Math.sin(i * 0.69),
        z + dz * 0.5,
        0.039,
        0.042,
        d * 1.16,
        arc,
        -0.057 * Math.cos(i * 0.69),
        0,
        2,
      );
      x += dx;
      z += dz;
    }
  }
  function hoop(x, z, r, n, y) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      if (i === 4 || i === 5) continue;
      rail(
        i % 4 ? steel : rust,
        x + r * Math.sin(a),
        y + 0.031 * Math.sin(i * 2),
        z + r * Math.cos(a),
        (6.45 * r) / n,
        0.094,
        0.11,
        a,
        0.1 * Math.sin(i),
        0.11 * Math.cos(i),
        1,
      );
    }
  }
  function undercarriage(width, length) {
    for (const s of sides) {
      rail(
        coal,
        width * s,
        0.093,
        0,
        0.166,
        0.186,
        length * 2,
        0.026 * s,
        0.014 * s,
      );
      rail(
        steel,
        width * s,
        0.183,
        0.1,
        0.075,
        0.04,
        length * 1.89,
        0.026 * s,
        0.01 * s,
        0,
        1,
      );
    }
    for (let i = -2; i <= 2; i++)
      rail(
        i % 2 ? black : coal,
        0.015,
        0.115,
        i * length * 0.44,
        width * 2.27,
        0.13,
        0.135,
        0.025 * i,
        0.03,
        0,
        1,
      );
  }
  body("keel", 0, 0, 0.22, Math.max(0.28, w * 0.56), 0.31, w * 3.56, l * 3.12);
  if (c.tracked) {
    undercarriage(w * 0.48, l * 0.85);
    // Sawn-open glacis, engine bay, split exhaust and a stripped bearing race.
    panel(black, 0, 0.104, 0, w * 1.66, 0.16, l * 1.85);
    cable(-0.53, 0.252, -0.76, 2.13, 0.093, 1.13);
    cable(0.16, 0.173, -0.89, 1.76, 0.41, -1.61);
    panel(
      paint,
      0.03,
      0.242,
      -l * 0.64,
      w * 1.57,
      0.16,
      l * 0.58,
      0.047,
      -0.13,
      0.018,
    );
    panel(
      coal,
      -0.09,
      0.204,
      l * 0.53,
      w * 1.58,
      0.16,
      l * 0.75,
      -0.041,
      0.05,
      -0.04,
    );
    hoop(-0.05, -0.39, w * (tank ? 0.45 : 0.28), tank ? 15 : 10, 0.239);
    for (const s of sides) {
      rail(
        steel,
        s * w * 0.545,
        0.211,
        -l * 0.38,
        0.115,
        0.09,
        l * 0.89,
        0.06 * s,
        0.015,
        0,
        1,
      );
      rail(
        rust,
        s * w * 0.53,
        0.225,
        l * 0.6,
        0.17,
        0.159,
        1.24,
        0.11 * s,
        0.06 * s,
      );
      rail(
        black,
        s * w * 0.54,
        0.27,
        l * 0.76,
        0.198,
        0.18,
        0.13,
        0.11 * s,
        0.08 * s,
        0,
        2,
      );
      slats(s * w * 0.235, 0.243, l * 0.44, w * 0.31, 7, 0.119, 0.041 * s);
      rail(
        bright,
        s * w * 0.39,
        0.248,
        -l * 0.78,
        0.33,
        0.03,
        0.112,
        0.073 * s,
        -0.14,
        0.04 * s,
        1,
      );
    }
    for (const s of sides) {
      const d = tank ? 0.58 : 0.554;
      body(
        "track",
        w * 0.695 * s,
        0.06,
        0.291,
        0.39,
        s < 0 ? 0.31 : 0.82,
        w * 0.89,
        l * 2.38,
      );
      rail(black, 0, 0.087, 0, 0.358, 0.153, l * 1.67, 0.042 * s, 0.013);
      const links = tank ? 24 : 21;
      for (let i = 0; i < links; i++) {
        if ((i >= 3 && i <= 5 && s > 0) || (i >= links - 5 && s < 0)) continue;
        const u = i / (links - 1);
        rail(
          i % 4 === 0 ? rust : steel,
          (u - 0.5) * s * 0.15,
          0.046 + 0.028 * Math.cos(19 * u),
          (u - 0.5) * l * 1.82,
          0.557,
          0.087,
          0.178,
          0.039 * s + 0.04 * Math.sin(i),
          (0.031 * i) / links,
          0.07 * s,
          1,
        );
      }
      const wheels = tank ? 9 : 8;
      for (let i = 0; i < wheels; i++) {
        if (i === (s < 0 ? 1 : wheels - 2)) continue;
        const z = (i / (wheels - 1) - 0.5) * l * 1.59;
        const twist = rng0() - 0.5;
        wheel(
          s * 0.041,
          0.174 + 0.026 * Math.cos(i),
          z,
          d,
          d * 0.37,
          -s * (0.71 + twist * 0.41),
          0.18 * Math.sin(i),
          i % 3 ? 1 : 0,
        );
        if (i % 2 === 0) {
          const k = s * twist;
          rail(
            paint,
            -s * 0.19,
            0.291,
            z,
            0.34,
            0.113,
            d * 1.15,
            0.08 + k * 0.44,
            0.19 * k,
            0.39 * s,
            1,
          );
          rail(
            i % 4 ? steel : bright,
            -s * 0.186,
            0.359,
            z - 0.09,
            0.21,
            0.016,
            0.064,
            0.08 + k * 0.44,
            0.19 * k,
            0.39 * s,
            2,
          );
        }
      }
    }
    body("link", -w * 0.91, l * 0.68, 0.257, 0.29, 1.91, 1.26, 2.4);
    for (let i = 0; i < 6; i++) {
      const a = i * 0.219;
      rail(
        rust,
        0.91 * Math.cos(a) - 0.84,
        0.057,
        0.91 * Math.sin(a) - 0.41,
        0.51,
        0.095,
        0.166,
        -a,
        0.108,
        0.057,
        1,
      );
      rail(
        steel,
        0.91 * Math.cos(a) - 0.79,
        0.129,
        0.91 * Math.sin(a) - 0.41,
        0.34,
        0.052,
        0.089,
        -a,
        0.108,
        0.057,
        2,
      );
    }
    looseWheel(w * 0.79, -l * 0.59, 0.62, 1);
    looseWheel(-w * 0.72, l * 0.58, 0.59, -1);
    body(
      "turret",
      0.09,
      -0.34,
      tank ? 1.62 : 1.36,
      0.46,
      tank ? 2.18 : 2.65,
      tank ? 3.36 : 2.48,
      tank ? 3.1 : 2.18,
    );
    const span = tank ? 1.84 : 1.17;
    panel(paint, 0, 0.156, 0.04, span, 0.334, span * 0.95, -0.12, -0.012, 0.08);
    panel(
      coal,
      -span * 0.17,
      0.227,
      -0.03,
      span * 0.53,
      0.211,
      span * 0.96,
      0.14,
      0.039,
      -0.21,
    );
    wheel(0.22, 0.209, 0.25, span * 0.42, 0.11, 0.22, 0.24);
    cable(0.22, 0.319, -0.18, 1.64, -0.55, 1.65);
    rail(
      black,
      0.11,
      0.15,
      -span * 0.44,
      span * 0.43,
      0.25,
      0.64,
      0.067,
      -0.04,
      0.13,
    );
    const bore = tank ? 0.226 : 0.125,
      length = tank ? 2.44 : 1.11;
    rail(
      steel,
      0.1,
      0.146,
      -0.56 - length * 0.5,
      bore,
      bore * 0.92,
      length,
      0.035,
      -0.034,
      0.26,
    );
    rail(
      black,
      0.067,
      0.159,
      -0.71 - length * 0.25,
      bore * 1.23,
      bore * 1.14,
      length * 0.54,
      0.04,
      -0.049,
      0.035,
      1,
    );
    for (let i = 0; i < 5; i++)
      rail(
        i % 2 ? steel : coal,
        0.069,
        0.147,
        -0.948 - i * length * 0.124,
        bore * 1.3,
        bore * 1.27,
        0.068,
        0.08,
        -0.04,
        0.041,
        2,
      );
    rail(
      paint,
      0.03,
      0.125,
      -0.56 - length,
      bore * 1.56,
      bore * 1.26,
      0.422,
      0.14,
      -0.081,
      0.16,
    );
    rail(
      black,
      0,
      0.11,
      -0.767 - length,
      bore * 1.06,
      bore * 0.74,
      0.042,
      0.14,
      -0.079,
      0.16,
      1,
    );
    for (let i = 0; i < 3; i++)
      rail(
        i ? rust : brass,
        0.026,
        0.277,
        -0.461 - length - 0.078 * i,
        bore * 1.24,
        0.016,
        0.039,
        0.14,
        0,
        0.15,
        2,
      );
    if (!tank) {
      body("ramp", 0, 2.6, 0.83, 0.31, 2.14, 2.91, 1.95);
      panel(paint, 0, 0.099, 0, 1.86, 0.21, 1.41);
      for (const s of sides)
        rail(
          steel,
          s * 0.6,
          0.171,
          0,
          0.098,
          0.084,
          1.24,
          0.051 * s,
          -0.041,
          0.02,
          1,
        );
    }
  } else if (c.air) {
    const reach = c.jet ? c.wing : c.tilt ? 4.8 : c.id === "kite" ? 2.51 : 1.37;
    undercarriage(w * 0.31, l * 0.57);
    panel(
      coal,
      0.02,
      0.146,
      -l * 0.088,
      w * 1.28,
      0.29,
      l * 1.36,
      0.049,
      -0.016,
      0.058,
    );
    panel(
      paint,
      0.13,
      0.185,
      -l * 0.462,
      w * 0.91,
      0.245,
      l * 0.63,
      -0.13,
      0.054,
      -0.087,
    );
    cable(-0.33, 0.257, -l * 0.68, 2.57, 0.22, 0.79);
    cable(0.42, 0.216, -l * 0.32, 2.41, -0.09, -1.21);
    for (const s of sides) {
      // Cockpit bows flattened onto the side sill, with missing glazing.
      rail(
        steel,
        s * w * 0.32,
        0.231,
        -l * 0.441,
        0.085,
        0.115,
        l * 0.74,
        0.113 * s,
        0.036,
        0.04,
      );
      for (let i = 0; i < 4; i++)
        rail(
          i === 2 ? paint : steel,
          s * w * 0.19,
          0.284,
          -l * (0.66 - i * 0.139),
          w * 0.452,
          0.062,
          0.082,
          0.21 * s,
          0.1,
          0.22 * s,
          1,
        );
      rail(
        black,
        s * w * 0.39,
        0.209,
        l * 0.197,
        0.39,
        0.269,
        l * 0.74,
        0.143 * s,
        -0.06,
        0.09,
      );
      panel(
        paint,
        s * w * 0.396,
        0.286,
        l * 0.179,
        0.493,
        0.146,
        l * 0.52,
        0.15 * s,
        -0.02,
        0.23 * s,
      );
      slats(s * w * 0.37, 0.345, l * 0.19, 0.32, 4, 0.078, 0.145 * s);
    }
    if (!c.jet) {
      wheel(0.02, 0.281, 0.15, 0.719, 0.184, 0.055, 0.25, 0);
      if (!c.tilt)
        for (let i = 0; i < 3; i++) {
          const a = 0.41 + i * 2.092;
          rail(
            steel,
            Math.sin(a) * 0.63,
            0.29,
            Math.cos(a) * 0.63,
            0.1,
            0.063,
            1.06,
            a,
            0.133,
            0.24,
            1,
          );
        }
    }
    for (const s of sides) {
      body("wing", s * w * 0.71, 0.062, 1.18, 0.32, 2.64, 1.91, 2.76);
      const span = reach * 0.659;
      panel(
        s > 0 ? paint : coal,
        0,
        0.12,
        0,
        span,
        0.217,
        Math.max(0.64, span * 0.55),
        -0.16 * s,
        0.131,
        0.012,
      );
      rail(
        steel,
        0,
        0.11,
        -0.368,
        span * 1.035,
        0.121,
        0.123,
        -0.16 * s,
        0.06,
        0.023 * s,
      );
      if (!c.jet) {
        rail(
          black,
          s * 0.17,
          0.198,
          -0.043,
          0.295,
          0.271,
          1.61,
          0.066 * s,
          -0.07,
          0.12 * s,
        );
        rail(
          paint,
          s * 0.16,
          0.24,
          -0.372,
          0.314,
          0.25,
          0.12,
          0.061 * s,
          -0.07,
          0.116 * s,
          1,
        );
      }
      if (c.tilt) wheel(s * 0.99, 0.19, 0.15, 0.84, 0.167, 0.166, 0.047);
    }
    body("tail", 0, l * 0.597, 1.42, 0.321, 2.02, 1.97, l * 1.33);
    rail(coal, 0, 0.166, 0, 0.39, 0.261, l * 0.91, 0.096, 0.031);
    panel(
      paint,
      0.03,
      0.223,
      l * 0.282,
      w,
      0.14,
      l * 0.52,
      -0.27,
      0.09,
      -0.071,
    );
    for (let i = 0; i < 3; i++)
      rail(
        i === 1 ? bright : paint,
        0.017,
        0.182,
        0.07 + i * 0.103,
        0.418,
        0.272,
        0.056,
        0.1,
        0.03,
        0,
        1,
      );
    if (c.rotor)
      for (const s of sides) {
        const d = Math.min(3.56, 0.57 * c.rotor);
        body(
          "blade",
          s * 1.15,
          -s * 0.24,
          c.roof * 0.92,
          0.22,
          4.32,
          1.08,
          3.32,
        );
        rail(black, 0, 0.064, 0, 0.213, 0.082, d, 0.195, 0.013, 0.12);
        rail(
          paint,
          s * 0.027,
          0.108,
          0.361,
          0.185,
          0.03,
          0.42,
          0.195,
          0.04,
          0.11,
          1,
        );
        rail(
          bright,
          s * 0.027,
          0.111,
          0.164,
          0.175,
          0.03,
          0.047,
          0.195,
          0.03,
          0.11,
          1,
        );
      }
    looseWheel(-w * 0.48, -l * 0.34, 0.49, -1);
  } else if (c.amphibious) {
    undercarriage(w * 0.61, l * 0.773);
    panel(paint, 0, 0.182, 0, w * 1.58, 0.261, l * 1.36, 0.054, 0.034, 0.02);
    for (const s of sides) {
      body("sponson", s * w * 0.71, 0, 0.357, 0.425, 1.058, 1.9, l * 2.31);
      rail(
        c.foil ? coal : rubber,
        0,
        0.133,
        0,
        0.569,
        0.24,
        l * 1.7,
        0.068 * s,
        0.01,
      );
      rail(paint, 0, 0.227, 0.047, 0.313, 0.12, l * 1.58, 0.071 * s, 0.013);
      for (let i = -3; i <= 3; i++)
        rail(
          steel,
          s * 0.018,
          0.259,
          i * l * 0.215,
          0.428,
          0.079,
          0.091,
          0,
          0.059,
          0.24 * s,
          1,
        );
      wheel(0, 0.173, l * 0.689, 0.644, 0.21, 0.301);
    }
  } else if (c.walker) {
    panel(paint, 0, 0.187, 0, 2.34, 0.31, 2.13);
    hoop(0, 0, 0.67, 12, 0.219);
    for (const s of sides)
      for (const t of sides) {
        body("leg", s * 0.97, t * 0.899, 0.823, 0.361, 1.219, 1.54, 2.62);
        rail(coal, 0, 0.112, 0, 0.501, 0.19, 1.919, 0.51 * s * t);
        rail(
          steel,
          s * 0.121,
          0.216,
          -0.07,
          0.154,
          0.124,
          1.19,
          0.51 * s * t,
          -0.09,
        );
        wheel(0, 0.169, 0, 0.646, 0.245, 0.211, 0.03);
        panel(paint, 0.331 * s, 0.162, 0.51 * t, 0.78, 0.21, 0.711);
      }
  } else {
    const truck = c.id === "atlas",
      bike = c.bike;
    undercarriage(w * 0.48, l * 0.823);
    panel(black, 0, 0.14, 0, w * 1.51, 0.154, l * 1.38);
    panel(
      paint,
      0,
      0.213,
      -l * 0.641,
      w * 1.51,
      0.171,
      l * 0.62,
      0.1,
      -0.064,
      0.091,
    );
    slats(0, 0.298, -l * 0.717, w * 0.929, 5, 0.079, 0.106);
    for (const s of sides) {
      rail(
        steel,
        s * w * 0.59,
        0.226,
        0.09,
        0.065,
        0.066,
        l * 1.41,
        0.08 * s,
        -0.02,
        0.061 * s,
      );
      rail(
        coal,
        s * w * 0.381,
        0.254,
        -l * 0.131,
        w * 0.912,
        0.079,
        0.071,
        -0.59 * s,
        0.01,
        0.204 * s,
      );
      if (truck) {
        panel(
          rust,
          s * w * 0.31,
          0.211,
          l * 0.267,
          w * 0.761,
          0.249,
          l * 0.921,
          -0.127 * s,
        );
        for (let i = 0; i < 6; i++)
          rail(
            steel,
            s * w * 0.53,
            0.265,
            -0.4 + i * 0.494,
            w * 0.61,
            0.081,
            0.072,
            0.11 * s,
            0.051,
            0.191 * s,
            1,
          );
      }
      const z = l * 0.648 * s,
        d = Math.min(0.89, c.radius * 1.83);
      if (!bike) {
        rail(black, 0, 0.116, z, 1.57 * w, 0.161, 0.153, 0.012 * s);
        wheel(s * w * 0.683, 0.164, z, d, d * 0.312, -s * 0.33, 0.085);
      }
      looseWheel(bike ? 0 : -s * w * 0.648, z, d, s);
    }
  }
  // Curled armour and thrown hatch leaves are separate from the support
  // frame; the intact opposing flank does not mirror their trajectory.
  for (let i = 0; i < (c.bike ? 2 : 5); i++) {
    const sign = i % 2 ? 1 : -1,
      size = (0.28 + rng0() * 0.41) * Math.min(1, w + 0.07);
    body(
      "skin",
      sign * rng0() * w,
      (rng0() - 0.5) * l * 1.23,
      0.58 + rng0() * 0.84,
      0.174,
      2.87 + 3.43 * rng0(),
      size * 1.81,
      size * 2.14,
    );
    panel(
      i % 3 === 1 ? rust : paint,
      0,
      0.078,
      0,
      size,
      0.185,
      size * 1.21,
      0.417 * sign,
      0.081,
      -0.102,
    );
    if (i < 3)
      rail(
        i === 1 ? bright : steel,
        0,
        0.093,
        0.02,
        size * 0.673,
        0.041,
        0.068,
        0.382 * sign,
        0.08,
        0.088,
        1,
      );
  }
  return parts;
}
