// Presentation only. Never turn the unit or move its combat capsule to fit
// an animation. Source and footprint directions are resolved at contact.
import { circleFree, clamp, lerp } from "./core.js?rev=20261229-r4";

// Choose by apparent size, not just metres: a magnified target should still
// have a face and legible kit. Hysteresis keeps the same rig around a cutoff.
export function soldierDetail(d2, fov, previous) {
  const projection = clamp(Math.tan((fov * Math.PI) / 360) / 0.754, 0.32, 1.26);
  const range = d2 * projection * projection;
  if (range < (previous === 0 ? 21 : 17) ** 2) return 0;
  if (range < (previous === 2 ? 43 : 49) ** 2) return 1;
  return 2;
}

export function reaction(bot, source, amount, head, walls) {
  const c = Math.cos(bot.yaw),
    s = Math.sin(bot.yaw);
  const dx = bot.x - (source?.x ?? bot.x),
    dz = bot.z - (source?.z ?? bot.z),
    d = Math.hypot(dx, dz);
  const side = d > 0.01 ? (dx * c - dz * s) / d : 0;
  const back = d > 0.01 ? (dx * s + dz * c) / d : 1;
  const hit = {
    side,
    back,
    head,
    force: clamp(amount / 55, 0.25, 1),
    at: bot.lastDamage,
  };
  if (bot.health > 0) return hit;

  // Shoulders need more room than boots. If the preferred fall would go
  // through a wall, fold into a free side rather than spinning the actor.
  let best = -Infinity;
  for (const [x, z] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ]) {
    let score = x * side + z * back;
    const u = c * x + s * z,
      v = c * z - s * x;
    if (walls) {
      for (const f of [0.43, 0.86, -0.65]) {
        if (!circleFree(bot.x + f * u, bot.z + f * v, 0.31, walls, bot.y, 0.58))
          score -= f > 0 ? 3 : 2;
      }
    }
    if (score > best) {
      hit.roll = x;
      hit.pitch = z;
      best = score;
    }
  }
  return hit;
}

// Measured in radians. A bot can cross +/-pi while tracking a teammate;
// the ankle, hip and gaze offsets must follow the shorter arc.
export function turnRate(yaw, previous, dt) {
  if (previous == null || !dt) return 0;
  const turn = yaw - previous;
  return clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) / (dt * 5.2), -1, 1);
}

function ease(t, start, end) {
  const u = clamp((t - start) / (end - start), 0, 1);
  return u * u * (3 - 2 * u);
}

// The simulation owns the timer and may stop a task between two frames. All
// phases are sampled from that same clock, never advanced by presentation.
const idleMagazine = Object.freeze({
  ready: 0,
  grip: 0,
  draw: 0,
  stow: 0,
  seat: 0,
});
export function reloadPose(remaining = 0, available = 1, weapon = "ar") {
  if (remaining <= 0 || remaining >= 2.4) return idleMagazine;
  const t = 2.4 - remaining;
  // During a handoff the magazine seats as the support hand lets go.
  // Blend to the *current* phase on return, never replay the entire reload.
  const motion = (start, peak, hold, end) =>
    available * (ease(t, start, peak) - ease(t, hold, end));
  return {
    weapon,
    ready: motion(0, 0.31, 1.95, 2.4),
    grip: motion(0.08, 0.45, 1.74, 2.15),
    draw: motion(0.47, 0.82, 1.43, 1.68),
    stow: motion(0.76, 1.06, 1.12, 1.43),
    seat: motion(1.55, 1.68, 1.68, 1.81),
  };
}

