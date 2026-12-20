import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { FIXED_DT } from "../src/config.js";
import { profile, startLoad, loadPhase, loadStep } from "../src/gunplay.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { handlingView, offAxis, receiverDip, EXCHANGE } = await import(
  "../src/handling-view.js"
);
const { feedTray, scopeWindow } = await import("../src/armory-view.js");
const detachable = [0, 1, 3, 4];

function fixture(slot) {
  const root = new T.Group(),
    left = new T.Group(),
    mag = new T.Group();
  const pistol = slot === 4,
    cell = slot === 5;
  const home = cell
    ? new T.Vector3(0, -0.052, -0.104)
    : new T.Vector3(0, pistol ? -0.156 : -0.051, pistol ? 0.065 : -0.077);
  const feed = cell
    ? { tray: new T.Group(), round: new T.Group() }
    : feedTray(mag, slot);
  const model = { mag, home, feed };
  root.add(left, mag);
  const motion = handlingView();
  function frame(reload, charged = false, switching = 0, dt = FIXED_DT) {
    motion.begin(root, left, switching);
    root.position.set(
      pistol ? 0.121 : 0.169,
      pistol ? -0.162 : slot === 3 ? -0.221 : -0.194,
      [-0.466, -0.447, -0.462, -0.5, -0.49, -0.48][slot],
    );
    root.rotation.set(0.046, 0.109, 0.018);
    left.position.set(
      0,
      pistol ? -0.037 : 0,
      [-0.296, -0.223, -0.282, -0.317, -0.008, -0.288][slot],
    );
    left.rotation.set(0, 0, 0);
    const action = motion.update(
      root,
      left,
      model,
      slot,
      reload,
      switching,
      charged,
      dt,
    );
    root.updateMatrixWorld(true);
    return action;
  }
  function contact() {
    return mag.matrixWorld.clone().invert().multiply(left.matrixWorld);
  }
  return { frame, contact, root, left, mag, home, feed: model.feed };
}

function same(a, b) {
  assert.ok(a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-8));
}

test("the support hand stays locked to all four magazines until the seat beat", () => {
  for (const slot of detachable) {
    const f = fixture(slot),
      weapon = profile(slot);
    const p = {
      weapon: slot,
      inventory: { [slot]: { mag: 0, reserve: 30 } },
      reloadTime: 0,
    };
    assert.ok(startLoad(p, weapon));
    f.frame(0);
    const ready = f.left.matrixWorld.clone();
    const neutral = f.root.matrix.clone();
    let socket,
      seated = false;
    while (p.reloadTime > 0) {
      const event = loadStep(p, weapon, FIXED_DT);
      const t = loadPhase(p);
      const action = f.frame(t);
      if (f.mag.position.distanceTo(f.home) > 1e-6) {
        socket ??= f.contact();
        same(f.contact(), socket);
        assert.equal(action.open, 0);
      }
      if (event === "seat") {
        assert.ok(socket && t >= 0.72);
        same(f.contact(), socket);
        assert.ok(f.mag.position.equals(f.home));
        assert.equal(f.feed.tray.visible, false);
        seated = true;
      }
    }
    assert.ok(seated);
    same(f.left.matrixWorld, ready);
    same(f.root.matrix, neutral);
  }
});

test("exchange happens below the frame; the full magazine arcs in and aligns before seating", () => {
  const camera = new T.PerspectiveCamera(59, 16 / 9, 0.012, 6);
  for (const slot of detachable) {
    const f = fixture(slot);
    f.frame(0.341);
    assert.ok(f.feed.tray.visible && !f.feed.round.visible);
    const outgoing = f.mag.getWorldPosition(new T.Vector3());
    f.frame(0.459);
    const tray = new T.Box3().setFromObject(f.feed.tray);
    for (const z of [tray.min.z, tray.max.z])
      assert.ok(new T.Vector3(0, tray.max.y, z).project(camera).y < -1);
    f.frame(0.578);
    assert.ok(f.feed.tray.visible && f.feed.round.visible);
    assert.ok(f.mag.getWorldPosition(new T.Vector3()).x < outgoing.x - 0.06);
    assert.ok(f.mag.rotation.x > 0.2 && f.mag.rotation.z > 0.25);
    f.frame(0.666);
    assert.ok(f.mag.position.y < f.home.y);
    assert.equal(f.mag.quaternion.w, 1);
    assert.equal(f.mag.position.x, f.home.x);
    f.frame(0.341, true);
    assert.ok(f.feed.round.visible);
  }
});

