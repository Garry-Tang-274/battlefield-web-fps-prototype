// Mechanical stations inside the occupied hull; never alter a sight ray,
// the driver's heading, or any of the vehicle's collision surfaces.
import { canvasMap, srgb } from "./art.js?rev=20261226-r1";
import {
  batchScenery,
  cube,
  finish,
  group,
  sides,
  tube,
} from "./scenery.js?rev=20261226-r1";
import { turretAngles } from "./ordnance.js?rev=20261226-r1";
import {
  annunciator,
  riderPitch,
  treadSpeeds,
} from "./station-data.js?rev=20261226-r1";

const T = globalThis.THREE;

function sightRotation(root, shell, freeLook = false) {
  const angles = new T.Euler(0, 0, 0, "YXZ"),
    view = new T.Quaternion();
  return (v, p) => {
    const bank = 1 - (p.seatFocus ?? 0);
    const sweep = freeLook ? bank * 0.082 * Math.sin(p.yaw - v.yaw) : 0;
    angles.set(
      p.pitch + v.pitch * 0.5 * bank,
      p.yaw - sweep,
      v.roll * 0.74 * bank,
    );
    view.setFromEuler(angles);
    shell.quaternion.copy(root.quaternion).invert().multiply(view);
  };
}

// A closed cabin and a freely traversing sight share one eye. Keep the
// suspension and bank visible, but never aim at the back of our own cab.
// The Petrel's baked origin is at the skids; the other shells use the eye.
export function sightCradle(root, shell, eye, advance, freeLook = false) {
  const offset = shell.position.clone().sub(eye);
  offset.z -= advance;
  const turn = sightRotation(root, shell, freeLook);
  return (v, p) => {
    turn(v, p);
    eye.y = p.eye;
    shell.position.copy(offset).applyQuaternion(shell.quaternion).add(eye);
  };
}

// On an open vehicle the rider can look over either shoulder. Let the
// handlebars follow a downward glance only after the first few degrees;
// yaw and steering still move freely across the view. Rotate the visual
// assembly about the eye, never the world-space chassis or camera.
export function riderDeck(root, frame, turret = null) {
  const eye = new T.Vector3(0, frame.eye, frame.eyeZ);
  const axis = new T.Vector3(0, 1, 0),
    swivel = new T.Quaternion();
  const angles = new T.Euler(0, 0, 0, "YXZ"),
    view = new T.Quaternion();
  const shell = group(root);
  for (const node of [...root.children])
    if (node !== shell && node !== turret) shell.add(node);
  const gun = turret ? pintle(root, turret, eye) : null;
  return (p) => {
    gun?.(p);
    if (!p) {
      shell.position.set(0, 0, 0);
      shell.quaternion.identity();
      return;
    }
    const v = p.ride,
      heading = p.yaw - v.yaw;
    const pitch = riderPitch(p.pitch, heading, frame.id === "mako");
    const bank = 1 - (p.seatFocus ?? 0);
    angles.set(pitch + v.pitch * bank, p.yaw, v.roll * bank);
    view.setFromEuler(angles);
    swivel.setFromAxisAngle(axis, -heading);
    shell.quaternion
      .copy(root.quaternion)
      .invert()
      .multiply(view)
      .multiply(swivel);
    shell.position
      .copy(eye)
      .negate()
      .applyQuaternion(shell.quaternion)
      .add(eye);
  };
}

// The Scout's actual pivot stays low in the turret ring. Pitching its
// receiver there used to pass the breech through the camera. Keep the
// same elevation and flash but pivot its first-person image at the eye.
function pintle(root, turret, eye) {
  const aerial = root.getObjectByName("aerial");
  const cradle = group(root);
  cradle.add(turret);
  const feed = scoutFeed(turret);
  const offset = turret.position.clone().sub(eye);
  const follow = sightRotation(root, cradle);
  const undo = new T.Quaternion(),
    displacement = new T.Vector3();
  return (p) => {
    aerial.visible = !p;
    feed(p?.ride);
    if (!p) {
      cradle.position.set(0, 0, 0);
      cradle.quaternion.identity();
      return;
    }
    follow(p.ride, p);
    cradle.position.copy(offset).applyQuaternion(cradle.quaternion).add(eye);
    cradle.quaternion.multiply(undo.copy(turret.quaternion).invert());
    cradle.position.sub(
      displacement.copy(turret.position).applyQuaternion(cradle.quaternion),
    );
  };
}

const rubber = 0x141c20,
  graphite = 0x29333b,
  alloy = 0x657379,
  lip = 0x9ca7a7,
  orange = 0xd9843b;

