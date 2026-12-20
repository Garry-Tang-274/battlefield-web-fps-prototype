// Each particle keeps a world-space pose. Pack after the camera has settled,
// not per simulation tick. One alpha-sorted dust pass, two additive passes
// (fire and highlights), including the trails of simultaneous salvos.
const T = window.THREE;
export function spriteState() {
  return {
    position: new T.Vector3(),
    scale: new T.Vector3(),
    visible: false,
    material: { color: new T.Color(), opacity: 0, rotation: 0 },
  };
}
export function billboardPass(scene, map, add, ...pools) {
  const capacity = pools.reduce((sum, p) => sum + p.list.length, 0);
  const quad = new T.PlaneGeometry(1, 1),
    g = new T.InstancedBufferGeometry();
  g.setIndex(quad.index);
  g.setAttribute("position", quad.attributes.position);
  g.setAttribute("uv", quad.attributes.uv);
  function attribute(name, n) {
    const attr = new T.InstancedBufferAttribute(
      new Float32Array(capacity * n),
      n,
    );
    g.setAttribute(name, attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const center = attribute("centerPoint", 3),
    style = attribute("sheet", 3),
    color = attribute("shade", 4);
  const uniforms = { image: { value: map }, haze: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
      uniform float haze;
      attribute vec3 centerPoint,sheet;
      attribute vec4 shade;
      varying vec4 tint;
      varying vec2 tex;
      void main(){
        vec4 v=viewMatrix*vec4(centerPoint,1.);
        float s=sin(sheet.z),c=cos(sheet.z);
        v.xy+=mat2(c,s,-s,c)*(position.xy*sheet.xy);
        float d=-v.z;
        float fog=haze*d;
        tint=vec4(shade.rgb,shade.a*exp(-fog*fog)*smoothstep(.035,.21+.15*sheet.x,d));
        gl_Position=projectionMatrix*v;
        tex=uv;
      }`,
    fragmentShader: `
      uniform sampler2D image;
      varying vec4 tint;
      varying vec2 tex;
      void main(){
        gl_FragColor=texture2D(image,tex)*tint;
        #include <encodings_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  g.instanceCount = 0;
  mesh.renderOrder = add ? 4 : 2;
  scene.add(mesh);
  const ordered = [],
    forward = new T.Vector3();
  const order = (a, b) => b.depth - a.depth;
  return (camera) => {
    ordered.length = 0;
    if (!camera) {
      g.instanceCount = 0;
      return;
    }
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const eye = forward.dot(camera.position);
    uniforms.haze.value = (scene.fog?.density ?? 0) * (add ? 0.79 : 1.05);
    for (const pool of pools)
      for (const item of pool.list) {
        if (item.life <= 0 || !item.mesh.visible) continue;
        item.depth = forward.dot(item.mesh.position) - eye;
        if (item.depth > 0.03) ordered.push(item);
      }
    if (!add) ordered.sort(order);
    g.instanceCount = ordered.length;
    if (!g.instanceCount) return;
    for (let i = 0; i < ordered.length; i++) {
      const { position: p, scale: s, material: m } = ordered[i].mesh,
        c = m.color;
      center.setXYZ(i, p.x, p.y, p.z);
      style.setXYZ(i, s.x, s.y, m.rotation);
      color.setXYZW(i, c.r, c.g, c.b, m.opacity);
    }
    center.needsUpdate = style.needsUpdate = color.needsUpdate = true;
  };
}
