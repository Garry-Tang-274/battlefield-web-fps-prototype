import { WATER } from "./theatre.js?rev=20261226-r3";
import { noise } from "./terrain-fields.js?rev=20261226-r3";

// One chart for all the unplayable islands, shared by all maps. Each texel
// represents four metres. Read the actual emergent rock vertices, not a
// second approximation of the bays and headlands.
export const reefSize = 512;
export const reefSpan = reefSize * 4;
export function reefField(islands) {
  const n = reefSize,
    proximity = new Uint8Array(n * n);
  for (const { position, geometry } of islands) {
    const v = geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      if (v.getY(i) < WATER) continue;
      const x = Math.floor(((v.getX(i) + position.x) * n) / reefSpan + n / 2);
      const z = Math.floor(((v.getZ(i) + position.z) * n) / reefSpan + n / 2);
      proximity[x + z * n] = 255;
    }
  }
  // Two chamfer sweeps give 48 m of shallows, falling off equally fast
  // along either axis and sqrt(2) as fast on diagonal steps.
  const end = n * n - n - 2;
  for (const step of [1, -1]) {
    for (let i = n + 1; i <= end; i++) {
      const j = step === 1 ? i : n * n - 1 - i;
      const prev = j - step * n;
      proximity[j] = Math.max(
        proximity[j],
        proximity[j - step] - 21,
        proximity[prev] - 21,
        proximity[prev - 1] - 30,
        proximity[prev + 1] - 30,
      );
    }
  }
  const data = new Uint8Array(n * n * 4);
  for (let z = 0, i = 0; z < n; z++)
    for (let x = 0; x < n; x++, i++) {
      // The gradient points to the sheltering ridge. Alpha carries slow
      // eddies, breaking up the otherwise parallel bands of swell at height.
      const dx = proximity[i] ? proximity[i + 1] - proximity[i - 1] : 0;
      const dz = proximity[i] ? proximity[i + n] - proximity[i - n] : 0;
      const scale = 127 / Math.max(30, Math.hypot(dx, dz));
      // Smooth the quantized water side of the shore; keep occupied
      // texels at full strength even at a narrow spit of rock.
      data[i * 4] =
        proximity[i] && proximity[i] < 255
          ? Math.round(
              (4 * proximity[i] +
                proximity[i - 1] +
                proximity[i + 1] +
                proximity[i - n] +
                proximity[i + n]) /
                8,
            )
          : proximity[i];
      data[i * 4 + 1] = 128 + dx * scale;
      data[i * 4 + 2] = 128 + dz * scale;
      data[i * 4 + 3] = Math.round(
        255 *
          (0.68 * noise(0.123 * x, 0.139 * z) +
            0.32 * noise(0.347 * z, 0.391 * x)),
      );
    }
  return data;
}
