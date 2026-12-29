import { TRACKS } from "./maps.js?rev=20261229-r4";
import { span } from "./line-span.js?rev=20261229-r4";
import { model } from "./art.js?rev=20261229-r4";
import {
  group,
  cube,
  tube,
  beam,
  lamp,
  watchGlass,
  sign,
  finish,
  half,
  sides,
  batchScenery,
} from "./scenery.js?rev=20261229-r4";
import { utilities, wires } from "./outpost.js?rev=20261229-r4";
const charcoal = 0x313c3b,
  steel = 0x646962,
  ochre = 0xd69644,
  hazard = 0xe3b25e;

function rails(root, x, start, end) {
  const len = end - start;
  const bed = group(root, x, 0, (start + end) * 0.5);
  cube(
    bed,
    0,
    0.007,
    0,
    3.93,
    0.022,
    len,
    finish("shale", 0x8d8983, 4.2),
    false,
  );
  // The rails are flush at the service-road crossing.
  for (const d of sides) {
    cube(bed, d * 0.749, 0.064, 0, 0.098, 0.103, len, steel, false);
    cube(bed, d * 0.749, 0.122, 0, 0.077, 0.02, len, 0xa9ada3, false);
    cube(bed, d * 0.749, 0.055, 0, 0.164, 0.033, len, charcoal, false);
  }
  const sleepers = Math.floor(len / 0.73);
  for (let i = 0; i < sleepers; i++) {
    const z = (i * len) / sleepers - len / 2 + 0.39;
    cube(
      bed,
      0,
      0.034,
      z,
      2.71,
      0.052,
      0.259,
      i % 3 ? 0x55463c : 0x645950,
      false,
    );
    for (const s of sides)
      cube(bed, 0.854 * s, 0.064, z, 0.111, 0.097, 0.127, 0x6f5642, false);
  }
  for (const z of sides) {
    const stop = group(bed, 0, 0, z * (len * 0.5 - 0.4), z === 1 ? 0 : Math.PI);
    for (const s of sides)
      beam(
        stop,
        [s * 0.76, 0.088, -0.66],
        [s * 0.76, 0.691, 0.072],
        0.141,
        charcoal,
        true,
      );
    cube(stop, 0, 0.722, 0, 2.556, 0.38, 0.234, 0x9f4527);
    for (let i = -3; i <= 3; i++)
      cube(
        stop,
        i * 0.356,
        0.723,
        0.126,
        0.144,
        0.366,
        0.035,
        hazard,
      ).rotation.z = 0.34;
  }
}

function train(root, solid, x, z, type, number, reverse = false) {
  const shell = group(root, x, 0, z, reverse ? Math.PI : 0);
  const diesel = type === "switcher";
  const body = model(type);
  shell.add(body);
  solid(x, z, 3.01, diesel ? 4.35 : 4.45, 13.23, "metal");
  if (diesel) {
    sign(
      shell,
      "NORTH    /    " + number,
      0,
      2.431,
      5.397,
      1.592,
      0.387,
      0,
      "#183537",
      "#efd592",
    );
    for (const d of sides) {
      sign(
        shell,
        String(number),
        1.423 * d,
        2.529,
        2.52,
        0.859,
        0.39,
        d * half,
        "#17363e",
        "#fff4d2",
      );
      lamp(shell, d * 0.149, 3.979, 4.003, 0xffdc8c, 1.56);
      lamp(shell, d * 0.651, 1.68, 5.572, 0xe7bc76, 0.764);
    }
  } else
    for (const d of sides) {
      sign(
        shell,
        "TR  /  " + number,
        1.386 * d,
        2.715,
        1.839,
        1.855,
        0.334,
        d * half,
        "#ded6ba",
        "#41362c",
      );
      sign(
        shell,
        "03",
        1.402 * d,
        2.655,
        3.244,
        0.657,
        0.65,
        d * half,
        "#a52a17",
      ).rotation.z = 0.784;
    }
}

function signalPost(root, solid, x, z, green) {
  const mast = group(root, x, 0, z);
  tube(mast, 0, 2, 0, 0.089, 4, steel);
  cube(mast, 0, 0.34, 0, 0.58, 0.685, 0.51, finish("bunker"));
  cube(mast, 0, 3.811, 0, 0.584, 1.338, 0.413, charcoal);
  for (let i = -1; i <= 1; i++) {
    tube(
      mast,
      0,
      3.824 + i * 0.39,
      0.209,
      0.156,
      0.171,
      0x0f171a,
      22,
    ).rotation.x = half;
    cube(mast, 0, 4.012 + i * 0.39, 0.349, 0.36, 0.032, 0.373, 0x292c2d, false);
  }
  lamp(
    mast,
    0,
    green ? 3.431 : 4.212,
    0.335,
    green ? 0x8ffbc4 : 0xff4020,
    1.33,
  );
  sign(
    mast,
    green ? "S  /  12" : "S  /  08",
    0,
    2.856,
    0.115,
    0.906,
    0.288,
    0,
    "#434640",
  );
  solid(x, z, 0.47, 4.54, 0.52, "metal");
}

