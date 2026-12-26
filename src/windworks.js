// Swept profiles for a coastal wind farm. The five rotors share an indexed
// mesh and a paint finish. Only the whole assembly turns about the bearing.
import { tile, srgb } from "./art.js?rev=20261226-r3";
import {
  cube,
  tube,
  sides,
  half,
  sign,
  finish,
} from "./scenery.js?rev=20261226-r3";
import { plate } from "./yard-finish.js?rev=20261226-r3";

const T = window.THREE;
const porcelain = 0xc3c6bb,
  shade = 0x9ba6a2,
  alloy = 0x818d89,
  steel = 0x404b4b,
  gasket = 0x2c3637,
  oxide = 0xc34b2b,
  salt = 0x65716a;
const tau = Math.PI * 2;
let paint, rotor, frame;

function mould(build) {
  const p = [],
    uv = [],
    tint = [],
    triangles = [],
    seams = [];
  // A section is [station, half width, paint, half depth, sweep, pitch, camber].
  function loft(profile, count, axis, phase = 0) {
    const stride = count + 1;
    const cos = Math.cos(phase),
      sin = Math.sin(phase);
    const start = p.length / 3;
    for (const [h, w, hex, depth = w, dx = 0, pitch = 0, foil = 0] of profile) {
      const base = p.length / 3;
      seams.push([base, base + count]);
      const coat = srgb(hex);
      const c = Math.cos(pitch),
        s = Math.sin(pitch);
      for (let j = 0; j <= count; j++) {
        const angle = (j * tau) / count;
        let a = Math.sin(angle),
          b = Math.cos(angle);
        if (axis === "case") {
          // Rounded rectangular gearbox shell, circular spindle and tower.
          a = Math.sign(a) * Math.pow(Math.abs(a), 0.43);
          b = Math.sign(b) * Math.pow(Math.abs(b), 0.43);
        }
        const x = a * w;
        // Thick, rounded leading edge. Sweep the thin trailing edge back
        // progressively as each cylindrical root opens out into a foil.
        const z = depth * (b * (1 - a * foil) + 0.19 * foil * (1 - a * a));
        if (axis === "blade") {
          const u = x * c + z * s + dx;
          p.push(u * cos - h * sin, u * sin + h * cos, z * c - x * s);
        } else if (axis === "mast") p.push(x, h, z);
        else p.push(x, (axis === "case" ? 32 : 0) - z, h);
        // Project the nose from the front; wrapping it pinches the paint
        // into a star at the tip of the spinner.
        if (axis === "hub" && h < -0.8) uv.push(x * 0.316, z * 0.316);
        else uv.push((j / count) * (axis === "mast" ? 2 : 1), h * 0.233);
        tint.push(coat.r, coat.g, coat.b);
        if (j && base > start) {
          const k = base + j - 1;
          triangles.push(
            k - stride,
            k + 1 - stride,
            k,
            k,
            k + 1 - stride,
            k + 1,
          );
        }
      }
    }
  }
  build(loft);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  // The two copies at the UV seam must light as a continuous surface.
  const n = g.attributes.normal,
    a = new T.Vector3(),
    b = new T.Vector3();
  for (const [i, j] of seams) {
    a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
    n.setXYZ(j, a.x, a.y, a.z);
  }
  return g;
}

