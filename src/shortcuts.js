// Optional shortcuts feed the same action as its original key. Stored
// settings can never turn a side button into an arbitrary browser event.
export const SHORTCUTS = {
  Backquote: "上次装备 / Last weapon",
  Digit5: "手枪 / Pistol",
  Digit6: "裂甲 / RIFT",
  Digit7: "雷幕 / RL-12",
  Digit8: "破门楔 / Wedge",
  KeyV: "近战 / Melee",
  KeyC: "蹲伏 / Crouch",
  KeyJ: "标记 / Spot",
  KeyY: "烟幕 / Smoke",
  KeyG: "手雷 / Frag",
  KeyN: "射击模式 / Mode",
  KeyT: "小队 / Squad",
  KeyE: "交互 / Use",
  KeyR: "换弹 / Reload",
  off: "禁用 / Off",
};

export const WHEEL = {
  all: "全部 / All",
  guns: "仅枪械 / Guns",
  pair: "上次装备 / Last",
  off: "禁用 / Off",
};

export function lastSlot(p) {
  // Before the first change give every loadout a reliable backup.
  return p.previousWeapon ?? (p.weapon === 4 ? 0 : 4);
}

export function scrollSlot(p, direction, mode) {
  if (!direction || mode === "off") return p.weapon;
  if (mode === "pair") return lastSlot(p);
  const n =
    mode === "guns" ? Math.min(5, p.inventory.length) : p.inventory.length;
  const forward = direction > 0;
  if (p.weapon >= n) return forward ? 0 : n - 1;
  return (p.weapon + (forward ? 1 : n - 1)) % n;
}

export function createShortcuts(settings) {
  const held = new Map();
  function binding(button, windowed) {
    if (button === "KeyQ" && !windowed) return settings.quickQ;
    if (button === "Mouse3") return settings.mouseBack;
    if (button === "Mouse4") return settings.mouseForward;
    return button;
  }
  // When two physical inputs share a binding, only the last release
  // should throw the grenade, cancel aid or drop out of crouch.
  function active(code) {
    for (const key of held.values()) if (key === code) return true;
    return false;
  }
  return {
    clear: () => held.clear(),
    press(button, windowed, repeat = false) {
      if (repeat && held.has(button)) return held.get(button);
      const code = binding(button, windowed);
      if (!code || code === "off") return;
      const down = active(code);
      held.set(button, code);
      if (!down) return code;
    },
    release(button) {
      const code = held.get(button);
      if (!code) return;
      held.delete(button);
      if (!active(code)) return code;
    },
  };
}
