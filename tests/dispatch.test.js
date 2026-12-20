import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BattlefieldAudio } from "../src/audio.js";
import { BUILD } from "../src/config.js";
import { isSquadCall } from "../src/dispatch.js";
import { captions } from "../src/reports.js";

const flush = () => new Promise((done) => setImmediate(done));
const reel = readFileSync(
  new URL("../assets/radio/dispatch.ogg", import.meta.url),
);
// The final Ogg Opus granule includes the encoder's leading sample skip.
const header = reel.indexOf("OpusHead");
const last = reel.lastIndexOf("OggS");
const duration =
  (Number(reel.readBigUInt64LE(last + 6)) - reel.readUInt16LE(header + 10)) /
  48000;

function bench(t, response = () => ({ ok: true, arrayBuffer: () => reel })) {
  const get = t.mock.method(globalThis, "fetch", response);
  const audio = new BattlefieldAudio();
  const sources = [];
  const bed = {
    cancelScheduledValues() {},
    setTargetAtTime(value) {
      this.value = value;
    },
    setValueAtTime(value) {
      this.value = value;
    },
  };
  const ctx = {
    state: "running",
    currentTime: 0,
    suspend() {
      this.state = "suspended";
    },
    async decodeAudioData(bytes) {
      return { duration: bytes === reel ? duration : 5 };
    },
    createGain: () => ({ gain: {}, connect() {} }),
    createBufferSource() {
      const node = {
        connect() {},
        start(t, offset, length) {
          Object.assign(this, { t, offset, length });
        },
        stop(t) {
          this.stopped = t;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      sources.push(node);
      return node;
    },
  };
  audio.active = true;
  audio.ctx = ctx;
  audio.dispatcher.connect(ctx, {}, bed);
  return { audio, ctx, sources, get, bed };
}

test("one mono reel covers all calls, with silence between clips", async (t) => {
  assert.ok(header > 0 && last > header);
  assert.equal(reel[header + 9], 1);
  const { audio, sources, get } = bench(t);
  assert.equal(get.mock.callCount(), 0);
  audio.setDispatch(true);
  await flush();
  assert.equal(audio.dispatch("constructor"), false);
  let end = -1;
  const control = [
    "drop",
    "defend",
    "linked",
    "cleared",
    "advance",
    "retreat",
    "smoke",
    "supply",
    "low",
    "victory",
    "defeat",
    "overtime",
    "secure",
    "lost",
    "sprint",
    "extract",
  ];
  const squad = [
    "grenade",
    "reviving",
    "thanks",
    "follow",
    "hold",
    "rally",
    "cover",
    "lock",
    "inbound",
  ];
  const names = [...control, ...squad];
  assert.deepEqual(Object.keys(captions).sort(), [...names].sort());
  assert.equal(isSquadCall("constructor"), false);
  for (const id of names) {
    assert.equal(isSquadCall(id), squad.includes(id));
    audio.clearFront(true);
    assert.ok(audio.dispatch(id), id);
    const { offset, length } = sources.at(-1);
    assert.ok(offset - end >= 0.099 && length > 0 && length < 2.5, id);
    end = offset + length;
    assert.equal(audio.dispatchState.id, id);
    assert.equal(audio.dispatchState.remaining, length);
  }
  assert.ok(Math.abs(duration - end - 0.1) < 0.001);
  assert.equal(get.mock.callCount(), 1);
  const [url] = get.mock.calls[0].arguments;
  assert.ok(url.pathname.endsWith("/assets/radio/dispatch.ogg"));
  assert.equal(url.searchParams.get("rev"), BUILD);
});

test("order replies share a quiet window and never hold up Control", async (t) => {
  const { audio, ctx, sources } = bench(t);
  audio.setDispatch(true);
  await flush();
  assert.ok(audio.dispatch("follow"));
  ctx.currentTime += 0.23;
  assert.ok(audio.dispatch("secure"));
  assert.equal(sources[0].stopped, sources[1].t);
  ctx.currentTime = 6.9;
  assert.equal(audio.dispatch("hold"), false);
  assert.equal(audio.dispatch("rally"), false);
  ctx.currentTime = 7.1;
  assert.equal(
    audio.dispatch("follow"),
    false,
    "same order has its own cooldown",
  );
  assert.ok(audio.dispatch("hold"));
  assert.equal(audio.dispatch("thanks"), false);
  audio.clearFront(true);
  assert.ok(audio.dispatch("thanks"));
  audio.setDispatch(false);
  assert.equal(audio.dispatchState, null);
  assert.equal(sources.at(-1).stopped, ctx.currentTime);
  assert.equal(audio.dispatch("grenade"), false);
});

test("a nearby warning can interrupt routine traffic, not a critical report", async (t) => {
  const { audio, ctx, sources } = bench(t);
  audio.setDispatch(true);
  await flush();
  assert.ok(audio.dispatch("smoke"));
  ctx.currentTime = 0.21;
  assert.ok(audio.dispatch("grenade"));
  assert.equal(sources[0].stopped, sources[1].t);
  assert.equal(audio.dispatch("rally"), false);
  ctx.currentTime = 0.34;
  assert.ok(audio.dispatch("low"));
  assert.equal(sources[1].stopped, sources[2].t);
  assert.equal(audio.dispatch("reviving"), false);
  ctx.currentTime = 5;
  assert.equal(audio.dispatch("grenade"), false);
  assert.equal(sources.length, 3, "missed calls never play later");
  assert.ok(audio.dispatch("reviving"));
  assert.ok(audio.dispatch("defend"));
  ctx.currentTime = 6.4;
  assert.equal(audio.dispatch("grenade"), false);
  assert.equal(audio.dispatchState.id, "defend");
});

test("a change of life cancels local speech but keeps the strategic report", async (t) => {
  const { audio, ctx, sources, bed } = bench(t);
  t.mock.method(audio, "sample", () => {});
  audio.setDispatch(true);
  audio.clearFront(true);
  await flush();
  assert.ok(audio.dispatch("grenade"));
  ctx.currentTime = 0.58;
  audio.casualty("down");
  assert.equal(sources[0].stopped, ctx.currentTime);
  assert.equal(bed.value, 1);
  assert.ok(audio.dispatch("reviving"));
  sources[0].onended();
  assert.equal(audio.dispatchState.id, "reviving");
  audio.casualty("deploy");
  assert.equal(audio.dispatchState, null);
  assert.equal(sources[1].stopped, ctx.currentTime);
  assert.ok(audio.dispatch("advance"));
  audio.casualty("down");
  audio.casualty("revived");
  audio.casualty("deploy");
  assert.equal(audio.dispatchState.id, "advance");
  assert.equal(sources[2].stopped, undefined);
});

test("a more urgent report cuts in; stale endings and repeats stay silent", async (t) => {
  const { audio, ctx, sources } = bench(t);
  audio.setDispatch(true);
  await flush();
  assert.ok(audio.dispatch("smoke"));
  ctx.currentTime += 0.42;
  assert.equal(audio.dispatch("supply"), false);
  assert.ok(audio.dispatch("defend"));
  assert.equal(sources[0].stopped, sources[1].t);
  sources[0].onended();
  assert.ok(sources[0].disconnected);
  assert.equal(audio.dispatchState.id, "defend");
  ctx.currentTime += 0.64;
  assert.ok(Math.abs(audio.dispatchState.remaining - 1.22) < 0.001);
  ctx.currentTime += 1.24;
  assert.equal(audio.dispatchState, null);
  sources[1].onended();
  assert.equal(audio.dispatch("secure"), false);
  ctx.currentTime += 4;
  assert.equal(audio.dispatch("defend"), false);
  assert.equal(audio.dispatch("smoke"), false);
  assert.equal(sources.length, 2);
  assert.ok(audio.dispatch("retreat"));
  assert.ok(audio.dispatch("overtime"));
  assert.ok(audio.dispatch("victory"));
  assert.equal(audio.dispatch("low"), false);
  assert.equal(audio.dispatchState.id, "victory");
});

test("pause, radio off, master mute and leaving the front stop voice and ducking", async (t) => {
  const { audio, sources, ctx, bed, get } = bench(t);
  audio.setVolume(0);
  audio.setDispatch(true);
  assert.equal(get.mock.callCount(), 0);
  audio.setVolume(0.65);
  await flush();
  for (const stop of [
    () => audio.setVolume(0),
    () => audio.setDispatch(false),
    () => audio.pause(),
    () => audio.clearFront(),
  ]) {
    audio.active = true;
    ctx.state = "running";
    audio.setDispatch(true);
    audio.setVolume(0.65);
    audio.clearFront(true);
    assert.ok(audio.dispatch("sprint"));
    ctx.currentTime += 0.3;
    stop();
    assert.equal(audio.dispatchState, null);
    assert.equal(sources.at(-1).stopped, ctx.currentTime);
    assert.equal(bed.value, 1);
  }
  assert.equal(get.mock.callCount(), 1);
  ctx.state = "suspended";
  assert.equal(audio.dispatch("advance"), false);
  assert.equal(sources.length, 4);
});

test("a late reel never replays stale orders, even across rounds", async (t) => {
  let resolve;
  const late = new Promise((done) => (resolve = done));
  const { audio, sources, get } = bench(t, () => late);
  audio.setDispatch(true);
  assert.equal(audio.dispatch("supply"), false);
  audio.clearFront(true);
  assert.equal(audio.dispatch("drop"), false);
  audio.setDispatch(false);
  resolve({ ok: true, arrayBuffer: () => reel });
  await flush();
  assert.equal(audio.dispatch("drop"), false);
  audio.setDispatch(true);
  assert.equal(sources.length, 0);
  assert.ok(audio.dispatch("drop"));
  assert.equal(get.mock.callCount(), 1);
});

test("missing and truncated audio retry on a fresh event without a request storm", async (t) => {
  const log = t.mock.method(console, "warn", () => {});
  const attempts = [
    { ok: false, status: 404 },
    { ok: true, arrayBuffer: () => reel.subarray(0, 8000) },
    { ok: true, arrayBuffer: () => reel },
  ];
  const { audio, ctx, sources, get } = bench(t, () => attempts.shift());
  audio.setDispatch(true);
  for (let i = 0; i < 2; i++) {
    await flush();
    for (let j = 0; j < 10; j++) assert.equal(audio.dispatch("low"), false);
    assert.equal(get.mock.callCount(), i + 1);
    ctx.currentTime += 9;
    assert.equal(audio.dispatch("low"), false);
  }
  await flush();
  assert.equal(log.mock.callCount(), 2);
  assert.equal(sources.length, 0);
  assert.ok(audio.dispatch("low"));
});