function blades(loft) {
  loft(
    [
      [-1.45, 0, porcelain],
      [-1.449, 0.17, porcelain],
      [-1.41, 0.31, porcelain],
      [-1.26, 0.64, porcelain],
      [-1.04, 0.87, porcelain],
      [-0.83, 1.01, porcelain],
      [-0.805, 1.015, gasket],
      [-0.75, 1.04, alloy],
      [-0.72, 1.07, porcelain],
      [-0.46, 1.17, porcelain],
      [0, 1.2, porcelain],
      [0.59, 1.15, shade],
      [0.72, 1.11, shade],
      [0.76, 1.04, steel],
      [0.87, 1.015, gasket],
      [0.99, 0.92, alloy],
    ],
    16,
    "hub",
  );
  const spar = [
    [0.88, 0.53, steel],
    [1.17, 0.54, steel],
    [1.2, 0.545, alloy],
    [1.31, 0.54, alloy],
    [1.335, 0.485, gasket],
    [1.45, 0.47, gasket],
    [1.48, 0.475, shade],
    [1.58, 0.47, porcelain],
    [1.93, 0.46, porcelain],
    [2.56, 0.62, porcelain, 0.34, 0.14, 0.34, 0.34],
    [3.62, 0.864, porcelain, 0.216, 0.34, 0.39, 0.71],
    [4.52, 0.945, porcelain, 0.182, 0.41, 0.31, 0.79],
    [5.7, 0.898, porcelain, 0.161, 0.38, 0.23, 0.81],
    [8.56, 0.735, porcelain, 0.126, 0.291, 0.14, 0.82],
    [11.9, 0.554, porcelain, 0.087, 0.257, 0.08, 0.82],
    [14.17, 0.419, porcelain, 0.069, 0.306, 0.05, 0.81],
    [14.19, 0.418, oxide, 0.069, 0.307, 0.05, 0.81],
    [15.43, 0.34, oxide, 0.055, 0.362, 0.036, 0.81],
    [15.45, 0.339, porcelain, 0.055, 0.363, 0.036, 0.81],
    [16.43, 0.267, porcelain, 0.046, 0.437, 0.03, 0.8],
    [16.45, 0.265, oxide, 0.046, 0.439, 0.03, 0.8],
    [17.14, 0.193, oxide, 0.039, 0.542, 0.018, 0.72],
    [17.5, 0.12, oxide, 0.029, 0.659, 0, 0.51],
    [17.57, 0, oxide, 0, 0.736],
  ];
  for (let i = 0; i < 3; i++) loft(spar, 10, "blade", (tau * i) / 3);
}

const radius = (y) => 1.482 - (0.858 * y) / 32;

function nacelle(loft) {
  const shell = [
    [0, 1.482, salt],
    [1.5, radius(1.5), salt],
    [1.74, radius(1.74), steel],
    [1.86, radius(1.86), alloy],
    [2.02, radius(2.02), salt],
    [4.65, radius(4.65), shade],
  ];
  for (const y of [7.2, 14, 20.8, 27.6])
    shell.push(
      [y - 0.045, radius(y - 0.045), shade],
      [y, radius(y) + 0.013, salt],
      [y + 0.04, radius(y + 0.04), shade],
      [y + 0.19, radius(y + 0.19), porcelain],
    );
  shell.push(
    [28.6, radius(28.6), porcelain],
    [28.63, radius(28.63), oxide],
    [29.23, radius(29.23), oxide],
    [29.26, radius(29.26), porcelain],
    [30.3, radius(30.3), shade],
    [30.52, 0.671, steel],
    [30.58, 0.784, gasket],
    [30.84, 0.786, steel],
    [30.88, 0.837, shade],
    [31.53, 0.837, shade],
  );
  loft(shell, 20, "mast");
  loft(
    [
      [-2.82, 0.8, steel, 0.75],
      [-2.61, 0.93, steel, 0.84],
      [-2.54, 1.02, shade, 0.9],
      [-2.28, 1.12, porcelain, 1.035],
      [-1.97, 1.177, porcelain, 1.095],
      [0.65, 1.177, porcelain, 1.095],
      [0.69, 1.164, salt, 1.085],
      [0.74, 1.16, shade, 1.08],
      [0.78, 1.177, porcelain, 1.095],
      [2.16, 1.17, porcelain, 1.085],
      [2.21, 1.172, oxide, 1.086],
      [2.55, 1.13, oxide, 1.057],
      [2.59, 1.116, porcelain, 1.047],
      [3.06, 0.999, porcelain, 0.934],
      [3.19, 0.919, shade, 0.851],
      [3.22, 0.83, alloy, 0.784],
      [3.221, 0, alloy, 0],
    ],
    16,
    "case",
  );
}

