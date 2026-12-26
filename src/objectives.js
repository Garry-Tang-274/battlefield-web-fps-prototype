// One physical standard per site. A and B on the close operation are not
// A and B on the full island chain; the shared large-map sites reuse meshes.
import { glowMap, srgb } from "./art.js?rev=20261226-r1";
import { smokeTexture } from "./atmosphere.js?rev=20261226-r1";
import { group, half } from "./scenery.js?rev=20261226-r1";
import { skipHidden } from "./staging.js?rev=20261226-r1";
import { activePoint, HOLD_SECONDS } from "./modes.js?rev=20261226-r1";
import { REACH } from "./blackout.js?rev=20261226-r1";
import { twilight } from "./daylight.js?rev=20261226-r1";
import {
  signalMast,
  signalHeight,
  HALYARD,
} from "./signal-mast.js?rev=20261226-r1";
import { pennant, wave } from "./pennant.js?rev=20261226-r1";

const T = window.THREE;
const blue = srgb(0x58e6ce),
  red = srgb(0xff764c),
  neutral = srgb(0xf1d79d),
  warning = srgb(0xffbe55);
const tint = (team) => (team === 1 ? blue : team === -1 ? red : neutral);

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
  const mast = signalMast(flag, height);
  const scale = height / 5.3;
  const cloth = pennant(point.id, scale, HALYARD);
  cloth.position.y = height - 0.215 - 0.5 * scale;
  flag.add(cloth);

  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  );
  glow.position.y = height;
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
    mast,
    cloth,
    arc,
    glow,
    smoke,
    progress: 0,
    owner: 0,
    contested: false,
  };
}

// Close breakthrough has no neutral step. The defending flag runs down
// throughout the push; only a completed attack hauls the new colours up.
function hoist(g, q, secured, continuing) {
  const { flag, cloth, mast, owner } = q;
  const s = flag.userData,
    time = g.time;
  if (!continuing || time < s.time) {
    s.confirmed = -99;
    s.from = 1;
    q.smoke.visible = false;
  } else if ((owner && owner !== s.owner) || (secured && !s.secured)) {
    s.confirmed = time;
    s.from = s.height;
  }
  const age = time - s.confirmed;
  const close = g.mode === "breakthrough" && !g.front;
  s.height = secured
    ? T.MathUtils.lerp(s.from, 1, T.MathUtils.smoothstep(age, 0, 1.22))
    : close
      ? 1 - q.pressure
      : Math.abs(q.progress);
  s.time = time;
  s.owner = owner;
  s.secured = secured;
  const scale = cloth.scale.y;
  cloth.position.y = (4.8 - (1 - s.height) * 1.72) * scale - 0.215;
  signalHeight(mast, s.height);
  const distance = g.camera.position.distanceToSquared(flag.position);
  mast.frame.geometry = distance > 62 ** 2 ? mast.far : mast.near;
  wave(q, time, distance > 92 ** 2);
  // Two brief acknowledgements, never an idle strobe or a map-wide flash.
  return age < 1.1 ? Math.sin((age * 2 * Math.PI) / 1.1) ** 2 : 0;
}

function plume(smoke, time, color, strength) {
  if (!smoke.children.length || (!strength && !smoke.visible)) return;
  // Emit from the mast, not simultaneously along the whole column. Already
  // airborne wisps keep their colour after the fight or the signal ends.
  const stream = smoke.userData;
  if (!smoke.visible) {
    stream.start = time;
    for (const puff of smoke.children) puff.userData.born = null;
  }
  smoke.visible = false;
  const cycle = 2.85;
  for (let i = 0; i < smoke.children.length; i++) {
    const puff = smoke.children[i],
      s = puff.userData;
    const slot = stream.start + (i * cycle) / smoke.children.length;
    const born = slot + Math.floor((time - slot) / cycle) * cycle;
    puff.visible = born >= stream.start && (strength > 0 || s.born === born);
    if (!puff.visible) continue;
    smoke.visible = true;
    if (s.born !== born) {
      s.born = born;
      s.power = strength;
      puff.material.color.copy(color);
    }
    const f = (time - born) / cycle;
    puff.position.set(
      4.7 * f * f + f * 0.38 * Math.sin(i * 2.4 + time),
      0.26 + f * 8.1,
      1.53 * f + 0.58 * f * Math.cos(i * 2.7),
    );
    puff.scale.setScalar(0.97 + 6.7 * f);
    puff.material.rotation = i * 2.41 + time * 0.28;
    puff.material.opacity = s.power * (1 - f) * Math.min(1, 0.24 + f * 10);
  }
}

