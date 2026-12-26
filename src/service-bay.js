// Surface-mounted workshop equipment. The wall planes, shutter jambs and
// overhead trusses set the clearance; do not build any new floor obstacles.
import {
  group,
  cube,
  tube,
  finish,
  sides,
  half,
} from "./scenery.js?rev=20261226-r2";
import { plate } from "./yard-finish.js?rev=20261226-r2";
import { labelFace } from "./workshop-art.js?rev=20261226-r2";

const iron = 0x323e3e,
  black = 0x202828,
  zinc = 0x828d85,
  yellow = 0xc18b38,
  red = 0x96422c,
  grey = 0x737f77;
const sites = {
  "TIDAL STATION": ["tide", "METEOROLOGY"],
  "GRID CONTROL": ["pump", "SWITCHGEAR"],
  MANIFEST: ["track", "DISPATCH"],
  "AIR STATION": ["rotor", "AVIATION"],
  "PUMP SERVICE": ["pump", "HYDRAULICS"],
  MAINTENANCE: ["track", "RAIL SERVICE"],
};

// All depths are measured inward from the existing wall. The equipment
// lies between the protective base and the sill or between two uprights.
function panel(wall, kind, x, y, w, h, color = grey) {
  cube(wall, x, y, 0.054, w + 0.076, h + 0.075, 0.111, color, false);
  return labelFace(wall, kind, x, y, 0.116, w, h);
}

function pipe(wall, x, y, w, diameter, color) {
  const conduit = tube(wall, x, y, 0.055, diameter * 0.5, w, color);
  conduit.rotation.z = half;
  conduit.castShadow = false;
}

function hose(wall, x, y) {
  panel(wall, "reel", x, y, 0.901, 0.901, red);
  cube(wall, x, y + 0.52, 0.066, 1.013, 0.077, 0.161, grey, false);
  const hub = tube(wall, x, y, 0.136, 0.117, 0.055, red);
  hub.rotation.x = half;
  hub.castShadow = false;
  cube(wall, x, y, 0.169, 0.417, 0.057, 0.032, zinc, false).rotation.z = -0.59;
}

function board(wall, x, y, w) {
  panel(wall, "tools", x, y, w, 0.48 * w, iron);
  // The wrench rail and shallow parts tray are proud of the toolboard.
  cube(wall, x, y + 0.24 * w, 0.083, w + 0.11, 0.063, 0.172, zinc, false);
  cube(wall, x, y - 0.237 * w, 0.091, w + 0.13, 0.085, 0.183, iron, false);
  cube(wall, x, y - 0.229 * w, 0.186, w + 0.13, 0.041, 0.014, yellow, false);
}

function manifold(wall, x, y, w) {
  const pair = group(wall, x, y, 0);
  for (const s of sides) {
    pipe(pair, 0, s * 0.186, w, 0.081, s > 0 ? red : zinc);
    cube(pair, s * (w / 2 - 0.172), 0, 0.049, 0.088, 0.734, 0.129, iron, false);
  }
  panel(pair, "meter", -0.211, 0, 0.953, 0.953, iron);
  panel(pair, "isolate", 0.623, -0.047, 0.409, 0.806, iron);
}

function extractor(wall, x, y, span) {
  cube(wall, x, y, 0.062, span, 1.23, 0.124, zinc, false);
  plate(wall, "fan", x - (span - 1.176) * 0.5, y, 0.135, 1.101, 1.101);
  plate(wall, "vent", x + 0.576, y, 0.135, span - 1.235, 1.102);
}

function plan(wall, x, y, w, sheet) {
  const h = w * 0.841;
  panel(wall, sheet, x, y, w, h, zinc);
  cube(wall, x, y + h * 0.5 + 0.03, 0.102, w + 0.091, 0.076, 0.21, iron, false);
  const log = labelFace(
    wall,
    "log",
    x + w * 0.429,
    y - h * 0.307,
    0.127,
    w * 0.183,
    h * 0.41,
  );
  log.rotation.z = -0.087;
}

function panelWall(wall, s, d, hangar, sheet) {
  const n = hangar ? 8 : 5,
    pitch = d / n;
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) * pitch - d / 2;
    const z = s * u;
    // Never put the controls behind an existing rack of boxes.
    if (hangar ? z > 0 && z < 9.1 : s < 0 && z < -0.7 && z > -5.6) continue;
    if (j === 1 || j === n - 1) {
      if (s > 0 && j === n - 1) plan(wall, u, 2.24, 2.062, sheet);
      else if (s > 0 || j === n - 1) {
        extractor(wall, u, 2.243, pitch * 0.786);
        pipe(wall, u, 3.121, pitch - 0.161, 0.079, zinc);
      } else {
        hose(wall, u - 0.51, 1.872);
        panel(wall, "isolate", u + 0.589, 1.872, 0.511, 1.026, iron);
        pipe(wall, u, 2.641, pitch - 0.12, 0.068, red);
        labelFace(wall, "caution", u, 2.984, 0.014, 1.125, 0.284);
      }
    } else if (j === 2) {
      board(wall, u, 1.747, 2.058);
    } else if ((j + s) % 3 === 0) {
      manifold(wall, u, 1.759, pitch - 0.157);
    } else {
      for (const h of [1.476, 1.629])
        pipe(wall, u, h, pitch - 0.092, 0.079, h < 1.5 ? zinc : iron);
      cube(wall, u, 1.554, 0.086, 0.073, 0.428, 0.08, zinc, false);
    }
  }
}

