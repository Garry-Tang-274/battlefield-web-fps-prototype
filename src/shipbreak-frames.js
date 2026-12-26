// Stations run from the sawn midship sections out towards each end. The
// raised stem projects beyond the last shores: the causeway continues under
// the bow, rather than hitting an invisible wall at the end of the hold.
export const keelZ = -13.4;
export const deckFloor = 5.2;
export const sideOffset = 6.42;
export const rangeSide = [
  [-26, -15.25],
  [-7.25, 50],
];
export const halves = [
  {
    end: -1,
    // [distance from centre, half beam, height of gunwale, rise of keel]
    stations: [
      [8, 7.25, 9.36, 0],
      [18, 7.25, 9.36, 0],
      [29, 7.36, 9.42, 0],
      [40, 7.35, 9.74, 0],
      [45, 7, 10.03, 0],
      [49, 6, 10.07, 0.55],
      [51.5, 4.8, 10.09, 1.1],
    ],
    // Port and starboard cuts are staggered for cover but overlap enough
    // to give infantry two sight lines right through each section.
    walls: [
      [
        [8, 13],
        [19, 26],
        [33, 45],
      ],
      [
        [8, 15],
        [21, 28],
        [35, 45],
      ],
    ],
  },
  {
    end: 1,
    stations: [
      [8, 7.25, 9.36, 0],
      [19, 7.25, 9.36, 0],
      [31, 7.22, 9.38, 0],
      [39, 7.02, 9.57, 0],
      [43, 6.61, 10.38, 0.15],
      [47, 5.71, 10.94, 0.44],
      [51, 4.4, 11.45, 1],
      [54, 2.9, 12.04, 1.75],
      [56, 1.66, 12.54, 2.36],
      [58.6, 0.095, 13.18, 3.6],
    ],
    walls: [
      [
        [8, 15],
        [21, 29],
        [35, 40],
      ],
      [
        [8, 13],
        [19, 27],
        [33, 40],
      ],
    ],
  },
];

// Share the frame stations between art, ballistics, the tactical chart and
// navigation. Keep each volume separate so rounds can cross the side cuts.
export function hullStructure(solid) {
  for (const { end, stations, walls } of halves) {
    for (const [i, spans] of walls.entries())
      for (const [u, v] of spans)
        solid(
          (end * (u + v)) / 2,
          keelZ + (2 * i - 1) * sideOffset,
          v - u,
          deckFloor,
          0.67,
          "metal",
        );
    for (let i = 1; i < stations.length; i++) {
      const [a, w, h, r] = stations[i - 1];
      const [b, width, height, rise] = stations[i];
      const bottom = deckFloor + (r + rise) / 2;
      solid(
        (end * (a + b)) / 2,
        keelZ,
        b - a,
        (h + height) / 2 - bottom,
        w + width,
        "metal",
        bottom,
      );
    }
  }
}
