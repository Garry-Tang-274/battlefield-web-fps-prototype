import test from "node:test";
import assert from "node:assert/strict";
import { newRound, setupPoints, tickRound } from "../src/modes.js";
import { POINTS } from "../src/config.js";
import { assaultPoints } from "../src/theatre.js";
import { startBlackout } from "../src/blackout.js";
import { FLIGHT_TIME, damageLink } from "../src/broadside.js";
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

test("blackout scores a real breach countdown, not a single terminal or the ordinary hold", () => {
  for (const attack of [1, -1]) {
    const g = match("breakthrough", attack);
    const d = new CueDirector();
    g.blackout = { armed: 1, critical: null };
    g.front.hold = 11;
    assert.equal(d.next(g), "silence");
    g.blackout.armed = 2;
    g.blackout.critical = 17;
    assert.equal(d.next(g), null);
    g.blackout.critical = null;
    assert.equal(d.next(g), null);
    for (const [stage, left, hit] of [
      [0, 5.4, attack > 0 ? "surge" : "alarm"],
      [1, 7.15, "crosscurrent"],
      [2, 9.15, attack > 0 ? "rise" : "danger"],
    ]) {
      g.stage = stage;
      g.time += 1;
      g.blackout.critical = 17;
      assert.equal(d.next(g), null);
      g.time += 31;
      g.blackout.critical = left + 0.11;
      assert.equal(d.next(g), null);
      g.blackout.critical = left - 0.08;
      assert.equal(d.next(g), hit);
      assert.equal(d.next(g), null);
      g.blackout.critical = null;
      g.time += 2;
      assert.equal(d.next(g), attack > 0 ? "setback" : "relief");
      g.blackout.critical = left - 0.11;
      assert.equal(d.next(g), null);
      g.blackout.critical = null;
      assert.equal(d.next(g), null);
    }
  }
});

