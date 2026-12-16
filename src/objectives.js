// One physical standard per site. A and B on the close operation are not
// A and B on the full island chain; the shared large-map sites reuse meshes.
import { canvasMap, glowMap, srgb } from "./art.js?rev=20261216-r8";
import { smokeTexture } from "./atmosphere.js?rev=20261216-r8";
import { group, tube, half } from "./scenery.js?rev=20261216-r8";
import { skipHidden } from "./staging.js?rev=20261216-r8";
import { activePoint, HOLD_SECONDS } from "./modes.js?rev=20261216-r8";

const T = window.THREE;
const banners = new Map();
const blue = srgb(0x58e6ce),
  red = srgb(0xff764c),
  neutral = srgb(0xf1d79d),
  warning = srgb(0xffbe55);
const tint = (team) => (team === 1 ? blue : team === -1 ? red : neutral);

function pennant(id) {
  if (!banners.has(id)) {
    const map = canvasMap(512, 256, (c) => {
      c.fillStyle = "#fafafa";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#12262b";
      c.fillRect(0, 8, 512, 9);
      c.fillRect(0, 239, 512, 9);
      c.fillRect(0, 0, 19, 256);
      c.font = "900 194px Arial";
      c.textAlign = "center";
      c.fillText(id, 160, 195);
      for (let i = 0; i < 3; i++)
        c.fillRect(289, 87 + i * 31, 157 - i * 17, 15);
    });
    banners.set(id, map);
  }
  const cloth = new T.Mesh(
    new T.PlaneGeometry(1.87, 1, 20, 5),
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      map: banners.get(id),
      roughness: 1,
      emissiveMap: banners.get(id),
      emissiveIntensity: 0.12,
    }),
  );
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  return cloth;
}

