import test from "node:test";
import assert from "node:assert/strict";
import { box, indexWalls } from "../src/core.js";
import { BattlefieldAudio } from "../src/audio.js";
import { foleyBank } from "../src/foley.js";
import { runningGear, motorVoice } from "../src/motor-audio.js";
import { FLEET, drivetrain } from "../src/vehicles.js";

const param = () => ({
  setTargetAtTime(v) {
    this.value = v;
  },
  setValueAtTime(v) {
    this.value = v;
  },
  linearRampToValueAtTime(v) {
    this.value = v;
  },
  cancelScheduledValues() {},
});

function bench() {
  const audio = new BattlefieldAudio(),
    sources = [],
    filters = [];
  const node = () => ({ connect() {}, disconnect() {} });
  audio.ctx = {
    currentTime: 1,
    state: "running",
    createBuffer: (_channels, length) => ({
      getChannelData: () => new Float32Array(length),
    }),
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter() {
      const f = { ...node(), frequency: param(), Q: param() };
      filters.push(f);
      return f;
    },
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBufferSource() {
      const s = {
        ...node(),
        playbackRate: param(),
        start(t, offset = 0) {
          this.startAt = t;
          this.offset = offset;
        },
        stop(t) {
          this.stopAt = t;
        },
        addEventListener(type, fn) {
          if (type === "ended") this.finish = fn;
        },
      };
      sources.push(s);
      return s;
    },
  };
  audio.remote = audio.ctx.createGain();
  audio.cabin = audio.enclosed = false;
  audio.shorePan = audio.ctx.createStereoPanner();
  audio.surf = audio.ctx.createGain();
  return { audio, ctx: audio.ctx, sources, filters };
}

test("rain follows the front and a new round fades any unfinished thunder", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { thunder: ["rumble"] } };
  audio.rainGain = ctx.createGain();
  audio.forecast(0.5);
  assert.equal(audio.rainGain.gain.value, 0.073);
  audio.thunder(-1);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].buffer, "rumble");
  assert.equal(audio.voices, 1);
  audio.thunder();
  assert.equal(audio.roll, null);
  assert.ok(sources[0].stopAt <= ctx.currentTime + 0.05);
  sources[0].finish();
  assert.equal(audio.voices, 0);
  audio.forecast(false);
  audio.thunder(1);
  assert.equal(sources.length, 1);
});

test("a wall damps the direct path; breaking it and turning change the sound even with a reused origin", () => {
  const { audio, ctx, filters } = bench();
  const ear = { x: 0, y: 1.6, z: 0 },
    origin = { x: 18, y: 1.6, z: 0 };
  const walls = indexWalls([box(7, 0, 0.4, 3, 3)]);
  audio.setListener(ear, 0, false, walls);
  const blocked = audio.bus(origin);
  walls[0].disabled = true;
  const clear = audio.bus(origin);
  assert.ok(blocked.input.gain.value < clear.input.gain.value * 0.6);
  assert.ok(filters[0].frequency.value < filters[1].frequency.value * 0.3);
  assert.ok(clear.pan.value > 0.6);
  assert.ok(
    clear.arrival > ctx.currentTime && clear.arrival < ctx.currentTime + 0.08,
  );
  // The actor may have moved before the listener hears the sound.
  origin.x = -18;
  ctx.currentTime += 0.042;
  audio.setListener(ear, Math.PI, false, walls);
  assert.ok(clear.pan.value < -0.6);
  blocked.close();
  clear.close();
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
});

test("the meter releases on the audio clock and does not report stale peaks after mute", () => {
  const { audio, ctx } = bench();
  let level = 0.5;
  audio.peak = 0;
  audio.analyser = {
    getFloatTimeDomainData(data) {
      data.fill(level);
    },
  };
  audio.meterData = new Float32Array(32);
  assert.equal(audio.meter(), 0.5);
  level = 0;
  ctx.currentTime += 0.2;
  assert.ok(Math.abs(audio.meter() - 0.5 / Math.E) < 1e-7);
  audio.setVolume(0);
  assert.equal(audio.meter(), 0);
});

