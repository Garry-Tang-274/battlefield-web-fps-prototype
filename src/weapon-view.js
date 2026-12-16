import { damp, lerp } from "./core.js?rev=20261216-r7";
import {
  model,
  fieldGear,
  srgb,
  glowMap,
  canvasMap,
} from "./art.js?rev=20261216-r7";
import { sunlight, smokeTexture } from "./atmosphere.js?rev=20261216-r7";
import { handMotion } from "./hand-motion.js?rev=20261216-r7";
import { canopyHands } from "./canopy-view.js?rev=20261216-r7";
import { skipHidden } from "./staging.js?rev=20261216-r7";

const T = window.THREE;
// All offsets are local to the authored model, independent of the world FOV.
const poses = [
  { sight: 0.112, hand: -0.296, end: -0.565, depth: 0.466 },
  { sight: 0.098, hand: -0.223, end: -0.403, depth: 0.447 },
  { sight: 0.058, hand: -0.282, end: -0.619, depth: 0.462 },
  { sight: 0.119, hand: -0.317, end: -0.795, depth: 0.5 },
  { sight: 0.063, hand: -0.008, end: -0.168, depth: 0.49 },
  { sight: 0.138, hand: -0.288, end: -0.47, depth: 0.48 },
];

function lens(body, i) {
  const compact = i === 1;
  const width = compact ? 0.064 : 0.075,
    height = compact ? 0.056 : 0.065;
  const tex = canvasMap(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(60, 0, 190, h);
    for (const [t, c] of [
      [0, "#ffc887ba"],
      [0.34, "#e2976928"],
      [0.53, "#95bed60a"],
      [0.85, "#639fbc37"],
      [1, "#62a1c6a8"],
    ])
      g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#fffacc3b";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 56);
    ctx.lineTo(158, 0);
    ctx.stroke();
  });
  tex.encoding = T.sRGBEncoding;
  const pane = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      transparent: true,
      map: tex,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.8,
    }),
  );
  pane.position.set(0, poses[i].sight, compact ? 0.01 : 0.03);
  body.add(pane);
}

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
  if (i === 4) tag.position.set(-0.0262, 0.026, -0.061);
  else tag.position.set(-0.0364, 0.018, -0.05);
  tag.rotation.y = -Math.PI / 2;
  body.add(tag);
}

