import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import "../vendor/three.min.js";
import { supportArm, reloadPose } from "../src/body-motion.js";
import { stepStance, posture } from "../src/gait.js";

const T = globalThis.THREE;
globalThis.window = globalThis.self = globalThis;
await import("../vendor/meshopt_decoder.js");
await import("../vendor/GLTFLoader.js");
const { assemblePatrol } = await import("../src/field-rig.js");
const loader = new T.GLTFLoader().setMeshoptDecoder(globalThis.MeshoptDecoder);

async function decode(id) {
  const data = await readFile(
    new URL("../assets/models/" + id + ".glb", import.meta.url),
  );
  const bytes = data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  );
  return new Promise((resolve, reject) =>
    loader.parse(bytes, "", ({ scene }) => resolve(scene), reject),
  );
}

const [body, patrol, rifle, smg, dmr] = await Promise.all(
  ["operator", "patrol", "rift", "vx", "s82"].map(decode),
);
const { template, joints } = assemblePatrol(body, patrol, rifle, { smg, dmr });

test("the folded director retains both IFF strips at distance and a hidden default socket", () => {
  template.updateMatrixWorld(true);
  for (const name of ["relayPack", "uplink"]) {
    assert.equal(template.getObjectByName(name).visible, false);
    const { levels } = joints.find((j) => j.name === name);
    assert.equal(levels.length, 3);
    assert.ok(levels[2].index.count < levels[0].index.count / 2);
    for (const shape of levels) {
      const { position: p, finish } = shape.attributes;
      assert.ok(p.array.every(Number.isFinite));
      if (name === "uplink") {
        assert.ok(
          [...shape.index.array].some(
            (i) => finish.getX(i) === 5 && p.getY(i) > 0.05,
          ),
          "display survives reduction",
        );
      } else {
        const strips = [new T.Box3(), new T.Box3()];
        const pack = template.getObjectByName(name);
        for (const i of shape.index.array) {
          const point = new T.Vector3().fromBufferAttribute(p, i);
          if (finish.getX(i) === 3)
            strips[Number(point.y > 0.087)].expandByPoint(point);
          const world = pack.localToWorld(point);
          assert.ok(
            world.z > 0.24 && world.y > 1 && world.y < 1.62,
            "no loose geometry at the feet or above the helmet",
          );
        }
        for (const strip of strips)
          assert.ok(
            strip.max.x - strip.min.x > 0.12 &&
              strip.max.y - strip.min.y > 0.011,
          );
        assert.ok(strips[0].max.y < strips[1].min.y);
      }
    }
  }
});

function supportRig() {
  const rig = template.clone();
  const left = rig.getObjectByName("sleeveL"),
    wrist = left.getObjectByName("elbowL"),
    forearm = left.getObjectByName("forearm");
  const uplink = rig.getObjectByName("uplink"),
    magazine = rig.getObjectByName("magazine");
  const elbow = new T.Group(),
    carrier = new T.Group(),
    arms = new T.Group();
  rig.add(carrier);
  carrier.position.set(0, 1.44, -0.078);
  carrier.add(arms);
  arms.position.copy(carrier.position).negate();
  arms.add(elbow, uplink, rig.getObjectByName("carried"));
  elbow.position.set(-0.218, 1.442, -0.078);
  elbow.add(left);
  left.position.copy(elbow.position).negate();
  const solver = supportArm({ elbow, wrist, magazine, uplink });
  return { rig, carrier, wrist, forearm, solver, uplink, magazine };
}

test("the hand follows the different centres of the three issued magazines", () => {
  const { rig, forearm, solver, magazine } = supportRig();
  for (const { weapon, levels } of joints.filter(
    (j) => j.name === "magazine",
  )) {
    for (const time of [0.49, 0.88, 1.12, 1.52]) {
      solver.apply(reloadPose(2.4 - time, 1, weapon), 0, 0, time);
      rig.updateMatrixWorld(true);
      const centre = new T.Box3(),
        v = new T.Vector3(),
        g = levels[0];
      for (const i of g.index.array)
        centre.expandByPoint(
          magazine.localToWorld(
            v.fromBufferAttribute(g.attributes.position, i),
          ),
        );
      const palm = forearm.localToWorld(new T.Vector3(0.077, 1.417, -0.676));
      assert.ok(centre.getCenter(v).distanceTo(palm) < 0.002, weapon);
    }
  }
});

test("real left sleeve keeps the relay in the glove, clears the kneeling leg and blends back to the magazine", () => {
  const { rig, carrier, wrist, forearm, solver, uplink, magazine } =
    supportRig();
  const bot = { yaw: 0, moving: false, duck: 0 };
  const dt = 1 / 120;
  let previous;
  let keyed = 0;
  for (let i = 0; i < 266; i++) {
    const time = i * dt;
    bot.operating = i >= 12 && i < 180;
    const h = stepStance(bot, dt);
    bot.duck +=
      (Number(bot.operating) * 0.49 - bot.duck) * (1 - Math.exp(-10 * dt));
    const pose = posture(h, bot.duck);
    const working = T.MathUtils.smoothstep(h.working, 0, 1);
    // At engagement the magazine has just reached the chest pocket.
    // It used to jump straight from there back into the gun in one tick.
    const load = reloadPose(1.5 - time, 1 - working);
    carrier.position.y = 1.44 - bot.duck;
    carrier.rotation.set(
      -0.218 - 0.51 * working,
      -0.355 * working,
      0.204 * working,
    );
    solver.apply(
      load,
      0,
      working,
      time,
      bot.operating ? (i - 12) / 168 : undefined,
    );
    rig.updateMatrixWorld(true);
    const palm = forearm.localToWorld(new T.Vector3(0.077, 1.417, -0.676));
    if (previous)
      assert.ok(
        palm.distanceTo(previous) < 0.08,
        "no pop on an interrupted reload",
      );
    previous = palm;
    if (uplink.visible) {
      keyed++;
      const held = uplink.getWorldPosition(new T.Vector3());
      assert.ok(held.distanceTo(palm) < 1e-6);
      const top = uplink.localToWorld(new T.Vector3(0, 0.15, 0));
      const fingers = forearm.localToWorld(new T.Vector3(0.077, 1.417, -0.826));
      assert.ok(top.distanceTo(fingers) < 1e-6, "no twist through the fingers");
      if (pose.brace > 0.98)
        assert.ok(wrist.getWorldPosition(new T.Vector3()).x < -0.32);
    }
  }
  assert.ok(keyed > 130);
  assert.equal(uplink.visible, false);
  solver.reset();
  assert.equal(magazine.position.length(), 0);
  assert.equal(wrist.quaternion.angleTo(new T.Quaternion()), 0);
});