// A shot travels through the shoulder before the head follows. Keep a
// short counter-motion instead of freezing the pose when the flash ends.
export function impulses(time, lastFired, hit) {
  const age = time - (lastFired ?? -Infinity);
  const kick =
    age >= 0 && age < 0.185
      ? 1 -
        ease(age, 0.016, 0.118) -
        0.12 * (ease(age, 0.06, 0.112) - ease(age, 0.112, 0.185))
      : 0;
  const t = time - (hit?.at ?? -Infinity);
  if (t < 0 || t >= 0.42) return { kick, body: 0, head: 0, dip: 0 };
  const wave = (u) =>
    ease(u, 0, 0.045) -
    ease(u, 0.044, 0.205) -
    0.17 * (ease(u, 0.11, 0.222) - ease(u, 0.222, 0.368));
  return {
    kick,
    body: hit.force * wave(t),
    head: hit.force * (hit.head ? 0.36 : 0.14) * wave(hit.head ? t : t - 0.032),
    dip: hit.force * (ease(t, 0, 0.09) - ease(t, 0.09, 0.42)),
  };
}

export function fieldAction(bot) {
  const action = bot.coverTime > 0 && bot.coverDest?.kind;
  const escape = !!bot.evade || action === "break" || action === "shelter";
  const operate = !!bot.operating && !escape;
  const rushing = escape || (action === "bound" && bot.moving);
  const pressure = Math.max(
    ease(bot.pressure || 0, 0.16, 0.83),
    0.47 * ease(bot.underFire || 0, 0, 0.8),
  );
  return { operate, rushing, pressure };
}

export const supportElbow = [-0.242, 1.192, -0.301];
export const throwingShoulder = [0.218, 1.442, -0.078],
  throwingElbow = [0.328, 1.183, -0.178];
