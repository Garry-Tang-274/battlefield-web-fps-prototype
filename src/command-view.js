// Detail and distant rigs share world-facing aim and rotor phase. The only
// camera-facing surfaces are the instrument panels in the occupied station.
import { canvasMap, glowMap, srgb } from "./art.js?rev=20261226-r2";
import { clamp, damp } from "./core.js?rev=20261226-r2";
import {
  cube,
  group,
  lamp,
  sign,
  sides,
  half,
} from "./scenery.js?rev=20261226-r2";
import { crawler } from "./running-gear.js?rev=20261226-r2";
import { windscreen } from "./windscreen.js?rev=20261226-r2";
import { padPose } from "./walker.js?rev=20261226-r2";
import { mountAngles } from "./vehicle-pose.js?rev=20261226-r2";
import {
  GUNS,
  turretAngles,
  recoilTravel,
} from "./ordnance.js?rev=20261226-r2";
import {
  repeater,
  shellBadge,
  sightCradle,
} from "./console-rig.js?rev=20261226-r2";
import { treadSpeeds } from "./station-data.js?rev=20261226-r2";

const T = window.THREE;
const deckHeight = {
  commandDeck: -0.338,
  flightDeck: -0.348,
  jetDeck: -0.326,
  scopeDeck: -0.407,
};
function driveMode(j, observer) {
  if (observer) return "OBS";
  if (j.chassis.walker) {
    if (j.brace === 1) return "LOCK";
    if (j.braking) return "SET";
    return Math.hypot(j.speed, j.drift) > 0.15 ? "STEP" : "IDLE";
  }
  if (j.braking) return "BRK";
  if (j.speed < -0.15) return "REV";
  if (j.chassis.foil && j.afloat) return j.foil > 0.5 ? "FOIL" : "SEA";
  if (j.speed > 0.15) return "FWD";
  return Math.abs(j.yawRate) > 0.1 ? "PVT" : "P";
}
function flightMode(j) {
  if (j.blocked) return "CHECK";
  if (j.flare) return "FLARE";
  if (j.autoLand) return "LAND";
  if (j.altitude < 0.1) return "PAD";
  return Math.hypot(j.speed, j.airDrift) < 1 ? "HOVER" : "FLIGHT";
}
function instruments(parent) {
  const jet = parent.name === "jetDeck",
    air = jet || parent.name === "flightDeck",
    observer = parent.name === "scopeDeck";
  const map = canvasMap(1024, 208, () => {});
  map.encoding = T.sRGBEncoding;
  const ctx = map.image.getContext("2d");
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false });
  const needles = sides.map((s) => {
    const pivot = group(
      parent,
      s * 0.62,
      deckHeight[parent.name] - 0.135,
      -0.721,
    );
    cube(pivot, 0, 0.025, 0, 0.009, 0.056, 0.006, 0xffb84c, false);
    return pivot;
  });
  for (let i = -1; i <= 1; i++) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(i ? 0.271 : 0.297, i ? 0.162 : 0.193),
      mat,
    );
    const uv = panel.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i + 1) / 3);
    panel.position.set(
      i * 0.351,
      deckHeight[parent.name] - 0.14,
      i ? -0.7 : -0.682,
    );
    parent.add(panel);
  }
  function meter(x, title, value, fill, color) {
    ctx.fillStyle = color;
    ctx.font = "bold 31px monospace";
    ctx.fillText(title, x, 44);
    ctx.fillStyle = "#fbf7dc";
    ctx.font = "bold 81px monospace";
    ctx.fillText(value, x, 134);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i < 16 * fill ? color : "#334452";
      ctx.fillRect(x + i * 18, 157, 13, 28);
    }
  }
  let last = -1;
  return (j, t) => {
    needles[0].rotation.z = 2.356 - 4.712 * clamp(j.rpm, 0, 1);
    needles[1].rotation.z =
      2.356 - 4.712 * clamp(j.health / j.chassis.health, 0, 1);
    if (t >= last && t - last < 0.09) return;
    last = t;
    ctx.fillStyle = "#0c1e25";
    ctx.fillRect(0, 0, 1024, 208);
    const { walker, foil, tracked } = j.chassis;
    const velocity = walker ? Math.hypot(j.speed, j.drift) : Math.abs(j.speed);
    const speed = Math.round(velocity * 3.6);
    const energy = j.power?.energy ?? 1;
    const charge = j.power?.charge ?? 1;
    const num = (n) => String(n).padStart(3, "0");
    const ice = "#67edea",
      amber = "#ffb95f";
    if (observer)
      meter(23, "RESERVE", num(Math.round(charge * 100)) + "%", charge, amber);
    else
      meter(
        23,
        "KM / H",
        num(speed),
        velocity / (foil && j.afloat ? j.chassis.sprint : j.chassis.top),
        ice,
      );
    if (air)
      meter(
        705,
        "ALT / M",
        num(Math.round(j.altitude)),
        j.altitude / (j.limit > 83 ? 86 : 46),
        amber,
      );
    else if (walker || foil) {
      const value = walker ? j.brace : j.battery;
      const label = walker
        ? j.brace === 1
          ? "ANCHORED"
          : "BRACE"
        : j.sport
          ? "BOOST"
          : "BATTERY";
      meter(
        705,
        label,
        num(Math.round(value * 100)) + "%",
        value,
        j.brace === 1 || j.sport ? amber : ice,
      );
    } else
      meter(
        705,
        "ENERGY",
        num(Math.round(energy * 100)) + "%",
        energy,
        j.power?.locked ? amber : ice,
      );
    if (tracked) shellBadge(ctx, j.power, 916, 10);
    ctx.save();
    ctx.beginPath();
    ctx.rect(344, 0, 336, 208);
    ctx.clip();
    ctx.translate(512, 104);
    if (air) {
      ctx.rotate(j.roll);
      ctx.translate(0, j.pitch * 166);
      ctx.fillStyle = "#216780";
      ctx.fillRect(-330, -410, 660, 410);
      ctx.fillStyle = "#926847";
      ctx.fillRect(-330, 0, 660, 410);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-230, -2, 460, 4);
      for (let k = -6; k <= 6; k++) ctx.fillRect(-27, k * 24, 54, 3);
      ctx.restore();
      ctx.fillStyle = amber;
      ctx.fillRect(417, 101, 53, 6);
      ctx.fillRect(555, 101, 53, 6);
      ctx.fillRect(507, 98, 10, 12);
      ctx.fillStyle = "#0c1e25";
      ctx.fillRect(346, 1, 332, 40);
      ctx.font = "bold 30px monospace";
      if (jet) {
        ctx.fillStyle = j.jetTurn || j.sport ? amber : ice;
        const phase = j.jetTurn
          ? "TURN"
          : j.sport
            ? "BOOST"
            : j.jetPhase.toUpperCase();
        ctx.fillText(phase, 357, 29);
        ctx.fillStyle = j.altitude < 3 ? ice : "#ecf2ed";
        ctx.fillText(
          j.altitude < 3 ? "DOWN" : j.altitude < 9 ? "GEAR" : "UP",
          590,
          29,
        );
      } else {
        ctx.fillStyle = j.blocked || j.flare > 0 ? amber : ice;
        ctx.fillText(flightMode(j), 357, 31);
        ctx.fillStyle = "#ecf2ed";
        const rate = Math.abs(j.vertical) < 0.05 ? 0 : j.vertical;
        ctx.fillText((rate > 0 ? "+" : "") + rate.toFixed(1) + " M/S", 507, 31);
        // The slip ball follows the horizontal velocity, not the rudder.
        ctx.fillStyle = "#0c1e25";
        ctx.fillRect(391, 165, 242, 34);
        const slip = clamp((j.airDrift / j.chassis.top) * 3.6, -1, 1);
        ctx.fillStyle = "#aec9c6";
        ctx.fillRect(405, 180, 214, 4);
        for (const s of sides) ctx.fillRect(510 + s * 20, 170, 4, 24);
        ctx.fillStyle = Math.abs(slip) > 0.55 ? amber : ice;
        ctx.beginPath();
        ctx.arc(512 + slip * 101, 182, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const angle = turretAngles(j).yaw;
      ctx.strokeStyle = ice;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ice;
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(-2, -95, 4, i % 3 === 0 ? 20 : 10);
        ctx.rotate(Math.PI / 6);
      }
      ctx.fillStyle = "#649da3";
      ctx.fillRect(-14, -27, 28, 54);
      if (tracked) {
        // Differential drive: the inner track can reverse in a pivot.
        const tracks = treadSpeeds(j);
        for (const [i, s] of sides.entries()) {
          const rate = tracks[i];
          const height = 54 * Math.sqrt(Math.abs(rate));
          ctx.fillStyle = "#33545f";
          ctx.fillRect(s * 122 - 10, -56, 20, 112);
          ctx.fillStyle = rate < 0 ? amber : ice;
          ctx.fillRect(s * 122 - 10, rate < 0 ? 0 : -height, 20, height);
          ctx.fillRect(s * 122 - 17, -2, 34, 4);
          ctx.fillRect(s * 27 - 7, -40, 14, 80);
        }
      } else if (walker) {
        // Each square follows one foot. All four turn amber when anchored.
        for (const s of sides)
          for (const d of sides) {
            const pad = padPose(j, s, d);
            ctx.fillStyle =
              pad.lift > 0.034 ? "#365869" : j.brace === 1 ? amber : ice;
            ctx.fillRect(pad.x * 27 - 8, pad.z * 27 - 11, 16, 22);
          }
      } else if (foil) {
        for (const s of sides) {
          ctx.fillStyle = j.afloat ? ice : "#829691";
          ctx.fillRect(s * 24 - 6, -42, 12, 90);
          ctx.fillStyle = j.sport ? amber : "#4f929f";
          const width = 14 + 33 * j.foil;
          for (const d of sides)
            ctx.fillRect(
              s * (21 + width * 0.5) - width * 0.5,
              23 * d - 3,
              width,
              6,
            );
        }
      }
      ctx.save();
      ctx.rotate(-angle);
      ctx.fillStyle = amber;
      ctx.fillRect(-5, -71, 10, 77);
      ctx.beginPath();
      ctx.moveTo(0, -88);
      ctx.lineTo(-15, -61);
      ctx.lineTo(15, -61);
      ctx.fill();
      ctx.restore();
      if (j.jolt && t - j.jolt.time < 0.36) {
        const sector = Math.atan2(j.jolt.side, j.jolt.forward) - Math.PI / 2;
        ctx.strokeStyle = "#ff7650";
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 91, sector - 0.62, sector + 0.62);
        ctx.stroke();
      }
      ctx.fillStyle = j.braking ? amber : ice;
      ctx.font = "bold 31px monospace";
      ctx.fillText(driveMode(j, observer), -159, -64);
      ctx.fillStyle = ice;
      ctx.fillText(
        num(Math.round((((-angle * 180) / Math.PI) % 360) + 360) % 360),
        97,
        89,
      );
      ctx.restore();
    }
    map.needsUpdate = true;
  };
}
export function cockpit(root, station, chassis, team) {
  const node = root.getObjectByName(station);
  if (team) {
    root.remove(node);
    return null;
  }
  const front = station === "scopeDeck";
  const eye = new T.Vector3(
    0,
    front ? chassis.crewEye : chassis.eye,
    front ? chassis.crewEyeZ : chassis.eyeZ,
  );
  node.position.copy(eye);
  // The forward seat is lower: only the crown of the crew helmet is visible
  // over the headrest from the rear station. Share the outer model's motion.
  const crew = station === "flightDeck" && root.getObjectByName("observer");
  const helmet = crew && crew.clone();
  if (helmet) {
    helmet.name = "forwardCrew";
    helmet.position.set(
      0,
      chassis.crewEye - chassis.eye,
      chassis.crewEyeZ - chassis.eyeZ,
    );
    node.add(helmet);
  }
  const sweep = windscreen(node, station);
  const display = instruments(node);
  const panel =
    chassis.id === "orca" || chassis.id === "kite"
      ? repeater(node, chassis.id, deckHeight[station] + 0.012)
      : null;
  const response = sides.map((s) =>
    flash(node, s * 0.368, deckHeight[station] - 0.031, -0.655, 0x7cecff, 0.44),
  );
  const follow = sightCradle(root, node, eye, front ? 0.209 : 0.162);
  return (j, t, p, inside) => {
    node.visible = inside;
    if (!inside) return;
    if (helmet) helmet.quaternion.copy(crew.quaternion);
    follow(j, p);
    const energy = Math.max(j.power?.flash ?? 0, j.power?.specialFlash ?? 0);
    for (const glow of response) glow(0.68 * energy);
    display(j, t);
    panel?.(j, t);
    sweep(t, j.speed);
  };
}
export function flash(parent, x, y, z, tint, size = 2.29) {
  const light = new T.Sprite(
    new T.SpriteMaterial({
      color: srgb(tint),
      map: glowMap(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  light.visible = false;
  light.position.set(x, y, z);
  parent.add(light);
  return (power) => {
    light.visible = power > 0.01;
    if (!light.visible) return;
    light.scale.setScalar(size * (0.14 + 0.86 * power));
    light.material.opacity = Math.min(1, power * 1.48);
  };
}
function orca(outer, far, code, base, team) {
  const tracks = crawler(outer, true);
  function turret(root, prefix) {
    const crown = root.getObjectByName(prefix + "crown"),
      prism = root.getObjectByName(prefix + "prism");
    crown.attach(prism);
    const spec = GUNS.orca;
    const core = flash(prism, 0, 0, -spec.barrel, 0xffc475, 2.84);
    const sight =
      team === -1 ? flash(crown, 0.79, 0.31, -1.59, 0xffb05f, 3.75) : null;
    const side = sides.map((s) => {
      if (!prefix) {
        sign(
          crown,
          code,
          s * 1.416,
          0.064,
          0.873,
          0.597,
          0.151,
          s * half,
          base,
        );
        lamp(outer, s * 1.303, 1.123, -3.394, 0xffe5bc, 0.428);
      }
      return flash(crown, s * 1.032, 0.114, -1.441, 0xffbe64);
    });
    return (j, time) => {
      const mount = turretAngles(j);
      crown.rotation.y = mount.yaw;
      prism.rotation.x = clamp(mount.pitch, spec.low, spec.high);
      prism.position.z =
        -spec.pivot + 0.278 * recoilTravel(time - (j.power?.firedAt ?? -1));
      core(j.power?.flash ?? 0);
      sight?.(j.watch?.glint ?? 0);
      for (const f of side) f(j.power?.specialFlash ?? 0);
    };
  }
  const aim = turret(outer, "");
  sign(outer, code, 0, 0.761, 3.3, 0.691, 0.182, 0, base);
  return {
    contactPatch: tracks.contactPatch,
    far: turret(far, "distant_"),
    near(j, t, dt) {
      aim(j, t);
      tracks.animate(j, dt);
    },
  };
}
export function tintCanopy(crystal, opacity = 0.22) {
  crystal.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = false;
    m.material = m.material.clone();
    m.material.transparent = true;
    m.material.opacity = opacity;
    m.material.depthWrite = false;
    m.material.envMapIntensity = 0.73;
    m.material.metalness = 0.32;
  });
}
function kite(outer, far, code, base, rotorDisc) {
  const pilot = outer.getObjectByName("pilot"),
    observer = outer.getObjectByName("observer");
  tintCanopy(outer.getObjectByName("crystal"));
  // A single phase survives both hand-offs. Each pair counter-rotates and
  // becomes a pair of blurred discs at flight speed, including on the proxy.
  let spin = 0;
  function airframe(root, remote) {
    const iris = root.getObjectByName(remote ? "distant_iris" : "iris");
    const shafts = sides.map((s) => {
      const blades = root.getObjectByName(
        remote
          ? s < 0
            ? "distant_rotor"
            : "distant_counter"
          : s < 0
            ? "lowerSweep"
            : "upperSweep",
      );
      const hub = remote
        ? group(root)
        : root.getObjectByName(s < 0 ? "lowerRotor" : "upperRotor");
      if (remote) hub.position.copy(blades.position);
      hub.attach(blades);
      const disc = rotorDisc(hub, 5.52, 3, true);
      disc.rotation.z = s * 0.349;
      disc.scale.y = s;
      if (!remote) {
        sign(root, code, 1.067 * s, 2.142, 0.727, 0.674, 0.159, s * half, base);
        lamp(root, 0.966 * s, 2.894, 5.136, s < 0 ? 0xff4325 : 0x7bffeb, 0.638);
      }
      return {
        s,
        hub,
        blades,
        disc,
        effect: flash(root, s * 2.374, 1.016, -0.793, 0xffb966),
      };
    });
    const core = flash(iris, 0, 0, -0.795, 0x8aedff);
    const ranging = flash(iris, 0, 0.068, -0.76, 0xffad52, 2.56);
    return (j, t, dt) => {
      spin = dt ? (spin + j.rpm * dt * 23) % (Math.PI * 2) : 0;
      const main = j.power?.flash ?? 0,
        special = j.power?.specialFlash ?? 0;
      const flying = !j.ai && !j.crewSeat;
      const bearing = flying && j.power?.crewAim;
      const age = bearing ? t - bearing.time : Infinity;
      const tracking = age < 1.8;
      const arc = tracking ? Math.max(0, 1 - age * 4.5) : 0;
      for (const { s, hub, blades, disc, effect } of shafts) {
        blades.visible = j.rpm < 0.69;
        disc.visible = !blades.visible;
        hub.rotation.y = spin * s;
        const firing = flying && (j.power?.casts % 2 ? 1 : -1) === s;
        effect(Math.max(special, firing ? main : 0));
      }
      ranging(j.watch?.glint ?? 0);
      const { yaw: azimuth, pitch } =
        j.ai && j.laid
          ? j.laid
          : tracking
            ? mountAngles(j, bearing.yaw, bearing.pitch)
            : flying
              ? { yaw: 0, pitch: 0 }
              : mountAngles(j);
      iris.rotation.set(clamp(pitch, -1.36, 0.446), azimuth, 0, "YXZ");
      core(flying ? arc : main);
      if (remote) return;
      pilot.rotation.y = flying ? 0.24 * Math.sin(j.aimYaw - j.yaw) : 0;
      const glance = clamp(
        Math.atan2(Math.sin(azimuth), Math.cos(azimuth)),
        -1.038,
        1.038,
      );
      observer.rotation.y = dt
        ? damp(observer.rotation.y, glance, 12, dt)
        : glance;
      observer.rotation.x = clamp(pitch, -0.47, 0.296);
    };
  }
  return {
    contactPatch: [],
    far: airframe(far, true),
    near: airframe(outer, false),
  };
}
export function commandView(root, far, chassis, team, rotorDisc) {
  const air = chassis.air;
  // Exported sockets all use the hull's origin. Keep every proxy pivot
  // with its hull; a locker clone of the near model must not contain it.
  for (const part of [...root.children])
    if (part.name.startsWith("distant_")) far.add(part);
  const out = group(root);
  const decks = (air ? ["flightDeck", "scopeDeck"] : ["commandDeck"]).map(
    (station) => cockpit(root, station, chassis, team),
  );
  for (const part of [...root.children])
    if (part !== out && !Object.hasOwn(deckHeight, part.name)) out.add(part);
  const base = team ? (team === 1 ? "#087777" : "#a63d27") : "#19262d";
  const rig = air
    ? kite(out, far, chassis.code, base, rotorDisc)
    : orca(out, far, chassis.code, base, team);
  return {
    contactPatch: rig.contactPatch,
    far: rig.far,
    draw(j, t, dt, p, exterior) {
      const inside = p?.ride === j && !exterior;
      out.visible = !inside;
      rig.near(j, t, dt);
      for (let i = 0; i < decks.length; i++)
        decks[i]?.(j, t, p, inside && j.crewSeat === i);
    },
  };
}