// All the fasteners, louvres, gaskets and painted surfaces share two draws.
function hardware(rack) {
  const block = (paint, x, y, z, w, h, d, angle = 0, yaw = 0) => {
    cube(
      rack,
      x,
      y,
      z,
      w,
      h,
      d,
      finish("patina", paint, 0.46),
      false,
    ).rotation.set(angle, yaw, 0, "YXZ");
  };
  const screw = (x, y, z, r = 0.009) => {
    const bolt = tube(rack, x, y, z, r, 0.007, lip);
    bolt.castShadow = false;
    block(rubber, x, y + 0.004, z, r * 1.29, 0.0016, 0.0028);
  };
  return { block, screw };
}

// The receiver is centimetres from the gunner. Keep the exterior mesh
// light, then add the wear rails and reciprocating shuttle in this seat.
function scoutFeed(turret) {
  const rack = group(turret);
  const { block, screw } = hardware(rack);
  block(graphite, 0, 0.401, -0.594, 0.173, 0.052, 0.121);
  block(rubber, 0, 0.431, -0.563, 0.157, 0.041, 0.053);
  block(alloy, 0, 0.451, -0.557, 0.169, 0.007, 0.058);
  for (const s of sides) {
    const x = s * 0.089;
    block(rubber, x, 0.378, -0.442, 0.046, 0.015, 0.418);
    block(graphite, x, 0.388, -0.44, 0.032, 0.009, 0.391);
    block(alloy, x + s * 0.014, 0.395, -0.44, 0.006, 0.009, 0.368);
    block(rubber, x, 0.394, -0.433, 0.017, 0.005, 0.17);
    for (const z of [-0.567, -0.312]) screw(x, 0.394, z, 0.007);
    block(rubber, s * 0.192, 0.357, -0.329, 0.061, 0.01, 0.187);
    block(graphite, s * 0.192, 0.364, -0.329, 0.052, 0.007, 0.168);
    for (let i = 0; i < 4; i++)
      block(
        alloy,
        s * 0.192,
        0.369,
        -0.369 + 0.027 * i,
        0.047,
        0.005,
        0.008,
        0.33,
      );
    block(orange, s * 0.192, 0.37, -0.263, 0.032, 0.006, 0.012);
  }
  batchScenery(rack, null, true);
  const slide = group(rack);
  slide.name = "feedSlide";
  const rail = hardware(slide);
  for (const s of sides) {
    rail.block(alloy, s * 0.089, 0.398, -0.47, 0.014, 0.009, 0.072);
    rail.block(graphite, s * 0.089, 0.402, -0.442, 0.023, 0.013, 0.028);
    rail.block(orange, s * 0.089, 0.41, -0.442, 0.013, 0.005, 0.016);
  }
  batchScenery(slide, null, true);
  slide.matrixAutoUpdate = true;
  const strip = group(rack, 0, 0.414, -0.585);
  strip.scale.set(0.51, 1, 0.55);
  const signal = lamps(strip, false);
  return (v) => {
    rack.visible = !!v;
    if (!v) return;
    signal(v);
    slide.position.z = 0.046 * Math.sin((Math.PI * v.cooldown) / 0.1);
  };
}

// A padded glare hood above the two round gauges leaves the original
// altitude and speed readouts clear on either side.
export function attitudeHood(node) {
  const rack = group(node, 0, 1.33, -1.782);
  const { block, screw } = hardware(rack);
  block(rubber, 0, -0.077, -0.062, 0.39, 0.042, 0.181);
  block(graphite, 0, 0, -0.06, 0.329, 0.187, 0.102, -0.16);
  block(rubber, 0, 0, -0.01, 0.289, 0.184, 0.028, -0.16);
  block(alloy, 0, 0.089, -0.039, 0.333, 0.009, 0.157);
  block(graphite, 0, 0.096, -0.038, 0.337, 0.008, 0.163);
  for (const s of sides) {
    block(graphite, s * 0.167, 0, -0.031, 0.023, 0.195, 0.127, -0.16);
    block(orange, s * 0.166, -0.034, 0.035, 0.011, 0.039, 0.006, -0.16);
    screw(s * 0.155, 0.101, -0.013, 0.0075);
    block(rubber, s * 0.389, -0.074, -0.035, 0.28, 0.018, 0.208);
    for (let i = 0; i < 7; i++)
      block(
        alloy,
        s * 0.389,
        -0.066,
        i * 0.025 - 0.109,
        0.252,
        0.006,
        0.016,
        0.4,
      );
  }
  batchScenery(rack, null, true);
  return rack;
}

