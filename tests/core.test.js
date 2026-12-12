import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  moveCircle,
  moveScout,
  yieldToPlayer,
  circleFree,
  rayBox,
  raySphere,
  castWorld,
  lineOfSight,
  transferAmmo,
  damageAtRange,
  updateCapture,
  ticketDrain,
  createNav,
  damp,
  rng,
  terrainHeight,
  surfaceHeight,
} from "../src/core.js";
import { WEAPONS, FIXED_DT } from "../src/config.js";

test("high-speed movement cannot tunnel through thin cover", () => {
  const wall = box(0, 0, 0.25, 3, 12),
    p = { x: -8, z: 0 };
  moveCircle(p, 25, 0, 0.4, [wall]);
  assert.ok(p.x < -0.52);
  assert.ok(circleFree(p.x, p.z, 0.4, [wall]));
});
test("cover collision slides instead of stopping both axes", () => {
  const p = { x: -2, z: -3 };
  moveCircle(p, 5, 4, 0.4, [box(0, 0, 1, 3, 20)]);
  assert.ok(p.x < -0.89);
  assert.ok(p.z > 0.9);
});
test("crouch height fits under a lintel while standing is blocked", () => {
  const lintel = box(0, 0, 4, 1, 1, 1.5);
  assert.equal(circleFree(0, 0, 0.4, [lintel], 0, 1.2), true);
  assert.equal(circleFree(0, 0, 0.4, [lintel], 0, 1.85), false);
});
test("disabled cover no longer obstructs movement or bullets", () => {
  const b = box(0, 0, 1, 2, 1, 0, { disabled: true });
  assert.equal(circleFree(0, 0, 0.4, [b]), true);
  assert.equal(
    castWorld({ x: 0, y: 1, z: 5 }, { x: 0, y: 0, z: -1 }, [b], 10),
    null,
  );
});
test("rays choose the near face and report a usable bounce normal", () => {
  const b = box(0, 0, 2, 3, 2);
  const h = rayBox({ x: 0, y: 1, z: 5 }, { x: 0, y: 0, z: -1 }, b, 10);
  assert.equal(h.distance, 4);
  assert.deepEqual(h.normal, { x: 0, y: 0, z: 1 });
  assert.equal(
    rayBox({ x: 4, y: 1, z: 5 }, { x: 0, y: 0, z: -1 }, b, 10),
    null,
  );
  assert.equal(
    rayBox({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, b, 10).distance,
    0,
  );
});
test("swept props contact a wall or ground before a point ray", () => {
  const wall = box(0, 0, 2, 3, 2);
  const start = { x: 1.06, y: 2, z: 5 },
    forward = { x: 0, y: 0, z: -1 };
  assert.equal(castWorld(start, forward, [wall], 6), null);
  const hit = castWorld(start, forward, [wall], 6, 0.11);
  assert.equal(hit.collider, wall);
  assert.ok(Math.abs(hit.distance - 3.89) < 1e-8);
  assert.equal(wall.maxZ, 1);
  assert.equal(
    castWorld(start, { x: 0, y: -1, z: 0 }, [], 4, 0.11).distance,
    1.89,
  );
});
test("closest wall wins regardless of collider array order", () => {
  const near = box(0, 2, 2, 3, 1),
    far = box(0, -2, 2, 3, 1);
  const h = castWorld(
    { x: 0, y: 1, z: 10 },
    { x: 0, y: 0, z: -1 },
    [far, near],
    20,
  );
  assert.equal(h.collider, near);
  assert.equal(h.distance, 7.5);
});
test("walls prevent enemy line of sight; a doorway remains open", () => {
  const a = { x: 0, y: 1.5, z: 5 },
    b = { x: 0, y: 1.5, z: -5 };
  assert.equal(lineOfSight(a, b, [box(0, 0, 6, 3, 1)]), false);
  assert.equal(
    lineOfSight(a, b, [box(-3, 0, 2, 3, 1), box(3, 0, 2, 3, 1)]),
    true,
  );
});
test("ground intersections are bounded to the ray segment", () => {
  assert.equal(
    castWorld({ x: 0, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, [], 3).distance,
    2,
  );
  assert.equal(
    castWorld({ x: 0, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, [], 1),
    null,
  );
});
test("head and body spheres only register in front of the ray", () => {
  const c = { x: 0, y: 1.7, z: -10 },
    o = { x: 0, y: 1.7, z: 0 },
    d = { x: 0, y: 0, z: -1 };
  assert.ok(Math.abs(raySphere(o, d, c, 0.23, 20) - 9.77) < 1e-5);
  assert.equal(raySphere(o, { x: 0, y: 0, z: 1 }, c, 0.23, 20), null);
  assert.equal(raySphere(o, d, c, 0.23, 5), null);
});
test("each weapon reload conserves ammunition, including partial reserves", () => {
  for (const w of WEAPONS)
    for (const reserve of [0, 3, w.reserve])
      for (const mag of [0, w.mag - 1, w.mag]) {
        const result = transferAmmo(mag, reserve, w.mag);
        assert.equal(result.mag + result.reserve, mag + reserve);
        assert.ok(result.mag <= w.mag);
        assert.ok(result.reserve >= 0);
      }
});
test("weapon damage falls with range and head multipliers stay distinct", () => {
  for (const w of WEAPONS) {
    assert.equal(damageAtRange(w, 1), w.damage);
    assert.ok(damageAtRange(w, w.range) < w.damage);
    assert.ok(damageAtRange(w, w.range + 100) >= w.damage * 0.399);
    assert.equal(damageAtRange(w, 1, true), w.damage * w.head);
  }
  assert.equal(WEAPONS.filter((w) => w.auto).length, 2);
  assert.equal(WEAPONS[2].pellets, 9);
});
test("neutral objective takes nine seconds for one player to capture", () => {
  const p = { owner: 0, progress: 0 };
  for (let i = 0; i < 1081; i++) updateCapture(p, 1, 0, FIXED_DT);
  assert.equal(p.owner, 1);
  assert.equal(p.progress, 1);
});
test("a contested point freezes, then must neutralize before flipping", () => {
  const p = { owner: -1, progress: -1 };
  updateCapture(p, 2, 1, 20);
  assert.equal(p.progress, -1);
  assert.equal(p.contested, true);
  updateCapture(p, 1, 0, 9.01);
  assert.equal(p.owner, 0);
  updateCapture(p, 1, 0, 9);
  assert.equal(p.owner, 1);
});
test("empty objectives do not capture themselves or reset their progress", () => {
  const p = { owner: 0, progress: 0.5 };
  updateCapture(p, 0, 0, 200);
  assert.equal(p.owner, 0);
  assert.equal(p.progress, 0.5);
});
test("only the losing side bleeds tickets; equal holdings do not drain", () => {
  assert.deepEqual(ticketDrain(2, 1), { blue: 0, red: 1 });
  assert.deepEqual(ticketDrain(0, 3), { blue: 3, red: 0 });
  assert.deepEqual(ticketDrain(1, 1), { blue: 0, red: 0 });
});
test("A* walks around a solid obstacle and all waypoints are collision-free", () => {
  const wall = box(0, 0, 3, 3, 15),
    nav = createNav([wall], 24, 2),
    start = { x: -12, z: 0 },
    end = { x: 12, z: 0 },
    path = nav.path(start, end);
  assert.ok(path.length > 12);
  assert.ok(path.some((p) => Math.abs(p.z) > 8));
  for (const p of path) assert.ok(circleFree(p.x, p.z, 0.6, [wall]));
  assert.ok(Math.hypot(path.at(-1).x - end.x, path.at(-1).z - end.z) < 2);
});
test("paths cannot pass through a thin post between two open cells", () => {
  const post = box(0, 0, 0.32, 3, 0.32),
    nav = createNav([post], 9, 3);
  const from = { x: 0, z: 4.5 },
    to = { x: 0, z: -4.5 };
  // Put an obstacle exactly between nodes, not at a node centre.
  const narrow = box(0, 1.5, 0.32, 2, 0.32);
  const routes = createNav([narrow], 9, 3);
  assert.equal(nav.cells[3 * nav.n + 3], 0);
  assert.equal(routes.cells[3 * routes.n + 3], 1);
  assert.equal(routes.cells[4 * routes.n + 3], 1);
  for (const path of [routes.path(from, to), routes.route(from, to)]) {
    assert.ok(path.some((p) => Math.abs(p.x) > 1));
    let at = from;
    for (const next of path) {
      for (let i = 0; i < 100; i++) {
        assert.ok(
          circleFree(
            at.x + ((next.x - at.x) * i) / 100,
            at.z + ((next.z - at.z) * i) / 100,
            0.43,
            [narrow],
          ),
        );
      }
      at = next;
    }
  }
});
test("a parked vehicle diverts a route without getting baked into the static grid", () => {
  const nav = createNav([], 16, 2),
    vehicle = box(0, 0, 2.7, 2.15, 4.5);
  const from = { x: 0, z: 10 },
    to = { x: 0, z: -10 };
  assert.ok(nav.route(from, to, vehicle).some((p) => Math.abs(p.x) >= 2));
  vehicle.disabled = true;
  assert.deepEqual(nav.route(from, to, vehicle), [to]);
});
test("breaking and restoring cover reopens exactly the affected lanes", () => {
  const cover = box(0, 0, 6, 1.1, 0.45),
    gate = box(0, 3, 7, 1.1, 0.45);
  const nav = createNav([cover, gate], 12, 2);
  const from = { x: 0, z: 8 },
    to = { x: 0, z: -6 };
  for (const b of [cover, gate, cover, gate]) {
    b.disabled = !b.disabled;
    nav.refresh(b);
    const fresh = createNav([cover, gate], 12, 2);
    assert.deepEqual(nav.cells, fresh.cells);
    for (const [a, c] of [
      [from, to],
      [to, from],
    ]) {
      assert.deepEqual(nav.path(a, c), fresh.path(a, c));
      assert.equal(
        nav.route(a, c).length === 1,
        !!(cover.disabled && gate.disabled),
      );
    }
  }
});
test("scout clears a narrow lane lengthwise but not sideways", () => {
  const walls = [box(-1.65, 0, 0.4, 3, 10), box(1.65, 0, 0.4, 3, 10)];
  const p = { x: 0, z: 0, yaw: 0 };
  moveScout(p, 0, -2, 0, walls);
  assert.ok(Math.abs(p.z + 2) < 1e-10);
  moveScout(p, 0, 0, Math.PI / 2, walls);
  assert.ok(p.yaw < 0.2);
  const rail = box(0, -6, 10, 1, 0.1);
  const hit = moveScout(p, 0, -12, 0, [...walls, rail]);
  assert.equal(hit.hitZ, rail);
  assert.ok(p.z >= -3.71);
  rail.disabled = true;
  moveScout(p, 0, -6, 0, [...walls, rail]);
  assert.ok(p.z < -9);
});
test("stationary bots clear an approaching or reversing scout before contact", () => {
  for (const speed of [19, -7]) {
    const scout = { yaw: Math.PI / 2, speed };
    const player = { x: Math.sign(speed) * 16, z: 0, vehicle: true };
    const bot = { id: 2, x: 0, z: 0 };
    for (let n = 0; n < (120 * 20) / Math.abs(speed); n++) {
      player.x -= speed * FIXED_DT;
      const oldZ = bot.z;
      yieldToPlayer(bot, player, scout, [], FIXED_DT);
      assert.ok(Math.abs(bot.z - oldZ) <= 4.31 * FIXED_DT);
      if (Math.abs(player.x) <= 2.68) assert.ok(Math.abs(bot.z) >= 1.74);
    }
  }
});
test("yielding respects walls and resolves side contact without a moving route", () => {
  const scout = { yaw: 0, speed: 0 },
    p = { x: 0, z: 0, vehicle: true };
  const bot = { id: 1, x: 1.65, z: 1 };
  yieldToPlayer(bot, p, scout, [], FIXED_DT);
  assert.ok(Math.abs(bot.x - 1.74) < 1e-8);
  const post = box(2.24, 1, 0.12, 4, 1);
  scout.speed = -6;
  for (let n = 0; n < 20; n++) yieldToPlayer(bot, p, scout, [post], FIXED_DT);
  assert.ok(circleFree(bot.x, bot.z, 0.43, [post]));
  assert.ok(bot.x < 2);
});
test("navigation rejects a completely blocked arena", () => {
  const nav = createNav([box(0, 0, 100, 3, 100)], 12, 2);
  assert.deepEqual(nav.path({ x: 0, z: 0 }, { x: 8, z: 8 }), []);
});
test("smoothing is consistent across frame rates", () => {
  let a = 0,
    b = 0;
  for (let i = 0; i < 30; i++) a = damp(a, 1, 10, 1 / 30);
  for (let i = 0; i < 120; i++) b = damp(b, 1, 10, 1 / 120);
  assert.ok(Math.abs(a - b) < 1e-10);
});
test("procedural layout random source is reproducible", () => {
  const a = rng(42),
    b = rng(42);
  for (let i = 0; i < 50; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});
test("decks support actors, decals and swept objects at the same elevation", () => {
  const p = { x: 38, y: 2, z: 28 };
  assert.equal(terrainHeight(p.x, p.z), 0);
  assert.equal(surfaceHeight(p.x, p.z), 0.124);
  const h = castWorld(p, { x: 0, y: -1, z: 0 }, [], 2, 0.11, surfaceHeight);
  assert.ok(Math.abs(h.distance - (2 - 0.124 - 0.11)) < 1e-9);
  assert.equal(surfaceHeight(-65, 44), 0.046);
  assert.equal(surfaceHeight(0, 68), 0);
});
test("playable corners remain above the sea", () => {
  for (const x of [-83, 0, 83])
    for (const z of [-83, 0, 83]) assert.ok(terrainHeight(x, z) > -1.8);
});