test("the live camera, not a stored chase preference, determines cabin acoustics", () => {
  const { audio, ctx } = bench();
  audio.damper = ctx.createBiquadFilter();
  audio.wet = ctx.createGain();
  audio.early = ctx.createGain();
  audio.ambience = ctx.createGain();
  const p = {
    x: 0,
    y: 1.6,
    z: 0,
    vehicle: true,
    chase: true,
    ride: { chassis: FLEET.kite },
  };
  audio.setListener(p, 0, false, [], p);
  assert.equal(audio.enclosed, false);
  audio.setListener(p, 0, false, [], p, false);
  assert.equal(audio.enclosed, true);
  const interior = audio.damper.frequency.value;
  audio.setListener(p, 0, false, [], p, true);
  assert.ok(audio.damper.frequency.value > interior);
  const contacts = [];
  audio.motor = p.ride;
  audio.sample = (name) => contacts.push(name);
  audio.impact("metal", p.ride);
  audio.impact("metal", { x: 0, y: 1, z: 2 });
  assert.deepEqual(contacts, ["press", "clang"]);
  p.ride.chassis = FLEET.swift;
  audio.setListener(p, 0, false, [], p, false);
  assert.equal(audio.enclosed, false);
});

test("hit confirms are dry and immediate; a queued finish supersedes a tap, not the reverse", () => {
  const { audio, ctx, sources } = bench();
  const names = [
    "hit",
    "precise",
    "down",
    "precisionDown",
    "assist",
    "vehicle",
    "hull",
    "plate",
    "bullseye",
  ];
  audio.beds = { foley: Object.fromEntries(names.map((n) => [n, [n]])) };
  audio.confirm();
  audio.confirm(true, true, 1);
  audio.confirm();
  assert.equal(sources.length, 2);
  assert.ok(sources[0].stopAt < sources[0].startAt);
  assert.equal(sources[1].buffer, "precisionDown");
  assert.ok(sources[1].startAt - ctx.currentTime < 0.03);
  const pitches = [];
  for (const chain of [1, 2, 3, 5, 6, 17]) {
    ctx.currentTime += 0.36;
    audio.confirm(true, false, chain);
    pitches.push(sources.at(-1).playbackRate.value);
  }
  assert.ok(pitches[2] > pitches[1] && pitches[1] > pitches[0]);
  assert.equal(pitches.at(-1), pitches.at(-2));
  for (const [kill, head, kind, id] of [
    [false, false, "assist", "assist"],
    [true, false, "vehicle", "vehicle"],
    [false, false, "hull", "hull"],
    [true, true, "plate", "bullseye"],
    [true, false, "plate", "plate"],
    [false, true, "unit", "precise"],
  ]) {
    ctx.currentTime += 0.4;
    audio.confirm(kill, head, 0, kind);
    assert.equal(sources.at(-1).buffer, id);
  }
  ctx.state = "suspended";
  const n = sources.length;
  audio.confirm(true, true, 7);
  assert.equal(sources.length, n);
  for (const s of sources) s.finish();
  assert.equal(audio.voices, 0);
});

test("material contacts, movement and field devices render finite, non-empty foley", (t) => {
  const previous = globalThis.AudioBuffer;
  globalThis.AudioBuffer = class {
    constructor({ length }) {
      this.row = new Float32Array(length);
    }
    getChannelData() {
      return this.row;
    }
  };
  t.after(() => {
    if (previous) globalThis.AudioBuffer = previous;
    else delete globalThis.AudioBuffer;
  });
  const { audio, sources } = bench();
  const foley = foleyBank();
  audio.beds = { foley };
  for (const [name, clips] of Object.entries(foley)) {
    for (const clip of clips) {
      let peak = 0;
      for (const value of clip.row) peak = Math.max(peak, Math.abs(value));
      assert.ok(peak > 0.01 && peak <= 1, name);
    }
  }
  for (const surface of [
    "grass",
    "metal",
    "slab",
    "sand",
    "pavement",
    "water",
  ]) {
    audio.step(surface, true);
    assert.ok(foley[surface].includes(sources.at(-2).buffer));
    assert.equal(sources.at(-1).buffer, foley.cloth[0]);
  }
  for (const action of [
    "slide",
    "crawl",
    "vault",
    "dive",
    "diveLand",
    "crouch",
    "melee",
    "canopy",
    "equip",
    "throw",
    "supply",
  ])
    audio.motion(action, "metal");
  for (const stage of [0, 1, 2]) audio.reload(stage);
  audio.field("deploy");
  for (const s of sources) {
    assert.ok(s.buffer && s.playbackRate.value > 0);
    s.onended?.();
    s.finish();
  }
  assert.equal(audio.voices, 0);
  assert.equal(audio.rigSounds.size, 0);
});

