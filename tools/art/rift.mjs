// RIFT: a floating, segmented induction wheel around a luminous core.
// The three meshes can be animated separately in the first-person view.
import {
  stage,
  block,
  drum,
  ring,
  cord,
  link,
  orb,
  tau,
  both,
  writeModel,
} from "./sculpt.mjs";

const shell = 0x827969,
  trim = 0x384145,
  dark = 0x22292b,
  nickel = 0x828b86;
const yellow = 0xe69137,
  aqua = 0x87e7e0,
  ivory = 0xc5b99e;

export async function rift() {
  const root = stage("rift");
  const body = stage("body", root);
  const cell = stage("cassette", root, 0, -0.052, -0.104);
  const spin = stage("orbit", root, 0, 0.012, -0.397);
  block(body, 0, 0, -0.048, 0.106, 0.119, 0.424, trim, 0.018, [], "polymer");
  block(body, 0, 0.01, -0.104, 0.142, 0.104, 0.214, shell, 0.016, [], "paint");
  block(body, 0, 0.024, 0.082, 0.132, 0.108, 0.108, dark, 0.018, [], "rubber");
  block(body, 0, -0.004, 0.145, 0.091, 0.118, 0.096, shell, 0.014, [], "paint");
  block(body, 0, 0, 0.205, 0.099, 0.134, 0.043, trim, 0.012, [], "rubber");
  for (let i = 0; i < 7; i++)
    block(body, 0, -0.043 + i * 0.014, 0.226, 0.083, 0.006, 0.005, dark, 0.001);
  // The palm closes behind the cell, *not* against the underside of
  // the stock. Seat the control grip in the same socket as the rifles.
  block(
    body,
    0,
    -0.096,
    0.105,
    0.049,
    0.128,
    0.056,
    dark,
    0.008,
    [-0.17],
    "rubber",
  );
  block(body, 0, -0.157, 0.115, 0.056, 0.012, 0.067, trim, 0.003, [-0.17]);
  for (let i = -2; i <= 2; i++)
    block(
      body,
      0,
      -0.106 + i * 0.014,
      0.107 - i * 0.0024,
      0.051,
      0.005,
      0.058,
      trim,
      0,
      [-0.17],
      "rubber",
    );
  block(body, 0, -0.022, -0.01, 0.04, 0.085, 0.017, shell, 0.003);
  block(body, 0, -0.075, 0.048, 0.018, 0.027, 0.018, yellow, 0.004, [0.18]);
  block(
    body,
    0,
    -0.062,
    -0.288,
    0.042,
    0.094,
    0.068,
    trim,
    0.009,
    [],
    "rubber",
  );
  block(
    body,
    0,
    -0.005,
    -0.261,
    0.091,
    0.089,
    0.127,
    dark,
    0.014,
    [],
    "polymer",
  );
  for (let i = 0; i < 6; i++)
    block(body, 0, 0.04, -0.218 - i * 0.014, 0.083, 0.017, 0.007, nickel, 0);
  for (const s of both) {
    block(body, s * 0.074, 0.014, -0.102, 0.014, 0.077, 0.192, trim, 0.006);
    block(
      body,
      s * 0.081,
      0.019,
      -0.095,
      0.005,
      0.043,
      0.156,
      shell,
      0.003,
      [],
      "paint",
    );
    for (const z of [-0.18, -0.023])
      for (const y of [-0.012, 0.041]) {
        drum(body, s * 0.082, y, z, 0.005, 0.006, nickel, "x", 12);
        drum(body, s * 0.085, y, z, 0.0025, 0.001, dark, "x", 6);
      }
    for (let i = 0; i < 9; i++)
      block(
        body,
        s * 0.084,
        0.015,
        -0.097 - i * 0.008,
        0.003,
        0.03,
        0.004,
        i === 0 ? yellow : dark,
        0,
        [0.27],
      );
    // Insulated feed cables arc above the support thumb.
    cord(
      body,
      [
        [s * 0.055, 0.049, -0.191],
        [s * 0.061, 0.07, -0.228],
        [s * 0.052, 0.07, -0.286],
        [s * 0.037, 0.063, -0.319],
      ],
      0.007,
      0xb67538,
      "enamel",
    );
    drum(body, s * 0.055, 0.059, -0.198, 0.012, 0.024, dark, "z", 14);
    drum(body, s * 0.055, 0.059, -0.203, 0.013, 0.004, nickel, "z", 14);
    // Two jacketed condensers, cradles and an offset purge valve. The
    // coloured bands share one emissive circuit with the wheel.
    const x = s * 0.064;
    drum(body, x, 0.043, 0.074, 0.022, 0.128, dark, "z", 22);
    for (let j = 0; j < 8; j++) {
      const z = 0.026 + j * 0.012;
      drum(body, x, 0.043, z, 0.024, 0.008, j % 3 ? 0x96653e : nickel, "z", 20);
      if (j % 3)
        drum(body, x, 0.043, z + 0.006, 0.0223, 0.003, aqua, "z", 20, "glint");
    }
    for (const z of [0.018, 0.128]) {
      drum(body, x, 0.043, z, 0.027, 0.012, shell, "z", 12, "paint");
      ring(body, x, 0.043, z + 0.006, 0.023, 0.002, trim, "z", 18);
    }
    drum(body, x, 0.043, 0.139, 0.017, 0.007, nickel, "z", 10);
    drum(body, x, 0.043, 0.144, 0.012, 0.005, trim, "z", 16);
    drum(body, x, 0.043, 0.147, 0.0075, 0.002, aqua, "z", 16, "glint");
    block(body, s * 0.046, -0.016, 0.145, 0.009, 0.068, 0.061, dark, 0.004);
    for (let j = -2; j <= 2; j++)
      block(
        body,
        s * 0.051,
        j * 0.01 - 0.016,
        0.145,
        0.003,
        0.005,
        0.04,
        j === 2 ? yellow : nickel,
        0,
        [0.19],
      );
    link(
      body,
      [s * 0.038, -0.031, -0.237],
      [s * 0.085, -0.021, -0.443],
      0.012,
      trim,
      "alloy",
    );
    block(
      body,
      s * 0.103,
      -0.021,
      -0.407,
      0.02,
      0.047,
      0.141,
      shell,
      0.006,
      [],
      "paint",
    );
    block(body, s * 0.105, -0.022, -0.441, 0.023, 0.049, 0.021, yellow, 0.004);
  }

  orb(body, 0, 0.012, -0.397, 0.056, 0.056, 0.056, aqua, "visor", 22);
  ring(body, 0, 0.012, -0.317, 0.064, 0.008, trim, "z", 32);
  ring(body, 0, 0.012, -0.322, 0.053, 0.003, aqua, "glint", 32);
  ring(spin, 0, 0, 0, 0.081, 0.008, nickel, "z", 48);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    const petal = stage("", spin, 0, 0, 0, [0, 0, a]);
    block(
      petal,
      0,
      0.085,
      0,
      0.027,
      0.016,
      0.087,
      i % 4 === 0 ? yellow : trim,
      0.002,
    );
    block(petal, 0, 0.075, 0.028, 0.026, 0.004, 0.021, aqua, 0, [], "glint");
    block(
      petal,
      0,
      0.085,
      0.044,
      0.018,
      0.006,
      0.002,
      i % 2 === 0 ? ivory : yellow,
    );
  }
  block(cell, 0, 0, 0, 0.074, 0.08, 0.118, 0x435751, 0.011, [], "paint");
  for (const s of both) {
    block(cell, s * 0.037, -0.033, 0, 0.004, 0.035, 0.077, dark, 0.002);
    for (let i = -2; i <= 2; i++)
      block(
        cell,
        s * 0.04,
        -0.033,
        i * 0.013,
        0.004,
        0.016,
        0.007,
        aqua,
        0,
        [],
        "glint",
      );
  }
  block(cell, 0, -0.059, 0, 0.079, 0.022, 0.121, yellow, 0.005, [], "enamel");
  // Floating display and an open portal above the spinning wheel.
  block(body, 0, 0.083, -0.012, 0.125, 0.04, 0.11, trim, 0.006);
  for (const s of both) {
    block(body, s * 0.058, 0.131, -0.006, 0.01, 0.079, 0.051, trim, 0.004);
    block(
      body,
      s * 0.058,
      0.128,
      0.02,
      0.007,
      0.034,
      0.004,
      aqua,
      0.001,
      [],
      "glint",
    );
    block(body, s * 0.058, 0.163, 0.021, 0.011, 0.014, 0.005, yellow, 0.001);
    for (const y of [0.101, 0.155]) {
      drum(body, s * 0.063, y, -0.001, 0.009, 0.008, nickel, "x", 14);
      drum(body, s * 0.068, y, -0.001, 0.005, 0.003, trim, "x", 6);
    }
    block(
      body,
      s * 0.058,
      0.164,
      -0.018,
      0.014,
      0.023,
      0.053,
      shell,
      0.004,
      [],
      "paint",
    );
  }
  block(body, 0, 0.177, -0.015, 0.121, 0.008, 0.046, dark, 0.003);
  block(body, 0, 0.091, 0.044, 0.102, 0.032, 0.017, dark, 0.004, [], "rubber");
  for (let j = -3; j <= 3; j++) {
    block(
      body,
      j * 0.014,
      0.078,
      0.101,
      0.009,
      0.003,
      0.044,
      trim,
      0.001,
      [],
      "rubber",
    );
    block(
      body,
      j * 0.014,
      0.0794,
      0.114,
      0.009,
      0.001,
      0.003,
      Math.abs(j) === 3 ? yellow : nickel,
    );
  }
  for (let j = -3; j <= 3; j++)
    block(
      body,
      j * 0.013,
      0.1812,
      -0.008,
      0.004,
      0.0015,
      0.013,
      j === 0 ? yellow : nickel,
    );
  await writeModel(root, "rift", { distance: 0.076, ao: 56 });
}
