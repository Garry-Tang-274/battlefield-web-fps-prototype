// Mako, a compact battery-powered island utility quad. The rolling mesh is
// baked once, then mounted on four articulated hubs by the client.
import {
  stage,
  block,
  padded,
  orb,
  drum,
  ring,
  link,
  cord,
  side,
  loft,
  writeModel,
  pi,
  tau,
  both,
} from "./sculpt.mjs";
const panel = 0xb59857,
  inset = 0x625b47,
  satin = 0x444d47,
  light = 0xbfb895,
  rubber = 0x272b29,
  trim = 0x242a2b,
  axle = 0x565652,
  dark = 0x111918,
  chrome = 0xb7b7a8,
  coral = 0xe07237;
function wheel(parent) {
  const g = stage("quadWheel", parent, -0.584, 0.331, -0.788);
  const profile = [
    [-0.151, 0.228],
    [-0.151, 0.275],
    [-0.127, 0.304],
    [-0.099, 0.315],
    [0.099, 0.315],
    [0.127, 0.304],
    [0.15, 0.275],
    [0.15, 0.204],
    [0.137, 0.161],
    [0.119, 0.143],
    [-0.119, 0.143],
    [-0.151, 0.166],
    [-0.151, 0.228],
  ];
  loft(
    g,
    profile.map(([x, r]) => [x, r, r]),
    rubber,
    "rubber",
    36,
    null,
    [0, 0, -pi / 2],
  );
  for (let i = 0; i < 29; i++) {
    const jig = stage("", g, 0, 0, 0, [(i * tau) / 29]);
    for (const s of both) {
      // A six-edge profile preserves the chamfered tread without repeating
      // the full fillet mesh over 232 small blocks.
      const tread = stage("", jig, 0.074 * s, 0.314, 0.017 * s, [0, (i % 2 ? 0.28 : -0.35) * s]);
      side(
        tread,
        [
          [-0.023, -0.017],
          [-0.023, 0.012],
          [-0.018, 0.017],
          [0.018, 0.017],
          [0.023, 0.012],
          [0.023, -0.017],
        ],
        0,
        0.145,
        trim,
        0,
        "rubber",
      );
      block(jig, 0.128 * s, 0.294, 0.045 * s, 0.056, 0.024, 0.037, rubber, 0, [0, 0, -0.8 * s], "rubber");
    }
  }
  drum(g, 0, 0, 0, 0.145, 0.219, axle, "x", 30);
  drum(g, -0.119, 0, 0, 0.136, 0.04, dark, "x", 30);
  for (const r of [0.147, 0.222, 0.242, 0.259])
    ring(g, -0.151, 0, 0, r, r === 0.147 ? 0.014 : 0.004, r === 0.147 ? light : axle, "x", 34);
  for (let i = 0; i < 7; i++) {
    const lug = stage("", g, 0, 0, 0, [(i * tau) / 7]);
    block(lug, -0.157, 0.092, 0, 0.028, 0.111, 0.032, inset, 0.005, [0.21]);
    drum(lug, -0.178, 0.056, 0, 0.009, 0.015, chrome, "x", 6);
  }
  drum(g, -0.175, 0, 0, 0.043, 0.033, satin, "x", 15);
  drum(g, -0.195, 0, 0, 0.021, 0.016, light, "x", 8);
}
function suspension(p, x, z) {
  link(p, [0, 0.337, z], [0.58 * x, 0.328, z], 0.055, axle);
  for (const s of both) {
    for (const y of [0.249, 0.456])
      link(p, [0.136 * x, y, z + 0.23 * s], [0.508 * x, 0.31 + (y - 0.249) * 0.46, z], 0.022, axle);
  }
  const a = [0.264 * x, 0.772, z - 0.074],
    b = [0.458 * x, 0.347, z + 0.01];
  link(p, a, b, 0.024, chrome);
  const coil = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    coil.push([
      a[0] + (b[0] - a[0]) * t + 0.056 * Math.sin(t * tau * 9),
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t + 0.056 * Math.cos(t * tau * 9),
    ]);
  }
  cord(p, coil, 0.011, coral, "paint", 6, 88);
}
function fender(p, x, z) {
  const mirrored = z < 0 ? 1 : -1;
  const outline = [
    [-0.59, 0.515],
    [-0.53, 0.73],
    [-0.34, 0.902],
    [0.11, 0.934],
    [0.36, 0.796],
    [0.568, 0.36],
    [0.471, 0.346],
    [0.27, 0.72],
    [0.08, 0.805],
    [-0.347, 0.758],
    [-0.473, 0.694],
    [-0.561, 0.493],
  ];
  side(
    p,
    outline.map(([u, y]) => [z + u * mirrored, y]),
    x * 0.501,
    0.443,
    panel,
    0.012,
    "paint",
  );
  side(
    p,
    outline
      .slice(1, 6)
      .concat([
        [0.479, 0.382],
        [0.329, 0.744],
        [0.139, 0.886],
        [-0.254, 0.856],
      ])
      .map(([u, y]) => [z + u * mirrored, y - 0.026]),
    x * 0.718,
    0.033,
    trim,
    0.008,
    "polymer",
  );
  block(p, 0.716 * x, 0.777, z - 0.32 * mirrored, 0.033, 0.074, 0.129, coral, 0.012, [], "glint");
  block(p, 0.555 * x, 0.617, z - 0.539 * mirrored, 0.276, 0.143, 0.103, trim, 0.021, [0.22 * mirrored]);
  block(
    p,
    0.555 * x,
    0.617,
    z - 0.599 * mirrored,
    0.231,
    0.087,
    0.032,
    z < 0 ? 0xede7cc : 0xb5331f,
    0.012,
    [0.22 * mirrored],
    "glint",
  );
}
export async function mako() {
  const p = stage("makoFrame");
  wheel(p);
  block(p, 0, 0.393, 0, 0.576, 0.227, 1.947, inset, 0.061, [], "paint");
  side(
    p,
    [
      [-1.07, 0.41],
      [-1.242, 0.84],
      [-1.025, 0.918],
      [-0.69, 0.944],
      [-0.461, 1.07],
      [-0.129, 1.032],
      [0.191, 0.804],
      [0.446, 0.782],
      [0.883, 0.579],
      [0.929, 0.411],
    ],
    0,
    0.537,
    panel,
    0.037,
    "paint",
  );
  block(p, 0, 0.784, -0.091, 0.54, 0.346, 0.756, trim, 0.079, [-0.147], "polymer");
  block(p, 0, 0.67, 0.301, 0.51, 0.295, 1.061, satin, 0.064, [], "polymer");
  padded(p, 0, 0.89, 0.298, 0.48, 0.217, 0.961, 0x282b29, 0.073, [-0.09], "rubber");
  for (const x of both) {
    cord(
      p,
      [
        [x * 0.198, 1, -0.157],
        [x * 0.223, 1.011, 0.19],
        [x * 0.21, 1.03, 0.6],
        [x * 0.114, 0.959, 0.75],
      ],
      0.009,
      inset,
      "canvas",
    );
    for (const z of [-0.788, 0.778]) {
      suspension(p, x, z);
      fender(p, x, z);
    }
    block(p, x * 0.387, 0.256, 0, 0.331, 0.056, 0.674, trim, 0.022, [], "rubber");
    for (let j = 0; j < 8; j++) block(p, x * 0.405, 0.294, 0.08 * j - 0.274, 0.306, 0.019, 0.029, satin);
    cord(
      p,
      [
        [x * 0.484, 0.826, -0.453],
        [x * 0.566, 0.278, -0.176],
        [x * 0.566, 0.278, 0.183],
        [x * 0.45, 0.727, 0.54],
      ],
      0.032,
      satin,
    );
    for (let i = 0; i < 12; i++)
      block(p, x * 0.282, 0.54, -0.24 + i * 0.041, 0.034, 0.218, 0.019, axle, 0, [0.23]);
    for (let i = 0; i < 3; i++) drum(p, 0.313 * x, 0.669, -0.242 + i * 0.264, 0.021, 0.041, chrome, "x", 6);
    link(p, [0.284 * x, 0.723, -0.668], [0.289 * x, 0.494, -0.19], 0.035, trim);
    link(p, [0.279 * x, 0.512, -0.196], [0.279 * x, 0.739, 0.571], 0.033, trim);
    block(p, 0.334 * x, 0.396, 0.349, 0.102, 0.093, 0.201, coral, 0.018, [], "paint");
    cord(
      p,
      [
        [x * 0.68, 0.859, -1.015],
        [x * 0.632, 0.919, -1.211],
        [x * 0.558, 0.859, -1.301],
        [x * 0.315, 0.742, -1.312],
        [x * 0.27, 0.35, -1.247],
      ],
      0.027,
      trim,
    );
    link(p, [0.121 * x, 0.965, -0.311], [0.179 * x, 1.253, -0.323], 0.038, axle);
  }
  for (const z of [-1, 1]) {
    const deck = stage("", p, 0, 1.016, z * 0.859);
    for (let i = 0; i < 5; i++)
      link(deck, [-0.592, 0.006, -0.241 + 0.12 * i], [0.592, 0.006, -0.241 + 0.12 * i], 0.016, satin);
    for (const x of both) {
      link(deck, [x * 0.578, 0.009, -0.271], [x * 0.578, 0.009, 0.254], 0.021, trim);
      for (const s of both)
        link(deck, [0.482 * x, 0.012, 0.197 * s], [0.482 * x, -0.164, 0.197 * s], 0.022, axle);
    }
    block(p, 0, 0.73, z * 1.104, 0.628, 0.335, 0.233, satin, 0.04);
    for (let i = 0; i < 7; i++)
      block(p, 0, 0.601 + 0.042 * i, z * 1.227, 0.493, 0.023, 0.062, dark, 0, [0.17]);
    link(p, [-0.53, 0.424, z * 1.254], [0.53, 0.424, z * 1.254], 0.045, trim);
    for (const x of both) link(p, [0.506 * x, 0.418, z * 1.248], [0.403 * x, 0.694, z * 1.251], 0.036, trim);
  }
  block(p, 0, 1.159, 0.911, 0.927, 0.248, 0.426, inset, 0.046, [], "paint");
  block(p, 0, 1.272, 0.911, 0.944, 0.09, 0.451, satin, 0.026, [], "polymer");
  for (const s of both) {
    block(p, s * 0.295, 1.175, 0.909, 0.043, 0.306, 0.475, trim, 0.01, [], "canvas");
    block(p, s * 0.295, 1.166, 1.155, 0.084, 0.076, 0.026, chrome, 0.008);
  }
  const bars = stage("bars", p, 0, 1.211, -0.333);
  cord(
    bars,
    [
      [-0.525, 0.072, 0.116],
      [-0.29, 0.055, 0.042],
      [-0.214, 0, 0],
      [0.214, 0, 0],
      [0.29, 0.055, 0.042],
      [0.525, 0.072, 0.116],
    ],
    0.021,
    axle,
  );
  block(bars, 0, 0.103, -0.019, 0.274, 0.179, 0.146, trim, 0.038, [-0.61], "polymer");
  block(bars, 0, 0.158, 0.05, 0.215, 0.091, 0.01, 0x425855, 0.005, [-0.61], "visor");
  for (const s of both) {
    link(bars, [0.326 * s, 0.066, 0.071], [0.547 * s, 0.068, 0.124], 0.036, rubber, "rubber", 20);
    cord(
      bars,
      [
        [0.226 * s, 0.041, 0.078],
        [0.294 * s, 0.28, -0.037],
        [0.399 * s, 0.321, -0.059],
      ],
      0.014,
      chrome,
    );
    block(bars, 0.421 * s, 0.323, -0.058, 0.177, 0.111, 0.055, satin, 0.023, [-0.06, -0.21 * s]);
    block(bars, 0.421 * s, 0.326, -0.035, 0.158, 0.091, 0.012, 0x77949d, 0.006, [-0.06, -0.21 * s], "visor");
    cord(
      bars,
      [
        [0.276 * s, 0.09, 0.031],
        [0.091 * s, -0.048, 0.138],
        [0.112 * s, -0.26, 0.134],
      ],
      0.009,
      trim,
      "rubber",
    );
  }
  const far = stage("distant_mako", p);
  block(far, 0, 0.565, 0, 0.739, 0.714, 2.376, panel, 0, [], "paint");
  block(far, 0, 0.936, 0.263, 0.528, 0.134, 0.981, rubber);
  block(far, 0, 1.136, 0.941, 0.874, 0.344, 0.448, inset, 0, [], "paint");
  for (const z of [-0.788, 0.778]) {
    block(far, 0, 0.768, z, 1.473, 0.178, 0.844, panel, 0, [], "paint");
    for (const s of both) drum(far, s * 0.584, 0.331, z, 0.331, 0.307, rubber, "x", 11);
  }
  await writeModel(p, "mako", { distance: 0.38, ao: 48 });
}
