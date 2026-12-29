import test from "node:test";
import assert from "node:assert/strict";
import { box, indexWalls } from "../src/core.js";
import { BattlefieldAudio } from "../src/audio.js";
import { foleyBank } from "../src/foley.js";
import {
  runningGear,
  motorVoice,
  rotorBed,
  trafficMixer,
} from "../src/motor-audio.js";
import { FieldHearing, reflections } from "../src/combat-audio.js";
import { Coast } from "../src/coast-audio.js";
import { FLEET, drivetrain } from "../src/vehicles.js";
import { salvoPoint } from "../src/flotilla.js";
import { FLIGHT_TIME } from "../src/broadside.js";
import { fireRainline, RAINLINE } from "../src/rainline.js";
import { arcAt } from "../src/barrage.js";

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
      const f = { ...node(), frequency: param(), Q: param(), gain: param() };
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

test("masonry, timber and a grazing edge pass different bands without opening the blast path", () => {
  const { audio, filters } = bench();
  const ear = { x: 0, y: 1.65, z: 0 };
  const b = box(0, -7, 6, 3, 0.45);
  const walls = indexWalls([b]);
  audio.setListener(ear, 0, false, walls);
  function measure(z) {
    const voice = audio.bus({ ...ear, z });
    const result = {
      blocked: voice.blocked,
      gain: voice.input.gain.value,
      high: filters.at(-1).frequency.value,
    };
    voice.close();
    return result;
  }
  const masonry = measure(-22);
  const distant = measure(-108);
  b.surface = "wood";
  const timber = measure(-22);
  b.surface = "metal";
  b.maxY = 1.67;
  const edge = measure(-22);
  b.disabled = true;
  const open = measure(-22);
  for (const hit of [masonry, timber, edge, distant]) assert.ok(hit.blocked);
  assert.ok(!open.blocked);
  assert.ok(
    masonry.high * 2 < timber.high &&
      timber.high < edge.high &&
      edge.high < open.high,
  );
  assert.ok(
    masonry.gain < timber.gain &&
      timber.gain < edge.gain &&
      edge.gain < open.gain,
  );
  assert.ok(measure(-108).gain > distant.gain * 2);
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
    "plateTap",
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
    [false, false, "plate", "plateTap"],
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

test("a queued headshot survives body and assist feedback; a higher chain keeps the first contact time", () => {
  const { audio, ctx, sources } = fieldBench(
    "assist hit precise down precisionDown",
  );
  audio.confirm(false, false, 0, "assist");
  const first = sources[0].startAt;
  ctx.currentTime += 0.005;
  audio.confirm(false, false);
  ctx.currentTime += 0.005;
  audio.confirm(true, true, 1);
  audio.confirm(true, false, 1);
  audio.confirm(false, true);
  assert.deepEqual(
    sources.map((x) => x.buffer),
    ["assist", "hit", "precisionDown"],
  );
  ctx.currentTime += 0.007;
  audio.confirm(true, false, 2);
  assert.equal(sources[3].buffer, "down");
  assert.ok(sources[3].playbackRate.value > 1);
  assert.ok(sources.every((s) => s.startAt === first));
  assert.ok(sources.slice(0, 3).every((s) => s.stopAt < first));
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
  // Integer turns let the propeller waveform continue through the seam.
  // A normal blade slope is fine; an extra discontinuity is not.
  const prop = foley.rlProps[0].row;
  const slope = (prop[1] - prop[0] + prop.at(-1) - prop.at(-2)) / 2;
  assert.ok(Math.abs(prop[0] - prop.at(-1) - slope) < 0.004);
  // Listen for gated, gun-like bursts in the top end of either rotor.
  // Compare successive 5 ms windows, excluding the loop seam.
  for (const twin of [true, false]) {
    const row = rotorBed(twin).row;
    const wash = [];
    for (let i = 480; i < row.length - 480; i += 120) {
      let power = 0;
      for (let k = i; k < i + 120; k++) power += (row[k] - row[k - 1]) ** 2;
      wash.push(Math.sqrt(power / 120));
    }
    assert.ok(Math.min(...wash) > 0);
    assert.ok(Math.max(...wash) < 2.5 * Math.min(...wash));
    assert.ok(Math.abs(row[0] - row.at(-1)) < 0.02);
  }
  for (const kind of ["rifle", "smg", "shotgun", "sniper", "pistol"]) {
    const offset = sources.length;
    audio.gun(kind, null, 1, true);
    const family = foley["hush-" + kind];
    assert.equal(family.length, 3);
    assert.ok(family.includes(sources[offset].buffer));
    assert.ok(!foley[kind].includes(sources[offset].buffer));
    if (kind !== "shotgun")
      assert.ok(foley.low.includes(sources[offset + 1].buffer));
  }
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
    "wood",
    "slab",
    "sand",
    "pavement",
    "water",
  ]) {
    audio.step(surface, true);
    assert.ok(foley[surface].includes(sources.at(-2).buffer));
    assert.equal(sources.at(-1).buffer, foley.cloth[0]);
  }
  assert.equal(foley.wood.length, 3);
  for (const [surface, grip] of [
    ["wood", "gripWood"],
    ["metal", "gripMetal"],
  ]) {
    audio.motion("vault", surface);
    assert.ok(foley[grip].includes(sources.at(-1).buffer));
  }
  for (const action of [
    "slide",
    "crawl",
    "vault",
    "dive",
    "diveLand",
    "crouch",
    "melee",
    "strike",
    "canopy",
    "equip",
    "passCase",
    "takeCase",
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

test("the altimeter chirps once per unsafe approach, not on every audio tick", () => {
  const { audio, move } = airborne();
  const tones = [];
  audio.tone = (_b, t, _len, hz) => {
    tones.push([t, hz]);
    return {};
  };
  audio.finish = (b) => b.close();
  move({ reefing: true, canopyLanding: { eta: 2, at: 1, speed: 23 } });
  assert.deepEqual(tones, []);
  for (let i = 0; i < 25; i++) move({});
  assert.equal(tones.length, 2);
  assert.ok(tones[1][0] > tones[0][0] && tones[1][1] > tones[0][1]);
  move({ reefing: false });
  move({ reefing: true, canopyLanding: { eta: 0.8, at: 2, speed: 9 } });
  assert.equal(tones.length, 2);
  move({ canopyLanding: { eta: 0.8, at: 2, speed: 20 } });
  assert.equal(tones.length, 4);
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

test("traverse follows signed turret motion across reversals and brakes once on settling", () => {
  const { audio, ctx, sources } = fieldBench("slew slewStop");
  const tank = { id: "orca" };
  audio.traverse({ id: "kite" }, 1);
  audio.traverse({ ...tank, ai: true }, -2);
  audio.traverse(tank, 0.018);
  assert.equal(sources.length, 0);
  audio.traverse(tank, 0.67);
  const drive = audio.slew;
  assert.ok(drive.pan.value < 0 && drive.level.value > 0);
  const slow = drive.rate.value;
  ctx.currentTime += 0.007;
  audio.traverse(tank, 0); // A frame between physics ticks.
  ctx.currentTime += 0.007;
  audio.traverse(tank, -2.8);
  assert.equal(audio.slew, drive);
  assert.ok(drive.pan.value > 0 && drive.rate.value > slow);
  ctx.currentTime += 0.36;
  audio.traverse(tank, 0);
  audio.traverse(null);
  assert.equal(audio.slew, null);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["slew", "slewStop"],
  );
  assert.ok(drive.source.stopAt > ctx.currentTime);
  assert.ok(sources[1].startAt > ctx.currentTime);
  audio.setVolume(0);
  assert.equal(audio.driveTails.size, 0);
  assert.ok(sources.every((s) => s.stopAt === ctx.currentTime));
  audio.traverse(tank, 1.32);
  assert.equal(sources.length, 2);
  audio.setVolume(1);
  audio.traverse({ id: "bison" }, -1.47);
  ctx.suspend = () => (ctx.state = "suspended");
  audio.pause();
  assert.equal(sources[2].stopAt, ctx.currentTime);
  assert.equal(audio.slew, null);
  audio.traverse(tank, 1);
  assert.equal(sources.length, 3);
});

function fieldBench(names) {
  const mock = bench();
  mock.audio.beds = {
    foley: Object.fromEntries(names.split(" ").map((name) => [name, [name]])),
  };
  return mock;
}

test("the beacon unclamps before a pass and snaps into place after a catch", () => {
  for (const [action, sounds] of [
    ["passCase", ["latch", "cloth", "catch"]],
    ["takeCase", ["cloth", "catch", "latch"]],
  ]) {
    const { audio, ctx, sources } = fieldBench("cloth catch latch");
    audio.motion(action);
    assert.deepEqual(
      sources.map((source) => source.buffer),
      sounds,
    );
    const [first, middle, last] = sources.map((source) => source.startAt);
    assert.ok(
      first <= ctx.currentTime + 0.01 && first < middle && middle < last,
    );
    assert.ok(last < ctx.currentTime + 0.32);
    ctx.suspend = () => (ctx.state = "suspended");
    audio.pause();
    assert.equal(ctx.state, "suspended");
    audio.clearFront();
    assert.ok(sources.every((source) => source.stopAt === ctx.currentTime));
  }
});

test("a mantle catches the rim before planting and settling on the same material", () => {
  for (const [surface, grip] of [
    ["wood", "gripWood"],
    ["metal", "gripMetal"],
  ]) {
    const { audio, ctx, sources } = fieldBench(
      "cloth swish " + grip + " " + surface,
    );
    audio.motion("vault", surface);
    const hand = sources.at(-1);
    assert.ok(
      hand.startAt > ctx.currentTime && hand.startAt < ctx.currentTime + 0.16,
    );
    ctx.currentTime += 0.45;
    audio.step(surface, true, false);
    ctx.currentTime += 0.27;
    audio.step(surface);
    assert.deepEqual(
      sources.map((s) => s.buffer),
      ["cloth", "swish", grip, surface, "cloth", surface],
    );
    audio.jump(true, surface);
    assert.deepEqual(
      sources.slice(-3).map((s) => s.buffer),
      [surface, surface, "cloth"],
    );
  }
  const { audio, sources } = fieldBench("cloth swish slab");
  audio.motion("vault", "sand");
  assert.equal(
    sources.at(-1).buffer,
    "slab",
    "a low wall keeps its original contact",
  );
});

function coastalBench() {
  const mock = fieldBench(
    "shearwater foghorn crickets thunder sand sight cloth swish strike rifle",
  );
  const { audio, ctx } = mock;
  ctx.createOscillator = () => ({
    connect() {},
    start() {},
    frequency: param(),
  });
  ctx.suspend = () => (ctx.state = "suspended");
  ctx.resume = () => (ctx.state = "running");
  audio.output = ctx.createGain();
  audio.rainGain = ctx.createGain();
  audio.wet = ctx.createGain();
  audio.early = ctx.createGain();
  audio.damper = ctx.createBiquadFilter();
  audio.coast = new Coast(ctx, audio.remote, "wind", "spray");
  audio.active = true;
  audio.forecast(0, false);
  const ear = { x: -21, y: 1.62, z: 60, stamina: 88 };
  const frame = (elapsed = 0, yaw = 0, inside = false) => {
    ctx.currentTime += elapsed;
    audio.setListener(ear, yaw, inside, [], ear);
  };
  return { ...mock, coast: audio.coast, ear, frame };
}

test("the foreground stays silent in a storm menu; deploy, pause and exit gate the coast separately from music", async () => {
  const { audio, coast, ctx, frame, ear, sources } = coastalBench();
  audio.forecast(1, true);
  const n = sources.length;
  frame(21);
  audio.thunder(-1);
  assert.equal(coast.out.gain.value, 0);
  assert.equal(sources.length, n);
  audio.clearFront(true);
  ear.x = -103;
  frame();
  assert.ok(coast.out.gain.value > 0 && coast.wash.value > 0);
  frame(7);
  assert.equal(sources.at(-1).buffer, "foghorn");
  const horn = coast.nextHorn;
  audio.pause();
  assert.equal(coast.calls.size, 0);
  assert.equal(coast.out.gain.value, 0);
  assert.equal(ctx.state, "suspended");
  assert.ok(sources.at(-1).stopAt < ctx.currentTime + 0.06);
  await audio.unlock();
  frame(9);
  assert.equal(coast.nextHorn, horn);
  assert.equal(sources.length, n + 1);
  audio.clearFront();
  frame(75);
  assert.equal(coast.out.gain.value, 0);
  assert.equal(coast.calls.size, 0);
  assert.equal(audio.score.cue, "silence");
});

test("day birds, dusk scrub and the western fog signal take turns; weather, interiors and mute cut stale calls", () => {
  const { audio, coast, ctx, ear, frame, sources } = coastalBench();
  audio.clearFront(true);
  frame();
  const day = coast.wind.value;
  frame(7);
  const bird = sources.at(-1);
  assert.equal(bird.buffer, "shearwater");
  audio.forecast(0, true);
  assert.ok(coast.wind.value < day && bird.stopAt < ctx.currentTime + 0.06);
  frame(7);
  const insect = sources.at(-1);
  assert.equal(insect.buffer, "crickets");
  audio.forecast(0.75, true);
  assert.ok(insect.stopAt < ctx.currentTime + 0.06);
  ear.x = 152;
  frame(40);
  assert.equal(coast.calls.size, 0);
  ear.x = -105;
  frame(40);
  const horn = sources.at(-1);
  assert.equal(horn.buffer, "foghorn");
  frame(0.16, 0, true);
  assert.ok(horn.stopAt < ctx.currentTime + 0.06);
  assert.equal(coast.wash.value, 0);
  frame(6);
  audio.forecast(0, true);
  audio.clearFront(true);
  ear.x = -21;
  frame(7);
  const last = sources.at(-1);
  assert.equal(last.buffer, "crickets");
  audio.setVolume(0);
  assert.ok(last.stopAt < ctx.currentTime + 0.06);
  frame(111);
  assert.equal(coast.out.gain.value, 0);
  assert.equal(sources.at(-1), last);
  audio.setVolume(0.65);
  frame(0.2);
  assert.ok(coast.out.gain.value > 0 && !coast.calls.size);
});

test("the surf faces the channel, recedes on a causeway and makes space for nearby steps", () => {
  const { audio, coast, ear, frame, sources } = coastalBench();
  audio.clearFront(true);
  ear.x = 107;
  frame();
  const open = coast.wash.value;
  assert.ok(coast.pan.value > 0.5);
  frame(0.15, Math.PI);
  assert.ok(coast.pan.value < -0.5);
  ear.z = -12;
  frame(0.15);
  assert.ok(coast.wash.value < open * 0.7);
  ear.z = 60;
  frame(0.15);
  const before = coast.out.gain.value;
  audio.step("sand", false, { x: 115, y: 0, z: 59 });
  frame(0.05);
  assert.equal(sources.at(-1).buffer, "sand");
  assert.ok(coast.out.gain.value < before * 0.67);
  frame(0.58);
  assert.equal(coast.out.gain.value, before);
  ear.y = 55;
  frame(7);
  assert.equal(coast.wash.value, 0);
  assert.equal(coast.calls.size, 0);
});

test("sighting and fire suppress wildlife without consuming a cue or interrupting the local action", () => {
  const { audio, coast, ear, frame, sources } = coastalBench();
  audio.clearFront(true);
  ear.ads = 0.68;
  frame(7);
  assert.equal(coast.calls.size, 0);
  assert.equal(sources.at(-1).buffer, "sight");
  ear.ads = 0;
  frame(1);
  frame(3);
  assert.equal(coast.calls.size, 1);
  const bird = sources.at(-1);
  audio.gun("rifle", { x: ear.x + 11, y: 1.6, z: ear.z });
  frame(0.021);
  assert.equal(sources.at(-1).buffer, "rifle");
  assert.ok(bird.stopAt && !coast.calls.size);
  audio.score.voice = {};
  frame(60);
  assert.equal(coast.calls.size, 0);
});

test("a squad falls behind the player's own steps; a nearby flanker keeps a voice", () => {
  const { audio, sources } = fieldBench("sand");
  const contact = (x, team) => ({ x, y: 0.2, z: 0, team });
  const level = () => audio.effects.get(sources.at(-1)).value;
  audio.step("sand");
  const own = level();
  audio.step("sand", true, contact(4, 1));
  const near = level();
  audio.step("sand", true, contact(11, 1));
  const far = level();
  audio.step("sand", true, contact(11, -1));
  assert.ok(own > near && near > far * 2 && level() > far * 2);
  audio.step("sand", true, contact(18, 1));
  assert.equal(sources.length, 4);
  audio.listener.y = 39;
  audio.step("sand", true, contact(0, -1));
  assert.equal(sources.length, 4, "directly below an airborne listener");
  audio.listener.y = 1.62;
  audio.voices = 40;
  audio.step("sand", true, contact(4, 1));
  audio.step("sand", true, contact(4, -1));
  assert.equal(sources.length, 5);
  assert.equal(audio.voices, 41);
});

test("a swing is just cloth and air until a real buttstock contact", () => {
  const { audio, ctx, sources } = fieldBench("swish cloth strike");
  audio.motion("melee");
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["swish", "cloth"],
  );
  ctx.currentTime += 0.1;
  audio.motion("strike");
  assert.equal(sources.at(-1).buffer, "strike");
  assert.equal(sources.at(-1).startAt, ctx.currentTime);
  audio.setVolume(0);
  audio.motion("strike");
  assert.equal(sources.length, 3);
});

test("quayside reflections follow wall distance, side and broken cover", () => {
  const ear = { x: 0, y: 1.6, z: 0, yaw: 0 };
  const walls = indexWalls([
    box(-3, 0, 0.2, 3, 10, 0, { surface: "metal" }),
    box(12, 0, 0.2, 3, 16),
  ]);
  const taps = reflections(ear, walls);
  assert.equal(taps.length, 2);
  assert.ok(taps[0].pan < -0.7 && taps[1].pan > 0.7);
  assert.ok(taps[0].gain > taps[1].gain && taps[0].rate > taps[1].rate);
  assert.ok(taps[0].delay > 0.016 && taps[1].delay > taps[0].delay * 3);
  walls[0].disabled = true;
  const remaining = reflections(ear, walls);
  assert.equal(remaining.length, 1);
  assert.ok(remaining[0].pan > 0);
  ear.yaw = Math.PI;
  assert.ok(reflections(ear, walls)[0].pan < 0);
  walls[1].disabled = true;
  assert.deepEqual(reflections(ear, walls), []);
});

test("local returns follow steel, timber, overhead cover and the far bank; distant actors add no copies", () => {
  const { audio, ctx, sources } = fieldBench(
    "rifle cycle steelReturn timberReturn roomReturn shoreReturn",
  );
  const ear = { x: 0, y: 1.63, z: 0 };
  const walls = indexWalls([
    box(-3, 0, 0.3, 4, 12, 0, { surface: "metal" }),
    box(5, 0, 0.3, 4, 12, 0, { surface: "wood" }),
    box(0, 0, 10, 0.3, 12, 3.81),
    box(-44, 0, 2, 12, 58),
  ]);
  audio.damper = ctx.createBiquadFilter();
  audio.wet = ctx.createGain();
  audio.early = ctx.createGain();
  audio.setListener(ear, 0, true, walls);
  audio.gun("rifle");
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["rifle", "cycle", "steelReturn", "timberReturn", "roomReturn"],
  );
  assert.ok(
    sources[4].startAt > ctx.currentTime &&
      sources[4].startAt < sources[2].startAt,
  );
  for (const b of walls.slice(0, 3)) b.disabled = true;
  audio.setListener(ear, 0, false, walls);
  audio.gun("rifle");
  assert.equal(sources.at(-1).buffer, "shoreReturn");
  assert.ok(sources.at(-1).startAt > ctx.currentTime + (2 * 42) / 343);
  audio.gun("rifle", { x: 0, y: 1.7, z: -36 });
  assert.equal(sources.length, 9);
  assert.equal(sources[8].buffer, "rifle");
});

test("a delayed source reopens when cover falls; a listener turn softens rear arrivals", () => {
  const { audio, ctx, filters } = bench();
  const ear = { x: 0, y: 1.6, z: 0 },
    wall = box(0, -8, 7, 3, 0.6);
  const walls = indexWalls([wall]);
  audio.setListener(ear, 0, false, walls);
  const source = audio.bus({ x: 0, y: 1.6, z: -40 });
  const [emit] = audio.emitters;
  const low = filters[0].frequency.value;
  wall.disabled = true;
  ctx.currentTime += 0.108;
  assert.ok(ctx.currentTime <= source.arrival + 0.001);
  audio.setListener(ear, 0, false, walls);
  const front = filters[0].frequency.value;
  assert.ok(front > low * 3 && emit.fader.value > 2);
  ctx.currentTime += 0.04;
  audio.setListener(ear, Math.PI, false, walls);
  assert.ok(filters[0].frequency.value < front * 0.4);
  source.close();
  assert.equal(audio.emitters.size, 0);
});

test("remote gun returns split after cover but before pan; a bolt never fires at the listener", () => {
  const { audio, ctx, sources } = fieldBench("rifle cannon latch");
  const make = ctx.createGain;
  const nodes = [];
  audio.wet = make();
  ctx.createGain = () => {
    const node = make();
    node.outputs = [];
    node.connect = (dest) => node.outputs.push(dest);
    node.disconnect = () => (node.outputs.length = 0);
    nodes.push(node);
    return node;
  };
  const send = () => nodes.filter((n) => n.outputs.includes(audio.wet)).at(-1);
  audio.gun("rifle", { x: -4, y: 1, z: 0 });
  const near = send();
  const [voice] = audio.emitters;
  const fader = nodes.find((n) => n.gain === voice.fader);
  assert.ok(fader.outputs.includes(near) && voice.pan.value < 0);
  audio.gun("rifle", { x: 96, y: 1, z: 0 });
  assert.ok(send().gain.value > 2 * near.gain.value);
  audio.pulse({
    id: "orca",
    chassis: FLEET.orca,
    x: 12,
    y: 0,
    z: -8,
    power: { ap: true },
    ai: true,
  });
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["rifle", "rifle", "cannon"],
  );
  for (const source of sources) {
    source.onended();
    source.finish();
  }
  assert.equal(send(), undefined);
  assert.equal(audio.emitters.size, 0);
});

test("only the local gun cycles or locks, and the pump follows the action event", () => {
  const { audio, ctx, sources } = fieldBench(
    "rifle cycle lock low shotgun shell pump return",
  );
  for (const mag of [14, 3, 2, 1, 0]) {
    audio.gun("rifle", null, mag);
    ctx.currentTime += 0.095;
  }
  assert.deepEqual(
    sources.filter((s) => s.buffer !== "rifle").map((s) => s.buffer),
    ["cycle", "low", "low", "low", "lock"],
  );
  assert.ok(sources[3].playbackRate.value < sources[5].playbackRate.value);
  const n = sources.length;
  audio.gun("rifle", { x: 10, y: 1.7, z: 0 }, 0);
  audio.gun("shotgun", null, 0);
  assert.equal(sources.length, n + 2);
  ctx.currentTime += 0.218;
  audio.motion("pump");
  audio.motion("shell");
  assert.deepEqual(
    sources.slice(n).map((s) => s.buffer),
    ["rifle", "shotgun", "pump", "shell"],
  );
  for (const s of sources) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
  assert.equal(audio.effects.size, 0);
});

test("the coaxial belt fires once per shot without a soldier's lock or low-mag cue", () => {
  const { audio, ctx, sources } = fieldBench(
    "coax return cycle turret rifle cannon",
  );
  for (let i = 0; i < 12; i++) {
    audio.gun("coax", null, i % 4);
    ctx.currentTime += 0.084;
  }
  assert.equal(sources.length, 12);
  assert.ok(sources.every((s) => s.buffer === "coax"));
  audio.gun("turret");
  audio.gun("rifle");
  audio.pulse({ id: "orca", chassis: FLEET.orca });
  assert.deepEqual(
    sources.slice(12).map((s) => s.buffer),
    ["turret", "cycle", "rifle", "cycle", "cannon"],
  );
  audio.walls = indexWalls([box(-3, 0, 0.2, 3, 10)]);
  audio.gun("coax");
  assert.deepEqual(
    sources.slice(-2).map((s) => s.buffer),
    ["coax", "return"],
  );
  audio.gun("coax", { x: 6, y: 1, z: 0 });
  assert.equal(sources.at(-1).buffer, "coax");
  assert.equal(sources.length, 20);
});

test("belt heat is independent of a locked main gun and readiness stays on the selected sight", () => {
  const { audio, sources } = fieldBench("vent catch");
  const aux = { selected: true, lock: false };
  const tank = { chassis: FLEET.orca, power: { locked: true, aux } };
  audio.driveCues(tank);
  for (const lock of [true, true, false, false, true]) {
    aux.lock = lock;
    audio.driveCues(tank);
  }
  aux.selected = false;
  aux.lock = false;
  audio.driveCues(tank);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["vent", "catch", "vent"],
  );
});

function casualtyBench() {
  const mock = fieldBench("blast shock hurt pulse fallKit riseKit breath");
  const { audio, ctx } = mock;
  ctx.suspend = () => (ctx.state = "suspended");
  ctx.resume = () => (ctx.state = "running");
  audio.output = ctx.createGain();
  audio.active = true;
  audio.clearFront(true);
  audio.hearing = new FieldHearing(ctx, audio.remote, ctx.createGain());
  const curves = audio.hearing.paths.map(([param]) => {
    const events = [];
    param.cancelScheduledValues = (time) => {
      while (events.at(-1)?.time >= time) events.pop();
    };
    param.setTargetAtTime = (value, time, ease) =>
      events.push({ value, time, ease });
    param.setValueAtTime = (value, time) => events.push({ value, time });
    return events;
  });
  return { ...mock, curves };
}

test("only exposed nearby impacts narrow the field, after the initial crack", () => {
  const { audio, ctx, sources, curves } = casualtyBench();
  const [side, mono, shelf] = curves;
  const ear = { x: 0, y: 1.5, z: 0 };
  const near = { ...ear, x: 7 };
  audio.setListener(ear, 0, false, [box(3.5, 0, 0.7, 4, 4)]);
  audio.explosion(near);
  audio.setListener(ear, 0, false, [box(0.8, 0, 0.2, 3, 4)]);
  audio.explosion({ ...ear, x: 1.7 });
  audio.setListener(ear, 0, false, []);
  audio.explosion({ ...near, x: 27 });
  audio.resonance(near, 3);
  audio.resonance(near, 12, true);
  assert.equal(side.length, 0, "cover, distance, small hit and onboard skill");
  audio.voices = 49;
  audio.explosion(near);
  assert.equal(side.length, 0, "a dropped sound cannot deafen the player");
  audio.voices = sources.length;
  audio.explosion(near);
  assert.ok(side[0].time > sources.at(-1).startAt + 0.02);
  assert.ok(side[0].value < 0.6 && mono[0].value > 0 && shelf[0].value < -5);
  assert.ok(side[1].time < ctx.currentTime + 0.2 && side[1].ease < 0.13);
  assert.deepEqual(
    curves.map((line) => line[1].value),
    [1, 0, 0],
  );
  const first = side[0];
  for (let n = 0; n < 8; n++) audio.explosion(near);
  assert.equal(side[0], first);
  assert.equal(side.length, 2, "a volley does not extend recovery");
  ctx.currentTime += 1;
  audio.enclosed = true;
  audio.resonance(near, 12);
  assert.ok(side[2].value > first.value && side[2].value < 1);
});

test("a fatal blast settles into downed hearing; revival is one dry return, not another hit", () => {
  const { audio, sources, ctx, curves } = casualtyBench();
  const [side] = curves;
  audio.casualty("revived");
  audio.casualty("unknown");
  assert.equal(sources.length, 0);
  audio.hurt(0, 21);
  assert.equal(audio.vitals.size, 2);
  ctx.currentTime += 0.1;
  audio.explosion({ x: 2, y: 0, z: 0 });
  const [attack, release] = side;
  audio.casualty("down");
  audio.casualty("down");
  assert.ok(sources.slice(1, 3).every((s) => s.stopAt === ctx.currentTime));
  assert.equal(sources.at(-1).buffer, "fallKit");
  assert.equal(audio.vitals.size, 1);
  assert.equal(side[0], attack);
  assert.equal(side[1].time, release.time);
  assert.ok(side[1].value > attack.value && side[1].value < 1);
  ctx.currentTime += 1;
  audio.explosion({ x: 1, y: 0, z: 0 });
  assert.equal(side.length, 2, "do not bury the rescue a second time");
  audio.casualty("revived");
  audio.casualty("revived");
  assert.deepEqual(
    sources.slice(4).map((s) => s.buffer),
    ["fallKit", "blast", "riseKit"],
  );
  assert.deepEqual(
    curves.map((line) => line.at(-1).value),
    [1, 0, 0],
  );
  assert.equal(audio.lastBreath, ctx.currentTime);
  const rise = sources.at(-1);
  audio.casualty("deploy");
  assert.equal(rise.stopAt, ctx.currentTime);
  assert.equal(
    sources.at(-1),
    rise,
    "a fresh deployment makes no revival sound",
  );
});

test("pausing retires scheduled pulses and pressure; mute and map changes leave no stale kit", async () => {
  const { audio, sources, ctx, curves } = casualtyBench();
  audio.hurt(0, 28);
  audio.explosion({ x: 3, y: 0, z: 0 });
  audio.pause();
  assert.equal(audio.vitals.size, 0);
  assert.ok(sources.slice(1, 3).every((s) => s.stopAt === ctx.currentTime));
  assert.deepEqual(
    curves.map((line) => line.at(-1).value),
    [1, 0, 0],
  );
  await audio.unlock();
  assert.equal(sources.length, 4);
  audio.casualty("down");
  const fall = sources.at(-1);
  audio.setVolume(0);
  assert.equal(fall.stopAt, ctx.currentTime);
  audio.casualty("revived");
  audio.setVolume(0.65);
  assert.equal(sources.at(-1), fall);
  audio.casualty("down");
  const nextFall = sources.at(-1);
  audio.clearFront();
  audio.casualty("down");
  assert.equal(nextFall.stopAt, ctx.currentTime);
  assert.equal(sources.at(-1), nextFall);
  assert.equal(audio.downed, false);
  assert.deepEqual(
    curves.map((line) => line.at(-1).value),
    [1, 0, 0],
  );
});

test("wreck landing speed drives the spatial crunch or splash without starting a second concussion", () => {
  const { audio, sources } = fieldBench("airframe ditching");
  const hit = { x: 28, y: 0.24, z: 9 };
  audio.crash(hit, false, 0);
  audio.crash(hit, false, 0.22);
  audio.crash(hit, false, 0.94);
  audio.crash(hit, true, 0.94);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["airframe", "airframe", "ditching"],
  );
  assert.ok(
    audio.effects.get(sources[0]).value < audio.effects.get(sources[1]).value,
  );
  assert.ok(sources[0].playbackRate.value > sources[1].playbackRate.value);
  hit.x = 120;
  assert.ok([...audio.emitters].every((e) => e.x === 28));
});

