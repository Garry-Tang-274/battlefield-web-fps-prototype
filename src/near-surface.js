// Foreground-only treatment. A palm-width tile carries brushed metal,
// leather pores and a two-over-two twill. Generate mipmaps once so tiny
// threads fade out with distance instead of crawling when the player moves.
import { rng } from "./core.js?rev=20261226-r1";

const T = window.THREE;

function grainTile() {
  const n = 256;
  const bytes = new Uint8Array(n * n * 4),
    rand = rng(107465);
  for (let y = 0; y < n; y++) {
    const cut = rand() * 0.69;
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const warp = ((x >> 3) + (y >> 3)) % 4 < 2;
      const strand = Math.sin(((((warp ? x : y) % 8) + 0.5) * Math.PI) / 8);
      const cross = Math.sin(((((warp ? y : x) % 8) + 0.5) * Math.PI) / 8);
      bytes[i] = rand() * 255;
      bytes[i + 1] = rand() * 255;
      bytes[i + 2] = (strand * (0.64 + 0.27 * cross) + rand() * 0.09) * 255;
      bytes[i + 3] = (cut + rand() * 0.31) * 255;
    }
  }
  const texture = new T.DataTexture(bytes, n, n);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}

// Original UV tiles per metre, relief, brushed highlights, thread sheen.
const recipes = {
  alloy: [3.9, 0.045, 0.84, 0],
  paint: [2.5, 0.069, 0.21, 0],
  polymer: [5.3, 0.117, 0.06, 0],
  rubber: [4.8, 0.16, 0, 0],
  canvas: [7.4, 0.102, 0, 0.8],
  camo: [2.35, 0.112, 0, 1],
};

function layer(source, grain, palm, grip) {
  const mat = source.clone();
  const [tile, relief, brush, cloth] = recipes[source.name];
  const weave = { value: new T.Vector4(10 / tile, relief, brush, cloth) };
  // Keep soot in the seams, but do not bake a layer of bright dust
  // into every dark glove, blackened receiver and painted surface.
  mat.envMapIntensity = cloth ? 0.56 : source.name === "alloy" ? 1.14 : 1;
  mat.normalScale.multiplyScalar(cloth ? 0.84 : 1.19);
  mat.roughness =
    { alloy: 0.407, polymer: 0.69, rubber: 0.79, paint: 0.568 }[source.name] ||
    mat.roughness;
  mat.onBeforeCompile = (s) => {
    source.onBeforeCompile(s);
    Object.assign(s.uniforms, { grain, weave, palm, grip });
    s.fragmentShader =
      `
      uniform sampler2D grain;
      uniform vec4 weave;
      uniform vec3 palm,grip;
    ` +
      s.fragmentShader
        .replace(
          "#include <alphamap_fragment>",
          `
        #include <alphamap_fragment>
        vec4 pores=texture2D(grain,vUv*weave.x);
        float brush=pores.a-.5;
        float twill=pores.b-.59;
        float grit=(pores.r+pores.g-1.)*.42;
        float fibre=mix(grit,brush,weave.z);
        fibre=mix(fibre,twill,weave.w);
        diffuseColor.rgb*=1.+fibre*(.29+.37*weave.w);
      `,
        )
        .replace(
          "vec3 tangentN=",
          `
        vec2 relief=pores.rg*2.-1.;
        relief.y+=brush*weave.z*2.1;
        relief+=vec2(1.,-.85)*twill*weave.w;
        xy+=relief*weave.y*(1.-beads.b);
        vec3 tangentN=`,
        )
        .replace(
          "#include <lights_physical_fragment>",
          `
        // Water beads on hard surfaces, soaks into the field jacket.
        roughnessFactor=clamp(roughnessFactor+.135*fibre+.43*beads.b*weave.w,.098,.99);
        metalnessFactor=mix(metalnessFactor,.79,marks.g*scuff);
        #include <lights_physical_fragment>
      `,
        )
        .replace(
          "#include <aomap_fragment>",
          `
        #include <aomap_fragment>
        // Contact occlusion follows both grips, including the off-hand
        // during a magazine change. View space is local to the carrier.
        vec3 toPalm=vViewPosition+palm;
        vec3 toGrip=vViewPosition+grip;
        float d2=min(dot(toPalm,toPalm),dot(toGrip,toGrip));
        float cover=1.-smoothstep(.0015,.013,d2);
        float nv=clamp(dot(normal,geometry.viewDir),0.,1.);
        vec3 up=viewMatrix[1].xyz;
        float skylight=clamp(.48+.52*dot(normal,up),0.,1.);
        vec3 soft=vec3(.72,.83,1.)*pow(1.-nv,3.)*skylight;
        float absorb=1.-cover*.31;
        reflectedLight.indirectDiffuse*=absorb;
        reflectedLight.indirectSpecular*=absorb;
        reflectedLight.directDiffuse*=1.-cover*.19;
        reflectedLight.indirectDiffuse+=soft*weave.w*.044*(1.-rainfall*.78)*absorb;
      `,
        );
    s.uniforms.scuff.value *= source.name === "alloy" ? 0.89 : 0.51;
  };
  mat.customProgramCacheKey = () => source.customProgramCacheKey() + "-close";
  return mat;
}

export function nearSurfaces(root, left, right) {
  const grain = { value: grainTile() };
  const palm = { value: new T.Vector3() },
    grip = { value: new T.Vector3() };
  const copies = new Map();
  root.traverse((mesh) => {
    const source = mesh.material;
    if (!mesh.isMesh || !recipes[source?.name]) return;
    if (!copies.has(source))
      copies.set(source, layer(source, grain, palm, grip));
    mesh.material = copies.get(source);
  });
  function follow(p, hand) {
    p.applyQuaternion(hand.quaternion).add(hand.position);
    p.applyQuaternion(root.quaternion).add(root.position);
  }
  return function updateContacts() {
    follow(palm.value.set(-0.042, -0.031, 0), left);
    follow(grip.value.set(0.019, -0.073, 0.091), right);
  };
}
