// The director sees the entire island at once; never borrow the player's
// cropped index or show troop positions, cover damage or tactical markers.
import { srgb } from "./art.js?rev=20261226-r1";
import { extent } from "./terrain-fields.js?rev=20261226-r1";

const T = window.THREE;

export const fuelSites = [
  [-41, -91],
  [-26, -95],
  [92, -37],
  [91, -52],
  [-92, 15],
  [-91, 32],
  [29, 93],
];

export function relayLand(source, biome, rain) {
  // Reuse the same vertices and lighting normals at 8 m intervals. The
  // independent index never changes with the infantry camera's frustum.
  const g = new T.BufferGeometry();
  for (const key of ["position", "normal", "uv"])
    g.setAttribute(key, source.getAttribute(key));
  const n = source.parameters.widthSegments,
    step = 4;
  const indices = new Uint32Array(6 * (n / step) ** 2);
  for (let z = 0, i = 0; z < n; z += step)
    for (let x = 0; x < n; x += step) {
      const a = z * (n + 1) + x,
        b = a + step * (n + 1);
      indices[i++] = a;
      indices[i++] = b;
      indices[i++] = a + step;
      indices[i++] = b;
      indices[i++] = b + step;
      indices[i++] = a + step;
    }
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.boundingSphere = source.boundingSphere;
  // One read of the existing biome field instead of the infantry material's
  // detailed road wear, contact shadows, ripples and normal maps.
  const land = new T.MeshLambertMaterial({ map: biome });
  land.onBeforeCompile = (s) => {
    s.uniforms.rainfall = rain;
    s.fragmentShader =
      "uniform float rainfall;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `vec4 biome=texture2D(map,vUv);
       vec2 p=(vUv-.5)*vec2(${extent}.,-${extent}.);
       vec3 soil=mix(vec3(.224,.178,.127),vec3(.055,.091,.041),biome.r);
       float lane=min(abs(p.x),abs(abs(p.x)-220.));
       float crossway=min(abs(p.y+12.),abs(abs(p.y)-184.));
       float road=min(max(lane-5.5,abs(p.y)-274.),max(crossway-4.5,abs(p.x)-264.));
       soil=mix(vec3(.084,.078,.069),soil,smoothstep(-.8,.8,road));
       diffuseColor.rgb*=soil*(.56+.63*biome.b+.24*biome.a)*(1.-.21*rainfall);`,
      );
  };
  const relief = new T.Mesh(g, land);
  // Plumes start nine metres above the quay. Keep the tank lids under
  // the fires, without copying all the port's fittings into the feed.
  const tanks = new T.InstancedMesh(
    new T.CylinderGeometry(6.45, 6.45, 9.3, 12),
    new T.MeshLambertMaterial({ color: srgb(0xb8b0a1) }),
    fuelSites.length,
  );
  const matrix = new T.Matrix4();
  fuelSites.forEach(([x, z], i) =>
    tanks.setMatrixAt(i, matrix.makeTranslation(x, 4.65, z)),
  );
  tanks.layers.set(3);
  relief.layers.set(3);
  relief.add(tanks);
  return relief;
}