test("a real breach adds one delayed rubble bed, scaling without another blast", () => {
  const { audio, sources } = fieldBench("blast breach");
  const here = { x: 21, y: 1.3, z: -9 };
  audio.explosion(here);
  audio.breach(here, 0);
  audio.breach(here, 1);
  audio.breach(here, 7);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["blast", "breach", "breach"],
  );
  assert.ok(sources[1].startAt > sources[0].startAt + 0.05);
  assert.ok(sources[2].playbackRate.value < sources[1].playbackRate.value);
  assert.ok(
    audio.effects.get(sources[2]).value > audio.effects.get(sources[1]).value,
  );
  here.x = -3;
  assert.ok([...audio.emitters].every((e) => e.x === 21 && e.pan.value > 0));
});

test("a ricochet leaves the hit point, stops at the next surface and follows a turn", () => {
  const { audio, ctx, sources } = fieldBench("clang ricochet");
  const ear = { x: 0, y: 1, z: 0 },
    hit = { x: -4, y: 1, z: -5 },
    dir = { x: 1, y: 0, z: 0 };
  audio.setListener(ear, 0);
  audio.impact("metal", hit);
  audio.ricochet(hit, dir, 8);
  const [steel, fragment] = audio.emitters;
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["clang", "ricochet"],
  );
  assert.ok(sources[1].startAt > sources[0].startAt && fragment.pan.value < 0);
  hit.x = 42;
  dir.x = -1;
  ctx.currentTime += 0.059;
  audio.setListener(ear, 0);
  assert.ok(fragment.x > 0 && fragment.x < 4 && fragment.pan.value > 0);
  assert.ok(steel.pan.value < 0 && steel.x === -4);
  ctx.currentTime += 0.071;
  audio.setListener(ear, Math.PI);
  assert.ok(fragment.pan.value < 0 && steel.pan.value > 0);
  assert.ok(Math.abs(fragment.x - 4) < 1e-6 && !fragment.flight);
  ctx.currentTime += 0.063;
  audio.setListener(ear, 0);
  assert.ok(Math.abs(fragment.x - 4) < 1e-6 && fragment.pan.value > 0);
});

