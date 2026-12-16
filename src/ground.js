import { highway } from "./theatre.js?rev=20261216-r8";
import { maps, canvasMap, srgb } from "./art.js?rev=20261216-r8";
import { rng, clamp, lerp, terrainHeight } from "./core.js?rev=20261216-r8";
const T = window.THREE;
const W = 704,
  D = 704;
// One deterministic biome function for grass placement, bare routes and ground colour.
const random = rng(1704),
  lattice = Float32Array.from({ length: 256 * 256 }, () => random());
function cell(x, y) {
  return lattice[(x & 255) + (y & 255) * 256];
}
function smooth(f) {
  return f * f * (3 - 2 * f);
}
export function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = smooth(x - a),
    v = smooth(z - b);
  return lerp(
    lerp(cell(a, b), cell(a + 1, b), u),
    lerp(cell(a, b + 1), cell(a + 1, b + 1), u),
    v,
  );
}
export function grassCover(x, z) {
  const patches =
    noise(x * 0.071, z * 0.071) * 0.5 +
    noise(x * 0.22, z * 0.22) * 0.3 +
    noise(x * 0.63, z * 0.63) * 0.2;
  const edge = Math.hypot(x / 106, z / 114);
  if (edge > 0.9) {
    const coast = clamp(1 + terrainHeight(x, z) * 1.15, 0, 1);
    const patch = clamp(
      (patches - 0.33) * 3.51 + noise(x * 0.026, z * 0.033) * 0.62,
      0,
      1,
    );
    return patch * coast;
  }
  const wild = clamp((edge - 0.46) * 1.95, 0, 1);
  return (
    clamp((patches - 0.421) * 3.9 + wild * 0.52, 0, 1) *
    clamp((1.09 - edge) * 12, 0, 1)
  );
}
export function paved(x, z) {
  return (
    highway(x, z) ||
    (Math.abs(x + 65) < 8.5 && Math.abs(z - 13) < 37) ||
    Math.hypot(x - 38, z - 28) < 11.95
  );
}
function blendField() {
  const n = 1024,
    a = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) / n - 0.5) * W,
      z = (0.5 - Math.floor(i / n) / n) * D;
    a[i * 4] = grassCover(x, z) * 255;
    a[i * 4 + 1] = noise(x * 0.24 + 71, z * 0.24 + 28) * 255;
    a[i * 4 + 2] = noise(x * 0.045 + 9, z * 0.052 + 81) * 255;
    a[i * 4 + 3] = 255;
  }
  const t = new T.DataTexture(a, n, n, T.RGBAFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// Static contact occlusion, including the Performance preset where sun shadows
// are disabled. Never bake destroyed props, moving vehicles or soldiers here.
function contacts(boxes) {
  return canvasMap(2048, 2048, (c, w, h) => {
    c.fillStyle = "white";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.scale(w / W, h / D);
    for (const box of boxes) {
      if (box.minY > 0.15 || box.barrel || box.crate) continue;
      const bw = box.maxX - box.minX,
        bd = box.maxZ - box.minZ;
      const r = Math.min(1.25, 0.28 + box.maxY * 0.12);
      for (let i = 0; i <= 8; i++) {
        const pad = (r * i) / 8;
        c.fillStyle = "rgba(0,0,0," + 0.22 * (1 - i / 9) + ")";
        c.fillRect(box.minX - pad, box.minZ - pad, bw + 2 * pad, bd + 2 * pad);
      }
    }
  });
}

// A unique strip for each paved route. R = sealed cracks and old tyre
// transfers, G = worn paint, B = resurfaced patches. Work in metres so a
// curve crosses lane markings without a material seam or a floating decal.
function roadWear() {
  return canvasMap(768, 4096, (c, w, h) => {
    const r = rng(942);
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    for (const secondary of [false, true]) {
      c.save();
      c.translate(w * (secondary ? 0.75 : 0.25), h * 0.5);
      c.scale(w / 24, h / 160);
      c.beginPath();
      c.rect(-6, -80, 12, 160);
      c.clip();
      const edge = secondary ? 4 : 5;
      const length = secondary ? 49 : 69;
      for (let i = 0; i < 21; i++) {
        const x = (2 * r() - 1) * edge,
          z = (2 * r() - 1) * length;
        const dw = 0.42 + 1.54 * r(),
          dh = 0.78 + 2.8 * r();
        c.fillStyle = "rgba(0,0,255," + (0.12 + 0.58 * r()) + ")";
        c.fillRect(x, z, dw, dh);
        c.lineWidth = 0.032 + r() * 0.025;
        c.strokeStyle = "#ff000072";
        c.strokeRect(x, z, dw, dh);
      }
      // Irregular branches start at joints under the old top coat.
      for (let j = 0; j < 72; j++) {
        let x = (2 * r() - 1) * edge,
          z = (2 * r() - 1) * length;
        const angle = r() * Math.PI * 2;
        for (let k = 0; k < 3; k++) {
          let a = angle + (k === 0 ? 0 : k === 1 ? 1.1 : -1.7);
          let u = x,
            v = z;
          c.beginPath();
          c.moveTo(u, v);
          const n = 5 + Math.floor(r() * (k === 0 ? 21 : 9));
          for (let i = 0; i < n; i++) {
            a += 0.51 * (2 * r() - 1);
            const d = 0.048 + 0.168 * r();
            u += Math.cos(a) * d + (r() - 0.5) * 0.117;
            v += Math.sin(a) * d + (r() - 0.5) * 0.117;
            c.lineTo(u, v);
          }
          c.lineWidth = k === 0 ? 0.03 + 0.043 * r() : 0.028;
          c.strokeStyle = "rgba(255,0,0," + (0.3 + r() * 0.58) + ")";
          c.stroke();
        }
      }
      for (const [x, z, dir] of secondary
        ? [
            [1.94, -36, 1],
            [-1.94, 37, -1],
          ]
        : [
            [-2.53, 19, -1],
            [2.53, 55, 1],
            [-2.53, -52, -1],
            [2.53, -21, 1],
          ]) {
        c.save();
        c.translate(x, z);
        c.scale(dir, dir);
        c.fillStyle = "#00ff00aa";
        c.beginPath();
        c.moveTo(0, -1.96);
        c.lineTo(0.69, 0.08);
        c.lineTo(0.177, -0.272);
        c.lineTo(0.177, 1.75);
        c.lineTo(-0.177, 1.75);
        c.lineTo(-0.177, -0.272);
        c.lineTo(-0.69, 0.08);
        c.closePath();
        c.fill();
        c.restore();
      }
      for (const d of [-1, 1]) {
        c.fillStyle = "#00ff00ad";
        const stop = (secondary ? 0 : -12) + d * (secondary ? 6.13 : 5.27);
        c.fillRect(d * 0.17, stop, d * (edge - 0.32), 0.28);
        c.fillRect(d * 0.17, stop + d * 0.78, d * (edge - 0.32), 0.09);
      }
      // Sweeping brake marks, uneven rubber and pairs of fine grooves.
      for (const [x, z, turn, run] of [
        [-5, 68, 2.8, 16],
        [2.71, 62, -1.24, 15],
        [-1.41, 31, -3.36, 8],
        [2.18, 4, 5.15, 15],
        [-1.74, -6, -6.3, 8],
        [3.13, -31, -2.29, 21],
        [-2.36, -51, 1.79, 12],
      ]) {
        for (const side of [-1, 1]) {
          const a = x + side * 0.972;
          const fade = c.createLinearGradient(0, z, 0, z - run);
          fade.addColorStop(0, "#ff000000");
          fade.addColorStop(0.33, "#ff00006e");
          fade.addColorStop(0.79, "#ff0000af");
          fade.addColorStop(1, "#ff000000");
          c.strokeStyle = fade;
          c.lineWidth = 0.048;
          for (let q = 0; q < 6; q++) {
            const start = a + 0.057 * q;
            c.globalAlpha = 0.28 + r() * 0.53;
            c.beginPath();
            c.moveTo(start, z);
            c.bezierCurveTo(
              start + 0.39,
              z - run * 0.58,
              start + turn * 0.39,
              z - run * 0.82,
              start + turn,
              z - run,
            );
            c.stroke();
          }
        }
      }
      c.restore();
    }
  });
}

const glsl = `
uniform sampler2D stone,stoneNR,field,fieldNR,biome,occlusion,weathering;
uniform float rain,clock;
vec2 ripples(vec2 pos){
  vec2 cell=floor(pos);
  float random=fract(52.982*fract(dot(cell,vec2(.06711,.00583))));
  vec2 centre=fract(vec2(13.31,21.52)*random)*.37+.316;
  vec2 dist=fract(pos)-centre;
  float age=fract(clock*1.84+random*7.1);
  float r=length(dist);
  float swell=(r-age*.33)*93.;
  float m=sin(swell)*exp(-.068*swell*swell)*(1.-age);
  return dist/max(.001,r)*m;
}
float band(float a,float width) {
  float d=max(.007,fwidth(a)*.75);
  return 1.-smoothstep(width-d,width+d,abs(a));
}
float extent(vec2 local,vec2 span){
  vec2 s=abs(local)-span;
  return max(s.x,s.y);
}`;

const colour = `
  vec2 p=vec2(vUv.x-.5,.5-vUv.y)*vec2(704.);
  vec3 biomeData=texture2D(biome,vUv).rgb;
  vec2 roadUV=vec2(p.x,-p.y)/6.7;
  vec2 rockUV=vec2(p.x,-p.y)/3.5;
  vec2 grassUV=vec2(p.x,-p.y)/4.8;
  vec3 aggregate=texture2D(stone,rockUV).rgb;
  vec3 grass=texture2D(field,grassUV).rgb;
  vec3 road=texture2D(map,roadUV).rgb;
  float debris=aggregate.g-.47;
  float fade=biomeData.g-.5;
  float scrub=smoothstep(.17,.79,biomeData.r+debris*1.32+fade*.12);
  vec2 local=p;
  if(abs(p.x)>110.)local.x-=sign(p.x)*220.;
  local.y+=12.;
  if(abs(p.y)>91.)local.y=p.y-sign(p.y)*184.;
  float lineX=extent(vec2(local.x,p.y),vec2(5.5,abs(p.x)<110.?288.:274.));
  float lineZ=extent(vec2(p.x,local.y),vec2(264.,4.5));
  float apron=min(lineX,lineZ);
  float paving=1.-smoothstep(-.86,.56,apron+debris*1.54+fade*.88);
  float shoulder=smoothstep(-.51,2.4,apron+debris*1.2);
  scrub*=shoulder;
  vec3 base=mix(pow(aggregate,vec3(2.2))*vec3(.84,.79,.72),
                pow(grass,vec3(2.18))*vec3(.63,1.04,.64),scrub);
  float dry=clamp((biomeData.b-.38)*1.3+biomeData.g*.52,0.,1.);
  base*=mix(.46,1.21,dry);
  base*=1.-.18*smoothstep(.49,1.91,apron)*(1.-smoothstep(1.5,3.7,apron));
  // Ruts continue from the asphalt into the two unpaved service lanes.
  float wheelA=abs(p.x-12.3+1.49*sin(p.y*.071)+fade*.21);
  float wheelB=abs(p.y-22.1+sin(p.x*.06)*2.7+fade*.39);
  float wheel=abs(abs(min(wheelA,wheelB))-1.21+debris*.24);
  float ruts=(1.-smoothstep(.064,.334,wheel))*smoothstep(.06,.72,biomeData.g+debris*1.38);
  base=mix(base,base*.32+vec3(.034,.022,.014),ruts*.71);
  vec3 tar=pow(road,vec3(2.2))*vec3(.71,.80,.89);
  tar*=.71+dry*.53;
  float north=step(0.,-lineX)*smoothstep(4.6,5.4,abs(local.y));
  float east=step(0.,-lineZ)*smoothstep(5.5,6.1,abs(local.x));
  float s=mix(local.x,local.y,east);
  float t=mix(p.y,p.x,east);
  float edge=5.04-east;
  float dashes=band(mod(t+1.5,7.5)-3.75,1.55);
  float paint=band(abs(s)-edge,.085)+dashes*band(s,.081);
  float warm=band(abs(s)-edge+.23,.043);
  float tread=band(abs(abs(s)-2.47)-.86,.23)*(.17+fade*.17);
  float pick=step(5.5,abs(local.x))*step(lineZ,0.);
  vec2 stripeUV=vec2(.25+pick*.5+clamp(mix(local.x,local.y,pick),-5.99,5.99)/24.,fract(.5-mix(p.y,-p.x,pick)/160.));
  vec3 history=texture2D(weathering,stripeUV).rgb;
  tar*=1.-tread-.42*history.b;
  tar=mix(tar,vec3(.62,.56,.43),history.g*clamp(.66+fade+debris*3.3,0.,1.));
  float wear=(north+east)*clamp(.96+debris*2.9+fade*.85,0.,1.);
  wear*=smoothstep(.09,.47,road.g);
  tar=mix(tar,vec3(.72,.63,.46),wear*clamp(paint,0.,1.)*.82);
  tar=mix(tar,vec3(.82,.42,.065),wear*warm*.98);
  tar*=1.-.71*history.r*clamp(.81+debris*2.7,.2,1.);
  float trail=abs(p.x-55.*sign(p.x)-sin(p.y*.071)*8.);
  float grit=(1.-smoothstep(1.84,3.4,trail+fade*.49))*smoothstep(78.,98.,abs(p.y));
  base=mix(base,pow(aggregate,vec3(2.13))*vec3(.47,.409,.31),grit*.92);
  base*=1.-grit*band(abs(trail)-1.23,.24)*.21;
  vec3 albedo=mix(base,tar,paving);
  vec3 nr=mix(mix(texture2D(stoneNR,rockUV).rgb,texture2D(fieldNR,grassUV).rgb,scrub),
              texture2D(normalMap,roadUV).rgb,paving);
  float wet=1.-smoothstep(.243,.406,biomeData.g*.66+biomeData.b*.34+debris*.39+(nr.b-.55)*.26);
  wet=mix(wet,min(1.,.215+wet+(.42-biomeData.g)*.3),rain);
  wet*=.4+.6*paving;
  wet*=1.-.48*history.b*paving;
  albedo*=1.-rain*.21;
  float ao=pow(texture2D(occlusion,vUv).r,1.37);
  diffuseColor.rgb=albedo*mix(1.,.48,wet)*ao;
  // The opaque colour pass doesn't need coverage, so put the puddle
  // mask in spare alpha. The post pass always writes opaque output.
  diffuseColor.a=1.-wet*paving;
`;

// All theatres share the same coastline, but not their contact shadows.
// Keep the 2 m grid on slopes. Flat blocks can use a fan, retaining every
// edge vertex so adjoining slopes have neither cracks nor T-junctions.
function islandMesh() {
  const n = W / 2,
    stride = n + 1,
    block = 8;
  const g = new T.PlaneGeometry(W, D, n, n);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  const indices = [],
    normal = g.attributes.normal;
  function flat(origin) {
    const h = pos.getY(origin);
    for (let row = 0; row <= block; row++)
      for (let col = 0; col <= block; col++) {
        const i = origin + row * stride + col;
        if (pos.getY(i) !== h || normal.getY(i) !== 1) return false;
      }
    return true;
  }
  for (let row = 0; row < n; row += block)
    for (let col = 0; col < n; col += block) {
      const origin = row * stride + col;
      if (!flat(origin)) {
        for (let k = 0; k < block; k++) {
          const start = ((row + k) * n + col) * 6;
          indices.push(...g.index.array.subarray(start, start + block * 6));
        }
        continue;
      }
      const middle = origin + (stride + 1) * (block / 2);
      let p = origin;
      for (const step of [stride, 1, -stride, -1])
        for (let k = 0; k < block; k++, p += step)
          indices.push(middle, p, p + step);
    }
  g.setIndex(indices);
  return g;
}
let terrain, wear, vegetation;
export function makeGround(scene, boxes, rain, clock) {
  const g = (terrain ??= islandMesh());
  const mat = new T.MeshStandardMaterial({
    map: maps.get("runway"),
    normalMap: maps.get("runway-nr"),
    roughness: 1,
    envMapIntensity: 0.76,
  });
  const weathering = (wear ??= roadWear()),
    biome = (vegetation ??= blendField()),
    occlusion = contacts(boxes);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      stone: { value: maps.get("shale") },
      stoneNR: { value: maps.get("shale-nr") },
      field: { value: maps.get("scrub") },
      fieldNR: { value: maps.get("scrub-nr") },
      biome: { value: biome },
      weathering: { value: weathering },
      occlusion: { value: occlusion },
      rain,
      clock,
    });
    s.fragmentShader =
      glsl +
      "\n" +
      s.fragmentShader
        .replace("#include <map_fragment>", colour)
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=mix(clamp(.38+.56*nr.b,.5,1.),.145,wet);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        vec2 xy=(nr.rg*2.-1.)*mix(.94,.056,wet);
        if(rain>0. && wet>.15){
          float reach=1.-smoothstep(6.,19.,length(vViewPosition));
          xy+=rain*reach*wet*(ripples(p*2.7)+ripples(p*3.756+vec2(15.12)))*.15;
        }
        normal=perturbNormal2Arb(-vViewPosition,normal,vec3(xy,sqrt(max(.01,1.-dot(xy,xy)))),faceDirection);
      `,
        )
        .replace(
          "#include <aomap_fragment>",
          "reflectedLight.indirectSpecular*=ao;",
        );
  };
  const ground = new T.Mesh(g, mat);
  ground.receiveShadow = true;
  scene.add(ground);
}

let softContact;
export function contact(parent, w, d, y = 0.012, opacity = 0.65) {
  if (!softContact)
    softContact = canvasMap(96, 96, (c) => {
      const r = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      r.addColorStop(0, "#ffffff");
      r.addColorStop(0.32, "#ffffffba");
      r.addColorStop(1, "#ffffff00");
      c.fillStyle = r;
      c.fillRect(0, 0, 96, 96);
    });
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      color: srgb(0x05090c),
      map: softContact,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}
