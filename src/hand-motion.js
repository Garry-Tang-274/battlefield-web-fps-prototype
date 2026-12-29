// The foreground rig is a child of the camera carrier. An unoccupied hand can
// move in camera space while the carried item settles independently. No pose
// writes to the action timers, simulation, view direction or collision tests.
import { canvasMap, srgb } from "./art.js?rev=20261229-r4";
import { clamp, damp } from "./core.js?rev=20261229-r4";
import { DIVE_SECONDS } from "./movement.js?rev=20261229-r4";
import { AID_SECONDS } from "./rescue.js?rev=20261229-r4";
import {
  passAge,
  PASS_TRAVEL,
  dialProgress,
} from "./signal-run.js?rev=20261229-r4";
import { handset } from "./uplink-handset.js?rev=20261229-r4";

const T = window.THREE;
const smooth = T.MathUtils.smoothstep;
const tau = Math.PI * 2;

function handMorph(mesh, geometry, positions, normals) {
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = positions;
  geometry.morphAttributes.normal = normals;
  mesh.geometry = geometry;
  const source = mesh.material;
  mesh.material = source.clone();
  mesh.material.onBeforeCompile = source.onBeforeCompile;
  mesh.material.customProgramCacheKey = source.customProgramCacheKey;
  mesh.material.morphTargets = mesh.material.morphNormals = true;
  mesh.updateMorphTargets();
}

// Fingertips, piping and the fabric between the joints overlap the thumb
// and middle finger in this baked mesh. Select complete connected pieces,
// never a slice through the glove. Work only on the firing hand: the
// canopy's copy retains its uninterrupted four-finger grip.
function indexPieces(g, shell) {
  const { position } = g.attributes;
  const parent = Uint32Array.from({ length: position.count }, (_, i) => i);
  function root(i) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  const triangles = g.index.array;
  for (let i = 0; i < triangles.length; i += 3) {
    const group = root(triangles[i]);
    parent[root(triangles[i + 1])] = parent[root(triangles[i + 2])] = group;
  }
  const scale = shell.scale.x / (position.normalized ? 32767 : 1);
  const bounds = new Map(),
    p = new T.Vector3();
  for (let i = 0; i < parent.length; i++) {
    const j = root(i);
    parent[i] = j;
    if (!bounds.has(j)) bounds.set(j, new T.Box3());
    p.fromBufferAttribute(position, i)
      .multiplyScalar(scale)
      .add(shell.position);
    bounds.get(j).expandByPoint(p);
  }
  for (const [j, box] of bounds) {
    box.getCenter(p);
    if (Math.abs(p.y + 0.066) > 0.002 || p.z > 0.1 || p.z < 0.059)
      bounds.delete(j);
  }
  return (i) => bounds.has(parent[i]);
}

