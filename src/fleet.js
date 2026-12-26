import { model, canvasMap } from "./art.js?rev=20261226-r1";
import { contact } from "./ground.js?rev=20261226-r1";
import { box, clamp, surfaceHeight } from "./core.js?rev=20261226-r1";
import { FLEET, drivetrain } from "./vehicles.js?rev=20261226-r1";
import { WATER } from "./theatre.js?rev=20261226-r1";
import {
  group,
  lamp,
  sign,
  sides,
  half,
  material,
} from "./scenery.js?rev=20261226-r1";
import {
  trailBike,
  sixWheeler,
  crawler,
} from "./running-gear.js?rev=20261226-r1";
import { windscreen } from "./windscreen.js?rev=20261226-r1";
import { commandView } from "./command-view.js?rev=20261226-r1";
import { squallView } from "./squall-view.js?rev=20261226-r1";
import {
  referenceSpan,
  sightSpan,
  projectedSpan,
  proxyHull,
  contactGain,
} from "./fleet-detail.js?rev=20261226-r1";
import { littoralView } from "./littoral-view.js?rev=20261226-r1";
import { peregrineView } from "./peregrine-view.js?rev=20261226-r1";
import { canopyView } from "./canopy-wing.js?rev=20261226-r1";
import { airliftView } from "./airlift-view.js?rev=20261226-r1";
import { AUX } from "./coaxial.js?rev=20261226-r1";
import { mountView, bisonTurret } from "./coax-view.js?rev=20261226-r1";
import {
  attitudeHood,
  repeater,
  riderDeck,
  sightCradle,
} from "./console-rig.js?rev=20261226-r1";

