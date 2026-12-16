// Bastion, a four-footed dock works chassis retrofitted for the island games.
// The runtime solves a hip, knee and ankle for each copy of a single limb.
import {
  stage,
  block,
  side,
  profile,
  loft,
  drum,
  ring,
  cord,
  link,
  both,
  tau,
  writeModel,
} from "./sculpt.mjs";
import {
  ink,
  seal,
  metal,
  steel,
  cream,
  orange,
  louvre,
  grab,
} from "./transport.mjs";
import { commandDeck } from "./command.mjs";

const saffron = 0xd78535,
  clay = 0x96502b,
  slate = 0x45555b,
  bone = 0xd6d6be,
  brass = 0xba8055,
  lens = 0x245767,
  polar = 0x70ecff;

function coupler(g, x, y, z, r) {
  drum(g, x, y, z, r, 0.436, seal, "z", 18);
  for (const s of both) {
    drum(g, x, y, z + 0.22 * s, r * 0.85, 0.054, steel, "z", 18);
    drum(g, x, y, z + 0.248 * s, r * 0.705, 0.017, ink, "z", 18);
    drum(g, x, y, z + 0.265 * s, r * 0.5, 0.041, brass, "z", 6);
    drum(g, x, y, z + 0.286 * s, r * 0.26, 0.02, metal, "z", 6);
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      drum(
        g,
        x + Math.sin(a) * r * 0.756,
        y + Math.cos(a) * r * 0.756,
        z + s * 0.256,
        0.016,
        0.024,
        metal,
        "z",
        6,
      );
    }
  }
}