function cast(parent, shape) {
  const mesh = new T.Mesh(shape, paint);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

export function windGenerator(unit, head, number, deck) {
  if (!paint) {
    paint = tile("patina", 0xffffff, 0.68, 0.15, 0.39);
    paint.vertexColors = true;
    // Coated fibreglass weathers more slowly than exposed yard steel.
    // Retain the packed normal and roughness map beneath the enamel.
    const finishPaint = paint.onBeforeCompile;
    paint.customProgramCacheKey = () => "coastal-enamel";
    paint.onBeforeCompile = (shader) => {
      finishPaint(shader);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(.72),diffuseColor.rgb,.32);",
      );
    };
    rotor = mould(blades);
    frame = mould(nacelle);
  }
  cast(head, rotor);
  cast(unit, frame);

  const serial = "WT   /   0" + number;
  cube(unit, 0, 32, 3.222, 1.5, 1.19, 0.088, steel);
  plate(unit, "vent", 0, 32.097, 3.271, 1.37, 0.89);
  sign(unit, serial, 0, 31.563, 3.274, 0.882, 0.198);
  cube(unit, 0, 33.095, 0.196, 1.296, 0.195, 2.77, alloy);
  for (const s of sides) {
    const a = s * half;
    plate(unit, "fan", 0, 33.203, 0.196 + s * 0.68, 1.17, 1.17).rotation.x =
      -half;
    plate(unit, "vent", s * 1.181, 31.862, 1.435, 1.025, 0.75, a);
    sign(unit, serial, s * 1.188, 32.04, -0.659, 1.87, 0.46, a);
    cube(unit, 0.779 * s, 33.136, 2.61, 0.059, 0.568, 0.059, steel, false);
    cube(unit, 0.779 * s, 33.394, 1.654, 0.053, 0.05, 2, alloy, false);
    cube(unit, 0.779 * s, 33.23, 0.68, 0.059, 0.379, 0.059, steel, false);
  }
  cube(unit, 0.775, 33.306, 1.688, 0.14, 0.43, 0.14, steel, false);
  // One generator is integrated in the maintenance station. Its flashing
  // and bolts sit at roof level rather than at the hidden concrete footing.
  const r = radius(deck);
  tube(unit, 0, deck + 0.059, 0, r + 0.45, 0.148, steel, 24).castShadow = false;
  tube(unit, 0, deck + 0.179, 0, r + 0.235, 0.159, alloy, 24).castShadow =
    false;
  tube(unit, 0, deck + 0.286, 0, r + 0.074, 0.113, steel, 24).castShadow =
    false;
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    cube(
      unit,
      Math.sin(a) * (r + 0.335),
      deck + 0.168,
      Math.cos(a) * (r + 0.335),
      0.087,
      0.119,
      0.087,
      shade,
      false,
    ).rotation.y = a;
  }
  cube(unit, 0, deck + 1.308, -r + 0.115, 1.095, 2.003, 0.29, steel, false);
  cube(
    unit,
    0,
    deck + 1.31,
    -r - 0.034,
    0.95,
    1.869,
    0.06,
    finish("patina", shade),
    false,
  );
  cube(unit, 0.37, deck + 1.27, -r - 0.079, 0.06, 0.25, 0.071, gasket, false);
  for (const k of sides)
    cube(
      unit,
      -0.465,
      deck + 1.32 + k * 0.707,
      -r - 0.066,
      0.072,
      0.164,
      0.07,
      steel,
      false,
    );
  plate(unit, "panel", 0, deck + 1.56, -r - 0.072, 0.454, 0.226, Math.PI);
  plate(unit, "vent", 0, deck + 0.82, -r - 0.072, 0.68, 0.31, Math.PI);
  sign(unit, serial, 0, deck + 2.032, -r - 0.072, 0.812, 0.195, Math.PI);
}