export function triggerGrip(right) {
  const shell = right.getObjectByName("grip_shell");
  const pieces = [];
  shell.traverse((mesh) => {
    if (!mesh.isMesh || !["rubber", "canvas"].includes(mesh.material.name))
      return;
    const g = mesh.geometry.clone();
    const chosen = indexPieces(g, shell);
    const { position, normal } = g.attributes;
    const size = shell.scale.x;
    const unit = size / (position.normalized ? 32767 : 1);
    const n = normal.normalized
      ? normal.array.BYTES_PER_ELEMENT === 1
        ? 127
        : 32767
      : 1;
    const delta = () =>
      new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    const place = delta(),
      twist = delta(),
      squeeze = delta();
    const clear = delta(),
      turn = delta();
    const c = Math.cos(0.86),
      s = Math.sin(0.86);
    const a = Math.cos(1.43),
      b = Math.sin(1.43);
    for (let i = 0; i < position.count; i++) {
      if (!chosen(i)) continue;
      const x = shell.position.x + position.getX(i) * unit - 0.047;
      const z = shell.position.z + position.getZ(i) * unit - 0.096;
      const tip = smooth(-x, 0, 0.075);
      place.setXYZ(
        i,
        ((c - 1) * x - s * z - 0.005) / size,
        (0.012 + tip * 0.005) / size,
        (s * x + (c - 1) * z - 0.018) / size,
      );
      const nx = normal.getX(i) / n,
        nz = normal.getZ(i) / n;
      twist.setXYZ(i, (c - 1) * nx - s * nz, 0, s * nx + (c - 1) * nz);
      squeeze.setXYZ(
        i,
        (-0.003 * tip) / size,
        (-0.002 * tip) / size,
        (0.012 * tip) / size,
      );
      // Lay the index along the outside of the receiver during a reload,
      // inspection or sprint, rather than leaving it inside the guard.
      clear.setXYZ(
        i,
        ((a - 1) * x - b * z - 0.004) / size,
        (0.012 + tip * 0.025) / size,
        (b * x + (a - 1) * z - 0.008) / size,
      );
      turn.setXYZ(i, (a - 1) * nx - b * nz, 0, b * nx + (a - 1) * nz);
    }
    handMorph(mesh, g, [place, squeeze, clear], [twist, delta(), turn]);
    pieces.push(mesh);
  });
  return function grip(index, age, handling) {
    // P17 has a shorter trigger guard. RIFT retains the closed grip.
    const pull = 1 - smooth(age, 0.018, 0.098);
    const free = index === 5 ? 0 : clamp(handling, 0, 1);
    const ready = index === 5 ? 0 : 1 - free;
    for (const part of pieces) {
      part.morphTargetInfluences[0] = ready;
      part.morphTargetInfluences[1] =
        ready * ((index === 4 ? 0.43 : 0) + 0.58 * pull);
      part.morphTargetInfluences[2] = free;
    }
  };
}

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
    handMorph(mesh, geometry, [extension], [turn]);
    parts.push(mesh);
  });
  return (amount) => {
    for (const mesh of parts) mesh.morphTargetInfluences[0] = amount;
  };
}

// Keep the watch readable at oblique angles. Static dials share one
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
    ["post", 0xcebeff],
    ["pair", 0xffb347],
    ["ready", 0x63ffcb],
    ["case", 0x6bffe1],
    ["reset", 0xffb347],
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
      } else if (id === "case" || id === "reset") {
        ctx.lineJoin = "round";
        ctx.strokeRect(-52, -25, 104, 72);
        ctx.strokeRect(-21, -48, 42, 23);
        ctx.fillRect(-31, -20, 11, 62);
        ctx.fillRect(20, -20, 11, 62);
        if (id === "reset") {
          ctx.beginPath();
          ctx.moveTo(-60, 58);
          ctx.lineTo(60, -62);
          ctx.lineWidth = 27;
          ctx.strokeStyle = "#101c1c";
          ctx.stroke();
          ctx.lineWidth = 12;
          ctx.strokeStyle = ctx.fillStyle;
          ctx.stroke();
        }
      } else if (id === "pair" || id === "ready") {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-39, -17 + side * 37);
          ctx.lineTo(39, -17 - side * 37);
          ctx.stroke();
        }
        ctx.textAlign = "center";
        ctx.font = "900 37px Arial";
        ctx.fillText("08", 0, 69);
      } else if (id === "post") {
        // A pennant and two splayed mast feet, distinct from recon waves.
        ctx.beginPath();
        ctx.moveTo(-8, -64);
        ctx.lineTo(-8, 9);
        ctx.lineTo(-51, 55);
        ctx.moveTo(-8, 9);
        ctx.lineTo(35, 55);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8, -56);
        ctx.lineTo(58, -34);
        ctx.lineTo(-8, -14);
        ctx.fill();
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