// Keep separated from the upper works during the occlusion bake. Local -Y
// runs down each link; local +X faces out from its own corner of the hull.
function limb(root) {
  const arm = stage("haunch", root, 6, 3);
  const shin = stage("shank", root, 6, 2.12);
  const foot = stage("claw", root, 6, 0.67);
  coupler(arm, 0, 0, 0, 0.236);
  coupler(shin, 0, 0, 0, 0.267);
  coupler(foot, 0, 0, 0, 0.182);
  block(arm, 0, -0.439, 0, 0.32, 0.77, 0.31, seal, 0.048);
  profile(
    arm,
    [
      [-0.18, -0.15],
      [0.235, -0.236],
      [0.271, -0.504],
      [0.186, -0.721],
      [-0.184, -0.69],
      [-0.14, -0.366],
    ],
    0,
    0.46,
    saffron,
    0.018,
    "paint",
  );
  block(arm, 0.236, -0.443, 0, 0.044, 0.103, 0.469, bone, 0, [0, 0, 0.09]);
  for (const s of both) {
    for (const y of [-0.29, -0.621])
      drum(arm, 0.119, y, 0.25 * s, 0.035, 0.035, metal, "z", 6);
    cord(
      arm,
      [
        [-0.194, 0.08, s * 0.14],
        [-0.292, -0.181, s * 0.184],
        [-0.308, -0.505, s * 0.16],
        [-0.197, -0.773, s * 0.11],
      ],
      0.032,
      ink,
      "alloy",
      7,
      10,
    );
    block(arm, -0.294, -0.423, s * 0.17, 0.075, 0.047, 0.077, metal);
    // Telescoping twin lower struts under the painted shin guard.
    drum(shin, -0.083, -0.762, s * 0.114, 0.061, 1.201, metal, "y", 12);
    drum(shin, -0.083, -0.471, s * 0.114, 0.093, 0.612, slate, "y", 12);
    drum(shin, -0.083, -0.796, s * 0.114, 0.104, 0.069, brass, "y", 12);
    for (let i = 0; i < 5; i++)
      drum(
        shin,
        -0.083,
        -1.304 + i * 0.035,
        s * 0.114,
        0.098,
        0.026,
        seal,
        "y",
        10,
      );
    profile(
      shin,
      [
        [-0.209, -0.339],
        [-0.143, -0.207],
        [0.173, -0.171],
        [0.304, -0.372],
        [0.201, -1.004],
        [0.126, -1.098],
        [0.064, -1.094],
        [0.064, -0.56],
      ],
      0.218 * s,
      0.068,
      clay,
      0.012,
      "paint",
    );
    for (let i = 0; i < 3; i++)
      block(
        shin,
        0.159,
        -0.542 - i * 0.079,
        s * 0.26,
        0.222 - i * 0.022,
        0.038,
        0.016,
        i === 0 ? cream : orange,
        0,
        [0, 0, 0.244],
      );
  }
  profile(
    shin,
    [
      [0.11, -0.199],
      [0.312, -0.234],
      [0.322, -0.473],
      [0.194, -0.973],
      [0.085, -1.052],
      [0.043, -0.552],
    ],
    0,
    0.396,
    saffron,
    0.027,
    "paint",
  );
  for (let i = 0; i < 4; i++)
    block(
      shin,
      0.301 - i * 0.014,
      -0.486 - i * 0.058,
      0,
      0.042,
      0.026,
      0.26,
      ink,
      0,
      [0, 0, -0.225],
    );
  block(shin, 0.32, -0.324, 0, 0.025, 0.087, 0.281, bone);
  block(shin, 0.031, -1.263, 0, 0.212, 0.281, 0.321, slate, 0.041);
  // Segmented gripper pad. Shoe depth below its ankle is 0.285 m.
  block(foot, -0.015, -0.143, 0, 0.536, 0.155, 0.568, steel, 0.034);
  for (const s of both) {
    profile(
      foot,
      [
        [-0.306, -0.125],
        [-0.228, -0.06],
        [0.144, -0.095],
        [0.389, -0.192],
        [0.403, -0.231],
        [-0.318, -0.231],
      ],
      s * 0.185,
      0.263,
      slate,
      0.014,
      "paint",
    );
    block(foot, 0.033, -0.243, s * 0.185, 0.715, 0.058, 0.267, seal);
    for (let i = 0; i < 6; i++)
      block(
        foot,
        -0.258 + 0.119 * i,
        -0.267,
        s * 0.185,
        0.076,
        0.036,
        0.27,
        ink,
      );
    block(
      foot,
      0.331,
      -0.155,
      s * 0.185,
      0.069,
      0.038,
      0.246,
      brass,
      0,
      [0, 0, -0.38],
    );
  }
}

function platform(root) {
  const body = stage("cradle", root, 0, 1.59, 0);
  loft(
    body,
    [
      [-0.482, 0.014, 0.014],
      [-0.479, 0.413, 0.7, 0, 0, 0.4],
      [-0.297, 0.674, 0.862, 0, 0, 0.42],
      [0.066, 0.682, 1.091, 0, 0, 0.41],
      [0.159, 0.477, 0.957, 0, 0, 0.48],
      [0.163, 0.022, 0.022],
    ],
    slate,
    "alloy",
    20,
  );
  for (const s of both) {
    const q = stage("", body, 0, 0, 0.756 * s);
    block(q, 0, -0.028, 0, 1.57, 0.319, 0.544, steel, 0.075);
    block(q, 0, 0.14, 0, 1.19, 0.114, 0.582, saffron, 0.036, [], "paint");
    block(q, 0, -0.094, 0.286 * s, 0.74, 0.202, 0.105, ink, 0.014);
    for (let i = 0; i < 5; i++)
      block(
        q,
        (i - 2) * 0.112,
        -0.09,
        0.352 * s,
        0.063,
        0.124,
        0.028,
        i === 2 ? orange : steel,
      );
    for (const v of both) {
      drum(q, v * 0.66, 0, 0.02 * s, 0.281, 0.417, slate, "y", 16);
      drum(q, v * 0.66, 0.231, 0.02 * s, 0.168, 0.043, metal, "y", 6);
    }
    louvre(body, s * 0.694, -0.138, 0.02, 0.668, 0.272, 0.088, 4, "x");
  }
  for (let i = 0; i < 5; i++)
    drum(
      body,
      0,
      0.111 + 0.056 * i,
      0,
      i % 2 === 0 ? 0.769 : 0.724,
      0.056,
      [seal, metal, ink, brass, slate][i],
      "y",
      30,
    );
  for (let i = 0; i < 18; i++) {
    const ringlet = stage("", body, 0, 0.238, 0, [0, (tau * i) / 18]);
    block(ringlet, 0, 0, 0.77, 0.134, 0.081, 0.035, i % 3 ? steel : cream);
  }
}