function gantry(root, solid, x, z, width, number, turn = 0) {
  const frame = group(root, x, 0, z, turn);
  const rust = finish("oxide", 0xf8a351, 3.2),
    w = width * 0.5;
  function post(u, v, b, h, d, y = 0) {
    solid(
      x + (turn ? v : u),
      z + (turn ? -u : v),
      turn ? d : b,
      h,
      turn ? b : d,
      "metal",
      y,
    );
  }
  for (const d of sides) {
    const side = group(frame, w * d, 0, 0);
    cube(side, 0, 0.717, 0, 1.144, 1.43, 6.22, finish("bunker", 0xc7c6bc, 3.1));
    post(w * d, 0, 1.183, 1.49, 6.23);
    for (const s of sides) {
      cube(side, 0, 6.045, s * 2.206, 0.583, 9.88, 0.613, rust);
      post(w * d, s * 2.206, 0.57, 11.14, 0.58);
      for (let i = 0; i < 6; i++)
        cube(
          side,
          0,
          1.576 + i * 0.29,
          s * 2.21,
          0.614,
          0.115,
          0.632,
          charcoal,
        );
      beam(
        side,
        [0, 3.062, 2.13 * s],
        [0, 7.033, -2.13 * s],
        0.21,
        ochre,
        true,
      );
      beam(
        side,
        [0, 7.033, -2.13 * s],
        [0, 10.76, 2.13 * s],
        0.21,
        ochre,
        true,
      );
      beam(
        frame,
        [w * d, 7.657, s * 2.206],
        [(w - 3.11) * d, 10.779, s * 2.206],
        0.324,
        ochre,
        true,
      );
      cube(frame, 0, 11.267, s * 2.206, width + 6.62, 1.307, 0.716, rust);
      cube(frame, 0, 10.641, s * 2.206, width + 6.64, 0.18, 1.07, charcoal);
      cube(frame, 0, 11.878, s * 2.206, width + 6.61, 0.103, 0.951, steel);
      sign(
        frame,
        "AF    /    YARD    " + number,
        0,
        11.268,
        s * 2.583,
        5.556,
        0.879,
        s > 0 ? 0 : Math.PI,
        "#8e411d",
        "#fff1ca",
      );
      lamp(frame, d * (w + 2.958), 12.074, s * 2.21, 0xff4c11, 0.95);
    }
    for (let i = -1; i <= 1; i += 2) linkLadder(side, 0.354 * d, i * 0.298);
    for (let i = 0; i < 31; i++)
      cube(
        side,
        0.361 * d,
        1.69 + i * 0.309,
        0,
        0.041,
        0.026,
        0.656,
        steel,
        false,
      );
    cube(side, 0, 10.904, 0, 1.033, 0.493, 5.37, rust);
    sign(side, "0" + number, 0, 4.888, 2.53, 1.151, 1.117, 0, "#17282b");
  }
  function linkLadder(side, x, z) {
    tube(side, x, 6.02, z, 0.028, 9.243, steel, 8);
  }
  for (let i = 0; i < 7; i++)
    cube(frame, -w + (i * width) / 6, 11.212, 0, 0.24, 0.408, 4.57, steel);
  post(0, 0, width + 6.62, 1.586, 5.011, 10.52);
  const cab = group(frame, w - 1.66, 9.665, 2.083);
  cube(cab, 0, 0, 0, 2.668, 1.799, 2.02, finish("patina", 0xbfd3c9));
  for (const d of sides) {
    cube(cab, 0, 0.231, d * 1.024, 2.37, 1.048, 0.056, watchGlass());
    cube(cab, d * 1.343, 0.231, 0, 0.068, 1.048, 1.84, watchGlass());
    for (let i = -1; i <= 1; i++)
      cube(cab, 0.564 * i, 0.231, d * 1.071, 0.064, 1.113, 0.044, charcoal);
  }
  post(w - 1.66, 2.083, 2.7, 1.853, 2.07, 8.744);
  const winch = group(frame);
  winch.userData.dynamic = true;
  cube(winch, 0, 11.388, 0, 2.78, 0.986, 4.207, charcoal);
  for (const s of sides) {
    tube(winch, 0, 11.904, s * 1.441, 0.463, 1.661, rust, 14).rotation.z = half;
    for (const d of sides) {
      tube(winch, d * 0.691, 8.816, s * 0.912, 0.028, 4.59, 0x352c2c, 8);
    }
    cube(winch, 0, 6.597, s * 1.246, 3.611, 0.388, 0.342, ochre);
  }
  cube(winch, 0, 6.356, 0, 3.308, 0.253, 2.934, charcoal);
  for (const d of sides)
    for (let i = -4; i < 5; i++)
      cube(
        winch,
        0.362 * i,
        6.582,
        d * 1.437,
        0.155,
        0.376,
        0.043,
        charcoal,
      ).rotation.z = 0.355;
  batchScenery(winch);
  // The model stays in the bounds of the upper truss. A reserved overhead
  // sweep also keeps airborne traffic clear while the hoist crosses.
  post(0, 0, width - 3, 4.63, 2.89, 6.19);
  return (t) => {
    winch.position.x = Math.sin(t * 0.138 + number) * (w - 3.59);
  };
}