const T = window.THREE;
const full = Math.PI * 2;
function landingMark(scene, chassis) {
  const paint = canvasMap(512, 512, (c) => {
    c.translate(256, 256);
    c.lineWidth = 6;
    c.strokeStyle = "#efd393cc";
    c.setLineDash([54, 12]);
    c.beginPath();
    c.arc(0, 0, 225, 0, full);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 216, 0, full);
    c.stroke();
    c.fillStyle = "#fce6abbb";
    c.textAlign = "center";
    c.font = "bold 193px Arial";
    c.fillText("H", 0, 61);
    c.font = "bold 26px Arial";
    c.fillText(chassis.code, 0, 145);
  });
  const width = chassis.tilt ? 15.9 : chassis.combat ? 12.6 : 10.2;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width),
    new T.MeshBasicMaterial({
      map: paint,
      transparent: true,
      opacity: 0.79,
      depthWrite: false,
    }),
  );
  mesh.rotation.order = "YXZ";
  mesh.rotation.x = -half;
  scene.add(mesh);
  return mesh;
}
function seatedRider(parent, bike = false) {
  const rider = model("operator");
  parent.add(rider);
  const at = (n) => rider.getObjectByName(n);
  at("carried").visible = false;
  const torso = group(rider, 0, 1.015, 0.235);
  const fit = group(torso, 0, -0.91, 0);
  fit.add(at("chest"), at("head"), at("sleeveL"), at("sleeveR"));
  torso.rotation.x = -0.32;
  at("head").rotation.x = 0.27;
  for (const s of sides) {
    const id = s < 0 ? "L" : "R";
    const hip = at("hip" + id),
      knee = at("knee" + id),
      foot = at("boot" + id);
    hip.position.set(0.193 * s, 1.016, 0.257);
    hip.rotation.set(0.92, -0.38 * s, 0.26 * s);
    knee.position.set(0.375 * s, 0.758, -0.022);
    knee.rotation.set(-0.352, 0, 0.044 * s);
    foot.position.set(0.394 * s, 0.307, 0.139);
    foot.rotation.set(0.123, -0.12 * s, 0);
    if (bike) {
      hip.rotation.x = 1.074;
      knee.position.set(0.376 * s, 0.814, 0.019);
      knee.rotation.x = -0.543;
      foot.position.set(0.358 * s, 0.406, 0.21);
    }
    const arm = at("sleeve" + id);
    arm.visible = false;
  }
  rider.visible = false;
  if (bike) {
    rider.position.set(0, -0.033, -0.068);
    rider.scale.set(0.697, 0.972, 0.958);
    torso.scale.x = 1.174;
    torso.rotation.x = -0.469;
  }
  return { rider, torso, head: at("head") };
}
// Separate upper and lower sleeves maintain a closed grip while steering.
// Both handlebars share the same gloves, with the operator's own finish.
function grips(parent, bars, bike) {
  const kit = bike ? parent : model("swift");
  const nodes = ["shoulder", "cuff", "clutch"].map((n) =>
    kit.getObjectByName(n),
  );
  for (const node of nodes) node.parent.remove(node);
  const arms = sides.map((s) => {
    const [upper, lower, hand] = nodes.map((m) => m.clone());
    parent.add(upper, lower);
    bars.add(hand);
    hand.scale.x = s;
    hand.rotation.y = -s * 0.222;
    hand.position.set(
      s * (bike ? 0.352 : 0.439),
      bike ? 0.167 : 0.069,
      bike ? 0.093 : 0.098,
    );
    const shoulder = new T.Vector3(
      s * (bike ? 0.153 : 0.214),
      bike ? 1.382 : 1.493,
      bike ? -0.142 : -0.008,
    );
    const elbow = new T.Vector3(
      s * (bike ? 0.337 : 0.382),
      bike ? 1.143 : 1.224,
      bike ? -0.046 : 0.131,
    );
    const wrist = new T.Vector3();
    return { upper, lower, hand, shoulder, elbow, wrist };
  });
  const axis = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  function pin(piece, start, end, length) {
    piece.position.copy(start);
    delta.subVectors(end, start);
    piece.scale.y = delta.length() / length;
    piece.quaternion.setFromUnitVectors(axis, delta.normalize());
  }
  return (seated, exterior) => {
    if (seated) bars.updateMatrix();
    for (const { upper, lower, hand, shoulder, elbow, wrist } of arms) {
      upper.visible = seated && exterior;
      lower.visible = hand.visible = seated;
      if (!seated) continue;
      wrist
        .set(0, 0, 0.092)
        .applyQuaternion(hand.quaternion)
        .add(hand.position)
        .applyMatrix4(bars.matrix);
      pin(lower, elbow, wrist, 0.319);
      if (exterior) pin(upper, shoulder, elbow, 0.32);
    }
  };
}
function display(parent, x, y, z, quad = false, horizon = false) {
  const map = canvasMap(256, 144, (c) => c.fillRect(0, 0, 256, 144));
  const panel = new T.Mesh(
    new T.PlaneGeometry(quad ? 0.179 : 0.267, quad ? 0.079 : 0.163),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  panel.position.set(x, y, z);
  panel.rotation.x = quad
    ? -0.56
    : parent.name === "bridge"
      ? -0.096
      : horizon
        ? -0.16
        : 0.08;
  parent.add(panel);
  const ctx = map.image.getContext("2d");
  let last = -1;
  return function update(j, t) {
    const speed = Math.round(Math.abs(j.speed) * 3.6);
    if (t - last >= 0 && t - last < 0.1) return;
    last = t;
    if (horizon) {
      ctx.save();
      ctx.translate(128, 72);
      ctx.rotate(j.roll);
      ctx.translate(0, j.pitch * 143);
      ctx.fillStyle = "#226078";
      ctx.fillRect(-350, -350, 700, 350);
      ctx.fillStyle = "#7c542c";
      ctx.fillRect(-350, 0, 700, 350);
      ctx.fillStyle = "#fff7dc";
      ctx.fillRect(-256, -1, 512, 3);
      for (const s of sides)
        for (let i = 1; i <= 6; i++) {
          const w = i % 2 ? 16 : 33;
          ctx.fillRect(-w, i * s * 18, w * 2, 2);
        }
      ctx.restore();
      ctx.fillStyle = "#ffbd47";
      ctx.fillRect(35, 71, 55, 5);
      ctx.fillRect(166, 71, 55, 5);
      ctx.fillRect(121, 66, 14, 14);
      map.needsUpdate = true;
      return;
    }
    ctx.fillStyle = "#071d1d";
    ctx.fillRect(0, 0, 256, 144);
    ctx.textAlign = "left";
    ctx.fillStyle = "#83e4d6";
    ctx.font = "bold 18px monospace";
    const type = j.chassis;
    const altitude = x < 0;
    let label = "KM/H";
    if (quad) label = j.sport ? "BOOST" : "ECO";
    else if (altitude) label = "ALT / M";
    else if (type.tilt && j.cruise > 0.5) label = "CRUISE";
    else if (j.afloat) label = "AFLOAT";
    if (j.id === "atlas") ctx.fillStyle = "#ffbf61";
    ctx.fillText(type.code.replace(" · ", "") + "  //  " + label, 17, 26);
    ctx.font = "bold 70px monospace";
    ctx.fillStyle = "#edf7dd";
    ctx.fillText(
      String(altitude ? Math.round(j.altitude) : speed).padStart(3, "0"),
      18,
      95,
    );
    if (label !== "KM/H" && !altitude) {
      ctx.font = "bold 19px monospace";
      ctx.fillText("KM/H", 175, 93);
    }
    const ceiling = j.limit > 83 ? 86 : 46;
    const a = quad ? j.battery : altitude ? j.altitude / ceiling : j.rpm;
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = i >= 22 * a ? "#235454" : i > 18 ? "#f5aa65" : "#83e4d6";
      ctx.fillRect(17 + 10 * i, 115, 7, 13);
    }
    map.needsUpdate = true;
  };
}

