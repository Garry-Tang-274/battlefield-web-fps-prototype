// A free orbit shares the player camera, not the player's look angles.
// The desired angle survives an obstruction; ease back once it's clear.
import {
  castWorld,
  clamp,
  damp,
  lerp,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import { WATER } from "./theatre.js?rev=20261226-r1";

export function newOrbit(v) {
  const h = v.chassis;
  return {
    angle: h.tilt ? 0.23 : h.foil || h.walker ? -2.13 : h.air ? 2.26 : 2.18,
    elevation: h.tilt
      ? 0.08
      : h.foil
        ? 0.095
        : h.air
          ? 0.21
          : h.walker
            ? 0.048
            : 0.155,
    scale: 1,
    zoom: 1,
    reach: null,
    lift: null,
  };
}

export function orbitLook(o, dx, dy, sensitivity, invert = false) {
  const k = 0.0032 * sensitivity;
  const theta = o.angle - dx * k;
  o.angle = Math.atan2(Math.sin(theta), Math.cos(theta));
  o.elevation = clamp(o.elevation + dy * k * (invert ? -1 : 1), -1.16, 1.38);
}

export function orbitZoom(o, delta) {
  o.zoom = clamp(
    o.zoom * Math.exp(clamp(delta, -480, 480) * 0.0013),
    0.46,
    2.7,
  );
}

const floor = (x, z) => Math.max(surfaceHeight(x, z), WATER + 0.1);
export function orbitFrame(o, v, dt) {
  const h = v.chassis;
  o.scale = damp(o.scale, o.zoom, 12, dt);
  const along = Math.cos(o.angle),
    side = Math.sin(o.angle);
  // The aft orientation of a tilt-rotor is a dedicated crew camera.
  // Circling away progressively frames the whole airframe instead.
  const blend = h.tilt ? clamp((along - 0.5) / 0.4, 0, 1) : 0;
  const ramp = blend * blend * (3 - 2 * blend);
  const aft = 4.1 * ramp;
  const height = lerp(h.bike ? 1 : h.roof * 0.54, 1.1, ramp);
  const target = {
    x: v.x + aft * Math.sin(v.yaw),
    y: v.y + height - aft * Math.sin(v.pitch ?? 0),
    z: v.z + aft * Math.cos(v.yaw),
  };
  const span = Math.max(
    h.halfLength,
    h.halfWidth,
    (h.rotor ?? 0) * 0.89,
    h.wing ?? 0,
    h.roof * 0.92,
  );
  const factor = h.combat && h.tracked ? 2.55 : h.id === "scout" ? 2.25 : 1.95;
  const boom = lerp(Math.max(3.25, span * factor), 6.17, ramp) * o.scale;
  const yaw = v.yaw + o.angle;
  const width = h.halfWidth + 0.64;
  const length = h.halfLength + 0.66 - (along > 0 ? aft : -aft);
  const flat = Math.min(width / Math.abs(side), length / Math.abs(along));
  const top = h.roof + 0.45 - height;
  function probe(pitch) {
    const rise = Math.sin(pitch),
      cos = Math.cos(pitch);
    const ray = { x: Math.sin(yaw) * cos, y: rise, z: Math.cos(yaw) * cos };
    const vertical =
      rise > 0 ? top / rise : rise < 0 ? -(height + 0.34) / rise : Infinity;
    const min = Math.max(1.32, Math.min(flat / cos, vertical));
    const wanted = Math.max(boom, min);
    const hit = castWorld(target, ray, v.obstacles, wanted, 0.34, floor);
    const max = hit ? hit.distance : wanted;
    return max >= min ? { ray, min, max, wanted } : null;
  }
  let tilt = o.elevation,
    found = probe(tilt);
  while (!found && tilt < 1.45) {
    tilt = Math.min(1.45, tilt + 0.14);
    found = probe(tilt);
  }
  // A very low canopy or an enclosed bay may leave no legal eye point.
  // Keep the ordinary seat view and let the player spin away from it.
  if (!found) {
    o.lift = o.reach = null;
    return null;
  }
  if (o.lift > tilt - o.elevation) {
    const previous = Math.min(
      1.45,
      o.elevation + damp(o.lift, tilt - o.elevation, 12, dt),
    );
    const retry = probe(previous);
    if (retry) {
      found = retry;
      tilt = previous;
    }
  }
  o.lift = tilt - o.elevation;
  const { ray, min, max, wanted } = found;
  o.reach = clamp(damp(o.reach ?? max, wanted, 9, dt), min, max);
  return {
    x: target.x + o.reach * ray.x,
    y: target.y + o.reach * ray.y,
    z: target.z + o.reach * ray.z,
    pitch: -tilt,
    yaw,
  };
}
