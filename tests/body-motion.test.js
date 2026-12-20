import test from "node:test";
import assert from "node:assert/strict";
import { box, indexWalls } from "../src/core.js";
import "../vendor/three.min.js";
import {
  collapse,
  fieldAction,
  impulses,
  insertionPose,
  reaction,
  reloadPose,
  soldierDetail,
  supportArm,
  supportElbow,
  suspendedArms,
  turnRate,
} from "../src/body-motion.js";

const pose = Object.freeze({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  health: 0,
  lastDamage: 6,
});

test("impact directions use the actor's local frame, not the viewer", () => {
  for (const [x, z] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ]) {
    const hit = reaction(pose, { x, z }, 73, false, []);
    assert.deepEqual([hit.roll, hit.pitch], [x ? -x : 0, z ? -z : 0]);
    const rotated = reaction(
      { ...pose, yaw: Math.PI / 2 },
      { x, z },
      73,
      true,
      [],
    );
    assert.deepEqual([rotated.roll, rotated.pitch], [z, x ? -x : 0]);
  }
});

test("a wall redirects the fall, not the initial flinch", () => {
  const wall = box(0, 0.92, 1, 2, 0.14);
  const walls = indexWalls([wall]);
  const hit = reaction(pose, { x: -0.15, z: -3 }, 73, false, walls);
  assert.ok(hit.back > 0.95);
  assert.equal(hit.roll, 1);
  assert.equal(hit.pitch, 0);
  wall.disabled = true;
  assert.equal(reaction(pose, { x: 0, z: -3 }, 73, false, walls).pitch, 1);
  const brief = reaction({ ...pose, health: 72 }, null, 28, false, walls);
  assert.equal(brief.pitch, undefined);
  assert.equal(brief.at, 6);
  assert.ok(Number.isFinite(brief.back + brief.side + brief.force));
});

test("hip lag stays bounded and crosses the yaw seam without a kick", () => {
  const a = Math.PI - 0.001;
  assert.ok(turnRate(-a, a, 1 / 60) > 0);
  assert.ok(turnRate(-a, a, 1 / 60) < 0.03);
  assert.equal(turnRate(a, null, 1 / 60), 0);
  assert.equal(turnRate(a, 0, 0), 0);
  assert.equal(turnRate(-1.91, 0, 1 / 60), -1);
});

test("magnification restores clothing detail and each transition has a dead band", () => {
  assert.equal(soldierDetail(15 ** 2, 74, 2), 0);
  assert.equal(soldierDetail(19 ** 2, 74, 0), 0);
  assert.equal(soldierDetail(19 ** 2, 74, 1), 1);
  assert.equal(soldierDetail(46 ** 2, 74, 1), 1);
  assert.equal(soldierDetail(46 ** 2, 74, 2), 2);
  assert.equal(soldierDetail(53 ** 2, 74, 0), 2);
  assert.equal(soldierDetail(46 ** 2, 28, 2), 0);
});

test("the gun settles after the flash; a head impact leads and a body impact follows", () => {
  const body = Object.freeze({ at: 2, force: 0.9 });
  const quick = impulses(2.043, 2, { ...body, head: true });
  const lag = impulses(2.043, 2, body);
  assert.ok(quick.head > 0.3 && lag.head < 0.04);
  assert.equal(quick.body, lag.body);
  assert.ok(impulses(2.07, 2, body).kick > 0);
  assert.ok(impulses(2.14, 2, body).kick < 0);
  assert.ok(impulses(2.225, 2, body).body < 0);
  assert.deepEqual(impulses(2.5, 2, body), {
    kick: 0,
    body: 0,
    head: 0,
    dip: 0,
  });
  assert.deepEqual(impulses(1, 2, body), impulses(1, -20, null));
});

test("pressure does not override the actual task; taking shelter or evading cancels the panel pose", () => {
  const bot = Object.freeze({
    operating: true,
    underFire: 2,
    pressure: 0.9,
    coverTime: 1,
    coverDest: { kind: "shelter" },
  });
  assert.deepEqual(fieldAction(bot), {
    operate: false,
    rushing: true,
    pressure: 1,
  });
  assert.ok(fieldAction({ ...bot, coverTime: 0 }).operate);
  assert.ok(!fieldAction({ ...bot, coverTime: 0, evade: {} }).operate);
  assert.equal(
    fieldAction({ coverTime: 1, coverDest: { kind: "support" } }).pressure,
    0,
  );
  assert.ok(
    fieldAction({ moving: true, coverTime: 1, coverDest: { kind: "bound" } })
      .rushing,
  );
});

