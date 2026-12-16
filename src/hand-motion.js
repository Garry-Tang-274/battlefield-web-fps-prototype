// The foreground rig is a child of the camera carrier. An unoccupied hand can
// move in camera space while the carried item settles independently. No pose
// writes to the action timers, simulation, view direction or collision tests.
import { canvasMap, srgb } from "./art.js?rev=20261216-r8";
import { clamp, damp } from "./core.js?rev=20261216-r8";
import { DIVE_SECONDS } from "./movement.js?rev=20261216-r8";
import { AID_SECONDS } from "./rescue.js?rev=20261216-r8";

const T = window.THREE;
const smooth = T.MathUtils.smoothstep;
const tau = Math.PI * 2;

// The support glove is modelled around a grip. Unroll the four padded
// fingertips once, in their local space, retaining the thumb and wrist.
// Meshopt stores positions as normalized shorts in r128; submit deltas in
// shader coordinates. All intervening poses are interpolated on the GPU.
function freeFingers(left) {
  const parts = [];
  const pivot = new T.Vector3(-0.042, -0.066, 0),
    joint = new T.Euler(),
    bend = new T.Quaternion(),
    point = new T.Vector3(),
    direction = new T.Vector3();
  const shell = left.getObjectByName("support_shell");
  shell.traverse((mesh) => {
    if (!mesh.isMesh || !["rubber", "canvas"].includes(mesh.material.name))
      return;
    const geometry = mesh.geometry.clone();
    const { position, normal } = geometry.attributes;
    const size = shell.scale.x;
    const unit = position.normalized ? size / 32767 : size;
    const scale = normal.normalized
      ? normal.array.BYTES_PER_ELEMENT === 1
        ? 127
        : 32767
      : 1;
    const extension = new T.BufferAttribute(
        new Float32Array(position.count * 3),
        3,
      ),
      turn = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const x = shell.position.x + position.getX(i) * unit,
        y = shell.position.y + position.getY(i) * unit,
        z = shell.position.z + position.getZ(i) * unit;
      if (x <= -0.049 || z > 0.07 || (x < 0 && y > -0.03)) continue;
      // Straighten the distal joints around the original grip arc, then
      // swing the fingers out in line with the palm at their first joints.
      const strength = smooth(x, -0.049, -0.001);
      bend.setFromEuler(joint.set(0, 0.89 * strength, 1.22 * strength, "ZYX"));
      point.set(x, y, z);
      const nx = normal.getX(i) / scale,
        ny = normal.getY(i) / scale,
        nz = normal.getZ(i) / scale;
      direction.set(nx, ny, nz);
      if (x > 0.008) {
        const angle = Math.atan2(x - 0.008, -0.031 - y),
          radius = Math.hypot(x - 0.008, y + 0.031),
          spread = smooth(angle, 0, 2.13);
        point.set(
          0.008 + angle * (0.046 - z * 0.071),
          -0.031 - radius + 0.016 * spread,
          z + spread * (0.31 * z - 0.003),
        );
        const c = Math.cos(angle * 0.89),
          s = Math.sin(angle * 0.89);
        direction.set(c * nx + s * ny, c * ny - s * nx, nz);
      }
      point.sub(pivot).applyQuaternion(bend).add(pivot);
      direction.applyQuaternion(bend);
      extension.setXYZ(
        i,
        (point.x - x) / size,
        (point.y - y) / size,
        (point.z - z) / size,
      );
      turn.setXYZ(i, direction.x - nx, direction.y - ny, direction.z - nz);
    }
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [extension];
    geometry.morphAttributes.normal = [turn];
    mesh.geometry = geometry;
    const source = mesh.material;
    mesh.material = source.clone();
    mesh.material.onBeforeCompile = source.onBeforeCompile;
    mesh.material.customProgramCacheKey = source.customProgramCacheKey;
    mesh.material.morphTargets = mesh.material.morphNormals = true;
    mesh.updateMorphTargets();
    parts.push(mesh);
  });
  return (amount) => {
    for (const mesh of parts) mesh.morphTargetInfluences[0] = amount;
  };
}

