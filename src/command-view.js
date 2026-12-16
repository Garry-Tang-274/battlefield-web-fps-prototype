// Detail and distant rigs share world-facing aim and rotor phase. The only
// camera-facing surfaces are the instrument panels in the occupied station.
import { canvasMap, glowMap, srgb } from "./art.js?rev=20261216-r8";
import { clamp, damp } from "./core.js?rev=20261216-r8";
import {
  cube,
  group,
  lamp,
  sign,
  sides,
  half,
} from "./scenery.js?rev=20261216-r8";
import { crawler } from "./running-gear.js?rev=20261216-r8";
import { windscreen } from "./windscreen.js?rev=20261216-r8";
import { padPose } from "./walker.js?rev=20261216-r8";

const T = window.THREE;
const deckHeight = {
  commandDeck: -0.338,
  flightDeck: -0.348,
  jetDeck: -0.326,
  scopeDeck: -0.407,
};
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
    const { walker, foil } = j.chassis;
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
      if (jet) {
        ctx.fillStyle = "#0c1e25";
        ctx.fillRect(346, 1, 332, 35);
        ctx.fillStyle = j.jetTurn || j.sport ? amber : ice;
        ctx.font = "bold 27px monospace";
        const phase = j.jetTurn
          ? "TURN"
          : j.sport
            ? "BOOST"
            : j.jetPhase.toUpperCase();
        ctx.fillText(phase, 357, 29);
        ctx.fillStyle = j.altitude < 3 ? ice : "#ecf2ed";
        ctx.fillText(
          j.altitude < 3 ? "DOWN" : j.altitude < 9 ? "GEAR" : "UP",
          594,
          29,
        );
      }
    } else {
      const angle = j.aimYaw - j.yaw;
      ctx.strokeStyle = ice;
      ctx.lineWidth = 3;
      for (const r of [36, 85]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#649da3";
      ctx.fillRect(-14, -27, 28, 54);
      if (walker) {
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
      ctx.fillRect(-5, -80, 10, 83);
      ctx.restore();
      ctx.fillStyle = ice;
      ctx.font = "bold 23px monospace";
      ctx.fillText(
        observer ? "OBS" : walker ? "BS-44" : foil ? "ML-18" : "DRV",
        -159,
        -61,
      );
      ctx.fillText(
        num(Math.round((((-angle * 180) / Math.PI) % 360) + 360) % 360),
        98,
        79,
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
      chassis.crewEye - chassis.eye + 0.058,
      chassis.crewEyeZ - chassis.eyeZ,
    );
    node.add(helmet);
  }
  const sweep = windscreen(node, station);
  const display = instruments(node);
  const response = sides.map((s) =>
    flash(node, s * 0.368, deckHeight[station] - 0.031, -0.655, 0x7cecff, 0.44),
  );
  const view = new T.Quaternion(),
    angles = new T.Euler();
  return (j, t, p, inside) => {
    node.visible = inside;
    if (!inside) return;
    if (helmet) helmet.quaternion.copy(crew.quaternion);
    // A small amount of relative motion keeps the structure visible when
    // banking. A free look to either side cannot bury the eye in the hull.
    angles.set(p.pitch + j.pitch * 0.5, p.yaw, j.roll * 0.74, "YXZ");
    view.setFromEuler(angles);
    node.quaternion.copy(root.quaternion).invert().multiply(view);
    eye.y = p.eye;
    node.position
      .set(0, 0, front ? -0.209 : -0.162)
      .applyQuaternion(node.quaternion)
      .add(eye);
    const energy = Math.max(j.power?.flash ?? 0, j.power?.specialFlash ?? 0);
    for (const glow of response) glow(0.68 * energy);
    display(j, t);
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
function orca(outer, far, code, base) {
  const crown = outer.getObjectByName("crown"),
    prism = outer.getObjectByName("prism");
  const farCrown = far.getObjectByName("distant_crown");
  crown.attach(prism);
  const tracks = crawler(outer, true);
  const core = flash(prism, 0, 0, -3.82, 0x9feaff);
  const side = sides.map((s) => {
    sign(crown, code, s * 1.416, 0.064, 0.873, 0.597, 0.151, s * half, base);
    lamp(outer, s * 1.303, 1.123, -3.394, 0xffe5bc, 0.428);
    return flash(crown, s * 1.032, 0.114, -1.441, 0xffbe64);
  });
  sign(outer, code, 0, 0.761, 3.3, 0.691, 0.182, 0, base);
  const farFlash = flash(farCrown, 0, 0, -4.939, 0xabfcff);
  return {
    contactPatch: tracks.contactPatch,
    far(j) {
      farCrown.rotation.y = j.aimYaw - j.yaw;
      farFlash(j.power?.flash ?? 0);
    },
    near(j, t, dt, main, special) {
      crown.rotation.y = j.aimYaw - j.yaw;
      prism.rotation.x = clamp(j.aimPitch - j.pitch, -0.087, 0.663);
      prism.position.z = -1.158 + 0.172 * main;
      core(main);
      for (const f of side) f(special);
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
  const iris = outer.getObjectByName("iris");
  tintCanopy(outer.getObjectByName("crystal"));
  const farRotor = far.getObjectByName("distant_rotor");
  const shafts = sides.map((s) => {
    const hub = outer.getObjectByName(s < 0 ? "lowerRotor" : "upperRotor");
    const blades = outer.getObjectByName(s < 0 ? "lowerSweep" : "upperSweep");
    hub.attach(blades);
    const disc = rotorDisc(hub, 5.52, 3, true);
    disc.rotation.z = s * 0.349;
    disc.scale.y = s;
    sign(outer, code, 1.067 * s, 2.142, 0.727, 0.674, 0.159, s * half, base);
    lamp(outer, 0.966 * s, 2.894, 5.136, s < 0 ? 0xff4325 : 0x7bffeb, 0.638);
    return {
      s,
      hub,
      blades,
      disc,
      effect: flash(outer, s * 2.374, 1.016, -0.793, 0xffb966),
    };
  });
  const core = flash(iris, 0, 0, -0.795, 0x8aedff);
  const farFlash = flash(far, 0, 0.702, -3.957, 0x8aedff);
  let spin = 0;
  const rotate = (j, dt) => {
    spin = dt ? (spin + j.rpm * dt * 23) % (Math.PI * 2) : 0;
  };
  return {
    contactPatch: [],
    far(j, t, dt) {
      rotate(j, dt);
      farRotor.rotation.y = spin;
      farFlash(j.power?.flash ?? 0);
    },
    near(j, t, dt, main, special) {
      rotate(j, dt);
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
      pilot.rotation.y = flying ? 0.24 * Math.sin(j.aimYaw - j.yaw) : 0;
      const azimuth = tracking
        ? bearing.yaw - j.yaw
        : flying
          ? 0
          : j.aimYaw - j.yaw;
      const pitch = tracking ? bearing.pitch : flying ? j.pitch : j.aimPitch;
      iris.rotation.set(
        clamp(pitch - j.pitch, -1.36, 0.446),
        azimuth,
        0,
        "YXZ",
      );
      const glance = clamp(
        Math.atan2(Math.sin(azimuth), Math.cos(azimuth)),
        -1.038,
        1.038,
      );
      observer.rotation.y = dt
        ? damp(observer.rotation.y, glance, 12, dt)
        : glance;
      observer.rotation.x = clamp(pitch, -0.47, 0.296);
      core(flying ? arc : main);
    },
  };
}
export function commandView(root, far, chassis, team, rotorDisc) {
  const air = chassis.air;
  const alternate = root.getObjectByName(
    air ? "distant_rotor" : "distant_crown",
  );
  far.add(alternate);
  const out = group(root);
  const decks = (air ? ["flightDeck", "scopeDeck"] : ["commandDeck"]).map(
    (station) => cockpit(root, station, chassis, team),
  );
  for (const part of [...root.children])
    if (part !== out && !Object.hasOwn(deckHeight, part.name)) out.add(part);
  const base = team ? (team === 1 ? "#087777" : "#a63d27") : "#19262d";
  const rig = (air ? kite : orca)(out, far, chassis.code, base, rotorDisc);
  return {
    contactPatch: rig.contactPatch,
    far: rig.far,
    draw(j, t, dt, p, exterior) {
      const inside = p?.ride === j && !exterior;
      out.visible = !inside;
      rig.near(j, t, dt, j.power?.flash ?? 0, j.power?.specialFlash ?? 0);
      for (let i = 0; i < decks.length; i++)
        decks[i]?.(j, t, p, inside && j.crewSeat === i);
    },
  };
}