const cues = [
  "pin",
  "unpin",
  "invalid",
  "order",
  "dismiss",
  "link",
  "powered",
  "lost",
];

test("comms are short independent one-shots and stale callbacks cannot cancel newer states", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = {
    foley: Object.fromEntries(cues.map((kind) => [kind, [kind]])),
  };
  for (const kind of ["pin", "order", "link"]) {
    audio.comms(kind);
    audio.comms(kind);
  }
  assert.equal(sources.length, 3);
  assert.equal(audio.transmissions.size, 3);
  ctx.currentTime += 0.063;
  audio.comms("unpin");
  assert.ok(sources[0].stopAt < ctx.currentTime + 0.05);
  assert.equal(sources[1].stopAt, undefined);
  assert.equal(sources[2].stopAt, undefined);
  sources[0].onended();
  sources[0].finish();
  assert.equal(audio.transmissions.get("map").kind, "unpin");
  for (const kind of ["invalid", "dismiss", "powered", "lost"])
    audio.comms(kind);
  assert.deepEqual(sources.map((s) => s.buffer).sort(), [...cues].sort());
  for (const s of sources.slice(1)) {
    assert.ok(!s.loop);
    s.onended();
    s.finish();
  }
  assert.equal(audio.transmissions.size, 0);
  assert.equal(audio.voices, 0);
});

test("muting or pausing cuts comms, and locked, paused and unknown cues allocate nothing", () => {
  const locked = new BattlefieldAudio();
  for (const kind of cues) locked.comms(kind);
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { order: ["radio"], powered: ["relay"] } };
  audio.comms();
  audio.comms("unknown");
  audio.comms("constructor");
  audio.comms("order");
  audio.setVolume(0);
  audio.comms("powered");
  assert.equal(sources.length, 1);
  assert.equal(sources[0].stopAt, ctx.currentTime);
  assert.equal(audio.transmissions.size, 0);
  audio.setVolume(0.65);
  audio.comms("powered");
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  audio.pause();
  audio.comms("order");
  assert.equal(sources.length, 2);
  assert.equal(sources[1].stopAt, ctx.currentTime);
  assert.equal(audio.transmissions.size, 0);
  for (const s of sources) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
});

function airliftBench() {
  const mock = bench();
  const clips = [
    "bayOpen",
    "bayGo",
    "bayClose",
    "harness",
    "inflate",
    "ramp",
    "order",
  ];
  mock.audio.beds = {
    foley: Object.fromEntries(clips.map((name) => [name, [name]])),
  };
  return mock;
}

