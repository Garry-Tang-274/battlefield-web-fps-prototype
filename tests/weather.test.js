import test from "node:test";
import assert from "node:assert/strict";
import { rainLevel, weatherName, thunderCrossing } from "../src/weather.js";
import { DEFAULT_SETTINGS } from "../src/config.js";

test("static sky presets and settings saved before dynamic weather keep their meaning", () => {
  assert.equal(weatherName(DEFAULT_SETTINGS), "sunbreak");
  assert.equal(weatherName({ rain: true }), "squall");
  for (const t of [0, 37, 68, 111, 276]) {
    assert.equal(rainLevel({ rain: false }, t), 0);
    assert.equal(rainLevel({ rain: true }, t), 1);
  }
});

test("the weather front eases in, holds, clears symmetrically and repeats on match time", () => {
  const settings = { rain: true, dynamicWeather: true };
  assert.equal(weatherName(settings), "dynamic");
  const sample = (t) => rainLevel(settings, t);
  assert.deepEqual(
    [0, 18, 38, 58, 82, 95, 115, 135, 165, 203].map(sample),
    [0, 0, 0.5, 1, 1, 1, 0.5, 0, 0, 0.5],
  );
  for (let i = 0; i <= 19800; i++) {
    const t = i / 120,
      w = sample(t);
    assert.ok(w >= 0 && w <= 1);
    assert.ok(Math.abs(w - sample(t + 0.1)) < 0.00376);
    assert.ok(Math.abs(w - sample(t + 165)) < 1e-12);
  }
});

test("a distant roll plays once per crossing, not when simulation is paused", () => {
  for (const fps of [10, 30, 60, 120]) {
    const events = [];
    for (let i = 1; i <= fps * 330; i++) {
      const side = thunderCrossing((i - 1) / fps, i / fps);
      if (side) events.push(side);
    }
    assert.deepEqual(events, [-1, 1, -1, 1]);
  }
  assert.equal(thunderCrossing(46, 46), 0);
  assert.equal(thunderCrossing(82, 82.12), 0);
});
