import { rainfall } from "./art.js?rev=20261226-r3";
import { surfaceHeight } from "./core.js?rev=20261226-r3";
import { WATER } from "./theatre.js?rev=20261226-r3";

const T = window.THREE;
const n = new T.Vector3(),
  skid = new T.Vector3(),
  at = new T.Vector3();
const rand = Math.random;

// All three vectors are scratch. Particle pools copy positions and velocities
// on emission; no reference to a round, target or collider survives the hit.
function contact(pos, normal, dir) {
  if (normal && (normal.x || normal.y || normal.z)) n.copy(normal).normalize();
  else if (dir) n.copy(dir).negate();
  else n.set(0, 1, 0);
  if (dir) skid.copy(dir).addScaledVector(n, -n.dot(dir));
  else skid.set(0, 0, 0);
  at.copy(pos).addScaledVector(n, 0.018);
}

// A grazing shot ploughs along the face. Scatter stays in the tangent
// plane so even a downward-facing lintel sheds chips towards open air.
function eject(v, out, fan, carry) {
  v.set(rand() - 0.5, rand() - 0.37, rand() - 0.5).multiplyScalar(fan);
  return v.addScaledVector(n, out - v.dot(n)).addScaledVector(skid, carry);
}

function steel(fx) {
  const floor = surfaceHeight(at.x, at.z) + 0.013;
  for (let i = 0; i < (fx.lowDetail ? 5 : 10); i++) {
    // Two long streaks peel away in the reflected direction first.
    const hot = i < 2;
    const v = eject(
      fx.v,
      1.5 + rand() * 4.8,
      hot ? 6 : 12,
      hot ? 12 : 3 + rand() * 6,
    );
    fx.lines.spark(at, v, floor, (hot ? 0.21 : 0.09) + rand() * 0.14);
  }
  fx.puff(fx.flares, at, fx.v.copy(n), 0xffce81, 0.37, 0.47, 0.082, 1.12);
  fx.puff(
    fx.clouds,
    at,
    eject(fx.v, 0.65, 1, 0.78),
    0xb6bec1,
    0.11,
    0.67,
    0.36,
    0.44,
  );
}

function splash(fx) {
  // Collision is with the submerged bed. Start the visible crown at the
  // waterline; each fine jet arcs back down before its spray disperses.
  at.y = WATER + 0.086;
  fx.ripple(at, 0.54, 0.59, 0xc7f2f7, 0.47);
  fx.puff(
    fx.clouds,
    at,
    eject(fx.v, 0.46, 1, 0.71),
    0xc4dfdd,
    0.23,
    0.83,
    0.36,
    0.58,
    -3,
  );
  for (let i = 0; i < (fx.lowDetail ? 1 : 3); i++) {
    const lift = i ? 2.3 + rand() * 1.66 : 4.55;
    const v = eject(fx.v, lift, 2.31, i ? 1.7 : 0.47);
    fx.puff(
      fx.clouds,
      at,
      v,
      0xe4f6f4,
      0.066,
      0.27 + rand() * 0.14,
      lift * 0.097,
      0.87,
      -17,
    );
  }
  for (let i = 0; i < (fx.lowDetail ? 3 : 9); i++) {
    const v = eject(fx.v, 1.5 + rand() * 3.96, 4.68, 1.43);
    fx.lines.spark(at, v, WATER, 0.24 + rand() * 0.18, true);
  }
}

export function surfaceImpact(
  fx,
  pos,
  normal,
  surface = "concrete",
  fixed = true,
  dir,
  wall,
) {
  contact(pos, normal, dir);
  if (surface === "water") return splash(fx);
  const metal = surface === "metal";
  const wood = surface === "wood",
    grass = surface === "grass";
  const soil = surface === "sand" || grass,
    tyre = surface === "rubber";
  const road = surface === "pavement",
    rock = surface === "rock";
  if (metal) steel(fx);
  else {
    const dust = wood
      ? 0xd2ad76
      : grass
        ? 0x96875a
        : soil
          ? 0xd8bc91
          : tyre
            ? 0x58544d
            : road || rock
              ? 0x918b80
              : 0xd0caba;
    const shard = wood
      ? 0xaa7041
      : grass
        ? 0x676835
        : soil
          ? 0xb49c73
          : tyre
            ? 0x252629
            : road || rock
              ? 0x554d45
              : 0x8c877a;
    for (let i = 0; i < (fx.lowDetail ? 2 : 5); i++) {
      const v = eject(fx.v, 0.91 + rand() * 2.49, 4.53, 1.73 + rand() * 2.35);
      if (wood) v.multiplyScalar(1.31);
      const slender = wood || (grass && i % 2);
      const size =
        (slender ? 0.038 : soil ? 0.012 : 0.018) * (0.63 + rand() * 0.92);
      fx.chips.spawn(
        at,
        v,
        i % 3 ? shard : dust,
        size,
        0.34 + rand() * 0.44,
        slender ? 0.37 : 1,
      );
    }
    const dry = 1 - rainfall.value * (soil ? 0.63 : 0.31);
    fx.puff(
      fx.clouds,
      at,
      eject(fx.v, soil ? 1.57 : 0.89, 0.65, 1.04),
      dust,
      0.14,
      soil ? 1.31 : tyre ? 0.45 : 0.83,
      tyre ? 0.28 : 0.71,
      0.66 * dry,
    );
    if (!fx.lowDetail && !tyre) {
      const v = eject(fx.v, 0.61, 1.49, 3.51);
      fx.puff(
        fx.clouds,
        at,
        v,
        shard,
        0.12,
        soil ? 0.87 : 0.44,
        0.31,
        0.56 * dry,
        -2.68,
      );
    }
  }
  // Basalt, bark and stacked tyres have box proxies, not flat faces.
  // As with movable cover, leave debris but no hovering sticker.
  if (
    !fixed ||
    soil ||
    wood ||
    rock ||
    tyre ||
    !normal ||
    !(normal.x || normal.y || normal.z)
  )
    return;
  fx.mark(
    pos,
    n,
    (metal ? 0.142 : 0.229) * (0.87 + rand() * 0.37),
    18,
    surface,
    dir,
    wall,
  );
}

export function targetImpact(fx, pos, head, dir, training) {
  contact(pos, null, dir);
  if (training) return steel(fx);
  // The first small kick is towards the shooter. Fabric and fasteners
  // disperse with the strike rather than reading as a cloud of masonry.
  fx.puff(
    fx.clouds,
    at,
    eject(fx.v, 0.95, 2.49, 0),
    head ? 0xe0cc9f : 0xbdad8f,
    0.168,
    head ? 0.71 : 0.63,
    0.243,
    0.84,
  );
  for (let i = 0; i < (fx.lowDetail ? 2 : 4); i++) {
    const v = eject(fx.v, i % 2 ? -0.97 : 1.31, 6.21, 0);
    fx.chips.spawn(at, v, i % 2 ? 0x483f30 : 0xa08e68, 0.017, 0.24, 0.54);
  }
  if (head) {
    const floor = surfaceHeight(at.x, at.z) + 0.013;
    fx.lines.spark(at, eject(fx.v, 1.32, 8.7, 0), floor, 0.117);
  }
}