test("airlift: cabin calls leave room for up to two passengers per event", () => {
  const { audio, ctx, sources } = airliftBench();
  const at = { x: 4, y: 2, z: -2 };
  audio.motor = { chassis: FLEET.osprey };
  audio.airlift("boarding", at);
  audio.airlift("cancel", at);
  assert.ok(sources[0].stopAt <= ctx.currentTime + 0.05);
  ctx.currentTime += 0.36;
  for (let i = 0; i < 64; i++) {
    for (const kind of ["boarded", "release", "drop", "ashore"])
      audio.airlift(kind, at);
  }
  assert.deepEqual(
    sources.map((s) => s.buffer),
    [
      "bayOpen",
      "bayClose",
      "harness",
      "bayGo",
      "inflate",
      "ramp",
      "harness",
      "inflate",
      "ramp",
    ],
  );
  assert.equal(audio.transmissions.size, 7);
  for (const clip of ["harness", "inflate", "ramp"]) {
    const [a, b] = sources.filter((s) => s.buffer === clip);
    assert.ok(b.startAt - a.startAt > 0.1 && b.startAt - a.startAt < 0.2);
    assert.notEqual(a.playbackRate.value, b.playbackRate.value);
  }
  assert.ok(sources[4].startAt - sources[3].startAt > 0.09);
  for (const s of sources) {
    assert.ok(!s.loop);
    s.onended();
    s.finish();
  }
  assert.equal(audio.transmissions.size, 0);
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
});

test("airlift: exiting cuts the intercom but keeps squad comms and world chutes", () => {
  const { audio, ctx, sources } = airliftBench();
  const left = { x: -8, y: 2, z: 1 };
  const right = { x: 8, y: 2, z: 1 };
  audio.driving = true;
  audio.runningGear = () => {};
  for (const id of ["airGain", "whineGain", "bladePulse", "engineGain"])
    audio[id] = ctx.createGain();
  audio.comms("order");
  audio.airlift("boarded", left);
  audio.airlift("release", right);
  audio.airlift("drop", left);
  audio.airlift("drop", right);
  assert.equal(audio.emitters.size, 2);
  const [a, b] = audio.emitters;
  assert.ok(a.pan.value < -0.5 && b.pan.value > 0.5);
  audio.engineSpeed(0, false);
  for (const i of [1, 2])
    assert.ok(sources[i].stopAt <= ctx.currentTime + 0.05);
  for (const i of [0, 3, 4]) assert.equal(sources[i].stopAt, undefined);
  left.x = 18;
  right.x = -18;
  ctx.currentTime += 0.08;
  audio.setListener({ x: 0, y: 1.6, z: 0 }, Math.PI);
  assert.ok(a.pan.value > 0.5 && b.pan.value < -0.5);
  assert.equal(audio.rigSounds.size, 0);
  assert.equal(audio.canopy, null);
  // The unmanned transport reaches home while we're driving elsewhere.
  audio.driving = true;
  audio.motor = { chassis: FLEET.swift };
  audio.airlift("ashore", { ...left, x: 252 });
  assert.equal(sources.length, 5);
  for (const s of sources) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
});

test("airlift: mute or pause clears scheduled and fading calls", () => {
  const { audio, ctx, sources } = airliftBench();
  const at = { x: 6, y: 4, z: 9 };
  new BattlefieldAudio().airlift("boarding", at);
  audio.airlift("constructor", at);
  audio.airlift("drop");
  audio.airlift("drop", { ...at, x: 340 });
  assert.equal(sources.length, 0);
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  for (const pause of [false, true]) {
    const n = sources.length;
    audio.airlift("release", at);
    audio.airlift("drop", at);
    audio.airlift("drop", at);
    assert.ok(sources.at(-1).startAt > ctx.currentTime + 0.2);
    if (pause) audio.pause();
    else audio.setVolume(0);
    audio.airlift("boarded", at);
    assert.equal(audio.transmissions.size, 0);
    assert.equal(sources.length, n + 3);
    for (const s of sources.slice(n)) assert.equal(s.stopAt, ctx.currentTime);
    ctx.state = "running";
    audio.setVolume(0.65);
    assert.equal(sources.length, n + 3);
  }
  audio.airlift("boarding", at);
  for (const s of sources.slice(0, -1)) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.transmissions.get("bay").kind, "boarding");
  assert.equal(audio.emitters.size, 0);
  const opened = sources.at(-1);
  audio.airlift("cancel", at);
  assert.ok(opened.stopAt > ctx.currentTime);
  audio.pause();
  assert.equal(opened.stopAt, ctx.currentTime);
  assert.equal(sources.at(-1).stopAt, ctx.currentTime);
  assert.equal(audio.callSources.size, 0);
  for (const s of sources.slice(-2)) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
});