test("repeated strikes on the same steel surface recede without dulling a fresh target", () => {
  const { audio, ctx, sources } = fieldBench("clang");
  const strike = (x, dt) => {
    ctx.currentTime += dt;
    audio.impact("metal", { x, y: 1, z: -5 });
    return audio.effects.get(sources.at(-1)).value;
  };
  const first = strike(6, 0);
  assert.ok(strike(6, 0.084) < first * 0.65);
  assert.equal(strike(-6, 0.084), first);
  assert.equal(strike(-6, 0.246), first);
  assert.equal(sources.length, 4);
});

test("rapid deflections are bounded, while map changes and muting retire travelling cues", () => {
  const { audio, ctx, sources } = fieldBench("coax breach ricochet");
  const here = { x: 0, y: 1, z: -1 },
    dir = { x: 0, y: 1, z: 0 };
  audio.ricochet(here, dir, 0.1);
  audio.ricochet({ ...here, z: -103 }, dir);
  assert.equal(sources.length, 0);
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 8; n++) audio.ricochet(here, dir);
    ctx.currentTime += 0.084;
  }
  assert.equal(sources.length, 4);
  assert.equal(audio.emitters.size, 4);
  audio.breach({ ...here, x: 38 }, 2);
  audio.clearFront();
  assert.equal(audio.effects.size, 0);
  assert.ok(sources.every((s) => s.stopAt < ctx.currentTime + 0.05));
  audio.ricochet(here, dir);
  assert.equal(sources.length, 6);
  audio.setVolume(0);
  assert.ok(sources.at(-1).stopAt < ctx.currentTime + 0.05);
  const tryAll = () => {
    audio.breach(here, 5);
    audio.ricochet(here, dir);
    audio.gun("coax");
  };
  tryAll();
  audio.setVolume(1);
  ctx.state = "suspended";
  tryAll();
  assert.equal(sources.length, 6);
  for (const source of sources) {
    source.onended();
    source.finish();
  }
  assert.equal(audio.emitters.size, 0);
  assert.equal(audio.voices, 0);
});

