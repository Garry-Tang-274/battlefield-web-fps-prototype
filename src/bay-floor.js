// Metres on the workshop floor. Bake tyre scrub, flush inspection covers
// and footprints of static fittings once; no transparent quads or extra
// point lights near a doorway.
import { canvasMap, maps, tile } from "./art.js?rev=20261226-r1";
import { rng } from "./core.js?rev=20261226-r1";
import { sides } from "./scenery.js?rev=20261226-r1";
import { twilight } from "./daylight.js?rev=20261226-r1";

const T = window.THREE;

function pool(c, x, z, width, length, color) {
  c.save();
  c.translate(x, z);
  c.scale(width, length);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function grate(c, x, z, width) {
  c.fillStyle = "#1c2425";
  c.fillRect(x - width / 2, z, width, 0.226);
  c.fillStyle = "#999e91";
  for (let i = 0; i < width - 0.08; i += 0.093)
    c.fillRect(x - width / 2 + i, z + 0.026, 0.031, 0.173);
  for (const k of [0, 0.197]) c.fillRect(x - width / 2, z + k, width, 0.029);
  c.fillStyle = "#1f2122c2";
  for (let i = 0; i < width; i += 1.089)
    c.fillRect(x - width / 2 + i, z, 0.073, 0.226);
}

// Called in local floor coordinates, before the light and contact bakes.
export function traffic(c, w, d, through = false) {
  const r = rng(4409 + Math.floor(w * d));
  for (let x = -w / 2; x < w / 2; x += w / 4) {
    c.fillStyle = "#10191893";
    c.fillRect(x, -d / 2, 0.03, d);
    c.fillStyle = "#ffebba33";
    c.fillRect(x + 0.035, -d / 2, 0.02, d);
  }
  for (let z = -d / 2; z < d / 2; z += d / 5) {
    c.fillStyle = "#191d1ba3";
    c.fillRect(-w / 2, z, w, 0.033);
  }
  for (const s of sides) {
    // Two wheel paths, slightly offset as they pull around the work zone.
    let x = s * (through ? 1.16 : w * 0.083);
    c.save();
    for (let i = 0; i < 126; i++) {
      const z = d / 2 - (i * d) / 126;
      c.globalAlpha = Math.min(1, Math.max(0, (113 - i) / 41));
      x += (r() - 0.51) * 0.028 + 0.0048 * Math.sin(i * 0.064);
      const width = 0.187 + 0.117 * r();
      c.fillStyle = "#15161336";
      c.fillRect(x, z, width, d / 104);
      c.fillStyle = "#211f195c";
      c.fillRect(x + 0.02, z, 0.029, d / 125);
      c.fillRect(x + 0.107, z + 0.014, width * 0.45, d / 360);
    }
    c.restore();
    for (let i = 0; i < 48; i++)
      pool(
        c,
        s * w * (0.246 + 0.24 * r()),
        (r() - 0.5) * d,
        0.14 + r() * 0.93,
        0.056 + 0.54 * r(),
        "#16151173",
      );
    // Recessed service hatches and fasteners, flush to the slab.
    c.save();
    c.translate(s * w * 0.225, s * d * 0.26);
    c.fillStyle = "#1b2121c8";
    c.fillRect(-0.417, -0.346, 0.834, 0.692);
    c.fillStyle = "#646963";
    c.fillRect(-0.384, -0.316, 0.768, 0.632);
    for (const k of sides) {
      c.fillStyle = "#1b2121";
      c.fillRect(k * 0.232 - 0.031, -0.117, 0.062, 0.234);
      for (const a of sides)
        c.fillRect(k * 0.322 - 0.023, a * 0.256 - 0.023, 0.046, 0.046);
    }
    c.restore();
  }
  // Rubber pickup, chips on the paint and fine aggregate scratches.
  for (let i = 0; i < 4500; i++) {
    const u = (r() - 0.5) * w,
      v = (r() - 0.5) * d;
    c.fillStyle = i % 4 ? "#181d1a47" : "#ddd4b931";
    c.fillRect(u, v, 0.012 + 0.114 * r() ** 2, 0.014 + 0.045 * r());
  }
  for (const s of through ? sides : [1])
    grate(c, 0, s * (d / 2 - 0.832), w * 0.291);
}

export function sealedFloor(diffuse, w, d) {
  const m = tile("slab", 0xf4eedf, 0.78, 0, 0.74);
  diffuse.encoding = T.sRGBEncoding;
  m.map = diffuse;
  // Reuse the diffuse sample already read for this pixel. The cool work
  // lights give way to amber task lighting when the port changes shift.
  const hook = m.onBeforeCompile;
  m.customProgramCacheKey = () => "work-bay/" + w + "/" + d;
  m.onBeforeCompile = (sh) => {
    hook(sh);
    sh.uniforms.dusk = twilight;
    sh.fragmentShader =
      "uniform float dusk;\n" +
      sh.fragmentShader
        .replace(
          "texture2D(normalMap,vUv)",
          "texture2D(normalMap,vUv*vec2(" +
            (w / 5.4).toFixed(4) +
            "," +
            (d / 5.4).toFixed(4) +
            "))",
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.44,.546,.602),vec3(.61,.435,.283),dusk);",
        );
  };
  return m;
}

let deck;
export function loadingFloor() {
  if (deck) return deck;
  // Shared by all eight annexes; the UV square spans the existing floor.
  const diffuse = canvasMap(1024, 1024, (c) => {
    c.scale(64, 64);
    c.translate(8, 8);
    for (let i = -8; i < 8; i += 4)
      for (let j = -8; j < 8; j += 4) {
        c.drawImage(maps.get("slab").image, i, j, 4.008, 4.008);
        c.globalAlpha = 0.304;
        c.drawImage(maps.get("bunker").image, i, j, 4.008, 4.008);
        c.globalAlpha = 1;
      }
    for (const s of sides) {
      c.save();
      c.scale(s, 1);
      // Hatch only the boxes which already count as cover.
      c.fillStyle = "#dca54bbe";
      c.fillRect(4.581, -1.237, 0.063, 2.474);
      for (const k of sides) {
        c.fillRect(4.581, k * 1.237, 3.07, 0.066);
        for (let i = 0; i < 7; i++) {
          c.save();
          c.translate(4.713 + i * 0.403, k * 1.474);
          c.rotate(k * 0.713);
          c.fillRect(-0.062, -0.267, 0.124, 0.534);
          c.restore();
        }
      }
      c.restore();
    }
    traffic(c, 16, 16, true);
    c.globalCompositeOperation = "screen";
    for (const s of sides) {
      for (const k of [-1, 0, 1])
        pool(c, s * 4.5, k * 5.1, 4.45, 4.02, "#bed7d256");
      pool(c, 0, 7.889 * s, 4.36, 3.765, "#f4dcad3c");
    }
    c.globalCompositeOperation = "source-over";
    for (const s of sides) {
      pool(c, s * 6.298, 0, 2.425, 1.729, "#07100fbf");
      for (let j = 1; j < 9; j++) {
        const pad = 0.074 * j;
        c.fillStyle = "#1216142e";
        c.fillRect(
          s * 6.287 - 1.069 - pad,
          -0.781 - pad,
          2.138 + 2 * pad,
          1.562 + 2 * pad,
        );
        c.fillRect(s > 0 ? 8 - pad : -8, -8, pad, 16);
      }
    }
  });
  deck = sealedFloor(diffuse, 16, 16);
  return deck;
}