// The grasp is rendered with the weapon, the vest with the world. Project
// the moving chest attachment into hand space rather than drawing a strap
// to a fixed point below the camera. The two cameras have different FOVs.
function rescueLoop(carrier) {
  const weave = canvasMap(64, 128, (c) => {
    c.fillStyle = "#493f2a";
    c.fillRect(0, 0, 64, 128);
    c.fillStyle = "#827154";
    c.fillRect(5, 0, 54, 128);
    for (let i = 0; i < 128; i += 4) {
      c.fillStyle = "#493c264a";
      c.fillRect(5, i, 54, 2);
      if (i % 12 === 0) {
        c.fillStyle = "#efd3a2";
        c.fillRect(9, i, 3, 6);
        c.fillRect(52, i, 3, 6);
      }
    }
    c.fillStyle = "#342f25";
    c.fillRect(21, 0, 22, 128);
    c.fillStyle = "#cc7438";
    c.fillRect(27, 0, 10, 128);
  });
  weave.encoding = T.sRGBEncoding;
  weave.wrapT = T.RepeatWrapping;
  const strap = new T.Mesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ map: weave, roughness: 0.91 }),
  );
  const ring = new T.Mesh(
    new T.TorusGeometry(0.024, 0.0045, 6, 16),
    new T.MeshStandardMaterial({
      color: 0x595750,
      metalness: 0.73,
      roughness: 0.55,
    }),
  );
  carrier.add(strap, ring);
  strap.visible = ring.visible = false;
  const buckle = new T.Vector3(),
    hold = new T.Vector3(),
    inverse = new T.Quaternion();
  return (root, left, p, view) => {
    strap.visible = ring.visible = false;
    if (!p?.towing || !view) return;
    p.rescuing.model.harnessAt(buckle);
    buckle.y += 0.19;
    buckle.x -= 0.172 * Math.cos(p.yaw);
    buckle.z += 0.172 * Math.sin(p.yaw);
    buckle
      .sub(view.position)
      .applyQuaternion(inverse.copy(view.quaternion).invert());
    if (buckle.z > -0.12) return;
    const ratio =
      Math.tan((59 * Math.PI) / 360) * view.projectionMatrix.elements[5];
    buckle.x *= ratio;
    buckle.y *= ratio;
    hold
      .set(-0.004, -0.05, -0.022)
      .applyQuaternion(left.quaternion)
      .add(left.position)
      .applyQuaternion(root.quaternion)
      .add(root.position);
    ring.position.copy(buckle);
    ring.rotation.set(-0.31, 0.29, -0.19);
    strap.position.lerpVectors(hold, buckle, 0.5);
    strap.scale.set(0.031, 0.004, hold.distanceTo(buckle));
    strap.quaternion.setFromUnitVectors(
      inverseAxis,
      buckle.sub(hold).normalize(),
    );
    strap.visible = ring.visible = true;
  };
}
const inverseAxis = new T.Vector3(0, 0, 1);

