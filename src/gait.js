// Fixed-clock weight shifts belong to the simulation: a moving helmet
// and a kneeling boot must be in the same place through every optic and LOD.
import { clamp, damp, lerp } from "./core.js?rev=20261229-r4";
import { fieldAction } from "./body-motion.js?rev=20261229-r4";

export const stepLength = 1.126;
export function atRest() {
  return {
    working: 0,
    assisting: 0,
    amount: 0,
    engagement: 0,
    tucked: 0,
    offering: 0,
    pressure: 0,
    forward: 1,
    side: 0,
  };
}

export function stepStance(
  bot,
  dt,
  helpingPlayer = false,
  covering = false,
  meet = false,
) {
  const h = (bot.stance ??= atRest());
  const action = fieldAction(bot);
  h.working = damp(h.working, action.operate ? 1 : 0, 13, dt);
  h.assisting = damp(
    h.assisting,
    bot.assistTime > 0 || helpingPlayer ? 1 : 0,
    12,
    dt,
  );
  h.pressure = damp(h.pressure, action.pressure, 10, dt);
  h.tucked = damp(h.tucked, action.rushing ? 1 : 0, 10, dt);
  const free = 1 - Math.max(h.assisting, h.working);
  h.offering = damp(h.offering, meet ? free : 0, 15, dt);
  h.amount = damp(h.amount, bot.moving ? free : 0, 13, dt);
  h.engagement = damp(
    h.engagement,
    (bot.target || covering) && !action.rushing && !meet ? free : 0,
    10,
    dt,
  );
  const c = Math.cos(bot.yaw),
    s = Math.sin(bot.yaw);
  const x = bot.motionX ?? 0,
    z = bot.motionZ ?? -1;
  h.forward = damp(h.forward, -x * s - z * c, 15, dt);
  h.side = damp(h.side, x * c - z * s, 15, dt);
  return h;
}

export function posture(h, crouch, help = h.assisting) {
  const busy = Math.max(help, h.working);
  const planted = h.engagement * (1 - h.amount) * (1 - busy);
  const settle = clamp(crouch / 0.15, 0, 1),
    k = clamp((crouch - 0.17) / 0.32, 0, 1);
  const dip =
    crouch + 0.035 * planted * (1 - settle * settle * (3 - 2 * settle));
  const brace = Math.max(busy, k * k * (3 - 2 * k) * (1 - h.amount));
  const rush = h.amount * (1 - h.engagement);
  const pitch =
    -0.113 * h.amount * h.forward -
    0.094 * h.engagement -
    0.53 * dip -
    0.101 * rush -
    0.25 * help -
    0.088 * h.tucked -
    0.075 * h.pressure;
  return { planted, dip, rush, brace, pitch };
}

export const hipDrop = (sink, amount, phase) =>
  sink + amount * (0.077 + 0.024 * Math.cos(phase * 2 - 1.76));

export function footTarget(
  i,
  phase,
  hip,
  sink,
  amount,
  forward,
  lateral,
  brace,
  planted,
  strideLength = stepLength,
  firstPerson = false,
  pivot = 0,
  pivotPhase = 0,
) {
  const sign = i ? 1 : -1;
  const cycle = (phase / (2 * Math.PI) + i * 0.5) % 1,
    contact = Math.min(0.29, 0.33 / strideLength);
  const flight = clamp((cycle - contact) / (1 - contact), 0, 1);
  const lift = Math.sin(flight * Math.PI);
  const swing =
    2 *
    strideLength *
    (contact * 0.5 - cycle + flight * flight * (3 - 2 * flight));
  const rest = firstPerson
    ? 0.089 - sign * 0.157
    : lerp(sign * 0.078, -sign * 0.179, planted);
  const pivotLift = Math.max(0, sign * Math.sin(pivotPhase)) * Math.abs(pivot);
  const plantLift =
    Math.sin(Math.PI * clamp((planted - 0.31 * i) / 0.69, 0, 1)) *
    (1 - brace) *
    (1 - amount);
  const stride = lerp(
    rest * (1 - amount) +
      swing * amount * forward -
      0.105 * sign * pivot * Math.cos(pivotPhase),
    i ? -0.51 : 0.42,
    brace,
  );
  const out =
    swing * 0.82 * amount * lateral +
    (0.031 + 0.061 * planted) * sign * (1 - amount);
  const height =
    hip -
    lift * (0.241 + 0.132 * Math.cos(Math.PI * flight)) * amount * (1 - sink) -
    0.093 * pivotLift -
    0.048 * plantLift -
    (i ? 0.132 : 0) * brace;
  const toe =
    lift * amount * (-0.38 + 1.29 * swing) * forward - (i ? 0.54 : 0) * brace;

  return { stride, out, height, toe, pivotLift };
}

export function kneeAngles(stride, out, height) {
  const lean = Math.atan2(out, height),
    drop = Math.hypot(height, out);
  const length = Math.min(0.905, Math.hypot(stride, drop)),
    axis = Math.atan2(stride, drop);
  const a =
    axis +
    Math.acos(
      clamp(
        (length * length + 0.415 ** 2 - 0.492 ** 2) / (0.83 * length),
        -1,
        1,
      ),
    );
  const b =
    axis -
    Math.acos(
      clamp(
        (length * length + 0.492 ** 2 - 0.415 ** 2) / (0.984 * length),
        -1,
        1,
      ),
    );
  const knee = 0.415 * Math.cos(a),
    sole = knee + 0.492 * Math.cos(b);

  return { lean, a, b, knee, sole };
}
