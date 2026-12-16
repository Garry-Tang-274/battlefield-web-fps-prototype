import { relief, WATER } from "./theatre.js?rev=20261216-r8";
import { rng } from "./core.js?rev=20261216-r8";
const T = window.THREE;

// Project roofs and cover into a small height map. A nearest sample keeps
// doorways sharp. Repaint it only when movable cover appears or breaks.
let terrain;
function rainTerrain(n, k) {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const h = Math.max(WATER, relief(x / k - 320, y / k - 320));
      data[(y * n + x) * 4] = Math.round((h + 2) * 8);
    }
  return data;
}
function rainShadow(walls) {
  const n = 1280,
    k = n / 640;
  const field = (terrain ??= rainTerrain(n, k));
  const data = new Uint8Array(field.length);
  const mask = new T.DataTexture(data, n, n, T.RGBAFormat);
  mask.minFilter = mask.magFilter = T.NearestFilter;
  const props = walls.filter((b) => b.crate || b.barrel || b.airdrop);
  const blocked = [];
  function refresh() {
    if (!props.some((b, i) => blocked[i] !== !b.disabled) && mask.version > 0)
      return;
    props.forEach((b, i) => {
      blocked[i] = !b.disabled;
    });
    data.set(field);
    for (const b of walls) {
      if (b.disabled) continue;
      const xa = Math.max(0, Math.floor(k * (320 + b.minX))),
        xb = Math.min(n, Math.ceil(k * (320 + b.maxX)));
      const za = Math.max(0, Math.floor(k * (320 + b.minZ))),
        zb = Math.min(n, Math.ceil(k * (320 + b.maxZ)));
      for (let j = za; j < zb; j++)
        for (let i = xa; i < xb; i++) {
          const at = 4 * (j * n + i);
          data[at] = Math.max(
            data[at],
            Math.min(255, Math.ceil(8 * (b.maxY + 2))),
          );
        }
    }
    mask.needsUpdate = true;
  }
  refresh();
  return { mask, refresh };
}

const common = `
  uniform float clock,strength;
  uniform sampler2D cover;
  varying float opacity;
  float heightAt(vec2 p){
    float b=texture2D(cover,p/640.+.5).r*31.875-2.;
    if(abs(p.x+65.)<8.&&abs(p.y-13.)<36.5)b=max(b,.043);
    if(length(p-vec2(38.,28.))<11.5)b=max(b,.118);
    return b;
  }
`;
const rainVertex =
  common +
  `
  attribute vec2 drop;
  void main(){
    float speed=10.8+5.3*drop.y;
    float age=clock*speed+position.y;
    float h=mod(age,17.);
    float length=.115+.216*drop.y;
    vec2 pos=position.xz+vec2(.19,.075)*(age+length*drop.x);
    pos=cameraPosition.xz+mod(pos-cameraPosition.xz+vec2(17.),34.)-vec2(17.);
    float level=cameraPosition.y+10.5;
    vec3 world=vec3(pos.x,level-mod(h+level,17.)-drop.x*length,pos.y);
    float d=distance(world,cameraPosition);
    opacity=(.056+.137*drop.x)*smoothstep(.78,2.3,d)*(1.-smoothstep(9.,16.5,d));
    opacity*=strength*step(heightAt(pos),world.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const sprayVertex =
  common +
  `
  uniform float screen;
  void main(){
    float t=clock*(3.7+position.z*.023)+position.y;
    float f=fract(t);
    vec2 p=position.xz+vec2(3.29,5.67)*floor(t);
    p=cameraPosition.xz+mod(p-cameraPosition.xz+9.,18.)-9.;
    float y=heightAt(p)+.016+f*(1.-f)*.188;
    vec3 world=vec3(p.x,y,p.y);
    float d=distance(world,cameraPosition);
    opacity=strength*.47*(1.-f)*(1.-smoothstep(4.,8.78,d));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    gl_PointSize=clamp(screen*(.004+f*.008)/max(.1,d),1.,8.);
  }`;

export function createSquall(scene, walls, clock) {
  const group = new T.Group();
  const seed = rng(711);
  const screen = { value: innerHeight };
  const strength = { value: 0 };
  const { mask, refresh } = rainShadow(walls);
  const cover = { value: mask };
  function material(vertexShader, fragment) {
    return new T.ShaderMaterial({
      uniforms: { cover, screen, clock, strength },
      vertexShader,
      fragmentShader: "varying float opacity; void main(){" + fragment + "}",
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
  }
  const lines = new T.BufferGeometry(),
    p = [],
    sizes = [];
  for (let i = 0; i < 13300; i++) {
    const x = seed() * 34,
      z = seed() * 34,
      offset = seed() * 17,
      n = seed();
    p.push(x, offset, z, x, offset, z);
    sizes.push(0, n, 1, n);
  }
  lines.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  lines.setAttribute("drop", new T.Float32BufferAttribute(sizes, 2));
  const drops = new T.LineSegments(
    lines,
    material(rainVertex, "gl_FragColor=vec4(.74,.85,.91,opacity);"),
  );
  const seeds = new T.BufferGeometry();
  const locations = Float32Array.from({ length: 2800 * 3 }, () => seed() * 18);
  seeds.setAttribute("position", new T.BufferAttribute(locations, 3));
  const splash = new T.Points(
    seeds,
    material(
      sprayVertex,
      `
    vec2 p=gl_PointCoord-.5;
    float fade=1.-smoothstep(.18,.51,length(p));
    gl_FragColor=vec4(.78,.89,.92,opacity*fade);
  `,
    ),
  );
  drops.frustumCulled = splash.frustumCulled = false;
  drops.renderOrder = splash.renderOrder = 5;
  group.add(drops, splash);
  scene.add(group);
  group.visible = false;
  return (rain, high) => {
    group.visible = rain > 0;
    if (!rain) return;
    strength.value = Math.sqrt(rain);
    refresh();
    lines.setDrawRange(
      0,
      2 * Math.round(strength.value * (high ? 13300 : 5900)),
    );
    seeds.setDrawRange(0, Math.round(strength.value * (high ? 2800 : 720)));
    screen.value = innerHeight;
  };
}
