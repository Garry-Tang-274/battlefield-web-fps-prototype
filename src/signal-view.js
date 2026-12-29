// Receiver hardware stays fixed. Only its dial, status lights and the
// incoming sling animate; the dropped case still uses the ground pickup.
import {
  group,
  cube,
  tube,
  sign,
  lamp,
  sides,
  half,
  place,
  batchScenery,
  finish,
} from "./scenery.js?rev=20261229-r4";
import { parachute } from "./airdrop.js?rev=20261229-r4";
import {
  home,
  HOME_RADIUS,
  UPLINK_TIME,
  DROP_SECONDS,
  PASS_TRAVEL,
  passAge,
  inbound,
} from "./signal-run.js?rev=20261229-r4";
import { surfaceHeight } from "./core.js?rev=20261229-r4";
const T = window.THREE;

function circle(parent, radius, width, color, y) {
  const mesh = new T.Mesh(
    new T.RingGeometry(radius - width, radius, 96, 1, half),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  parent.add(mesh);
  mesh.position.y = y;
  mesh.rotation.x = -half;
  return mesh;
}

function receiver(parent, team) {
  const pos = home(team),
    base = group(parent, pos.x, surfaceHeight(pos.x, pos.z), pos.z),
    color = team === 1 ? 0x65fbe4 : 0xff774d;
  const rim = circle(base, HOME_RADIUS, 0.115, color, 0.032);
  const gauge = circle(base, HOME_RADIUS - 0.22, 0.23, color, 0.038);
  const hardware = group(base);
  const lights = [];
  const plates = new T.MeshBasicMaterial({ color, toneMapped: false });
  const paint = finish("oxide", 0x4c5b59, 0.62);
  // Telescoping sensor poles with a protected battery foot and two
  // back-to-back readouts. The collar fills from bottom to top.
  for (const x of sides) {
    const rack = group(hardware, x * 4.3, 0, team * 2.3);
    cube(rack, 0, 0.14, 0, 0.53, 0.28, 0.47, paint);
    cube(rack, 0, 0.295, 0, 0.55, 0.048, 0.49, 0x222d30);
    for (const d of sides) {
      cube(rack, d * 0.185, 0.16, 0, 0.054, 0.3, 0.49, 0xc99848);
      tube(rack, d * 0.127, 2.3, 0, 0.014, 0.82, 0x303638, 8);
      tube(rack, d * 0.127, 2.71, 0, 0.021, 0.066, 0xdda645, 8);
      sign(
        rack,
        "SYNC",
        0,
        1.72,
        0.115 * d,
        0.65,
        0.21,
        d === 1 ? 0 : Math.PI,
        team === 1 ? "#036454" : "#893825",
      );
    }
    tube(rack, 0, 1.12, 0, 0.086, 1.62, 0x293739);
    for (const y of [0.42, 0.55, 1.54, 1.91])
      tube(rack, 0, y, 0, 0.108, 0.066, 0xd1aa63);
    cube(rack, 0, 1.72, 0, 0.68, 0.26, 0.22, 0x253435);
    cube(rack, 0, 1.88, 0, 0.34, 0.064, 0.18, paint);
    for (let i = 0; i < 6; i++)
      tube(rack, 0, 0.694 + i * 0.14, 0, 0.104, 0.09, 0x64706e);
    tube(rack, 0, 2.026, 0, 0.096, 0.153, plates);
    tube(rack, 0, 2.12, 0, 0.109, 0.036, 0x2b3435);
    lights.push(lamp(rack, 0, 2.03, 0, color, 1.08));
  }
  batchScenery(hardware);
  const levels = [];
  for (let i = 0; i < 6; i++) {
    const band = group(base);
    for (const x of sides)
      tube(band, x * 4.3, 0.694 + i * 0.14, team * 2.3, 0.109, 0.082, plates);
    batchScenery(band);
    levels.push(band);
  }
  return (s, time) => {
    const mine = s.side === team;
    const fraction = mine ? s.uplink / UPLINK_TIME : 0;
    const broken = mine && s.reconnect > 0;
    const phase = Math.sin(time * 9);
    plates.color.setHex(broken ? 0xffbd54 : color);
    rim.material.color.copy(plates.color);
    rim.material.opacity = broken ? 0.52 + 0.36 * phase : mine ? 0.82 : 0.46;
    gauge.visible = fraction > 0;
    if (gauge.visible)
      gauge.geometry.setDrawRange(0, 6 * Math.ceil(96 * fraction));
    for (let i = 0; i < levels.length; i++)
      levels[i].visible = fraction * 6 > i;
    for (const light of lights)
      light.scale.setScalar(broken ? 0.5 : mine ? 1.6 + phase * 0.35 : 0.9);
  };
}

function createCase(parent) {
  const pack = group(parent);
  const g = group(pack, 0, 0, 0);
  place(g, "case", 0, 0.014, 0, 0.79, 0.48, 0.48);
  const steel = 0x566267,
    rubber = 0x182723,
    brass = 0xeab468;
  cube(g, 0, 0.405, 0, 0.8, 0.026, 0.49, rubber);
  for (const side of sides) {
    // Corner boots, toggle catches and a cap over the exposed antenna.
    for (const face of sides) {
      for (const y of [0.061, 0.452])
        cube(g, side * 0.364, y, face * 0.216, 0.082, 0.093, 0.075, steel);
      cube(g, side * 0.24, 0.395, face * 0.257, 0.093, 0.135, 0.031, rubber);
      cube(g, side * 0.24, 0.402, face * 0.276, 0.058, 0.083, 0.014, steel);
      cube(g, side * 0.24, 0.417, face * 0.286, 0.064, 0.025, 0.011, brass);
      cube(g, side * 0.102, 0.092, face * 0.246, 0.123, 0.015, 0.014, steel);
    }
    for (let i = 0; i < 4; i++)
      cube(g, side * 0.397, 0.138 + i * 0.054, 0, 0.016, 0.026, 0.237, rubber);
    cube(
      g,
      side * 0.24,
      0.251,
      0,
      0.08,
      0.508,
      0.506,
      finish("oxide", 0xf0b050, 0.4),
    );
    sign(
      g,
      "LINK",
      0,
      0.237,
      0.25 * side,
      0.33,
      0.124,
      side === 1 ? 0 : Math.PI,
      "#dd9635",
      "#0b2025",
    );
    tube(g, 0.307 * side, 0.66, 0, 0.016, 0.39, 0x2c3334, 8);
    tube(g, side * 0.307, 0.858, 0, 0.025, 0.052, 0xeab468, 8);
  }
  cube(g, 0, 0.52, 0, 0.265, 0.066, 0.164, rubber);
  for (const y of [0.552, 0.681]) tube(g, 0, y, 0, 0.084, 0.024, steel);
  const lens = lamp(pack, 0, 0.616, 0, 0xffb627, 1.08);
  batchScenery(g);
  return { pack, lens };
}

// Two centre sites are under a roof. A short motorised sling takes the
// same five seconds as the outdoor parachute and retracts on touchdown.
function ceilingHoist(parent) {
  const rig = group(parent),
    motor = group(rig);
  const iron = 0x263237,
    gold = 0xdf9c40;
  cube(motor, 0, 0.45, 0, 1.42, 1, 0.45, iron);
  cube(motor, 0, -0.09, 0, 1.58, 0.22, 0.65, gold);
  tube(motor, 0, -0.29, 0, 0.16, 1.13, iron).rotation.z = half;
  for (const d of sides) {
    cube(motor, d * 0.59, -0.31, 0, 0.13, 0.36, 0.52, gold);
    tube(motor, d * 0.67, -0.3, 0, 0.12, 0.082, 0x778784).rotation.z = half;
    for (let n = 1; n <= 4; n++)
      cube(
        motor,
        d * (n - 0.43) * 0.163,
        -0.09,
        0,
        0.085,
        0.215,
        0.662,
        iron,
      ).rotation.z = -0.42;
  }
  lamp(motor, 0, -0.28, 0.21, 0xffb83e, 0.9);
  batchScenery(motor);
  const hook = group(rig);
  cube(hook, 0, 0, 0, 0.48, 0.075, 0.18, iron);
  const ropes = sides.map((d) => {
    cube(hook, d * 0.196, -0.099, 0, 0.064, 0.22, 0.173, gold);
    return tube(rig, d * 0.196, 0, 0, 0.014, 1, iron, 8);
  });
  let landed = -Infinity;
  return (height, s, time) => {
    rig.visible = !!height;
    if (!height || time < landed - DROP_SECONDS) landed = -Infinity;
    if (!height) return;
    rig.position.y = height;
    const lowering = inbound(s) && !s.x && !s.z;
    if (lowering) landed = time + s.delay;
    const t = lowering ? s.delay / DROP_SECONDS : (time - landed) / 0.88;
    const progress = 1 - T.MathUtils.smoothstep(t, 0, 1);
    const length = 0.18 + progress * (height - 1.36);
    hook.position.y = -0.34 - length;
    for (const rope of ropes) {
      rope.scale.y = length;
      rope.position.y = -0.34 - length / 2;
    }
    if (lowering) return height + hook.position.y - 0.82;
  };
}

export function signalView(scene) {
  const relay = group(scene),
    stations = sides.map((side) => receiver(relay, side)),
    { pack, lens } = createCase(relay);
  relay.visible = false;
  const landing = circle(relay, 1.7, 0.09, 0xffce73, 0.04);
  // The chute has its own touchdown transform. Taking the beacon as it
  // lands must not make the collapsed canopy follow the new carrier.
  const sling = { load: { position: new T.Vector3() }, dir: 1 };
  let canopy,
    hoist,
    landedAt = -Infinity;
  const hand = new T.Vector3(),
    received = new T.Vector3();
  let lastPass = 0;
  return function draw(g) {
    const s = g.signal;
    relay.visible = g.phase === "active" && !!s;
    if (!relay.visible) {
      landedAt = -Infinity;
      lastPass = 0;
      hoist?.(0, s, g.time);
      return;
    }
    const map = g.world.map;
    for (const update of stations) update(s, g.time);
    if (!hoist && map.signalHoist) hoist = ceilingHoist(relay);
    const suspended = hoist?.(map.signalHoist, s, g.time);
    const falling = inbound(s);
    const position = sling.load.position;
    landing.visible = falling;
    if (falling) {
      const floor = surfaceHeight(s.x, s.z);
      const elapsed = DROP_SECONDS - s.delay;
      if (suspended != null) {
        pack.position.set(s.x, suspended, s.z);
        pack.rotation.set(0, -0.31, 0);
      } else {
        if (!canopy) {
          canopy = parachute(relay);
          canopy.rig.scale.setScalar(0.51);
        }
        const sway =
          Math.sin((elapsed * Math.PI) / DROP_SECONDS) *
          Math.sin(elapsed * 2.7);
        sling.dir = s.x < 0 ? -1 : 1;
        position.set(
          s.x + sway * 0.34,
          floor + s.delay * 5.3 + 0.02,
          s.z + sway * 0.2,
        );
        landedAt = g.time + s.delay;
        pack.rotation.set(sway * 0.08, -0.31 + sway * 0.22, -sway * 0.14);
        pack.position.copy(position);
      }
      pack.scale.setScalar(1);
      landing.position.set(s.x, floor + 0.04, s.z);
      landing.material.opacity = 0.62 + 0.31 * Math.sin(elapsed * 6);
    }
    if (canopy) {
      const since = g.time - landedAt;
      canopy.rig.visible =
        since < 2.4 && (since >= 0 || (falling && suspended == null));
      if (canopy.rig.visible) {
        if (!falling) position.y = surfaceHeight(position.x, position.z) + 0.02;
        canopy.animate(
          sling,
          canopy.duration * (1 - (falling ? s.delay : 0) / DROP_SECONDS) +
            2 * Math.max(0, since),
        );
      }
    }
    // The rules transfer ownership at key-down. Let the physical case
    // travel the last arm's length without ever delaying aim or fire.
    const t = T.MathUtils.smoothstep(passAge(s, g.time), 0, PASS_TRAVEL);
    const passing = t < 1 && !g.player.dead && !g.player.vehicle;
    const mine = s.carrier === g.player;
    pack.visible = !mine || passing;
    if (!pack.visible) return;
    lens.scale.setScalar(1.1 + 0.43 * Math.sin(g.time * 6));
    if (falling) return;
    if (s.carrier && !mine) {
      const b = s.carrier;
      pack.rotation.set(0, b.yaw, 0);
      pack.scale.setScalar(0.76);
      pack.position.set(
        b.x + 0.39 * Math.sin(b.yaw),
        b.y + 1.06 - b.duck + 0.018 * Math.cos(b.walk * 6),
        b.z + 0.39 * Math.cos(b.yaw),
      );
    } else if (!mine) {
      pack.position.set(s.x, surfaceHeight(s.x, s.z) + 0.02, s.z);
      pack.rotation.set(0, -0.31, 0);
      pack.scale.setScalar(1);
    }
    if (passing) {
      if (mine && lastPass !== s.passAt) received.copy(pack.position);
      lastPass = s.passAt;
      hand
        .set(-0.47, -0.79, -0.74)
        .applyQuaternion(g.camera.quaternion)
        .add(g.camera.position);
      if (mine) pack.position.copy(received);
      pack.position.lerp(hand, mine ? t : 1 - t);
      pack.position.y += 0.19 * Math.sin(Math.PI * t);
      pack.scale.setScalar(0.56 + 0.2 * (mine ? 1 - t : t));
    }
  };
}
