import { canvasMap, srgb } from "./art.js?rev=20261229-r1";
import { rng } from "./core.js?rev=20261229-r1";
import { twilight, portTime } from "./daylight.js?rev=20261229-r1";
import { powerUniforms, powerVertex } from "./line-power.js?rev=20261229-r1";
const T = window.THREE;

// Paint the rebates, slats and ironwork once rather than drawing dozens
// of thin blades per shutter, including on the far side of the street.
function louvres(c) {
  const random = rng(810);
  c.fillStyle = "#dfdfdf";
  c.fillRect(0, 0, 128, 512);
  for (const top of [12, 266]) {
    c.fillStyle = "#2c2a27";
    c.fillRect(12, top, 104, 234);
    c.fillStyle = "#fee7c9";
    c.fillRect(11, top + 234, 106, 3);
    const blade = c.createLinearGradient(0, 0, 0, 14);
    blade.addColorStop(0, "#404244");
    blade.addColorStop(0.48, "#aca9a2");
    blade.addColorStop(0.9, "#dddddc");
    blade.addColorStop(1, "#faf3d8");
    c.save();
    c.translate(14, top + 3);
    c.fillStyle = blade;
    for (let j = 0; j < 15; j++) {
      c.fillRect(0, 0, 100, 14);
      c.translate(0, 15.4);
    }
    c.restore();
  }
  c.fillStyle = "#3d3733";
  for (const y of [0, 253, 507]) c.fillRect(0, y, 128, 5);
  for (const x of [2, 124]) c.fillRect(x, 0, 2, 512);
  for (const y of [50, 450]) {
    c.fillRect(0, y, 36, 10);
    c.fillStyle = "#dfc698";
    c.fillRect(6, y + 4, 4, 3);
    c.fillRect(26, y + 4, 4, 3);
    c.fillStyle = "#3d3733";
  }
  for (let i = 0; i < 900; i++) {
    c.fillStyle = i % 2 ? "#200f0a41" : "#ffe9b739";
    c.fillRect(random() * 128, random() * 512, 1 + random() * 5, random() * 4);
  }
}

let slats;
const shutters = new Map();
export function shutter(color) {
  if (!shutters.has(color)) {
    slats ??= canvasMap(128, 512, louvres);
    slats.encoding = T.sRGBEncoding;
    shutters.set(
      color,
      new T.MeshStandardMaterial({
        color: srgb(color),
        map: slats,
        roughness: 0.78,
        envMapIntensity: 0.5,
      }),
    );
  }
  return shutters.get(color);
}

// One small cut-out for bougainvillea spilling over the recessed sills.
// Lower clusters connect back to the planter; no loose petals in the air.
let vine;
export function planterLeaves() {
  if (vine) return vine;
  const map = canvasMap(512, 256, (c) => {
    const random = rng(503);
    const leaf = (x, y, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.54, random() * Math.PI, 0, Math.PI * 2);
      c.fill();
    };
    const dark = ["#3a5c2f", "#223e27", "#456238", "#636e25"];
    const green = ["#7f9e48", "#5e8034", "#9db955", "#6b942e"];
    const pink = ["#e04374", "#ea5567", "#b72059", "#ff9c90"];
    for (let i = 0; i < 54; i++) {
      const x = 35 + i * 8.1;
      let y = 57 + Math.sin(x * 0.032) * 19 + random() * 22;
      const length = 9 + 33 * random() ** 3;
      for (let j = 0; j < length; j++) {
        const u = x + Math.sin(0.17 * j + i) * 13;
        leaf(u, y, 19 - random() * 7, dark[j % 4]);
        leaf(u + random() * 22 - 11, y - 5, 8 + random() * 7, green[j % 4]);
        if (random() < 0.21) {
          for (let k = 0; k < 8; k++)
            leaf(
              u + random() * 29 - 14,
              y - random() * 24,
              6 + random() * 6,
              pink[k % 4],
            );
          leaf(u, y - 13, 3, "#fff8bc");
        }
        y += 3.31;
      }
    }
  });
  map.encoding = T.sRGBEncoding;
  vine = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.36,
    roughness: 0.88,
    envMapIntensity: 0.54,
  });
  return vine;
}