function rearPlant(root, w, d, hangar, sheet) {
  const wall = group(root, 0, 0, -d * 0.5 - 0.276, Math.PI);
  const length = w + 0.417;
  cube(
    wall,
    0,
    0.481,
    0.03,
    length,
    0.964,
    0.102,
    finish("patina", iron),
    false,
  );
  cube(
    wall,
    0,
    1.009,
    0.019,
    length,
    0.104,
    0.127,
    hangar ? yellow : red,
    false,
  );
  for (const h of [3.863, 4.053])
    pipe(wall, 0, h, length, 0.092, h > 4 ? zinc : iron);
  for (const s of sides) {
    const site = group(wall, s * w * 0.315, 2.314, 0);
    const width = hangar ? 3.774 : 2.886;
    cube(site, 0, 0, 0.046, width, 1.763, 0.108, finish("patina", grey), false);
    for (const k of sides)
      plate(site, "fan", k * width * 0.249, 0, 0.114, width * 0.466, 1.535);
    cube(site, 0, 0.9, 0.09, width + 0.124, 0.091, 0.194, iron, false);
    cube(
      wall,
      s * (w / 2 - 0.212),
      2.23,
      0.081,
      0.122,
      4.46,
      0.153,
      grey,
      false,
    );
    cube(wall, s * w * 0.155, 3.101, 0.059, 0.076, 1.651, 0.088, iron, false);
    if (hangar) {
      const rack = group(wall, s * w * 0.13, 0, 0);
      manifold(rack, 0, 1.891, 2.798);
      pipe(rack, 0, 2.596, 2.798, 0.073, zinc);
    }
  }
  plan(wall, 0, 2.419, hangar ? 2.081 : 1.731, sheet);
}

export function stationDetails(root, w, d, hangar, title) {
  const [sheet, heading] =
    sites[title] ?? sites[hangar ? "AIR STATION" : "TIDAL STATION"];
  rearPlant(root, w, d, hangar, sheet);
  const back = group(root, 0, 0, -d / 2 + 0.276);
  for (const s of sides) {
    const wall = group(root, s * (w * 0.5 - 0.276), 0, 0, -s * half);
    panelWall(wall, s, d, hangar, sheet);
    // A real termination for the bank of conduits above the bench.
    const x = s * (w * 0.136 + 0.161);
    panel(
      back,
      hangar ? "meter" : "isolate",
      x,
      hangar ? 1.425 : 1.668,
      hangar ? 0.898 : 0.432,
      0.866,
      iron,
    );
    cube(
      back,
      x,
      hangar ? 1.943 : 2.173,
      0.084,
      0.531,
      0.126,
      0.167,
      zinc,
      false,
    );
    if (hangar) {
      if (s < 0) board(back, -6.405, 2.036, 2.56);
      else plan(back, 5.121, 1.873, 1.64, sheet);
    }
    // Shutter runners and inspection panel flush with the inside face.
    const entrance = group(root, s * w * 0.32, 0, d * 0.5 - 0.278, Math.PI);
    const span = w * 0.36;
    cube(
      entrance,
      0,
      0.509,
      0.02,
      span,
      0.981,
      0.058,
      finish("patina", iron),
      false,
    );
    cube(
      entrance,
      0,
      1.028,
      0.02,
      span,
      0.106,
      0.077,
      hangar ? yellow : red,
      false,
    );
    cube(
      entrance,
      s * (span * 0.5 - 0.104),
      2.133,
      0.067,
      0.205,
      4.23,
      0.149,
      zinc,
      false,
    );
    labelFace(
      entrance,
      "stripe",
      s * (span * 0.5 - 0.104),
      1.091,
      0.151,
      1.97,
      0.178,
    ).rotation.z = half;
    const offset = s * (hangar ? 1.13 : 0.715);
    if (s > 0) hose(entrance, offset, 1.757);
    else panel(entrance, "meter", offset, 1.779, 1.044, 1.044, iron);
    if (hangar) {
      plan(entrance, -s * 2.51, 2.343, 1.871, sheet);
      plate(entrance, "vent", offset, 3.087, 0.032, 3.227, 0.915);
    }
    cube(root, s * w * 0.424, 4.254, 0, 0.276, 0.254, d - 0.62, iron, false);
    // Keep the centre of the bay open right up to the existing hoist.
    for (const k of sides) {
      const h = k * d * 0.334;
      cube(root, s * w * 0.418, 4.233, h, 0.498, 0.282, 0.325, zinc, false);
    }
  }
  if (!hangar) plan(back, 3.523, 2.067, 1.893, sheet);
  cube(root, 0, 3.817, d / 2 - 0.352, w * 0.29, 0.468, 0.159, iron, false);
  plate(root, "vent", 0, 3.817, d / 2 - 0.447, w * 0.277, 0.391, Math.PI);
  return heading;
}