// Keep the watch readable at oblique angles. Three static dials share one
// progress ring: only its draw range changes, not a texture every frame.
function indicator(wrist, pivot, normal) {
  const dial = new T.Group();
  dial.position.copy(pivot).addScaledVector(normal, 0.0051);
  dial.rotation.set(-1.014, -0.59, 0.31, "YXZ");
  const plate = new T.CircleGeometry(0.033, 64);
  const faces = {};
  for (const [id, colour] of [
    ["medic", 0x73ffce],
    ["tech", 0xffc469],
    ["recon", 0x6adfff],
  ]) {
    const map = canvasMap(256, 256, (ctx) => {
      ctx.translate(128, 128);
      const light = ctx.createRadialGradient(0, 0, 29, 0, 0, 128);
      light.addColorStop(0, "#355352");
      light.addColorStop(1, "#0b171b");
      ctx.fillStyle = light;
      ctx.fillRect(-128, -128, 256, 256);
      ctx.fillStyle = ctx.strokeStyle = "#" + colour.toString(16);
      for (let j = 0; j < 48; j++) {
        ctx.globalAlpha = j % 4 ? 0.4 : 0.8;
        ctx.fillRect(-1.9, 88, 3.8, j % 4 ? 6 : 13);
        ctx.rotate(tau / 48);
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 13;
      ctx.lineCap = "round";
      if (id === "medic") {
        ctx.fillRect(-19, -55, 38, 110);
        ctx.fillRect(-55, -19, 110, 38);
      } else if (id === "tech") {
        for (let j = 0; j < 8; j++) {
          ctx.fillRect(-10, 39, 20, 19);
          ctx.rotate(tau / 8);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, tau);
        ctx.lineWidth = 23;
        ctx.stroke();
      } else {
        for (const radius of [30, 53])
          for (const angle of [0, Math.PI]) {
            ctx.beginPath();
            ctx.arc(0, 0, radius, angle - 0.91, angle + 0.91);
            ctx.stroke();
          }
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, tau);
        ctx.fill();
      }
    });
    map.encoding = T.sRGBEncoding;
    const face = new T.Mesh(
      plate,
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    );
    faces[id] = { face, colour: srgb(colour) };
    dial.add(face);
  }
  const arc = new T.Mesh(
    new T.RingGeometry(0.0276, 0.0315, 80, 1, Math.PI / 2),
    new T.MeshBasicMaterial({ toneMapped: false }),
  );
  arc.position.z = 0.00045;
  dial.add(arc);
  wrist.add(dial);
  dial.visible = false;
  return function show(id, fraction) {
    dial.visible = !!id;
    if (!id) return;
    for (const name in faces) faces[name].face.visible = name === id;
    arc.material.color.copy(faces[id].colour);
    arc.geometry.setDrawRange(0, 6 * Math.round(80 * clamp(fraction, 0, 1)));
  };
}

