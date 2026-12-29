import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { MAPS } from "../src/maps.js";
import { box, distance } from "../src/core.js";
import {
  carries,
  newRound,
  tickRound,
  dropSignal,
  home,
} from "../src/modes.js";
import {
  cutoff,
  dialProgress,
  dropLabel,
  handoff,
  handoffTarget,
  inbound,
  passAge,
  interruptSignal,
  meeting,
  receiving,
  signalStep,
} from "../src/signal-run.js";
import { formSquads, wingGoal } from "../src/squads.js";
import { assignGoal, planHandoff } from "../src/tactics.js";
import {
  orderAt,
  orderedMarker,
  orderName,
  trackOrder,
} from "../src/orders.js";
import {
  missionTarget,
  signalReading,
  signalReport,
  highlights,
} from "../src/match-ui.js";
import { beginTrace, readTrace } from "../src/battle-trace.js";
import { stepStance } from "../src/gait.js";

function match(size = 6, map = MAPS.bellmarket) {
  return {
    ...newRound("signal", 1, size),
    time: 0,
    player: {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      sideKick: 0,
      recoil: 0,
      offsetX: 0,
      offsetZ: 0,
      eye: 1.6,
      grounded: true,
      dead: false,
    },
    bots: [],
    world: { points: [], obstacles: [], gates: [], fleet: [], map },
  };
}
function add(g, x, z, extra = {}) {
  const b = {
    id: g.bots.length,
    x,
    y: 0,
    z,
    duck: 0,
    alive: true,
    team: 1,
    yaw: 0,
    navTime: 4,
    ...extra,
  };
  g.bots.push(b);
  return b;
}
function run(g, ticks) {
  let event = null;
  for (let i = 0; i < ticks; i++) {
    g.time += FIXED_DT;
    event = tickRound(g, FIXED_DT);
    if (i < ticks - 1) assert.equal(event, null);
  }
  return event;
}
function hold(g, unit = g.player) {
  Object.assign(g.signal, {
    side: unit === g.player ? 1 : unit.team,
    carrier: unit,
    x: unit.x,
    z: unit.z,
  });
}
test("a pass changes custody, not score; delivering once credits the passer even after a down", () => {
  for (const down of [true, false]) {
    const g = match();
    const mate = add(g, 0, -3, {
      name: "ALPHA-01",
      coverTime: 1,
      coverDest: { kind: "support" },
    });
    assert.equal(run(g, 1).type, "pickup");
    assert.deepEqual(handoff(g), { taking: false, mate });
    assert.ok(passAge(g.signal, g.time) < 1e-6);
    assert.equal(carries(g, mate), true);
    assert.equal(g.signal.z, -3);
    assert.equal(mate.navTime, 0);
    assert.equal(mate.coverTime, 0);
    assert.equal(g.stats.score, 0);
    assert.equal(handoff(g), null);
    Object.assign(mate, home(1));
    Object.assign(g.player, { z: down ? 0 : 40, dead: down });
    assert.equal(run(g, 179), null);
    assert.equal(g.tickets.blue, 0);
    assert.match(signalReport(g)[0], /ALPHA-01/);
    assert.equal(run(g, 1).type, "delivery");
    assert.equal(g.stats.pickups, 1);
    assert.equal(g.stats.deliveries, 0);
    assert.equal(g.stats.assists, 1);
    assert.equal(g.stats.relayAssists, 1);
    assert.equal(g.stats.score, 120);
    assert.deepEqual(highlights(g), [[1, "接力助攻 / RELAY ASSISTS"]]);
    assert.equal(g.signal.relayed, false);
    assert.deepEqual(signalReport(g), ["接力送达 / RELAY +120", "blue"]);
    run(g, 600);
    assert.match(signalReport(g)[0], /FIRST TO 3/);
  }
});
test("taking back after 1.25 s erases the pass credit and leaves pickup statistics alone", () => {
  const g = match(),
    b = add(g, 0, -2.2);
  hold(g);
  handoff(g);
  run(g, 149);
  assert.equal(handoff(g), null);
  run(g, 1);
  assert.deepEqual(handoff(g), { taking: true, mate: b });
  assert.equal(g.signal.relayed, false);
  assert.equal(g.signal.carrier, g.player);
  assert.equal(g.stats.pickups, 0);
  Object.assign(g.player, home(1));
  run(g, 180);
  assert.equal(g.stats.deliveries, 1);
  assert.equal(g.stats.score, 450);
  assert.equal(g.stats.assists, 0);
});
test("only the visible teammate under the reticle can take the beacon; leaning cannot pass through a corner", () => {
  const g = match(),
    p = g.player;
  hold(g);
  const blocked = add(g, 0, -2);
  const target = add(g, 0.12, -3.39, { duck: 0.44 });
  add(g, 0, 1);
  add(g, 0, -3.51);
  add(g, 0, -2, { team: -1 });
  assert.equal(handoffTarget(g), blocked);
  blocked.alive = false;
  assert.equal(handoffTarget(g), target);
  p.pitch = 0.62;
  assert.equal(handoffTarget(g), null);
  p.pitch = 0;
  p.offsetX = 0.46;
  g.world.obstacles.push(box(0, -0.55, 0.24, 2, 0.2));
  assert.equal(handoff(g), null);
  assert.equal(g.signal.carrier, p);
  g.world.obstacles.length = 0;
  assert.equal(handoffTarget(g), target);
  target.y = 1.3;
  assert.equal(handoff(g), null);
  target.y = 0;
  p.offsetX = 0;
  p.yaw = Math.PI;
  assert.equal(handoffTarget(g), g.bots[2]);
});
test("rescue, insertion, evasion and the sync lock cannot be bypassed by a handoff", () => {
  const g = match();
  const b = add(g, 0, -2);
  hold(g);
  for (const key of [
    "vehicle",
    "para",
    "dead",
    "swimming",
    "rescuing",
    "slide",
    "meleeTime",
    "prepare",
    "dive",
    "vault",
  ]) {
    g.player[key] = true;
    assert.equal(handoffTarget(g), null, key);
    g.player[key] = false;
  }
  for (const key of [
    "passenger",
    "insertion",
    "assisting",
    "evade",
    "rampGoal",
    "screenCast",
  ]) {
    b[key] = {};
    assert.equal(handoffTarget(g), null, key);
    b[key] = null;
  }
  g.player.medic = b;
  assert.equal(handoff(g), null);
  g.player.medic = null;
  assert.equal(handoffTarget(g), b);
  g.player.z = 44;
  b.z = 42;
  assert.equal(handoff(g), null);
  hold(g, b);
  assert.equal(handoff(g), null);
  b.z = 40.8;
  g.signal.reconnect = 0.2;
  assert.equal(handoff(g), null);
  g.signal.reconnect = 0;
  assert.equal(handoff(g).taking, true);
});
test("a real opposing hit restarts the full sync after exactly 54 ticks, without burst stacking or farming", () => {
  const g = match();
  const foe = add(g, 0, -46, { team: -1 });
  hold(g, foe);
  const jam = (source = g.player) => interruptSignal(g, foe, source);
  assert.equal(jam(), null);
  run(g, 90);
  assert.equal(jam(null), null);
  assert.equal(jam({ team: -1 }), null);
  assert.equal(interruptSignal(g, g.player, foe), null);
  const stop = jam();
  assert.ok(Math.abs(stop.progress - 0.5) < 1e-9);
  assert.equal(stop.points, 50);
  assert.equal(g.signal.uplink, 0);
  assert.equal(dialProgress(g.signal), 0);
  run(g, 27);
  assert.ok(Math.abs(dialProgress(g.signal) - 0.5) < 1e-9);
  run(g, 26);
  assert.ok(g.signal.reconnect > 0);
  assert.equal(jam(), null);
  run(g, 1);
  assert.equal(g.signal.reconnect, 0);
  assert.equal(dialProgress(g.signal), 0);
  assert.equal(g.signal.uplink, 0);
  assert.equal(jam(), null);
  run(g, 179);
  assert.equal(jam().points, 0);
  assert.equal(g.stats.score, 50);
  assert.equal(g.stats.interrupts, 2);
  run(g, 233);
  assert.equal(g.tickets.red, 0);
  assert.equal(run(g, 1).team, -1);
  assert.equal(g.signal.credited, false);
});
test("only active uploads are vulnerable; an ally's stop does not take the player's bonus", () => {
  const g = match(),
    b = add(g, 0, -43, { team: -1 });
  hold(g, b);
  run(g, 100);
  b.z = -40;
  assert.equal(interruptSignal(g, b, g.player), null);
  run(g, 1);
  assert.equal(g.signal.uplink, 0);
  b.z = -44;
  run(g, 90);
  assert.equal(interruptSignal(g, b, { team: 1 }).points, 0);
  run(g, 55);
  assert.equal(interruptSignal(g, b, g.player).points, 50);
  assert.equal(g.stats.interrupts, 1);
  Object.assign(g.player, home(1));
  hold(g);
  run(g, 79);
  assert.equal(interruptSignal(g, g.player, b).personal, false);
  assert.equal(g.stats.interrupts, 1);
  assert.equal(g.stats.score, 50);
});
test("a dropped pass stays where it fell and resets after 18 s including the pickup lock", () => {
  const g = match(32);
  const b = add(g, 0, -2.4);
  Object.assign(g.signal, { westFirst: true, flank: -1 });
  hold(g);
  handoff(g);
  Object.assign(b, { x: 32, z: 12, alive: false });
  assert.equal(run(g, 1).type, "drop");
  assert.equal(g.signal.relayed, false);
  assert.equal(inbound(g.signal), false);
  assert.equal(g.signal.resetIn, 18);
  assert.equal(g.signal.x, 32);
  assert.equal(g.signal.z, 12);
  Object.assign(g.player, { x: 32, z: 12 });
  run(g, 78);
  assert.equal(g.signal.carrier, null);
  g.player.z = 68;
  assert.equal(run(g, 2160 - 78).type, "return");
  assert.equal(g.signal.x, 0);
  assert.equal(g.signal.z, 0);
  assert.equal(g.signal.westFirst, true);
  assert.equal(g.signal.flank, -1);
});
test("no pickups from a canopy or a seat, no pass credit after a drop and recovery", () => {
  const g = match(),
    b = add(g, 0, -2);
  hold(g);
  handoff(g);
  dropSignal(g, b);
  g.player.para = {};
  b.insertion = {};
  run(g, 79);
  assert.equal(g.signal.carrier, null);
  g.player.para = null;
  g.player.vehicle = true;
  b.insertion = null;
  b.passenger = {};
  run(g, 1);
  assert.equal(g.signal.carrier, null);
  b.passenger = null;
  assert.equal(run(g, 1).type, "pickup");
  b.z = 46;
  run(g, 180);
  assert.equal(g.stats.relayAssists, 0);
  assert.equal(g.stats.score, 0);
});
test("each map alternates wings after points one and three; a tied decider and close play stay central", () => {
  for (const map of Object.values(MAPS))
    for (const size of [6, 16, 32])
      for (const westFirst of [false, true]) {
        const g = match(size, map);
        g.signal.westFirst = westFirst;
        const sites = [];
        assert.equal(g.signal.x, 0);
        for (const side of [1, -1, -1, 1]) {
          const b = add(g, 0, 46 * side, { team: side });
          hold(g, b);
          const delivered = tickRound(g, 1.5);
          assert.equal(delivered.type, "delivery");
          assert.equal(inbound(g.signal), true);
          sites.push([g.signal.x, g.signal.z]);
          assert.equal(
            dropLabel(g.signal).split(" / ")[1],
            g.signal.x < 0 ? "WEST" : g.signal.x ? "EAST" : "MID",
          );
          Object.assign(g.player, { x: g.signal.x, z: g.signal.z });
          assert.equal(g.signal.delay, 5);
          tickRound(g, 5);
          assert.equal(g.signal.carrier, null);
          assert.equal(tickRound(g, FIXED_DT).type, "pickup");
        }
        const [east, west] = map.signalDrops.map((q) => [q.x, q.z]);
        assert.ok(east[0] > 30 && west[0] < -30);
        assert.deepEqual(
          sites,
          size === 6
            ? Array(4).fill([0, 0])
            : [
                westFirst ? west : east,
                [0, 0],
                westFirst ? east : west,
                [0, 0],
              ],
        );
        assert.deepEqual(g.tickets, { red: 2, blue: 2 });
        assert.equal(g.signal.westFirst, westFirst);
      }
});
test("compact scouts open on opposing wings, keep the same route through a turnover and cut in once", () => {
  for (const flank of [1, -1]) {
    const g = match();
    for (const team of [1, -1])
      add(g, flank * team * 43, team * 10, { team, role: 4, lives: 1 });
    formSquads(g, () => (flank === 1 ? 0.2 : 0.8));
    assert.equal(g.columns, null);
    assert.equal(g.signal.flank, flank);
    for (const b of g.bots) {
      const side = flank * b.team;
      assert.equal(wingGoal(g.signal, b).x, 29 * side);
      b.z = -12 * b.team;
      assert.equal(wingGoal(g.signal, b).x, 11 * side);
      b.z = 6 * b.team;
      assert.equal(wingGoal(g.signal, b).x, 11 * side);
    }
    hold(g);
    dropSignal(g, g.player);
    assert.equal(g.signal.flank, flank);
    assert.ok(g.bots.every((b) => !wingGoal(g.signal, b)));
  }
});
test("a volunteer runs just inside passing distance, lowers the rifle briefly and frees the slot on expiry", () => {
  for (const size of [6, 16, 32]) {
    const g = match(size);
    hold(g);
    const b = add(g, -1, 6),
      spare = add(g, 1, 9);
    planHandoff(g);
    assert.ok(receiving(g, b));
    assert.ok(!receiving(g, spare));
    assert.ok(meeting(g, b));
    const at = assignGoal(g, b);
    assert.ok(at.x < 0 && at.z > 2.8 && distance(at, g.player) < 3.5);
    b.target = { x: 0, z: 19 };
    for (let i = 0; i < 60; i++)
      stepStance(b, FIXED_DT, false, false, meeting(g, b));
    assert.ok(b.stance.engagement < 0.01 && b.stance.offering > 0.99);
    b.target.z = 7;
    assert.equal(meeting(g, b), false);
    g.time = 2.5;
    planHandoff(g);
    assert.equal(g.signal.receiver, null);
    for (let i = 0; i < 60; i++) stepStance(b, FIXED_DT);
    assert.ok(b.stance.offering < 0.01 && b.stance.engagement > 0.99);
    g.time = 3;
    planHandoff(g);
    assert.equal(g.signal.receiver, null);
  }
});
test("no hand signal through a wall; a live order, medic call or suppressive volley takes priority", () => {
  const g = match();
  const ordered = add(g, 0, 4),
    medic = add(g, 0, 5),
    busy = add(g, 0, 4),
    free = add(g, 0, 6);
  g.world.obstacles = [box(0, 2, 5, 3, 0.4)];
  hold(g);
  planHandoff(g);
  assert.equal(meeting(g, ordered), false);
  g.world.obstacles = [];
  g.order = orderAt(g, "guard");
  g.player.medic = medic;
  g.coverFire = { shooters: [{ id: busy.id }] };
  planHandoff(g);
  assert.ok(meeting(g, free));
  assert.equal(receiving(g, ordered), false);
  free.underFire = 1;
  planHandoff(g);
  assert.equal(g.signal.receiver, null);
});
test("cutoff follows the advertised route, switches immediately on a turnover and never points past red", () => {
  const g = match(16),
    b = add(g, 24, -14, { team: -1 });
  hold(g, b);
  const o = (g.order = orderAt(g, "task"));
  assert.equal(orderName(o), "截击 / CUTOFF");
  assert.equal(orderedMarker(g, o), null);
  assert.equal(missionTarget(g), o);
  assert.ok(Math.abs(distance(o, b) - 16) < 1e-8);
  assert.ok(Math.abs(distance(o, home(-1)) - 24) < 1e-8);
  assert.deepEqual(cutoff({ ...g.signal, z: -44, x: 0 }, 16), home(-1));
  dropSignal(g, b);
  assert.ok(trackOrder(g, FIXED_DT));
  assert.equal(o.cutoff, false);
  assert.equal(orderedMarker(g, o), "Link");
  assert.equal(missionTarget(g), g.signal);
  assert.ok(distance(o, b) < 1e-8);
  assert.equal(orderName(o), "任务 / OBJECTIVE");
});
test("the HUD counts to the near ring edge and distinguishes a jam, a drop and a recovery", () => {
  const g = match(),
    b = add(g, 0, -22, { team: -1 });
  hold(g, b);
  assert.match(signalReading(g)[0], /RED 19 m/);
  b.z = -46;
  run(g, 90);
  assert.match(signalReading(g)[0], /50%/);
  interruptSignal(g, b, g.player);
  assert.equal(signalReading(g)[2], "lost");
  dropSignal(g, b);
  assert.match(signalReading(g)[0], /18 s/);
  assert.match(signalReading(g)[1], /RECOVER/);
  tickRound(g, 0.65);
  run(g, 1);
  run(g, 180);
  assert.match(signalReading(g)[0], /MID 5 s/);
  assert.match(signalReading(g)[1], /DROP/);
});
test("a relay winner is recorded at the receiver, not at a fictitious next drop", () => {
  const g = match(32);
  g.tickets.blue = 2;
  const b = add(g, 0, -2);
  hold(g);
  const trace = beginTrace(g);
  handoff(g);
  b.z = 46;
  run(g, 90);
  trace.sample(g);
  assert.ok(Math.abs(readTrace(trace, g.time).frame.signal.work - 0.5) < 1e-8);
  const win = run(g, 90);
  assert.equal(win.winner, 1);
  g.outcome = win;
  trace.finish(g);
  const e = trace.events.find((e) => e.label.includes("RELAY"));
  assert.equal(e.z, 46);
  assert.equal(e.detail, "+120");
  assert.equal(e.cue, "objective");
  const f = readTrace(trace, e.time).frame;
  assert.equal(f.relayAssists, 1);
  assert.equal(f.blue, 3);
  assert.equal(f.signal, null);
});

