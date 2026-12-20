import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import "../vendor/three.min.js";
import { castPose, castingArm } from "../src/body-motion.js";

const T = globalThis.THREE;
// Use the shipped decoder: the character is quantized and both UV and colour
// channels use more than one representation across the material primitives.
globalThis.window = globalThis.self = globalThis;
await import("../vendor/meshopt_decoder.js");
await import("../vendor/GLTFLoader.js");
const { assemblePatrol, portraitKit } = await import("../src/field-rig.js");
const { fieldRole } = await import("../src/field-loadout.js");
const loader = new T.GLTFLoader().setMeshoptDecoder(globalThis.MeshoptDecoder);
async function decode(id) {
  const data = await readFile(
    new URL("../assets/models/" + id + ".glb", import.meta.url),
  );
  const bytes = data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  );
  const { scene } = await new Promise((resolve, reject) =>
    loader.parse(bytes, "", resolve, reject),
  );
  return scene;
}

test("issued accessories share the right joint, clear the visor and reset on weapon changes", async () => {
  const lead = await decode("lead");
  const head = lead.getObjectByName("head"),
    chest = lead.getObjectByName("chest");
  const base = new Set([...head.children, ...chest.children]);
  const select = portraitKit(lead);
  const items = [...head.children, ...chest.children].filter(
    (m) => !base.has(m),
  );
  assert.equal(items.length, 3, "one merged attachment per specialist role");
  function issued(gun, specialist) {
    select(fieldRole(gun, specialist));
    const active = items.filter((item) => item.visible);
    assert.ok(active.length <= 1, "no stale kit from a previous selection");
    return active[0];
  }
  const optics = issued("smg");
  assert.equal(optics.parent, head);
  assert.equal(issued("vx"), optics);
  assert.equal(issued("m12"), optics);
  const scrim = issued("dmr");
  assert.equal(scrim.parent, head);
  assert.equal(issued("s82"), scrim);
  assert.equal(scrim.material.userData.livery, "operator");
  const cells = issued("ar", true);
  assert.equal(cells.parent, chest);
  assert.equal(issued("rift"), cells);
  assert.equal(issued("ar"), undefined);
  assert.equal(issued("p17"), undefined);
  for (const item of items) {
    const g = item.geometry;
    assert.ok(g.index.count > 0 && g.index.count / 3 <= 1300);
    for (const attr of Object.values(g.attributes))
      assert.ok(attr.array.every(Number.isFinite));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (item === cells) {
        assert.ok(
          p.getX(i) < -0.03 && p.getZ(i) > 0.12,
          "on the back, opposite the radio",
        );
      } else if (p.getZ(i) < -0.11) {
        assert.ok(p.getY(i) > 0.237, "no overlap with the front of the visor");
      }
    }
  }
});

