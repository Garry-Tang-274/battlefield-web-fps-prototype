import { twilight } from "./daylight.js?rev=20261226-r3";

const T = window.THREE;
const viewport = new T.Vector4();

// A 46 mm conductor is about half a pixel wide at the starting gate, and
// a quarter pixel at the next crossing. Resolve its actual footprint rather
// than letting individual MSAA samples decide whether a whole strand exists.
export const spanMaterial = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  toneMapped: false,
  fog: true,
  uniforms: {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    extent: { value: viewport },
    dusk: twilight,
  },
  vertexShader: `
    #include <common>
    #include <fog_pars_vertex>
    uniform vec4 extent;
    varying vec2 strip, finish;
    void main() {
      vec4 mvPosition=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      float w=gl_Position.w;
      vec3 tangent=mat3(modelViewMatrix)*normal;
      vec2 ray=isPerspectiveMatrix(projectionMatrix)?mvPosition.xy:vec2(0.);
      vec2 dir=tangent.xy*w+ray*tangent.z;
      vec2 perp=vec2(-dir.y,dir.x)*inversesqrt(max(1.e-10,dot(dir,dir)));
      float slope=dot(ray,perp)/max(.01,abs(w));
      float radius=abs(uv.x)*.5*extent.w*projectionMatrix[1][1]*sqrt(1.+min(4.,slope*slope));
      // Keep one filter radius plus the outer AA samples inside the strip.
      // Coordinates are in pixels times clip w, even in the map survey.
      strip=vec2(sign(uv.x)*(radius+1.4*abs(w)),radius);
      gl_Position.xy+=perp*strip.x*2./extent.zw;
      finish=vec2(perp.y,uv.y);
      #include <fog_vertex>
    }`,
  fragmentShader: `
    #include <fog_pars_fragment>
    uniform float dusk;
    varying vec2 strip, finish;
    // Integral of a one-pixel tent. Both edges matter below a pixel:
    // as the wire crosses two rows its contrast is shared, not doubled.
    float weight(float x) {
      float a=max(0.,1.-abs(x));
      return sign(x)*(.5-.5*a*a);
    }
    void main() {
      vec2 p=strip*gl_FragCoord.w;
      float alpha=weight(p.x+p.y)-weight(p.x-p.y);
      float s=clamp(p.x/max(.5,p.y),-1.,1.);
      float rim=smoothstep(.45,2.,p.y)*(.34*s*finish.x-.19*s*s);
      vec3 coat=mix(vec3(.077,.092,.107),vec3(.235,.248,.252),finish.y);
      gl_FragColor=vec4(coat*(1.+rim-.28*dusk),alpha);
      #include <fog_fragment>
    }`,
});

// Called for a standalone strand and again for the one merged island draw.
export function prepareSpan(mesh) {
  mesh.renderOrder = -2; // Behind airborne smoke and lamp halos.
  mesh.onBeforeRender = (renderer) => renderer.getCurrentViewport(viewport);
}

function centerline(points) {
  const [a, mid, b] = points.map((p) => new T.Vector3(...p));
  if (!b) return [a, mid]; // A taut stay runs directly between supports.
  // A shallow hanging cable is nearly parabolic. Pass through the authored
  // sag point at half span, without flattening the curve at the insulators.
  mid.multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(b, -0.5);
  return new T.QuadraticBezierCurve3(a, mid, b).getPoints(32);
}

export function span(parent, points, radius, steel = false) {
  const line = centerline(points);
  const vertices = [],
    tangents = [],
    uv = [],
    index = [];
  const t = new T.Vector3();
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    t.subVectors(line[i + 1] ?? p, line[i - 1] ?? p).normalize();
    for (const side of [-1, 1]) {
      vertices.push(p.x, p.y, p.z);
      tangents.push(t.x, t.y, t.z);
      uv.push(side * radius, Number(steel));
    }
    const j = 2 * i;
    if (j) index.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  // Carry tangents in the normal slot so the existing static merge bakes
  // the parent rotation once, including the cranes on the outer shoreline.
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(tangents, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new T.Mesh(geometry, spanMaterial);
  prepareSpan(mesh);
  parent.add(mesh);
  return mesh;
}
