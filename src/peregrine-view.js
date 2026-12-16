// Peregrine's opaque outer airframe and bubble interior never draw together.
// The short nozzle pivots turn down in the hover and trail astern in flight.
import { clamp } from "./core.js?rev=20261216-r7";
import { group, lamp, sign, sides, half } from "./scenery.js?rev=20261216-r7";
import { cockpit, flash, tintCanopy } from "./command-view.js?rev=20261216-r7";

const T = window.THREE;
const plume = new T.CylinderGeometry(0.016, 0.362, 1, 24, 12, true);
plume.translate(0, 0.5, 0);
function exhaust(vent, s) {
  const phase = { value: 0 },
    power = { value: 0 },
    boost = { value: 0 };
  const glow = flash(vent, 0, 0, 0.61, 0xffce8a, 2.67);
  const jet = new T.Mesh(
    plume,
    new T.ShaderMaterial({
      uniforms: { phase, power, boost },
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
      vertexShader: `
      uniform float phase;
      varying vec2 st;
      varying vec3 view,axial,radial;
      void main() {
        st=uv;
        vec3 p=position;
        p.xz+=normal.xz*.12*uv.y*(1.-uv.y)*sin(25.*uv.y-.36*phase+cos(31.416*uv.x));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        view=-mv.xyz;
        axial=normalize(normalMatrix*vec3(0.,1.,0.));
        radial=normalMatrix*vec3(normal.x,0.,normal.z);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      uniform float phase,power,boost;
      varying vec2 st;
      varying vec3 view,axial,radial;
      void main() {
        float y=st.y;
        float wave=sin(57.*y-phase+sin(st.x*62.832));
        float bands=pow(max(0.,cos(24.*y-.22*phase)),4.);
        vec3 ray=view-axial*dot(view,axial);
        float rim=abs(dot(ray,normalize(radial)))/max(.001,length(ray));
        float alpha=power*(1.-smoothstep(.02,1.,y))*(.44+.08*wave+.13*bands);
        alpha*=smoothstep(.045,.93,rim);
        vec3 hot=mix(vec3(1.,.54,.11),vec3(.61,.88,1.),boost);
        vec3 cool=mix(vec3(.77,.11,.03),vec3(.03,.22,.93),boost);
        gl_FragColor=vec4(mix(hot,cool,smoothstep(.09,.53,y)),alpha);
      }`,
    }),
  );
  jet.position.z = 0.533;
  jet.rotation.x = half;
  vent.add(jet);
  return (j, t) => {
    const heat = clamp((j.rpm - 0.2) * 1.26, 0, 1);
    const hover = clamp(1 - j.speed / 32, 0, 1);
    vent.rotation.x = 1.434 * hover * clamp((j.rpm - 0.22) * 4, 0, 1);
    jet.visible = heat > 0.01;
    glow(heat * (0.8 + 0.12 * Math.sin(t * 29 + s)));
    if (!jet.visible) return;
    phase.value = t * 33 + s;
    boost.value = j.sport ? 1 : 0;
    power.value = heat;
    // Keep the luminous tip above the runway until the gear has lifted.
    jet.scale.y = Math.min(
      0.82 + j.altitude,
      (0.46 + heat * (j.sport ? 3.12 : 1.26)) *
        (1 + 0.051 * Math.sin(t * 41 + s)),
    );
  };
}
// The two tip vortices condense briefly during a fast bank. They share one
// ribbon shader and fade to zero at cruise or on the approach to the strip.
function wingVapour(out) {
  const speed = { value: 0 },
    turn = { value: 0 };
  const strip = new T.PlaneGeometry(0.126, 1, 1, 16);
  const material = new T.ShaderMaterial({
    uniforms: { speed, turn },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      uniform float speed,turn;
      varying vec2 st;
      void main() {
        st=uv;
        float t=uv.y;
        vec3 p=vec3(position.x*(1.+3.*t)-turn*t*t*.537,.094*t, t*(2.71+speed*2.41));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float speed;
      varying vec2 st;
      void main() {
        float w=st.x*2.-1.;
        float steam=exp(-6.*w*w)*smoothstep(.0,.08,st.y)*(1.-smoothstep(.08,.96,st.y));
        gl_FragColor=vec4(.84,.93,1.,steam*speed*.69);
      }`,
  });
  strip.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 2.52), 2.83);
  const ribbons = sides.map((s) => {
    const m = new T.Mesh(strip, material);
    m.position.set(s * 5.72, 1.79, 3.079);
    out.add(m);
    return m;
  });
  return (j) => {
    speed.value =
      clamp((j.speed - 29) / 25, 0, 1) *
      clamp(Math.abs(j.roll) + 0.29 * (j.speed / j.chassis.top) ** 4, 0, 1);
    turn.value = j.steering;
    for (const m of ribbons) m.visible = speed.value > 0.09;
  };
}
function landingGear(out) {
  const struts = ["L", "R", "F"].map((letter) => {
    const strut = out.getObjectByName("gear" + letter);
    const wheel = out.getObjectByName("tyre" + letter);
    strut.attach(wheel);
    return { strut, wheel, front: letter === "F" };
  });
  return (j, dt) => {
    let fold = clamp((j.altitude - 3) / 6, 0, 1);
    fold = fold * fold * (3 - 2 * fold);
    for (const { strut, wheel, front } of struts) {
      strut.visible = fold < 1;
      strut.rotation.x = fold * (front ? -1.645 : 1.686);
      wheel.rotation.x =
        dt && j.altitude < 0.52
          ? wheel.rotation.x - (dt * j.speed) / (front ? 0.226 : 0.301)
          : 0;
    }
  };
}
function wing(out, s, code) {
  const side = s < 0 ? "L" : "R";
  const flap = out.getObjectByName("foil" + side);
  const rudder = out.getObjectByName("rudder" + side);
  // Both tail surfaces were baked at an angle; rotate about their own rakes.
  const axis = new T.Vector3(s * Math.sin(0.513), Math.cos(0.513), 0);
  const tail = group(out, s * 1.285, 1.679, 0);
  tail.rotation.z = -0.513 * s;
  sign(tail, code, 0.108 * s, 0.762, 4.112, 0.641, 0.147, s * half, "#192339");
  lamp(out, 5.751 * s, 1.704, 2.18, s < 0 ? 0xff4135 : 0x6effc7, 0.534);
  const strobe = lamp(tail, 0, 1.793, 4.682, 0xff6233, 0.761);
  const glow = flash(out, 1.071 * s, 1.314, -1.992, 0xa2faff);
  const surge = flash(out, 3.844 * s, 1.455, 0.423, 0xffcb74);
  const plume = exhaust(out.getObjectByName("vent" + side), s);
  return (j, t) => {
    const wingLoad = clamp(j.roll * 0.317, -0.299, 0.299);
    flap.rotation.x = wingLoad * s - j.pitch * 0.427 + (j.braking ? 0.191 : 0);
    rudder.quaternion.setFromAxisAngle(axis, -j.steering * 0.252);
    strobe.visible = t % 1.311 < 0.162 && j.rpm > 0.17;
    glow(j.power?.flash ?? 0);
    surge(j.power?.specialFlash ?? 0);
    plume(j, t);
  };
}
export function peregrineView(root, far, chassis) {
  const distantGear = root.getObjectByName("distant_gear");
  far.add(distantGear);
  const deck = cockpit(root, "jetDeck", chassis, false);
  const out = group(root);
  for (const part of [...root.children])
    if (part !== out && part.name !== "jetDeck") out.add(part);
  tintCanopy(out.getObjectByName("bubble"), 0.48);
  const pilot = out.getObjectByName("pilot");
  const gear = landingGear(out);
  const vapour = wingVapour(out);
  const wings = sides.map((s) => wing(out, s, chassis.code));
  return {
    contactPatch: [],
    far(j) {
      distantGear.visible = j.altitude < 6;
    },
    draw(j, t, dt, p, exterior) {
      const inside = p?.ride === j && !exterior;
      out.visible = !inside;
      deck(j, t, p, inside);
      if (inside) return;
      pilot.rotation.y = 0.291 * j.steering;
      pilot.rotation.x = 0.381 * j.pitch;
      gear(j, dt);
      vapour(j);
      for (const update of wings) update(j, t);
    },
  };
}