function goodsShed(root, solid) {
  const frame = group(root, 0, 0, -3);
  const painted = finish("patina", 0x526f72, 3.8);
  for (const s of sides) {
    cube(
      frame,
      0,
      6.739,
      s * 4.417,
      17.422,
      0.213,
      9.326,
      finish("oxide", 0x8daca6),
      true,
    ).rotation.x = s * 0.161;
    cube(frame, s * 8.446, 5.913, 0, 0.481, 0.489, 18.874, painted);
    for (const z of [-8.3, -2.8, 2.8, 8.3]) {
      cube(frame, s * 8.221, 3.04, z, 0.342, 6.113, 0.353, painted);
      solid(s * 8.221, z - 3, 0.524, 6.211, 0.534, "metal");
      cube(
        frame,
        s * 8.221,
        0.582,
        z,
        0.569,
        1.165,
        0.569,
        finish("bunker", 0xccccbf),
      );
      beam(
        frame,
        [s * 8.221, 4.161, z],
        [s * 6.281, 6.312, z],
        0.215,
        ochre,
        true,
      );
    }
    for (let i = -6; i <= 6; i++)
      cube(
        frame,
        i * 1.32,
        6.873,
        s * 4.39,
        0.064,
        0.091,
        9.14,
        steel,
      ).rotation.x = s * 0.161;
    for (let i = 0; i < 5; i++) {
      const v = s * (8.38 - i * 3.572);
      beam(frame, [-8.512, 5.88, v], [0, 7.354, v], 0.235, steel, true);
      beam(frame, [8.512, 5.88, v], [0, 7.354, v], 0.235, steel, true);
      cube(frame, 0, 5.828, v, 16.578, 0.168, 0.177, painted);
      for (let j = 0; j < 12; j++)
        beam(
          frame,
          [
            -8.11 + j * 1.35,
            j % 2 ? 6.977 - 0.131 * Math.abs(6 - j) : 5.826,
            v,
          ],
          [
            -6.76 + j * 1.35,
            j % 2 ? 5.826 : 6.977 - 0.131 * Math.abs(5 - j),
            v,
          ],
          0.076,
          steel,
          true,
        );
    }
    const signPanel = group(frame, 0, 5.618, s * 8.799, s === 1 ? 0 : Math.PI);
    sign(
      signPanel,
      "B     /     TRANSFER     06",
      0,
      0,
      0,
      7.631,
      0.903,
      0,
      "#21464a",
    );
    for (const x of sides) {
      cube(signPanel, 4.625 * x, -0.016, 0, 1.19, 0.915, 0.16, painted);
      lamp(signPanel, 4.641 * x, -0.094, 0.178, 0xffd891, 1.12);
    }
    for (const z of [-4.7, 4.7]) {
      cube(frame, 4.633 * s, 5.448, z, 2.431, 0.156, 0.541, steel, false);
      lamp(frame, 4.633 * s, 5.257, z, 0xffdda5, 1.576);
    }
  }
  solid(0, -3, 17.34, 1.81, 17.99, "metal", 5.647);
  return { minX: -8.48, maxX: 8.48, minZ: -11.83, maxZ: 5.81, maxY: 5.66 };
}

