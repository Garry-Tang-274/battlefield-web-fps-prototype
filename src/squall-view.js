// Near and proxy racks follow the same firing plan. The four visible mouths
// use the physical release order, not a separate view clock.
import { canvasMap } from "./art.js?rev=20261226-r1";
import { clamp, surfaceHeight } from "./core.js?rev=20261226-r1";
import {
  group,
  cube,
  half,
  sides,
  sign,
  lamp,
} from "./scenery.js?rev=20261226-r1";
import { sightCradle } from "./console-rig.js?rev=20261226-r1";
import { windscreen } from "./windscreen.js?rev=20261226-r1";
import { crawler } from "./running-gear.js?rev=20261226-r1";
import { mountAngles } from "./vehicle-pose.js?rev=20261226-r1";
import { recoilTravel } from "./ordnance.js?rev=20261226-r1";
import { flash } from "./command-view.js?rev=20261226-r1";

const T = window.THREE;
const up = new T.Vector3(0, 1, 0);
const ease = (n) => n * n * (3 - 2 * n);
const traverse = (brace) => ease(clamp((brace - 0.25) * 1.39, 0, 1));
const cellX = [-0.92, 0.92, -0.32, 0.32];
const loaded = (v, i) =>
  (v.power?.charge ?? 1) === 1 || (!!v.barrage && v.barrage.last < i);

// Both drop spades telescope to the surface individually. The rear always
// remains readable, even if the launcher is pointing back over the vehicle.
function stabilizers(parent) {
  const base = parent.getObjectByName("spade");
  const feet = [base, base.clone()];
  parent.add(feet[1]);
  feet[1].position.x = -base.position.x;
  const powered = sides.map((s) =>
    flash(parent, s * 1.177, 1.244, 3.248, 0xffb443, 0.81),
  );
  const cowl = sides.map((s) =>
    flash(parent, s * 0.768, 1.215, 3.145, 0xff5b29, 0.41),
  );
  return (j, t) => {
    const lock = ease(Math.min(1, j.brace * 2.5));
    const light = lock * (0.54 + 0.43 * Math.sin(17 * t));
    for (let i = 0; i < 2; i++) {
      const foot = feet[i];
      if (lock) {
        const { x, z } = foot.position;
        const c = Math.cos(j.yaw),
          s = Math.sin(j.yaw);
        const ground = surfaceHeight(j.x + c * x + s * z, j.z + c * z - s * x);
        const h = j.y + j.bump + x * Math.sin(j.roll) - z * Math.sin(j.pitch);
        const travel = clamp(0.355 + ground - h, 0.17, 0.69);
        foot.position.y = 0.72 + lock * (travel - 0.72);
      } else foot.position.y = 0.72;
      powered[i](light);
      cowl[i](j.braking ? 0.87 : 0);
    }
  };
}

function lift(outer, turn, rack) {
  const base = outer.getObjectByName("hoist"),
    shaft = outer.getObjectByName("ram");
  const rods = sides.map((s) => {
    const housing = s < 0 ? base : base.clone(),
      ram = s < 0 ? shaft : shaft.clone();
    turn.add(housing, ram);
    housing.position.set(0.85 * s, -0.853, -0.54);
    return { housing, ram };
  });
  const delta = new T.Vector3();
  let angle;
  return () => {
    if (angle === rack.rotation.x) return;
    angle = rack.rotation.x;
    for (const { housing, ram } of rods) {
      const start = housing.position;
      delta
        .set(start.x, -0.349, -1.523)
        .applyQuaternion(rack.quaternion)
        .sub(start);
      const length = delta.length();
      delta.normalize();
      housing.quaternion.setFromUnitVectors(up, delta);
      ram.quaternion.copy(housing.quaternion);
      ram.position.copy(start).addScaledVector(delta, 0.67);
      ram.scale.y = length - 0.67;
    }
  };
}

function cells(outer, rack) {
  const plug = outer.getObjectByName("sealPlug");
  const parts = cellX.map((x, i) => {
    const cover = i ? plug.clone() : plug;
    rack.add(cover);
    cover.position.set(x, 0, -2.477);
    return { cover, bloom: flash(rack, x, 0, -2.604, 0xffc268, 1.87) };
  });
  return (j, t) => {
    const b = j.barrage;
    const age = t - (b?.flashAt ?? -99);
    for (let i = 0; i < parts.length; i++) {
      parts[i].cover.visible = loaded(j, i);
      parts[i].bloom(
        b?.last === i && age >= 0 ? Math.max(0, 1 - age * 7.2) : 0,
      );
    }
  };
}