test("cartridges, fragments and thrown objects keep their material, not one generic clang", () => {
  const { audio, ctx, sources } = fieldBench(
    "chip splinter spatter dirt clang bounce sink brass plip husk",
  );
  const here = { x: -4, y: 0, z: 5 };
  for (let i = 0; i < 9; i++)
    audio.impact("slab", { ...here, x: here.x + i * 0.051 });
  assert.equal(sources.length, 1);
  for (const surface of ["wood", "water", "sand", "metal"])
    audio.impact(surface, here);
  audio.bounce("slab", here, 1);
  const first = audio.effects.get(sources.at(-1)).value;
  audio.bounce("slab", here, 3);
  assert.ok(audio.effects.get(sources.at(-1)).value < first * 0.5);
  audio.bounce("grass", here, 1);
  for (const surface of ["metal", "sand", "water"]) {
    audio.casing(surface, here, "ar");
    audio.casing(surface, here, "ar");
    ctx.currentTime += 0.12;
  }
  assert.deepEqual(
    sources.map((s) => s.buffer),
    [
      "chip",
      "splinter",
      "spatter",
      "dirt",
      "clang",
      "bounce",
      "bounce",
      "sink",
      "brass",
      "husk",
      "plip",
    ],
  );
});

test("paired flares kick in stereo on board, with one distant source for bystanders", () => {
  const { audio, ctx, sources } = fieldBench("flares");
  audio.flares();
  assert.equal(sources.length, 2);
  assert.ok(sources[1].startAt - sources[0].startAt > 0.03);
  audio.flares({ x: 64, y: 21, z: 40 });
  assert.equal(sources.length, 3);
  assert.ok(sources[2].startAt - ctx.currentTime > 0.12);
  audio.clearFront();
  for (const s of sources) assert.ok(s.stopAt <= ctx.currentTime + 0.05);
});