export function railhead(kit) {
  const {
    root,
    solid,
    building,
    container,
    barrier,
    crate,
    barrel,
    supply,
    workshop,
    revetment,
  } = kit;
  building(-46, 8, 11, 15, "MANIFEST");
  building(47, -43, 22, 23, "MAINTENANCE", true);
  const covered = goodsShed(root, solid);
  for (const [x, a, b] of TRACKS) {
    rails(root, x, a, b);
    for (const z of [a + 0.4, b - 0.4]) solid(x, z, 2.6, 0.879, 0.952, "metal");
  }
  for (const args of [
    [-10, 32, "switcher", 406],
    [-10, 18.25, "cistern", 2894],
    [-10, -35, "cistern", 2611],
    [-18.5, -4, "cistern", 2262],
    [-18.5, -17.75, "switcher", 417, true],
    [11.5, 19, "cistern", 2158],
    [11.5, -21, "cistern", 2831],
    [11.5, -34.75, "switcher", 428, true],
  ])
    train(root, solid, ...args);
  for (const [x, z, g] of [
    [-7.69, 43, false],
    [-15.93, 15, true],
    [-7.22, -19, true],
    [14.08, 29, false],
    [8.684, -44, true],
  ])
    signalPost(root, solid, x, z, g);
  const cranes = [
    gantry(root, solid, -14.2, 15.7, 19, 2),
    gantry(root, solid, -28, -27, 21.5, 5, half),
    gantry(root, solid, 24, 17, 16.6, 6),
  ];
  for (const args of [
    [-24, 32, 10, 0xa14d33],
    [-35, 40, 11, 0x477983],
    [-49, 31, 11, 0xd79551],
    [-29, -7, 13, 0x588885],
    [-43, -24, 12, 0xc48f45],
    [-50, -53, 16, 0x6e8c87],
    [-30, -49, 12, 0xa44827],
    [26, 35, 10, 0x4b7877],
    [35, 0, 10, 0x9c503c],
    [36, -14, 11, 0x766944],
    [18, -16, 10, 0x476569],
    [27, -34, 14, 0xb47445],
    [53, 8, 10, 0x789397],
    [36, 64, 14, 0x99744a],
    [-31, 68, 12, 0x9a5231],
    [61, -39, 10, 0xb17b42],
    // Leave the five-metre centre aisle and both receiver rings clear.
    [5, -25, 8, 0x71989d],
    [-5, 27, 8, 0x90452d],
    [36, -69, 12, 0xa35a43],
    [-37, -71, 10, 0x49818e],
  ])
    container(...args);
  for (const args of [
    [-9.5, 57, 5],
    [5.5, 48, 5, true],
    [22, 48, 9],
    [32, 46, 6, true],
    [-32, 54, 8],
    [-3, 11, 5],
    [5, 21, 5],
    [20, 25, 6],
    [27, 10, 7, true],
    [17, 3, 5],
    [3, -8, 4],
    [-3, 2, 5, true],
    [-31, 17, 7],
    [-24, 3, 5, true],
    [-41, -8, 5],
    [-35, -31, 7, true],
    [-32, -20, 5],
    [4, -30, 5],
    [-4, -53, 4],
    [-26, -56, 5],
    [17, -50, 6],
    [25, -57, 7, true],
    [59, -19, 9],
    [62, 29, 7],
    [-12, 61, 5, true],
    [16.25, 53, 5],
    [-53, -37, 8],
    [6, -67, 5],
    [-48, -14, 6],
  ])
    barrier(...args);
  for (const [x, z] of [
    [13.5, 44],
    [-13, 48],
    [-5, 35],
    [3.44, 33],
    [-32, 24],
    [-38, -12],
    [-32, -31],
    [19, 12],
    [24, 22],
    [4.97, 1],
    [23, -12],
    [-6, -28],
    [43, -19],
    [21, -33],
    [-43, -64],
    [43, -50],
  ]) {
    crate(x, z, 1.53, 3);
    crate(x + 1.54, z + 0.16, 1.37, 2);
  }
  for (const [x, z] of [
    [7, 31],
    [21, -18],
    [-24, -20],
    [-6, -35],
    [-28, 29],
    [48, 9],
  ])
    barrel(x, z);
  for (const [x, z] of [
    [-8, 62],
    [-35, 15],
    [4.61, 8],
    [18, -26],
    [-36, -41],
  ])
    supply(x, z);
  for (const [x, z, a] of [
    [-15.2, 63, 0],
    [23, 54, Math.PI],
    [-49, 18, 0],
    [-34, -14, 0],
    [24, -25, Math.PI],
    [18, 9, 0],
  ])
    workshop(x, z, a);
  for (const [x, z, a] of [
    [27, 2, true],
    [-4, -15, true],
    [19, 36],
    [-12, -47],
    [19, -28],
    [29, -47],
    [-24, 24, true],
  ])
    revetment(x, z, a);
  for (const x of [-51, 48]) {
    let last;
    for (const z of [58, 38, 21, -12, -28]) {
      const now = [x, z, 8.53];
      utilities(root, ...now);
      solid(x, z, 0.42, 8.53, 0.42, "metal");
      if (last) wires(root, last, now);
      last = now;
    }
  }
  // From the shed eaves to the fixed southern yard beams, clear of the
  // travelling hoists. The two gantries stand at different depths.
  for (const side of sides) {
    const end = (side < 0 ? 15.7 : 17) - 2.206;
    span(
      root,
      [
        [side * 8.446, 5.94, 5.35],
        [side * 11.86, 6.3, (5.35 + end) * 0.5],
        [side * 15.282, 10.7, end],
      ],
      0.027,
    );
  }
  return {
    covered,
    update(time) {
      for (const crane of cranes) crane(time);
    },
  };
}