function cabin(root) {
  const cab = stage("citadel", root, 0, 1.906, 0);
  // A tapering collar, bronze cab, recessed polar visor and deep rear vents.
  loft(
    cab,
    [
      [-0.017, 0.02, 0.02],
      [0, 0.763, 0.913, 0, 0, 0.4],
      [0.18, 0.965, 1.268, 0, 0, 0.32],
      [0.327, 1.008, 1.25, 0, 0, 0.33],
      [0.411, 0.929, 1.246, 0, 0, 0.39],
      [0.414, 0.02, 0.02],
    ],
    slate,
    "paint",
    22,
  );
  side(
    cab,
    [
      [-1.234, 0.315],
      [-1.43, 0.598],
      [-1.304, 0.936],
      [-0.842, 1.21],
      [0.667, 1.194],
      [1.187, 0.925],
      [1.238, 0.37],
      [0.955, 0.192],
    ],
    0,
    1.56,
    saffron,
    0.054,
    "paint",
  );
  side(
    cab,
    [
      [-1.469, 0.53],
      [-1.453, 0.825],
      [-1.127, 1.097],
      [-0.755, 1.138],
      [-0.659, 0.655],
      [-1.123, 0.509],
    ],
    0,
    1.424,
    ink,
    0.048,
  );
  loft(
    cab,
    [
      [0.593, 0.01, 0.01, 0, -1.293],
      [0.6, 0.586, 0.309, 0, -1.272, 0.4],
      [0.77, 0.686, 0.345, 0, -1.239, 0.5],
      [0.857, 0.641, 0.36, 0, -1.182, 0.48],
      [1.077, 0.483, 0.225, 0, -1.09, 0.52],
      [1.08, 0.02, 0.02, 0, -1.071],
    ],
    lens,
    "visor",
    28,
  );
  block(cab, 0, 0.534, -1.47, 1.124, 0.132, 0.248, steel, 0.033);
  for (const s of both) {
    for (let i = 0; i < 3; i++) {
      const c = i === 0 ? cream : polar;
      block(
        cab,
        s * (0.196 + 0.125 * i),
        0.525,
        -1.602,
        0.096,
        0.048,
        0.033,
        c,
        0,
        [],
        "glint",
      );
    }
    block(
      cab,
      s * 0.684,
      0.947,
      -1.145,
      0.109,
      0.651,
      0.295,
      bone,
      0.024,
      [0.743],
      "paint",
    );
    block(
      cab,
      s * 0.868,
      0.787,
      -0.212,
      0.232,
      0.652,
      1.381,
      clay,
      0.032,
      [0.037],
      "paint",
    );
    louvre(cab, s * 0.989, 0.897, -0.051, 0.457, 0.339, 0.041, 5, "x");
    // Finned radiators swing out on bracing. Their hinges remain visible.
    const flap = stage(
      s < 0 ? "wingL" : "wingR",
      root,
      s * 0.713,
      2.207,
      0.925,
    );
    block(
      flap,
      s * 0.153,
      0.464,
      0,
      0.337,
      0.972,
      0.691,
      slate,
      0.049,
      [],
      "paint",
    );
    block(flap, s * 0.159, 0.443, 0.366, 0.255, 0.792, 0.068, ink, 0.014);
    for (let i = 0; i < 11; i++) {
      block(
        flap,
        s * 0.156,
        0.099 + 0.067 * i,
        0.421,
        0.222,
        0.027,
        0.075,
        i % 3 ? steel : brass,
        0,
        [0.342],
      );
      block(
        flap,
        s * 0.337,
        0.113 + 0.067 * i,
        0,
        0.048,
        0.024,
        0.409,
        i % 4 === 0 ? orange : cream,
      );
    }
    block(
      flap,
      s * 0.152,
      0.941,
      0,
      0.359,
      0.078,
      0.717,
      bone,
      0.017,
      [],
      "paint",
    );
    drum(flap, 0, 0, 0, 0.138, 0.946, ink, "z", 16);
    drum(flap, 0, 0, 0.493, 0.101, 0.031, brass, "z", 6);
    // Chest ribs, safety lines, hatch dogs and a short flexible mast.
    const rail = [
      [s * 0.574, 1.133, -0.918],
      [s * 0.593, 1.315, -0.601],
      [s * 0.628, 1.326, 0.213],
      [s * 0.57, 1.18, 0.424],
    ];
    cord(cab, rail, 0.025, steel);
    for (const [x, y, z] of rail.slice(1, 3))
      link(cab, [x, y, z], [x, y - 0.134, z], 0.02, steel);
    for (let i = 0; i < 5; i++)
      block(
        cab,
        s * (0.293 + 0.071 * i),
        0.316,
        -1.273,
        0.041,
        0.16,
        0.059,
        i === 0 ? orange : ink,
        0,
        [0, 0, s * 0.219],
      );
    block(
      cab,
      s * 0.678,
      0.438,
      -1.186,
      0.259,
      0.102,
      0.275,
      bone,
      0.023,
      [],
      "paint",
    );
    grab(cab, s * 0.921, 0.297, 0.323, 0.44);
    block(
      cab,
      s * 0.464,
      0.884,
      1.205,
      0.131,
      0.115,
      0.09,
      orange,
      0.012,
      [],
      "glint",
    );
    if (s > 0) {
      drum(cab, 0.438, 1.234, 0.615, 0.081, 0.206, steel, "y", 10);
      link(
        cab,
        [0.438, 1.287, 0.615],
        [0.46, 1.79, 0.806],
        0.016,
        ink,
        "alloy",
        8,
        0.031,
      );
      drum(cab, 0.46, 1.784, 0.802, 0.026, 0.071, orange, "y", 9, "glint");
    }
  }
  drum(cab, 0, 1.231, -0.117, 0.496, 0.094, ink, "y", 28);
  drum(cab, 0, 1.276, -0.117, 0.427, 0.107, clay, "y", 24, "paint");
  ring(cab, 0, 1.333, -0.117, 0.384, 0.019, metal, "y", 28);
  for (let i = 0; i < 10; i++) {
    const q = stage("", cab, 0, 1.344, -0.117, [0, (tau * i) / 10]);
    drum(q, 0, 0, 0.331, 0.032, 0.025, steel, "y", 6);
  }
  block(cab, 0, 1.365, -0.117, 0.455, 0.059, 0.097, steel, 0.015);
  louvre(cab, 0, 0.598, 1.258, 0.829, 0.374, 0.083, 6);
  block(cab, 0, 0.249, 1.254, 0.875, 0.179, 0.086, ink, 0.018);
  block(cab, 0, 0.987, 1.163, 0.706, 0.081, 0.131, ink, 0.013);
  for (let i = -2; i <= 2; i++)
    block(
      cab,
      i * 0.128,
      0.986,
      1.247,
      0.095,
      0.044,
      0.051,
      polar,
      0,
      [],
      "glint",
    );
}