test("station pulses are bounded independently of collections and docking", () => {
  const { audio, ctx } = bench();
  let completed = 0;
  audio.noiseBurst = audio.tone = () => ({});
  audio.finish = (bus) => {
    bus.close();
    completed++;
  };
  audio.sample = () => {};
  audio.field("scan");
  audio.field("scan");
  audio.field("repair");
  audio.field("collect");
  audio.field("deposit");
  audio.field("dock");
  assert.equal(completed, 5);
  ctx.currentTime += 1.96;
  audio.field("repair");
  assert.equal(completed, 5);
  ctx.currentTime += 0.08;
  audio.field("repair");
  assert.equal(completed, 6);
  assert.equal(audio.voices, 0);
});

test("a reversed hoist fades out, skips travelled distance and leaves the other gate playing", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { gateUp: ["rise"], gateDown: ["fall"] } };
  const west = { x: -5, y: 2.3, z: 0, progress: 1 },
    east = { x: 32, y: 2.3, z: 0, progress: 0 };
  audio.gate(west, false);
  audio.gate(east, true);
  ctx.currentTime += 0.66;
  west.progress = 0.6;
  audio.gate(west, true);
  const [old, other, reversed] = sources;
  assert.equal(audio.gates.size, 2);
  assert.ok(
    old.stopAt > ctx.currentTime && old.stopAt < ctx.currentTime + 0.06,
  );
  assert.equal(other.stopAt, undefined);
  assert.equal(old.offset, 0);
  assert.equal(other.offset, 0);
  assert.equal(reversed.buffer, "rise");
  assert.ok(Math.abs(reversed.offset - 0.99) < 1e-6);
  old.onended();
  old.finish();
  assert.equal(audio.gates.get(west).source, reversed);
  assert.equal(audio.gates.get(east).source, other);
  for (const s of [reversed, other]) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.gates.size, 0);
  assert.equal(audio.voices, 0);
});

test("one-shot hoists travel with their latch and the old map cannot finish a new map's cue", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { gateUp: ["rise"], gateDown: ["fall"] } };
  const first = { x: 4, y: 1, z: 0 },
    second = { x: -35, y: 1, z: 0 };
  audio.gate(first, true);
  audio.gate(second, false);
  const [near, far] = sources;
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["rise", "fall"],
  );
  assert.ok(
    audio.gates.get(first).level.value >
      audio.gates.get(second).level.value * 2,
  );
  assert.ok(near.startAt < far.startAt);
  assert.equal(audio.voices, 2);
  near.onended();
  near.finish();
  assert.equal(audio.gates.size, 1);
  audio.fans(null);
  assert.equal(audio.gates.size, 0);
  assert.ok(!near.stopAt && far.stopAt < ctx.currentTime + 0.06);
  audio.gate(second, false);
  far.onended();
  far.finish();
  assert.equal(audio.gates.size, 1);
  assert.equal(audio.gates.get(second).source, sources[2]);
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  audio.pause();
  assert.equal(sources[2].stopAt, ctx.currentTime);
  sources[2].onended();
  sources[2].finish();
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
});

test("escort rotors follow the flight, spin up, fall silent at docking and release on pause", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { courier: ["flight"] } };
  const lane = { x: 0, z: 0, locked: 0, speed: 0 };
  function move(x) {
    ctx.currentTime += 0.1;
    audio.setListener({ x, y: 1.7, z: 0 }, 0);
    audio.carrierSound([lane]);
  }
  move(46);
  assert.equal(sources.length, 0);
  move(10);
  const voice = audio.carrier,
    initial = voice.rate.value;
  assert.ok(voice.level.value > 0 && voice.pan.value < 0);
  lane.speed = 4.3;
  move(-5);
  assert.ok(voice.rate.value > initial && voice.pan.value > 0);
  move(43);
  move(41);
  assert.equal(sources.length, 1);
  lane.locked = 1;
  move(-1);
  assert.ok(voice.source.stopAt);
  assert.equal(audio.carrier, null);
  lane.locked = 0;
  move(0);
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  audio.pause();
  assert.equal(sources[1].stopAt, ctx.currentTime);
  assert.equal(audio.carrier, null);
});