test("a last run can switch hands in overtime without losing the tie or paying twice", () => {
  const g = match(16);
  g.tickets = { blue: 1, red: 2 };
  g.remaining = FIXED_DT;
  g.player.z = 34;
  g.player.yaw = Math.PI;
  const b = add(g, 0, 37);
  hold(g);
  assert.equal(run(g, 1).type, "overtime");
  assert.ok(handoff(g));
  b.z = 44;
  assert.equal(run(g, 180).type, "delivery");
  assert.deepEqual(g.tickets, { blue: 2, red: 2 });
  assert.equal(g.stats.relayAssists, 1);
  assert.equal(g.stats.score, 120);
  assert.equal(g.signal.x, 0);
  run(g, 600);
  g.player.z = 0;
  assert.equal(run(g, 1).type, "pickup");
  g.player.z = 45;
  assert.equal(run(g, 180).winner, 1);
  assert.equal(g.stats.deliveries, 1);
  assert.equal(g.stats.score, 570);
});

test("a task becomes a real escort after a pass and a return order on taking back", () => {
  const g = match(16);
  const b = add(g, 0, -3);
  hold(g);
  const order = (g.order = orderAt(g, "task"));
  assert.equal(orderedMarker(g, order), "Home");
  assert.equal(order.z, 46);
  assert.ok(handoff(g));
  assert.ok(trackOrder(g, FIXED_DT));
  assert.equal(orderedMarker(g, order), "Link");
  assert.equal(order.z, b.z);
  run(g, 150);
  assert.ok(handoff(g).taking);
  assert.ok(trackOrder(g, FIXED_DT));
  assert.equal(orderedMarker(g, order), "Home");
  assert.equal(order.z, 46);
});