function wing(wall, pitch, bay, s) {
  const origin = group(wall, bay * pitch, 0, 0);
  labelFace(origin, "sill", 0, 0.708, 0.131, pitch - 0.059, 1.403);
  if (bay === -1.5 && s > 0) {
    const u = Math.min(pitch * 0.205, 1.19);
    hose(origin, u, 2.165);
    panel(origin, "log", -u, 2.185, 0.459, 0.912, iron);
    pipe(origin, 0, 2.871, pitch - 0.163, 0.072, red);
    cube(origin, u, 2.768, 0.056, 0.068, 0.203, 0.073, red, false);
  } else if (bay === -0.5 && s > 0) {
    board(origin, 0, 2.237, Math.min(2.686, pitch - 0.441));
  } else if (bay === 0.5 && s < 0) {
    manifold(origin, 0, 2.151, pitch - 0.092);
  } else if (bay === 1.5 || (bay === -1.5 && s < 0)) {
    extractor(origin, 0, 2.237, Math.min(pitch - 0.363, 3.563));
  } else {
    for (const h of [1.76, 1.942, 2.162, 2.69])
      pipe(
        origin,
        0,
        h,
        pitch - 0.101,
        h < 2 ? 0.083 : 0.119,
        h < 2.1 ? iron : zinc,
      );
    for (const k of sides)
      cube(
        origin,
        k * pitch * 0.283,
        2.246,
        0.072,
        0.071,
        1.18,
        0.137,
        iron,
        false,
      );
    cube(origin, 0, 2.69, 0.107, 1.021, 0.131, 0.052, iron, false);
    labelFace(origin, "stripe", 0, 2.69, 0.139, 0.996, 0.118);
  }
  cube(origin, 0, 1.438, 0.084, pitch, 0.074, 0.171, yellow, false);
}

function shutter(end, span, opening, s, sheet) {
  const w = span - opening / 2;
  for (const k of sides) {
    const panelX = k * (span - w * 0.5);
    const bay = group(end, panelX, 0, 0);
    // A pair of exposed risers connects the motor and local isolator.
    cube(
      bay,
      k * (w / 2 - 0.231),
      2.543,
      0.038,
      0.171,
      5.023,
      0.091,
      iron,
      false,
    );
    cube(
      bay,
      -k * (w / 2 - 0.612),
      2.651,
      0.049,
      0.066,
      3.557,
      0.082,
      zinc,
      false,
    );
    const strip = w * 0.686;
    plate(bay, "vent", 0, 3.309, 0.063, strip, 0.757);
    if (k === s) {
      panel(bay, "meter", 0, 1.759, 1.034, 1.034, iron);
      if (w > 5) panel(bay, "isolate", s * 1.37, 1.759, 0.582, 1.094);
    } else {
      panel(bay, sheet, 0, 1.874, Math.min(2.341, w - 1.921), 1.685, iron);
    }
    labelFace(bay, "sill", 0, 0.347, 0.051, w - 0.143, 0.643);
    pipe(bay, 0, 4.105, w - 0.17, 0.063, zinc);
  }
  cube(end, 0, 4.711, 0.071, opening + 0.388, 0.54, 0.157, iron, false);
  plate(end, "vent", 0, 4.711, 0.165, opening + 0.237, 0.413);
}

