import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { routes, deployment } from "../sortie/routes.js";
import { BUILD } from "../src/config.js";
import { MAPS } from "../src/maps.js";
import { MODES } from "../src/modes.js";
import { SORTIES, launchBrief, selectSortie } from "../src/sorties.js";

test("the loading photo, instructions and deployment describe the same operation", () => {
  for (const [sortie, s] of Object.entries(SORTIES)) {
    const query = new URLSearchParams({ sortie, map: "railhead" });
    const b = launchBrief(query, "shipbreak");
    assert.equal(b.sortie, sortie);
    assert.equal(b.map, selectSortie({ settings: {} }, b.sortie));
    assert.equal(b.title, s.title);
    assert.equal(b.en, s.en);
    assert.deepEqual(b.hint, [s.label + " / " + s.type, s.tip, s.description]);
    assert.ok(b.image.pathname.endsWith("/assets/sorties/" + sortie + ".webp"));
    assert.equal(b.image.searchParams.get("rev"), BUILD);
    assert.ok(existsSync(b.image));
  }
});

test("the guide and Featured Ops lead with the same Cut & Run deployment", () => {
  const opening = routes[0];
  assert.equal(opening.id, "relay");
  assert.equal(Object.keys(SORTIES)[0], opening.id);
  const link = new URL(deployment(opening, "https://example.org/game/sortie/"));
  const brief = launchBrief(link.searchParams, "breakwater");
  assert.equal(brief.sortie, opening.id);
  assert.equal(brief.title, opening.title);
  assert.equal(brief.en, opening.en.toUpperCase());
  assert.equal(brief.map, "bellmarket");
  assert.equal(link.searchParams.get("operation"), "signal");
  assert.equal(brief.intercept, false);
});

test("a shared Last Light attack has an attacking briefing without changing the defence preset", () => {
  const get = (key) =>
    launchBrief(new URLSearchParams("sortie=" + key + "&role=attack"));
  const atk = get("lastlight");
  assert.equal(atk.intercept, true);
  assert.match(atk.hint[0], /INTERCEPT/);
  assert.match(atk.hint[1], /击中抢修员/);
  assert.equal(get("market").intercept, false);
  const def = launchBrief(new URLSearchParams("sortie=lastlight"));
  assert.equal(def.intercept, false);
  assert.match(def.hint[1], /投烟/);
});

test("links, preferences and default theatre resolve only to known local photos", () => {
  for (const [id, map] of Object.entries(MAPS)) {
    const b = launchBrief(new URLSearchParams({ map: id }), "railhead");
    assert.equal(b.map, id);
    assert.equal(b.title, map.name);
    assert.equal(b.en, map.en);
    assert.ok(!b.hint);
    assert.equal(b.image.searchParams.get("rev"), BUILD);
    assert.ok(existsSync(b.image));
    const invalid = new URLSearchParams("sortie=__proto__&map=../invalid");
    assert.deepEqual(launchBrief(invalid, id), b);
  }
  const def = launchBrief(new URLSearchParams("map=constructor"), "bad");
  assert.equal(def.map, "breakwater");
  assert.ok(def.image.pathname.endsWith("/assets/breakwater.jpg"));
});

test("sorties link to the game root with valid maps, modes and existing stills", () => {
  assert.equal(new Set(routes.map((r) => r.id)).size, routes.length);
  const vehicles = new Set([
    "osprey",
    "orca",
    "kite",
    "peregrine",
    "bastion",
    "marlin",
    "squall",
  ]);
  for (const r of routes) {
    const url = new URL(
      deployment(r, "https://example.org/game/sortie/?debug=1#marlin"),
    );
    const p = url.searchParams;
    assert.equal(url.pathname, "/game/");
    assert.equal(url.hash, "");
    assert.ok(!p.has("debug"));
    assert.equal(p.get("build"), BUILD);
    assert.ok(Object.hasOwn(MAPS, p.get("map")));
    assert.ok(Object.hasOwn(MODES, p.get("operation")));
    if (r.preset) {
      assert.equal(p.get("sortie"), r.id);
      assert.equal(SORTIES[r.id].map, r.map);
      assert.equal(SORTIES[r.id].mode, r.operation);
      assert.ok(!p.has("assault") && !p.has("insertion"));
    } else if (r.id === "air") {
      assert.equal(p.get("insertion"), "air");
      assert.equal(p.get("operation"), "escort");
      assert.ok(!p.has("assault"));
    } else {
      assert.ok(vehicles.delete(p.get("assault")));
      assert.equal(p.get("assault"), r.id);
      assert.ok(!p.has("insertion"));
    }
    assert.ok(
      existsSync(
        new URL("../assets/screenshots/" + r.photo + ".jpg", import.meta.url),
      ),
    );
  }
  assert.equal(vehicles.size, 0);
});