test("squad mates extend their legs, absorb contact and release the harness on the game clock", () => {
  const high = Object.freeze({
    id: 1,
    insertion: {},
    canopyHeight: 12,
    canopyAge: 1,
  });
  const low = { ...high, canopyHeight: 0 };
  const grounded = { ...low, insertion: null, touchdownAt: 4 };
  assert.equal(insertionPose({}, 1), null);
  assert.equal(insertionPose(high, 1).float, 1);
  assert.equal(insertionPose(low, 4).float, 0);
  assert.deepEqual(insertionPose(low, 4), insertionPose(grounded, 4));
  const impact = insertionPose(grounded, 4.11);
  assert.ok(impact.sink > 0.3 && impact.hold < 1 && impact.hold > 0.5);
  assert.equal(insertionPose(grounded, 4.3).hold, 0);
  assert.equal(insertionPose(grounded, 4.43), null);
});

function operator() {
  const T = globalThis.THREE;
  function node(parent, x = 0, y = 0, z = 0) {
    const obj = new T.Group();
    if (parent) parent.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  const rig = node(null, 35, 12, -71),
    torso = node(rig, 0, 0.824),
    jack = node(torso, 0, -0.91),
    head = node(jack),
    carrier = node(jack, 0, 1.44, -0.078),
    arms = node(carrier, 0, -1.44, 0.078),
    elbow = node(arms, -0.218, 1.442, -0.078),
    left = node(elbow, 0.218, -1.442, 0.078),
    right = node(arms),
    carried = node(arms, 0.096, 1.426, -0.459);
  const wrist = node(left, ...supportElbow),
    forearm = node(wrist, ...supportElbow.map((v) => -v));
  const magazine = node(carried),
    uplink = node(arms);
  rig.rotation.y = 2.46;
  rig.updateMatrixWorld();
  return {
    rig,
    torso,
    head,
    carrier,
    elbow,
    left,
    right,
    carried,
    wrist,
    forearm,
    magazine,
    uplink,
  };
}

test("an entire reload keeps the palm on the magazine, then returns to the foregrip without drift", () => {
  const T = globalThis.THREE,
    body = operator(),
    solver = supportArm(body);
  const frame = body.right.parent;
  const local = (part, ...p) =>
    frame.worldToLocal(part.localToWorld(new T.Vector3(...p)));
  const palm = () => local(body.forearm, 0.077, 1.417, -0.676);
  const start = palm();
  let last = start,
    previous;
  for (let ms = 0; ms <= 2400; ms += 5) {
    const pose = Object.freeze(reloadPose(2.4 - ms / 1000));
    solver.apply(pose, 0, 0, 4 + ms / 1000);
    body.rig.updateMatrixWorld(true);
    const p = palm(),
      bend = local(body.left, ...supportElbow);
    assert.ok(p.distanceTo(last) < 0.02, `hand snap at ${ms} ms`);
    if (previous)
      assert.ok(bend.distanceTo(previous) < 0.024, `elbow snap at ${ms} ms`);
    if (ms >= 450 && ms <= 1740) {
      const mag = local(body.magazine, -0.005, -0.103, -0.062);
      assert.ok(p.distanceTo(mag) < 1e-8, `lost grip at ${ms} ms`);
    }
    if (ms === 1100) {
      assert.ok(p.y < 1.09 && p.z > -0.42);
      assert.ok(bend.y < 1.35);
    }
    last = p;
    previous = bend;
  }
  assert.ok(last.distanceTo(start) < 1e-8);
  assert.equal(body.magazine.position.length(), 0);
  assert.deepEqual(reloadPose(0), reloadPose(2.4));
  assert.deepEqual(reloadPose(-0.01), reloadPose(0));
  solver.apply(reloadPose(0), 1, 0, 4);
  body.rig.updateMatrixWorld(true);
  const low = palm();
  solver.apply(reloadPose(0), 0, 1, 4);
  body.rig.updateMatrixWorld(true);
  assert.ok(body.uplink.visible);
  assert.ok(palm().distanceTo(body.uplink.position) < 1e-8);
  assert.ok(palm().distanceTo(low) > 0.5);
  solver.reset();
  assert.equal(body.uplink.visible, false);
  body.rig.updateMatrixWorld(true);
  assert.ok(palm().distanceTo(start) < 1e-8);
});

test("the ramp exit counter-swings, spreads out and transfers the load after gripping both lines", () => {
  for (const side of [-1, 1]) {
    const bot = Object.freeze({ id: 2, insertion: { side }, canopyHeight: 15 });
    const sample = (canopyAge) => insertionPose({ ...bot, canopyAge }, 23);
    const start = sample(-0.62),
      step = sample(-0.47),
      spread = sample(-0.29),
      opening = sample(0);
    assert.equal(start.exit.side, side);
    assert.ok(start.sink > step.sink + 0.1);
    assert.equal(step.exit.push, 1);
    assert.ok(spread.pitch < -0.8 && spread.exit.spread === 1);
    assert.equal(opening.exit.grab, 1);
    assert.ok(opening.exit.swing < opening.exit.load && opening.exit.load < 1);
    assert.deepEqual(
      sample(0.38),
      insertionPose({ ...bot, insertion: {}, canopyAge: 0.38 }, 0),
    );
    const body = operator(),
      straps = suspendedArms(body);
    const { rig, left, right, torso } = body;
    const point = (arm, ...coords) =>
      rig.worldToLocal(
        arm.localToWorld(new globalThis.THREE.Vector3(...coords)),
      );
    let previous;
    for (let ms = -620; ms <= 240; ms += 5) {
      const stage = sample(ms / 1000);
      torso.position.y = 0.906 - stage.sink;
      straps.apply(stage);
      rig.updateMatrixWorld(true);
      const points = [
        point(left, 0.077, 1.417, -0.676),
        point(right, 0.109, 1.357, -0.403),
        point(left, -0.242, 1.192, -0.301),
        point(right, 0.328, 1.183, -0.178),
      ];
      if (ms === -470) assert.ok(side * (points[1].z - points[0].z) > 0.4);
      if (ms === -290) assert.ok(points[1].x - points[0].x > 1.3);
      if (ms >= 0) {
        for (const p of points.slice(0, 2)) {
          const u = (p.y - 1.47) / 0.87;
          assert.ok(Math.abs(Math.abs(p.x) - 0.47 - 0.21 * u) < 1e-8);
          assert.ok(Math.abs(p.z + 0.07 + 0.4 * u) < 1e-8);
        }
      }
      if (previous)
        for (const [i, p] of points.entries())
          assert.ok(p.distanceTo(previous[i]) < 0.064, `jump at ${ms} ms`);
      previous = points;
    }
    straps.reset();
  }
});

test("both palms meet the forward lines after torso roll, and resetting restores the ordinary arm pivots", () => {
  const T = globalThis.THREE;
  const body = operator();
  const { rig, left, right, carried } = body;
  const arms = right.parent;
  const parts = [left, right, carried];
  const before = parts.map((m) => m.matrix.clone());
  const straps = suspendedArms(body);
  for (const canopyBank of [-1, 0, 1]) {
    for (const canopyDive of [-1, 0, 1]) {
      const state = Object.freeze({
        id: 2,
        insertion: {},
        canopyAge: 1.45,
        canopyHeight: 13,
        canopyBank,
        canopyDive,
      });
      straps.apply(insertionPose(state, 1));
      rig.updateMatrixWorld(true);
      for (const [arm, side, palm] of [
        [left, -1, [0.077, 1.417, -0.676]],
        [right, 1, [0.109, 1.357, -0.403]],
      ]) {
        const target = rig.worldToLocal(
          arm.localToWorld(new T.Vector3(...palm)),
        );
        const u = (target.y - 1.47) / 0.87;
        const line = new T.Vector3(
          side * (0.47 + 0.21 * u),
          1.47 + 0.87 * u,
          -0.07 - 0.4 * u,
        );
        assert.ok(u > 0 && u < 1 && target.distanceTo(line) < 1e-8);
        const shoulder = new T.Vector3(side * 0.218, 1.442, -0.078);
        assert.ok(
          arm
            .localToWorld(shoulder.clone())
            .distanceTo(arms.localToWorld(shoulder)) < 1e-8,
        );
      }
    }
  }
  straps.reset();
  rig.updateMatrixWorld(true);
  for (const [i, part] of parts.entries()) {
    assert.equal(part.matrixAutoUpdate, true);
    assert.ok(part.matrix.equals(before[i]));
  }
});

test("a fall starts at the last live pose and keeps its trajectory when detail changes", () => {
  const part = () => new globalThis.THREE.Object3D();
  const rig = () => ({
    torso: part(),
    head: part(),
    carrier: part(),
    legs: [0, 1].map(() => ({ upper: part(), lower: part(), foot: part() })),
  });
  const near = rig(),
    far = rig(),
    shadow = part();
  near.elbow = part();
  near.torso.position.y = 0.73;
  near.torso.rotation.set(-0.27, 0.18, -0.14);
  near.legs[1].upper.rotation.x = 0.51;
  const down = collapse(near, { roll: 1, pitch: 0 }, 3);
  down(near, 0, shadow);
  assert.equal(near.torso.position.y, 0.73);
  assert.equal(near.legs[1].upper.rotation.x, 0.51);
  down(near, 0.32, shadow);
  down(far, 0.32, shadow);
  assert.ok(near.torso.rotation.equals(far.torso.rotation));
  assert.ok(near.legs[0].foot.position.equals(far.legs[0].foot.position));
  down(far, 1.35, shadow);
  assert.ok(far.torso.position.y < 0.32 && shadow.scale.x > 1.7);
  const resting = far.torso.rotation.clone();
  // A helper arrives, then lets go. Sampling aid must not destroy the
  // captured trajectory or leave an upright torso after cancellation.
  near.torso.position.y = 0.416;
  down(near, 1.35, shadow, 1);
  assert.equal(near.torso.position.y, 0.416);
  assert.equal(shadow.scale.x, 1);
  down(near, 1.35, shadow);
  assert.ok(near.torso.rotation.equals(resting));
});
