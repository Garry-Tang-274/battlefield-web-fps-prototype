import test from "node:test";
import assert from "node:assert/strict";
import { manualQuery } from "../src/field-manual.js";

test("find keys and exact chords without matching every English sentence", () => {
  assert.equal(manualQuery("　 "), null);
  for (const term of ["E", "Ｅ", "e + s", "E+S", "E 救援"]) {
    assert.ok(manualQuery(term)("按住 E + S 拖拽救援"));
    assert.equal(manualQuery(term)("Select a nearby vehicle"), false);
  }
  assert.ok(!manualQuery("e+s")("E exit • W / S move • + / - zoom"));
  assert.ok(manualQuery("shift + w")("⇧ + W"));
  assert.ok(manualQuery("烟幕  AP")("AP 穿甲弹。Y 施放烟幕"));
  assert.ok(!manualQuery("ap")("Tap to reload"));
  assert.ok(manualQuery("[")("Key ["));
});
