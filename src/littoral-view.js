import { clamp, surfaceHeight } from "./core.js?rev=20261226-r1";
import { stationHeight } from "./vehicles.js?rev=20261226-r1";
import { kneeAngles, padPose } from "./walker.js?rev=20261226-r1";
import { cockpit, flash } from "./command-view.js?rev=20261226-r1";
import { mountAngles } from "./vehicle-pose.js?rev=20261226-r1";
import { group, sign, sides, half } from "./scenery.js?rev=20261226-r1";

// Bake one leg, wheel or hydrofoil, then share its materials and geometry
// across the rig. Close-up parts and their proxies use the same paint slot.
function template(parent, name) {
  const source = parent.getObjectByName(name);
  source.parent.remove(source);
  return () => {
    const part = source.clone();
    parent.add(part);
    return part;
  };
}

function outriggers(outer) {
  const arm = template(outer, "haunch"),
    shin = template(outer, "shank"),
    boot = template(outer, "claw");
  const legs = [];
  for (const s of sides)
    for (const d of sides) {
      legs.push({
        s,
        d,
        hip: arm(),
        knee: shin(),
        foot: boot(),
        bearing: Math.atan2(-d, s),
      });
    }
  return (j, height) => {
    const c = Math.cos(j.yaw),
      sY = Math.sin(j.yaw);
    for (const { s, d, hip, knee, foot, bearing } of legs) {
      const pad = padPose(j, s, d);
      const ground = surfaceHeight(
        j.x + pad.x * c + pad.z * sY,
        j.z + pad.z * c - pad.x * sY,
      );
      const plane =
        j.y + j.bump + pad.x * Math.sin(j.roll) - pad.z * Math.sin(j.pitch);
      const ankle = 0.285 + pad.lift + clamp(ground - plane, -0.55, 0.56);
      const dx = pad.x - s * 0.66,
        dz = pad.z - d * 0.776;
      const yaw = Math.atan2(-dz, dx);
      const { thigh, shin, extension } = kneeAngles(
        Math.hypot(dx, dz),
        height - ankle,
      );
      hip.position.set(s * 0.66, height, d * 0.776);
      hip.rotation.set(0, yaw, thigh, "YXZ");
      knee.position
        .set(0, -0.88, 0)
        .applyQuaternion(hip.quaternion)
        .add(hip.position);
      knee.rotation.set(0, yaw, shin, "YXZ");
      knee.scale.y = extension;
      foot.position.set(pad.x, ankle, pad.z);
      foot.rotation.set(0, bearing, pad.lift * 0.29, "YXZ");
    }
  };
}

function walker(outer, chassis) {
  const base = outer.getObjectByName("cradle");
  const head = outer.getObjectByName("citadel");
  const arms = outer.getObjectByName("pincers");
  head.attach(arms);
  const walk = outriggers(outer);
  sign(head, chassis.code, 0, 0.247, 1.298, 0.738, 0.154);
  const panels = sides.map((s) => {
    const wing = outer.getObjectByName(s < 0 ? "wingL" : "wingR");
    head.attach(wing);
    sign(
      arms,
      "///",
      1.608 * s,
      -0.014,
      -0.488,
      0.415,
      0.132,
      s * half,
      "#202c30",
      "#fccc71",
    );
    return {
      s,
      wing,
      light: flash(arms, 1.291 * s, 0, -1.813, 0x95f1ff, 2.47),
      anchor: flash(wing, 0.154 * s, 0.464, 0.457, 0xffbb5c, 1.11),
      stomp: flash(base, 0.671 * s, -0.24, 0.164, 0xffd793, 3.8),
    };
  });
  return (j, t, dt, main, special) => {
    const load = Math.min(1, Math.hypot(j.stepX, j.stepZ, j.stepTurn));
    const bob = 0.042 * load * Math.cos(j.stride * Math.PI * 2);
    // The heavy core settles onto the spread pads and unfolds the two
    // radiators. The view itself follows only the low-frequency kneel.
    base.position.y = 1.59 - 0.36 * j.brace - bob - 0.13 * special;
    walk(j, base.position.y);
    head.position.y = base.position.y + 0.316;
    const mount = mountAngles(j);
    head.rotation.y = mount.yaw;
    head.rotation.z = Math.sin(j.stride * Math.PI) * 0.023 * load;
    arms.rotation.x = clamp(mount.pitch, -0.287, 0.62);
    arms.position.z = -0.106 + main * 0.128;
    for (const { s, wing, light, anchor, stomp } of panels) {
      wing.rotation.z = -s * (0.133 + 1.068 * j.brace);
      const hot = j.brace === 1 || (j.power?.casts % 2 ? 1 : -1) === s;
      light(hot ? main : 0);
      anchor(j.brace * (0.31 + 0.09 * Math.sin(4.6 * t)));
      stomp(special);
    }
  };
}

