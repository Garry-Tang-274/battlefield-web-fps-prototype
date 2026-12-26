// In metres, Y up. Batch plates, fittings and tubes into one indexed mesh per
// articulated assembly. Store UVs in local metres so salt wear and panel seams
// don't stretch over the long hull or swim as the radar rotates.
import { srgb, maps, rainfall, canvasMap } from "./art.js?rev=20261226-r3";
import { rng } from "./core.js?rev=20261226-r3";
const T = window.THREE;
const paint = new Map();
// 18 x 9 m tile: red carries the brightness of each welded plate, green
// the lip of the weld and blue the oxide washed down from fasteners.
function strakes() {
  const rand = rng(1541);
  return canvasMap(
    1024,
    512,
    (c, w, h) => {
      c.fillStyle = "#800000";
      c.fillRect(0, 0, w, h);
      for (const [top, base] of [
        [0, 93],
        [93, 189],
        [189, 289],
        [289, 416],
        [416, 512],
      ]) {
        const mid = 228 + Math.floor(rand() * 472);
        for (const [a, b] of [
          [0, mid],
          [mid, w],
        ]) {
          c.fillStyle = "rgb(" + Math.floor(104 + rand() * 42) + ",0,0)";
          c.fillRect(a, top, b - a, base - top);
          c.fillStyle = "#330000";
          c.fillRect(a, top, b - a, 1.4);
          c.fillRect(a, top, 1, base - top);
          c.fillStyle = "#a78300";
          c.fillRect(a, top + 1.55, b - a, 1.03);
          c.fillRect(a + 1, top, 1, base - top);
          for (let x = a + 8; x < b; x += 22) {
            c.fillStyle = "#32000a";
            c.fillRect(x, top + 5, 1.9, 1.6);
            c.fillStyle = "#cba100";
            c.fillRect(x + 0.1, top + 6.5, 1.8, 1);
            if (rand() < 0.52) continue;
            let l = rand() ** 2 * 119 + 3;
            const fade = c.createLinearGradient(0, top + 5, 0, top + 5 + l);
            fade.addColorStop(0, "#3d00c5");
            fade.addColorStop(1, "#62007200");
            c.fillStyle = fade;
            const spread = 0.77 + rand() * 4;
            c.fillRect(x - spread / 2 + 1, top + 5, spread, l);
          }
        }
      }
    },
    true,
  );
}
const variants = [];
function plating(hull) {
  if (variants[+hull]) return variants[+hull];
  const plate = hull && strakes();
  const steel = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.29,
    roughness: 0.59,
    envMapIntensity: 0.62,
  });
  steel.onBeforeCompile = (s) => {
    s.uniforms.pitting = { value: maps.get("wear") };
    s.uniforms.spray = rainfall;
    s.vertexShader =
      "varying vec2 vPlate;\n" +
      s.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvPlate=uv;",
      );
    s.fragmentShader =
      "uniform sampler2D pitting;uniform float spray;varying vec2 vPlate;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec3 etch=texture2D(pitting,vPlate*.457).rgb;
        float drip=texture2D(pitting,vPlate*vec2(.57,.055)).b;
        float chalk=texture2D(pitting,vPlate*.108).b;
        diffuseColor.rgb*=.942+.096*etch.r-.19*drip-.14*chalk-spray*.115;
        diffuseColor.rgb+=etch.g*vec3(.128,.112,.094);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.18*spray+.12*etch.r-.23*etch.g,.22,1.);
      `,
        );
    if (hull) {
      s.uniforms.welds = { value: plate };
      s.vertexShader =
        "varying vec2 vHull;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvHull=vec2(position.y,abs(normal.y));",
        );
      s.fragmentShader =
        "uniform sampler2D welds; varying vec2 vHull;\n" +
        s.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
        vec3 join=texture2D(welds,vPlate*vec2(.055556,.111111)+vec2(.28,.018)).rgb;
        float side=1.-smoothstep(.36,.88,vHull.y);
        float streak=texture2D(pitting,vPlate*vec2(.087,.017)).b;
        float salt=clamp(1.-smoothstep(-1.85,.43,vHull.x + streak*1.75),0.,1.)*side;
        float deposits=1.-smoothstep(.15,6.9,vHull.x)*.6;
        float oil=clamp(salt*.31+(1.54*streak+.23*drip)*deposits,0.,.43);
        diffuseColor.rgb*=1.-oil+(.71*(join.r-.49)+.21*join.g)*(.55+.45*side);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.224,.089,.033),
           clamp((join.b*.76+.39*streak+drip*.42)*deposits*side*(1.+salt),0.,.65));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.77,.74),salt);
        #include <roughnessmap_fragment>
        roughnessFactor+=join.b*.21 - salt*.16;
      `,
        );
    }
  };
  steel.customProgramCacheKey = () => (hull ? "strakes" : "fittings");
  variants[+hull] = steel;
  return steel;
}
const u = new T.Vector3(),
  v = new T.Vector3(),
  w = new T.Vector3();