const rotorMaps = new Map();
function rotorDisc(parent, r, nRot, axisY) {
  // Integrate a narrow moving blade over the shutter instead of stacking
  // opaque rectangles. A faint complete ring remains at high RPM.
  if (!rotorMaps.has(nRot))
    rotorMaps.set(
      nRot,
      canvasMap(512, 512, (c, n) => {
        const pixels = c.createImageData(n, n),
          buf = pixels.data;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const u = (x + 0.5) / n - 0.5,
              v = (y + 0.5) / n - 0.5;
            const radial = Math.hypot(u, v) * 2;
            if (radial > 0.995 || radial < 0.04) continue;
            const a = (Math.atan2(v, u) + full) % (full / nRot);
            const blur = 0.224 + Math.min(0.21, 0.021 / radial);
            const tail = Math.exp(-a / blur);
            const leading = Math.min(
              1,
              Math.exp(-a * radial * 21) +
                Math.exp(-(full / nRot - a) * radial * 69),
            );
            const intensity =
              (0.061 + tail * 0.25 + leading * 0.37) *
              Math.min(1, 1.1 - radial * 0.34);
            const tip = radial > 0.925;
            const p = (x + y * n) * 4;
            buf[p] = tip ? 239 : 24;
            buf[p + 1] = tip ? 216 : 34;
            buf[p + 2] = tip ? 167 : 41;
            buf[p + 3] = 255 * (intensity + (tip ? 0.051 : 0));
          }
        c.putImageData(pixels, 0, 0);
      }),
    );
  const map = rotorMaps.get(nRot);
  const disc = new T.Mesh(
    new T.PlaneGeometry(r * 2, r * 2),
    new T.MeshBasicMaterial({
      map,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  if (axisY) disc.rotation.x = -half;
  else disc.rotation.y = half;
  parent.add(disc);
  return disc;
}

function quadView(g) {
  const tyre = g.getObjectByName("quadWheel"),
    bars = g.getObjectByName("bars"),
    wheels = [];
  tyre.parent.remove(tyre);
  for (const dir of sides)
    for (const z of [-0.788, 0.778]) {
      const pivot = group(g, 0.584 * dir, 0.331, z);
      pivot.rotation.order = "YXZ";
      const wheel = tyre.clone();
      wheel.position.set(0, 0, 0);
      if (dir > 0) wheel.rotation.y = Math.PI;
      pivot.add(wheel);
      wheels.push(pivot);
    }
  const { rider, torso, head } = seatedRider(g);
  const hands = grips(g, bars, false);
  const dial = display(bars, 0, 0.166, 0.063, true);
  for (const x of sides) {
    lamp(g, 0.562 * x, 0.62, -1.416, 0xffd597, 0.56);
    lamp(g, 0.56 * x, 0.628, 1.406, 0xff491c, 0.31);
    sign(g, "M A K O", 0.738 * x, 0.792, 0.7, 0.32, 0.093, x * half, "#162227");
  }
  sign(g, "MK  02", 0, 1.161, 1.136, 0.381, 0.101, 0, "#1f2626");
  const follow = riderDeck(g, FLEET.mako);
  return {
    wheels,
    rider,
    draw(j, t, dt, p, exterior) {
      const seated = p?.ride === j;
      rider.visible = seated && exterior;
      torso.rotation.z = j.roll * 0.79;
      if (seated)
        head.rotation.y = clamp(Math.sin(p.yaw - j.yaw) * 0.83, -1, 1);
      bars.rotation.y = j.steering * 0.33;
      hands(seated, exterior);
      follow(seated && !exterior ? p : null);
      if (seated && !exterior) dial(j, t);
    },
  };
}
function airView(g) {
  const hull = g.getObjectByName("petrelHull"),
    cockpit = g.getObjectByName("canopy");
  const main = g.getObjectByName("liftHub"),
    tail = g.getObjectByName("tailHub");
  const blur = group(g, 0, 3.08, 0),
    fin = group(g, -0.29, 2.265, 4.56);
  rotorDisc(blur, 4.286, 4, true);
  rotorDisc(fin, 0.76, 3, false);
  const cap = new T.Mesh(
    new T.SphereGeometry(0.236, 16, 8),
    material(0x9d602c),
  );
  cap.position.y = 0.069;
  cap.scale.y = 0.65;
  blur.add(cap);
  const spindle = new T.Mesh(
    new T.CylinderGeometry(0.13, 0.17, 0.485, 12),
    material(0x393d3f),
  );
  spindle.position.y = -0.167;
  blur.add(spindle);
  for (const s of sides) {
    sign(
      hull,
      "P T    0 8",
      1.035 * s,
      0.985,
      0.225,
      0.852,
      0.183,
      s * half,
      "#b25c21",
      "#fff4dc",
    );
    lamp(hull, 1.287 * s, 2.061, 3.885, s < 0 ? 0xf52c22 : 0x4dfbbb, 0.55);
  }
  const nav = lamp(hull, 0, 3.323, 4.762, 0xff3820, 0.83);
  const dials = sides.map((s) => display(cockpit, s * 0.399, 1.048, -1.674));
  dials.push(display(attitudeHood(cockpit), 0, 0, 0.007, false, true));
  const glass = windscreen(cockpit, "petrel");
  const eye = new T.Vector3(0, FLEET.petrel.eye, FLEET.petrel.eyeZ);
  const follow = sightCradle(g, cockpit, eye, 0.125, true);
  const signal = lamp(hull, 0, 0.74, -2.19, 0xffe5ab, 0.92);
  return {
    wheels: [],
    draw(j, t, dt, p, exterior) {
      const pilot = p?.ride === j && !exterior;
      if (pilot) {
        follow(j, p);
        glass(t);
        for (const dial of dials) dial(j, t);
      }
      cockpit.visible = pilot;
      hull.visible = !pilot;
      main.rotation.y += dt * j.rpm * 21;
      tail.rotation.x += dt * j.rpm * 33;
      blur.rotation.y = main.rotation.y;
      fin.rotation.x = tail.rotation.x;
      main.visible = tail.visible = !pilot && j.rpm < 0.72;
      blur.visible = fin.visible = !pilot && !main.visible;
      nav.visible = t % 1.64 < 0.097 || (t % 1.64 > 0.15 && t % 1.64 < 0.24);
      signal.visible = j.rpm > 0.02;
    },
  };
}

function bikeView(g) {
  const { fork, contactPatch, animate } = trailBike(g);
  const { rider, torso, head } = seatedRider(g, true);
  const hands = grips(g, fork, true);
  const dial = display(fork, 0, 0.156, 0.015, true);
  const tail = lamp(g, 0, 0.906, 1.053, 0xff5324, 0.276);
  lamp(fork, 0, -0.036, -0.277, 0xffdfb1, 0.324);
  for (const s of sides)
    sign(
      g,
      "SW • 12",
      s * 0.212,
      0.887,
      -0.171,
      0.218,
      0.064,
      s * half,
      "#273638",
    );
  const follow = riderDeck(g, FLEET.swift);
  return {
    rider,
    contactPatch,
    draw(j, t, dt, p, exterior) {
      animate(j, dt);
      const seated = p?.ride === j;
      rider.visible = seated && exterior;
      torso.rotation.z = -j.roll * 0.193;
      hands(seated, exterior);
      follow(seated && !exterior ? p : null);
      head.rotation.y = seated
        ? clamp(Math.sin(p.yaw - j.yaw) * 0.88, -1, 1)
        : 0;
      if (seated && !exterior) dial(j, t);
      tail.scale.setScalar(j.braking ? 0.62 : 0.24);
    },
  };
}

function marineDrive(g) {
  const port = g.getObjectByName("airScrew"),
    starboard = port.clone();
  starboard.position.x = -port.position.x;
  g.add(starboard);
  const first = g.getObjectByName("vane");
  first.parent.remove(first);
  const vanes = [];
  for (const s of sides)
    for (const d of sides) {
      const fin = first.clone();
      fin.position.x = s * 0.762 + d * 0.253;
      g.add(fin);
      vanes.push(fin);
    }
  const skirt = g.getObjectByName("skirt");
  const shadow = sides.map((s) => {
    const fan = group(g, s * 0.762, 1.642, 1.881);
    rotorDisc(fan, 0.604, 6, false).rotation.y = 0;
    return fan;
  });
  return {
    contactPatch: [],
    animate(j, dt, t) {
      port.rotation.z = dt ? port.rotation.z + j.rpm * dt * 31 : 0;
      starboard.rotation.z = -port.rotation.z;
      port.visible = starboard.visible = j.rpm < 0.71;
      for (const [i, w] of shadow.entries()) {
        w.visible = !port.visible;
        w.rotation.z = i ? starboard.rotation.z : port.rotation.z;
      }
      for (const v of vanes) v.rotation.y = -0.529 * j.steering;
      skirt.scale.y =
        1 + Math.sin(33 * t) * j.rpm * 0.021 + (j.afloat ? 0.052 : 0);
    },
  };
}

function tiltDrive(g) {
  const template = g.getObjectByName("tiltPod"),
    rotor = g.getObjectByName("sweep");
  g.remove(template, rotor);
  const units = sides.map((s) => {
    const nacelle = template.clone(),
      spokes = rotor.clone();
    nacelle.position.x = s * 4.45;
    spokes.position.set(0, 1.28, 0);
    nacelle.add(spokes);
    g.add(nacelle);
    const blur = group(nacelle, 0, 1.28, 0);
    rotorDisc(blur, 3.36, 3, true);
    const flap = g.getObjectByName(s < 0 ? "flapL" : "flapR");
    return { s, nacelle, spokes, blur, flap };
  });
  return {
    contactPatch: [],
    animate(j, dt) {
      for (const { s, nacelle, spokes, blur, flap } of units) {
        nacelle.rotation.x = -j.cruise * 1.396;
        spokes.rotation.y = dt ? spokes.rotation.y + s * dt * j.rpm * 24 : 0;
        blur.rotation.y = spokes.rotation.y;
        blur.visible = j.rpm > 0.687;
        spokes.visible = !blur.visible;
        flap.rotation.x =
          (1 - j.cruise) * j.rpm * 0.247 + j.roll * s * 0.766 + j.pitch * 0.231;
      }
    },
  };
}

// Sockets and side-plate dimensions for each of the enclosed stations.
const stations = {
  bison: {
    node: "bisonHull",
    gear: crawler,
    tag: [1.472, 1.204, 0.489, 0.67, 0.152],
  },
  atlas: {
    node: "atlasBody",
    gear: sixWheeler,
    tag: [1.271, 1.628, -0.819, 0.678, 0.198],
  },
  ray: {
    node: "rayHull",
    gear: marineDrive,
    tag: [1.052, 1.211, -0.747, 0.513, 0.117],
  },
  osprey: {
    node: "ospreyHull",
    gear: tiltDrive,
    tag: [1.353, 1.458, 0.784, 0.712, 0.154],
  },
};
const steeringAxis = new T.Vector3(0, Math.sin(0.59), Math.cos(0.59));
function bridgeView(g, key, team) {
  const station = stations[key];
  const body = g.getObjectByName(station.node);
  const bridge = g.getObjectByName("bridge"),
    helm = g.getObjectByName("helm");
  const rate = g.getObjectByName("rateGauge"),
    power = g.getObjectByName("powerGauge");
  if (helm) bridge.attach(helm);
  if (rate) {
    bridge.attach(rate);
    bridge.attach(power);
  }
  const { contactPatch, animate } = station.gear(g);
  const dials = team ? [] : [display(bridge, 0, -0.472, -0.725)];
  const glass = team ? null : windscreen(bridge, key);
  const eye = new T.Vector3(0, FLEET[key].eye, FLEET[key].eyeZ);
  const follow = team
    ? null
    : sightCradle(g, bridge, eye, key === "bison" ? -0.079 : 0, true);
  const panel = !team && key === "bison" ? repeater(bridge, key, -0.26) : null;
  const bay = key === "osprey" ? airliftView(body, bridge) : null;
  if (key === "osprey")
    for (const s of sides)
      dials.push(display(bridge, s * 0.355, -0.47, -0.724, false, s > 0));
  const code = FLEET[key].code;
  const paint = team ? (team === 1 ? "#087777" : "#a63d27") : "#2a3434";
  // Team colours are independent of player skins. Side and rear markings
  // stay legible even when the convoy is on the return leg.
  const [x, y, z, w, h] = station.tag;
  for (const s of sides) sign(body, code, s * x, y, z, w, h, s * half, paint);
  const brakes = [];
  let beacon;
  if (key === "atlas" || key === "bison") {
    const truck = key === "atlas";
    sign(
      body,
      code,
      0,
      truck ? 0.847 : 1.392,
      truck ? 3.57 : 2.848,
      0.56,
      0.157,
      0,
      paint,
    );
    for (const s of sides) {
      brakes.push(
        lamp(
          body,
          s * (truck ? 0.976 : 1.188),
          truck ? 0.967 : 1.11,
          truck ? 3.56 : 2.882,
          0xff421d,
          0.3,
        ),
      );
    }
    beacon = lamp(
      body,
      truck ? 0.944 : 0,
      truck ? 3.162 : 2.378,
      truck ? -2.439 : 2.023,
      team ? (team === 1 ? 0x4ffff0 : 0xff573b) : 0xffb44a,
      0.91,
    );
  }
  if (key === "osprey") {
    for (const s of sides)
      lamp(body, s * 2.133, 2.69, 3.774, s < 0 ? 0xf52c22 : 0x4dfbbb, 0.71);
    beacon = lamp(body, 0, 3.347, 0.678, 0xff3427, 0.96);
  }
  if (key === "ray") beacon = lamp(body, 0, 2.341, 0.279, 0xffb259, 0.68);
  // The running gear (and the tilt pods or marine drives) are siblings of
  // the hull. Leaving those visible cuts across a rotated window.
  const outer = group(g);
  for (const m of [...g.children])
    if (m !== outer && m !== bridge) outer.add(m);
  return {
    contactPatch,
    draw(j, t, dt, p, exterior) {
      const pilot = p?.ride === j && !exterior;
      bridge.visible = pilot;
      outer.visible = !pilot;
      if (pilot) {
        follow(j, p);
        panel?.(j, t);
        if (helm) {
          helm.quaternion.setFromAxisAngle(
            steeringAxis,
            j.steering * (key === "bison" ? 0.286 : 1.56),
          );
          rate.rotation.z =
            2.36 - 4.72 * Math.min(1, Math.abs(j.speed) / j.chassis.top);
          power.rotation.z = 2.36 - 4.72 * j.rpm;
        }
        glass(t);
        for (const dial of dials) dial(j, t);
      }
      if (beacon) beacon.visible = j.rpm > 0.08 && t % 1.19 < 0.17;
      if (bay) bay(j.airlift, t);
      for (const brake of brakes)
        brake.scale.setScalar(j.braking ? 0.925 : 0.247);
      animate(j, dt, t);
    },
  };
}

const views = { petrel: airView, mako: quadView, swift: bikeView };
function hullBounds(chassis) {
  return new T.Sphere(
    new T.Vector3(),
    2 +
      Math.max(
        chassis.rotor ?? 0,
        chassis.wing ?? 0,
        Math.hypot(chassis.halfWidth, chassis.halfLength, chassis.roof / 2),
      ),
  );
}

function makeRide(scene, key, team = 0) {
  const chassis = FLEET[key],
    g = model(key);
  g.rotation.order = "YXZ";
  scene.add(g);
  const ground = group(scene);
  const shade = contact(
    ground,
    chassis.halfWidth * 3.22,
    chassis.halfLength * 2.67,
    0.021,
    0.82,
  );
  const pad =
    chassis.air && !chassis.jet && !team ? landingMark(scene, chassis) : null;
  const distant = g.getObjectByName("distant_" + key);
  const span = referenceSpan(chassis);
  const bounds = hullBounds(chassis);
  let remote = false;
  if (distant) {
    // The lower-cost assembly lives beside the showcase, so inspecting
    // a previously distant or disabled vehicle always gets full geometry.
    g.distant = distant;
    scene.add(distant);
    distant.visible = false;
  }
  const parts =
    chassis.walker || chassis.foil
      ? littoralView(g, distant, chassis)
      : chassis.jet
        ? peregrineView(g, distant, chassis)
        : chassis.artillery
          ? squallView(g, distant, chassis, team)
          : chassis.combat
            ? commandView(g, distant, chassis, team, rotorDisc)
            : views[key]
              ? views[key](g)
              : bridgeView(g, key, team);
  if (team) {
    g.convoy = true;
    const bands = new Map();
    function identify(m) {
      if (!m.isMesh || m.material.name !== "paint") return;
      const src = m.material;
      if (!bands.has(src)) {
        const mat = src.clone();
        // Multiplying a baked red airframe by teal made both crews look
        // almost black. Preserve the baked shading, then apply team paint.
        mat.color.setRGB(
          ...(team === 1 ? [0.36, 1.29, 1.49] : [2.07, 0.72, 0.41]),
        );
        mat.onBeforeCompile = (shader) => {
          src.onBeforeCompile(shader);
          shader.vertexShader = shader.vertexShader.replace(
            "#include <color_vertex>",
            `
            #include <color_vertex>
            #ifdef USE_COLOR
              float shade = dot(vColor.rgb,vec3(.25,.58,.17));
              vColor.rgb = mix(vColor.rgb,vec3(shade),.85);
            #endif
          `,
          );
        };
        mat.customProgramCacheKey = () => src.customProgramCacheKey() + "-team";
        bands.set(src, mat);
      }
      m.material = bands.get(src);
    }
    g.traverse(identify);
    distant.traverse(identify);
  }
  const aux = !team && AUX[key] ? mountView(g, key) : null;
  const cupola = key === "bison" ? bisonTurret(g, team, distant) : null;
  const state = {
    id: key,
    chassis,
    group: g,
    wheels: [],
    ...parts,
    collider: {},
    ai: !!team,
    team: team || 1,
    base: { x: chassis.x, z: chassis.z, yaw: 0 },
    limit: 83,
    enabled: key === "mako" || key === "petrel",
    reset() {
      const { x, z, yaw } = this.base;
      Object.assign(this, drivetrain(), {
        x,
        z,
        y: surfaceHeight(x, z),
        yaw,
        crewSeat: 0,
        orbit: null,
        holdPosition: false,
        aimYaw: yaw,
        aimPitch: 0,
        laid: null,
        speed: 0,
        health: chassis.health,
        braking: false,
        destroyed: false,
        respawn: 0,
        steering: 0,
        drift: 0,
      });
      if (chassis.amphibious && this.y < WATER) {
        this.afloat = true;
        this.draft = clamp(WATER - this.y, 0, 1);
        this.y = WATER;
      }
      for (const wheel of this.wheels) wheel.rotation.set(0, 0, 0, "YXZ");
      if (pad) {
        pad.position.set(x, this.y + 0.047, z);
        pad.rotation.y = yaw;
        pad.visible = this.enabled;
      }
      remote = false;
      if (distant) distant.visible = false;
      if (!this.enabled) this.draw(this, 0, 0, null, false);
      this.sync();
      this.lights(0, 0, null, false);
    },
    lights(time, dt, player, exterior, lens) {
      if (!this.enabled || this.destroyed) {
        this.collider.disabled = true;
        if (pad) pad.visible = this.enabled;
        g.visible = ground.visible = false;
        if (distant) distant.visible = false;
        return;
      }
      let size = Infinity;
      if (lens && player?.ride !== this) {
        const { center } = bounds;
        center.copy(g.position);
        center.y += chassis.roof / 2;
        const seen = !lens.view || lens.view.visible(bounds, false);
        // The shared region includes the entire projected shadow sweep.
        // Hiding a rig is not despawning it: preserve the collider and the
        // last detail band for re-entry, even on a fast mouse turn.
        if (!seen && !lens.view.visible(bounds, true)) {
          g.visible = ground.visible = false;
          if (distant) distant.visible = false;
          return;
        }
        const depth = seen
          ? center.dot(lens.forward) - lens.plane
          : center.distanceTo(lens.eye);
        // Magnifying a gun sight should not enlarge off-screen casters.
        const width = seen
          ? sightSpan(span, chassis, this.collider, lens)
          : span;
        size = projectedSpan(width, depth, seen ? lens.focal : 1, lens.density);
      }
      remote = !!distant && proxyHull(size, remote);
      g.visible = !remote;
      if (distant) distant.visible = remote;
      const outside = player?.ride !== this || exterior;
      cupola?.(this, outside, time, remote);
      const shadeGain = this.afloat
        ? 0
        : contactGain(size) * clamp(1 - this.altitude / 4, 0, 1);
      ground.visible = shadeGain > 0.001;
      if (ground.visible) {
        shade.material.opacity = 0.82 * shadeGain;
        ground.position.set(this.x, surfaceHeight(this.x, this.z), this.z);
        ground.rotation.set(this.grade, this.yaw, this.bank, "YXZ");
      }
      if (remote) {
        distant.position.copy(g.position);
        distant.quaternion.copy(g.quaternion);
        parts.far?.(this, time, dt);
      } else {
        this.draw(this, time, dt, player, exterior);
        aux?.(this, outside);
      }
    },
    sync() {
      const { halfWidth: w, halfLength: l, roof } = chassis;
      const disabled = !this.enabled || this.destroyed;
      if (disabled) {
        ground.visible = false;
        if (distant) distant.visible = false;
      }
      if (pad) pad.visible = this.enabled;
      g.visible = !disabled && !distant?.visible;
      g.position.set(this.x, this.y + this.bump, this.z);
      g.rotation.set(this.pitch, this.yaw, this.roll, "YXZ");
      const s = Math.abs(Math.sin(this.yaw)),
        c = Math.abs(Math.cos(this.yaw));
      Object.assign(
        this.collider,
        box(
          this.x,
          this.z,
          2 * (w * c + l * s),
          roof,
          2 * (w * s + l * c),
          this.y,
        ),
        { surface: "metal", disabled, noVault: true, vehicle: this },
      );
    },
  };
  state.reset();
  return state;
}

export function createFleet(scene, jeep, staticWalls, drawBounds) {
  const { canopy, drawCanopy } = canopyView(scene);
  const fleet = [jeep];
  for (const id of Object.keys(FLEET))
    if (id !== "scout") fleet.push(makeRide(scene, id));
  for (const team of [1, -1])
    for (const id of ["bison", "atlas", "orca", "kite", "squall"])
      fleet.push(makeRide(scene, id, team));
  const mobile = fleet.map((j) => j.collider);
  const obstacles = staticWalls.concat(mobile);
  for (const j of fleet)
    j.obstacles = obstacles.filter((b) => b !== j.collider);
  // Deform one independent set of lines per canopy. Cloth and material
  // are shared; a map that never sees a squad drop allocates no extra rigs.
  const pair = [];
  function stowCanopies() {
    canopy.visible = false;
    for (const rig of pair) if (rig) rig.canopy.visible = false;
  }
  const scout = hullBounds(jeep.chassis);
  const lens = {
    forward: new T.Vector3(),
    right: new T.Vector3(),
    up: new T.Vector3(),
  };
  function vehicles(time, dt, p, exterior, squad, camera) {
    canopy.visible = !!p?.para && !p.dead;
    if (canopy.visible) drawCanopy(time, p);
    for (let i = 0; i < 2; i++) {
      const b = squad?.[i];
      // A negative age is the brief freefall after leaving the ramp. Never
      // reuse a previous flight's touchdown pose on board or across resets.
      const landed = time - (b?.touchdownAt ?? -Infinity);
      const stowing =
        b?.alive &&
        !b.passenger &&
        !b.insertion &&
        landed >= 0 &&
        landed < 0.42;
      if (b?.insertion ? b.canopyAge < 0 : !stowing) {
        if (pair[i]) pair[i].canopy.visible = false;
        continue;
      }
      const rig = (pair[i] ??= canopyView(scene));
      const t = stowing ? T.MathUtils.smoothstep(landed, 0, 0.42) : 0;
      rig.canopy.visible = true;
      rig.drawCanopy(time, b);
      rig.canopy.scale.set(1 - t * 0.81, 1 - t * 0.95, 1 - t * 0.92);
      if (t) rig.canopy.translateZ(t * 1.8);
    }
    lens.view = camera && drawBounds?.(camera);
    if (camera) {
      lens.eye = camera.position;
      lens.forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      lens.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      lens.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      lens.plane = lens.eye.dot(lens.forward);
      lens.focal = camera.projectionMatrix.elements[5];
      lens.density = scene.parent?.fog?.density ?? 0;
    }
    // Scout has no proxy rig but still casts a full-detail moving shadow.
    scout.center.copy(jeep.group.position);
    scout.center.y += jeep.chassis.roof / 2;
    jeep.group.visible =
      jeep.enabled &&
      !jeep.destroyed &&
      (p?.ride === jeep || !lens.view || lens.view.visible(scout, true));
    jeep.lights(p, exterior);
    for (let i = 1; i < fleet.length; i++)
      fleet[i].lights(time, dt, p, exterior, camera ? lens : null);
  }
  return { fleet, mobile, obstacles, vehicles, canopy, stowCanopies };
}
