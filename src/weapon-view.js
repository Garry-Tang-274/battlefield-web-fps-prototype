import { damp, lerp } from "./core.js?rev=20261229-r4";
import {
  model,
  fieldGear,
  srgb,
  glowMap,
  canvasMap,
} from "./art.js?rev=20261229-r4";
import { sunlight, smokeTexture } from "./atmosphere.js?rev=20261229-r4";
import { handMotion, triggerGrip } from "./hand-motion.js?rev=20261229-r4";
import { canopyHands } from "./canopy-view.js?rev=20261229-r4";
import { skipHidden } from "./staging.js?rev=20261229-r4";
import { lens, watchFace } from "./optic.js?rev=20261229-r4";
import { nearSurfaces } from "./near-surface.js?rev=20261229-r4";
import {
  fittings,
  flashAtlas,
  propsFor,
  showBuild,
  muzzle,
  feedTray,
  scopeWindow,
} from "./armory-view.js?rev=20261229-r4";
import { profile } from "./gunplay.js?rev=20261229-r4";
import { travelPhase, weaponMotion } from "./weapon-motion.js?rev=20261229-r4";
import { instrument } from "./weapon-inlays.js?rev=20261229-r4";
import {
  handlingView,
  offAxis,
  receiverDip,
  EXCHANGE,
} from "./handling-view.js?rev=20261229-r4";

const T = window.THREE;
// All offsets are local to the authored model, independent of the world FOV.
const poses = [
  { sight: 0.112, hand: -0.296, depth: 0.466, cradle: 0.012, lag: 31 },
  { sight: 0.098, hand: -0.223, depth: 0.447, cradle: 0.013, lag: 43 },
  { sight: 0.058, hand: -0.282, depth: 0.462, cradle: -0.033, lag: 26 },
  { sight: 0.119, hand: -0.317, depth: 0.5, cradle: 0.012, lag: 21 },
  { sight: 0.063, hand: -0.008, depth: 0.49, cradle: -0.037, lag: 47 },
  { sight: 0.138, hand: -0.288, depth: 0.48, cradle: -0.013, lag: 23 },
];

function inscription(body, i) {
  const texture = canvasMap(512, 144, (c) => {
    c.font = "bold 74px Arial";
    c.fillStyle = "#ebdfbc";
    c.fillText(
      ["AF  /  04", "VX  /  9", "M  12", "S  /  82", "P  /  17"][i],
      16,
      74,
    );
    c.font = "bold 34px monospace";
    c.fillText("BKW   04 - 7A    ◀", 18, 124);
    c.fillStyle = "#efa34a";
    c.fillRect(430, 13, 45, 112);
  });
  texture.encoding = T.sRGBEncoding;
  const tag = new T.Mesh(
    new T.PlaneGeometry(0.058, 0.016),
    new T.MeshStandardMaterial({
      map: texture,
      transparent: true,
      opacity: 0.73,
      depthWrite: false,
      roughness: 0.66,
    }),
  );
  if (i === 4) tag.position.set(-0.0273, 0.022, -0.061);
  else tag.position.set(-0.0364, 0.018, -0.05);
  tag.rotation.y = -Math.PI / 2;
  body.add(tag);
}

// Only the exposed cell shows its copper contacts and live strip.
// Both sit inside the well at rest, so omit that draw altogether.
function inductionCell(mag) {
  const tray = new T.Group();
  const pads = new T.InstancedMesh(
    new T.BoxGeometry(0.041, 0.006, 0.009),
    new T.MeshStandardMaterial({
      color: srgb(0xe0aa60),
      metalness: 0.66,
      roughness: 0.35,
    }),
    5,
  );
  const pose = new T.Matrix4();
  for (let k = 0; k < 5; k++)
    pads.setMatrixAt(k, pose.makeTranslation(0, 0.042, (k - 2) * 0.018));
  const round = new T.Mesh(
    new T.BoxGeometry(0.043, 0.007, 0.001),
    new T.MeshBasicMaterial({ color: 0x72efff, toneMapped: false }),
  );
  round.position.set(0, 0.014, 0.059);
  tray.add(pads, round);
  tray.visible = false;
  mag.add(tray);
  return { tray, round };
}