// Solve a bent sleeve from the palm back to the shoulder. The watch and
// fingers ride the forearm instead of stretching when the hand moves inward.
function armSolver(socket, wrist, shoulder, elbow, palm, bend, brace) {
  const T = globalThis.THREE;
  const upper = elbow.clone().sub(shoulder),
    lower = palm.clone().sub(elbow);
  const a = upper.length(),
    b = lower.length();
  upper.normalize();
  lower.normalize();
  const reach = new T.Vector3(),
    pole = new T.Vector3(),
    aim = new T.Vector3();
  const inverse = new T.Quaternion();
  return (target, fold, twist = 0, panel = 0) => {
    reach.copy(target).sub(shoulder);
    const d = clamp(reach.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
    reach.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    pole.copy(upper).lerp(bend, fold);
    // A radio raises the forearm on the outside of the planted knee.
    // A magazine travels inside it, along the guide on the receiver.
    if (panel) pole.lerp(brace, panel);
    pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    aim
      .copy(reach)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    socket.quaternion.setFromUnitVectors(upper, aim.normalize());
    inverse.copy(socket.quaternion).invert();
    reach
      .multiplyScalar(d)
      .addScaledVector(aim, -a)
      .applyQuaternion(inverse)
      .normalize();
    wrist.quaternion.setFromUnitVectors(lower, reach);
    if (twist)
      wrist.quaternion.multiply(inverse.setFromAxisAngle(lower, twist));
  };
}
export function supportArm(rig) {
  const T = globalThis.THREE;
  const palm = new T.Vector3(0.077, 1.417, -0.676);
  const reach = new T.Vector3(),
    aim = new T.Vector3();
  const { magazine, wrist, uplink } = rig;
  const mount = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -Math.PI / 2,
  );
  const solve = armSolver(
    rig.elbow,
    wrist,
    new T.Vector3(-0.218, 1.442, -0.078),
    new T.Vector3(...supportElbow),
    palm,
    new T.Vector3(-0.77, -0.96, -0.73),
    new T.Vector3(-0.87, -0.31, -0.403),
  );
  let active = false;
  function reset() {
    active = false;
    rig.elbow.quaternion.identity();
    wrist.quaternion.identity();
    magazine.position.set(0, 0, 0);
    uplink.visible = false;
  }
  function apply(load, aid, panel, time, progress, offer = 0) {
    if (!load.grip && aid < 0.001 && panel < 0.001 && offer < 0.001) {
      if (active) reset();
      return;
    }
    active = true;
    const { grip, draw, stow } = load;
    // Lift out of the well, exchange at the chest rig, then seat the new
    // magazine along the same guide before reaching back to the handguard.
    magazine.position.set(
      -0.018 * draw - 0.094 * stow,
      -0.189 * draw - 0.089 * stow,
      -0.035 * draw + 0.154 * stow,
    );
    const v = magazine.position;
    // Centre the palm on the actual cassette in each issued weapon.
    if (load.weapon === "smg") aim.set(0.086, 1.306, -0.551);
    else if (load.weapon === "dmr") aim.set(0.087, 1.336, -0.546);
    else aim.set(0.091, 1.323, -0.521);
    aim.add(v);
    reach.copy(palm).lerp(aim, grip);
    reach.x -= 0.075 * Math.sin(Math.PI * grip);
    if (offer > 0)
      reach.lerp(
        aim.set(-0.54, 1.91 + 0.035 * Math.sin(time * 9), -0.38),
        offer,
      );
    if (aid > 0) {
      const push = Math.cos(time * 9.5);
      reach.lerp(
        aim.set(-0.548, 1.725 + 0.039 * push, -0.742 + 0.037 * push),
        aid,
      );
    }
    uplink.visible = panel > 0.72;
    let tap = 0;
    if (panel > 0) {
      // Lift from the chest, key the two detents, then lower the set as
      // the mast takes over. A break in contact restarts real link progress.
      const docking = 1 - ease(panel, 0.58, 1);
      tap =
        progress == null
          ? Math.sin(time * 12) * 0.37
          : ease(progress, 0.31, 0.39) -
            ease(progress, 0.39, 0.47) +
            ease(progress, 0.64, 0.72) -
            ease(progress, 0.72, 0.81);
      reach.lerp(
        aim.set(
          -0.19 - 0.059 * docking + 0.011 * tap,
          1.81 - 0.093 * docking - 0.02 * tap,
          -0.33 - 0.044 * docking - 0.011 * tap,
        ),
        panel,
      );
    }
    // Open the elbow outside the chest rig before the magazine comes down.
    solve(
      reach,
      grip * 0.41 + draw * 0.47 + stow * 0.12 + 0.64 * offer,
      (0.9 + 0.15 * tap) * panel - 1.83 * aid - 0.82 * offer,
      panel,
    );
    if (uplink.visible) {
      // Fit the grip to the curled fingers, not to the camera. Preserve
      // palm contact through both elbow turns and the thumb press.
      uplink.position.copy(reach);
      uplink.quaternion
        .multiplyQuaternions(rig.elbow.quaternion, wrist.quaternion)
        .multiply(mount);
    }
  }
  return { apply, reset };
}

// At t=0 the projectile belongs to the simulation. Keep the empty hand
// moving forward through release, then return to the rifle grip.
export function castPose(bot, time) {
  const cast = bot.screenCast;
  if (!cast) return null;
  const t = time - cast.at;
  if (t <= -0.48 || t >= 0.34) return null;
  const weight = ease(t, -0.48, -0.34) - ease(t, 0.13, 0.34);
  const wind = ease(t, -0.34, -0.14);
  const swing = clamp(1 + t / 0.14, 0, 1) ** 1.45;
  const follow = 1 - clamp(1 - t / 0.14, 0, 1) ** 2;
  const angle = Math.atan2(bot.x - cast.x, bot.z - cast.z) - bot.yaw;
  return {
    weight,
    wind,
    swing,
    follow,
    angle,
    pitch: cast.pitch ?? 0,
    frag: cast.kind === "frag",
    duck: bot.duck || 0,
    held: t >= -0.39 && t < 0,
  };
}