test("pressure recovers, passes are bounded and no scheduled front sound leaks to the next map", () => {
  const { audio, ctx, sources } = fieldBench(
    "whip smoke blast breath spot send arrive arm clear select",
  );
  const here = { x: 0, y: 1.62, z: 0 },
    pos = { x: -1, y: 1.7, z: 0.5 };
  audio.pressureFilter = ctx.createGain();
  audio.setListener(here, 0, false, [], { pressure: 0.87, stamina: 91 });
  assert.ok(audio.pressureFilter.gain.value < -4);
  audio.setListener(here, 0, false, [], { pressure: 0, stamina: 91 });
  assert.equal(audio.pressureFilter.gain.value, 0);
  for (let j = 0; j < 19; j++) audio.pass(pos, { x: 1, z: 0 });
  assert.equal(sources.filter((s) => s.buffer === "whip").length, 1);
  for (const kind of [
    "spot",
    "send",
    "arrive",
    "arm",
    "clear",
    "select",
    "constructor",
  ]) {
    audio.radio(kind);
    audio.radio(kind);
  }
  assert.equal(audio.transmissions.size, 4);
  audio.smoke({ x: 64, y: 0, z: 18 });
  audio.explosion({ x: 30, y: 0, z: 7 });
  assert.ok(sources.at(-1).startAt > ctx.currentTime);
  audio.clearFront();
  assert.equal(audio.effects.size, 0);
  assert.equal(audio.transmissions.size, 0);
  for (const s of sources) {
    assert.ok(s.stopAt <= ctx.currentTime + 0.05);
    s.onended();
    s.finish();
  }
  assert.equal(audio.emitters.size, 0);
  assert.equal(audio.voices, 0);
});