const up = new T.Vector3(0, 1, 0),
  axis = new T.Vector3(1, 0, 0);
const vertex = new T.Vector3();

export class Yard {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
    this.i = [];
  }
  face(color, a, b, c, d) {
    vertex.fromArray(a);
    u.fromArray(b).sub(vertex);
    v.fromArray(c).sub(vertex);
    w.crossVectors(u, v).normalize();
    if (!w.lengthSq()) return;
    const { x, y, z } = w;
    if (!paint.has(color)) paint.set(color, srgb(color));
    const rgb = paint.get(color);
    const i = this.p.length / 3;
    const count = d ? 4 : 3;
    // UVs on the dominant plane. Slightly darken undersides and overhangs.
    const shade = 1 + Math.min(0, y) * 0.39;
    for (let j = 0; j < count; j++) {
      const point = j === 0 ? a : j === 1 ? b : j === 2 ? c : d;
      this.p.push(point[0], point[1], point[2]);
      this.n.push(x, y, z);
      this.c.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
      if (Math.abs(y) > 0.72) this.t.push(point[0], point[2]);
      else
        this.t.push(Math.abs(z) > Math.abs(x) ? point[0] : point[2], point[1]);
    }
    this.i.push(i, i + 1, i + 2);
    if (d) this.i.push(i, i + 2, i + 3);
  }
  // Each longitudinal outline runs counter-clockwise viewed from above.
  loft(lo, hi, side, deck) {
    for (let i = 0; i < hi.length; i++) {
      const j = (i + 1) % hi.length;
      this.face(side, lo[i], lo[j], hi[j], hi[i]);
      if (deck && i > 0 && i < hi.length - 1)
        this.face(deck, hi[0], hi[i], hi[j]);
    }
  }
  // Chamfered armoured casing with an optional raked upper section.
  slab(x, y, z, b, h, l, color, cut = 0, inset = 0, deck = color, dz = 0) {
    const ring = (d, top) => {
      const a = b / 2 - d,
        f = l / 2 - d,
        r = Math.min(cut, a * 0.85, f * 0.85);
      const at = (s, t) => [x + s, y + top * h, z + t + dz * top];
      return !cut
        ? [at(-a, -f), at(-a, f), at(a, f), at(a, -f)]
        : [
            at(-a + r, -f),
            at(-a, -f + r),
            at(-a, f - r),
            at(-a + r, f),
            at(a - r, f),
            at(a, f - r),
            at(a, -f + r),
            at(a - r, -f),
          ];
    };
    const lo = ring(0, 0),
      hi = ring(inset, 1);
    this.loft(lo, hi, color, deck);
    for (let i = 1; i < lo.length - 1; i++)
      this.face(color, lo[0], lo[i + 1], lo[i]);
  }
  pipe(a, b, r, color, segments = 8, tip = r) {
    const dir = new T.Vector3()
      .fromArray(b)
      .sub(vertex.fromArray(a))
      .normalize();
    const s = new T.Vector3()
      .crossVectors(dir, Math.abs(dir.y) < 0.95 ? up : axis)
      .normalize();
    const t = new T.Vector3().crossVectors(dir, s);
    let lo = [],
      hi = [];
    for (let i = 0; i < segments; i++) {
      const angle = (Math.PI * 2 * i) / segments;
      const point = (origin, radius) =>
        vertex
          .fromArray(origin)
          .addScaledVector(s, Math.cos(angle) * radius)
          .addScaledVector(t, Math.sin(angle) * radius)
          .toArray();
      lo.push(point(a, r));
      hi.push(point(b, tip));
    }
    this.loft(lo, hi, color, color);
    if (r > 0.085)
      for (let i = 1; i < segments - 1; i++)
        this.face(color, lo[0], lo[i + 1], lo[i]);
  }
  pole(x, y, z, r, h, color, segments = 10, tip = r) {
    this.pipe([x, y, z], [x, y + h, z], r, color, segments, tip);
  }
  build(name, shadow = true, hull = false) {
    const geom = new T.BufferGeometry();
    for (const [key, array, size] of [
      ["position", this.p, 3],
      ["normal", this.n, 3],
      ["color", this.c, 3],
      ["uv", this.t, 2],
    ])
      geom.setAttribute(key, new T.Float32BufferAttribute(array, size));
    geom.setIndex(this.i);
    geom.computeBoundingSphere();
    const mesh = new T.Mesh(geom, plating(hull));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    return mesh;
  }
}
