import { highway, WATER } from "./theatre.js?rev=20261229-r3";
import { bedrock } from "./bedrock.js?rev=20261229-r3";
import { drawGroups } from "./draw-ranges.js?rev=20261229-r3";
import { relayLand } from "./relay-land.js?rev=20261229-r3";
import { maps, canvasMap, srgb, tile } from "./art.js?rev=20261229-r3";
import { rng, clamp, terrainHeight } from "./core.js?rev=20261229-r3";
import {
  extent,
  smooth,
  terrainFields,
  biomeSize,
} from "./terrain-fields.js?rev=20261229-r3";
export {
  noise,
  grassCover,
  soilPatch,
} from "./terrain-fields.js?rev=20261229-r3";
const T = window.THREE;
const W = extent,
  D = extent;
export function paved(x, z) {
  return (
    highway(x, z) ||
    (Math.abs(x + 65) < 8.5 && Math.abs(z - 13) < 37) ||
    Math.hypot(x - 38, z - 28) < 11.95
  );
}
function blendField() {
  const t = new T.DataTexture(
    terrainFields().biome,
    biomeSize,
    biomeSize,
    T.RGBAFormat,
  );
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
    const fixed = boxes.filter(
      (b) => b.minY <= 0.15 && !b.barrel && !b.crate && !b.barricade,
    );
    // Paint dust first (G), then the darker footprint (R). A later
    // dust ring can never lighten a neighbouring shadow. Batch each
    // band so the canvas changes colour eleven times per map, not prop.
    for (let i = 10; i >= 0; i--) {
      const spread = i < 8 ? i / 7 : 1.04 + (i - 8) * 0.43;
      c.fillStyle =
        i < 8
          ? "rgba(0,0,0," + 0.25 * (1 - i / 9) + ")"
          : "rgba(255,0,255," + (11 - i) * 0.086 + ")";
      for (const box of fixed) {
        const pad = spread * Math.min(1.28, 0.29 + box.maxY * 0.14);
        const bw = box.maxX - box.minX,
          bd = box.maxZ - box.minZ;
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
uniform sampler2D stone,stoneNR,field,fieldNR,biome,occlusion,weathering,bed;
uniform float rain,clock;
varying float elevation,slope;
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
  vec4 biomeData=texture2D(biome,vUv);
  vec2 contact=texture2D(occlusion,vUv).rg;
  vec2 metres=vec2(p.x,-p.y);
  // Vary the phase of the scans with the soil beneath them. Move the
  // matching normals with the same UVs; leave survey markings stationary.
  vec2 drift=biomeData.ag-vec2(.5);
  vec2 roadUV=(metres+drift*.32)/6.7;
  vec2 rockUV=(metres+drift*.71)/3.5;
  vec2 grassUV=(metres+drift*1.21)/4.8;
  vec3 aggregate=texture2D(stone,rockUV).rgb;
  vec3 grass=texture2D(field,grassUV).rgb;
  vec3 road=texture2D(map,roadUV).rgb;
  // Cross the metre-scale scans with a rotated fine gravel layer. The
  // coarse sand, grass and dust share a broken edge without matching tiles.
  vec3 gritMap=texture2D(stone,mat2(.97,.24,-.24,.97)*rockUV*2.53).rgb;
  float chips=gritMap.g-.47;
  float debris=aggregate.g-.47+chips*.43;
  float fade=biomeData.g-.5;
  float stain=biomeData.a-.5;
  vec2 strata=metres*vec2(.027,.041)+vec2(.008,.016)*elevation;
  vec4 plate=texture2D(bed,strata+drift*vec2(.043,.059));
  vec4 fragments=texture2D(bed,mat2(.77,.64,-.64,.77)*metres*.098+drift*.091);
  float fault=plate.b*.75+fragments.b*.36;
  float tint=plate.a-.5;
  float bank=smoothstep(.09,.44,slope)*smoothstep(.04,1.6,elevation);
  float crest=smoothstep(1.1,5.2,elevation);
  float ledge=smoothstep(.28,.79,.49*bank+.18*crest+.64*stain+.35*tint+.49*fade+.61*chips);
  ledge*=smoothstep(.0,.98,elevation);
  float dust=clamp(1.-contact.g,0.,1.)*smoothstep(-.36,.23,debris*1.4+.5*stain+.08);
  float scrub=smoothstep(.18,.74,biomeData.r+debris*1.39+fade*.17+stain*.41);
  scrub*=(1.-.93*ledge)*(1.-dust*.94);
  vec2 local=p;
  if(abs(p.x)>110.)local.x-=sign(p.x)*220.;
  local.y+=12.;
  if(abs(p.y)>91.)local.y=p.y-sign(p.y)*184.;
  float lineX=extent(vec2(local.x,p.y),vec2(5.5,abs(p.x)<110.?288.:274.));
  float lineZ=extent(vec2(p.x,local.y),vec2(264.,4.5));
  float apron=min(lineX,lineZ);
  float paving=1.-smoothstep(-.68,.18,apron+debris*2.18+fade*.95+stain*.36+fault*.32);
  float shoulder=smoothstep(-.51,2.4,apron+debris*1.72+fade*.73);
  scrub*=shoulder;
  vec3 soil=pow(aggregate,vec3(2.2))*vec3(.89,.79,.69);
  vec3 turf=pow(grass,vec3(2.18))*mix(vec3(.43,.82,.69),vec3(.87,1.08,.66),biomeData.b);
  float tuft=fragments.a-.5;
  turf*=1.+.65*tuft+vec3(.17,.33,.19)*fade-.29*fragments.b;
  vec3 base=mix(soil,turf,scrub);
  float dry=clamp((biomeData.b-.38)*1.3+biomeData.g*.52,0.,1.);
  base*=mix(.45,1.14,dry)*(1.+chips*(.94-.38*scrub)+stain*.29+scrub*tint*.15);
  // Project folded bands of weathered basalt through the *actual* grade.
  // Lower benches collect ochre grit; the high, fractured faces dry grey.
  vec3 basalt=soil*mix(vec3(.42,.44,.46),vec3(.55,.67,.81),biomeData.b);
  basalt*=clamp(.92+tint*.57+tuft*.32+stain*.51+chips*1.14-fault*.62,.16,1.57);
  base=mix(base,basalt,ledge);
  base=mix(base,soil*vec3(.59,.57,.52)*(1.+chips*1.76),dust*.65);
  // The intertidal strip follows the actual displaced mesh. A rolling dark
  // wash below the pale, saline high-water mark joins land to breaking surf.
  float sand=elevation-(${WATER})+.24*fade+.41*debris;
  float beach=1.-smoothstep(.79,1.75,sand);
  float flood=1.-smoothstep(.16,.89,sand+.072*sin(p.x*.34+p.y*.59+clock*1.43));
  base=mix(base,soil*vec3(1.19,1.07,.91)*(1.05+chips+fade*.29),beach);
  base*=1.-flood*.32;
  base*=1.-.18*smoothstep(.49,1.91,apron)*(1.-smoothstep(1.5,3.7,apron));
  // Ruts continue from the asphalt into the two unpaved service lanes.
  float wheelA=abs(p.x-12.3+1.49*sin(p.y*.071)+fade*.21);
  float wheelB=abs(p.y-22.1+sin(p.x*.06)*2.7+fade*.39);
  float wheel=abs(abs(min(wheelA,wheelB))-1.21+debris*.24);
  float ruts=(1.-smoothstep(.064,.334,wheel))*smoothstep(.06,.72,biomeData.g+debris*1.38);
  base=mix(base,base*.32+vec3(.034,.022,.014),ruts*.71);
  vec3 tar=pow(road,vec3(2.2))*vec3(.71,.80,.89);
  tar*=(.67+dry*.53)*(1.+chips*.57+stain*.2);
  float north=step(0.,-lineX)*smoothstep(4.6,5.4,abs(local.y));
  float east=step(0.,-lineZ)*smoothstep(5.5,6.1,abs(local.x));
  // Fade the paint at junctions, not its coordinate frame: interpolating
  // the axes sweeps a second, curved "stripe" across the entire lane.
  float pick=step(5.5,abs(local.x))*step(lineZ,0.);
  float s=mix(local.x,local.y,pick);
  float t=mix(p.y,p.x,pick);
  float edge=5.04-pick;
  float dashes=band(mod(t+1.5,7.5)-3.75,1.55);
  float paint=band(abs(s)-edge,.085)+dashes*band(s,.081);
  float warm=band(abs(s)-edge+.23,.043);
  float tread=band(abs(abs(s)-2.47)-.86,.23)*(.17+fade*.17);
  vec2 stripeUV=vec2(.25+pick*.5+clamp(mix(local.x,local.y,pick),-5.99,5.99)/24.,fract(.5-mix(p.y,-p.x,pick)/160.));
  vec3 history=texture2D(weathering,stripeUV).rgb;
  tar*=1.-tread-.42*history.b;
  tar=mix(tar,vec3(.62,.56,.43),history.g*clamp(.66+fade+debris*3.3,0.,1.));
  float wear=(north+east)*clamp(.96+debris*2.9+fade*.85,0.,1.);
  wear*=smoothstep(.09,.47,road.g);
  tar=mix(tar,vec3(.72,.63,.46),wear*clamp(paint,0.,1.)*.82);
  tar=mix(tar,vec3(.82,.42,.065),wear*warm*.98);
  tar*=1.-.71*history.r*clamp(.81+debris*2.7,.2,1.);
  float trail=abs(p.x-(p.x<0.?-55.:55.)-sin(p.y*.071)*8.);
  float grit=(1.-smoothstep(1.58,3.22,trail+fade*.72+stain*.47+debris*1.39))*smoothstep(78.,98.,abs(p.y));
  float lanes=band(abs(trail)-1.23+fade*.17+chips*.33,.235);
  vec3 gravel=soil*vec3(.82,.68,.56)*(.87+.37*fade+.61*stain+.98*chips);
  base=mix(base,gravel,grit*.84);
  base*=1.-grit*lanes*(.29+.28*fade);
  scrub*=1.-grit;
  ledge*=1.-grit*.84;
  vec3 albedo=mix(base,tar,paving);
  #ifdef COBBLES
    // Worn running bond and two inset stone curbs on the market streets.
    // Filter the mortar at oblique angles; use the same AO and wetness as
    // the asphalt, so there is no sheet floating above tracks and shadows.
    float block=extent(p-vec2(2.,-5.),vec2(56.,57.));
    if(block<.42){
      float city=1.-smoothstep(-.74,.38,block+.52*chips);
      float curb=smoothstep(-.24,-.13,apron+.06*debris);
      vec2 grid=vec2(p.x/.82,p.y/.445);
      grid.x+=.5*mod(floor(grid.y),2.);
      vec2 joints=abs(fract(grid)-.5);
      float seam=1.-smoothstep(.0,.024+.16*min(1.,length(vViewPosition)*.01),min(.5-joints.x,.5-joints.y));
      float individual=fract(52.982*fract(dot(floor(grid),vec2(.06711,.005837))));
      float stonework=.74+.37*individual+.35*chips+.18*fade;
      vec3 brick=mix(soil*vec3(1.23,1.13,1.04),tar*vec3(1.11,1.07,1.04),.39)*stonework;
      float nearView=1.-smoothstep(8.,54.,length(vViewPosition));
      brick*=1.-.48*seam*nearView;
      brick*=1.-.32*smoothstep(.17,.94,max(joints.x,joints.y));
      brick*=mix(vec3(1.),vec3(1.44,1.34,1.29),1.-smoothstep(.22,.29,abs(apron-.2)));
      albedo=mix(albedo,brick,curb*city);
      // Two zebra crossings frame the plaza without blocking vehicles.
      float walk=max(1.-smoothstep(1.1,1.17,abs(abs(p.y+12.)-8.9)),0.);
      float bars=1.-smoothstep(.28,.32,abs(fract(p.x/.98)-.5));
      float stripes=walk*bars*(1.-smoothstep(4.3,4.38,abs(p.x)))*nearView;
      albedo=mix(albedo,vec3(.63,.56,.42),stripes*clamp(.62+chips+debris,.1,1.));
      paving=max(paving,city);
    }
  #endif
  // The parking aprons are part of the wet terrain, not a flat box
  // covering the water layer. Wheel scuffs cross the expansion joints.
  vec2 parking=abs(p)-vec2(29.,248.);
  float ramp=extent(parking,vec2(18.5,12.5));
  if(ramp<.34){
    float hard=1.-smoothstep(-.116,.084,ramp+.17*chips);
    vec2 seams=abs(mod(parking,vec2(3.655,4.16))-vec2(1.8275,2.08));
    float cracks=1.-smoothstep(.007,.044,min(seams.x,seams.y));
    vec2 bay=vec2(abs(mod(parking.x+3.655,7.31)-3.655),abs(parking.y));
    float tread=abs(bay.x-2.51+chips*.19+fade*.26);
    float tyres=1.-smoothstep(.09,.31,tread);
    vec3 concrete=mix(soil,tar,.44)*vec3(.97,1.11,1.23);
    concrete*=(.91+.36*fade)*(1.-.44*cracks)*(1.-tyres*(.17+.51*fade));
    float marking=1.-smoothstep(.05,.079,max(bay.x,bay.y-9.95));
    float cap=1.-smoothstep(.05,.089,max(bay.x-.66,abs(bay.y-9.95)));
    float paint=clamp(.89+chips*.46+debris*.79,.23,1.)*(1.-.37*cracks);
    concrete=mix(concrete,vec3(.758,.417,.082),max(marking,cap)*paint);
    albedo=mix(albedo,concrete,hard);
    paving=max(paving,hard);
  }
  vec3 nr=mix(mix(texture2D(stoneNR,rockUV).rgb,texture2D(fieldNR,grassUV).rgb,scrub),
              texture2D(normalMap,roadUV).rgb,paving);
  float wet=1.-smoothstep(.243,.406,biomeData.g*.66+biomeData.b*.34+debris*.39+(nr.b-.55)*.26);
  wet=mix(wet,min(1.,.215+wet+(.42-biomeData.g)*.3),rain);
  // Moist earth darkens but cannot be a mirror on a sloping face.
  wet*=mix(.21+.18*rain,1.,paving)*(1.-.84*bank);
  wet=max(wet,.55*flood);
  wet*=1.-.48*history.b*paving;
  albedo*=1.-rain*.21;
  float ao=pow(contact.r,1.39);
  diffuseColor.rgb=albedo*mix(1.,.48,wet)*ao;
  // The opaque colour pass doesn't need coverage, so put the puddle
  // mask in spare alpha. The post pass always writes opaque output.
  diffuseColor.a=1.-wet*paving;
`;

// Match the two-metre triangles at the waterline and on steep headlands.
export function groundMeshHeight(x, z, grade) {
  const a = Math.floor(x * 0.5) * 2,
    b = Math.floor(z * 0.5) * 2;
  const u = 0.5 * (x - a),
    v = 0.5 * (z - b);
  const dx = terrainHeight(a + 2, b),
    dz = terrainHeight(a, b + 2);
  if (u + v < 1) {
    const h = terrainHeight(a, b);
    if (grade) grade.set((dx - h) * 0.5, (dz - h) * 0.5);
    return h * (1 - u - v) + dx * u + dz * v;
  }
  const h = terrainHeight(a + 2, b + 2);
  if (grade) grade.set((h - dz) * 0.5, (h - dx) * 0.5);
  return h * (u + v - 1) + dx * (1 - v) + dz * (1 - u);
}

// Same two off-road tracks as the ground shader. This affects only
// non-solid grass, not the biome used by footstep audio or the traffic AI.
export function trackCover(x, z) {
  if (Math.abs(z) < 78) return 1;
  const dist = Math.abs(x - (x < 0 ? -55 : 55) - 8 * Math.sin(z * 0.071));
  const bare = 1 - smooth(clamp((dist - 1.58) / 1.64, 0, 1));
  return 1 - bare * smooth(clamp((Math.abs(z) - 78) / 20, 0, 1));
}

// All theatres share the same coastline, but not their contact shadows.
// Keep the 2 m grid on slopes. Flat blocks can use a fan, retaining every
// edge vertex so adjoining slopes have neither cracks nor T-junctions.
export function islandMesh() {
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
  function append(row, col) {
    const origin = row * stride + col;
    if (!flat(origin)) {
      for (let k = 0; k < block; k++) {
        const start = ((row + k) * n + col) * 6;
        indices.push(...g.index.array.subarray(start, start + block * 6));
      }
      return;
    }
    const middle = origin + (stride + 1) * (block / 2);
    let p = origin;
    for (const step of [stride, 1, -stride, -1])
      for (let k = 0; k < block; k++, p += step)
        indices.push(middle, p, p + step);
  }
  // Keep four contiguous 16 m patches per visibility cell. Vertices are
  // still shared with all four neighbours, including normals on slopes.
  // Wind back along alternate rows. Views along the coast then join the
  // end of one visible row to the start of the next in a single draw.
  const regions = [],
    cell = 2 * block;
  for (let row = 0; row < n; row += cell)
    for (let offset = 0; offset < n; offset += cell) {
      const col = (row / cell) % 2 ? n - cell - offset : offset;
      const start = indices.length;
      append(row, col);
      append(row, col + block);
      append(row + block, col);
      append(row + block, col + block);
      regions.push({ start, end: indices.length });
    }
  g.setIndex(indices);
  g.computeBoundingSphere();
  return { geometry: g, select: drawGroups(g, regions) };
}
let terrain, wear, vegetation;

// The range sits on a concrete slab above the sand. Keep the surveyed
// 10 m stripes, crate shadows and targets separate from its weathering.
export function rangePaving(rain) {
  const mat = tile("slab", 0xe4e0d3, 0.91, 0, 0.93);
  mat.userData.metres = 5;
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => "range-slab";
  mat.onBeforeCompile = (shader) => {
    base(shader);
    Object.assign(shader.uniforms, {
      aggregate: { value: maps.get("shale") },
      scars: { value: (wear ??= roadWear()) },
      biome: { value: (vegetation ??= blendField()) },
      rain,
    });
    shader.fragmentShader = `
      uniform sampler2D aggregate, scars, biome;
      uniform float rain;
      ${shader.fragmentShader}
    `
      .replace(
        "#include <lights_physical_fragment>",
        `
      vec2 pos = vUv * 5.;
      vec3 grit = texture2D(aggregate,vUv*1.68).rgb;
      vec2 sampleUV = vec2(.026+pos.x*.028, .17+pos.y/160.);
      vec3 wear = texture2D(scars,sampleUV).rgb;
      vec2 cell = pos / vec2(3.2,3.65);
      float tint = fract(dot(floor(cell),vec2(.382,.7147)));
      vec2 cut = (1.-abs(fract(cell)*2.-1.))*vec2(1.6,1.825);
      float dist = min(cut.x,cut.y);
      float pixel = max(.005, fwidth(dist));
      float seam = 1.-smoothstep(.005,.015+pixel,dist+grit.r*.009-.006);
      float stain = 1.-smoothstep(.02,.16,dist);
      float edge = min(min(pos.x,16.-pos.x),min(pos.y,73.-pos.y));
      float sand = 1.-smoothstep(.02,.59,edge+(.49-grit.g)*1.12);
      float scuff = texture2D(map,vUv*.43+vec2(.36,.48)).g;
      vec3 concrete = diffuseColor.rgb * (.78 + tint*.25 + .61*scuff + .36*grit.g);
      concrete *= (1.-.23*wear.b)*(1.-.72*wear.r)*(1.-.13*stain);
      concrete = mix(concrete,pow(grit,vec3(2.2))*vec3(.79,.72,.62),sand*.79);
      concrete *= 1.-.78*seam*min(1.,.042/pixel);
      vec4 pools = texture2D(biome,vec2(.395,.43)+pos/704.);
      float sheen = rain*smoothstep(.26,.72,.55*pools.g+.41*pools.a+
        .42*(scuff-.41)+.23*wear.b+.08*stain);
      diffuseColor.rgb = concrete*(1.-.19*rain-.37*sheen);
      roughnessFactor = mix(roughnessFactor,.34,sheen);
      #include <lights_physical_fragment>
    `,
      )
      .replace(
        "#include <aomap_fragment>",
        `
      // Match the clouded sun on the runway, not a bright solar disc
      // reflected by every wet joint on the training pad.
      reflectedLight.directSpecular *= 1.-.985*rain;
    `,
      );
  };
  return mat;
}

export function makeGround(scene, boxes, rain, clock, coast, district = false) {
  const { geometry, select } = (terrain ??= islandMesh());
  const mat = new T.MeshStandardMaterial({
    map: maps.get("runway"),
    normalMap: maps.get("runway-nr"),
    roughness: 1,
    envMapIntensity: 0.76,
  });
  if (district) mat.defines.COBBLES = 1;
  const weathering = (wear ??= roadWear()),
    biome = (vegetation ??= blendField()),
    occlusion = contacts(boxes);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      stone: { value: maps.get("shale") },
      stoneNR: { value: maps.get("shale-nr") },
      field: { value: maps.get("scrub") },
      fieldNR: { value: maps.get("scrub-nr") },
      bed: { value: bedrock() },
      biome: { value: biome },
      weathering: { value: weathering },
      occlusion: { value: occlusion },
      rain,
      clock,
    });
    s.vertexShader =
      "varying float elevation,slope;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nelevation=position.y; slope=length(normal.xz);",
      );
    s.fragmentShader =
      glsl +
      "\n" +
      s.fragmentShader
        .replace("#include <map_fragment>", colour)
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=mix(clamp(.38+.56*nr.b+.16*scrub,.5,1.),.145,wet);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        vec2 xy=(nr.rg*2.-1.)*mix(.94,.056,wet);
        xy+=(plate.rg*2.-1.)*(.49*ledge+.066*bank+.054*dust);
        xy+=(fragments.rg*2.-1.)*(.24*ledge+.23*scrub+.083*grit);
        if(rain>0. && wet>.15){
          float reach=1.-smoothstep(6.,19.,length(vViewPosition));
          xy+=rain*reach*wet*(ripples(p*2.7)+ripples(p*3.756+vec2(15.12)))*.15;
        }
        normal=perturbNormal2Arb(-vViewPosition,normal,vec3(xy,sqrt(max(.01,1.-dot(xy,xy)))),faceDirection);
      `,
        )
        .replace(
          "#include <aomap_fragment>",
          `
          reflectedLight.indirectSpecular*=ao;
          // Keep the sky in puddles, but not a bright solar disc when
          // a storm has completely covered it.
          reflectedLight.directSpecular*=(1.-.985*rain)*mix(.43,1.,max(paving,wet));
          #ifndef USE_SHADOWMAP
            reflectedLight.directSpecular*=.42;
          #endif
          `,
        );
  };
  // Three draws each visible group only when material is an array.
  const ground = new T.Mesh(geometry, [mat]);
  ground.receiveShadow = true;
  scene.add(ground);
  if (coast) coast.add(relayLand(geometry, biome, rain));
  return select;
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