// Views narrow down to the instrument shelf when sighting. Seat the
// repeating lamps in a shallow coaming above the existing three dials.
function casing(rack, id) {
  const track = id === "bison",
    air = id === "kite";
  const frame = track ? 0x76775c : air ? 0x485659 : 0x45556a;
  const { block, screw } = hardware(rack);
  // Dovetail foot, recessed luminous strip and brow.
  block(rubber, 0, 0, 0.02, 0.354, 0.026, 0.133);
  block(frame, 0, 0.019, 0.019, 0.326, 0.032, 0.123);
  block(rubber, 0, 0.022, 0.082, 0.277, 0.024, 0.017);
  block(graphite, 0, 0.038, 0.029, 0.321, 0.008, 0.14);
  block(alloy, 0, 0.041, 0.082, 0.32, 0.003, 0.023);
  block(frame, 0, 0.018, -0.048, 0.315, 0.02, 0.054, -0.57);
  if (air) {
    // Separate the two flight banks with an anodised centre index.
    block(alloy, 0, 0.022, 0.092, 0.008, 0.024, 0.004);
    block(orange, 0, 0.044, 0.034, 0.009, 0.003, 0.098);
  } else if (track) {
    block(alloy, 0, 0.044, 0.023, 0.226, 0.004, 0.052);
    block(frame, 0, 0.047, 0.023, 0.201, 0.004, 0.039);
  } else {
    // A central service hatch and split hinge on the heavy housing.
    block(rubber, 0, 0.043, 0.013, 0.195, 0.003, 0.08);
    block(frame, 0, 0.046, 0.013, 0.186, 0.004, 0.072);
    block(alloy, 0, 0.052, 0.033, 0.082, 0.008, 0.012);
  }
  for (const s of sides) {
    if (air) {
      for (let i = 0; i < 3; i++)
        block(
          alloy,
          s * (0.046 + 0.03 * i),
          0.044,
          0.024,
          0.009,
          0.004,
          0.065,
          0,
          s * 0.27,
        );
    } else if (!track) {
      block(alloy, s * 0.059, 0.049, -0.014, 0.044, 0.008, 0.01);
      screw(s * 0.077, 0.05, 0.036, 0.006);
    }
    block(graphite, s * 0.158, 0.016, 0.035, 0.018, 0.046, 0.13);
    block(alloy, s * 0.157, 0.04, 0.03, 0.017, 0.003, 0.093);
    screw(s * 0.14, 0.043, 0.024, 0.007);
    // Recesses under the retaining catches.
    block(rubber, s * 0.202, 0.003, 0.027, 0.071, 0.018, 0.107);
    block(frame, s * 0.202, 0.014, 0.022, 0.053, 0.012, 0.093);
    block(graphite, s * 0.202, 0.021, 0.022, 0.031, 0.007, 0.077);
    block(orange, s * 0.202, 0.026, 0.016, 0.022, 0.004, 0.046);
    block(alloy, s * 0.202, 0.024, 0.047, 0.064, 0.01, 0.015);
    block(graphite, s * 0.202, 0.016, 0.079, 0.047, 0.013, 0.015);
    // Pitched vanes over a dark vent. Expose a glint on each rolled edge.
    const x = s * (air ? 0.322 : 0.377);
    const w = air ? 0.138 : 0.218;
    block(frame, x, 0.001, 0.001, w + 0.028, 0.017, 0.16);
    block(rubber, x, 0.01, 0, w, 0.005, 0.14);
    if (track) {
      for (let i = -4; i <= 4; i++) {
        const at = x + i * 0.021;
        block(graphite, at, 0.016, 0, 0.015, 0.006, 0.117, 0, s * 0.22);
        block(alloy, at - 0.004 * s, 0.02, 0, 0.003, 0.002, 0.11, 0, s * 0.22);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const z = -0.058 + i * 0.022;
        block(graphite, x, 0.015, z, w - 0.009, 0.004, 0.015, 0.45);
        block(alloy, x, 0.019, z - 0.006, w - 0.021, 0.002, 0.003);
      }
    }
    for (const end of sides) {
      const at = x + s * end * (w * 0.5 + 0.023);
      block(graphite, at, 0.002, 0.003, 0.028, 0.021, 0.164);
      for (const d of sides) screw(at, 0.013, 0.003 + 0.054 * d, 0.0075);
    }
  }
  batchScenery(rack, null, true);
}