export function castingArm(rig) {
  const T = globalThis.THREE;
  const at = (name) => rig.right.getObjectByName(name);
  const upper = at("castUpper"),
    lower = at("castLower"),
    smoke = at("canister"),
    frag = at("fragmentation");
  const palm = new T.Vector3(0.109, 1.357, -0.403);
  const solve = armSolver(
    upper.parent,
    lower.parent,
    new T.Vector3(...throwingShoulder),
    new T.Vector3(...throwingElbow),
    palm,
    new T.Vector3(1, -0.29, 0.62),
  );
  const hand = new T.Vector3(),
    aim = new T.Vector3(),
    inv = new T.Quaternion();
  function reset() {
    rig.right.visible = true;
    upper.visible = lower.visible = smoke.visible = frag.visible = false;
  }
  function apply({
    weight,
    wind,
    swing,
    follow,
    angle,
    pitch,
    duck,
    held,
    frag: armed,
  }) {
    const { torso, carrier, arms } = rig;
    rig.right.visible = false;
    upper.visible = lower.visible = true;
    const can = armed ? frag : smoke;
    frag.visible = held && armed;
    smoke.visible = held && !armed;
    const f = 1 - swing;
    const x = lerp(0.33, 0.523, wind) * f - 0.139 * follow;
    const y =
      lerp(1.16, 1.69, wind) * f +
      (1.4 + 0.65 * Math.sin(pitch)) * swing +
      1.32 * f * swing -
      0.209 * follow;
    const z =
      lerp(-0.277, 0.133, wind) * f -
      0.65 * Math.cos(pitch) * swing -
      0.71 * f * swing +
      0.19 * follow;
    // Convert the throw's world bearing back into the moving shoulder
    // frame. Never use the camera orientation or change the projectile.
    const c = Math.cos(angle),
      s = Math.sin(angle);
    aim
      .set(c * x + s * z, y - duck, c * z - s * x)
      .sub(torso.position)
      .applyQuaternion(inv.copy(torso.quaternion).invert())
      .sub(carrier.parent.position)
      .sub(carrier.position)
      .applyQuaternion(inv.copy(carrier.quaternion).invert())
      .sub(arms.position);
    hand.copy(palm).lerp(aim, weight);
    solve(hand, weight, weight * (0.32 - 0.69 * swing));
    can.position.copy(hand);
    can.rotation.set(
      0.36 + wind * 0.4 + swing * 0.61,
      0.24,
      -0.15 - 0.64 * wind,
    );
  }
  return { apply, reset };
}

// A short ramp exit, timed from line deployment rather than frame count.
// The leading knee clears the threshold first. Hands catch before the
// shoulders take the load, and the trailing boots swing through last.
const settledAt = 0.216;
function rampExit(pose, clock, side) {
  const push = ease(clock, -0.62, -0.47),
    spread = ease(clock, -0.54, -0.29),
    grab = ease(clock, -0.26, 0),
    load = ease(clock, -0.25, 0.112),
    swing = ease(clock, -0.18, settledAt),
    recoil = Math.sin(Math.PI * ease(clock, 0.008, settledAt));
  pose.exit = { side, push, spread, grab, load, swing };
  pose.sink =
    lerp(0.2 - 0.174 * push + 0.068 * spread, pose.sink, load) - 0.046 * recoil;
  pose.pitch =
    lerp(-0.41 - 0.131 * push - 0.457 * spread, pose.pitch, load) +
    0.119 * recoil;
  pose.roll = lerp(side * (-0.129 + 0.244 * spread), pose.roll, load);
  pose.look = lerp(-0.22 - 0.42 * spread, pose.look, load) - 0.11 * recoil;
}