function mounts(root, parent, far) {
  const part = (name) => parent.getObjectByName((far ? "distant_" : "") + name);
  const turn = part("pivot"),
    rack = part("battery");
  const gun = part("guardTube");
  const head = far ? null : part("guardian");
  turn.attach(rack);
  if (head) head.attach(gun);
  const jack = !far && lift(parent, turn, rack);
  const covers = !far && cells(parent, rack);
  const burst = flash(gun, 0, 0, -1.199, 0xffd588, 1.22);
  const parked = turn.position.clone(),
    pivot = new T.Vector3();
  const angular = new T.Quaternion(),
    inverse = new T.Quaternion();
  return (v, t) => {
    const plan = v.barrage;
    // Clear the cab before traversing; stow in reverse order. At full lock
    // cancel the hull bank and suspension so each mouth coincides with its
    // actual precomputed release point, even when parked on a slope.
    const rise = ease(clamp((v.brace - 0.08) * 1.74, 0, 1));
    const slew = traverse(v.brace);
    rack.rotation.x = 0.115 + ((plan?.elevation ?? 0.115) - 0.115) * rise;
    turn.quaternion.identity();
    turn.position.copy(parked);
    if (plan && slew > 0) {
      inverse.copy(root.quaternion).invert();
      angular.setFromAxisAngle(up, plan.yaw).premultiply(inverse);
      turn.quaternion.slerp(angular, slew);
      pivot.copy(plan.pivot).sub(root.position).applyQuaternion(inverse);
      turn.position.lerp(pivot, slew);
    }
    if (!far) {
      jack();
      covers(v, t);
    }
    const fire = plan ? 0 : (v.power?.flash ?? 0);
    const aim = mountAngles(v);
    // The roof is wider at the sides than ahead of the chain gun.
    const depression = Math.max(0.177, Math.cos(aim.yaw) * 0.27);
    const pitch = clamp(aim.pitch, -depression, 0.74);
    if (head) {
      head.rotation.y = aim.yaw;
      gun.rotation.x = pitch;
      gun.position.z =
        fire * 0.091 * recoilTravel(t - (v.power?.firedAt ?? -1));
    } else gun.rotation.set(pitch, aim.yaw, 0, "YXZ");
    burst(fire);
  };
}

// Four readouts share a single canvas upload. Draw the launcher diagram in
// physical left-to-right tube order (1,3,4,2). A lamp extinguishes only on
// launch, including partial sequences cancelled by a destroyed vehicle.
function instruments(cab) {
  const map = canvasMap(1024, 276, () => {});
  map.encoding = T.sRGBEncoding;
  const ctx = map.image.getContext("2d");
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false });
  function panel(x, y, z, w, h, left, top, width, height) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (left + uv.getX(i) * width) / 1024,
        1 - (top + (1 - uv.getY(i)) * height) / 276,
      );
    m.position.set(x, y, z);
    cab.add(m);
  }
  panel(-0.351, -0.478, -0.7, 0.27, 0.162, 0, 0, 340, 208);
  panel(0, -0.478, -0.682, 0.297, 0.193, 342, 0, 340, 208);
  panel(0.351, -0.478, -0.7, 0.27, 0.162, 684, 0, 340, 208);
  panel(0, 0.41, -0.628, 0.457, 0.084, 0, 210, 412, 64);
  const needles = sides.map((s) => {
    const pivot = group(cab, s * 0.62, -0.473, -0.721);
    cube(pivot, 0, 0.025, 0, 0.01, 0.056, 0.006, 0xffb84c, false);
    return pivot;
  });
  const ice = "#8ce5d9",
    amber = "#ffbe69",
    white = "#f7f6df",
    muted = "#34515c";
  const label = (s, x, y, n, color = white) => {
    ctx.fillStyle = color;
    ctx.font = "bold " + n + "px Consolas,monospace";
    ctx.fillText(s, x, y);
  };
  function meter(x, name, value, amount, color) {
    label(name, x, 46, 32, color);
    label(value, x, 132, 80);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i < amount * 18 ? color : muted;
      ctx.fillRect(x + i * 16, 157, 12, 26);
    }
  }
  let last = -1,
    lastIndex = -1;
  return (j, t) => {
    needles[0].rotation.z = 2.356 - 4.712 * clamp(j.rpm, 0, 1);
    needles[1].rotation.z =
      2.356 - 4.712 * clamp(j.health / j.chassis.health, 0, 1);
    const plan = j.barrage;
    if (t >= last && t - last < 0.08 && lastIndex === plan?.last) return;
    last = t;
    lastIndex = plan?.last;
    ctx.fillStyle = "#0b1d22";
    ctx.fillRect(0, 0, 1024, 276);
    const charge = j.power.charge,
      mode = j.power.line ? "LINE" : "BOX";
    const speed = Math.abs(j.speed);
    const num = (n) => String(Math.round(n)).padStart(3, "0");
    meter(
      22,
      j.speed < -0.15 ? "REV  KM/H" : "SPD  KM/H",
      num(speed * 3.6),
      speed / j.chassis.top,
      ice,
    );
    meter(
      702,
      plan ? "JACKS" : "BATTERY",
      num(Math.floor((plan ? j.brace : charge) * 100)) + "%",
      plan ? j.brace : charge,
      plan ? amber : ice,
    );
    const bearing = j.yaw - (plan?.yaw ?? j.aimYaw);
    const offset = Math.atan2(Math.sin(bearing), Math.cos(bearing));
    ctx.save();
    ctx.translate(511, 105);
    ctx.lineWidth = 4;
    ctx.strokeStyle = muted;
    ctx.beginPath();
    ctx.arc(0, 0, 87, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ice;
    ctx.fillRect(-14, -37, 28, 74);
    for (const s of sides) {
      ctx.fillStyle = muted;
      ctx.fillRect(s * 25 - 6, -42, 12, 84);
      ctx.fillStyle = j.brace > 0.04 ? amber : ice;
      ctx.fillRect(s * 25 - 7, 17 + j.brace * 27, 14, 16);
    }
    // The rim marks the requested direction while the solid needle tracks
    // the mounting. A reversal through north should take the shorter path.
    if (plan) {
      ctx.save();
      ctx.rotate(offset);
      ctx.fillStyle = ice;
      ctx.fillRect(-14, -98, 28, 8);
      ctx.restore();
    }
    ctx.rotate(offset * (plan ? traverse(j.brace) : 1));
    ctx.fillStyle = amber;
    ctx.fillRect(-4, -74, 8, 80);
    ctx.beginPath();
    ctx.moveTo(0, -93);
    ctx.lineTo(-15, -62);
    ctx.lineTo(15, -62);
    ctx.fill();
    ctx.restore();
    label(mode, 350, 41, 31, ice);
    label(
      num((Math.round((offset * 180) / Math.PI) + 360) % 360),
      613,
      183,
      32,
      amber,
    );
    label(
      plan ? num(plan.metres) + "M" : "SQ 36",
      13,
      257,
      35,
      plan ? amber : ice,
    );
    for (const [index, id] of [0, 2, 3, 1].entries()) {
      const x = 159 + index * 62;
      const on = loaded(j, id);
      ctx.fillStyle = on ? (plan ? amber : ice) : muted;
      ctx.fillRect(x, 219, 53, 48);
      label(String(id + 1), x + 16, 257, 37, on ? "#0c1920" : "#9eadac");
    }
    map.needsUpdate = true;
  };
}