function lamps(rack, air) {
  const count = 10;
  const bar = new T.InstancedMesh(
    new T.BoxGeometry(0.021, 0.011, 0.003),
    new T.MeshBasicMaterial({ toneMapped: false }),
    count,
  );
  const at = new T.Matrix4();
  const unlit = srgb(0x253239);
  const colours = {
    ready: srgb(0x8aeec2),
    cycle: srgb(0xffb14f),
    aux: srgb(0x6acffb),
    alert: srgb(0xff6447),
  };
  for (const tone of Object.values(colours)) tone.multiplyScalar(1.9);
  for (let i = 0; i < count; i++) {
    const step = i - 4.5;
    bar.setMatrixAt(
      i,
      at.makeTranslation(
        step * 0.026 + (air ? 0.005 * Math.sign(step) : 0),
        0,
        0,
      ),
    );
    bar.setColorAt(i, unlit);
  }
  bar.instanceColor.setUsage(T.DynamicDrawUsage);
  // r128 only infers the bounds of one lamp. Cull the entire strip at 4×.
  const geometry = bar.geometry;
  geometry.computeBoundingBox();
  geometry.boundingBox.expandByVector(new T.Vector3(0.122, 0, 0));
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(
    new T.Sphere(),
  );
  bar.frustumCulled = true;
  bar.position.set(0, 0.021, 0.091);
  rack.add(bar);
  let last, level;
  return (v) => {
    const { mode, lit } = annunciator(v, count);
    if (mode === last && level === lit) return;
    last = mode;
    level = lit;
    for (let i = 0; i < count; i++)
      bar.setColorAt(i, i < lit ? colours[mode] : unlit);
    bar.instanceColor.needsUpdate = true;
  };
}

// The gunner can check the feed even with the HUD off or the coax selected.
export function shellBadge(ctx, power, x, y) {
  ctx.save();
  ctx.fillStyle = power.chamber > 0 ? "#ffbf66" : "#8ae3cb";
  ctx.fillRect(x, y, 74, 46);
  ctx.fillStyle = "#0b1e24";
  ctx.font = "bold 42px Consolas,monospace";
  ctx.textAlign = "center";
  ctx.fillText(power.ap ? "AP" : "HE", x + 37, y + 36);
  ctx.restore();
}

// The two glass windows moulded into the BI-15 roof house the differential
// and a hull-relative bearing repeater. Both use one small texture upload.
function overhead(node) {
  const map = canvasMap(640, 144, () => {});
  map.encoding = T.sRGBEncoding;
  const ctx = map.image.getContext("2d");
  const display = new T.MeshBasicMaterial({ map, toneMapped: false });
  for (const s of sides) {
    const face = new T.Mesh(new T.PlaneGeometry(0.206, 0.084), display);
    const uv = face.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setX(i, (uv.getX(i) + (s + 1) * 0.5) * 0.5);
    face.position.set(0.591 * s, 0.196, -0.815);
    node.add(face);
  }
  const mint = "#8ae3cb",
    gold = "#ffbf66";
  let last = -1;
  return (j, t) => {
    if (t >= last && t - last < 0.077) return;
    last = t;
    ctx.fillStyle = "#0b1e24";
    ctx.fillRect(0, 0, 640, 144);
    // The zero tick separates counter-rotation and forward travel.
    const rates = treadSpeeds(j);
    ctx.font = "bold 34px Consolas,monospace";
    for (const [i, rate] of rates.entries()) {
      const y = 42 + i * 60;
      ctx.fillStyle = "#d7e8e3";
      ctx.fillText(i ? "R" : "L", 15, y + 12);
      ctx.fillStyle = "#29434a";
      ctx.fillRect(57, y - 13, 156, 26);
      ctx.fillStyle = rate < 0 ? gold : mint;
      ctx.fillRect(
        135,
        y - 13,
        78 * Math.sign(rate) * Math.sqrt(Math.abs(rate)),
        26,
      );
      ctx.fillStyle = "#e4f0ec";
      ctx.fillRect(132, y - 19, 6, 38);
    }
    shellBadge(ctx, j.power, 230, 49);
    const { yaw, pitch } = turretAngles(j);
    ctx.save();
    ctx.translate(401, 72);
    ctx.strokeStyle = "#588184";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 57, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = mint;
    for (const s of sides) ctx.fillRect(s * 17 - 5, -29, 10, 58);
    ctx.rotate(-yaw);
    ctx.fillStyle = gold;
    ctx.fillRect(-5, -52, 10, 64);
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(18, -39);
    ctx.lineTo(-18, -39);
    ctx.fill();
    ctx.restore();
    ctx.font = "bold 50px Consolas,monospace";
    ctx.fillStyle = gold;
    const bearing = (Math.round((-yaw * 180) / Math.PI) + 360) % 360;
    ctx.fillText(String(bearing).padStart(3, "0") + "°", 497, 64);
    ctx.font = "bold 36px Consolas,monospace";
    ctx.fillStyle = j.laid?.limited ? "#ff7756" : mint;
    const rise = Math.round((pitch * 180) / Math.PI);
    ctx.fillText((rise > 0 ? "+" : "") + rise + "°", 497, 113);
    map.needsUpdate = true;
  };
}

export function repeater(node, id, base) {
  const track = id === "bison",
    air = id === "kite";
  const rack = group(node, 0, base, track ? -0.901 : -0.858);
  casing(rack, id);
  const signal = lamps(rack, air);
  const monitors = track ? overhead(node) : null;
  return (j, t) => {
    signal(j);
    monitors?.(j, t);
  };
}
