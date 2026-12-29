import {
  fieldGear,
  model,
  glowMap,
  canvasMap,
  srgb,
  maps,
} from "./art.js?rev=20261229-r4";
import { skipHidden } from "./staging.js?rev=20261229-r4";
import { contact } from "./ground.js?rev=20261229-r4";
import {
  fieldBatches,
  patrolRig,
  portraitKit,
} from "./field-rig.js?rev=20261229-r4";
import { fieldRole } from "./field-loadout.js?rev=20261229-r4";
import { fittings, showBuild } from "./armory-view.js?rev=20261229-r4";
import {
  group,
  cube,
  tube,
  material,
  sign,
  sides,
} from "./scenery.js?rev=20261229-r4";
import { clamp, damp, lerp } from "./core.js?rev=20261229-r4";
import {
  castingArm,
  castPose,
  collapse,
  impulses,
  reaction,
  reloadPose,
  soldierDetail,
  supportArm,
  turnRate,
  insertionPose,
  suspendedArms,
} from "./body-motion.js?rev=20261229-r4";

const T = window.THREE;

function makeRig(parent, lead = false) {
  const rig = lead ? model("lead") : patrolRig();
  parent.add(rig);
  if (lead)
    rig.traverse((m) => {
      if (!m.isMesh || m.material.name !== "patch") return;
      const base = m.material,
        band = (m.material = base.clone());
      // Three r128 does not preserve these shader hooks in Material.clone.
      band.onBeforeCompile = base.onBeforeCompile;
      band.customProgramCacheKey = base.customProgramCacheKey;
      band.color.setRGB(0.58, 0.94, 1.03);
      band.emissive.copy(srgb(0x113436));
    });
  const at = (name) => rig.getObjectByName(name);
  const torso = group(rig, 0, 0.91, 0),
    jack = group(torso, 0, -0.91, 0);
  const head = at("head"),
    carrier = group(jack, 0, 1.44, -0.078),
    arms = group(carrier, 0, -1.44, 0.078);
  const carried = at("carried"),
    launcher = at("launcher"),
    uplink = at("uplink"),
    relayPack = at("relayPack");
  jack.add(at("chest"), head);
  arms.add(carried);
  const left = at("sleeveL"),
    right = at("sleeveR"),
    compact = at("sleeveShort");
  if (lead) arms.add(compact);
  arms.add(left, right);
  // Move the support arm's authored pivot from the floor to the shoulder.
  let elbow;
  if (!lead) {
    arms.add(launcher, uplink);
    jack.add(relayPack);
    elbow = group(arms, -0.218, 1.442, -0.078);
    elbow.add(left);
    left.position.sub(elbow.position);
  }
  const legs = ["L", "R"].map((side) => ({
    upper: at("hip" + side),
    lower: at("knee" + side),
    foot: at("boot" + side),
  }));
  return {
    rig,
    torso,
    carrier,
    carried,
    launcher,
    uplink,
    relayPack,
    wrist: at("elbowL"),
    magazine: at("magazine"),
    arms,
    head,
    left,
    right,
    compact,
    legs,
    elbow,
  };
}

// The sound cue and the two legs use distance, not a timer. During stance
// the inverse displacement of the ankle cancels the body's forward travel.
import {
  stepLength,
  atRest,
  stepStance,
  posture,
  hipDrop,
  footTarget,
  kneeAngles,
} from "./gait.js?rev=20261229-r4";
export { stepLength };
// The collision capsule and hit volumes stay simulation-owned.
function animateLegs(
  rig,
  phase,
  amount,
  forward = 1,
  lateral = 0,
  sink = 0,
  strideLength = stepLength,
  {
    pivot = 0,
    pivotPhase = 0,
    brace = 0,
    planted = 0,
    slide = 0,
    air = 0,
    vault = 0,
    harness,
  } = {},
) {
  const bob = hipDrop(sink, amount, phase);
  rig.torso.position.y = 0.906 - bob;
  for (let i = 0; i < 2; i++) {
    const sign = i ? 1 : -1;
    const leg = rig.legs[i],
      hip = 0.905 - bob;
    let { stride, out, height, toe, pivotLift } = footTarget(
      i,
      phase,
      hip,
      sink,
      amount,
      forward,
      lateral,
      brace,
      planted,
      strideLength,
      rig.firstPerson,
      pivot,
      pivotPhase,
    );
    // An airborne pose must not depend on which part of the walk cycle
    // was sampled at takeoff. Fold one knee first and lead with the other.
    if (air > 0) {
      stride = lerp(
        stride,
        i ? -0.25 + vault * 0.57 : 0.32 + vault * 0.19,
        air,
      );
      out = lerp(out, sign * (0.055 + vault * 0.08), air);
      height = lerp(height, hip * (i ? 0.86 - 0.32 * vault : 0.65), air);
      toe = lerp(toe, i ? -0.6 + 0.8 * vault : 0.14 + 0.3 * vault, air);
    }
    // Suspend the boots under the hips instead of holding the jump pose.
    // The legs trail a turn, then extend as the ground comes within reach.
    if (harness?.weight > 0.001) {
      const { weight, float, bank, dive, age } = harness,
        pendulum = Math.sin(age * 2.64 + sign * 1.12),
        reach = 0.37 - sign * 0.088 + 0.065 * pendulum - 0.118 * dive;
      stride = lerp(stride, 0.14 + float * reach, weight);
      out = lerp(
        out,
        0.068 * sign - float * (0.132 * bank + 0.022 * pendulum),
        weight,
      );
      height = lerp(
        height,
        Math.min(hip, 0.816) - float * (0.29 - sign * 0.04 - 0.031 * pendulum),
        weight,
      );
      toe = lerp(
        toe,
        -0.06 - float * (0.311 + sign * 0.058 + 0.099 * pendulum),
        weight,
      );
      if (harness.exit) {
        const { side, push, spread, swing } = harness.exit,
          lead = sign === side;
        // Swing through a low arc rather than folding both knees into
        // the chest as the feet pass under the hips at line extension.
        const arc = 0.226 * Math.sin(Math.PI * swing);
        stride = lerp(
          lerp(
            lead ? 0.257 + 0.171 * push : -0.118 - 0.324 * push,
            lead ? -0.47 : -0.644,
            spread,
          ),
          stride,
          swing,
        );
        out = lerp(sign * (0.052 + 0.181 * spread), out, swing);
        height =
          lerp(
            lerp(
              lead ? 0.598 - 0.146 * push : hip - 0.134 * push,
              lead ? 0.383 : 0.497,
              spread,
            ),
            height,
            swing,
          ) + arc;
        toe = lerp(
          lerp(lead ? 0.086 - 0.36 * push : -0.75 * push, -1.08, spread),
          toe,
          swing,
        );
      }
    }
    // Heels skim the ground, with the left leg extended. Holding a
    // frozen sprint pose during a slide makes one boot hang in midair.
    if (slide > 0) {
      stride = lerp(stride, i ? 0.51 : 0.848, slide);
      out = lerp(out, sign * 0.082, slide);
      height = lerp(height, hip - (i ? 0.036 : 0.077), slide);
      toe = lerp(toe, i ? 0.33 : 0.93, slide);
    }
    const { lean, a, b, knee, sole } = kneeAngles(stride, out, height);
    leg.upper.position.y = hip;
    leg.upper.rotation.set(a - 0.067, 0, lean, "ZXY");
    leg.lower.position.set(
      sign * 0.139 + Math.sin(lean) * knee,
      hip - knee * Math.cos(lean),
      -0.415 * Math.sin(a),
    );
    leg.lower.rotation.set(b + 0.079, 0, lean, "ZXY");
    // Independent ankle pivots keep the sole planted during the support
    // phase. The trailing heel only rotates while it is in the air.
    leg.foot.position.set(
      sign * 0.154 + Math.sin(lean) * sole,
      hip - sole * Math.cos(lean),
      -0.415 * Math.sin(a) - 0.492 * Math.sin(b),
    );
    if (harness?.float && harness.weight > 0.001) {
      // In the air a pitched boot pivots at the ankle, not the planted
      // sole. Keep its cuff connected when the shin leads a hanging foot.
      const cuff = 0.161 * harness.float * harness.weight;
      leg.foot.position.x -= cuff * Math.sin(lean) * Math.cos(b);
      leg.foot.position.y +=
        cuff * (Math.cos(lean) * Math.cos(b) - Math.cos(toe));
      leg.foot.position.z += cuff * (Math.sin(b) - Math.sin(toe));
    }
    leg.foot.rotation.set(
      toe,
      -sign * 0.146 -
        0.31 * lateral * amount +
        pivot * (0.49 * pivotLift - 0.22),
      0,
    );
  }
}