export function hallDetails(house, w, d, door, sheet) {
  const pitch = 0.492 * d;
  for (const s of sides) {
    const wall = group(house, s * (w - 0.12), 0, 0, -s * half);
    // Four bays inside the existing struts. The new backlit face of
    // each pane sits behind the old mullions, not across the windows.
    for (const n of [-1.5, -0.5, 0.5, 1.5]) wing(wall, pitch, n, s);
    for (let i = -2; i <= 2; i++) {
      const x = i * d * 0.376;
      labelFace(wall, "glass", x, 3.671, 0.042, d * 0.309, 0.999);
      cube(wall, x, 3.671, 0.067, 0.077, 1.078, 0.064, zinc, false);
      cube(wall, x, 4.691, 0.038, d * 0.309, 0.663, 0.087, iron, false);
    }
    const end = group(house, 0, 0, s * (d - 0.171), s > 0 ? Math.PI : 0);
    shutter(end, w, door, s, sheet);
    const rig = group(house, s * w * 0.577, 5.019, 0);
    cube(rig, 0, 0.063, 0, 0.409, 0.237, 2 * d - 0.482, iron, false);
    for (const k of [-1, 0, 1]) {
      const z = k * d * 0.641;
      cube(rig, 0, -0.005, z, 0.56, 0.139, 0.293, zinc, false);
      const light = labelFace(
        rig,
        "glass",
        0,
        -0.058,
        z + 0.218 * d,
        0.263,
        0.254 * d,
      );
      light.rotation.x = half;
    }
    const duct = tube(rig, s * w * 0.091, 0.085, 0, 0.117, 2 * d - 0.378, zinc);
    duct.rotation.x = half;
    duct.castShadow = false;
  }
}

// Keep the original 2.23 x 1.21 x 1.53 bounds including lids and handles.
export function accessCover(house, x) {
  const vault = group(house, x, 0, 0, x < 0 ? Math.PI : 0);
  cube(vault, 0, 0.563, 0, 2.146, 1.118, 1.421, finish("patina", grey));
  cube(vault, 0, 1.118, 0, 2.226, 0.121, 1.528, iron, false);
  for (const s of sides) {
    cube(
      vault,
      0,
      1.176,
      s * 0.365,
      2.128,
      0.052,
      0.703,
      finish("patina", zinc),
      false,
    );
    cube(vault, -0.814, 1.201, s * 0.369, 0.083, 0.016, 0.258, black, false);
    plate(vault, "vent", 0, 1.208, s * 0.368, 1.31, 0.513).rotation.x = -half;
    cube(vault, -1.035, 0.561, s * 0.676, 0.142, 1.102, 0.164, iron, false);
  }
  labelFace(vault, "stripe", -1.114, 1.12, 0, 1.518, 0.108, -half);
  labelFace(vault, "caution", -1.082, 0.823, 0, 0.746, 0.193, -half);
}

export function benchCover(house, x, sheet) {
  const chest = group(house, x, 0, 0, x < 0 ? Math.PI : 0);
  const finishColor = {
    rotor: 0x94603e,
    track: 0x866f4a,
    pump: 0x54777b,
    tide: 0x526960,
  }[sheet];
  const skin = finish("patina", finishColor, 2.257);
  cube(chest, 0, 0.577, 0, 2.159, 1.138, 1.416, skin);
  cube(chest, 0, 0.088, 0, 2.218, 0.156, 1.512, iron, false);
  cube(chest, 0, 1.141, 0, 2.228, 0.111, 1.526, finish("patina", zinc), false);
  for (const k of sides) {
    const side = group(chest, 0, 0, k * 0.71, k > 0 ? 0 : Math.PI);
    cube(side, 0, 0.613, 0, 1.951, 0.873, 0.022, black, false);
    for (let i = 0; i < 4; i++) {
      const y = 0.295 + 0.212 * i;
      cube(side, -0.272, y, 0.023, 1.368, 0.189, 0.033, skin, false);
      cube(side, -0.272, y + 0.05, 0.039, 1.133, 0.037, 0.023, zinc, false);
    }
    plate(side, "vent", 0.679, 0.474, 0.02, 0.443, 0.488);
    labelFace(
      side,
      sheet === "track" ? "freight" : "service",
      0.674,
      0.891,
      0.022,
      0.48,
      0.126,
    );
    for (const j of sides)
      cube(side, j * 1.024, 0.612, 0.015, 0.149, 0.992, 0.069, iron, false);
  }
  const face = group(chest, -1.081, 0, 0, -half);
  if (sheet === "pump" || sheet === "tide") {
    labelFace(face, "meter", -0.172, 0.618, 0.007, 0.811, 0.777);
    labelFace(face, "isolate", 0.438, 0.618, 0.007, 0.319, 0.695);
  } else {
    plate(face, "vent", 0, 0.543, 0.007, 1.237, 0.463);
    labelFace(face, "stripe", 0, 0.946, 0.008, 1.31, 0.104);
  }
  const paper = labelFace(chest, sheet, -0.408, 1.203, 0.023, 0.737, 0.593);
  paper.rotation.set(-half, 0, -0.147);
  const sheetLog = labelFace(chest, "log", 0.006, 1.208, 0.188, 0.235, 0.343);
  sheetLog.rotation.set(-half, 0, 0.185);
}

export function annexControls(wall) {
  plan(wall, -2.381, 1.974, 2.097, "rotor");
  panel(wall, "isolate", 0.208, 1.721, 0.431, 0.887, iron);
  for (const h of [1.172, 1.323]) pipe(wall, -0.504, h, 1.827, 0.065, zinc);
}