function watchFace(wrist, pivot, normal) {
  const map = canvasMap(384, 384, (c) => {
    c.translate(192, 192);
    const ink = c.createRadialGradient(0, 0, 4, 0, 0, 189);
    ink.addColorStop(0, "#283134");
    ink.addColorStop(0.83, "#162224");
    ink.addColorStop(1, "#071516");
    c.fillStyle = ink;
    c.fillRect(-192, -192, 384, 384);
    for (let r = 55; r < 133; r += 3) {
      c.strokeStyle = "#d7fffb09";
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 5 ? "#d4deca" : "#d78536";
      c.fillRect(-1.73, -184, 3.46, i % 5 ? 8 : 15);
      c.rotate(Math.PI / 30);
    }
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = "bold 34px Arial";
    c.fillStyle = "#e1ecda";
    for (const [i, x, y] of [
      [12, 0, -112],
      [3, 112, 0],
      [6, 0, 112],
      [9, -112, 0],
    ])
      c.fillText(i, x, y);
    c.font = "900 italic 25px Arial";
    c.fillStyle = "#ecb66a";
    c.fillText("AF", 0, -64);
    c.font = "bold 12px Arial";
    c.fillStyle = "#abb9b5";
    c.fillText("NORTH  /  07", 0, 69);
  });
  map.encoding = T.sRGBEncoding;
  const disc = new T.CircleGeometry(0.0336, 64);
  const face = new T.Mesh(
    disc,
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  face.rotation.set(-1.014, -0.59, 0.31, "YXZ");
  face.position.copy(pivot).addScaledVector(normal, -0.00158);
  const glass = new T.Mesh(
    disc,
    new T.MeshStandardMaterial({
      transparent: true,
      opacity: 0.16,
      metalness: 0.84,
      roughness: 0.083,
      depthWrite: false,
      color: srgb(0x9dbec8),
    }),
  );
  glass.rotation.copy(face.rotation);
  glass.position.copy(pivot).addScaledVector(normal, 0.004);
  wrist.add(face, glass);
}

function equipment(i) {
  const group = model(fieldGear[i]),
    body = group.getObjectByName("body");
  const mag = group.getObjectByName("cassette");
  const slide = group.getObjectByName("slide");
  if (i < 2) lens(body, i);
  const orbit = group.getObjectByName("orbit");
  let indicator;
  if (!orbit) inscription(body, i);
  else {
    const tex = canvasMap(384, 128, (c) => {
      c.fillStyle = "#0e2527";
      c.fillRect(0, 0, 384, 128);
      c.fillStyle = "#bfeecf";
      c.font = "bold 66px Arial";
      c.fillText("RIFT", 18, 82);
      for (let j = 0; j < 5; j++) c.fillRect(212 + 29 * j, 32, 20, 56);
    });
    indicator = new T.Mesh(
      new T.PlaneGeometry(0.09, 0.03),
      new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    indicator.position.set(0, 0.08, 0.053);
    body.add(indicator);
  }
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      blending: T.AdditiveBlending,
      color: orbit ? 0x78edff : 0xffbb71,
      transparent: true,
      depthWrite: false,
    }),
  );
  flash.position.set(0, i === 4 ? 0.02 : 0, poses[i].end);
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
    magY: mag?.position.y,
    slide,
    flash,
    puff,
    orbit,
    indicator,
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
    this.root.add(this.light);
    this.models = fieldGear.map((_, i) => equipment(i));
    for (const m of this.models) this.root.add(m.group);
    const hands = model("gloves");
    this.left = hands.getObjectByName("support");
    this.right = hands.getObjectByName("grip");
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
    this.left.add(...this.needles);
    watchFace(this.left, this.needles[2].position, this.dial);
    this.arms = handMotion(
      this.root,
      this.left,
      this.needles[2].position,
      this.dial,
    );
    this.root.add(hands);
    this.kick = this.kickVelocity = 0;
    this.swayX = this.swayY = 0;
    this.age = 1;
    this.index = 0;
  }
  forecast(wet, environment, sun) {
    this.scene.environment = environment;
    this.sun.color.copy(sun.color);
    this.strength = sun.intensity;
    this.fill.intensity = 0.32 + 0.26 * wet;
  }
  select(index) {
    this.index = index;
    this.models.forEach((m, i) => (m.group.visible = i === index));
    this.kick = this.kickVelocity = 0;
    this.arms.reset();
    this.canopy.reset();
    this.age = 1;
  }
  fire(strength = 1) {
    // A shot on the first grounded tick takes priority over stowing the straps.
    this.canopy.reset();
    this.kickVelocity += 1.45 * strength;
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
    if (equipped !== this.index && switching <= 0.56) this.select(equipped);
    const localTime = clock + 17 * 3600 + 40 * 60;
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
    this.age += dt;
    // Analytic damped spring: the same kick profile even after a long render frame.
    const w = Math.sqrt(109 - 8.5 ** 2),
      decay = Math.exp(-8.5 * dt);
    const sn = Math.sin(w * dt) / w,
      cs = Math.cos(w * dt);
    const v = this.kickVelocity;
    this.kickVelocity = decay * (v * cs - (8.5 * v + 109 * this.kick) * sn);
    this.kick = decay * (this.kick * cs + (v + 8.5 * this.kick) * sn);
    this.swayX = damp(this.swayX, 0, 10, dt);
    this.swayY = damp(this.swayY, 0, 10, dt);
    const i = this.index,
      m = this.models[i],
      pose = poses[i],
      pistol = i === 4;
    const hip = 1 - ads,
      bob = Math.min(1, speed / 5) * hip * shake;
    sprint *= hip;
    const ease = T.MathUtils.smoothstep;
    const tilt = ease(reload, 0, 0.32) - ease(reload, 0.73, 1);
    const lower = ease(1 - switching, 0, 0.44) - ease(1 - switching, 0.44, 1);
    const reach = ease(reload, 0.04, 0.28) - ease(reload, 0.68, 0.94);
    const pull = ease(reload, 0.27, 0.46) - ease(reload, 0.5, 0.7);
    const thrust = ease(1 - melee, 0, 0.176) - ease(1 - melee, 0.225, 0.94),
      toss = motion ? 0 : Math.sin(grenade * Math.PI);
    const breath = Math.sin(time * 1.61) * 0.0017 * hip * shake;
    const x = pistol ? 0.121 : 0.169,
      y = pistol ? -0.162 : i === 3 ? -0.221 : -0.194;
    this.root.position.set(
      x * hip +
        Math.sin(gait) * 0.009 * bob -
        this.swayX * hip * shake +
        tilt * (pistol ? 0.009 : 0.022) +
        lower * 0.035,
      lerp(y, -pose.sight, ads) +
        Math.cos(gait * 2) * 0.006 * bob +
        breath -
        this.kick * 0.018 -
        sprint * 0.073 +
        tilt * (pistol ? 0.161 : 0.151) -
        lower * 0.38 -
        land * 0.027 * shake * hip -
        toss * 0.35,
      -pose.depth +
        (pistol ? -0.033 : i === 2 ? -0.056 : 0.055) * ads +
        this.kick * 0.22 -
        tilt * 0.15 -
        thrust * 0.2,
    );
    this.root.rotation.set(
      hip * 0.046 +
        this.kick * 0.58 -
        sprint * 0.24 +
        tilt * 0.224 +
        pull * 0.036 +
        thrust * 0.28 -
        lower * 0.37 -
        land * 0.052 * shake * hip,
      hip * (0.109 + this.swayX * 1.35 * shake) +
        thrust * 0.65 +
        tilt * (pistol ? 0.54 : 0.42) +
        sprint * 0.41 +
        lower * 0.25,
      hip * (0.018 + Math.sin(gait) * 0.011 * bob + this.swayY * shake) -
        tilt * 0.74 -
        pull * 0.092 +
        sprint * 0.25 +
        thrust * 0.37 -
        toss * 0.5 -
        lower * 0.32,
    );
    const fold = motion ? 0 : Math.max(vault, rescue);
    this.root.position.y -= fold * 0.16 + slide * 0.019 * hip;
    this.root.position.x += lean * 0.022 * hip;
    this.root.rotation.x -= fold * 0.39;
    this.root.rotation.z += fold * 0.91 + (lean * 0.087 - slide * 0.37) * hip;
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
    const pump =
      i === 2
        ? Math.sin(Math.min(1, Math.max(0, (this.age - 0.18) / 0.32)) * Math.PI)
        : 0;
    const palm = pistol ? 0.065 : i === 2 ? -0.135 : -0.094;
    this.left.position.set(
      -0.018 * reach - 0.011 * pull,
      (pistol ? -0.037 : 0) -
        reach * (pistol ? 0.104 : i === 2 ? 0.056 : 0.09) -
        pull * (i === 2 ? 0.092 : 0.204),
      lerp(pose.hand, palm, reach) + pump * 0.086,
    );
    this.left.position.z -= fold * 0.125;
    this.left.position.x -= fold * 0.082;
    this.left.rotation.set(0, 0, 0.25 * reach - 0.35 * fold);
    this.right.position.set(0, pistol ? 0.008 : 0, pistol ? -0.062 : 0);
    if (alive && motion)
      this.arms.apply(
        dt,
        motion,
        shake,
        pistol ? 0.79 : i === 3 || i === 5 ? 1.15 : 1,
      );
    else this.arms.reset();
    if (returning) {
      this.root.position.y -= returning * 0.46;
      this.root.rotation.x -= returning * 0.43;
      this.root.rotation.z += returning * 0.23;
    }
    if (m.mag) {
      m.mag.position.y = m.magY - pull * 0.204;
      m.mag.rotation.z = pull * 0.076;
    }
    if (m.slide) m.slide.position.z = -0.279 + pump * 0.086;
    if (m.orbit) {
      m.orbit.rotation.z +=
        dt * (2.7 + 18 * tilt + 27 * Math.exp(-this.age * 7));
      m.indicator.material.color.setHex(charged ? 0xffffff : 0xff7023);
    }
    this.light.color.setHex(m.orbit ? 0x62cce2 : 0xffaa59);
    m.flash.visible = this.age < 0.047;
    const intensity = Math.max(0, 1 - this.age / 0.047);
    m.flash.scale.set(0.26, 0.32, 1);
    m.flash.material.opacity = intensity;
    this.light.intensity = intensity * 3;
    this.light.position.copy(m.flash.position);
    this.light.position.y += 0.08;
    m.puff.visible = this.age < 0.44;
    if (m.puff.visible) {
      m.puff.position.copy(m.flash.position);
      m.puff.position.y += this.age * 0.31;
      m.puff.position.z -= this.age * 0.42;
      m.puff.scale.setScalar(0.1 + this.age * 0.65);
      m.puff.material.rotation = this.age * 3;
      m.puff.material.opacity = 0.32 * Math.max(0, 1 - this.age / 0.44);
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