test("blackout: a completed sector only answers a lost defence, with the result taking priority", () => {
  for (const attack of [1, -1]) {
    const g = match("breakthrough", attack);
    const d = new CueDirector();
    startBlackout(g);
    assert.equal(d.next(g), "silence");
    for (let stage = 0; stage < 3; stage++) {
      assert.equal(g.stage, stage);
      const [first, second] = g.world.points.filter((q) => q.band === stage);
      Object.assign(first.panel, { state: "armed", left: 11 });
      assert.equal(tick(g, d, 1), null);
      assert.equal(g.blackout.critical, null);
      Object.assign(second.panel, { state: "armed", left: 18 });
      assert.equal(
        tick(g, d, 10),
        stage === 2 ? (attack > 0 ? "rise" : "danger") : null,
      );
      assert.equal(first.panel.state, "off");
      assert.equal(g.blackout.critical, 8);
      const short =
        stage === 0 ? (attack > 0 ? "surge" : "alarm") : "crosscurrent";
      assert.equal(tick(g, d, 3), stage === 2 ? null : short);
      const response =
        stage === 2
          ? attack > 0
            ? "arrival"
            : "adrift"
          : attack > 0
            ? null
            : "setback";
      assert.equal(tick(g, d, 5), response);
      if (stage < 2) assert.equal(tick(g, d, 29), null);
    }
    assert.equal(g.phase, "ended");
    assert.equal(d.next(g), null);
  }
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

test("a decisive salvo spans lanes and transfers to flight and impact without a false setback", () => {
  for (const side of [1, -1]) {
    const g = match("broadside");
    const d = new CueDirector();
    const [a, b] = g.broadside.lanes;
    const bank = side === 1 ? "blue" : "red";
    assert.equal(d.next(g), "silence");
    Object.assign(a, { phase: "run", side });
    assert.equal(d.next(g), null);
    Object.assign(a, { phase: "link", left: 2 });
    assert.equal(d.next(g), null);
    assert.equal(tick(g, d, 2), null);
    assert.equal(tick(g, d, FLIGHT_TIME), null);
    assert.equal(g.tickets[bank], 1);
    g.tickets[bank] = g.goal - 2;
    Object.assign(a, { phase: "flight", left: 2, side });
    Object.assign(b, { phase: "link", left: 3.94, side });
    assert.equal(d.next(g), null);
    assert.equal(tick(g, d, 0.14), side === 1 ? "undertow" : "danger");
    assert.equal(tick(g, d, 1.86), null);
    assert.equal(g.tickets[bank], g.goal - 1);
    assert.equal(tick(g, d, 1.94), null);
    assert.equal(b.phase, "flight");
    assert.equal(tick(g, d, FLIGHT_TIME), side === 1 ? "arrival" : "adrift");
  }
});

test("only losing the decisive mast can reverse the cue; simultaneous strikes wait for the draw", () => {
  for (const side of [1, -1]) {
    const g = match("broadside");
    const d = new CueDirector();
    const [a, b] = g.broadside.lanes;
    const bank = side === 1 ? "blue" : "red";
    g.tickets[bank] = g.goal - 1;
    Object.assign(a, { side, phase: "link", health: 40, left: 3.79 });
    Object.assign(b, { side, phase: "link", health: 40, left: 3.13 });
    assert.equal(d.next(g), side === 1 ? "undertow" : "danger");
    damageLink(g, a, 40, -side, null);
    assert.equal(d.next(g), null);
    damageLink(g, b, 40, -side, null);
    assert.equal(d.next(g), side === 1 ? "setback" : "relief");
    assert.equal(d.next(g), null);
    Object.assign(g, match("broadside"));
    g.tickets.red = g.tickets.blue = g.goal - 1;
    const [first, last] = g.broadside.lanes;
    Object.assign(first, { side, phase: "flight", left: 1 });
    assert.equal(d.next(g), side === 1 ? "undertow" : "danger");
    Object.assign(last, { side: -side, phase: "flight", left: 2 });
    assert.equal(d.next(g), null);
    assert.equal(tick(g, d, 1), null);
    assert.ok(g.broadside.closing);
    assert.equal(tick(g, d, 1), "silence");
  }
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
  music.tracks = new Map([
    ["beacon", "preview/rally"],
    ["wake", "setback"],
  ]);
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

test("tracks are independent: a slow cue expires, a failed cue retries on its next event", async (t) => {
  const music = new Score(),
    requests = [],
    plays = [];
  const late = Promise.withResolvers();
  const flush = () => new Promise((done) => setImmediate(done));
  const warn = t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (url) => {
    const file = url.pathname.split("/").at(-1);
    requests.push(file);
    if (file === "wake.ogg" && requests.filter((f) => f === file).length === 1)
      return { ok: false, status: 503 };
    return {
      ok: true,
      arrayBuffer: () => (file === "soundings.ogg" ? late.promise : file),
    };
  });
  const param = {
    setTargetAtTime() {},
    cancelScheduledValues() {},
    setValueAtTime() {},
    linearRampToValueAtTime() {},
  };
  const node = { connect() {}, disconnect() {} };
  const ctx = {
    currentTime: 0,
    createGain: () => ({ ...node, gain: param }),
    decodeAudioData: async (data) => data,
    createBufferSource: () => ({
      ...node,
      start(at, offset) {
        plays.push([this.buffer, offset]);
      },
      stop() {},
    }),
  };
  music.volume(0.6);
  music.connect(ctx, node);
  music.start();
  await flush();
  assert.equal(music.state.cue, "preview");
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(requests.length, 6);
  music.play("danger");
  ctx.currentTime = 1.13;
  late.resolve("soundings.ogg");
  await flush();
  assert.equal(music.voice, null);
  music.play("alarm");
  assert.equal(music.state.cue, "alarm");
  music.play("setback");
  await flush();
  assert.equal(music.state.cue, "setback");
  assert.equal(requests.length, 7);
  assert.equal(requests.at(-1), "wake.ogg");
  assert.deepEqual(plays, [
    ["beacon.ogg", 0],
    ["soundings.ogg", 3.75],
    ["wake.ogg", 0],
  ]);
});

function mixBench(stem = true) {
  const score = new Score();
  const sources = [];
  const node = { connect() {}, disconnect() {} };
  const ctx = {
    currentTime: 0,
    state: "running",
    createGain: () => ({
      ...node,
      gain: {
        cancelScheduledValues() {},
        setValueAtTime() {},
        setTargetAtTime() {},
        linearRampToValueAtTime() {},
      },
    }),
    createBufferSource() {
      const source = {
        ...node,
        start(time, offset) {
          this.startAt = time;
          this.offset = offset;
        },
        stop(time) {
          this.stopAt = time;
        },
      };
      sources.push(source);
      return source;
    },
    decodeAudioData: async (data) => data,
  };
  score.connect(ctx, node);
  for (const name of [
    "beacon",
    "soundings",
    "crosscurrent",
    "wake",
    "arrival",
    "adrift",
  ])
    score.tracks.set(name, name);
  if (stem) score.tracks.set("crest", "crest");
  score.volume(0.65);
  return { score, ctx, sources };
}

test("sea cue is mode-specific, plays once and never joins a rally already in progress", async (t) => {
  const { score, sources, ctx } = mixBench();
  const g = match("broadside");
  const late = Promise.withResolvers();
  const flush = () => new Promise((done) => setImmediate(done));
  const warn = t.mock.method(console, "warn", () => {});
  const get = t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(url.pathname.endsWith("/music/undertow.ogg"));
    if (!g.tickets.blue) return { ok: false, status: 503 };
    return { ok: true, arrayBuffer: () => late.promise };
  });
  score.follow(match("conquest"));
  score.volume(0);
  score.follow(g);
  assert.equal(get.mock.callCount(), 0);
  score.volume(0.64);
  score.follow(g);
  await flush();
  for (let i = 0; i < 60; i++) score.follow(g);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(get.mock.callCount(), 1);
  g.tickets.blue = g.goal - 1;
  Object.assign(g.broadside.lanes[0], { side: 1, phase: "link", left: 3.82 });
  score.follow(g);
  assert.equal(score.state.cue, "rise");
  assert.equal(get.mock.callCount(), 2);
  late.resolve("undertow");
  await flush();
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["beacon"],
  );
  sources[0].onended();
  Object.assign(g, match("broadside"));
  score.follow(g);
  g.tickets.blue = g.goal - 1;
  Object.assign(g.broadside.lanes[0], { side: 1, phase: "link", left: 3.82 });
  score.follow(g);
  assert.equal(score.state.cue, "undertow");
  assert.equal(sources[1].buffer, "undertow");
  assert.ok(!sources[1].loop);
  ctx.currentTime = 3.83;
  Object.assign(g.broadside.lanes[0], { phase: "flight", left: FLIGHT_TIME });
  score.follow(g);
  score.volume(0);
  score.volume(0.64);
  score.follow(g);
  assert.equal(sources.length, 2);
  assert.equal(sources[1].stopAt, ctx.currentTime);
  assert.equal(score.state.cue, "silence");
});