test("RIFT clears the aircraft, carries one rigid cell and seats on the 72% cue", () => {
  const f = fixture(5),
    w = profile(5);
  const p = {
    weapon: 5,
    inventory: { 5: { mag: 0, reserve: 2 } },
    reloadTime: 0,
  };
  f.frame(0);
  const ready = f.root.matrix.clone();
  const coil = new T.Vector3();
  assert.ok(startLoad(p, w));
  assert.equal(p.reloadSpan, 2.6);
  let joint,
    seated = false,
    incoming = false,
    outgoing = false;
  while (p.reloadTime > 0) {
    const event = loadStep(p, w, FIXED_DT);
    const t = loadPhase(p);
    f.frame(t);
    // The authored ring is 93 mm in radius. Project its centre onto
    // the view plane and leave at least 5% screen height clear beyond it.
    coil.set(0, 0.012, -0.397).applyMatrix4(f.root.matrixWorld);
    const clearance = Math.hypot(coil.x, coil.y) - 0.093;
    assert.ok(
      clearance / (-2 * coil.z * Math.tan((59 * Math.PI) / 360)) > 0.05,
    );
    if (f.feed.tray.visible) {
      joint ??= f.contact();
      same(f.contact(), joint);
      if (t < 0.45) outgoing ||= !f.feed.round.visible;
      if (t > 0.47) incoming ||= f.feed.round.visible;
      if (t < 0.309 || t > 0.65) {
        assert.equal(f.mag.position.x, 0);
        assert.equal(f.mag.position.z, f.home.z);
      }
    }
    if (event === "seat") {
      assert.ok(joint && t >= 0.72 && f.mag.position.equals(f.home));
      assert.equal(f.feed.tray.visible, false);
      assert.equal(p.inventory[5].mag, 0);
      same(f.contact(), joint);
      seated = true;
    }
  }
  assert.ok(incoming && outgoing && seated);
  assert.deepEqual(p.inventory[5], { mag: 1, reserve: 1 });
  same(f.root.matrix, ready);
});

test("the RIFT sight drops out of the reticle before its side post crosses on auto-reload", () => {
  for (let i = 2; i <= 6; i++) {
    const ads = Math.exp(-19 * i * FIXED_DT);
    const y =
      -0.194 + 0.056 * ads - receiverDip(5, ads, 0, 0, (i * FIXED_DT) / 2.6);
    assert.ok(y + 0.181 < -0.003);
    assert.equal(receiverDip(5, ads, 0, 0), 0);
  }
});

test("cancelling a partial load does not detach the hand or hold the firing pose past lockout", () => {
  for (const slot of detachable)
    for (const stop of [0.317, 0.443, 0.511, 0.65, 0.81]) {
      const f = fixture(slot);
      f.frame(0);
      const ready = f.left.matrixWorld.clone();
      f.frame(0.28, true);
      const socket = f.contact();
      f.frame(stop, true);
      for (let tick = 0; tick < 11; tick++) {
        f.frame(0, true, 0, 0.005);
        if (f.mag.position.distanceTo(f.home) > 1e-6) same(f.contact(), socket);
      }
      assert.ok(f.mag.position.equals(f.home));
      same(f.left.matrixWorld, ready);
    }
});