function airborne() {
  const test = bench(),
    { audio, ctx } = test;
  audio.beds = {
    foley: { inflate: ["open"], silk: ["cloth"], riser: ["line"] },
  };
  audio.windBed = "gust";
  audio.noise = "noise";
  const p = {
    para: true,
    canopyAge: 1,
    canopyBank: 0,
    canopyDive: 0,
    canopyHeight: 42,
    vx: 0,
    vy: -4.16,
    vz: -3.8,
  };
  const move = (values = {}) => {
    Object.assign(p, values);
    p.canopyAge += 0.05;
    ctx.currentTime += 0.05;
    audio.glide(p);
  };
  return { ...test, p, move };
}

test("the canopy follows airspeed, steering, flare and ground clearance without retriggering held controls", () => {
  const { audio, sources, move } = airborne();
  audio.motion("canopy");
  move();
  const { wind, lines, silk } = audio.canopy;
  const cruise = wind.level.value,
    cutoff = wind.frequency.value,
    resting = lines.level.value;
  assert.equal(sources.filter((s) => s.loop).length, 3);
  assert.equal(sources[0].buffer, "open");
  move({ canopyBank: -0.82, vx: -4.7 });
  for (let n = 0; n < 30; n++) move({ canopyBank: n % 2 ? -0.47 : -0.55 });
  assert.ok(wind.pan.value < 0 && lines.pan.value < 0 && silk.pan.value < 0);
  assert.ok(lines.level.value > resting);
  assert.equal(sources.filter((s) => s.buffer === "line").length, 1);
  move({ canopyBank: 1, vx: 5.4 });
  assert.ok(wind.pan.value > 0 && lines.pan.value > 0 && silk.pan.value > 0);
  assert.equal(sources.filter((s) => s.buffer === "line").length, 2);
  move({ canopyBank: 0, canopyDive: 1, vx: 0, vy: -9.4, vz: -12.1 });
  assert.ok(
    wind.frequency.value > cutoff * 2 && wind.level.value > cruise * 1.45,
  );
  const loaded = silk.level.value;
  for (let i = 0; i < 12; i++) move();
  move({ canopyDive: -1, vy: -3.04, vz: -0.62 });
  assert.ok(wind.level.value < cruise && silk.level.value > loaded);
  assert.equal(sources.filter((s) => s.buffer === "line").length, 3);
  move({ canopyDive: 0, vy: -4.16, vz: -3.8, canopyHeight: 0.8 });
  assert.ok(wind.level.value < cruise * 0.7);
  assert.equal(sources.filter((s) => s.loop).length, 3);
  assert.equal(sources.filter((s) => s.buffer === "open").length, 1);
});

test("landing, muting and pausing retire both the canopy loops and short contacts", () => {
  const { audio, ctx, p, sources, move } = airborne();
  const locked = new BattlefieldAudio();
  locked.glide(p);
  locked.glide(null);
  assert.equal(locked.canopy, null);
  audio.motion("canopy");
  move();
  move({ canopyBank: 1 });
  audio.glide(null);
  assert.equal(audio.canopy, null);
  assert.equal(audio.rigSounds.size, 0);
  for (const s of sources) {
    assert.ok(s.stopAt <= ctx.currentTime + 0.05);
    s.onended();
    s.finish?.();
  }
  assert.equal(audio.voices, 0);
  move();
  audio.setVolume(0);
  const n = sources.length;
  move();
  audio.motion("canopy");
  assert.equal(audio.canopy, null);
  assert.equal(sources.length, n);
  audio.setVolume(0.65);
  move();
  assert.equal(sources.length, n + 3);
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  audio.pause();
  assert.equal(audio.canopy, null);
  assert.ok(sources.slice(n).every((s) => s.stopAt === ctx.currentTime));
  move();
  assert.equal(sources.length, n + 3);
  ctx.state = "running";
  move({ dead: true });
  assert.equal(audio.canopy, null);
});