const wheelBase = 1.682;
const tread = 1.362;
function cutter(outer, chassis) {
  const wheels = [],
    foils = [];
  const wheel = template(outer, "beachWheel"),
    foil = template(outer, "foilWing");
  const helm = outer.getObjectByName("carousel"),
    scan = outer.getObjectByName("sonar");
  helm.attach(scan);
  const glow = flash(scan, 0, 0, -0.753, 0x87f4ff, 1.93);
  const jets = sides.map((s) => {
    const vane = outer.getObjectByName(s < 0 ? "skegL" : "skegR");
    for (const d of sides) {
      const tyre = wheel();
      tyre.position.set(s * tread, 0.36, d * wheelBase);
      tyre.rotation.order = "YXZ";
      wheels.push({ tyre, d });
    }
    const fin = foil();
    fin.position.set(0, 0.396, s * 1.31);
    foils.push(fin);
    sign(
      outer,
      chassis.code,
      1.769 * s,
      0.918,
      0.084,
      0.701,
      0.145,
      s * half,
      "#103643",
      "#d8ece9",
    );
    return {
      vane,
      flare: flash(outer, 1.153 * s, 0.793, 3.463, 0x69ffef, 2.86),
      bow: flash(outer, 1.336 * s, 1.208, -3.563, 0xfbe6b7, 2.57),
    };
  });
  return (j, t, dt, main, special) => {
    outer.position.y = stationHeight(j) - j.chassis.eye;
    const mount = mountAngles(j);
    helm.rotation.y = mount.yaw;
    scan.rotation.x = clamp(mount.pitch, -0.22, 0.65);
    glow(main);
    for (const { tyre, d } of wheels) {
      tyre.visible = j.draft < 0.96;
      if (dt) tyre.rotation.x -= (j.speed * dt * (1 - j.draft)) / 0.36;
      else tyre.rotation.x = 0;
      tyre.rotation.y = d < 0 ? j.steering * 0.43 : 0;
      tyre.position.y =
        0.36 +
        j.draft * 0.428 -
        j.bump * 0.57 +
        (j.pitch - j.grade) * tyre.position.z * 0.76 -
        (j.roll - j.bank) * tyre.position.x * 0.71;
    }
    for (const fin of foils) {
      fin.visible = j.draft > 0.13;
      fin.scale.y = 0.081 + j.draft * (0.37 + 0.549 * j.foil);
    }
    for (const { vane, flare, bow } of jets) {
      vane.rotation.y = -j.steering * 0.394;
      flare(
        j.draft * (j.sport ? 0.65 + Math.sin(t * 24) * 0.053 : 0.247 * j.rpm),
      );
      bow(Math.max(special, j.rpm * 0.15));
    }
  };
}

export function littoralView(root, far, chassis) {
  const out = group(root);
  const deck = cockpit(root, "commandDeck", chassis);
  for (const part of [...root.children])
    if (part !== out && part.name !== "commandDeck") out.add(part);
  const animate = (chassis.walker ? walker : cutter)(out, chassis);
  const emitter = out.getObjectByName(chassis.walker ? "pincers" : "sonar");
  const station = root.getObjectByName("commandDeck");
  return {
    pulseOrigin(point, side) {
      // In first person the hidden array can be behind the eye, so project
      // the effect through the windscreen instead of crossing the camera.
      const pivot = out.visible ? emitter : station;
      if (!out.visible) point.set(side * 0.57, -0.22, -1.45);
      else if (chassis.walker) point.set(side * 1.291, 0, -1.813);
      else point.set(0, 0, -0.753);
      pivot.updateWorldMatrix(true, false);
      pivot.localToWorld(point);
    },
    contactPatch: chassis.walker
      ? []
      : sides.map((s) => ({ x: tread * s, z: wheelBase })),
    far(j) {
      if (chassis.foil) far.position.y += stationHeight(j) - chassis.eye;
    },
    draw(j, t, dt, p, exterior) {
      const inside = p?.ride === j && !exterior;
      out.visible = !inside;
      if (!inside)
        animate(j, t, dt, j.power?.flash ?? 0, j.power?.specialFlash ?? 0);
      deck(j, t, p, inside);
    },
  };
}