test("a busy front preserves local fire and confirms behind a separate voice ceiling", () => {
  const { audio, sources } = fieldBench("rifle cycle down");
  for (let j = 0; j < 256; j++)
    audio.gun("rifle", { x: 15, y: 1.6, z: j % 11 });
  assert.ok(sources.length > 0 && audio.voices <= 44);
  audio.gun("rifle", null, 25);
  audio.confirm(true, false, 1);
  assert.deepEqual(
    sources.slice(-3).map((s) => s.buffer),
    ["rifle", "cycle", "down"],
  );
  for (const source of sources) {
    source.onended();
    source.finish();
  }
  assert.equal(audio.voices, 0);
});

test("convoy loops follow relative motion and retire on replacement, destruction and map exit", () => {
  const { ctx, sources } = bench();
  const update = trafficMixer(ctx, {}, null, {
    road: "truck",
    air: "helicopter",
    jet: "turbine",
  });
  const ear = { x: 0, y: 1.6, z: 0, yaw: 0 };
  const truck = {
    x: 0,
    y: 0,
    z: -30,
    enabled: true,
    ai: true,
    rpm: 0.8,
    chassis: FLEET.atlas,
  };
  const heli = { ...truck, y: 11, chassis: FLEET.kite };
  const jet = { ...truck, y: 21, chassis: FLEET.peregrine };
  update([truck], ear);
  const steady = sources[0].playbackRate.value;
  ear.z = -3;
  ctx.currentTime += 0.1;
  update([truck], ear);
  assert.ok(sources[0].playbackRate.value > steady);
  ctx.currentTime += 0.1;
  update([heli, jet], ear);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["truck", "helicopter", "turbine"],
  );
  assert.ok(sources[0].stopAt > ctx.currentTime);
  heli.destroyed = true;
  ctx.currentTime += 0.1;
  update([heli, jet], ear);
  assert.ok(sources[1].stopAt && !sources[2].stopAt);
  update(null);
  assert.equal(sources[2].stopAt, ctx.currentTime);
  assert.equal(sources[0].stopAt, ctx.currentTime, "map exit cuts old tails");
  assert.equal(
    sources[1].stopAt,
    ctx.currentTime,
    "map exit cuts recent tails",
  );
});

test("Doppler starts on approach, reverses on a pass and cancels at matching velocity", () => {
  const { ctx, sources } = bench();
  const mix = trafficMixer(ctx, {}, null, { road: "truck" });
  const ear = { x: 0, y: 1, z: 0, yaw: 0 };
  const truck = {
    x: 0,
    y: 0,
    z: 10,
    yaw: 0,
    speed: 15,
    ai: true,
    rpm: 0.8,
    chassis: FLEET.atlas,
  };
  const rate = () => {
    ctx.currentTime += 0.1;
    mix([truck], ear);
    return sources[0].playbackRate.value;
  };
  const approaching = rate();
  truck.z = -10;
  const receding = rate();
  truck.z -= 1.5;
  ear.z -= 1.5;
  const matching = rate();
  truck.speed = 0;
  const still = rate();
  assert.ok(approaching > still && still > receding);
  assert.ok(Math.abs(matching - still) < 1e-6);
  ear.z = -34;
  assert.equal(rate(), still, "a respawn is not a fly-by");
  assert.equal(sources.length, 1);
});

test("air contact loses intake hiss with distance, cover and cabin without changing loops", () => {
  const { ctx, sources, filters } = bench();
  const mix = trafficMixer(ctx, {}, null, { air: "disk", tilt: "fans" });
  const ear = { x: 0, y: 1, z: 0, yaw: 0 };
  const ship = { x: 0, y: 4, z: -12, chassis: FLEET.kite, ai: true, rpm: 1 };
  const cutoff = (inside = false, walls = []) => {
    ctx.currentTime += 0.17;
    mix([ship], ear, inside, walls);
    return filters[0].frequency.value;
  };
  const clear = cutoff();
  ship.z = -89;
  assert.ok(cutoff() < clear * 0.3);
  ship.z = -12;
  assert.ok(cutoff(true) < clear * 0.15);
  const wall = box(0, -6, 12, 12, 0.5);
  assert.ok(cutoff(false, indexWalls([wall])) < clear * 0.12);
  wall.disabled = true;
  assert.equal(cutoff(false, [wall]), clear);
  assert.equal(sources.length, 1);
  ctx.currentTime += 0.17;
  mix([{ ...ship, chassis: FLEET.osprey }], ear);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["disk", "fans"],
  );
  assert.ok(sources[1].playbackRate.value < sources[0].playbackRate.value);
});

test("a broken terminal hold sounds once over the hit, distinct from the countdown, and never survives a retry", () => {
  const { audio, sources, ctx } = fieldBench("cutout arm clear");
  audio.radio("cutout");
  audio.radio("cutout");
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["cutout"],
  );
  audio.radio("clear");
  assert.equal(sources.at(-1).buffer, "clear");
  assert.ok(sources[0].stopAt <= ctx.currentTime + 0.05);
  audio.clearFront();
  assert.equal(audio.transmissions.size, 0);
  audio.radio("cutout");
  assert.equal(sources.length, 3);
});

test("terminal pips are local, independent and once per second, with a double cue at two", () => {
  const { audio, ctx, sources } = fieldBench("timer urgent blackout");
  const a = { id: "A", x: -11, y: 1.1, z: -6 },
    b = { id: "B", x: 19, y: 1.1, z: -5 };
  audio.countdown(a, null);
  audio.countdown(a, 5.01);
  audio.countdown({ x: 46, y: 2, z: 7 }, 3);
  assert.equal(sources.length, 0);
  for (let i = 5; i > 0; i--) {
    for (let k = 0; k < 120; k++) {
      audio.countdown({ ...a }, i - k / 120);
      if (i === 4) audio.countdown(b, i - k / 120);
      ctx.currentTime += 1 / 120;
    }
  }
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["timer", "timer", "timer", "timer", "urgent", "urgent"],
  );
  assert.ok(sources[1].playbackRate.value > sources[0].playbackRate.value);
  audio.countdown(a, 0);
  audio.blackout(a);
  assert.equal(sources.at(-1).buffer, "blackout");
  assert.equal(sources.length, 7);
  audio.clearFront();
  assert.equal(audio.terminals.size, 0);
  audio.countdown(a, 0.32);
  assert.equal(sources.at(-1).buffer, "urgent");
});