test("a switch carries the actual aiming pose, supports quick reselection and finishes at rest", () => {
  const f = fixture(0);
  f.frame(0);
  const ready = f.root.matrix.clone();
  f.root.position.set(0, -0.112, -0.411);
  f.root.rotation.set(0, 0, 0);
  f.root.updateMatrix();
  const aim = f.root.matrix.clone();
  f.frame(0, true, 1);
  same(f.root.matrix, aim);
  f.frame(0, true, EXCHANGE * 0.66);
  const partial = f.root.matrix.clone();
  f.frame(0, true, 1);
  same(f.root.matrix, partial);
  f.frame(0, true, EXCHANGE);
  assert.ok(f.root.position.y < -0.4);
  f.frame(0, true, 0);
  same(f.root.matrix, ready);
});

test("the dot enters both reflex apertures before illumination, including the slowest raise", () => {
  // The physical bezels leave 37 and 31 mm on either side of the axis.
  for (const [slot, halfWidth] of [0.037, 0.031].entries()) {
    for (let build = 0; build < 4; build++) {
      const { aimSpeed } = profile(slot, build);
      let x = 0.169;
      for (let tick = 0; tick < 60; tick++) {
        const ads = 1 - Math.exp(-tick * FIXED_DT * aimSpeed);
        const offset = 0.169 * (1 - ads) * offAxis(slot, ads);
        assert.ok(offset <= x);
        if (ads > 0.6) assert.ok(offset < halfWidth - 0.01);
        if (ads > 0.84) assert.equal(offset, 0);
        x = offset;
      }
    }
  }
  assert.equal(offAxis(5, 0.6), 1); // no reflex hood on RIFT
});

test("an aimed M12 or P-17 keeps the front post just below the shot through recoil", () => {
  for (const [slot, y, tip, front, gain] of [
    [2, 0.058, 0.0535, -0.556, 0.64],
    [4, 0.063, 0.0605, -0.15, 0.94],
  ]) {
    for (const kick of [0, 0.02, 0.04, 0.066, 0.08]) {
      const pitch = kick * gain;
      const post = new T.Vector3(0, tip, front).applyEuler(
        new T.Euler(pitch, 0, kick * 0.11),
      );
      post.y -= y + receiverDip(slot, 1, kick, pitch);
      assert.ok(post.y < -0.002 && post.y > -0.005);
      assert.equal(receiverDip(slot, 0, kick, pitch), kick * 0.023);
    }
  }
});

test("the S-82 depth window matches the HUD at handoff and leaves with the outgoing scope", () => {
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
  ]) {
    const camera = new T.PerspectiveCamera(59, width / height, 0.012, 6);
    const root = new T.Group();
    const ocular = scopeWindow(root, 0.119);
    const [iris, shade] = root.children;
    root.position.set(0, -0.119, -ocular.depth(camera));
    ocular.update(true);
    root.updateMatrixWorld(true);
    assert.ok(iris.visible && shade.visible);
    assert.equal(iris.material.colorWrite, false);
    assert.ok(iris.material.depthWrite && iris.renderOrder < 0);
    const centre = iris.getWorldPosition(new T.Vector3()).project(camera);
    assert.ok(Math.hypot(centre.x, centre.y) < 1e-9);
    const rim = new T.Vector3(0, iris.geometry.parameters.radius, 0)
      .applyMatrix4(iris.matrixWorld)
      .project(camera);
    assert.ok(Math.abs(rim.y * height - 0.81 * Math.min(width, height)) < 0.01);
    ocular.update(false);
    assert.ok(!iris.visible && !shade.visible);
    // A switch resets ADS before stowing the gun. Keep the view clear
    // until the physical optic actually moves out of the line of sight.
    ocular.update(true);
    assert.equal(iris.scale.x, 1);
    root.position.x = 0.068;
    ocular.update(true);
    assert.ok(iris.scale.x > 0 && iris.scale.x < 1);
    root.position.x = 0.169;
    ocular.update(true);
    assert.ok(!iris.visible && !shade.visible);
  }
});