test("fans fade at 30 m, pan on a turn, reuse their two loops and stop on map exit or pause", () => {
  const { audio, ctx, sources } = bench();
  audio.beds = { foley: { fan: ["air"] } };
  const vents = [
    { x: 6, y: 3, z: 0 },
    { x: -16, y: 3, z: 0 },
  ];
  function move(x, yaw = 0) {
    ctx.currentTime += 0.06;
    audio.setListener({ x, y: 1.5, z: 0 }, yaw);
    audio.fans(vents);
  }
  move(65);
  assert.equal(sources.length, 0);
  move(0);
  const [r, l] = audio.fanBeds;
  assert.ok(
    r.level.value > l.level.value && r.pan.value > 0 && l.pan.value < 0,
  );
  assert.notEqual(r.rate.value, l.rate.value);
  for (let i = 0; i < 100; i++) move(0, Math.PI);
  assert.ok(r.pan.value < 0 && l.pan.value > 0);
  assert.equal(sources.length, 2);
  move(36);
  assert.equal(r.level.value, 0);
  assert.ok(l.source.stopAt && !r.source.stopAt);
  move(33);
  move(36);
  assert.equal(sources.length, 2);
  audio.fans(null);
  assert.ok(r.source.stopAt);
  assert.equal(audio.fanBeds.length, 0);
  move(0);
  assert.equal(sources.length, 4);
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  audio.pause();
  assert.equal(sources[2].stopAt, ctx.currentTime);
  assert.equal(sources[3].stopAt, ctx.currentTime);
  move(0);
  assert.equal(sources.length, 4);
  assert.equal(audio.fanBeds.length, 0);
});

test("a walker follows physical strides, and a foil only lifts once per crossing", () => {
  const { audio } = bench(),
    events = [];
  audio.sample = (name) => events.push(name);
  const car = (id) => ({
    ...drivetrain(),
    id,
    chassis: FLEET[id],
    speed: 0,
    drift: 0,
    steering: 0,
  });
  const b = car("bastion"),
    m = car("marlin");
  audio.driveCues(b);
  const parked = motorVoice(b);
  b.drift = 3;
  assert.ok(motorVoice(b).whine > parked.whine);
  for (const stride of [0.9, 1, 1.6, 1.75, 2, 2.5]) {
    b.stride = stride;
    audio.driveCues(b);
  }
  assert.deepEqual(events, ["press", "press"]);
  b.brace = 1;
  audio.driveCues(b);
  audio.driveCues(b);
  assert.equal(events.length, 3);
  audio.driveCues(m);
  const dry = motorVoice(m);
  m.afloat = true;
  m.foil = 0.84;
  audio.driveCues(m);
  audio.driveCues(m);
  assert.ok(motorVoice(m).wind > dry.wind);
  for (const lift of [0.64, 0.69, 0.62, 0.52]) {
    m.foil = lift;
    audio.driveCues(m);
  }
  assert.equal(events.filter((x) => x === "swish").length, 1);
  m.foil = 0.47;
  audio.driveCues(m);
  assert.equal(events.filter((x) => x === "swish").length, 2);
  audio.driveCues(b);
  assert.equal(events.filter((x) => x === "press").length, 3);
});

test("running gear reuses the occupied bed and retires the last loop on exit", () => {
  const { ctx, sources } = bench();
  const update = runningGear(ctx, {}, {});
  const ride = {
    ...drivetrain(),
    id: "orca",
    chassis: FLEET.orca,
    speed: 4,
    steering: 0,
  };
  update(ride);
  update(ride);
  assert.equal(sources.length, 1);
  ride.chassis = FLEET.kite;
  ctx.currentTime += 0.5;
  update(ride);
  update(ride);
  assert.equal(sources.length, 2);
  assert.ok(sources[0].stopAt > ctx.currentTime);
  update(null);
  assert.ok(sources[1].stopAt > ctx.currentTime);
});