function relayBench() {
  const mock = fieldBench(
    "rlProps rlLink rlLock rlZoom rlCast rlPod rlDive rlStrike clang splinter spatter",
  );
  const { audio, ctx } = mock;
  audio.windBed = "wind";
  ctx.suspend = () => {
    ctx.state = "suspended";
  };
  const rack = { x: 0, y: 0, z: 89 };
  const g = {
    time: ctx.currentTime,
    mode: "training",
    player: {},
    world: { limit: 320, obstacles: [] },
    rainline: { rack, sight: { live: true }, ready: 0 },
    rockets: [],
    stats: { shots: 0 },
  };
  assert.equal(fireRainline(g, { x: -41, z: -53 }, { x: 41, z: -53 }), true);
  const eye = { x: 0, y: 8, z: -53 };
  audio.setListener(eye, 0, false, []);
  return { ...mock, eye, shots: g.rockets };
}

test("RL-12 opens just two camera loops, responds to speed and zoom, and never revives stale radio cues", () => {
  const { audio, ctx, sources } = relayBench();
  const feed = { speed: 0, zoom: 1 };
  audio.downlink(feed);
  audio.rainline("deploy");
  assert.equal(sources.length, 0);
  audio.clearFront(true);
  audio.rainline("deploy");
  audio.downlink(null);
  assert.equal(sources[0].stopAt, undefined);
  audio.downlink(feed);
  const { props, air } = audio.rainlineMix.air;
  const idle = [props.rate.value, air.frequency.value, air.level.value];
  for (let i = 0; i < 90; i++) {
    ctx.currentTime += 1 / 120;
    audio.downlink({ speed: 1, zoom: 1 });
  }
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["rlLink", "rlProps", "wind"],
  );
  assert.ok(
    props.rate.value > idle[0] &&
      air.frequency.value > idle[1] &&
      air.level.value > idle[2],
  );
  const moving = props.level.value;
  audio.downlink({ speed: 1, zoom: 2 });
  audio.downlink({ speed: 1, zoom: 4 });
  assert.ok(props.level.value < moving);
  ctx.currentTime += 0.14;
  audio.downlink(feed);
  audio.rainline("mark");
  assert.deepEqual(
    sources.slice(3).map((s) => s.buffer),
    ["rlZoom", "rlZoom", "rlLock"],
  );
  assert.ok(sources[3].playbackRate.value > sources[4].playbackRate.value);
  audio.downlink(null);
  assert.equal(audio.rainlineMix.air, null);
  assert.ok(sources.every((s) => s.stopAt <= ctx.currentTime + 0.07));
  audio.pause();
  assert.ok(sources.every((s) => s.stopAt <= ctx.currentTime));
  audio.downlink(feed);
  assert.equal(sources.length, 6);
  ctx.state = "running";
  audio.downlink(feed);
  for (const old of sources.slice(0, 6)) {
    old.onended();
    old.finish();
  }
  assert.equal(audio.rainlineMix.radio.size, 2);
  audio.setVolume(0);
  audio.downlink(feed);
  audio.rainline("launch");
  assert.equal(sources.length, 8);
  assert.equal(audio.rainlineMix.radio.size, 0);
  assert.ok(sources.slice(-2).every((s) => s.stopAt === ctx.currentTime));
  assert.equal(audio.score.state.cue, "silence");
});

test("RL-12 routes twelve real shots through the radio, the approach and the moving ground footprint", () => {
  const { audio, ctx, sources, shots, eye } = relayBench();
  audio.clearFront(true);
  audio.downlink({ speed: 0, zoom: 1 });
  let concussions = 0;
  audio.hearing = { blast: () => concussions++, posture() {} };
  const events = [];
  assert.equal(shots.length, 12);
  for (const shot of shots) {
    const hit = shot.start + shot.duration;
    events.push(
      [shot.start, "launch", null, shot],
      [hit - 0.5, "fall", shot.end, shot],
      [hit, "impact", shot.end, shot],
    );
  }
  const levels = [],
    pans = [];
  for (const [when, kind, pos, shot] of events.sort((a, b) => a[0] - b[0])) {
    ctx.currentTime = when;
    audio.setListener(eye, 0, false, []);
    audio.rainline(kind, pos, shot);
    if (kind === "impact") {
      const emitter = [...audio.emitters].at(-1);
      levels.push(audio.effects.get(sources.at(-1)).value / emitter.initial);
      pans.push(emitter.last);
    }
  }
  const radio = sources.filter((s) => s.buffer === "rlCast");
  assert.equal(radio.length, 12);
  assert.ok(
    radio.every(
      (s, i) =>
        Math.abs(s.startAt - radio[0].startAt - i * RAINLINE.spacing) < 1e-10,
    ),
  );
  for (const id of ["rlDive", "rlStrike"])
    assert.equal(sources.filter((s) => s.buffer === id).length, 12);
  assert.equal(concussions, 0);
  assert.ok(levels[0] > levels[5] && levels.at(-1) > levels[0] * 0.65);
  assert.ok(pans[0] < -0.7 && pans.at(-1) > 0.7);
  assert.equal(audio.score.state.cue, "silence");
  audio.clearFront();
  assert.ok(sources.every((s) => s.stopAt <= ctx.currentTime + 0.05));
  for (const s of sources) {
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
  assert.equal(audio.rainlineMix.energy, 0);
});

test("leaving the camera keeps the live arc, moves the ear back immediately and cuts only a colliding round", () => {
  const { audio, ctx, sources, eye, shots } = relayBench();
  audio.clearFront(true);
  audio.downlink({ speed: 0, zoom: 1 });
  const shot = shots[0],
    next = shots[1];
  audio.rainline("launch");
  audio.rainline("fall", shot.end, shot);
  audio.rainline("fall", next.end, next);
  const [first, second] = audio.emitters;
  const { flight } = first;
  ctx.currentTime = flight.start + flight.duration * 0.4;
  audio.setListener(eye, 0, false, []);
  const pt = arcAt(shot, 1 - 0.3 / shot.duration);
  assert.ok(Math.hypot(first.x - pt.x, first.y - pt.y, first.z - pt.z) < 1e-7);
  audio.downlink(null);
  const level = first.gain;
  ctx.currentTime += 0.005;
  audio.setListener({ x: 0, y: 1.67, z: 89 }, 0, false, []);
  assert.ok(first.gain < level * 0.37);
  assert.equal(flight.source.stopAt, undefined);
  assert.ok(sources[2].stopAt < ctx.currentTime + 0.07);
  audio.rainline("launch", shot.origin);
  assert.equal(sources.at(-1).buffer, "rlPod");
  shot.wall = { collider: { surface: "metal" } };
  audio.rainline("impact", pt, shot);
  const [impact, metal] = sources.slice(-2);
  assert.equal(impact.buffer, "rlStrike");
  assert.equal(metal.buffer, "clang");
  assert.ok(impact.startAt > ctx.currentTime + 0.2);
  assert.ok(
    flight.source.stopAt > impact.startAt &&
      flight.source.stopAt < impact.startAt + 0.04,
  );
  assert.equal(second.flight.source.stopAt, undefined);
});

test("RL-12 on foot retains near shock, water spray, and distant strikes at maximum range", () => {
  const { audio, sources } = relayBench();
  audio.clearFront(true);
  const ear = { x: 0, y: 1.7, z: 0 };
  audio.setListener(ear, 0, false, []);
  let near = 0;
  audio.hearing = {
    blast: (b) => {
      if (b.distance < 17) near++;
    },
  };
  audio.rainline("impact", { x: 2, y: 0, z: -5 });
  audio.rainline("impact", { x: 134, y: -1.8, z: 45 });
  audio.rainline("impact", { x: 0, y: 0, z: -420 });
  audio.rainline("fall", { x: 0, y: 0, z: -420 });
  audio.rainline("unused", ear);
  assert.equal(near, 1);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["rlStrike", "rlStrike", "spatter", "rlStrike"],
  );
  assert.ok(sources.at(-1).startAt > sources[0].startAt + 1.15);
});

