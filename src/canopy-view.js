// Only the straps within arm's reach belong in the foreground pass. The
// canopy lives in the world; changing this pose never changes the camera.
import { canvasMap, srgb, tile } from "./art.js?rev=20261226-r3";
import { clamp } from "./core.js?rev=20261226-r3";

const T = globalThis.THREE;
const smooth = T.MathUtils.smoothstep;

function webbing() {
  const map = canvasMap(128, 1024, (c, w, h) => {
    c.fillStyle = "#222c30";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ef762b";
    c.fillRect(0, h - 139, w, 135);
    for (const x of [5, w - 13]) {
      c.fillStyle = "#e68b34";
      c.fillRect(x, 0, 8, h);
      c.fillStyle = "#c4b693";
      for (let y = 0; y < h; y += 16) c.fillRect(x < 20 ? 19 : 105, y, 4, 10);
    }
    c.lineWidth = 5;
    c.strokeStyle = "#c4b693";
    c.strokeRect(29, h - 275, 70, 116);
    for (const x of [29, 99]) {
      c.beginPath();
      c.moveTo(x, h - 275);
      c.lineTo(w - x, h - 159);
      c.stroke();
    }
    c.lineWidth = 14;
    c.strokeStyle = "#222c30";
    for (let i = 0; i < 2; i++) {
      const y = h - 119 + i * 45;
      c.beginPath();
      c.moveTo(26, y);
      c.lineTo(64, y + 23);
      c.lineTo(102, y);
      c.stroke();
    }
    for (let y = 0; y < h; y += 4) {
      c.fillStyle = "#d5dece27";
      c.fillRect(0, y, w, 1);
      c.fillStyle = "#000c1655";
      c.fillRect(0, y + 2, w, 1);
    }
  });
  map.encoding = T.sRGBEncoding;
  return new T.MeshStandardMaterial({ map, roughness: 0.87 });
}

function altimeter(glove, pivot, normal) {
  const map = canvasMap(128, 128, (c) => {
    c.translate(64, 64);
    c.textAlign = "center";
    c.fillStyle = "#0b2027";
    c.fillRect(-64, -64, 128, 128);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i % 5 ? "#91bbbf" : "#ffad46";
      c.fillRect(-1.6, -63, 3.2, i % 5 ? 6 : 10);
      c.rotate(Math.PI / 20);
    }
    c.fillStyle = "#cadece";
    c.font = "bold 19px Arial";
    c.fillText("M", 0, 46);
  });
  map.encoding = T.sRGBEncoding;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const face = new T.Mesh(
    new T.CircleGeometry(0.0336, 48),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  face.position.copy(pivot).addScaledVector(normal, 0.0045);
  face.rotation.set(-1.014, -0.59, 0.31, "YXZ");
  glove.add(face);
  // Keep the dial and bezel fixed. Upload only when crossing a metre.
  const c = map.image.getContext("2d");
  let previous;
  return (height) => {
    const metres = Math.max(0, Math.ceil(height));
    if (metres === previous) return;
    previous = metres;
    c.fillStyle = "#0b2027";
    c.fillRect(-42, -36, 84, 62);
    c.fillStyle = metres <= 5 ? "#ffad46" : "#95ffea";
    c.font = "900 64px Arial";
    c.fillText(metres, 0, 17, 78);
    map.needsUpdate = true;
  };
}

function controls() {
  const grip = new T.Group();
  const web = new T.Group();
  const steel = new T.MeshStandardMaterial({
    color: srgb(0x8b9189),
    metalness: 0.76,
    roughness: 0.31,
  });
  const loop = new T.CatmullRomCurve3(
    [
      [-31, 12],
      [-27, 20],
      [27, 20],
      [31, 12],
      [16, -19],
      [0, -21],
      [-16, -19],
    ].map(([x, y]) => new T.Vector3(x * 0.001, y * 0.001, 0)),
    true,
  );
  const ring = new T.Mesh(new T.TubeGeometry(loop, 42, 0.005, 8, true), steel);
  ring.position.y = 0.019;
  web.add(ring);
  const rubber = tile("hide", 0x3a4849, 0.81, 0.07, 0.47);
  const profile = [
    [0, -0.101],
    [0.022, -0.101],
    [0.026, -0.098],
    [0.026, -0.069],
  ];
  for (let i = 0; i < 18; i++) {
    profile.push(
      [0.025, -0.068 + i * 0.008],
      [0.027, -0.065 + i * 0.008],
      [0.027, -0.062 + i * 0.008],
    );
  }
  profile.push([0.026, 0.08], [0.026, 0.098], [0.023, 0.101], [0, 0.101]);
  const handle = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      20,
    ),
    rubber,
  );
  grip.add(handle);
  const tape = new T.MeshStandardMaterial({
    color: srgb(0xfa7921),
    roughness: 0.63,
  });
  const band = new T.CylinderGeometry(0.028, 0.028, 0.012, 20);
  for (const sign of [-1, 1]) {
    const collar = new T.Mesh(band, tape);
    collar.position.y = sign * 0.085;
    grip.add(collar);
  }
  const belt = new T.Mesh(new T.BoxGeometry(0.049, 0.446, 0.006), webbing());
  belt.position.set(0, 0.259, 0.007);
  web.add(belt);
  const roll = new T.Mesh(
    new T.CylinderGeometry(0.008, 0.008, 0.049, 16),
    tape,
  );
  roll.position.y = 0.039;
  roll.rotation.z = Math.PI / 2;
  web.add(roll);
  const line = new T.CylinderGeometry(0.0036, 0.005, 0.81, 8);
  for (const sign of [-1, 1]) {
    const cord = new T.Mesh(line, rubber);
    cord.position.set(sign * 0.082, 0.88, 0);
    cord.rotation.z = -sign * 0.167;
    web.add(cord);
  }
  for (const part of [grip, web])
    part.traverse((obj) => {
      if (obj.isMesh) obj.receiveShadow = obj.castShadow = true;
    });
  return { grip, web };
}