test("only a decisive final push gets the counterline; either side can lead it to the result", () => {
  for (const side of [1, -1]) {
    const { score, ctx, sources } = mixBench();
    const g = match("breakthrough", side);
    g.stage = 2;
    g.blackout = { armed: 1, critical: null };
    score.follow(g);
    g.blackout = { armed: 2, critical: 12 };
    score.follow(g);
    assert.equal(sources.length, 0);
    g.blackout.critical = 9.14;
    score.follow(g);
    assert.deepEqual(
      sources.map((s) => s.buffer),
      [side > 0 ? "beacon" : "soundings", "crest"],
    );
    assert.equal(sources[0].startAt, sources[1].startAt);
    assert.ok(sources.every((s) => !s.loop));
    ctx.currentTime = 9.13;
    if (side < 0) sources[0].onended();
    assert.equal(score.state.cue, side > 0 ? "rise" : "danger");
    g.phase = "ended";
    g.outcome = { winner: side };
    score.follow(g);
    assert.equal(score.state.cue, side > 0 ? "arrival" : "adrift");
    const entry = sources[2].startAt;
    assert.ok(entry > ctx.currentTime && entry - ctx.currentTime <= 0.308);
    assert.ok(sources[1].stopAt > entry);
    if (side > 0) sources[0].onended();
    sources[1].onended();
    assert.equal(score.live.size, 1);
    sources[2].onended();
    assert.equal(score.state.cue, "silence");
    assert.equal(score.live.size, 0);
  }
  const { score, sources } = mixBench();
  const g = match();
  g.stage = 2;
  g.remaining = 8;
  score.follow(g);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["soundings"],
  );
});