test("Squall settles onto its pump; four real launch events and one immediate danger cue stay independent", () => {
  const ride = {
    id: "squall",
    chassis: { tracked: true, combat: true },
    steering: 0,
    throttle: 0,
    rpm: 0.3,
    speed: 0,
    brace: 0,
  };
  const idle = motorVoice(ride);
  assert.equal(idle.pulse, 0);
  assert.notEqual(idle.body, motorVoice({ ...ride, id: "orca" }).body);
  const anchored = motorVoice({ ...ride, brace: 1 });
  assert.ok(anchored.body < idle.body && anchored.whine > idle.whine);
  assert.ok(motorVoice({ ...ride, steering: 0.78 }).pulse > 0);
  const { audio, ctx, sources } = fieldBench("rack spades incoming");
  const origin = { x: 65, y: 3.7, z: 42 };
  audio.barrage("launch");
  assert.equal(sources.length, 0);
  audio.clearFront(true);
  audio.barrage("brace");
  for (let i = 0; i < 4; i++) {
    ctx.currentTime += 0.23;
    audio.barrage("launch");
    assert.equal(sources.at(-1).startAt, ctx.currentTime);
  }
  audio.barrage("launch", origin);
  assert.ok(sources[5].startAt > ctx.currentTime + 0.2);
  assert.equal(audio.emitters.size, 1);
  audio.barrage("incoming", { x: 13, y: 0.1, z: -4 });
  assert.equal(sources[6].startAt, ctx.currentTime);
  assert.equal(sources[6].playbackRate.value, 1);
  assert.equal(audio.emitters.size, 1);
  audio.barrage("unknown");
  audio.setVolume(0);
  for (const kind of ["incoming", "launch", "brace"])
    audio.barrage(kind, origin);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["spades", "rack", "rack", "rack", "rack", "rack", "incoming"],
  );
  for (const s of sources) {
    assert.ok(s.stopAt <= ctx.currentTime + 0.05);
    s.onended();
    s.finish();
  }
  assert.equal(audio.voices, 0);
  assert.equal(audio.emitters.size, 0);
});

test("a ship launch reaches the listener after travel, approaches and recedes on the visual arc", () => {
  for (const team of [-1, 1]) {
    const { audio, ctx, sources } = fieldBench("cell flypast hullBreak");
    const ear = { x: 0, y: 1.66, z: 0 };
    audio.setListener(ear, 0, false, []);
    const from = salvoPoint(team, 0, 0);
    audio.naval("launch", from, team);
    assert.equal(sources.length, 0);
    audio.clearFront(true);
    const start = ctx.currentTime;
    audio.naval("launch", from, team);
    const distance = Math.hypot(from.x, from.y - ear.y, from.z);
    const [cell, motor] = sources;
    assert.deepEqual(
      sources.map((s) => s.buffer),
      ["cell", "flypast"],
    );
    assert.equal(cell.startAt, motor.startAt);
    assert.equal(motor.startAt, start + (distance - 3) / 343);
    const voice = [...audio.emitters].find((s) => s.flight?.salvo);
    const pitch = motor.playbackRate.value;
    for (let i = 1; i <= 82; i++) {
      ctx.currentTime = start + i * 0.05;
      audio.setListener(ear, 0, false, []);
      if (i === 33) {
        assert.ok(voice.last * team < -0.5 && motor.playbackRate.value > pitch);
        assert.ok(
          voice.x * team <
            salvoPoint(team, 0, (i * 0.05) / FLIGHT_TIME).x * team,
        );
      }
      if (i === 54) assert.ok(voice.y > 48);
      if (i === 77)
        assert.ok(voice.last * team > 0.47 && motor.playbackRate.value < pitch);
    }
    ctx.currentTime = start + FLIGHT_TIME;
    audio.naval("impact", salvoPoint(team, 0, 1), team);
    const strike = sources[2];
    assert.equal(strike.buffer, "hullBreak");
    assert.ok(strike.startAt > ctx.currentTime + 0.36);
    audio.clearFront(false, true);
    assert.ok(
      motor.stopAt > strike.startAt && motor.stopAt < strike.startAt + 0.2,
    );
    assert.equal(strike.stopAt, undefined);
    assert.ok(cell.stopAt < strike.startAt);
    if (team > 0) audio.clearFront(true);
    else audio.setVolume(0);
    assert.ok(motor.stopAt < strike.startAt && strike.stopAt < strike.startAt);
    assert.equal(audio.impacts.size, 0);
    for (const source of sources) {
      source.onended();
      source.finish();
    }
    assert.equal(audio.voices, 0);
    assert.equal(audio.emitters.size, 0);
  }
});

test("ordinary play retires the motor at the end of its journey, and live masts warn above their own cover", () => {
  const { audio, ctx, sources } = fieldBench("cell flypast timer urgent");
  const ear = { x: 0, y: 1.66, z: 0 };
  audio.clearFront(true);
  audio.setListener(ear, 0, false, []);
  audio.naval("launch", salvoPoint(1, -1, 0), 1, -1);
  ctx.currentTime += FLIGHT_TIME + 0.8;
  audio.setListener(ear, 0, false, []);
  assert.ok([...audio.emitters].every((e) => !e.flight));
  assert.ok(sources[1].stopAt <= ctx.currentTime + 0.16);
  const bodies = [box(0, -9, 1.04, 0.62, 1.04, 1.84, { surface: "metal" })];
  audio.setListener(ear, 0, false, indexWalls(bodies));
  audio.countdown({ x: 0, y: 0, z: -9, bodies, id: "W" }, 3);
  assert.equal(sources[2].buffer, "timer");
  const alarm = [...audio.emitters].at(-1);
  assert.ok(alarm.y > bodies[0].maxY && !alarm.shadow);
});

test("one heated chamber, boost or hard brake makes one transition, not an engine loop", () => {
  const { audio, sources, ctx } = fieldBench("brake swish vent");
  const car = {
    chassis: FLEET.mako,
    braking: false,
    sport: false,
    speed: 12,
    power: { locked: false },
  };
  audio.driveCues(car);
  car.braking = true;
  for (let i = 0; i < 20; i++) audio.driveCues(car);
  car.sport = true;
  car.braking = false;
  audio.driveCues(car);
  car.power.locked = true;
  for (let i = 0; i < 20; i++) {
    audio.driveCues(car);
    ctx.currentTime += 0.08;
  }
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["brake", "swish", "vent"],
  );
  assert.ok(sources.every((s) => !s.loop));
});

test("the shoulder follows build speed, and a held breath releases once without replay on a switch", () => {
  const { audio, sources } = fieldBench("sight cloth breath");
  const p = { ads: 0, focus: 0, aimSpeed: 21 };
  const move = (at, ads, focus) =>
    audio.aimCues(Object.assign(p, { ads, focus }), at);
  move(0.11, 0.34, 0);
  for (let i = 0; i < 160; i++) move(0.14 + i / 100, 1, 0.96);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["sight"],
  );
  move(1.75, 0.9, 0.15);
  move(1.8, 0.7, 0.04);
  move(1.91, 0.04, 0);
  p.aimSpeed = 9;
  move(2.09, 0.49, 0);
  move(2.16, 0.91, 0.93);
  p.switchTime = 0.26;
  move(2.9, 0, 0);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    ["sight", "breath", "cloth", "sight"],
  );
  assert.ok(
    sources[0].playbackRate.value > sources.at(-1).playbackRate.value * 1.8,
  );
});