// The same depth-tested diamond identifies friendly crews on the ground
// and in the air. A single batch keeps the HUD toggle separate from poses.
function friendlyMarks(scene, capacity) {
  const mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    capacity * 2,
  );
  const wing = srgb(0xb8ef8d),
    ally = srgb(0x86f0e3);
  const transform = new T.Matrix4();
  mesh.setColorAt(0, ally);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
  scene.add(mesh);
  function mark(unit, height, size, color) {
    transform
      .makeScale(size, size, size)
      .setPosition(unit.x, unit.y + height, unit.z);
    mesh.setColorAt(mesh.count, color);
    mesh.setMatrixAt(mesh.count++, transform);
  }
  return (bots, vehicles, eye, show) => {
    mesh.visible = false;
    if (!show) return;
    mesh.count = 0;
    for (const b of bots) {
      if ((!b.alive && !b.insertion) || b.team !== 1 || !b.model.group.visible)
        continue;
      mark(b, 2.16 - (b.duck || 0), 0.061, b.squad === 0 ? wing : ally);
    }
    for (const v of vehicles) {
      if (!v.ai || v.team !== 1 || !v.enabled || v.destroyed) continue;
      const d = eye.distanceTo(v.group.position);
      if (d < 190)
        mark(
          v,
          v.chassis.roof + (v.chassis.air ? 1.6 : 0.8),
          clamp(d * 0.007, 0.105, 0.68),
          ally,
        );
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible)
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}
// Stamp the actual boot once at the start of its support phase. Distance
// LOD changes do not restart a step or leave two prints at the same spot.
function footfalls(stamp) {
  let previous = -1;
  return (rig, phase, grounded = true) => {
    const step = Math.floor(phase / Math.PI);
    if (grounded && previous >= 0 && step > previous)
      stamp(rig.legs[step % 2].foot);
    previous = grounded ? step : -1;
  };
}
// One pose per soldier across all three geometry levels. A close view and a
// long shot use the same hands, magazine, boots and aim on the same frame.
export function createPatrolBatch(scene, capacity) {
  const batches = fieldBatches(scene, capacity * 2);
  const base = contact(new T.Group(), 1.4, 0.93, 0.028, 0.74);
  const shade = new T.InstancedMesh(base.geometry, base.material, capacity * 2);
  shade.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shade.frustumCulled = shade.visible = shade.matrixAutoUpdate = false;
  shade.count = 0;
  scene.add(shade);
  const meshes = batches.flat().concat(shade);
  const identify = friendlyMarks(scene, capacity);
  const bounds = new T.Sphere(new T.Vector3(), 2.2);
  const frustum = new T.Frustum(),
    clip = new T.Matrix4(),
    eye = new T.Vector3();
  let sequence = 0;
  function register(rig, team, occlusion) {
    const joints = batches[0].map((m) => rig.getObjectByName(m.name));
    const identity = new T.Color().setRGB(team, (++sequence * 0.618034) % 1, 0);
    rig.visible = false;
    return (body, detail, flash, gun, specialist) => {
      bounds.center.copy(body.position);
      bounds.center.y += 0.9;
      // Adjacent off-screen actors still cast shadows into the view.
      if (!frustum.intersectsSphere(bounds)) {
        if (bounds.center.distanceToSquared(eye) > 36 ** 2) return;
        // Retain the shadow silhouette; a scope does not magnify objects
        // behind the player or improve shadow-map resolution.
        detail = Math.max(1, detail);
      }
      rig.updateWorldMatrix(true, true);
      const level = batches[detail],
        role = fieldRole(gun, specialist);
      for (let i = 0; i < level.length; i++) {
        const joint = joints[i];
        if (!joint.visible) continue;
        const m = level[i];
        if (m.userData.weapon && m.userData.weapon !== gun) continue;
        if (m.userData.role && m.userData.role !== role) continue;
        identity.b = m.userData.receivesFlash ? flash : 0;
        m.setColorAt(m.count, identity);
        m.setMatrixAt(m.count++, joint.matrixWorld);
      }
      if (occlusion.visible) {
        occlusion.updateWorldMatrix(false, false);
        shade.setMatrixAt(shade.count++, occlusion.matrixWorld);
      }
    };
  }
  function sync(bots, camera, vehicles, marks) {
    for (const m of meshes) m.count = 0;
    eye.copy(camera.position);
    identify(bots, vehicles, eye, marks);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const { model, gun, specialist } of bots)
      model.submit(gun?.id ?? "ar", specialist);
    for (const m of meshes) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.updateRange.count = m.count * 16;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) {
        m.instanceColor.updateRange.count = m.count * 3;
        m.instanceColor.needsUpdate = true;
      }
    }
  }
  return { register, sync };
}
function scopeSpark() {
  if (!maps.has("scope-spark"))
    maps.set(
      "scope-spark",
      canvasMap(128, 128, (c) => {
        const glow = c.createRadialGradient(64, 64, 0, 64, 64, 62);
        for (const [t, a] of [
          [0, 1],
          [0.08, 0.98],
          [0.15, 0.67],
          [0.36, 0.16],
          [1, 0],
        ])
          glow.addColorStop(t, "rgba(255,245,217," + a + ")");
        c.fillStyle = glow;
        c.fillRect(0, 0, 128, 128);
        c.translate(64, 64);
        const beam = c.createLinearGradient(-64, 0, 64, 0);
        beam.addColorStop(0, "#fff0");
        beam.addColorStop(0.5, "#fff");
        beam.addColorStop(1, "#fff0");
        for (const slope of [0, Math.PI * 0.29, -Math.PI * 0.57]) {
          c.rotate(slope);
          c.beginPath();
          c.moveTo(-63, 0);
          c.lineTo(0, -2.5);
          c.lineTo(63, 0);
          c.lineTo(0, 2.5);
          c.fillStyle = beam;
          c.fill();
        }
      }),
    );
  return maps.get("scope-spark");
}
export function createSoldier(scene, team, stamp, patrol) {
  const contactStep = footfalls(stamp);
  const body = group(scene);

  const active = makeRig(body);
  const arm = supportArm(active);
  const throwing = castingArm(active);
  const occlusion = group(body, 0, 0.028, 0);
  occlusion.rotation.x = -Math.PI / 2;
  for (const part of [body, active.rig]) skipHidden(part);
  const batch = patrol.register(active.rig, team, occlusion);
  let suspension,
    detail = 2,
    flash = 0;
  function stowHarness() {
    suspension?.reset();
    suspension = null;
  }
  function submit(gun, specialist) {
    if (body.visible) batch(body, detail, flash, gun, specialist);
  }
  const muzzle = new T.Sprite(
    new T.SpriteMaterial({
      color: 0xffba69,
      map: glowMap(),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  muzzle.scale.setScalar(0.48);
  muzzle.position.set(0.067, 1.42, -1.01);
  muzzle.visible = false;
  body.add(muzzle);

  let previousYaw = null,
    turn = 0,
    footTurn = 0,
    cabin = atRest(),
    rise = 0,
    lastFall = 0,
    hit = null,
    down = null;
  function impact(bot, source, damage, head, walls) {
    hit = reaction(bot, source, damage, head, walls);
    if (bot.health <= 0) return Math.atan2(hit.roll, hit.pitch);
  }
  function harnessAt(target) {
    active.torso.updateWorldMatrix(true, false);
    return target.set(0, 0.37, 0).applyMatrix4(active.torso.matrixWorld);
  }
  function pose(
    bot,
    time,
    dt,
    camera,
    helpingPlayer = false,
    watchingPlayer = false,
    link,
  ) {
    const d2 = body.position.distanceToSquared(camera.position);
    const flight = insertionPose(bot, time);
    detail = flight ? 0 : soldierDetail(d2, camera.fov, detail);
    if (flight) suspension ??= suspendedArms(active);
    else if (suspension) stowHarness();
    occlusion.visible = !bot.insertion && !bot.passenger && d2 < 60 ** 2;
    const arc = bot.arc > 0;
    const glint =
      watchingPlayer &&
      bot.alive &&
      bot.sightHold > 0 &&
      !flight &&
      !bot.passenger &&
      !arc;
    // Only show the coil while charging, plus the discharge's short kick.
    const usingRift =
      !flight &&
      (arc ||
        (bot.specialist && bot.arcAt - time > 8 && time - bot.lastFired < 0.2));
    active.launcher.visible = !!usingRift;
    active.relayPack.visible = link?.carrier === bot;
    active.carried.visible = active.magazine.visible = !usingRift;
    muzzle.visible = !bot.insertion && (bot.flash > 0 || arc || glint);
    flash = 0;
    if (glint) {
      const sight = Math.sqrt(bot.sightHold);
      muzzle.material.map = scopeSpark();
      muzzle.material.color.setRGB(1.68, 1.21, 0.74);
      muzzle.material.opacity = 0.38 + 0.61 * sight;
      muzzle.scale.setScalar(
        clamp(
          0.12 +
            ((0.057 + 0.055 * sight) * Math.sqrt(d2)) /
              camera.projectionMatrix.elements[5],
          0.15,
          4.3,
        ),
      );
    } else if (muzzle.visible) {
      muzzle.material.map = glowMap();
      const power = arc
        ? 0.33 + 0.59 * bot.arc
        : clamp(bot.flash / 0.065, 0, 1);
      flash = arc ? -power : power;
      if (arc) muzzle.material.color.setRGB(0.16, 0.68, 1);
      else muzzle.material.color.setRGB(1, 0.54, 0.21);
      muzzle.material.opacity = arc ? 0.61 + 0.33 * power : 0.16 + 0.84 * power;
      // Telegraph a charge across a road without washing out the operator
      // when the same coil is only a few metres from the eye.
      muzzle.scale.setScalar(
        arc
          ? 0.34 +
              bot.arc *
                (0.56 + 1.12 * T.MathUtils.smoothstep(d2, 12 ** 2, 41 ** 2))
          : 0.236 + 0.332 * Math.sin(Math.PI * power * 0.73),
      );
    }
    // The seated passenger is a visual copy made by the ramp camera.
    // Never advance an on-foot combat pose from a drawing callback.
    const h = bot.passenger
      ? stepStance({ ...bot, stance: cabin }, dt, helpingPlayer)
      : (bot.stance ?? cabin);
    const { amount, forward, side, assisting, engagement, pressure, tucked } =
      h;
    const working = T.MathUtils.smoothstep(h.working, 0, 1);
    rise = bot.revived ? damp(rise, 0, 13, dt) : 0;
    const help = Math.max(assisting, rise);
    const busy = Math.max(help, working);
    const toss =
      flight || usingRift || busy > 0.1 || bot.passenger || bot.evade
        ? null
        : castPose(bot, time);
    const throwingWeight = toss?.weight ?? 0;
    turn = damp(turn, turnRate(bot.yaw, previousYaw, dt), 16, dt);
    previousYaw = bot.yaw;
    const pivot = turn * (1 - amount) * (1 - busy);
    footTurn += 24 * Math.abs(pivot) * dt;
    const impulse = impulses(time, bot.lastFired, hit);
    const back = impulse.body * (hit?.back || 0),
      across = impulse.body * (hit?.side || 0);
    const kick =
      impulse.kick *
      (usingRift
        ? 1.63
        : bot.gun?.id === "dmr"
          ? 1.48
          : bot.gun?.id === "smg"
            ? 0.68
            : 1);
    const load = reloadPose(
      usingRift || flight || toss
        ? 0
        : (bot.reloadTime * 2.4) / (bot.gun?.reload ?? 2.4),
      1 - busy,
      bot.gun?.id,
    );
    const t = (bot.walk * Math.PI) / stepLength,
      look = time * 1.78 + bot.id;
    const crouch = Math.max(bot.duck || 0, 0.49 * rise);
    const {
      planted,
      dip: groundDip,
      rush,
      brace,
      pitch,
    } = posture(h, crouch, help);
    const dip =
      groundDip +
      (flight ? (flight.sink - crouch) * flight.weight : 0) +
      0.045 * impulse.dip;
    animateLegs(active, t, amount, forward, side, dip, stepLength, {
      pivot,
      pivotPhase: footTurn,
      brace,
      planted,
      harness: flight,
    });
    contactStep(active, t, !bot.insertion && !bot.passenger);
    active.torso.rotation.set(
      pitch -
        0.53 * (dip - groundDip) +
        Math.sin(look) * 0.014 +
        back * 0.205 +
        0.029 * kick,
      Math.sin(t) * 0.106 * amount +
        0.136 * side * amount -
        0.122 * turn +
        0.15 * across +
        0.074 * load.ready -
        0.166 * planted,
      0.044 * Math.cos(t) * amount -
        0.127 * side * amount -
        0.2 * across +
        0.064 * turn -
        0.09 * help,
    );
    active.head.rotation.y =
      Math.sin(look * 0.63) * 0.21 * (bot.target ? 0.17 : 1) * (1 - working) +
      0.43 * working -
      active.torso.rotation.y * 0.7 +
      0.17 * turn +
      0.11 * across;
    const seen = bot.recalled;
    const inclination =
      bot.target && seen && Number.isFinite(seen.y)
        ? Math.atan2(
            seen.y - bot.y - (1.5 - (bot.duck || 0)),
            Math.max(1, Math.hypot(seen.x - bot.x, seen.z - bot.z)),
          )
        : 0;
    const tracking = engagement * (1 - load.ready) * (1 - throwingWeight);
    active.head.rotation.x =
      0.035 * Math.sin(look) -
      0.02 +
      inclination * tracking -
      0.27 * help -
      0.17 * working -
      0.13 * pressure -
      0.244 * load.ready -
      tracking * 0.73 * active.torso.rotation.x +
      impulse.head * (hit?.back || 0);
    active.head.rotation.z =
      -active.torso.rotation.z * 0.69 -
      impulse.head * (hit?.side || 0) -
      0.148 * tracking;
    const rest = -0.218 * (1 - engagement) - active.torso.rotation.x;
    active.carrier.position.set(
      -0.027 * tracking,
      1.44 + 0.047 * tracking,
      -0.078 + 0.027 * kick - 0.045 * load.ready - 0.026 * load.stow,
    );
    active.carrier.rotation.set(
      rest +
        inclination * tracking -
        load.ready * 0.086 +
        load.seat * 0.084 -
        help * 0.77 -
        working * 0.51 -
        throwingWeight * 0.64 -
        rush * 0.196 -
        tucked * 0.18 +
        0.253 * back +
        kick * 0.071 +
        0.033 * Math.cos(t * 2) * amount,
      -active.torso.rotation.y * 0.89 +
        0.39 * rush -
        0.355 * busy +
        0.227 * throwingWeight +
        0.058 * load.ready,
      -load.ready * 0.218 -
        0.07 * amount +
        0.18 * rush +
        0.204 * busy -
        0.225 * across,
    );
    arm.apply(
      load,
      help,
      working,
      time,
      link?.work,
      h.offering * (1 - load.ready) * (1 - busy),
    );
    if (toss) throwing.apply(toss);
    else if (!active.right.visible) throwing.reset();
    if (flight) suspension.apply(flight);
    if (muzzle.visible) {
      if (arc) muzzle.position.set(0.052, 1.439, -0.857);
      else if (glint) muzzle.position.set(0.071, 1.532, -0.691);
      else if (bot.gun?.id === "dmr") muzzle.position.set(0.013, 1.427, -1.176);
      else if (bot.gun?.id === "smg") muzzle.position.set(0.053, 1.427, -0.833);
      else muzzle.position.set(0.062, 1.426, -1.004);
      active.arms.updateWorldMatrix(true, false);
      active.arms.localToWorld(muzzle.position);
      body.worldToLocal(muzzle.position);
    }
  }
  function fall(bot, time, camera, aid = 0) {
    if (suspension) stowHarness();
    if (!down) {
      throwing.reset();
      down = collapse(active, hit, bot.id);
      rise = lastFall = 0;
    }
    const d2 = body.position.distanceToSquared(camera.position),
      detailed = soldierDetail(d2, camera.fov, detail);
    occlusion.visible = d2 < 60 ** 2;
    // Settled units need no more joint work until aid arrives or LOD changes.
    if (lastFall >= time && detailed === detail && !aid && !rise) return;
    detail = detailed;
    flash = 0;
    muzzle.visible = false;
    active.carried.visible = active.magazine.visible = true;
    active.launcher.visible =
      active.uplink.visible =
      active.relayPack.visible =
        false;
    const elapsed = (bot.fallTime ?? time) - lastFall;
    lastFall = bot.fallTime ?? time;
    // Follow the real interaction, including faster medical recovery. An
    // interrupted rescue eases back down rather than snapping to the floor.
    rise = Math.max(
      T.MathUtils.smoothstep(aid, 0.56, 0.98),
      damp(rise, 0, 15, elapsed),
    );
    if (rise < 0.001) rise = 0;
    if (rise) animateLegs(active, 0, 0, 1, 0, 0.49, stepLength, { brace: 1 });
    down(active, time, occlusion, rise);
  }
  function reset() {
    if (suspension) stowHarness();
    contactStep(null, 0, false);
    footTurn = turn = flash = 0;
    cabin = atRest();
    arm.reset();
    active.relayPack.visible = false;
    throwing.reset();
    active.carrier.position.set(0, 1.44, -0.078);
    if (!down) rise = 0;
    hit = down = previousYaw = null;
    occlusion.scale.setScalar(1);
    muzzle.visible = false;
  }
  return { group: body, muzzle, impact, pose, fall, reset, submit, harnessAt };
}

// The portrait and the player's cast shadow share the same selected silhouette.
function equip(rig) {
  rig.carried.visible = false;
  const gear = fieldGear.map((key, i) => {
    const prop = model(key);
    if (!rig.firstPerson) fittings(prop, i);
    prop.scale.setScalar(i === 4 ? 1.12 : 0.88);
    prop.position.set(0.096, 1.427, i === 4 ? -0.419 : -0.47);
    prop.rotation.y = 0.119;
    rig.arms.add(prop);
    return prop;
  });
  if (!rig.firstPerson) rig.loadout = gear;
  const selectKit = rig.firstPerson ? null : portraitKit(rig.rig);
  return (index) => {
    selectKit?.(fieldRole(fieldGear[index]));
    rig.left.visible = index !== 4;
    rig.compact.visible = index === 4;
    rig.left.scale.z = index === 1 ? 0.89 : 1;
    gear.forEach((p, i) => {
      p.visible = i === index;
    });
  };
}

export function createPlayerBody(scene, stamp) {
  const contactStep = footfalls(stamp);
  const body = group(scene);
  const rig = makeRig(body, true);
  rig.firstPerson = true;
  const select = equip(rig);
  const contactShade = contact(body, 1.16, 0.88, 0.017, 0.63);
  // The foreground pass already renders the hands. Cast the head and arms
  // into the sun's depth map, but keep them out of the eye-level camera.
  const caster = new T.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  for (const part of [rig.head, rig.carrier])
    part.traverse((m) => {
      if (m.isMesh) m.material = caster;
    });
  let jump = 0,
    stride = 0,
    working = 0,
    forward = 0,
    side = 0;
  const harness = { weight: 0, float: 0, bank: 0, dive: 0, age: 0 };
  function reset() {
    body.visible = false;
    contactStep(null, 0, false);
    jump = stride = working = forward = side = 0;
    harness.weight = harness.float = 0;
  }
  function pose(player, dt, shadows) {
    if (player.dead || player.vehicle) {
      reset();
      return;
    }
    const { x, y, z, yaw, pitch, eye, vx, vz, grounded, sprint, gait, ads } =
      player;
    body.visible = true;
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const speed = Math.hypot(vx, vz);
    const low = clamp((1.7 - eye) / 0.62, 0, 1);
    const tucked = !grounded && !player.prone && !player.swimming;
    jump = damp(jump, tucked ? 1 : 0, tucked ? 11 : 24, dt);
    if (player.para) {
      harness.age = player.canopyAge ?? 0;
      harness.bank = player.canopyBank ?? 0;
      harness.dive = player.canopyDive ?? 0;
      const height = player.canopyHeight ?? y;
      harness.float = damp(
        harness.float,
        T.MathUtils.smoothstep(height, 0.5, 4),
        12,
        dt,
      );
    }
    harness.weight = damp(
      harness.weight,
      player.para ? 1 : 0,
      player.para ? 11 : 24,
      dt,
    );
    stride = damp(stride, Math.min(1, speed / 3.4), 15, dt);
    if (speed > 0.05) {
      forward = damp(forward, (-vx * s - vz * c) / speed, 16, dt);
      side = damp(side, (vx * c - vz * s) / speed, 16, dt);
    }
    // Keep the vest behind the eye even at the widest field of view.
    // Crouching shifts the hips back instead of pushing the camera forward.
    const slide = player.slideWeight;
    const prone = clamp((1.08 - eye) / 0.62, 0, 1) * (1 - slide);
    const offset =
      0.385 +
      low * 0.15 +
      prone * 1.37 -
      slide * 0.177 -
      0.103 * harness.weight;
    rig.rig.rotation.x = -prone * 1.49;
    rig.rig.position.y = prone * 0.21;
    body.position.set(x + s * offset, y + jump * 0.124, z + c * offset);
    body.rotation.y = yaw;
    contactShade.visible = grounded;
    animateLegs(
      rig,
      gait,
      stride * (1 - jump) * (1 - slide),
      forward,
      side,
      0.377 * low * (1 - prone) +
        0.124 * jump +
        0.032 * (1 - stride) +
        0.178 * slide,
      player.strideLength,
      { slide, air: jump * (1 - harness.weight), vault: player.climb, harness },
    );
    contactStep(rig, gait, grounded && !player.slide && !player.prone);
    working = damp(
      working,
      player.operating || player.rescuing ? 1 : 0,
      14,
      dt,
    );
    const tap = working * Math.sin((player.work || 0) * Math.PI * 10);
    rig.torso.rotation.set(
      0.026 -
        0.066 * sprint -
        0.223 * low +
        0.42 * slide +
        0.126 * harness.weight,
      Math.sin(gait) * stride * 0.067,
      -0.086 * stride * side - player.lean * 0.37,
    );
    rig.head.rotation.x = 0.54 * pitch - rig.torso.rotation.x - 0.185 * working;
    rig.carrier.rotation.set(
      0.8 * pitch -
        rig.torso.rotation.x -
        0.2 * (1 - ads) -
        0.38 * sprint +
        player.recoil -
        (player.reloadTime > 0 ? 0.38 : 0) -
        0.44 * working +
        0.038 * tap,
      -rig.torso.rotation.y - 0.176 * working,
      -0.11 * sprint - 0.34 * player.inspect + 0.164 * working,
    );
    rig.head.visible = rig.carrier.visible = shadows;
    select(player.weapon);
  }
  reset();
  return { body, reset, pose };
}

// Capture the actual apron once per forecast. A curved, amber-coated lens
// reflects this cube as the user rotates the model, not a painted highlight.
function visorProbe(head) {
  const target = new T.WebGLCubeRenderTarget(256, {
    encoding: T.sRGBEncoding,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const probe = new T.CubeCamera(0.11, 1040, target);
  probe.rotation.y = 0.661;
  head.traverse((obj) => {
    if (!obj.isMesh || obj.material.name !== "visor") return;
    const m = (obj.material = obj.material.clone());
    m.envMapIntensity = 0.77;
    m.roughness = 0.183;
    m.customProgramCacheKey = () => "amber lens";
    m.onBeforeCompile = (s) => {
      s.uniforms.quay = { value: target.texture };
      s.uniforms.specks = { value: maps.get("wear") };
      s.fragmentShader =
        "uniform samplerCube quay; uniform sampler2D specks;\n" +
        s.fragmentShader.replace(
          "gl_FragColor = vec4( outgoingLight, diffuseColor.a );",
          `
          vec3 ray=reflect(-normalize(vViewPosition),normal);
          vec3 colour=textureCube(quay,ray).rgb;
          float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),2.);
          vec3 coat=mix(vec3(1.,.533,.21),vec3(.232,.443,.61),min(1.,edge*2.45));
          float speck=texture2D(specks,ray.xy*.63).g;
          vec3 mirror=pow(colour,vec3(2.56))*coat*1.57;
          outgoingLight=outgoingLight*.287+mirror+vec3(.11,.086,.056)*speck;
          gl_FragColor = vec4(outgoingLight,1.);
        `,
        );
    };
  });
  let last, lastMap;
  return (renderer, world, map) => {
    if (last === world.environment && lastMap === map) return;
    lastMap = map;
    probe.position.set(...map.camera);
    const shadow = renderer.shadowMap;
    const { autoUpdate, needsUpdate } = shadow;
    shadow.autoUpdate = shadow.needsUpdate = false;
    probe.update(renderer, world);
    shadow.autoUpdate = autoUpdate;
    shadow.needsUpdate = needsUpdate;
    last = world.environment;
  };
}

// A vehicle turns through 360° between two captions. Measure the silhouette
// once at each height. A single box wastes space above a low hull or treats
// the rotor tips as though they extended all the way down to the skids.
function orbitProfile(prop, height) {
  const radii = new Float32Array(48);
  const v = new T.Vector3();
  prop.updateMatrixWorld(true);
  prop.traverseVisible((mesh) => {
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    // r128 leaves meshopt's normalized position shorts undecoded on the CPU.
    const unit = pos.normalized ? 1 / 32767 : 1;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
        .multiplyScalar(unit)
        .applyMatrix4(mesh.matrixWorld);
      const row = clamp(
        Math.floor((v.y / height + 0.5) * radii.length),
        0,
        radii.length - 1,
      );
      radii[row] = Math.max(radii[row], Math.hypot(v.x, v.z));
    }
  });
  return radii;
}

const studioDepth = 3.16,
  actorDepth = 4.31,
  garagePivot = 0.44;
function garageFrame(control, rect, compact) {
  const top = compact
    ? rect.top
    : document.querySelector(".kit-info").getBoundingClientRect().bottom;
  const bottom = compact
    ? control.querySelector("span").getBoundingClientRect().top
    : document.getElementById("kitHelp").getBoundingClientRect().top;
  const gap = Math.min(24, innerHeight * 0.022);
  const height = Math.max(1, bottom - top - gap * 2);
  return { height, center: (top + gap + garagePivot * height) / innerHeight };
}

function fitVehicle({ profile, extent, lift }, pixel, width, room) {
  const d = Math.hypot(studioDepth, lift);
  const c = studioDepth / d,
    s = lift / d;
  const side = pixel * width * 0.47;
  const above = pixel * room * garagePivot,
    below = pixel * room * (1 - garagePivot);
  let reach = 0;
  // Perspective: each point must satisfy z + y / above <= d in camera
  // space. Maximise over each circular slice so turning the model never
  // changes the zoom or puts a foot behind the text.
  for (let i = 0; i < profile.length; i++) {
    const r = profile[i];
    if (!r) continue;
    const y = extent.y * (i / profile.length - 0.5),
      top = y + extent.y / profile.length;
    reach = Math.max(
      reach,
      top * s + r * Math.hypot(c, 1 / side),
      top * (s + c / above) + r * Math.abs(c - s / above),
      y * (s - c / below) + r * (c + s / below),
    );
  }
  return d / reach;
}

// The live selection uses the same articulated rig and equipment as the match,
// but a separate camera: changing the presentation never changes player aim.
export function createPortrait(environment, control) {
  const scene = new T.Scene();
  scene.environment = environment;
  const camera = new T.PerspectiveCamera(32, 1, 0.04, 10);
  const body = group(scene);
  const hero = makeRig(body, true);
  const capture = visorProbe(hero.head);
  const select = equip(hero);
  animateLegs(hero, 0, 0);
  const key = new T.DirectionalLight(srgb(0xffdfb1), 2.42);
  key.position.set(-2.4, 3.15, 1.58);
  key.target.position.y = 1.2;
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -1.15,
    right: 1.15,
    bottom: -1.15,
    top: 1.15,
    near: 1.4,
    far: 5.5,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00012;
  key.shadow.normalBias = 0.0016;
  const fill = new T.DirectionalLight(srgb(0xadcde6), 0.86);
  fill.position.set(0.6, 0.14, 3.1);
  const rim = new T.DirectionalLight(srgb(0xaddcff), 4.6);
  rim.position.set(2.8, 1.93, -2.71);
  const edge = new T.DirectionalLight(srgb(0xffbe73), 3.48);
  edge.position.set(-1.6, 1.36, -3.1);
  scene.add(key, key.target, fill, rim, edge);

  const table = group(scene, 0, 1.17, 0);
  const showcase = group(table);
  const shadow = contact(scene, 2.5, 1.95, 0, 0.77);
  const base = new T.Mesh(
    new T.PlaneGeometry(4, 4),
    new T.ShadowMaterial({ opacity: 0.29 }),
  );
  base.rotation.x = -Math.PI * 0.5;
  base.receiveShadow = true;
  scene.add(base);
  let studio = false,
    preview = null,
    grounded = false;
  let tilt = 0,
    tiltTarget = 0,
    originY = 0;
  const poses = new Map();
  // Changing a muzzle fitting on the bench can add half the length of
  // a sidearm. Re-centre in model space, independent of turn and zoom.
  function frameSleeve(pivot) {
    const { sleeve, regular, extended, extent } = pivot.userData;
    if (!sleeve) return;
    const bounds = sleeve.visible ? extended : regular;
    bounds.getSize(extent);
    bounds.getCenter(pivot.children[0].position).negate();
  }
  function display(slot, source, isVehicle = false) {
    studio = !!slot;
    if (preview) preview.visible = false;
    preview = null;
    grounded = isVehicle;
    if (source) {
      if (!poses.has(slot)) {
        const prop = source.clone();
        prop.position.set(0, 0, 0);
        prop.rotation.set(0, 0, 0);
        prop.visible = true;
        prop.updateMatrixWorld(true);
        const bounds = new T.Box3();
        prop.traverseVisible((o) => {
          if (o.isMesh && o.geometry.boundingBox && o.name !== "package3")
            bounds.union(
              o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld),
            );
        });
        const size = bounds.getSize(new T.Vector3());
        const center = bounds.getCenter(new T.Vector3());
        prop.position.copy(center).negate();
        const pivot = group(showcase);
        if (isVehicle) pivot.userData.profile = orbitProfile(prop, size.y);
        pivot.add(prop);
        pivot.userData.extent = size;
        const sleeve = !isVehicle && prop.getObjectByName("package3");
        if (sleeve) {
          sleeve.geometry.computeBoundingBox();
          const extended = bounds
            .clone()
            .union(
              sleeve.geometry.boundingBox
                .clone()
                .applyMatrix4(sleeve.matrixWorld),
            );
          Object.assign(pivot.userData, { sleeve, regular: bounds, extended });
          frameSleeve(pivot);
        }
        pivot.userData.swept = slot === "peregrine";
        pivot.userData.lift = pivot.userData.swept
          ? 1.46
          : isVehicle
            ? 0.97
            : 0.41;
        poses.set(slot, pivot);
      }
      preview = poses.get(slot);
      preview.visible = true;
    }
    body.visible = !preview;
    table.visible = !!preview;
    shadow.visible = base.visible = studio && (!preview || isVehicle);
    reset();
    turn = target = zoom = tilt = 0;
    resize();
  }
  function configure(builds) {
    for (const [i, item] of hero.loadout.entries()) {
      const pivot = poses.get(fieldGear[i]);
      if (pivot) {
        showBuild(pivot, builds[i]);
        frameSleeve(pivot);
      }
      showBuild(item, builds[i]);
    }
    if (preview?.userData.sleeve) resize();
  }
  table.visible = base.visible = shadow.visible = false;
  let dragging = null,
    origin = 0,
    turn = 0,
    target = 0,
    zoom = 0,
    zoomTarget = 0;
  function angle(value) {
    target = value;
    const deg =
      Math.round(((((target * 180) / Math.PI) % 360) + 360) % 360) % 360;
    control.setAttribute("aria-valuenow", String(deg));
  }
  control.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    control.focus({ preventScroll: true });
    dragging = e.pointerId;
    control.setPointerCapture(e.pointerId);
    origin = e.clientX - target * 107;
    originY = e.clientY - tiltTarget * 163;
  });
  control.addEventListener("pointermove", (e) => {
    if (e.pointerId === dragging) {
      angle((e.clientX - origin) / 107);
      if (preview)
        tiltTarget = clamp(
          (e.clientY - originY) / 163,
          grounded ? -0.32 : -1.4,
          1.31,
        );
    }
  });
  control.addEventListener("lostpointercapture", () => {
    dragging = null;
  });
  control.addEventListener(
    "wheel",
    (event) => {
      if (innerWidth <= 950 || event.ctrlKey) return;
      event.preventDefault();
      const delta = event.deltaMode === 0 ? event.deltaY : event.deltaY * 21;
      zoomTarget = clamp(zoomTarget - delta * 0.0025, 0, 1);
    },
    { passive: false },
  );
  function reset() {
    tiltTarget = zoomTarget = 0;
    angle(Math.round(target / (Math.PI * 2)) * Math.PI * 2);
  }
  control.addEventListener("dblclick", reset);
  control.addEventListener("keydown", (e) => {
    if (e.key === "Home" || e.key === "Enter") reset();
    else if (preview && ["ArrowUp", "ArrowDown"].includes(e.key))
      tiltTarget = clamp(
        tiltTarget + (e.key === "ArrowUp" ? 0.169 : -0.169),
        grounded ? -0.32 : -1.4,
        1.31,
      );
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown")
      angle(target - Math.PI / 12);
    else if (innerWidth > 950 && (e.key === "+" || e.key === "="))
      zoomTarget = Math.min(zoomTarget + 0.25, 1);
    else if (innerWidth > 950 && e.key === "-")
      zoomTarget = Math.max(zoomTarget - 0.25, 0);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp")
      angle(target + Math.PI / 12);
    else return;
    e.preventDefault();
  });
  function resize() {
    if (!control.getClientRects().length) return;
    const rect = control.getBoundingClientRect();
    camera.aspect = innerWidth / innerHeight;
    // Keep some breathing room between the masthead, character and gear list.
    const compact = innerWidth <= 720;
    if (innerWidth <= 950) zoom = zoomTarget = 0;
    let framing = clamp(
      (rect.x + rect.width * (compact ? 0.47 : 0.58)) / innerWidth,
      compact ? 0.65 : 0.412,
      compact ? 0.79 : 0.61,
    );
    if (studio) framing = (rect.x + rect.width * 0.5) / innerWidth;
    const garage =
      studio &&
      (grounded ||
        (!preview && !compact && document.querySelector("#lockerPanel.garage")))
        ? garageFrame(control, rect, compact)
        : null;
    camera.fov = compact
      ? clamp(
          (360 / Math.PI) *
            Math.atan((0.128 * innerHeight) / Math.max(1, rect.width)),
          34,
          76,
        )
      : clamp(((32.4 * innerHeight) / Math.max(1, rect.width)) * 0.51, 31, 47);
    if (studio) {
      camera.fov = compact ? 51 : 36;
      if (preview) {
        const size = preview.userData.extent;
        const pixel =
          (2 * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
        const wide = Math.min(2.46, rect.width * pixel * studioDepth * 0.845);
        const height = compact
          ? pixel * studioDepth * rect.height * 0.69
          : 1.25;
        const scale = garage
          ? fitVehicle(preview.userData, pixel, rect.width, garage.height)
          : Math.min(wide / Math.max(size.z, size.x), height / size.y);
        preview.scale.setScalar(scale);
        shadow.position.y = 1.17 - size.y * scale * 0.5;
        const span = Math.max(size.x, size.z) * scale;
        shadow.scale.set(span * 0.49, span * 0.31, 1);
      } else {
        // The on-foot entry shares the same captions but uses the live
        // operator. Frame the full two-metre silhouette without scaling it.
        if (garage)
          camera.fov =
            (360 / Math.PI) *
            Math.atan(innerHeight / (actorDepth * garage.height));
        shadow.scale.set(0.6, 0.5, 1);
        shadow.position.y = 0;
      }
      base.position.y = shadow.position.y - 0.001;
    }
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = 1 - 2 * framing;
    if (garage) camera.projectionMatrix.elements[9] = 2 * garage.center - 1;
    else if (compact) {
      const head =
        (rect.y + rect.height * (studio ? 0.458 : 0.34)) / innerHeight;
      camera.projectionMatrix.elements[9] =
        2 * head -
        1 +
        (studio ? 0 : 0.18) * camera.projectionMatrix.elements[5];
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function pose(index, time, dt, background, map) {
    const t = time * 0.23;
    turn = damp(turn, target, dragging === null ? 13 : 31, dt);
    body.rotation.y = 2.446 + turn;
    hero.head.rotation.set(
      -0.055 + Math.sin(t * 7) * 0.017,
      0.434 + 0.148 * Math.sin(t * 1.79),
      -0.039,
    );
    hero.torso.rotation.set(
      -0.025 + 0.009 * Math.sin(t * 5),
      0.136 + 0.031 * Math.sin(t),
      -0.051,
    );
    hero.carrier.rotation.set(
      (index === 3 ? -0.699 : index === 4 ? -0.296 : -0.573) +
        0.015 * Math.cos(t * 6),
      index === 3 ? -0.169 : -0.247,
      -0.08,
    );
    select(index);
    zoom = damp(zoom, zoomTarget, 10, dt);
    camera.position.set(
      0.029 * Math.sin(t),
      1.395 + Math.cos(t) * 0.011 + zoom * 0.193,
      3.063 + Math.sin(t) * 0.038 - 1.17 * zoom,
    );
    camera.lookAt(0, 1.141 + zoom * 0.337, 0);
    if (studio) {
      if (preview) {
        tilt = damp(tilt, tiltTarget, 16, dt);
        table.rotation.x = tilt;
        const swept = preview.userData.swept;
        showcase.rotation.y = (swept ? 2.62 : grounded ? 2.352 : 1.399) + turn;
        shadow.rotation.z = showcase.rotation.y;
        shadow.visible = base.visible = grounded && Math.abs(tilt) < 0.053;
        camera.position.set(
          grounded ? 0 : 0.012,
          1.17 + preview.userData.lift,
          studioDepth - zoom * (grounded ? 1.14 : 1.57),
        );
        camera.lookAt(0, 1.17, 0);
      } else {
        const distance =
          innerWidth <= 720
            ? Math.max(3.87, (innerHeight / control.clientHeight) * 2.67)
            : actorDepth;
        camera.position.set(0.012, 1.29 + zoom * 0.22, distance - zoom * 2.18);
        camera.lookAt(0, 0.994 + zoom * 0.446, 0);
      }
    }
    const [x, y, z] = map.camera;
    background.position.set(
      x + Math.sin(t) * 0.36,
      y,
      z + Math.sin(t * 0.78) * 0.34,
    );
    background.lookAt(...map.look);
    background.fov = 42;
    background.updateProjectionMatrix();
  }
  function forecast(wet, environment, dusk = false) {
    scene.environment = environment;
    key.color.copy(srgb(dusk ? 0xffcb9e : wet ? 0xe0ebf2 : 0xffdfb1));
    key.intensity = dusk ? 2.12 : 2.42;
    fill.color.copy(srgb(dusk ? 0x84ade7 : 0xadcde6));
    edge.color.copy(srgb(dusk ? 0xff8f48 : wet ? 0xb9dcff : 0xffbe73));
    edge.intensity = dusk ? 5.8 : 3.48;
    rim.intensity = dusk ? 6 : wet ? 5.6 : 4.6;
  }
  return {
    body,
    scene,
    camera,
    key,
    pose,
    resize,
    reset,
    forecast,
    capture,
    display,
    configure,
    get studio() {
      return studio;
    },
  };
}

export function createTarget(scene, id) {
  const body = group(scene);
  const m = material(0x363b3c, 0.36, 0.62);
  for (const s of sides) {
    tube(body, s * 0.172, 0.326, 0, 0.047, 0.652, m);
    cube(body, s * 0.172, 0.082, 0, 0.14, 0.105, 0.52, m);
  }
  cube(body, 0, 0.092, 0, 0.658, 0.145, 0.19, m);
  const path = new T.Shape();
  for (const [i, [x, y]] of [
    [-0.27, 0.45],
    [0.27, 0.45],
    [0.328, 1.329],
    [0.19, 1.511],
    [0.15, 1.511],
    [0.188, 1.811],
    [0.108, 1.92],
    [-0.12, 1.92],
    [-0.188, 1.811],
    [-0.15, 1.511],
    [-0.19, 1.511],
    [-0.328, 1.329],
  ].entries()) {
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  const shell = new T.ExtrudeGeometry(path, {
    depth: 0.037,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.005,
    bevelSegments: 2,
  });
  const tex = canvasMap(512, 1024, (c) => {
    c.fillStyle = "#ded7b9";
    c.fillRect(0, 0, 512, 1024);
    for (const [y, r] of [
      [151, 101],
      [491, 189],
      [829, 152],
    ]) {
      for (let j = 4; j > 0; j--) {
        c.strokeStyle = "#282926";
        c.lineWidth = 8;
        c.fillStyle = j <= 1 ? "#cf4e20" : "#ded8bf";
        c.beginPath();
        c.arc(256, y, (j * r) / 4, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
  });
  tex.encoding = T.sRGBEncoding;
  const v = shell.attributes.position,
    uv = shell.attributes.uv;
  for (let i = 0; i < v.count; i++)
    uv.setXY(i, v.getX(i) / 0.75 + 0.5, (v.getY(i) - 0.438) / 1.5);
  const target = new T.Mesh(
    shell,
    new T.MeshStandardMaterial({ map: tex, roughness: 0.79 }),
  );
  const hinge = group(body, 0, 0.459, 0);
  target.position.y = -0.459;
  target.receiveShadow = target.castShadow = true;
  hinge.add(target);
  sign(body, "0" + (id + 1), 0, 0.284, -0.079, 0.21, 0.14, Math.PI);
  contact(body, 1.12, 0.96, 0.05);
  // Targets share the damage notifications with infantry, but do not carry effects.
  return { group: body, hinge };
}
