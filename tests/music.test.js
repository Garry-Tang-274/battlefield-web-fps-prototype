import test from "node:test";
import assert from "node:assert/strict";
import { newRound, setupPoints, tickRound } from "../src/modes.js";
import { POINTS } from "../src/config.js";
import { assaultPoints } from "../src/theatre.js";
import { Score, CueDirector, scoreCue } from "../src/music.js";

function match(mode = "breakthrough", attack = 1, size = 32) {
  const points =
    size > 6
      ? assaultPoints({ points: POINTS })
      : POINTS.map((q) => ({ ...q }));
  const g = {
    ...newRound(mode, attack, size),
    time: 0,
    phase: "active",
    world: { points },
    player: { x: 90, z: 90, y: 0, dead: false },
    bots: [],
  };
  setupPoints(g, points);
  return g;
}
function tick(g, director, dt) {
  g.time += dt;
  const event = tickRound(g, dt);
  if (event && "winner" in event) {
    g.phase = "ended";
    g.outcome = event;
  }
  return director.next(g);
}

test("menu, range, deployment, contact, flight and respawns do not score themselves", () => {
  assert.equal(scoreCue({ phase: "menu" }), "silence");
  for (const mode of [
    "training",
    "challenge",
    "breakthrough",
    "conquest",
    "skirmish",
    "signal",
  ]) {
    const g = match(mode);
    const director = new CueDirector();
    assert.equal(director.next(g), "silence");
    g.time = 12;
    g.player.lastShot = g.player.lastDamage = g.time;
    g.world.points[0].contested = true;
    assert.equal(director.next(g), null);
    g.player.ride = { altitude: 48 };
    assert.equal(scoreCue(g), "silence");
    g.player.dead = true;
    assert.equal(director.next(g), null);
    if (g.signal) {
      Object.assign(g.signal, { carrier: g.player, side: 1, z: 40 });
      assert.equal(scoreCue(g), "silence");
    }
    g.player.dead = false;
    assert.equal(director.next(g), null);
  }
});

test("a broken two-flag hold answers once, from the player's side", () => {
  for (const side of [1, -1]) {
    const g = match("breakthrough", side);
    const director = new CueDirector();
    assert.equal(director.next(g), "silence");
    const [a, b] = g.world.points;
    for (const q of [a, b]) q.owner = q.progress = side;
    assert.equal(tick(g, director, 0.25), null);
    assert.equal(tick(g, director, 2.75), null);
    assert.equal(tick(g, director, 0.25), null);
    assert.equal(tick(g, director, 4), side > 0 ? "surge" : "alarm");
    assert.equal(tick(g, director, 1), null);
    // The other team neutralises one post, before the 12 s hold can finish.
    b.progress = side * 0.01;
    g.bots.push({ ...b, team: -side, alive: true });
    assert.equal(tick(g, director, 0.25), side > 0 ? "setback" : "relief");
    g.bots.length = 0;
    // Oscillation around the decisive threshold isn't another music cue.
    b.owner = b.progress = side;
    assert.equal(tick(g, director, 0.25), null);
    assert.equal(tick(g, director, 4), null);
    b.owner = b.progress = 0;
    assert.equal(tick(g, director, 0.25), null);
    assert.equal(tick(g, director, 29), null);
    b.owner = b.progress = side;
    assert.equal(tick(g, director, 0.25), null);
    assert.equal(tick(g, director, 7), side > 0 ? "surge" : "alarm");
  }
});

test("a sector transition isn't a failed attack, and a restart re-arms the score", () => {
  for (const side of [1, -1]) {
    const director = new CueDirector();
    const g = match("breakthrough", side);
    for (const q of g.world.points.slice(0, 2)) q.owner = q.progress = side;
    director.next(g);
    tick(g, director, 0.25);
    assert.equal(tick(g, director, 7), side > 0 ? "surge" : "alarm");
    assert.equal(tick(g, director, 5), side > 0 ? null : "setback");
    assert.equal(g.stage, 1);
    assert.equal(director.next(g), null);
    Object.assign(g, match());
    assert.equal(director.next(g), "silence");
    g.front.hold = 7;
    assert.equal(director.next(g), "surge");
  }
});

test("three successive lines shorten the wait and save the full theme for the finish", () => {
  for (const side of [1, -1]) {
    const g = match("breakthrough", side);
    const director = new CueDirector();
    director.next(g);
    for (const [stage, seconds, cue] of [
      [0, 7, side > 0 ? "surge" : "alarm"],
      [1, 5, "crosscurrent"],
      [2, 3, side > 0 ? "rise" : "danger"],
    ]) {
      tick(g, director, 31);
      for (const q of g.world.points
        .filter((p) => p.band === stage)
        .slice(0, 2))
        q.owner = q.progress = side;
      tick(g, director, 0.25);
      assert.equal(tick(g, director, seconds - 0.5), null);
      assert.equal(tick(g, director, 0.5), cue);
      tick(g, director, 12 - seconds);
    }
  }
});