// Airborne teammates share the player's hanging leg solution. Their final
// descent pose blends into a brief crouch, then into the current AI action.
export function insertionPose(bot, time) {
  const t = bot.insertion ? 0 : time - (bot.touchdownAt ?? -Infinity);
  if (t < 0 || t >= 0.42) return null;
  const age = (bot.canopyAge ?? 0) + t + (bot.id % 3) * 0.43,
    bank = bot.canopyBank ?? 0,
    dive = bot.canopyDive ?? 0,
    compression = ease(t, 0, 0.103),
    float = ease(bot.canopyHeight ?? 0, 0.32, 3.85),
    sway = Math.sin(age * 2.64);
  const pose = {
    age,
    bank,
    dive,
    float,
    weight: 1 - ease(t, 0.04, 0.42),
    hold: 1 - ease(t, 0, 0.28),
    sink: lerp(0.081 + 0.019 * float * sway, 0.32, compression),
    pitch: 0.085 + float * (0.072 - 0.113 * dive) - 0.356 * compression,
    roll: -0.143 * bank + 0.032 * float * sway,
    look: -0.22 + 0.045 * Math.sin(age * 1.94) - 0.1 * compression,
  };
  if (bot.insertion?.side && bot.canopyAge < settledAt)
    rampExit(pose, bot.canopyAge, bot.insertion.side);
  return pose;
}

// The close operator has two complete, bent sleeves. Transform their authored
// shoulder-to-palm axes, yielding at the bent elbow as each arm extends.
// No additional mesh, per-soldier material or draw batch is required.
export function suspendedArms(rig) {
  const T = globalThis.THREE,
    axis = new T.Vector3(),
    free = new T.Vector3(),
    outward = new T.Vector3(),
    normal = new T.Vector3(),
    stretch = new T.Vector3(),
    basis = new T.Matrix4(),
    local = new T.Matrix4(),
    rotation = new T.Quaternion();
  function orient() {
    axis.normalize();
    normal.crossVectors(axis, outward).normalize();
    outward.crossVectors(normal, axis);
    return rotation.setFromRotationMatrix(
      basis.makeBasis(axis, outward, normal),
    );
  }
  function sleeve(arm, side, hand, bend) {
    const shoulder = new T.Vector3(side * 0.218, 1.442, -0.078);
    axis.set(...hand).sub(shoulder);
    outward.set(...bend).sub(shoulder);
    const length = axis.length(),
      rest = orient().clone(),
      inverse = basis.clone().setPosition(shoulder).invert(),
      pivot = shoulder.add(arm.position);
    arm.matrixAutoUpdate = false;
    return ({ age, bank, dive, hold, exit }) => {
      // Grip the forward riser between its lower attachment and its fork.
      // Transform back from the squad member's frame after torso movement.
      const pull = clamp(side * bank - dive, -1, 1.35),
        u =
          (side < 0 ? 0.437 : 0.239) -
          0.119 * pull +
          0.021 * Math.sin(3 * age + side);
      arm.parent.updateWorldMatrix(true, false);
      local.copy(arm.parent.matrixWorld).invert().multiply(rig.rig.matrixWorld);
      axis
        .set(side * (0.47 + 0.21 * u), 1.47 + 0.87 * u, -0.07 - 0.4 * u)
        .applyMatrix4(local)
        .sub(pivot);
      outward.set(side * 0.77, -1, 0.44);
      if (exit && exit.grab < 1) {
        // Counter-swing opposite the leading knee, then spread both
        // palms into the wind. These offsets are shoulder-relative.
        const { push, spread, grab } = exit,
          trail = side === exit.side;
        free.set(
          side * lerp(0.149 + 0.098 * push, 0.578, spread),
          lerp(trail ? -0.439 : -0.134 + 0.205 * push, 0.12, spread),
          lerp(trail ? 0.124 + 0.171 * push : -0.51, -0.212, spread),
        );
        if (side > 0) free.multiplyScalar(0.81);
        axis.lerp(free, 1 - grab);
        outward.set(
          side * lerp(0.34, 0.77, grab),
          lerp(-0.4, -1, grab),
          lerp(0.95, 0.44, grab),
        );
      }
      const reach = lerp(1, axis.length() / length, hold);
      stretch.set(reach, clamp(1 / Math.sqrt(reach), 0.74, 1.17), 1);
      orient().slerp(rest, 1 - hold);
      arm.matrix.compose(pivot, rotation, stretch).multiply(inverse);
      arm.matrixWorldNeedsUpdate = true;
    };
  }
  const left = sleeve(
    rig.left,
    -1,
    [0.077, 1.417, -0.676],
    [-0.242, 1.192, -0.301],
  );
  const right = sleeve(
    rig.right,
    1,
    [0.109, 1.357, -0.403],
    [0.328, 1.183, -0.178],
  );
  const rest = rig.carried.position.clone();
  function apply(pose) {
    const { weight, hold, bank, pitch, roll, look, exit } = pose;
    const torso = rig.torso.rotation,
      head = rig.head.rotation,
      twist = exit
        ? exit.side * (0.217 - 0.299 * exit.spread) * (1 - exit.load)
        : 0;
    torso.set(
      lerp(torso.x, pitch, weight),
      lerp(torso.y, -0.075 * bank + twist, weight),
      lerp(torso.z, roll, weight),
    );
    head.set(
      lerp(head.x, look - pitch, weight),
      lerp(head.y, -0.31 * bank - twist, weight),
      lerp(head.z, -0.69 * roll, weight),
    );
    for (const joint of [rig.carrier, rig.elbow]) {
      const r = joint.rotation,
        f = 1 - hold;
      r.set(r.x * f, r.y * f, r.z * f);
    }
    rig.carried.position.set(0.046, 1.2, -0.29).lerp(rest, 1 - hold);
    rig.carried.rotation.set(0, 1.49 * hold, 0.74 * hold, "ZYX");
    left(pose);
    right(pose);
  }
  function reset() {
    for (const arm of [rig.left, rig.right]) {
      arm.matrixAutoUpdate = true;
      arm.updateMatrix();
    }
    rig.carried.position.copy(rest);
    rig.carried.rotation.set(0, 0, 0, "XYZ");
  }
  return { apply, reset };
}

