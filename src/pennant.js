// The port uses double-faced naval signal cloth. The hoist and the cut fly
// are physical features; only the stencilled call sign reverses on the back.
import { canvasMap, maps, rainfall } from "./art.js?rev=20261226-r2";
import { rng } from "./core.js?rev=20261226-r2";
import { clothNormals } from "./fabric.js?rev=20261226-r2";

const T = window.THREE;
const banners = new Map();
const columns = 26,
  rows = 8;
const width = 2.02;

// Red, green and blue are independent masks for dyed canvas, undyed linen
// and navy ink. One sheet per letter serves all three ownership states.
function stencil(c) {
  const dye = "#ff0000",
    linen = "#00ff00",
    ink = "#0000ff";
  function patch(tone, points) {
    c.fillStyle = tone;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  c.fillStyle = dye;
  c.fillRect(0, 0, 512, 256);
  // A compass over the two headlands, edged in unbleached tape.
  patch(ink, [
    [0, 0],
    [148, 0],
    [178, 128],
    [148, 256],
    [0, 256],
  ]);
  for (const [x, tone, w] of [
    [132, linen, 6],
    [394, ink, 22],
    [431, ink, 9],
  ]) {
    patch(tone, [
      [x, 0],
      [x + w, 0],
      [x + w + 30, 128],
      [x + w, 256],
      [x, 256],
      [x + 30, 128],
    ]);
  }
  c.strokeStyle = dye;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(86, 113, 38, 0, Math.PI * 2);
  c.stroke();
  patch(linen, [
    [86, 54],
    [94, 104],
    [137, 113],
    [94, 121],
    [86, 149],
    [78, 121],
    [35, 113],
    [78, 104],
  ]);
  patch(dye, [
    [36, 161],
    [63, 138],
    [86, 160],
    [113, 139],
    [138, 161],
    [111, 156],
    [86, 175],
    [62, 156],
  ]);
  patch(linen, [
    [36, 171],
    [64, 167],
    [87, 181],
    [113, 167],
    [138, 171],
    [112, 177],
    [87, 193],
    [63, 177],
  ]);

  // Lapped seams, folded corners and three reinforced halyard eyes.
  c.fillStyle = linen;
  c.fillRect(2, 0, 17, 256);
  for (const y of [0, 243]) {
    c.fillStyle = "rgba(0,0,150,.29)";
    c.fillRect(0, y, 512, 13);
  }
  c.strokeStyle = "rgba(0,255,0,.41)";
  c.lineWidth = 1.4;
  c.setLineDash([4, 3]);
  for (const y of [8, 248]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(512, y);
    c.stroke();
  }
  for (const y of [16, 128, 240]) {
    for (const [r, tone] of [
      [7, ink],
      [5, linen],
      [3.5, ink],
    ]) {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(10, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function print(id) {
  if (!banners.has(id))
    banners.set(
      id,
      canvasMap(512, 256, (c) => {
        stencil(c);
        c.fillStyle = "#0000ff";
        c.font = "900 236px Arial";
        c.textAlign = "center";
        c.fillText(id, 272, 211, 171);
        // Interrupt the enamel like a real two-part paint stencil.
        if ("ABD".includes(id)) {
          c.fillStyle = "#ff0000";
          c.fillRect(270, 31, 4, 192);
        }
        const r = rng(516 + id.charCodeAt(0));
        c.fillStyle = "rgba(0,215,0,.106)";
        for (let i = 0; i < 740; i++) {
          const x = r() * 512;
          c.fillRect(
            x,
            r() * 256,
            0.5 + r() * (x > 457 ? 8 : 3),
            0.5 + r() * 1.3,
          );
        }
      }),
    );
  return banners.get(id);
}

function sail(shader) {
  shader.uniforms.fabric = { value: maps.get("weave") };
  shader.uniforms.rainfall = rainfall;
  shader.vertexShader =
    "varying float ridge;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nridge=.42+.58*normal.z*normal.z;",
    );
  // Sample both sides at continuous UVs. Flipping the coordinates before
  // filtering puts a false, low-resolution vertical crease across the cloth.
  shader.fragmentShader =
    "uniform sampler2D fabric; uniform float rainfall; varying float ridge;\n" +
    shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec3 panels=texture2D(map,vUv).rgb;
      vec3 reverseInk=texture2D(map,vec2(1.0625-vUv.x,vUv.y)).rgb;
      if(!gl_FrontFacing && abs(vUv.x-.53125)<.175)panels=reverseInk;
      float yarn=texture2D(fabric,vUv*vec2(1.47,.77)).r;
      diffuseColor.rgb=diffuseColor.rgb*panels.r+vec3(.89,.84,.70)*panels.g+
        vec3(.013,.037,.055)*panels.b;
      diffuseColor.rgb*=(.28+.83*yarn)*ridge*(1.-.16*rainfall);
      totalEmissiveRadiance*=diffuseColor.rgb;
    `,
    );
}

export function pennant(id, scale, halyard) {
  const geometry = new T.PlaneGeometry(width, 1, columns, rows);
  for (const a of [geometry.attributes.position, geometry.attributes.normal])
    a.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 1.42);
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    map: print(id),
    roughness: 0.93,
    emissive: 0xffffff,
  });
  material.onBeforeCompile = sail;
  const cloth = new T.Mesh(geometry, material);
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.scale.setScalar(scale);
  cloth.position.x = halyard + width * 0.5 * scale;
  return cloth;
}

// Integrate along the fabric, not across a rigid plane. The free edge draws
// in as a fold rolls along it. A gust pulls the leech taut a moment later.
export function wave(q, time, far) {
  const { cloth } = q;
  const tick = Math.floor(time * 12 + q.x * 0.374);
  if (far && cloth.userData.tick === tick) return;
  cloth.userData.tick = tick;
  const g = cloth.geometry,
    p = g.attributes.position;
  const breeze = 0.5 + 0.5 * Math.sin(time * 1.16 - q.x * 0.06 + q.z * 0.021);
  const gust = 0.73 * breeze + 0.27 * rainfall.value;
  const phase = time * 4.67 + Math.sin(time * 1.33) * 0.67 - q.x;
  let x = -width * 0.5,
    z = 0;
  for (let i = 0; i <= columns; i++) {
    const u = i / columns,
      a = u * 8.7 - phase;
    const roll = Math.sin(a),
      curl = Math.sin(a * 2.22 + u * 1.4);
    const heading = 0.145 + (0.35 + 0.19 * gust) * roll + 0.184 * u * curl;
    if (i) {
      x += (Math.cos(heading) * width) / columns;
      z += (Math.sin(heading) * width) / columns;
    }
    const fall =
      u *
      ((0.23 - 0.15 * gust) * (0.5 + 0.5 * u) - 0.056 * roll - 0.027 * curl);
    const twist = u * (0.162 * Math.cos(a + 0.26) + 0.13 * curl);
    const notch = u ** 6 * 0.13;
    for (let j = 0; j <= rows; j++) {
      const v = 0.5 - j / rows,
        tuck = 1 - 2 * Math.abs(v);
      const seam = 0.033 * u * Math.sin(a * 1.36 + v * 4.52);
      p.setXYZ(
        i + j * (columns + 1),
        x - tuck * notch - v * twist * 0.25,
        v * (1 - 0.5 * twist * twist) - fall + seam,
        z + v * twist + u * 0.059 * tuck * roll,
      );
    }
  }
  p.needsUpdate = true;
  clothNormals(g);
}