function paint(radius, width) {
  return new T.Mesh(
    new T.RingGeometry(radius - width, radius, 144, 1, half),
    new T.MeshBasicMaterial({
      color: neutral,
      transparent: true,
      opacity: 0.55,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

export function objective(root, point, covered = false) {
  const r = point.radius ?? 8;
  const large = r > 8;
  const ring = paint(r, large ? 0.21 : 0.14);
  ring.rotation.x = -half;
  ring.position.set(point.x, 0.048, point.z);
  root.add(ring);
  const arc = paint(r - 0.36, 0.24);
  arc.visible = false;
  ring.add(arc);
  // Keep the flag below the transfer shed, and inside the dry dock's ribs.
  const height = large && !covered ? 8.9 : 5.3;
  const flag = group(
    root,
    point.x + (point.id === "F" ? 1.7 : point.id === "H" ? 2.32 : 3.2),
    0,
    point.z + (point.id === "C" ? 4.65 : 2.2),
  );
  skipHidden(flag);
  tube(flag, 0, height / 2, 0, 0.061, height, 0x687474);
  tube(flag, 0, 0.19, 0, 0.28, 0.39, 0x45483e);
  tube(flag, 0, height, 0, 0.097, 0.16, 0xd6ad73);
  const cloth = pennant(point.id);
  const scale = height / 5.3;
  cloth.scale.setScalar(scale);
  cloth.position.set(0.99 * scale, height - 0.67 * scale, 0);
  flag.add(cloth);

  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  );
  glow.position.y = height + 0.06;
  flag.add(glow);
  const smoke = group(flag, 0, covered ? 7.64 : height, 0);
  if (large) {
    for (let i = 0; i < 5; i++)
      smoke.add(
        new T.Sprite(
          new T.SpriteMaterial({
            map: smokeTexture(),
            transparent: true,
            depthWrite: false,
          }),
        ),
      );
  }
  smoke.visible = glow.visible = false;
  flag.visible = ring.visible = false;
  return {
    ...point,
    radius: r,
    ring,
    flag,
    cloth,
    arc,
    glow,
    smoke,
    progress: 0,
    owner: 0,
    contested: false,
  };
}

function wave(q, time, camera) {
  // A remote standard occupies only a few pixels. Stagger its cloth work
  // and never rebuild the normals of a hidden or as-yet inactive flag.
  const far = camera.position.distanceToSquared(q.flag.position) > 92 ** 2;
  const cloth = q.cloth;
  const tick = Math.floor(time * 12 + q.x * 0.374);
  if (far && cloth.userData.tick === tick) return;
  cloth.userData.tick = tick;
  const geometry = cloth.geometry,
    v = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let j = 0; j < v.count; j++) {
    const t = uv.getX(j),
      phase = t * 8 - time * 4 + uv.getY(j) * 0.7 + q.x;
    v.setZ(j, t * (0.23 * Math.sin(phase) + 0.066 * Math.cos(phase * 2.31)));
    v.setY(j, uv.getY(j) - 0.5 - t * 0.13 + t * 0.062 * Math.cos(phase));
  }
  v.needsUpdate = true;
  geometry.computeVertexNormals();
}

function plume(smoke, time, color, strength) {
  smoke.visible = strength > 0;
  if (!smoke.visible) return;
  // Signals drift with the coastal wind, above eye level and out of the lane.
  for (let i = 0; i < smoke.children.length; i++) {
    const puff = smoke.children[i];
    const f = (time * 0.24 + i * 0.2) % 1;
    puff.position.set(
      7.2 * f * f,
      0.6 + f * 12,
      2.1 * f + 0.44 * Math.sin(i * 2.7),
    );
    puff.scale.setScalar(1.66 + 6.7 * f);
    puff.material.rotation = i * 2.41 + time * 0.28;
    puff.material.opacity = strength * (1 - f) * Math.min(1, f * 9);
    puff.material.color.copy(color);
  }
}

export function showObjective(g, q) {
  const live = g.phase === "active";
  const secured = g.front && q.band < g.stage && q.owner === g.attack;
  const { ring, flag, cloth, arc, glow, smoke } = q;
  ring.visible = live && activePoint(g, q);
  flag.visible = ring.visible || !!(live && secured);
  if (!flag.visible) return;

  const time = g.time;
  const color = tint(q.owner);
  const contested = ring.visible && q.contested;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.8);
  const holding =
    g.front && ring.visible && q.owner === g.attack && g.front.hold > 0;
  cloth.material.color.copy(color);
  cloth.material.emissive.copy(color);
  const scale = cloth.scale.y;
  const control = secured || q.radius === 8 ? 1 : Math.abs(q.progress);
  cloth.position.y = (4.63 - (1 - control) * 1.89) * scale;
  wave(q, time, g.camera);

  ring.material.color.copy(contested ? warning : color);
  ring.material.opacity = contested ? 0.58 + pulse * 0.26 : 0.53;
  // A second, inner arc records the attacker's advance. Once two sites are
  // held it becomes the shared twelve-second clock on both captured sites.
  arc.visible = !!(
    g.front &&
    ring.visible &&
    (holding || (q.pressure > 0 && q.pressure < 1))
  );
  if (arc.visible) {
    const amount = holding ? g.front.hold / HOLD_SECONDS : q.pressure;
    arc.geometry.setDrawRange(0, Math.round(144 * amount) * 6);
    arc.material.color.copy(holding ? neutral : tint(g.attack));
    arc.material.opacity = 0.88;
  }
  glow.visible = q.radius > 8 && ring.visible;
  if (glow.visible) {
    glow.material.color.copy(contested ? warning : color);
    glow.scale.setScalar(
      contested ? 2.43 + pulse * 1.65 : holding ? 1.46 + pulse : 1.23,
    );
  }
  const rally =
    secured && q.band === g.stage - 1
      ? Math.max(0, 1 - (time - g.front.lastAdvance) / 7)
      : 0;
  plume(
    smoke,
    time + q.z * 0.001 + 1,
    contested ? warning : color,
    !g.front ? 0 : contested ? 0.63 : holding ? 0.44 : rally * 0.57,
  );
}
