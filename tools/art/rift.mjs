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
  block(body, 0, -0.078, 0, 0.039, 0.11, 0.052, dark, 0.008, [-0.17], "rubber");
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
    block(
      body,
      0,
      0.04,
      -0.218 - i * 0.014,
      0.083,
      0.017,
      0.007,
      nickel,
      0.002,
    );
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
        0.001,
        [0.27],
      );
    cord(
      body,
      [
        [s * 0.065, 0.023, -0.195],
        [s * 0.079, 0.024, -0.234],
        [s * 0.072, 0.023, -0.291],
        [s * 0.059, 0.017, -0.346],
      ],
      0.007,
      0xb67538,
      "enamel",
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
      0.004,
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
        0.001,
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
  block(body, 0, 0.08, 0.044, 0.097, 0.039, 0.017, dark, 0.004, [], "rubber");
  for (let i = 0; i < 6; i++)
    block(body, 0.052, 0.046, 0.019 + i * 0.009, 0.031, 0.004, 0.004, ivory);
  await writeModel(root, "rift", { distance: 0.076, ao: 56 });
}
