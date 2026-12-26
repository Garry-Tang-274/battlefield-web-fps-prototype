// Both frigates lie alongside the inland shore. Keep the through lane and
// the lighthouse clear. Local -Z points to the bow of the allied vessel.
import { box } from "./core.js?rev=20261226-r3";

export const HULL_SECTIONS = [
  // along, half beam at the knuckle, deck level
  [-38, 0.17, 3.41],
  [-36, 1.15, 3.21],
  [-32, 2.65, 2.98],
  [-27, 4.11, 2.78],
  [-22, 4.96, 2.64],
  [-18, 5.36, 2.6],
  [-12, 5.4, 2.6],
  [4, 5.4, 2.6],
  [20.6, 5.38, 2.6],
  [22, 5.25, 2.02],
  [32, 5.12, 2.02],
  [35, 4.99, 2.02],
  [36, 4.68, 2.02],
];

export const BERTHS = [
  { team: 1, x: -123, z: 78 },
  { team: -1, x: 123, z: -87 },
];

// Metres: longitudinal offset, length, beam, bottom, top. The sea is at -1.8.
// Separate blocks let shots pass either side of the mast and over the flight deck.
const sections = [
  [-35, 6, 3.6, -3.8, 2.85],
  [-28, 8, 7.6, -3.8, 2.77],
  [-1, 46, 10.8, -3.8, 2.6],
  [29, 14, 10, -3.8, 2.02],
  [-27, 4.6, 4.6, 2.6, 4.6],
  [-1.5, 20, 8.1, 2.6, 6.85],
  [-5.3, 8.6, 7.6, 6.85, 10.6],
  [0.5, 2.8, 2.8, 6.85, 17.85],
  [15, 13, 8.8, 2.6, 7.3],
];

export function reserveShips(colliders) {
  const blocks = BERTHS.flatMap(({ team, x, z }) =>
    sections.map(([along, length, beam, from, to]) =>
      box(x, z + along * team, beam, to - from, length, from, {
        surface: "metal",
        frigate: team,
        disabled: true,
      }),
    ),
  );
  colliders.push(...blocks);
  return blocks;
}

export function berthShips(world, active) {
  // Always outside the infantry graph (water). No nav refresh is required.
  for (const b of world.moorings) b.disabled = !active;
}

// A vertical launch from the forward cells, then a climbing turn into a
// shallow dive. Rendering, the chart and impact FX sample the same arc.
export function salvoPoint(team, lane, t, out = {}) {
  const a = BERTHS[team === 1 ? 0 : 1],
    b = BERTHS[team === 1 ? 1 : 0];
  const p = Math.max(0, Math.min(1, t));
  const s = p * p * (2 - p);
  const x = a.x + lane * team * 1.62,
    z = a.z - team * 16;
  out.x = x + (b.x - x) * s;
  out.z =
    z + (b.z - lane * team * 14 - z) * s + Math.sin(p * Math.PI) * lane * 23;
  out.y = 3.1 + 3.5 * s + 4 * p * (1 - p) * (47 + lane * 7);
  return out;
}