function settle(from, ground, braced, fall, rise) {
  return lerp(lerp(from, ground, fall), braced, rise);
}

// Sample the last live pose once, including a bent knee or a raised arm.
// Both LODs can then evaluate the same trajectory at an absolute fall time.
export function collapse(rig, hit, id) {
  const pitch = hit?.pitch ?? 1,
    roll = hit?.roll ?? 0,
    side = roll || (id % 2 ? 1 : -1),
    front = pitch < 0;
  const hip = rig.torso.position.y,
    start = rig.torso.rotation.clone(),
    face = rig.head.rotation.clone(),
    elbow = rig.elbow?.rotation.clone(),
    wrist = rig.wrist?.quaternion.clone(),
    rest = wrist?.clone().identity(),
    magazine = rig.magazine?.position.clone(),
    hands = rig.carrier.rotation.clone();
  const legs = rig.legs.map((leg) => ({
    thigh: leg.upper.rotation.clone(),
    shin: leg.lower.rotation.clone(),
    ankle: leg.foot.rotation.clone(),
  }));
  const duration = 0.48 + (id % 4) * 0.025;
  return (active, time, shadow, rise = 0) => {
    const t = time / duration,
      sink = ease(t, 0.12, 0.97),
      turn = ease(t, 0.03, 1),
      arms = ease(t, 0, 0.74),
      head = ease(t, 0.21, 1.06),
      impulse = Math.sin(Math.PI * ease(t, 0, 0.58)),
      after = Math.max(0, time - duration),
      rebound = Math.sin(after * 22) * Math.exp(-after * 10);
    // Late in a rescue the caller has sampled the same one-knee pose used
    // on the first live frame. Blend the angles before solving the ankles;
    // lerping limb positions independently would detach the boots.
    const height = lerp(
      lerp(hip, roll ? 0.313 : 0.236, sink) + rebound * 0.068,
      active.torso.position.y,
      rise,
    );
    const angle = 1.47 * turn + 0.16 * impulse - 0.089 * rebound;
    active.torso.position.y = height;
    active.torso.rotation.set(
      lerp(
        start.x * (1 - turn) + pitch * angle - 0.16 * turn * Math.abs(roll),
        -0.51,
        rise,
      ),
      lerp(start.y, side * (front ? -0.27 : 0.21), turn) * (1 - rise),
      lerp(
        start.z * (1 - turn) - roll * angle - 0.157 * side * turn,
        -0.09,
        rise,
      ),
    );
    active.head.rotation.set(
      lerp(
        lerp(face.x, -0.17 * pitch, head) - pitch * 0.19 * impulse,
        -0.29,
        rise,
      ),
      lerp(face.y, -0.45 * side, head) * (1 - rise),
      lerp(lerp(face.z, 0.14 * side, head) + roll * 0.21 * impulse, 0.06, rise),
    );
    active.carrier.rotation.set(
      settle(hands.x, front ? 1.56 : roll ? -0.73 : -0.86, -0.52, arms, rise),
      settle(hands.y, side * (roll ? 0.62 : 0.36), -0.34, arms, rise),
      settle(hands.z, 0.31 * side, 0.34, arms, rise),
    );
    if (active.elbow)
      active.elbow.rotation.set(
        settle(elbow?.x || 0, -0.28, 0.12, arms, rise),
        (elbow?.y || 0) * (1 - arms) + 0.77 * rise,
        (elbow?.z || 0) * (1 - arms) - 0.13 * rise,
      );
    if (wrist) active.wrist.quaternion.copy(wrist).slerp(rest, arms);
    if (magazine)
      active.magazine.position.copy(magazine).multiplyScalar(1 - arms);
    for (let i = 0; i < 2; i++) {
      const leg = active.legs[i],
        initial = legs[i],
        sign = i ? 1 : -1,
        bend = side === sign;
      const f = ease(t, 0.02, bend ? 0.87 : 0.98),
        fold = 1.46 * roll,
        z = settle(
          initial.thigh.z,
          -fold + 0.15 * sign,
          leg.upper.rotation.z,
          f,
          rise,
        ),
        w = settle(
          initial.shin.z,
          -fold + 0.06 * sign,
          leg.lower.rotation.z,
          f,
          rise,
        );
      const a = settle(
          initial.thigh.x + 0.067,
          front ? -1.47 : roll ? (bend ? 0.73 : 0.27) : bend ? 2.23 : 1.89,
          leg.upper.rotation.x + 0.067,
          f,
          rise,
        ),
        b = settle(
          initial.shin.x - 0.079,
          front ? (bend ? -1.84 : -1.55) : roll ? -0.56 : bend ? 0.81 : 1.12,
          leg.lower.rotation.x - 0.079,
          f,
          rise,
        );
      const knee = 0.415 * Math.cos(a),
        boot = 0.492 * Math.cos(b);
      leg.upper.position.y = height;
      leg.upper.rotation.set(a - 0.067, 0, z, "ZXY");
      leg.lower.position.set(
        sign * 0.139 + Math.sin(z) * knee,
        Math.max(0.114 * (1 - rise), height - knee * Math.cos(z)),
        -0.415 * Math.sin(a),
      );
      leg.lower.rotation.set(b + 0.079, 0, w, "ZXY");
      leg.foot.position.set(
        leg.lower.position.x + sign * 0.015 + Math.sin(w) * boot,
        Math.max(
          f * 0.116 * (1 - rise),
          leg.lower.position.y - boot * Math.cos(w),
        ),
        leg.lower.position.z - 0.492 * Math.sin(b),
      );
      leg.foot.rotation.set(
        settle(
          initial.ankle.x,
          front ? -0.73 : roll ? -0.29 : 1.09,
          leg.foot.rotation.x,
          f,
          rise,
        ),
        settle(initial.ankle.y, -sign * 0.53, leg.foot.rotation.y, f, rise),
        -fold * f * (1 - rise),
      );
    }
    const flat = turn * (1 - rise);
    shadow.scale.set(
      1 + 0.79 * Math.abs(roll) * flat,
      1 + 1.63 * Math.abs(pitch) * flat,
      1,
    );
  };
}