test("a credible push can fail even before the first-line theme enters", () => {
  const g = match();
  const director = new CueDirector();
  director.next(g);
  g.front.hold = 4;
  assert.equal(director.next(g), null);
  g.front.hold = 0;
  assert.equal(director.next(g), "setback");
});

test("compact sectors have distinct build-up and loss thresholds", () => {
  const g = match("breakthrough", 1, 6);
  const director = new CueDirector();
  const a = g.world.points[0];
  g.bots.push({ ...a, team: 1, alive: true });
  director.next(g);
  assert.equal(tick(g, director, 7), "rise");
  g.bots[0].team = -1;
  assert.equal(tick(g, director, 1), null);
  assert.equal(tick(g, director, 2.5), "setback");
});

test("a last-run beacon can be intercepted, not every pickup cues music", () => {
  const g = match("signal");
  const director = new CueDirector();
  g.tickets.blue = g.goal - 1;
  Object.assign(g.signal, { carrier: g.player, side: 1, z: 0 });
  assert.equal(director.next(g), "silence");
  g.signal.z = 20;
  assert.equal(director.next(g), "rise");
  g.signal.z = 18;
  assert.equal(director.next(g), null);
  g.signal.side = 0;
  g.signal.carrier = null;
  assert.equal(director.next(g), "setback");
});

test("closing scores, countdown and overtime fire on the edge, not on every poll", () => {
  for (const mode of ["conquest", "skirmish", "signal", "challenge"]) {
    const g = match(mode);
    const director = new CueDirector();
    assert.equal(director.next(g), "silence");
    if (mode === "conquest") g.tickets.red = 4;
    if (mode === "skirmish") g.tickets.blue = g.goal - 2;
    if (mode === "signal") g.overtime = true;
    if (mode === "challenge") g.remaining = 8;
    assert.equal(
      director.next(g),
      ["signal", "challenge"].includes(mode) ? "danger" : "rise",
    );
    for (let i = 1; i < 180; i++) {
      g.time += 0.25;
      assert.equal(director.next(g), null);
    }
  }
});

test("results override the build-up just once and a draw never plays a win", () => {
  for (const winner of [1, -1, 0]) {
    const director = new CueDirector();
    const g = match("skirmish");
    g.tickets.red = g.goal - 1;
    assert.equal(director.next(g), "danger");
    g.phase = "ended";
    g.outcome = { winner };
    assert.equal(
      director.next(g),
      winner > 0 ? "arrival" : winner < 0 ? "adrift" : "silence",
    );
    assert.equal(director.next(g), null);
    g.phase = "menu";
    assert.equal(director.next(g), "silence");
    assert.equal(director.next(g), null);
  }
});

test("preview is opt-in, non-looping and a late onended cannot silence its replacement", () => {
  const sources = [];
  const param = {
    cancelScheduledValues() {},
    setTargetAtTime() {},
    setValueAtTime() {},
    linearRampToValueAtTime() {},
  };
  const node = () => ({ connect() {}, disconnect() {} });
  const ctx = {
    currentTime: 0,
    createGain: () => ({ ...node(), gain: param }),
    createBufferSource() {
      const source = {
        ...node(),
        start() {},
        stop() {
          this.stopped = true;
        },
      };
      sources.push(source);
      return source;
    },
  };
  const music = new Score();
  music.connect(ctx, node());
  music.tracks = new Map();
  music.status = "ready";
  music.volume(0.6);
  music.follow({ phase: "menu" });
  assert.equal(sources.length, 0);
  music.start();
  assert.equal(music.state.cue, "preview");
  assert.ok(!sources[0].loop);
  const g = match();
  music.follow(g);
  assert.equal(music.state.cue, "silence");
  assert.ok(sources[0].stopped);
  g.paused = true;
  g.front.hold = 7;
  music.follow(g);
  assert.equal(music.state.cue, "silence");
  g.paused = false;
  music.follow(g);
  assert.equal(music.state.cue, "surge");
  g.front.hold = 0;
  music.follow(g);
  sources[1].onended();
  assert.equal(music.state.cue, "setback");
  sources[2].onended();
  assert.equal(music.state.cue, "silence");
  assert.equal(music.state.status, "ready");
  music.volume(0);
  g.phase = "ended";
  g.outcome = { winner: 1 };
  music.follow(g);
  music.volume(0.6);
  music.follow(g);
  assert.equal(sources.length, 3);
});

test("deploying during a slow preview download does not start menu music on the ground", async (t) => {
  const music = new Score();
  const { promise, resolve } = Promise.withResolvers();
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    arrayBuffer: () => promise,
  }));
  music.volume(0.6);
  music.connect(
    {
      currentTime: 0,
      createGain: () => ({ gain: {}, connect() {} }),
      decodeAudioData: async (data) => data,
    },
    {},
  );
  music.start();
  assert.equal(music.state.status, "loading");
  music.follow(match());
  resolve(new ArrayBuffer(8));
  await new Promise((done) => setImmediate(done));
  assert.equal(music.state.status, "ready");
  assert.equal(music.state.cue, "silence");
  assert.equal(music.voice, null);
});
