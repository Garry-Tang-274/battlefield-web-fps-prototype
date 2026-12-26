import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { routes, deployment } from "../sortie/routes.js";
import { BUILD } from "../src/config.js";
import { MAPS } from "../src/maps.js";
import { MODES } from "../src/modes.js";
import { SORTIES } from "../src/sorties.js";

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
