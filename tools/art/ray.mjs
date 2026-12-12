// RY-04. Twin-duct amphibious ferry. The skirt is a pleated continuous
// superellipse hung from the deck; it compresses without moving its rim.
import { stage, block, side, ring, link, drum, cord, loft, writeModel, pi, tau, both } from "./sculpt.mjs";
import {
  ink,
  seal,
  steel,
  metal,
  cream,
  glass,
  orange,
  cornerLamp,
  beacon,
  cab,
  farBody,
} from "./transport.mjs";

const foam = 0xd5ceae,
  sea = 0x315568,
  deep = 0x283943;
const profile = [
  [-1.949, 0.977],
  [-1.908, 1.344],
  [-1.457, 2.097],
  [-1.273, 2.168],
  [0.308, 2.168],
  [0.577, 1.682],
  [0.731, 0.982],
];

function skirt(g) {
  const bag = stage("skirt", g, 0, 0.65, 0);
  const courses = [
    [-0.646, 1.254, 2.424],
    [-0.62, 1.319, 2.512],
    [-0.514, 1.496, 2.703],
    [-0.376, 1.578, 2.801],
    [-0.242, 1.591, 2.791],
    [-0.127, 1.559, 2.71],
    [-0.086, 1.484, 2.649],
    [0.011, 1.431, 2.597],
  ];
  loft(
    bag,
    courses.map(([y, x, z]) => [y, x, z, 0, 0, 0.498]),
    seal,
    "rubber",
    256,
    (p, a, i) => {
      // Uniformly spaced seams around a rounded rectangular perimeter.
      const stride = Math.sin(2 * a);
      const pleat = (0.5 + 0.5 * Math.cos(56 * a + stride * 4)) ** 5;
      const depth = (1 - Math.pow(i / 7, 3)) * (0.054 * pleat + 0.019 * Math.sin(a * 9 + i * 0.24));
      p.x *= 1 - depth;
      p.z *= 1 - 0.68 * depth;
    },
  );
  loft(
    bag,
    [
      [0, 1.444, 2.64, 0, 0, 0.45],
      [0.037, 1.469, 2.644, 0, 0, 0.45],
      [0.089, 1.444, 2.61, 0, 0, 0.45],
    ],
    steel,
    "alloy",
    76,
  );
}

