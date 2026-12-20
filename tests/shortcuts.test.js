import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, GEAR, WEAPONS } from "../src/config.js";
import { createShortcuts, lastSlot, scrollSlot } from "../src/shortcuts.js";

test("captured Q uses the shortcut; windowed Q remains aim even if rebound or disabled", () => {
  const settings = { ...DEFAULT_SETTINGS };
  const keys = createShortcuts(settings);
  assert.equal(keys.press("KeyQ", false), "Backquote");
  settings.quickQ = "KeyY";
  assert.equal(keys.release("KeyQ"), "Backquote");
  assert.equal(keys.press("KeyQ", true), "KeyQ");
  assert.equal(keys.release("KeyQ"), "KeyQ");
  assert.equal(keys.press("KeyQ", false), "KeyY");
  keys.clear();
  assert.equal(keys.release("KeyQ"), undefined);
  settings.quickQ = "off";
  assert.equal(keys.press("KeyQ", false), undefined);
  assert.equal(keys.press("KeyQ", true), "KeyQ");
});

test("overlapping physical commands generate one begin and one release in either order", () => {
  for (const first of ["Mouse4", "KeyY"]) {
    const second = first === "Mouse4" ? "KeyY" : "Mouse4";
    for (const release of [first, second]) {
      const keys = createShortcuts(DEFAULT_SETTINGS);
      assert.equal(keys.press(first, true), "KeyY");
      assert.equal(keys.press(second, true), undefined);
      assert.equal(keys.release(release), undefined);
      assert.equal(keys.release(release === first ? second : first), "KeyY");
      assert.equal(keys.release(first), undefined);
    }
  }
});

test("a pause clears held commands, repeats do not create an extra release", () => {
  const keys = createShortcuts(DEFAULT_SETTINGS);
  assert.equal(keys.press("Mouse3", false), "KeyV");
  assert.equal(keys.press("KeyT", false), "KeyT");
  assert.equal(keys.press("KeyT", false, true), "KeyT");
  keys.clear();
  assert.equal(keys.release("KeyT"), undefined);
  assert.equal(keys.release("Mouse3"), undefined);
  assert.equal(keys.press("KeyV", false), "KeyV");
  assert.equal(keys.release("KeyV"), "KeyV");
});

test("last weapon has a backup before the first swap and remembers slot zero", () => {
  assert.equal(lastSlot({ weapon: 0 }), 4);
  assert.equal(lastSlot({ weapon: 4 }), 0);
  assert.equal(lastSlot({ weapon: 2, previousWeapon: 0 }), 0);
  assert.equal(scrollSlot({ weapon: 4, previousWeapon: 3 }, 1, "pair"), 3);
});

test("wheel cycling respects the match inventory, including entering and leaving RIFT", () => {
  for (const inventory of [GEAR, WEAPONS]) {
    const p = { weapon: 0, inventory };
    assert.equal(scrollSlot(p, -1, "all"), inventory.length - 1);
    assert.equal(scrollSlot(p, -1, "guns"), 4);
    p.weapon = 4;
    assert.equal(scrollSlot(p, 1, "guns"), 0);
    assert.equal(scrollSlot(p, 1, "all"), 5 % inventory.length);
    assert.equal(scrollSlot(p, -1, "off"), 4);
    assert.equal(scrollSlot(p, 0, "pair"), 4);
  }
  const rift = { weapon: 5, inventory: GEAR };
  assert.equal(scrollSlot(rift, -1, "guns"), 4);
  assert.equal(scrollSlot(rift, 1, "guns"), 0);
});