export function handMotion(root, left, pivot, normal, terminal) {
  const face = indicator(left, pivot, normal);
  const link = handset(left, terminal);
  const strap = rescueLoop(root.parent);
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
    towing = 0,
    water = 0,
    crawl = 0,
    preparing = 0,
    assisted = 0,
    channel = null;
  function reset(release = 0) {
    side =
      airborne =
      rescue =
      water =
      crawl =
      assisted =
      preparing =
      towing =
        0;
    strap();
    open(release);
    face(null);
    link(null);
    channel = null;
  }
  function apply(
    dt,
    p,
    shake,
    weight,
    view,
    releaseGrip = 0,
    deviceChannel = "grid",
    radio = null,
    wedge = null,
    signal = null,
    clock = 0,
  ) {
    const gait = p.gait,
      hip = 1 - p.ads,
      phase = p.dive ? 1 - p.dive / DIVE_SECONDS : 0,
      dive = smooth(phase, 0, 0.31) - smooth(phase, 0.62, 1),
      lift = p.vault ? p.vault.age / p.vault.duration : 0,
      mantle = p.vault?.mantle,
      vault = mantle
        ? smooth(lift, 0, 0.14) - smooth(lift, 0.68, 0.96)
        : smooth(lift, 0, 0.26) - smooth(lift, 0.54, 0.96),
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
      p.prepare ||
      p.rescuing ||
      p.operating ||
      radio != null ||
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
    const working = p.rescuing || p.operating || radio != null;
    towing = damp(towing, p.towing ? 1 : 0, 18, dt);
    rescue = damp(rescue, working ? 1 : 0, working ? 13 : 24, dt);
    if (working) {
      assisted = radio ?? (p.operating ? p.work : p.aid / AID_SECONDS);
      channel = radio != null ? "drone" : p.operating ? deviceChannel : null;
    }
    if (rescue < 0.009) channel = null;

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
    preparing = p.prepare
      ? smooth(p.prepare.weight, 0, 1)
      : damp(preparing, 0, p.grenadeTime ? 19 : 25, dt);
    const action = Math.max(vault, rescue, dive, field, toss, preparing);
    const handFree = hip * (1 - p.inspect) * (1 - action);
    const holding = signal?.carrier === p;
    const transfer = passAge(signal, clock) / PASS_TRAVEL;
    // A short push on release, a later catch on receipt. Give up the
    // pose immediately to a reload, an optic or a traversal action.
    const handoff =
      free && transfer < 1.28
        ? handFree *
          (smooth(transfer, 0, holding ? 0.54 : 0.32) -
            smooth(transfer, holding ? 0.7 : 0.48, 1.28))
        : 0;
    const swim = water * handFree;
    const pull = crawl * handFree;
    root.position.x += 0.135 * action + 0.084 * swim + 0.04 * pull;
    root.position.y += 0.038 * swim - 0.093 * action - 0.033 * pull;
    root.rotation.x += 0.073 * swim - 0.2 * action;
    root.rotation.y -= 0.19 * action + 0.12 * swim;
    root.rotation.z += 0.43 * action - 0.31 * swim;
    open(
      Math.max(
        (channel ? 0 : action) * (1 - preparing * 0.9) * (1 - towing),
        swim,
        pull,
        handoff,
        releaseGrip,
      ),
    );
    // The watch mirrors the remote even if we are looking away from the
    // door. Revives, field kits and the controller own the wrist while in use.
    const pairing = wedge != null && wedge < 1;
    if (working || channel) face(null);
    else if (wedge != null) face(pairing ? "pair" : "ready", wedge);
    else if (holding)
      face(signal.reconnect ? "reset" : "case", dialProgress(signal));
    else face(null);
    link(null);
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
    if (channel && !field) {
      // Retrieve/stow below the frame. At full extension the thumb is
      // on the rocker, leaving the display and point of aim unobstructed.
      const hold = smooth(rescue, 0.36, 1);
      const tap = Math.sin(assisted * Math.PI * 6) * hold;
      reach(
        smooth(rescue, 0, 0.36),
        -0.133 - 0.044 * hold,
        -0.495 + 0.435 * hold + tap * 0.004,
        -0.326 - 0.159 * hold - tap * 0.007,
        0.71 + 0.53 * hold + tap * 0.023,
        0.3,
        -0.12 + 0.041 * hold,
      );
      if (hold > 0) link(channel, assisted);
    } else if (field > 0 || rescue > 0.009) {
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
      if (strength > 0.18 && towing < 0.3 && !(pairing && field))
        face(
          field ? p.fieldKit || "tech" : "medic",
          field ? put * 2.35 : assisted,
        );
    } else if (mantle) {
      const draw = smooth(lift, 0.085, 0.58),
        knee = smooth(lift, 0.52, 0.77);
      root.position.y -= 0.097 * vault;
      root.rotation.z += 0.39 * vault;
      // Pin the palm to the actual edge while the player pulls up.
      // Convert from the world field of view into the 59° hand camera.
      target
        .copy(p.vault.hand)
        .sub(view.position)
        .applyQuaternion(inverse.copy(view.quaternion).invert());
      const depth = 0.712 - 0.139 * knee;
      const scale =
        (depth *
          Math.tan((59 * Math.PI) / 360) *
          view.projectionMatrix.elements[5]) /
        Math.max(0.16, -target.z);
      const x = clamp(target.x * scale, -0.65, -0.08);
      const y = clamp(target.y * scale, -0.53, 0.35);
      reach(
        vault,
        x,
        y,
        -depth,
        0.61 + 0.45 * draw,
        -0.49 - 0.32 * knee,
        -1.04 - 0.29 * draw,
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
    } else if (preparing > 0.01 && !toss) {
      reach(preparing, -0.183, -0.122, -0.445, 0.02, 0.15, -0.23);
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
    } else if (handoff > 0.001) {
      const reachOut = holding ? 1 - transfer : transfer;
      reach(
        handoff,
        -0.238,
        -0.204 + reachOut * 0.127,
        -0.47 - reachOut * 0.237,
        0.34,
        0.19,
        -0.84,
      );
    }
    if (towing > 0.002) {
      const heave = Math.sin(gait * 2) * shake;
      reach(
        towing,
        -0.131 - 0.014 * heave,
        -0.158 + 0.017 * heave,
        -0.541 - 0.02 * heave,
        -0.48 + 0.13 * heave,
        -0.23,
        -0.75,
      );
    }
    strap(root, left, p, view);
  }
  return { apply, reset };
}