test("the three actual patrol weapons share one skeleton, with a detachable magazine at every level", async () => {
  const [body, patrol, launcher, dmr, smg] = await Promise.all(
    ["operator", "patrol", "rift", "s82", "vx"].map(decode),
  );
  const { template, joints } = assemblePatrol(body, patrol, launcher, {
    dmr,
    smg,
  });
  for (const name of ["carried", "magazine"]) {
    const sets = joints.filter((g) => g.name === name);
    assert.deepEqual(sets.map((g) => g.weapon).sort(), ["ar", "dmr", "smg"]);
    assert.ok(template.getObjectByName(name));
    for (const { weapon, levels } of sets)
      for (const geo of levels) {
        const bounds = new T.Box3(),
          v = new T.Vector3();
        for (const i of geo.index.array)
          bounds.expandByPoint(
            v.fromBufferAttribute(geo.attributes.position, i),
          );
        assert.ok(!bounds.isEmpty());
        if (name === "magazine") {
          assert.ok(bounds.min.y < -0.1 && bounds.max.y < 0.04, weapon);
          assert.ok(bounds.min.z > -0.19 && bounds.max.z < 0.06, weapon);
        } else if (weapon === "dmr") {
          assert.ok(bounds.min.z < -0.68 && bounds.max.y > 0.118);
        } else if (weapon === "smg")
          assert.ok(bounds.min.z > -0.395 && bounds.min.z < -0.318);
      }
  }
});
test("the actual patrol rig preserves all close triangles and articulates whole glove and magazine shells at each range", async () => {
  const [operator, patrol, rift] = await Promise.all(
    ["operator", "patrol", "rift"].map(decode),
  );
  let original = 0;
  operator.traverse((m) => {
    if (m.isMesh) original += m.geometry.index.count;
  });
  const { template, joints } = assemblePatrol(operator, patrol, rift);
  const counts = [0, 0, 0];
  for (const { name, levels } of joints) {
    const joint = template.getObjectByName(name);
    assert.ok(joint, name);
    for (const [level, g] of levels.entries()) {
      if (joint.visible) counts[level] += g.index.count;
      assert.ok(g.index.count > 0, name);
      const { position, finish, uv } = g.attributes;
      assert.ok(position.array.every(Number.isFinite), name);
      assert.ok(finish.array.every(Number.isFinite), name);
      assert.ok(
        uv.array.every((x) => Number.isFinite(x) && Math.abs(x) < 256),
        name,
      );
      if (name === "chest") {
        const strips = [new T.Box3(), new T.Box3()];
        for (const i of g.index.array) {
          if (finish.getX(i) !== 3 || position.getZ(i) <= 0) continue;
          const v = new T.Vector3().fromBufferAttribute(position, i);
          strips[v.y < 1.405 ? 0 : 1].expandByPoint(v);
        }
        for (const strip of strips) {
          const size = strip.getSize(new T.Vector3());
          assert.ok(
            size.x > 0.11 && size.y > 0.01,
            "backpack retains both team strips",
          );
        }
        assert.ok(strips[1].min.y > strips[0].max.y);
      }
      if (name === "forearm" || name === "magazine") {
        const bounds = new T.Box3(),
          v = new T.Vector3();
        for (const i of g.index.array)
          bounds.expandByPoint(v.fromBufferAttribute(position, i));
        if (name === "forearm") {
          assert.ok(
            bounds.min.z < -0.68 && bounds.max.z < -0.2,
            "glove and watch, not upper sleeve",
          );
          assert.ok(bounds.max.z > -0.38, "starts at elbow");
        } else {
          assert.ok(
            bounds.max.y < 0.024 && bounds.min.y < -0.186,
            "includes base plate",
          );
          assert.ok(
            bounds.min.z > -0.16 && bounds.max.z < 0.04,
            "no handguard or trigger",
          );
        }
      }
    }
  }
  assert.equal(counts[0], original);
  const count = (name) =>
    joints.find((j) => j.name === name).levels[0].index.count;
  assert.equal(count("castUpper") + count("castLower"), count("sleeveR"));
  assert.ok(counts[1] < counts[0] * 0.45 && counts[2] < counts[1] * 0.5);
  assert.equal(template.getObjectByName("forearm").parent.name, "elbowL");
  assert.equal(template.getObjectByName("magazine").parent.name, "carried");
  assert.equal(template.getObjectByName("launcher").visible, false);
  assert.equal(template.getObjectByName("uplink").visible, false);
  assert.equal(template.getObjectByName("canister").visible, false);
  const torso = new T.Group(),
    jack = new T.Group(),
    carrier = new T.Group(),
    arms = new T.Group();
  const right = template.getObjectByName("sleeveR");
  template.add(torso);
  torso.add(jack);
  jack.add(carrier);
  carrier.add(arms);
  arms.add(right);
  jack.position.y = -0.91;
  carrier.position.set(0, 1.44, -0.078);
  carrier.rotation.set(-0.71, 0.23, 0);
  arms.position.set(0, -1.44, 0.078);
  const casting = castingArm({ torso, carrier, arms, right });
  for (const duck of [0, 0.31, 0.49])
    for (const pitch of [-0.48, 0, 0.39]) {
      torso.position.y = 0.906 - duck;
      torso.rotation.x = -0.53 * duck;
      const bot = Object.freeze({
        x: 3,
        z: 3,
        yaw: Math.PI / 2,
        duck,
        screenCast: { x: -10, y: 0, z: 3, at: 2, pitch },
      });
      assert.equal(castPose(bot, 1.5), null);
      assert.equal(castPose(bot, 2.35), null);
      const shell = right.getObjectByName("canister");
      const hand = right.getObjectByName("castLower");
      const point = () =>
        hand.localToWorld(new T.Vector3(0.109, 1.357, -0.403));
      casting.apply(castPose(bot, 1.96));
      template.updateMatrixWorld(true);
      assert.ok(shell.visible && !right.visible);
      assert.ok(
        shell.getWorldPosition(new T.Vector3()).distanceTo(point()) < 0.03,
      );
      casting.apply(castPose(bot, 2));
      template.updateMatrixWorld(true);
      assert.equal(shell.visible, false);
      assert.ok(
        point().distanceTo(
          new T.Vector3(
            0,
            1.4 - duck + 0.65 * Math.sin(pitch),
            -0.65 * Math.cos(pitch),
          ),
        ) < 0.032,
        "release should coincide with the simulated canister",
      );
      casting.reset();
      assert.ok(right.visible && !hand.visible && !shell.visible);
      const ball = right.getObjectByName("fragmentation");
      casting.apply(
        castPose(
          { ...bot, screenCast: { ...bot.screenCast, kind: "frag" } },
          1.96,
        ),
      );
      template.updateMatrixWorld(true);
      assert.ok(ball.visible && !shell.visible);
      assert.ok(
        ball.getWorldPosition(new T.Vector3()).distanceTo(point()) < 0.03,
      );
      casting.reset();
      assert.ok(!ball.visible);
    }
});