// Superconducting hoops around a suspended prism. The paired arms pivot
// together: all rotation is visual, the gameplay ray still uses the eye.
function paddles(root) {
  const forks = stage("pincers", root, 0, 2.569, -0.106);
  for (const s of both) {
    const p = stage("", forks, 1.291 * s);
    drum(p, -s * 0.223, 0, 0, 0.251, 0.591, seal, "x", 18);
    drum(p, -s * 0.213, 0, 0, 0.292, 0.082, metal, "x", 20);
    side(
      p,
      [
        [-0.83, -0.372],
        [-0.689, -0.161],
        [-0.95, 0.192],
        [-0.731, 0.328],
        [0.405, 0.328],
        [0.573, 0.101],
        [0.457, -0.378],
      ],
      0,
      0.553,
      saffron,
      0.038,
      "paint",
    );
    block(p, 0, 0.093, 0.494, 0.389, 0.264, 0.134, steel, 0.025);
    louvre(p, 0, 0.082, 0.564, 0.292, 0.222, 0.045, 3);
    for (let i = 0; i < 4; i++)
      block(
        p,
        0,
        0.363,
        -0.633 + i * 0.085,
        0.513,
        0.017,
        0.047,
        i % 2 ? cream : ink,
      );
    drum(p, s * 0.294, -0.01, 0.056, 0.224, 0.069, slate, "x", 16);
    drum(p, s * 0.336, -0.01, 0.056, 0.159, 0.03, ink, "x", 16);
    drum(p, s * 0.357, -0.01, 0.056, 0.078, 0.041, metal, "x", 6);
    drum(p, 0, 0, -0.806, 0.323, 0.172, steel, "z", 20);
    drum(p, 0, 0, -0.923, 0.259, 0.127, ink, "z", 20);
    drum(p, 0, 0, -1.306, 0.082, 0.786, polar, "z", 14, "glint");
    for (let i = 0; i < 4; i++)
      ring(
        p,
        0,
        0,
        -1.064 - 0.166 * i,
        0.183 - i * 0.014,
        0.037,
        brass,
        "z",
        22,
      );
    for (const d of both) {
      const guide = stage("", p, 0, d * 0.264, -1.23);
      block(guide, 0, 0, 0, 0.318, 0.087, 0.977, seal, 0.021);
      block(
        guide,
        0,
        0.062 * d,
        -0.029,
        0.23,
        0.054,
        0.923,
        bone,
        0.013,
        [],
        "paint",
      );
      block(guide, 0, 0.092 * d, 0.203, 0.179, 0.021, 0.102, orange);
    }
    ring(p, 0, 0, -1.737, 0.228, 0.062, steel, "z", 24);
    ring(p, 0, 0, -1.774, 0.205, 0.016, polar, "z", 24, "glint");
  }
}

