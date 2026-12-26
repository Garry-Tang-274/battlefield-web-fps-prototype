import { GEAR, RIFT } from "./config.js?rev=20261226-r3";

export const SUPPLY_INTERVAL = 12;
const SAFE_SECONDS = 2;

// A pulse replaces up to one magazine per slot. Count actual RIFT rounds
// issued across the whole deployment, not time spent in its radius.
export function supplyPulse(p, gear, source, limit) {
  let changed = false;
  for (const [i, ammo] of p.inventory.entries()) {
    const cap = gear[i];
    if (ammo.reserve >= cap.reserve) continue;
    if (i === RIFT) {
      const issued = source.rifts ?? 0;
      if (issued >= limit) continue;
      source.rifts = issued + 1;
    }
    ammo.reserve = Math.min(cap.reserve, ammo.reserve + cap.mag);
    changed = true;
  }
  return changed;
}

export function needsStock(p, gear, count = 2) {
  return (
    p.grenades < count ||
    p.smokes < count ||
    p.inventory.some((ammo, i) => ammo.reserve < gear[i].reserve)
  );
}

export function fillStock(p, gear, count = 2) {
  for (const [i, ammo] of p.inventory.entries())
    ammo.reserve = Math.max(ammo.reserve, gear[i].reserve);
  p.grenades = Math.max(p.grenades, count);
  p.smokes = Math.max(p.smokes ?? 0, count);
}

// Preview and claim share one decision. The orange drop and Atlas have
// their own limits; neither starts nor clears the green-crate clock.
export function crateOffer(g, drop) {
  const p = g.player;
  const field = !drop && g.mode !== "training" && g.mode !== "challenge";
  const count = g.mode === "challenge" ? 0 : drop ? 3 : 2;
  const cooldown = field ? p.crateReady - g.time : 0;
  if (cooldown > 0)
    return { key: Math.ceil(cooldown) + " s", label: "补给冷却 / RESTOCKING" };
  const supplies = needsStock(p, GEAR, count);
  const wounded = p.health < 100;
  const wait = field ? p.lastDamage + SAFE_SECONDS - g.time : 0;
  if (!supplies && !wounded && !(drop && p.stamina < 100))
    return { key: "+", label: "补给已满 / FULL" };
  if (!supplies && wait > 0)
    return {
      key: Math.ceil(wait) + " s",
      label: "脱离火力再治疗 / STAY CLEAR",
    };
  const heal = wounded && wait <= 0;
  return {
    key: "E",
    count,
    heal,
    field,
    label: drop
      ? "领取空投 · 额外手雷 / CLAIM AIRDROP"
      : !supplies
        ? "恢复生命 / HEAL"
        : heal
          ? "弹药与治疗 / RESUPPLY + HEAL"
          : wounded
            ? "受击中 · 仅补弹 / AMMO ONLY"
            : "补充弹药 / RESUPPLY",
  };
}

export function claimCrate(g, drop) {
  const offer = crateOffer(g, drop);
  if (offer.count == null) return null;
  const p = g.player;
  fillStock(p, GEAR, offer.count);
  if (offer.heal) p.health = 100;
  if (drop) p.stamina = 100;
  if (offer.field) p.crateReady = g.time + SUPPLY_INTERVAL;
  return offer.label;
}