function ringFans(g) {
  for (const s of both) {
    const p = stage("", g, s * 0.762, 1.642, 1.881);
    // Shaped intake lip and a short diffuser with visible thickness.
    const section = [
      [-0.393, 0.651],
      [-0.382, 0.682],
      [-0.322, 0.713],
      [0.231, 0.698],
      [0.298, 0.663],
      [0.297, 0.619],
      [0.245, 0.607],
      [-0.324, 0.611],
      [-0.382, 0.631],
      [-0.393, 0.651],
    ];
    loft(
      p,
      section.map(([z, r]) => [z, r, r]),
      foam,
      "paint",
      42,
      null,
      [pi * 0.5],
    );
    for (const z of [-0.229, 0.122]) ring(p, 0, 0, z, 0.708, 0.023, deep, "z", 42);
    ring(p, 0, 0, 0.278, 0.661, 0.036, orange, "z", 40);
    ring(p, 0, 0, 0.259, 0.438, 0.009, steel, "z", 28);
    for (let i = 0; i < 8; i++) {
      const stay = stage("", p, 0, 0, 0, [0, 0, i * pi * 0.25]);
      link(stay, [0, 0.086, 0.223], [0.071, 0.64, 0.258], i % 2 ? 0.009 : 0.022, steel);
      link(stay, [0, 0.081, -0.237], [0.071, 0.639, -0.275], 0.011, steel);
    }
    drum(p, 0, 0, 0, 0.121, 0.563, deep, "z", 25);
    drum(p, 0, 0, 0.292, 0.103, 0.042, orange, "z", 23, "alloy", 0.128);
    for (const x of both) {
      link(p, [0.227 * x, -0.671, -0.161], [0.518 * x, -0.908, -0.445], 0.043, deep);
      link(p, [0.227 * x, -0.676, 0.052], [0.519 * x, -0.91, 0.408], 0.041, deep);
      link(p, [0.242 * x, 0.657, 0.118], [0.254 * x, 0.493, 0.502], 0.032, metal);
      link(p, [0.242 * x, -0.648, 0.118], [0.254 * x, -0.491, 0.493], 0.032, metal);
      drum(p, 0.253 * x, 0, 0.488, 0.018, 1.003, steel, "y", 10);
    }
    side(
      p,
      [
        [-0.631, -0.78],
        [-0.434, -0.245],
        [0.019, -0.241],
        [0.738, -0.78],
      ],
      s * 0.341,
      0.143,
      sea,
      0.022,
      "paint",
    );
  }
  const fan = stage("airScrew", g, -0.762, 1.642, 1.881);
  for (let i = 0; i < 6; i++) {
    const blade = stage("", fan, 0, 0, 0, [0, 0, (i * tau) / 6]);
    block(blade, 0.041, 0.334, 0, 0.13, 0.469, 0.027, deep, 0.009, [0, 0.31, -0.182]);
    block(blade, 0.084, 0.561, -0.003, 0.134, 0.052, 0.03, orange, 0.009, [0, 0.31, -0.182]);
  }
  const vane = stage("vane", g, -1.015, 1.642, 2.369);
  block(vane, 0, 0, 0.018, 0.059, 0.962, 0.271, deep, 0.022, [], "paint");
  block(vane, 0, 0.348, 0.018, 0.063, 0.109, 0.275, foam, 0.009);
}
export async function ray() {
  const g = stage("rayHull");
  skirt(g);
  ringFans(g);
  loft(
    g,
    [
      [0.604, 1.402, 2.56, 0, 0, 0.396],
      [0.732, 1.433, 2.574, 0, 0, 0.397],
      [0.852, 1.362, 2.458, 0, 0, 0.389],
      [0.876, 1.25, 2.352, 0, 0, 0.382],
      [0.882, 0.025, 0.025, 0, 0, 0.523],
    ],
    sea,
    "paint",
    57,
  );
  block(g, 0, 0.953, -0.4, 2.431, 0.334, 3.352, foam, 0.112, [], "paint");
  side(g, profile, 0, 1.946, sea, 0.05, "paint");
  block(g, 0, 2.15, -0.533, 2.103, 0.124, 1.999, foam, 0.055, [], "paint");
  block(g, 0, 0.997, -2.027, 1.79, 0.202, 0.448, deep, 0.041);
  for (const s of both) {
    block(g, s * 0.467, 1.703, -1.736, 0.858, 0.769, 0.082, ink, 0.029, [0.541]);
    block(g, s * 0.467, 1.707, -1.781, 0.783, 0.676, 0.034, glass, 0.013, [0.541], "visor");
    side(
      g,
      [
        [-1.747, 1.35],
        [-1.327, 2.008],
        [-0.511, 2.011],
        [-0.478, 1.312],
      ],
      s * 0.999,
      0.058,
      glass,
      0.017,
      "visor",
    );
    side(
      g,
      [
        [-0.348, 1.339],
        [-0.362, 2.009],
        [0.249, 2.015],
        [0.469, 1.698],
        [0.398, 1.342],
      ],
      s * 0.999,
      0.059,
      glass,
      0.018,
      "visor",
    );
    block(g, s * 1.006, 1.218, -0.607, 0.083, 0.129, 1.989, orange, 0.021);
    cornerLamp(g, s * 0.656, 1.021, -2.268);
    cornerLamp(g, s * 0.97, 0.871, 2.32, true);
    // Boarding handrail, black anti-slip strips and a folded mooring line.
    cord(
      g,
      [
        [s * 1.15, 0.783, -1.768],
        [s * 1.246, 1.177, -1.349],
        [s * 1.269, 1.221, -1.109],
        [s * 1.27, 1.231, 0.244],
        [s * 1.226, 1.177, 0.58],
        [s * 1.17, 0.788, 0.804],
      ],
      0.026,
      metal,
    );
    for (const z of [-1.117, -0.024, 0.588])
      link(g, [s * 1.231, 0.806, z], [s * 1.27, 1.211, z], 0.021, steel);
    for (let i = 0; i < 18; i++) block(g, s * 1.264, 0.898, -1.701 + 0.143 * i, 0.212, 0.046, 0.058, deep);
    for (let i = 0; i < 4; i++)
      ring(g, s * 0.429, 1.126 + 0.035 * i, -1.974, 0.148, 0.019, 0xafa180, "y", 23);
    cord(
      g,
      [
        [s * 0.352, 1.225, -2.08],
        [s * 0.282, 1.166, -2.18],
        [s * 0.445, 1.109, -2.242],
        [s * 0.794, 1.103, -2.156],
        [s * 0.888, 0.975, -2.087],
      ],
      0.019,
      0xafa180,
    );
    block(g, s * 0.967, 0.876, -2.032, 0.127, 0.137, 0.232, seal, 0.018);
    cord(
      g,
      [
        [s * 0.996, 1.123, -1.938],
        [s * 0.929, 1.281, -2.125],
        [s * 0.661, 1.274, -2.161],
        [s * 0.584, 1.119, -2.059],
      ],
      0.021,
      metal,
    );
    link(g, [s * 0.095, 1.404, -1.998], [s * 0.599, 1.579, -1.903], 0.012, metal);
    link(g, [s * 0.219, 1.549, -1.912], [s * 0.788, 1.616, -1.882], 0.014, seal);
    for (let i = 0; i < 12; i++) drum(g, s * 1.028, 1.298, -1.552 + i * 0.161, 0.014, 0.034, metal, "x", 6);
    link(g, [s * 1.311, 0.953, 1.462], [s * 1.272, 1.289, 1.791], 0.062, metal);
    block(g, s * 0.481, 2.248, -0.401, 0.683, 0.081, 0.913, deep, 0.028);
    for (let k = 0; k < 5; k++) block(g, s * 0.483, 2.286, -0.695 + 0.149 * k, 0.553, 0.022, 0.057, steel);
  }
  beacon(g, 0, 2.191, 0.279);
  cab(g, 1.74, -0.72, 0.913, 0.418, sea, "ray");
  const far = farBody(g, "ray", profile, 1.987, sea);
  block(far, 0, 0.362, 0, 3.128, 0.684, 5.317, seal);
  block(far, 0, 0.804, 0, 2.671, 0.345, 4.821, foam, 0, [], "paint");
  block(far, 0, 1.719, -1.784, 1.791, 0.714, 0.039, glass, 0, [0.541]);
  for (const s of both) ring(far, s * 0.762, 1.642, 1.881, 0.603, 0.149, foam, "z", 17, "paint", 5);
  await writeModel(g, "ray", { distance: 0.365, ao: 48 });
}