function proxy(root) {
  const far = stage("distant_bastion", root);
  block(far, 0, 1.588, 0, 1.594, 0.59, 2.051, slate);
  block(far, 0, 2.489, 0, 1.813, 1.415, 2.686, saffron, 0, [], "paint");
  block(far, 0, 2.636, -1.41, 1.228, 0.364, 0.257, lens);
  for (const s of both) {
    block(
      far,
      s * 1.285,
      2.575,
      -0.686,
      0.57,
      0.683,
      2.284,
      saffron,
      0,
      [],
      "paint",
    );
    for (const d of both) {
      link(
        far,
        [0.54 * s, 1.586, 0.677 * d],
        [1.32 * s, 1.603, 1.51 * d],
        0.248,
        steel,
        "alloy",
        5,
      );
      link(
        far,
        [1.32 * s, 1.603, 1.51 * d],
        [1.26 * s, 0.2, 1.567 * d],
        0.173,
        saffron,
        "paint",
        5,
        0.284,
      );
      block(far, s * 1.26, 0.146, d * 1.559, 0.578, 0.283, 0.666, seal);
    }
  }
}
export async function bastion() {
  const root = stage();
  limb(root);
  platform(root);
  cabin(root);
  paddles(root);
  commandDeck(root, "commandDeck", saffron, "bastion");
  proxy(root);
  await writeModel(root, "bastion", { distance: 0.39, ao: 44 });
}