test("a reversal enters on a beat, an imminent result reuses it, and mute stops every layer", () => {
  const { score, ctx, sources } = mixBench();
  const g = match();
  g.stage = 2;
  g.front.hold = 3;
  score.follow(g);
  ctx.currentTime = 2.84;
  g.paused = true;
  g.front.hold = 0;
  score.follow(g);
  assert.equal(score.state.cue, "rise");
  g.paused = false;
  score.follow(g);
  const bridge = sources[2];
  assert.equal(score.state.cue, "setback");
  const beats = (bridge.startAt - sources[0].startAt) / (60 / 128);
  assert.ok(Math.abs(beats * 2 - Math.round(beats * 2)) < 1e-8);
  assert.ok(bridge.startAt - ctx.currentTime < 0.309);
  assert.ok(sources[0].stopAt > bridge.startAt);
  assert.equal(sources[0].stopAt, sources[1].stopAt);
  ctx.currentTime += 0.04;
  g.phase = "ended";
  g.outcome = { winner: -1 };
  score.follow(g);
  assert.equal(bridge.stopAt, ctx.currentTime);
  assert.equal(sources[3].startAt, bridge.startAt);
  assert.equal(score.state.cue, "adrift");
  ctx.currentTime += 0.03;
  score.volume(0);
  assert.ok(sources.every((s) => s.stopAt <= ctx.currentTime));
  score.volume(0.7);
  score.follow(g);
  assert.equal(sources.length, 4);
  assert.equal(score.state.cue, "silence");
});

test("a new round cancels a scheduled entrance and the previous round's tail", () => {
  const { score, ctx, sources } = mixBench();
  const g = match("breakthrough", -1);
  g.stage = 2;
  g.front.hold = 3;
  score.follow(g);
  ctx.currentTime = 2.84;
  g.front.hold = 0;
  score.follow(g);
  ctx.currentTime += 0.05;
  score.follow(match());
  assert.equal(score.state.cue, "silence");
  assert.equal(sources.length, 3);
  assert.ok(sources.every((s) => s.stopAt < sources[2].startAt));
  for (const s of sources) s.onended();
  assert.equal(score.live.size, 0);
});

test("the final stem loads separately; failure or late delivery never delays or restarts the theme", async (t) => {
  const { score, sources, ctx } = mixBench(false);
  const g = match();
  const late = Promise.withResolvers();
  const warn = t.mock.method(console, "warn", () => {});
  const get = t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(url.pathname.endsWith("/music/crest.ogg"));
    if (!g.front.hold) return { ok: false, status: 503 };
    return { ok: true, arrayBuffer: () => late.promise };
  });
  score.follow(g);
  assert.equal(get.mock.callCount(), 0);
  g.stage = 2;
  score.follow(g);
  await new Promise((done) => setImmediate(done));
  for (let i = 0; i < 40; i++) score.follow(g);
  assert.equal(get.mock.callCount(), 1);
  assert.equal(warn.mock.callCount(), 1);
  // An unscored advance has its own short answer and 27-second cooldown.
  assert.equal(score.state.cue, "relief");
  sources[0].onended();
  ctx.currentTime = g.time = 29;
  g.front.hold = 3;
  score.follow(g);
  assert.equal(score.state.cue, "rise");
  assert.equal(get.mock.callCount(), 2);
  late.resolve("crest");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(
    sources.map((s) => [s.buffer, s.offset]),
    [
      ["beacon", 3.75],
      ["beacon", 0],
    ],
  );
  assert.ok(score.tracks.has("crest"));
});

test("Last Light has a quiet approach, one late cue and a clean result on either side", () => {
  for (const side of [1, -1]) {
    const g = match("breakthrough", side, 6);
    const score = new CueDirector();
    startBlackout(g, true);
    assert.equal(score.next(g), "silence");
    assert.equal(tick(g, score, 6), null);
    assert.equal(scoreCue(g), "silence");
    assert.equal(tick(g, score, 2.8), null);
    assert.equal(tick(g, score, 0.1), side === 1 ? "rise" : "danger");
    assert.equal(tick(g, score, 1), null);
    assert.equal(tick(g, score, 8.1), side === 1 ? "arrival" : "adrift");
    assert.equal(score.next(g), null);
  }
});
