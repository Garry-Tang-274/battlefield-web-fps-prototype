// The foreground never advances a weapon timer. At any frame rate the
// cassette meets the well on the "seat" beat from loadStep, at 72%.
const T = window.THREE;
const ease = T.MathUtils.smoothstep;
export const EXCHANGE = 0.56; // fraction of the equip timer remaining
const POUCH = 0.459; // both the feed tray and hand are below the frame

// Bring the stock in two stages: find the sight line, then settle into
// the shoulder. The HUD lights the reflex dot at 60% and takes over the
// S-82 at 85%. Only the foreground's lateral and angular travel ease out
// early; the sight picture, accuracy and readiness timers belong to play.
export function offAxis(slot, ads) {
  if (slot >= 5) return 1; // RIFT uses a separate vehicle designator.
  const iron = slot === 2 || slot === 4;
  return 1 - ease(ads, iron ? 0.31 : 0.11, 0.84);
}

// The camera already climbs with the shot. Pivot the two iron sights
// about their front posts instead of driving a second muzzle rise through
// the point of aim. Keep the receiver's rearward stroke and full rotation.
export function receiverDip(slot, ads, kick, pitch, reload = 0) {
  const lever = slot === 2 ? 0.556 : slot === 4 ? 0.15 : 0;
  const loose = kick * 0.023;
  // A hit drops the RIFT designator out of aim automatically. Dip its
  // thin upper edge first, before the thicker side post travels across.
  if (slot === 5)
    return loose + 0.17 * ads * (1 - ads) * ease(reload, 0, 0.006);
  if (!lever) return loose;
  return T.MathUtils.lerp(loose, lever * Math.sin(pitch), ease(ads, 0.4, 0.84));
}

// Distances are local to the model. The glove cradles the baseplate,
// including on the shorter S-82 and the rearward-sloping P-17 grip.
function rig(y, z, pitch, stroke, lift, yaw, roll, turn = 0.046, cant = 0.054) {
  return {
    grip: new T.Vector3(-0.004, y, z),
    wrist: new T.Quaternion().setFromEuler(new T.Euler(pitch, turn, cant)),
    stroke,
    lift,
    yaw,
    roll,
  };
}
const sockets = [
  rig(-0.119, -0.016, 0.18, 0.105, 0.154, 0.419, 0.72),
  rig(-0.119, -0.016, 0.18, 0.089, 0.149, 0.472, 0.79),
  null,
  rig(-0.051, -0.016, 0.18, 0.112, 0.17, 0.393, 0.65),
  rig(0.041, -0.006, 0.178, 0.157, 0.164, 0.544, 0.75, -0.223),
  // RIFT's short, wide cell slides straight down before the wrist turns.
  rig(-0.021, 0.004, 0.196, 0.109, 0.059, 0.156, 1.02, 0.102, 0.23),
];

// Spend the switch moving, not holding an empty frame. The right arm
// sweeps out; the new muzzle leads the elbow back up and checks its rise.
function present(root, left, index, remaining, start) {
  if (!(remaining > 0)) return 0;
  const stow = remaining > EXCHANGE;
  const q = stow ? (1 - remaining) / (1 - EXCHANGE) : remaining / EXCHANGE;
  const travel = q * q * (1.68 - 0.68 * q);
  const arc = 4 * travel * (1 - travel);
  const catchUp = stow ? 0 : ease(q, 0, 0.18) - ease(q, 0.18, 0.45);
  const sidearm = index === 4;
  const settle = catchUp * (sidearm ? 0.66 : index === 3 ? 1.19 : 1);
  if (stow && start) {
    root.position.lerp(start.body, 1 - travel);
    root.quaternion.slerp(start.rotation, 1 - travel);
    left.position.lerp(start.hand, 1 - travel);
    left.quaternion.slerp(start.wrist, 1 - travel);
  }
  root.position.x +=
    travel * (sidearm ? 0.114 : 0.068) + arc * (stow ? 0.018 : -0.019);
  root.position.y -= travel * (sidearm ? 0.23 : 0.269) - 0.016 * settle;
  root.position.z += 0.058 * travel + arc * (stow ? 0.018 : -0.026);
  root.rotation.x -= travel * (sidearm ? 0.32 : 0.413) - 0.044 * settle;
  root.rotation.y += 0.252 * travel + arc * (stow ? 0.046 : -0.109);
  root.rotation.z +=
    (stow ? -0.182 : 0.234) * arc - 0.158 * travel - 0.031 * settle;
  if (!stow) {
    left.position.x -= arc * 0.015;
    left.position.y -= arc * (sidearm ? 0.048 : 0.021);
    left.rotation.z += arc * 0.16;
  }
  return Math.min(1, travel * 2.1);
}