function operator(root, deck, chassis) {
  const eye = new T.Vector3(0, chassis.eye, chassis.eyeZ);
  deck.position.copy(eye);
  const sight = sightCradle(root, deck, eye, 0.162);
  const rain = windscreen(deck, "commandDeck");
  const display = instruments(deck);
  const indicators = sides.map((s) =>
    flash(deck, s * 0.614, -0.284, -0.724, 0xffb54d, 0.231),
  );
  return (v, t, p, inside) => {
    deck.visible = inside;
    if (!inside) return;
    sight(v, p);
    display(v, t);
    rain(t, v.speed);
    for (const light of indicators)
      light(v.brace * (0.65 + 0.28 * Math.sin(23 * t)));
  };
}

export function squallView(root, far, chassis, team) {
  for (const node of [...root.children])
    if (node.name.startsWith("distant_")) far.add(node);
  const deck = root.getObjectByName("commandDeck");
  const station = team ? null : operator(root, deck, chassis);
  if (team) root.remove(deck);
  const outer = group(root);
  for (const node of [...root.children])
    if (node !== deck && node !== outer) outer.add(node);
  const tracks = crawler(outer);
  const footing = stabilizers(outer);
  const close = mounts(root, outer, false);
  const distant = mounts(far, far, true);
  const paint = team < 0 ? "#863c26" : team > 0 ? "#156c71" : "#283631";
  const rack = outer.getObjectByName("battery");
  for (const s of sides) {
    sign(
      rack,
      chassis.code,
      s * 1.263,
      0.062,
      -0.619,
      0.518,
      0.164,
      s * half,
      paint,
    );
    lamp(outer, s * 1.255, 1.149, -3.347, 0xffe4b1, 0.359);
  }
  sign(outer, chassis.code, 0, 1.231, 3.11, 0.773, 0.172, 0, paint);
  return {
    contactPatch: tracks.contactPatch,
    far: distant,
    draw(v, t, dt, p, exterior) {
      const inside = p?.ride === v && !exterior;
      outer.visible = !inside;
      close(v, t);
      tracks.animate(v, dt);
      footing(v, t);
      station?.(v, t, p, inside);
    },
  };
}