export function handMotion(root, left, pivot, normal) {
  const face = indicator(left, pivot, normal);
  const open = freeFingers(left);
  const target = new T.Vector3(),
    angle = new T.Euler(),
    inverse = new T.Quaternion(),
    wrist = new T.Quaternion();
  function reach(amount, x, y, z, rx, ry, rz) {
    inverse.copy(root.quaternion).invert();
    target.set(x, y, z).sub(root.position).applyQuaternion(inverse);
    wrist.setFromEuler(angle.set(rx, ry, rz)).premultiply(inverse);
    left.position.lerp(target, amount);
    left.quaternion.slerp(wrist, amount);
  }
  let side = 0,
    airborne = 0,
    rescue = 0,
    water = 0,
    crawl = 0,
    assisted = 0;
  function reset() {
    side = airborne = rescue = water = crawl = assisted = 0;
    open(0);
    face(null);
  }
  function apply(dt, p, shake, weight) {
    const gait = p.gait,
      hip = 1 - p.ads,
      phase = p.dive ? 1 - p.dive / DIVE_SECONDS : 0,
      dive = smooth(phase, 0, 0.31) - smooth(phase, 0.62, 1),
      lift = p.vault ? p.vault.age / p.vault.duration : 0,
      vault = smooth(lift, 0, 0.26) - smooth(lift, 0.54, 0.96),
      put = p.fieldTime > 0 ? 1 - p.fieldTime / 0.52 : 0,
      field = smooth(put, 0, 0.22) - smooth(put, 0.44, 0.69),
      release = p.grenadeTime > 0 ? 1 - p.grenadeTime / 0.7 : 0,
      toss = smooth(release, 0, 0.14) - smooth(release, 0.36, 0.74);
    const moving = Math.hypot(p.vx, p.vz);
    const free = !(
      p.reloadTime ||
      p.switchTime ||
      p.meleeTime ||
      p.grenadeTime ||
      p.rescuing ||
      p.vault ||
      p.fieldTime > 0.16 ||
      p.dive
    );
    const stride = free ? hip * (1 - p.inspect) : 0;
    const lateral = p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw);
    side = damp(side, clamp(lateral * 0.2, -1, 1), 10 / weight, dt);
    airborne = damp(
      airborne,
      !p.grounded && !p.vault && !p.dive ? 1 : 0,
      14,
      dt,
    );
    water = damp(water, p.swimming && free ? 1 : 0, free ? 9 : 26, dt);
    crawl = damp(
      crawl,
      p.prone && free && moving > 0.28 ? 1 : 0,
      free ? 12 : 26,
      dt,
    );
    rescue = damp(rescue, p.rescuing ? 1 : 0, p.rescuing ? 13 : 24, dt);
    if (p.rescuing) assisted = p.aid / AID_SECONDS;

    // A turn leans the arms, never the camera. Gait is measured in ground
    // distance so planting a foot, its sound and the shoulder swing agree.
    const spring = stride * shake * weight;
    const run = p.sprint * spring * (1 - water) * (1 - airborne);
    const air = airborne * spring;
    root.position.x += side * spring * 0.032 + run * 0.032 * Math.sin(gait);
    root.position.y +=
      run * 0.014 * Math.sin(2 * gait - 0.81) -
      air * (0.026 + 0.002 * clamp(p.vy, -7, 7));
    root.position.z -= run * 0.024 * Math.cos(gait) + air * 0.026;
    root.rotation.x += run * 0.041 * Math.cos(2 * gait) - air * 0.087;
    root.rotation.y += run * 0.052 * Math.sin(gait + 0.58) + air * 0.19;
    root.rotation.z +=
      run * 0.061 * Math.cos(gait) - side * spring * 0.12 + air * 0.18;

    // The right arm folds out of the sightline as the left hand comes free.
    const action = Math.max(vault, rescue, dive, field, toss);
    const handFree = hip * (1 - p.inspect) * (1 - action);
    const swim = water * handFree;
    const pull = crawl * handFree;
    root.position.x += 0.135 * action + 0.084 * swim + 0.04 * pull;
    root.position.y += 0.038 * swim - 0.093 * action - 0.033 * pull;
    root.rotation.x += 0.073 * swim - 0.2 * action;
    root.rotation.y -= 0.19 * action + 0.12 * swim;
    root.rotation.z += 0.43 * action - 0.31 * swim;
    open(Math.max(action, swim, pull));
    face(null);
    if (swim > 0.01) {
      reach(
        swim,
        -0.269 + 0.127 * Math.cos(gait),
        -0.24 + 0.114 * Math.cos(gait - 0.3),
        -0.52 - 0.158 * Math.sin(gait),
        -0.25,
        -0.17,
        -0.71,
      );
    } else if (pull > 0.01) {
      reach(
        pull,
        -0.165 + 0.047 * Math.cos(gait),
        -0.167 - 0.033 * Math.cos(gait),
        -0.61 - 0.137 * Math.sin(gait),
        -0.18,
        -0.22,
        -0.9,
      );
    }
    if (field > 0 || rescue > 0.009) {
      const strength = field || rescue;
      const tap = field
        ? Math.sin(put * Math.PI * 3)
        : Math.sin(assisted * Math.PI * 6);
      reach(
        strength,
        -0.094,
        -0.031 + tap * 0.012,
        -0.628 - 0.019 * tap,
        0.52 + tap * 0.055,
        0.43,
        -0.61,
      );
      if (strength > 0.18)
        face(
          field ? p.fieldKit || "tech" : "medic",
          field ? put * 2.35 : assisted,
        );
    } else if (vault > 0) {
      reach(
        vault,
        -0.111,
        -0.076 - 0.18 * lift,
        -0.72 + 0.39 * lift,
        0.81,
        -0.25 - 0.25 * lift,
        -1.41,
      );
    } else if (dive > 0) {
      reach(
        dive,
        -0.114 - phase * 0.065,
        -0.035 - phase * 0.18,
        -0.68 + phase * 0.18,
        0.79 - phase * 0.37,
        -0.13,
        -1.22,
      );
    } else if (toss > 0) {
      reach(
        toss,
        -0.081 - 0.25 * release,
        0.062 - 0.35 * release,
        -0.72 + 0.4 * release,
        -0.14,
        -0.08,
        0.91 - 3.42 * release,
      );
    }
  }
  return { apply, reset };
}