function enamel(c) {
  const ink = "#1b2c2c";
  c.translate(256, 256);
  const ivory = c.createRadialGradient(0, 0, 56, 0, 0, 256);
  ivory.addColorStop(0, "#fff7d6");
  ivory.addColorStop(0.88, "#f6eac6");
  ivory.addColorStop(1, "#986d3d");
  c.fillStyle = ivory;
  c.fillRect(-256, -256, 512, 512);
  c.strokeStyle = ink;
  for (const [r, w] of [
    [245, 7],
    [214, 2],
    [151, 2],
    [146, 1],
  ]) {
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.stroke();
  }
  const numerals = [
    "XII",
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "VII",
    "VIII",
    "IX",
    "X",
    "XI",
  ];
  c.fillStyle = ink;
  c.font = "bold 48px Georgia, serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) {
      c.fillRect(-5, -241, 10, 26);
      c.fillText(numerals[i / 5], 0, -181, 71);
    } else c.fillRect(-1.8, -241, 3.6, 15);
    c.rotate(Math.PI / 30);
  }
  c.strokeStyle = "#987d46";
  c.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let x = -47; x <= 47; x++)
      c.lineTo(x, 79 + i * 12 + 5 * Math.sin(x * 0.133));
    c.stroke();
  }
  const random = rng(495);
  for (let i = 0; i < 3200; i++) {
    c.fillStyle = i % 2 ? "#5931162c" : "#ffeddb34";
    c.fillRect(
      random() * 512 - 256,
      random() * 512 - 256,
      0.5 + 1.8 * random(),
      0.5 + 2.5 * random(),
    );
  }
}

// All four enamel dials are one draw. Drive them from the same local times
// as deployment (17:40 / 18:50) and the world clock, not computer time.
// The escapement keeps running if the district loses its backlight.
export function dialMaterial() {
  const map = canvasMap(512, 512, enamel);
  map.encoding = T.sRGBEncoding;
  const dial = new T.MeshStandardMaterial({
    map,
    roughness: 0.54,
    envMapIntensity: 0.5,
  });
  dial.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, powerUniforms, { dusk: twilight, portTime });
    const hands = "varying vec3 dialSin,dialCos; varying float backlight;\n";
    s.vertexShader =
      hands +
      powerVertex +
      "uniform float portTime,dusk;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float seconds = (340. + dusk*70.) * 60. + portTime;
      vec3 angles = 6.283185 * vec3(seconds/43200., seconds/3600., floor(portTime)/60.);
      dialSin = sin(angles);
      dialCos = cos(angles);
      #ifdef USE_INSTANCING
        vec4 origin = instanceMatrix[3];
      #else
        vec4 origin = vec4(0.,0.,0.,1.);
      #endif
      backlight = dusk * linePower((modelMatrix*origin).xz);
      `,
      );
    s.fragmentShader =
      hands +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      vec2 arm = vUv*2.-1.;
      vec3 along = arm.x*dialSin + arm.y*dialCos;
      vec3 width = abs(arm.x*dialCos - arm.y*dialSin);
      vec3 ends = vec3(.58,.84,.9);
      vec3 halfWidth = vec3(.05,.033,.009) * (1. - .55*smoothstep(.18*ends,ends,along));
      vec3 sdf = max(width-halfWidth,max(along-ends,vec3(-.15)-along));
      float aa = clamp(fwidth(arm.x)+fwidth(arm.y),.002,.06)*.42;
      vec3 handMask = 1.-smoothstep(vec3(-aa),vec3(aa),sdf);
      float hub = 1.-smoothstep(.065-aa,.065+aa,length(arm));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.45,.023,.007),handMask.z);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.011,.018,.022),max(max(handMask.x,handMask.y),hub));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.65,.34,.083),1.-smoothstep(.032-aa,.032+aa,length(arm)));
      totalEmissiveRadiance += diffuseColor.rgb*vec3(.84,.59,.32)*backlight;
      `,
      );
  };
  return dial;
}