export function showObjective(g, q) {
  const live = g.phase === "active";
  const { ring, flag, cloth, arc, glow, smoke } = q;
  if (g.blackout) {
    // The painted circle is exactly the interaction envelope, not a zone.
    const t = q.panel;
    flag.visible = false;
    ring.visible = !!(live && t && activePoint(g, q) && t.state !== "off");
    if (!ring.visible) return;
    ring.position.set(t.x, t.y + 0.058, t.z);
    ring.scale.setScalar(REACH / q.radius);
    ring.material.color.copy(t.state === "armed" ? warning : tint(q.owner));
    ring.material.opacity = 0.86;
    arc.visible = !!(t.work || t.state === "armed");
    if (arc.visible) {
      arc.geometry.setDrawRange(
        0,
        Math.round(144 * (t.work || q.pressure)) * 6,
      );
      arc.material.color.copy(t.work ? neutral : tint(g.attack));
      arc.material.opacity = 1;
    }
    return;
  }
  if (ring.scale.x !== 1) {
    ring.position.set(q.x, 0.048, q.z);
    ring.scale.setScalar(1);
  }
  const continuing = flag.visible;
  const secured =
    g.mode === "breakthrough" &&
    q.owner === g.attack &&
    (g.front ? q.band < g.stage : q !== g.world.points[g.stage]);
  ring.visible = live && activePoint(g, q);
  flag.visible = ring.visible || !!(live && secured);
  if (!flag.visible) return;

  const time = g.time;
  const color = tint(q.owner);
  const contested = ring.visible && q.contested;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.8);
  const holding =
    g.front && ring.visible && q.owner === g.attack && g.front.hold > 0;
  const confirm = hoist(g, q, secured, continuing);
  cloth.material.color.copy(color);
  cloth.material.emissiveIntensity = 0.055 + 0.079 * twilight.value;
  // Fabric and perimeter show ownership. The pair of pilot lamps can
  // separately show an approaching side or flash amber during a contest.
  const signal = contested ? warning : tint(q.owner || Math.sign(q.progress));
  q.mast.lamps.material.color
    .copy(signal)
    .multiplyScalar(
      contested
        ? 0.4 + 1.6 * pulse
        : holding
          ? 0.86 + 0.46 * pulse
          : 1 + confirm,
    );

  ring.material.color.copy(contested ? warning : color);
  ring.material.opacity = contested
    ? 0.58 + pulse * 0.26
    : 0.53 + 0.36 * confirm;
  // An inner trace follows the locally controlling side in conquest, the
  // push in breakthrough and the shared clock once two sites are held.
  const conquest = g.mode === "conquest";
  const amount = holding
    ? g.front.hold / HOLD_SECONDS
    : conquest
      ? Math.abs(q.progress)
      : q.pressure;
  arc.visible = !!(ring.visible && (holding || (amount > 0 && amount < 1)));
  if (arc.visible) {
    arc.geometry.setDrawRange(0, Math.round(144 * amount) * 6);
    arc.material.color.copy(
      holding ? neutral : tint(conquest ? Math.sign(q.progress) : g.attack),
    );
    arc.material.opacity = 0.88;
  }
  glow.visible = q.radius > 8 && ring.visible;
  if (glow.visible) {
    glow.material.color.copy(signal);
    glow.scale.setScalar(
      contested
        ? 1.14 + pulse * 1.62
        : holding
          ? 1.31 + pulse
          : 1.06 + 1.48 * confirm,
    );
  }
  const rally =
    g.front && secured && q.band === g.stage - 1
      ? Math.max(0, 1 - (time - g.front.lastAdvance) / 7)
      : 0;
  const capture = time - flag.userData.confirmed < 0.72;
  plume(
    smoke,
    time,
    contested ? warning : color,
    g.front && contested ? 0.68 : capture ? 0.84 : holding ? 0.47 : rally * 0.6,
  );
}