function equipment(i) {
  const group = model(fieldGear[i]),
    body = group.getObjectByName("body");
  const mag = group.getObjectByName("cassette");
  const slide = group.getObjectByName("slide");
  const pane = lens(body, i, poses[i].sight);
  fittings(body, i);
  const shuttle = group.getObjectByName("shuttle");
  const orbit = group.getObjectByName("orbit");
  let indicator;
  let circuit;
  if (!orbit) inscription(i === 4 ? shuttle : body, i);
  else {
    // Six atlas rows, no texture upload as the new cell charges.
    const tex = canvasMap(384, 128 * 6, (c, w, h) => {
      c.fillStyle = "#0e2527";
      c.fillRect(0, 0, w, h);
      c.font = "bold 66px Arial";
      for (let row = 5; row >= 0; row--) {
        c.fillStyle = row === 5 ? "#bfeecf" : "#f8b261";
        c.fillText("RIFT", 18, 82);
        for (let j = 0; j < 5; j++) {
          c.fillStyle = j < row ? "#bfeecf" : "#314645";
          c.fillRect(212 + 29 * j, 32, 20, 56);
        }
        c.translate(0, 128);
      }
    });
    tex.encoding = T.sRGBEncoding;
    tex.repeat.y = 1 / 6;
    tex.offset.y = 5 / 6;
    indicator = new T.Mesh(
      new T.PlaneGeometry(0.09, 0.025),
      new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    indicator.position.set(0, 0.091, 0.053);
    body.add(indicator);
    // The wheel, capacitors and display are wired to the same local
    // battery. Never dim the showroom model or another actor's RIFT.
    group.traverse((mesh) => {
      if (mesh.material?.name !== "glint") return;
      circuit ??= mesh.material.clone();
      circuit.emissive.copy(srgb(0x39dcea));
      mesh.material = circuit;
    });
  }
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: orbit ? glowMap() : flashAtlas(),
      blending: T.AdditiveBlending,
      color: orbit ? 0x78edff : 0xfff4dc,
      transparent: true,
      depthWrite: false,
    }),
  );
  flash.position.set(0, i === 4 ? 0.025 : i === 2 ? 0.003 : 0, muzzle(i, 0));
  group.add(flash);
  const puff = new T.Sprite(
    new T.SpriteMaterial({
      map: smokeTexture(),
      color: 0xbab6ae,
      depthWrite: false,
      transparent: true,
    }),
  );
  group.add(puff);
  flash.visible = puff.visible = false;
  group.visible = i === 0;
  return {
    group,
    mag,
    home: mag?.position.clone(),
    feed: mag && (orbit ? inductionCell(mag) : feedTray(mag, i)),
    slide,
    pane,
    shuttle,
    flash,
    puff,
    orbit,
    indicator,
    circuit,
    inlay: instrument(group, body, i),
  };
}