export function handlingView() {
  const pouch = new T.Vector3(),
    palm = new T.Vector3();
  const inverse = new T.Quaternion(),
    wrist = new T.Quaternion();
  const source = {
    body: new T.Vector3(),
    rotation: new T.Quaternion(),
    hand: new T.Vector3(),
    wrist: new T.Quaternion(),
  };
  let previous = 0,
    elapsed = 0,
    lastSwitch = 0,
    start = null;
  const action = { trigger: 0, open: 0 };
  function reset() {
    previous = elapsed = lastSwitch = 0;
    start = null;
  }

  // The simulation releases ADS and inspection immediately. Start the
  // outgoing sweep at the pose actually on screen, even on a quick reselect.
  function begin(root, left, switching) {
    if (switching > EXCHANGE && switching > lastSwitch && !previous) {
      start = source;
      start.body.copy(root.position);
      start.rotation.copy(root.quaternion);
      start.hand.copy(left.position);
      start.wrist.copy(left.quaternion);
    }
    if (switching <= EXCHANGE) start = null;
    lastSwitch = switching;
  }

  // First release the front support and catch the foot of the magazine.
  // During the exchange the hand is solved from one rigid socket; the two
  // transforms cannot drift apart as the wrist rolls or the weapon rocks.
  function update(root, left, model, index, reload, switching, charged, dt) {
    const socket = sockets[index];
    const { mag, home, feed } = model;
    action.open = action.trigger = 0;
    if (socket) {
      mag.position.copy(home);
      mag.rotation.set(0, 0, 0);
      feed.tray.visible = false;
    }
    if (socket && (reload || previous)) {
      if (reload) {
        previous = reload;
        elapsed = 0;
      } else elapsed += dt;
      // An interrupted partial reload must yield to a queued shot within
      // its lockout. Holstering instead gives the support hand more time.
      const abort = reload
        ? 0
        : switching > EXCHANGE
          ? ease(1 - switching, 0, 0.34)
          : ease(elapsed, 0, 0.054);
      // Retrace the nearer side of the exchange. Fading the hand and the
      // magazine separately would leave the cassette floating in mid-air.
      const t = previous + abort * ((previous < POUCH ? 0 : 1) - previous);
      if (abort === 1) previous = 0;
      const lift = ease(t, 0, 0.266) - ease(t, 0.772, 0.986);
      const grip = ease(t, 0.049, 0.216) - ease(t, 0.765, 0.938);
      const clear = 4 * grip * (1 - grip);
      const free = ease(t, 0.219, 0.347) - ease(t, 0.608, 0.72);
      const away = ease(t, 0.309, 0.456) - ease(t, 0.461, 0.65);
      const withdrawing = t < POUCH;
      const arc = 4 * away * (1 - away);
      const seat = reload ? ease(t, 0.699, 0.726) - ease(t, 0.726, 0.786) : 0;
      const shut =
        !charged && reload ? ease(t, 0.793, 0.831) - ease(t, 0.831, 0.886) : 0;
      const dip = ease(t, 0.878, 0.956) - ease(t, 0.956, 1);
      const pistol = index === 4;
      const cell = index === 5;

      // RIFT cycles immediately on a hit. Turn the socket towards the
      // left hand and lower the coil so the struck aircraft stays visible.
      if (cell) {
        root.position.x += 0.064 * lift;
        root.position.y += 0.009 * seat;
        root.rotation.x += -0.148 * lift - 0.017 * free + 0.021 * seat;
      } else {
        root.position.x += (pistol ? 0.011 : 0.026) * lift;
        root.position.y += 0.019 * seat;
        root.rotation.x += 0.214 * lift + 0.045 * free + 0.047 * seat;
      }
      root.position.x += 0.022 * away - 0.009 * free;
      root.position.y +=
        socket.lift * lift + (pistol ? 0.013 : -0.012) * free - 0.009 * dip;
      root.position.z += -0.14 * lift + 0.021 * away - 0.013 * shut;
      root.rotation.x -= 0.029 * away + 0.034 * shut + 0.022 * dip;
      root.rotation.y +=
        socket.yaw * lift + 0.036 * free - 0.078 * away + 0.011 * seat;
      root.rotation.z -=
        socket.roll * lift +
        0.088 * free -
        0.109 * away -
        0.034 * seat -
        0.043 * dip;

      // Slide along the sloping rails before turning toward the pouch.
      // Blend into carrier space below the frame to exchange magazines;
      // the fresh one comes in from farther left, feed lips facing up.
      const down = socket.stroke * free;
      mag.position.y -= down;
      if (!cell) mag.position.z += down * (pistol ? 0.222 : -0.182);
      if (away > 0) {
        inverse.copy(root.quaternion).invert();
        pouch
          .set(
            pistol ? -0.125 : -0.156,
            pistol ? -0.385 : cell ? -0.359 : -0.303,
            -0.367,
          )
          .sub(root.position)
          .applyQuaternion(inverse);
        mag.position.lerp(pouch, away);
        pouch
          .set(
            withdrawing ? -0.018 : -0.092,
            withdrawing ? -0.008 : pistol ? 0.094 : 0.067,
            0.042,
          )
          .applyQuaternion(inverse);
        mag.position.addScaledVector(pouch, arc);
        mag.rotation.set(
          away * 0.16 + arc * (withdrawing ? -0.16 : 0.377),
          away * 0.21 + arc * (withdrawing ? -0.381 : 0.352),
          away * 0.59 + arc * (withdrawing ? 0.118 : 0.345),
        );
      }
      feed.tray.visible = free > 0;
      feed.round.visible = charged || !withdrawing;
      palm.copy(socket.grip).applyQuaternion(mag.quaternion).add(mag.position);
      wrist.copy(mag.quaternion).multiply(socket.wrist);
      left.position.lerp(palm, grip);
      left.position.x -= clear * (pistol ? 0.048 : 0.065);
      left.position.y -= clear * (pistol ? 0.054 : 0.086);
      left.quaternion.slerp(wrist, grip);
      left.rotation.z += clear * 0.21;
      // On an empty reload the thumb comes off the seated magazine to
      // hit the side release. A tactical swap keeps its chambered round;
      // an induction cell locks itself and has no release to strike.
      const slap =
        !charged && !cell && reload
          ? ease(t, 0.76, 0.812) - ease(t, 0.839, 0.946)
          : 0;
      if (slap) {
        const touch = ease(t, 0.789, 0.815) - ease(t, 0.817, 0.853);
        palm.set(
          -0.039 + 0.03 * touch,
          pistol ? -0.033 : -0.026,
          pistol ? 0.022 : -0.024,
        );
        left.position.lerp(palm, slap);
        left.rotation.x += 0.28 * slap;
        left.rotation.z -= 0.11 * slap;
      }
      action.trigger = Math.max(lift, grip);
      action.open = Math.max(clear * 0.41, slap * 0.29);
    }
    action.trigger = Math.max(
      action.trigger,
      present(root, left, index, switching, start),
    );
    return action;
  }
  return { begin, reset, update };
}