function hand(parent, glove, parts, side) {
  // The two authored gloves have different local grip axes and wrist offsets.
  // Mount the handles at the centres of the curled fingers, not the elbows.
  const { grip, web } = parts;
  if (side < 0) {
    glove.rotation.x = Math.PI / 2;
    glove.position.set(-0.002, 0, 0.031);
    for (const part of grip.children) part.scale.set(1.32, 1, 1.32);
  } else {
    glove.rotation.x = 0.3;
    glove.position.set(-0.004, 0.104, -0.106).applyQuaternion(glove.quaternion);
  }
  grip.add(glove);
  const frame = new T.Group();
  frame.add(grip, web);
  parent.add(frame);
  return { frame, grip, web, side };
}

// Coordinates are relative to the foreground frustum, not the gameplay FOV.
// Keep the middle of the screen clear even on a narrow or ultrawide display.
export function placeGrip({ frame, grip, web, side }, p, camera, shake) {
  const age = p.canopyAge ?? 1,
    turn = side * (p.canopyBank ?? 0),
    dive = p.canopyDive ?? 0,
    fold = p.canopyFold ?? 0,
    pull = clamp(
      (turn * (turn > 0 ? 1 : 0.34) - 0.9 * dive) * (1 - fold) + 1.18 * fold,
      -0.89,
      1.26,
    ),
    loose = 1 - smooth(age, 0, 0.32),
    pitch = Math.sin(p.pitch ?? 0);
  const aspect = camera.aspect,
    narrow = 1 - smooth(aspect, 0.88, 1.55),
    scale = 0.74 * Math.min(1, aspect / 1.52),
    wave =
      shake * (Math.sin(age * 3.1 + side * 0.82) + 0.16 * Math.sin(age * 7.4)),
    depth = 0.625 - 0.044 * pull + wave * 0.006,
    halfWidth = depth / camera.projectionMatrix.elements[0];
  frame.scale.setScalar(scale);
  frame.rotation.z = 0;
  frame.position.set(
    side *
      halfWidth *
      (0.636 -
        0.087 * Math.max(0, pull) +
        0.028 * loose +
        0.007 * wave +
        0.107 * fold),
    0.062 -
      0.065 * pitch -
      0.084 * pull -
      0.266 * loose +
      wave * 0.009 -
      0.105 * fold,
    -depth,
  );
  grip.rotation.set(
    (side < 0 ? -0.413 : 0.36) + 0.063 * pull - 0.041 * pitch,
    side < 0 ? 1.22 + 0.092 * pull : -0.21 + 0.031 * pull,
    -side *
      (0.216 + 0.132 * pull - 0.123 * loose + 0.02 * wave - 0.61 * narrow),
    "ZYX",
  );
  // The buckle follows the hand while the loaded riser stays nearly vertical.
  web.position.set(0, 0.098, 0).applyQuaternion(grip.quaternion);
  web.rotation.set(
    -0.17 + 0.11 * pitch,
    -side * 0.37,
    -side * (0.14 - 0.046 * pull + 0.023 * wave),
  );
  web.scale.y = 0.74 / scale;
}

export function canopyHands(carrier, left, right, pivot, normal) {
  const group = new T.Group();
  carrier.add(group);
  const height = altimeter(left, pivot, normal),
    parts = controls(),
    other = { grip: parts.grip.clone(), web: parts.web.clone() },
    hands = [hand(group, left, parts, -1), hand(group, right, other, 1)];
  let landed;
  function reset() {
    group.visible = false;
    landed = 1;
  }
  function update(dt, p, camera, shake) {
    if (!p || p.dead || p.vehicle) reset();
    else if (p.para) {
      landed = 0;
      group.visible = true;
      height(p.canopyHeight ?? p.y ?? 0);
      for (const h of hands) placeGrip(h, p, camera, shake);
      return 0;
    }
    if (landed >= 0.29) return 0;
    // On touchdown the controls clear the frame first, then the ordinary
    // foreground rig comes back. No animation lock on shooting or movement.
    const previous = smooth(landed, 0, 0.14);
    landed += dt;
    const release = smooth(landed, 0, 0.14);
    const travel = release - previous;
    group.visible = release < 1;
    for (const h of hands) {
      h.frame.position.x += h.side * travel * camera.aspect * 0.29;
      h.frame.position.y -= travel * 0.35;
      h.frame.rotation.z = -h.side * release * 0.41;
    }
    return (1 - smooth(landed, 0.08, 0.29)) * (1 - (p.ads ?? 0));
  }
  reset();
  return { group, reset, update };
}
