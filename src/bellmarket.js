// Bellmarket: the two vehicle crossings are exposed. The market, tea
// houses and courtyards on either side form the infantry route.
import { box } from "./core.js?rev=20261229-r4";
import { group, lamp } from "./scenery.js?rev=20261229-r4";
import { span } from "./line-span.js?rev=20261229-r4";
import { srgb, rainfall } from "./art.js?rev=20261229-r4";
import { bellTower, towerParts } from "./bellmarket-skyline.js?rev=20261229-r4";
import {
  block,
  stand,
  infill,
  wall,
  counter,
} from "./bellmarket-blocks.js?rev=20261229-r4";
import {
  CLOCK,
  shops,
  rangeSide,
  streetCover,
  streetPlan,
} from "./bellmarket-plan.js?rev=20261229-r4";

const T = window.THREE;
const cloth = [0xd94834, 0xfac55c, 0x257c8a, 0xf7dfac, 0x43816e];

// One cloth draw for the whole quarter. The loose tip bends in the wind,
// but both top corners stay attached to the quadratic wire in world space.
function garlands(root) {
  const points = [],
    colors = [],
    folds = [];
  function cord(x0, z0, x1, z1, h, sag) {
    const middle = [(x0 + x1) / 2, h - sag, (z0 + z1) / 2];
    span(root, [[x0, h, z0], middle, [x1, h, z1]], 0.021);
    const count = Math.floor(Math.hypot(x1 - x0, z1 - z0) / 1.1);
    function along(t) {
      return [
        x0 + (x1 - x0) * t,
        h - 4 * t * (1 - t) * sag,
        z0 + (z1 - z0) * t,
      ];
    }
    for (let i = 1; i < count; i++) {
      const a = along((i - 0.353) / count),
        b = along((i + 0.353) / count),
        c = along(i / count);
      if (i % 5 === 0) {
        lamp(root, c[0], c[1] - 0.092, c[2], 0xffcf82, 0.449);
        continue;
      }
      const tint = srgb(cloth[(i + count) % cloth.length]);
      const length = 0.62 + 0.17 * Math.sin(i * 7);
      for (const [p, drop, tone] of [
        [b, 0, 0.96],
        [a, 0, 1],
        [c, length, 0.78],
      ]) {
        points.push(p[0], p[1] - drop, p[2]);
        colors.push(tint.r * tone, tint.g * tone, tint.b * tone);
        folds.push(drop);
      }
    }
  }
  cord(-11, 43, 10, 41, 7.27, 1.03);
  cord(-10, 37, 10, 38, 6.6, 0.83);
  cord(-10, 24, 10, 19, 7.36, 1.1);
  cord(-10, 13, 10, 14, 6.82, 1.13);
  cord(-11, 4, 10, 1, 7.1, 0.88);
  cord(-11, -2, 10, -3, 6.8, 1.18);
  cord(-18, -5, -15, -21, 7.09, 1.2);
  cord(11, -4, 13, -21, 7.5, 1.2);
  cord(-10, -26, 10, -22, 6.94, 0.95);
  cord(-10, -31, 10, -31, 7.08, 1.12);
  cord(-9, -50, 10, -51, 6.52, 0.92);
  cord(-42, 28, -22, 36, 6.7, 1);
  cord(-40, 22, -22, 17, 7.28, 1.42);
  cord(-41, 15, -23, 12, 6.45, 0.84);
  cord(22, -25, 39, -29, 6.71, 1.02);
  cord(23, -32, 39, -32, 7.2, 1.2);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("loose", new T.Float32BufferAttribute(folds, 1));
  geo.computeVertexNormals();
  const clock = { value: 0 };
  const fabric = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  fabric.onBeforeCompile = (s) => {
    s.uniforms.gust = clock;
    s.uniforms.squall = rainfall;
    s.vertexShader =
      "attribute float loose;uniform float gust,squall;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float phase=dot(position.xz,vec2(.631,.297))-gust*(3.42+1.82*squall);
      float k=.32+.31*sin(phase)+.14*sin(1.87*phase)+.19*squall;
      transformed+=loose*vec3(.82*k,.42*k*k,.37*k+.14*cos(phase));`,
      );
  };
  const flags = new T.Mesh(geo, fabric);
  flags.userData.dynamic = true;
  flags.receiveShadow = true;
  root.add(flags);
  return (time) => {
    clock.value = time;
  };
}
export function bellmarket(kit) {
  const { root, solid, panel } = kit;
  bellTower(group(root, CLOCK.x, 0, CLOCK.z));
  const interiors = streetPlan(
    {
      solid,
      wall: (...p) => wall(root, ...p),
      panel: (item) => panel(item, infill),
      counter: (...p) => counter(root, ...p),
      stall: (...p) => stand(root, ...p),
    },
    towerParts,
  );
  for (const shop of shops) block(root, shop);
  streetCover(kit);
  // The pavement stops at the canal and the hardstand. Suppress vegetation
  // in the streets, leaving the palm line around the outer edge intact.
  const exclusions = [
    box(2, -5, 114, 5, 117),
    box(0, -12, 202, 5, 10.8),
    box(0, 0, 13.2, 5, 172),
    box(21, 62, 16, 5, 16),
    box(12, 94, 14, 5, 14),
    box(-28, -114, 13, 5, 15),
    box(-41, 73, 9, 5, 10),
  ];
  kit.pads.push({ ...exclusions[0], surface: "slab" });
  return {
    interiors,
    exclusions,
    rangeSide,
    pavedDistrict: true,
    chime: { ...CLOCK, y: 23 },
    update: garlands(root),
  };
}