export class WeaponView {
  constructor(environment) {
    this.scene = new T.Scene();
    this.scene.environment = environment;
    this.camera = new T.PerspectiveCamera(
      59,
      innerWidth / innerHeight,
      0.012,
      6,
    );
    this.fill = new T.HemisphereLight(0xc6dfff, 0xa78460, 0.32);
    this.scene.add(this.fill);
    this.sun = new T.DirectionalLight(srgb(0xffe3bc), 2.58);
    this.sun.position.copy(sunlight).multiplyScalar(3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -1.3,
      right: 1.3,
      bottom: -1.3,
      top: 1.3,
      near: 1,
      far: 5,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.00012;
    this.sun.shadow.normalBias = 0.0012;
    this.scene.add(this.sun);
    this.carrier = new T.Group();
    this.scene.add(this.carrier);
    this.root = new T.Group();
    this.carrier.add(this.root);
    this.light = new T.PointLight(0xffaa59, 0, 1.1);
    // The canopy and weapon use the same shader variants. Hiding the gun
    // must not remove a light from the scene and re-link the gloves on
    // the player's very first air drop.
    this.carrier.add(this.light);
    this.models = fieldGear.map((_, i) => equipment(i));
    for (const m of this.models) this.root.add(m.group);
    const hands = model("gloves");
    this.left = hands.getObjectByName("support");
    this.right = hands.getObjectByName("grip");
    this.showProps = propsFor(this.left);
    this.showProps();
    this.dial = new T.Vector3(0, 0, 1).applyEuler(
      new T.Euler(-1.014, -0.59, 0.31, "YXZ"),
    );
    this.needles = ["second", "minute", "hour"].map((name) =>
      hands.getObjectByName(name),
    );
    // Share the glove meshes and the selected uniform, but not the support
    // hand's finger morphs, field-kit indicators or normal clock.
    this.canopy = canopyHands(
      this.carrier,
      this.left.clone(),
      this.right.clone(),
      this.needles[2].position,
      this.dial,
    );
    skipHidden(this.canopy.group);
    this.press = triggerGrip(this.right);
    this.handling = handlingView();
    this.scope = scopeWindow(this.root, poses[3].sight);
    this.left.add(...this.needles);
    watchFace(this.left, this.needles[2].position, this.dial);
    this.arms = handMotion(
      this.root,
      this.left,
      this.needles[2].position,
      this.dial,
      hands.getObjectByName("terminal"),
    );
    this.root.add(hands);
    this.updateContacts = nearSurfaces(this.root, this.left, this.right);
    this.motion = weaponMotion(0);
    this.swayX = this.swayY = this.lagX = this.lagY = 0;
    this.age = 1;
    this.heat = 0;
    this.flashAngle = 0;
    this.flashScale = 1;
    this.index = 0;
  }
  forecast(wet, environment, sun, dusk = false) {
    this.scene.environment = environment;
    this.sun.position.copy(sunlight).multiplyScalar(3);
    this.sun.color.copy(sun.color);
    this.dusk = dusk;
    if (dusk) this.sun.color.lerp(srgb(0xffddb9), 0.24);
    this.strength = sun.intensity;
    this.fill.intensity = dusk ? 0.68 + 0.06 * wet : 0.43 + 0.19 * wet;
    this.fill.color.setHex(dusk ? 0x719de4 : 0xc6dfff);
    this.fill.groundColor.setHex(dusk ? 0x614856 : 0xa78460);
  }
  setBuilds(builds) {
    for (const [i, m] of this.models.entries()) {
      const b = builds[i] || 0;
      m.hushed = profile(i, b).hushed;
      m.flash.position.z = muzzle(i, b);
      showBuild(m.group, b);
    }
  }
  select(index) {
    this.index = index;
    this.models.forEach((m, i) => (m.group.visible = i === index));
    this.motion = weaponMotion(index);
    this.swayX = this.swayY = this.lagX = this.lagY = 0;
    this.arms.reset();
    this.handling.reset();
    this.loading = 0;
    this.insertion = 0;
    this.canopy.reset();
    this.age = 1;
    this.heat = 0;
  }
  fire(strength = 1) {
    // A shot on the first grounded tick takes priority over stowing the straps.
    this.canopy.reset();
    // The caller passes the current build's recoil, including its
    // attachments. Each base rig above is calibrated to one full shot.
    const nominal = profile(this.index).recoil / 0.018 || 1.19;
    this.motion.strike(Math.min(1.4, strength / nominal));
    this.heat = Math.min(1, this.heat + 0.15 * strength);
    this.flashAngle = Math.random() * Math.PI * 2;
    this.flashScale = 0.92 + Math.random() * 0.26;
    this.age = 0;
  }
  look(dx, dy) {
    this.swayX = Math.max(-0.027, Math.min(0.027, this.swayX + dx * 0.000038));
    this.swayY = Math.max(-0.021, Math.min(0.021, this.swayY + dy * 0.000038));
  }
  update(
    dt,
    {
      motion,
      deviceChannel = "grid",
      radio = null,
      wedge = null,
      signal = null,
      view,
      shake = 1,
      ads = 0,
      sprint = 0,
      vault = 0,
      slide = 0,
      lean = 0,
      prone = false,
      rescue = 0,
      speed = 0,
      gait = 0,
      time = 0,
      reload = 0,
      switching = 0,
      land = 0,
      inspect = 0,
      melee = 0,
      grenade = 0,
      scoped = false,
      alive = true,
      rotation,
      shade = false,
      equipped = this.index,
      clock = 0,
      charged = true,
    },
  ) {
    this.handling.begin(this.root, this.left, switching);
    if (equipped !== this.index && switching <= EXCHANGE) this.select(equipped);
    if (equipped !== this.index && motion?.inventory?.[this.index])
      charged = motion.inventory[this.index].mag > 0;
    const localTime = clock + (this.dusk ? 18 * 60 + 50 : 17 * 60 + 40) * 60;
    this.needles[0].quaternion.setFromAxisAngle(
      this.dial,
      (-localTime * Math.PI) / 30,
    );
    this.needles[1].quaternion.setFromAxisAngle(
      this.dial,
      (-localTime * Math.PI) / 1800,
    );
    this.needles[2].quaternion.setFromAxisAngle(
      this.dial,
      (-localTime * Math.PI) / 21600,
    );
    this.root.visible = alive && !scoped && !motion?.para;
    const returning = this.canopy.update(dt, motion, this.camera, shake);
    if (rotation) {
      // Foreground and world share the same sun angle and environment reflection.
      this.carrier.quaternion.copy(rotation);
      this.camera.quaternion.copy(rotation);
    }
    this.sun.intensity = damp(
      this.sun.intensity,
      shade ? 0.08 : this.strength,
      15,
      dt,
    );
    const shot = this.age === 0;
    this.age += dt;
    this.heat = Math.max(0, this.heat - dt * 0.67);
    const i = this.index,
      m = this.models[i],
      pose = poses[i],
      pistol = i === 4;
    // Filter only the rendered stock. A long turn or a windowed drag
    // never feeds an old velocity back into the world camera.
    const smooth = Math.exp(-dt * pose.lag);
    const fade = Math.exp(-dt * 10);
    const carry = (pose.lag * (fade - smooth)) / (pose.lag - 10);
    this.lagX = smooth * this.lagX + carry * this.swayX;
    this.lagY = smooth * this.lagY + carry * this.swayY;
    this.swayX *= fade;
    this.swayY *= fade;
    const travel = offAxis(i, ads),
      hip = (1 - ads) * travel,
      bob = Math.min(1, speed / 5) * hip * shake;
    sprint *= hip;
    const ease = T.MathUtils.smoothstep;
    const shell = i === 2 && reload > 0;
    if (shell) this.loading = damp(this.loading || 0, 1, 21, dt);
    else
      this.loading = shot ? 0 : Math.max(0, (this.loading || 0) - dt / 0.083);
    // If the player interrupts a shell, recover directly from its current
    // position rather than snapping the entire hand back to the pouch.
    if (shell)
      this.insertion = ease(reload, 0.085, 0.67) - ease(reload, 0.73, 1);
    else if (!this.loading) this.insertion = 0;
    const feed = this.insertion;
    // M12 has an incremental tube load. All removable magazines and
    // induction cells use the hand socket solver below.
    const reach = i === 2 ? this.loading : 0;
    const tilt = reach * 0.82;
    const pull = (1 - feed) * reach;
    const weld = i === 3 ? ease(ads, 0.46, 0.85) : 0;
    const depth =
      pose.depth - (pistol ? -0.033 : i === 2 ? -0.056 : 0.055) * ads;
    const seated = weld
      ? lerp(depth, this.scope.depth(this.camera), weld)
      : depth;
    const recoil = this.motion.advance(dt);
    const stance = prone ? 0.7 : motion?.crouched ? 0.85 : 1;
    const support = stance * (1 - (motion?.braced || 0) * 0.38);
    const scale = support * (0.48 + 0.52 * shake) * (1 - weld);
    const kick = recoil.stroke * scale * (1 - ads * 0.45);
    const pitch = recoil.pitch * scale * (1 - ads * 0.66);
    const cycle = travelPhase(i, this.age, reload, charged) * (1 - reach);
    const pump = i === 2 ? cycle : 0;
    const thrust = ease(1 - melee, 0, 0.176) - ease(1 - melee, 0.225, 0.94),
      toss = motion ? 0 : Math.sin(grenade * Math.PI);
    const breath = Math.sin(time * 1.61) * 0.0017 * hip * shake;
    const x = pistol ? 0.121 : 0.169,
      y = pistol ? -0.162 : i === 3 ? -0.221 : -0.194;
    this.root.position.set(
      x * hip +
        Math.sin(gait) * 0.009 * bob -
        this.lagX * hip * shake +
        tilt * 0.022,
      lerp(y, -pose.sight, 1 - hip) +
        Math.cos(gait * 2) * 0.006 * bob +
        breath -
        receiverDip(i, ads, kick, pitch, reload) -
        sprint * 0.073 +
        tilt * 0.151 -
        land * 0.027 * shake * hip -
        toss * 0.35,
      -seated + kick - tilt * 0.15 - thrust * 0.2 + pump * 0.012 * hip,
    );
    this.root.rotation.set(
      hip * 0.046 +
        pitch -
        sprint * 0.24 +
        tilt * 0.224 +
        pull * 0.036 +
        thrust * 0.28 -
        land * 0.052 * shake * hip,
      hip * (0.109 + this.lagX * 1.35 * shake) +
        thrust * 0.65 +
        tilt * 0.42 +
        sprint * 0.41,
      hip * (0.018 + Math.sin(gait) * 0.011 * bob + this.lagY * shake) -
        tilt * 0.74 -
        pull * 0.092 +
        sprint * 0.25 +
        thrust * 0.37 +
        (recoil.roll * scale - pump * 0.041 * shake) * hip -
        toss * 0.5,
    );
    const fold = motion ? 0 : Math.max(vault, rescue);
    this.root.position.y -= fold * 0.16 + slide * 0.019 * hip;
    this.root.position.x += lean * 0.022 * hip;
    this.root.rotation.x -= fold * 0.39;
    this.root.rotation.z += fold * 0.91 + (lean * 0.087 - slide * 0.37) * hip;
    if (motion?.close > 0.001) {
      const tuck =
        motion.close * hip * (pistol ? 0.71 : 1) * (1 - 0.89 * sprint);
      this.root.rotation.x -= tuck * 0.43;
      this.root.rotation.y += tuck * 0.31;
      this.root.rotation.z += tuck * 0.19;
      this.root.position.y += tuck * 0.022;
      this.root.position.z += tuck * 0.076;
    }
    if (prone && speed > 0.3 && !motion?.dive) {
      this.root.rotation.z += Math.sin(gait) * 0.09 * hip * shake;
      this.root.position.z += Math.sin(gait) * 0.021 * hip * shake;
    }
    // Inspection is entirely local to the foreground scene. It never rotates
    // the world camera and an action returns to the normal pose immediately.
    if (inspect > 0.001) {
      const a = ease(inspect, 0, 1);
      const pos = this.root.position,
        r = this.root.rotation;
      const sway = Math.sin(time * 1.84);
      const depth =
        (pistol ? 0.506 : i === 3 ? 0.816 : i === 1 ? 0.647 : 0.719) *
        Math.max(1, 1.39 / this.camera.aspect);
      pos.set(
        lerp(pos.x, pistol ? 0.028 : i === 3 ? 0.09 : 0.039, a),
        lerp(pos.y, -0.052 + 0.008 * sway, a),
        lerp(pos.z, -depth, a),
      );
      r.set(
        lerp(r.x, 0.138 + 0.086 * sway, a),
        lerp(r.y, 1.13 + 0.136 * Math.sin(time * 1.27), a),
        lerp(r.z, -0.27 + 0.169 * Math.cos(time * 1.48), a),
        "XYZ",
      );
    }
    if (m.pane) m.pane.material.uniforms.focus.value = ads;
    m.inlay?.(motion, reload, dt);
    const palm = -0.014 - feed * 0.078;
    this.showProps(
      motion?.prepare?.weight > 0.27 ? motion.prepare : null,
      shell && reload > 0.1 && reload < 0.705,
    );
    this.left.position.set(
      -0.023 * reach - 0.096 * pull,
      pose.cradle - reach * 0.026 - pull * 0.36,
      lerp(pose.hand, palm, reach) + pump * 0.086,
    );
    this.left.position.z -= fold * 0.125;
    if (motion?.braced) this.left.position.z -= motion.braced * 0.027;
    this.left.position.x -= fold * 0.082;
    this.left.rotation.set(
      (-0.14 - 0.15 * feed) * reach,
      -0.14 * reach,
      0.54 * reach - 0.35 * fold,
    );
    if (pistol && inspect > 0) {
      // Drop the support hand below the frame to expose the short
      // slide and the entire firing grip on a one-handed inspection.
      const free = ease(inspect, 0, 0.69);
      this.left.position.y -= free * 0.32;
      this.left.position.x -= free * 0.12;
      this.left.position.z -= free * 0.11;
    }
    this.right.position.set(0, pistol ? 0.008 : 0, pistol ? -0.062 : 0);
    const handling = this.handling.update(
      this.root,
      this.left,
      m,
      i,
      reload,
      switching,
      charged,
      dt,
    );
    this.press(i, this.age, Math.max(sprint, inspect, handling.trigger, reach));
    if (alive && motion)
      this.arms.apply(
        dt,
        motion,
        shake * travel,
        pistol ? 0.79 : i === 3 || i === 5 ? 1.15 : 1,
        view,
        handling.open,
        deviceChannel,
        radio,
        wedge,
        signal,
        clock,
      );
    else this.arms.reset(handling.open);
    if (returning) {
      this.root.position.y -= returning * 0.46;
      this.root.rotation.x -= returning * 0.43;
      this.root.rotation.z += returning * 0.23;
    }
    this.scope.update(i === 3 && this.root.visible);
    this.updateContacts();
    if (m.slide) m.slide.position.z = -0.279 + pump * 0.086;
    if (m.shuttle) m.shuttle.position.z = (pistol ? 0.041 : 0.036) * cycle;
    if (m.orbit) {
      const spin = ease(reload, 0.66, 0.78) - ease(reload, 0.82, 1);
      m.orbit.rotation.z +=
        dt * (2.7 + 18 * spin + 27 * Math.exp(-this.age * 7));
      const bars = charged
        ? 5
        : Math.min(4, Math.floor(5 * ease(reload, 0.72, 1)));
      m.indicator.material.map.offset.y = bars / 6;
      m.circuit.emissiveIntensity =
        0.14 * bars + 2.5 * Math.exp(-this.age * 14);
    }
    this.light.color.setHex(m.orbit ? 0x62cce2 : 0xffaa59);
    m.flash.visible = shot || this.age < 0.054;
    const intensity =
      Math.max(shot ? 0.78 : 0, 1 - this.age / 0.054) * (m.hushed ? 0.14 : 1);
    const size =
      [0.41, 0.33, 0.57, 0.48, 0.246, 0.37][i] *
      this.flashScale *
      (1 - 0.27 * ads) *
      (m.hushed ? 0.29 : 1);
    m.flash.scale.set(size * 1.27, size, 1);
    m.flash.material.rotation = this.flashAngle;
    m.flash.material.opacity =
      intensity * (1 - 0.21 * ads) * (0.63 + 0.37 * shake);
    this.light.intensity = this.root.visible
      ? intensity * (i === 2 ? 4.7 : 3.51)
      : 0;
    if (this.light.intensity > 0) {
      this.root.updateMatrix();
      this.light.position.copy(m.flash.position);
      this.light.position.y += 0.08;
      this.light.position.applyMatrix4(this.root.matrix);
    }
    const trail = 0.34 + this.heat * 0.54;
    m.puff.visible = this.age < trail;
    if (m.puff.visible) {
      m.puff.position.copy(m.flash.position);
      m.puff.position.y += this.age * 0.29;
      m.puff.position.x +=
        this.age * (0.16 + 0.09 * Math.sin(time * 7)) +
        0.018 * Math.cos(this.flashAngle);
      m.puff.position.z -= this.age * 0.42;
      m.puff.scale.setScalar(0.1 + this.age * 0.65);
      m.puff.material.rotation = this.age * 2 + this.flashAngle;
      m.puff.material.opacity =
        (0.26 + 0.19 * this.heat) *
        Math.max(0, 1 - this.age / trail) *
        (1 - ads * 0.44) *
        (m.hushed ? 0.53 : 1);
    }
  }
  render(renderer) {
    if (!this.root.visible && !this.canopy.group.visible) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
