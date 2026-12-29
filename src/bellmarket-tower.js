// Square collision volumes [width, foot, height, optional x, z] around the
// tower axis. The belfry is open: leave a path past the bell on either side.
export const pierOffset = 2.29;
export const towerParts = [
  [7.2, 0, 6.74],
  [5.72, 6.74, 7.79],
  [6.18, 14.53, 5.85],
  [6.75, 20.38, 0.94],
  ...[-pierOffset, pierOffset].flatMap((x) =>
    [-pierOffset, pierOffset].map((z) => [0.72, 21.32, 4.19, x, z]),
  ),
  [2.16, 22.15, 2.5],
  [6.26, 25.51, 1.16],
  [3.85, 26.67, 1.07],
  [1.92, 27.74, 0.86],
];
