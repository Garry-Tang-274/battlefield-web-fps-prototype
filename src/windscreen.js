import { maps, rainfall } from "./art.js?rev=20261226-r1";

const T = window.THREE;
// [half width, bottom y, bottom z, top y, top z] in the cockpit's local
// coordinates. Petrel uses the airframe origin, the other cabs use the eye.
const panes = {
  atlas: [1.004, -0.311, -1.102, 0.511, -0.81],
  bison: [0.884, -0.307, -1.106, 0.302, -0.817],
  ray: [0.857, -0.312, -1.105, 0.405, -0.81],
  osprey: [0.966, -0.318, -1.137, 0.591, -0.832],
  petrel: [0.803, 1.198, -2.115, 2.166, -1.648],
  commandDeck: [1.116, -0.338, -1.066, 0.489, -0.764],
  flightDeck: [0.904, -0.348, -1.066, 0.664, -0.764],
  scopeDeck: [1.02, -0.407, -1.066, 0.536, -0.764],
  jetDeck: [1.06, -0.384, -1.048, 0.731, -0.622],
};

// Droplets stay on the inclined glass, never the screen. Both blade passes
// are analytic: the elapsed time since the last pass controls re-wetting.
const glass = `
  uniform sampler2D beads;
  uniform float t,wet;
  uniform vec2 span;
  varying vec2 local;
  void main(){
    vec2 pos=vec2(local.x*2.-1.,local.y)*span;
    vec2 q=vec2(abs(pos.x)-span.x*.5,pos.y-.018);
    float r=length(q), blade=span.x*.476;
    float angle=atan(q.x,q.y);
    float phase=t*3.31;
    float arc=1.394*cos(phase);
    float crossTime=acos(clamp(angle/1.394,-1.,1.));
    float age=min(mod(phase-crossTime,6.2831853),mod(phase+crossTime,6.2831853));
    float area=smoothstep(.069,.084,r)*(1.-smoothstep(blade-.009,blade+.007,r));
    area*=1.-smoothstep(1.36,1.42,abs(angle));
    float water=1.-area*(1.-smoothstep(.02,2.34,age))*.93;
    vec3 drop=texture2D(beads,pos*.91).rgb;
    vec3 trickle=texture2D(beads,pos*vec2(.786,.474)+vec2(.236,.116*t)).rgb;
    vec3 shape=drop.b>trickle.b*.45?drop:trickle;
    float glint=dot(shape.rg-.5,vec2(.716,1.));
    vec3 colour=mix(vec3(.059,.126,.157),vec3(.796,.972,1.),smoothstep(-.16,.141,glint));
    float alpha=max(drop.b,trickle.b*.45)*(.27+abs(glint)*.36)*water;
    float dist=abs(angle-arc)*r;
    float width=mix(.0045,.008,smoothstep(.117,.128,r));
    float metal=1.-smoothstep(width-.002,width+.001,dist);
    metal*=smoothstep(-.002,.014,r)*(1.-smoothstep(blade-.002,blade+.003,r));
    float clip=length(vec2(dist,r-blade*.586));
    metal=max(metal,1.-smoothstep(.013,.016,clip));
    colour=mix(colour,vec3(.043,.056,.057)+.264*smoothstep(.002,width+.001,dist),metal);
    alpha=max(alpha,metal);
    alpha*=1.-smoothstep(.984,1.,abs(pos.x)/span.x+.122*local.y);
    gl_FragColor=vec4(colour,wet*alpha);
  }
`;

// The arch has no wiper. Forward speed carries fine beads up the bubble;
// the centre stays clearer than the thick curved frame at the edges.
const bubble = `
  uniform sampler2D beads;
  uniform float t,wet;
  uniform vec2 span;
  varying vec2 local;
  void main(){
    vec2 p=vec2(local.x*2.-1.,local.y)*span;
    p.x*=1.1-.239*p.y;
    vec3 drop=texture2D(beads,p*vec2(1.04,.635)-vec2(0.,t)).rgb;
    float alpha=wet*drop.b*(.17+abs(p.x)*.37);
    float edge=length(vec2(local.x*2.-1.,(local.y-.19)*1.26));
    float glint=dot(drop.rg-.5,vec2(.68,1.));
    vec3 colour=mix(vec3(.046,.13,.17),vec3(.79,.92,1.),smoothstep(-.16,.12,glint));
    gl_FragColor=vec4(colour,alpha*(1.-smoothstep(.907,1.,edge)));
  }
`;

const cabinMaterials = new WeakMap();
function shelter(m) {
  if (!m.isMesh || !m.material.normalMap) return;
  const original = m.material;
  if (!cabinMaterials.has(original)) {
    // The outer body and control surfaces may share one GLB material. The
    // dash keeps its wear pattern, but raindrops stay outside the cabin.
    const dry = original.clone();
    dry.customProgramCacheKey = original.customProgramCacheKey;
    dry.onBeforeCompile = (shader) => {
      original.onBeforeCompile(shader);
      shader.uniforms.rainfall = { value: 0 };
    };
    cabinMaterials.set(original, dry);
  }
  m.material = cabinMaterials.get(original);
}
export function windscreen(parent, key) {
  parent.traverse(shelter);
  const [w, low, front, high, back] = panes[key];
  const h = Math.hypot(high - low, back - front);
  const clock = { value: 0 };
  const jet = key === "jetDeck";
  const pane = new T.Mesh(
    new T.PlaneGeometry(w * 2, h),
    new T.ShaderMaterial({
      uniforms: {
        beads: { value: maps.get("droplets") },
        t: clock,
        wet: rainfall,
        span: { value: new T.Vector2(w, h) },
      },
      vertexShader: `
      varying vec2 local;
      void main(){
        local=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: jet ? bubble : glass,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  pane.position.set(0, (low + high) / 2, (front + back) / 2);
  pane.rotation.x = Math.atan2(back - front, high - low);
  pane.renderOrder = 6;
  pane.visible = false;
  parent.add(pane);
  let last = 0;
  return (t, speed = 0) => {
    pane.visible = rainfall.value > 0.002;
    clock.value = jet
      ? (clock.value +
          Math.max(0, Math.min(0.1, t - last)) * (speed * 0.016 - 0.09)) %
        1
      : t;
    last = t;
  };
}
