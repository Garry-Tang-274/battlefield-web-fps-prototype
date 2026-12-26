// Original service-bay artwork. Faces on a pegboard, glass, stamped metal
// and printed paper all share one mipmapped sheet and one opaque draw per
// scenery batch. None of this is a live instrument or a tactical contact.
import { canvasMap } from "./art.js?rev=20261226-r3";
import { rng } from "./core.js?rev=20261226-r3";
import { twilight } from "./daylight.js?rev=20261226-r3";

const T = window.THREE;
let stock;
const swatches = {
  tools: [0, 0, 1024, 512],
  meter: [1024, 0, 512, 512],
  reel: [1536, 0, 512, 512],
  pump: [0, 512, 512, 512],
  track: [512, 512, 512, 512],
  rotor: [1024, 512, 512, 512],
  tide: [1536, 512, 512, 512],
  radio: [0, 1024, 512, 256],
  keys: [0, 1280, 512, 256],
  locker: [512, 1024, 256, 512],
  tagged: [768, 1024, 256, 512],
  freight: [1024, 1024, 512, 128],
  service: [1024, 1152, 512, 128],
  caution: [1024, 1280, 512, 128],
  stripe: [1024, 1408, 512, 128],
  log: [1536, 1024, 256, 512],
  isolate: [1792, 1024, 256, 512],
  glass: [0, 1536, 1024, 512],
  sill: [1024, 1536, 1024, 512],
};

const ink = "#1d2929",
  aluminium = "#b8c0b6",
  ash = "#626d67",
  black = "#111919",
  safety = "#d29843",
  red = "#a7462a",
  ivory = "#e5dcc3";

function paint(c) {
  const r = rng(3977);
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function rule(color, width, ...coords) {
    c.beginPath();
    for (let i = 0; i < coords.length; i += 2)
      c.lineTo(coords[i], coords[i + 1]);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function disc(x, y, radius, color, width = 0, from = 0, to = Math.PI * 2) {
    c.beginPath();
    c.arc(x, y, radius, from, to);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function label(text, x, y, size, color = ivory, font = "Arial") {
    c.fillStyle = color;
    c.font = "bold " + size + "px " + font;
    c.fillText(text, x, y);
  }
  function inset(x, y, w, h, color) {
    rect(x, y + 3, w, h, aluminumEdge);
    rect(x, y - 3, w, h + 3, black);
    rect(x + 2, y + 1, w - 4, h - 3, color);
  }
  const aluminumEdge = "#c7cfc047";
  function screw(x, y, radius = 5) {
    disc(x, y + 2, radius + 2, "#131a1bbc");
    disc(x, y, radius, aluminium);
    rule("#434b49", 2, x - radius, y, x + radius, y);
  }
  function fan(x, y, rad, fin) {
    disc(x, y + rad * 0.18, rad + 3, "#071114ab");
    disc(x, y, rad, black);
    disc(x, y, rad * 0.79, ash);
    disc(x, y, rad * 0.72, ink);
    rule(fin, 3, x, y - rad * 0.95, x, y - rad * 0.34);
  }
  function arcMeter(x, y, title, needle) {
    disc(x, y + 5, 106, "#1e241fa1");
    disc(x, y, 106, ash);
    disc(x, y, 101, black);
    disc(x, y, 90, "#b7b698");
    disc(x, y + 4, 86, ivory);
    disc(x, y, 78, red, 11, -0.61, 0.42);
    for (let j = 0; j <= 40; j++) {
      const a = ((j / 40) * 1.32 - 1.16) * Math.PI;
      const major = j % 5 === 0;
      const ca = Math.cos(a),
        sa = Math.sin(a),
        d = major ? 60 : 66;
      rule(
        ink,
        major ? 3 : 1.25,
        x + 76 * ca,
        y + 76 * sa,
        x + d * ca,
        y + d * sa,
      );
      if (major) label(j / 5, x + 47 * ca - 4, y + 47 * sa + 5, 13, ink);
    }
    label(title, x - 19, y + 42, 17, ink);
    rule(red, 4, x, y, x + 69 * Math.cos(needle), y + 69 * Math.sin(needle));
    disc(x, y, 8, black);
    disc(x, y, 86, "#ffffff73", 4, 3.34, 5.17);
  }
  function ledger(w, h, code) {
    rect(0, 0, w, h, "#c7c3a7");
    rect(0, 0, w, 0.16 * h, ink);
    label(code, 15, 0.117 * h, w * 0.091, ivory);
    for (let i = 0; i < 17; i++) {
      const y = Math.floor(h * (0.24 + 0.042 * i));
      rect(13, y, w - 26, 1.7, "#313a388a");
      rect(38, y - 10, 30 + 92 * r(), 4, "#202b298f");
      rect(38, y - 5, 11 + 78 * r(), 2, "#2a2a278f");
      if (r() < 0.72) rule("#263d54", 2, 12, y - 7, 21, y - 4, 33, y - 16);
    }
    c.save();
    c.translate(w * 0.73, h * 0.75);
    c.rotate(-0.19);
    c.strokeStyle = red;
    c.lineWidth = 3;
    c.strokeRect(-50, -20, 91, 33);
    label("CHECK", -41, 4, 20, red);
    c.restore();
    rect(w * 0.3, -2, w * 0.37, 27, "#967b4eba");
  }
  function plate(name, color, draw) {
    const [x, y, w, h] = swatches[name];
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    rect(0, 0, w, h, color);
    draw(w, h);
    c.restore();
  }

  plate("tools", "#49514a", () => {
    for (let x = 15; x < 1024; x += 16)
      for (let y = 17; y < 512; y += 16) {
        disc(x, y + 1, 3, ash);
        disc(x, y, 2.5, black);
      }
    rect(0, 0, 1024, 52, ink);
    rect(0, 52, 1024, 6, safety);
    label("SERVICE    /    METRIC", 24, 37, 28);
    label("KIT   4B", 871, 37, 27, safety);
    // Open-ended spanners with ring ends, scaled to the stamped size.
    for (let i = 0; i < 8; i++) {
      const x = 58 + 61 * i,
        s = 1 - i * 0.058;
      label(24 - i * 2, x - 11, 97, 18, ivory);
      if (i === 3) continue;
      for (const shadow of [true, false]) {
        c.save();
        c.translate(x + (shadow ? 5 : 0), 123 + (shadow ? 6 : 0));
        c.scale(s, s);
        const metal = shadow ? black : aluminium;
        disc(0, 20, 21, metal, 12, -0.64, 4.07);
        rect(-9, 39, 18, 235, metal);
        rect(-6, 57, 8, 194, shadow ? black : ash);
        disc(0, 284, 16, metal, 11);
        c.restore();
      }
      screw(x, 136, 5);
    }
    for (let i = 0; i < 5; i++) {
      const x = 550 + 42 * i;
      rect(x - 14, 104, 34, 228, "#10191396");
      rect(x - 4, 203, 8, 115 + i * 13, aluminium);
      rect(x - 15, 100, 30, 99, black);
      rect(x - 13, 106, 26, 67, i < 3 ? red : safety);
      rect(x - 10, 104, 4, 69, "#fff0d269");
      rect(x - 18, 189, 36, 19, ash);
    }
    disc(883, 217, 109, ink);
    for (let j = 0; j < 5; j++) {
      disc(883, 217, 98 - 16 * j, black, 12);
      disc(883, 217, 100 - 16 * j, ash, 3, 3.5, 5.9);
    }
    rect(867, 104, 27, 98, safety);
    rule(black, 13, 978, 200, 975, 351, 936, 370);
    rect(918, 362, 31, 31, safety);
    rect(15, 427, 992, 61, ink);
    for (let i = 0; i < 32; i++) {
      const x = 47 + 30 * i;
      rect(x, 409 + (i % 5), 16, 33, aluminium);
      rect(x + 3, 407, 9, 21, ash);
      label(i + 1, x, 466, 11);
    }
    rect(15, 434, 992, 11, ash);
  });
  plate("meter", "#838d7e", () => {
    inset(24, 29, 464, 57, ink);
    label("HYDRAULIC   /   TEST", 52, 69, 31);
    arcMeter(137, 211, "BAR", -1.37);
    arcMeter(376, 211, "MPa", -2.46);
    inset(31, 345, 450, 130, "#363e39");
    for (let i = 0; i < 4; i++) {
      const u = 90 + i * 112;
      fan(u, 395, 30, i === 3 ? red : ivory);
      label(["FEED", "BYPASS", "TRIM", "DRAIN"][i], u - 31, 455, 15);
    }
    for (const x of [15, 497]) for (const y of [16, 493]) screw(x, y);
  });
  plate("reel", "#803325", () => {
    inset(19, 19, 474, 474, "#572e27");
    disc(260, 272, 210, "#291f1a");
    for (let i = 0; i < 6; i++) {
      const d = 181 - i * 22;
      disc(249, 249, d, "#1b1513", 25);
      disc(249, 249, d, "#ab4228", 19);
      disc(249, 249, d - 5, "#e5894b", 3, 2.68, 5.93);
    }
    disc(249, 249, 72, black);
    disc(249, 249, 63, "#853122");
    disc(249, 249, 26, aluminium);
    for (const x of [23, 490]) for (const y of [22, 490]) screw(x, y, 8);
    rule(ink, 28, 433, 242, 440, 414, 389, 448, 238, 448);
    rect(226, 425, 84, 43, safety);
    rect(151, 434, 93, 29, aluminium);
    rect(75, 431, 89, 35, ash);
  });
  const plans = {
    pump: ["PUMP   /   60 Hz", "FEED     A2", "#244541"],
    track: ["YARD   /   WEST", "SIDING     04", "#374346"],
    rotor: ["ROTOR   /   ASSEMBLY", "DWG.  278", "#203746"],
    tide: ["COASTAL   /   TIDES", "CH.   16", "#244047"],
  };
  for (const [key, [title, serial, color]] of Object.entries(plans)) {
    plate(key, color, () => {
      for (let i = 23; i < 502; i += 17) {
        rect(i, 72, 1, 376, "#b4ccbb4f");
        rect(18, i, 473, 1, "#b4ccbb36");
      }
      rect(0, 0, 512, 66, ink);
      rect(0, 59, 512, 7, safety);
      rect(0, 448, 512, 64, ink);
      label(title, 23, 44, 31);
      label(serial, 24, 489, 23, safety);
      if (key === "rotor") {
        for (const radius of [39, 52, 150, 164])
          disc(211, 258, radius, aluminium, 2);
        for (let i = 0; i < 3; i++) {
          c.save();
          c.translate(211, 258);
          c.rotate((i * 2 * Math.PI) / 3 + 0.28);
          rule(
            ivory,
            3,
            -6,
            24,
            -21,
            62,
            -6,
            156,
            6,
            161,
            9,
            62,
            6,
            24,
            -6,
            24,
          );
          rect(-15, 57, 27, 9, safety);
          disc(0, 0, 23, ivory, 3);
          c.restore();
        }
        rule(safety, 2, 16, 258, 398, 258, 398, 117, 481, 117);
        rule(ivory, 2, 211, 82, 211, 432);
      } else if (key === "tide") {
        for (let i = 0; i < 5; i++) {
          const x = 42 + 82 * i;
          rule(aluminium, 2, x, 114, x, 409);
          label("0" + i, x + 4, 414, 13);
        }
        for (const j of [0, 1, 2]) {
          const pts = [];
          for (let i = 0; i < 159; i++)
            pts.push(
              27 + i * 2.3,
              246 +
                Math.sin(i * 0.092 + j * 0.86) * (73 + j * 29) +
                Math.cos(i * 0.041) * 22,
            );
          rule([aluminium, safety, ivory][j], j + 2, ...pts);
        }
        for (let i = 0; i < 15; i++)
          rect(36 + i * 23, 114, 11, 12 + 20 * r(), "#77a9ad99");
      } else {
        for (let i = 0; i < 5; i++) {
          const y = 139 + i * 58;
          if (key === "track") {
            rule(
              i === 2 ? safety : aluminium,
              5,
              23,
              255,
              55,
              255,
              134,
              y,
              301,
              y,
              370,
              255,
              395,
              255,
            );
            for (let j = 0; j <= i; j++)
              rect(144 + j * 29, y - 9, 23, 17, ivory);
          } else {
            rule(ivory, 3, 80, y, 363, y);
            for (const x of [151, 273]) {
              disc(x, y, 18, ink);
              disc(x, y, 17, aluminium, 3);
              rule(
                i === 1 ? red : safety,
                3,
                x - 11,
                y - 8,
                x + 8,
                y,
                x - 11,
                y + 8,
              );
            }
            rule(safety, 4, 80, 98, 80, 402, 363, 402, 363, 139);
          }
        }
      }
      for (let i = 0; i < 10; i++) {
        const h = 153 + i * 26;
        rect(405, h, 7, 7, i % 4 ? ivory : safety);
        rect(417, h, 22 + r() * 47, 3, ivory);
        rect(417, h + 7, 19 + r() * 41, 2, aluminium);
      }
      for (let i = 0; i < 3; i++)
        rect(255, 460 + 10 * i, 141 + 81 * r(), 4, ash);
      for (const x of [10, 502]) for (const y of [12, 500]) screw(x, y);
    });
  }

  plate("radio", "#3a4746", () => {
    for (const x of [12, 500]) for (const y of [11, 244]) screw(x, y);
    inset(25, 30, 259, 100, "#112b29");
    label("156.800", 41, 92, 53, "#c5ffce", "monospace");
    label("CH   16     /     VHF", 42, 116, 17, "#93dbab", "monospace");
    label("RX", 246, 58, 17, "#feb86f");
    for (let j = 0; j < 7; j++) inset(312, 33 + 14 * j, 160, 8, black);
    for (let i = 0; i < 5; i++) {
      const x = 76 + i * 89;
      fan(x, 177, 29, i === 0 ? safety : ivory);
      label(["VOL", "ATT", "BAND", "RF", "SQL"][i], x - 20, 236, 15, aluminium);
    }
  });
  plate("keys", "#282d2c", () => {
    const rows = ["1234567890-+", "QWERTYUIOP[]", "ASDFGHJKL;'", "ZXCVBNM,.?"];
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        const x = 21 + j * 6 + i * 32,
          y = 19 + j * 44;
        inset(x, y, 30, 37, "#404946");
        label(rows[j][i], x + 6, y + 25, 13, ivory);
      }
    inset(86, 196, 263, 36, ink);
    for (let j = 0; j < 5; j++)
      for (const x of [420, 454])
        inset(x, 19 + j * 44, 31, 37, j ? ash : safety);
  });
  for (const key of ["locker", "tagged"]) {
    plate(key, key === "locker" ? "#526667" : "#5d6c64", () => {
      inset(9, 8, 238, 499, key === "locker" ? "#647676" : "#727a6d");
      for (const y of [39, 415])
        for (let j = 0; j < 5; j++) inset(32, y + 14 * j, 192, 9, ink);
      rect(54, 124, 149, 29, black);
      rect(61, 129, 134, 18, ivory);
      label(key === "locker" ? "Q   /  07" : "TOOLS", 87, 143, 14, ink);
      inset(23, 203, 39, 95, ink);
      if (key === "tagged") {
        c.translate(103, 175);
        c.rotate(0.1);
        c.scale(0.36, 0.37);
        ledger(256, 512, "SIGN OUT");
      }
    });
  }
  for (const key of ["service", "freight"])
    plate(key, key === "service" ? "#315354" : "#944a26", () => {
      label(key === "service" ? "SV  /  03" : "F   /   02", 24, 83, 52);
      rect(253, 17, 232, 92, ivory);
      for (let x = 267; x < 464; x += 3 + r() * 8)
        rect(x, 28, 1 + r() * 5, 51, ink);
      label("281604   /   102", 279, 99, 17, ink, "monospace");
    });
  plate("caution", safety, () => {
    label("CAUTION", 30, 85, 54, ink);
    rect(297, 14, 196, 98, ink);
    label("KEEP", 317, 57, 33);
    label("CLEAR", 317, 94, 33);
  });
  plate("stripe", ink, () => {
    for (let i = -1; i < 7; i++) rule(safety, 39, i * 97, 138, i * 97 + 87, -8);
  });
  plate("log", ivory, (w, h) => ledger(w, h, "INSPECTION"));
  plate("isolate", "#aca892", () => {
    inset(17, 29, 222, 89, red);
    label("ISOLATE", 32, 87, 41);
    inset(27, 151, 202, 197, ink);
    disc(128, 246, 89, safety);
    disc(128, 246, 66, red);
    rule(black, 37, 88, 282, 166, 208);
    for (let i = 0; i < 7; i++) inset(39, 385 + i * 14, 175, 9, ash);
    for (const x of [17, 239]) for (const y of [14, 497]) screw(x, y);
  });
  plate("glass", "#adbeb5", (w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#758c90");
    sky.addColorStop(0.25, "#d4d8c8");
    sky.addColorStop(0.69, "#adbaad");
    sky.addColorStop(1, "#566869");
    rect(0, 0, w, h, sky);
    for (let i = 0; i < w; i += 9) rect(i, 0, 4, h, "#ecffed2d");
    for (let i = 0; i < w; i += 36) rect(i, 0, 1.8, h, "#232e374c");
    for (let j = 0; j < h; j += 36) rect(0, j, w, 2, "#232e374c");
    for (let i = 0; i < 286; i++) {
      const u = r() * w,
        v = r() * r() * 186;
      rect(u, h - v, 2 + r() * 15, v, "#372f1f20");
    }
  });
  plate("sill", "#415051", (w, h) => {
    for (let i = 0; i < 167; i++) {
      const x = r() * w;
      rect(x, 0, 6 + 24 * r(), 7 + 337 * r() ** 4, "#592e1f38");
      rect(x + 6, 0, 4 + 7 * r(), 6 + 197 * r() ** 3, "#1f191842");
    }
    for (let i = 0; i < 32; i++)
      rect(0, 496 - 6 * i, w, 11, "rgba(25,26,21," + (0.3 - 0.009 * i) + ")");
    for (const x of [14, 60, 511, 965, 1009]) {
      for (const y of [22, 471]) screw(x, y, 7);
      if (x === 511) rect(x, 0, 3, h, "#191e1f5c");
    }
  });
  // A dry brush across all sheets, plus isolated chips and fastener streaks.
  for (let i = 0; i < 17500; i++)
    rect(
      2048 * r(),
      2048 * r(),
      1 + 9 * r() ** 4,
      1 + 4 * r(),
      i % 3 ? "#201a1539" : "#edead349",
    );
  for (let i = 0; i < 1480; i++) {
    const x = 2048 * r(),
      y = 2048 * r();
    rule(
      i % 2 ? "#e5ddc23f" : "#1a201e52",
      0.73,
      x,
      y,
      x + 3 + 22 * r(),
      y - 6 + 9 * r(),
    );
  }
}
function hardware() {
  const map = canvasMap(2048, 2048, paint);
  map.encoding = T.sRGBEncoding;
  const m = new T.MeshStandardMaterial({
    map,
    roughness: 0.68,
    metalness: 0.17,
    envMapIntensity: 0.55,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.dusk = twilight;
    sh.fragmentShader =
      "uniform float dusk;\n" +
      sh.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      // Only the wired glass and radio display transmit their own light.
      vec2 st=vec2(vUv.x,1.-vUv.y);
      if(st.y > .75 && st.x < .5){
        totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.38,1.54,1.61),vec3(.96,.58,.31),dusk);
        diffuseColor.rgb*=.18;
      }else if(st.y>.514 && st.y<.562 && st.x<.14){
        totalEmissiveRadiance+=diffuseColor.rgb*1.16;
      }else totalEmissiveRadiance+=diffuseColor.rgb*.078;`,
      );
  };
  return m;
}

export function labelFace(parent, key, x, y, z, w, h, yaw = 0) {
  stock ??= hardware();
  const [u, v, width, height] = swatches[key];
  const g = new T.PlaneGeometry(w, h),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (u + 4 + (width - 8) * uv.getX(i)) / 2048,
      1 - (v + 4 + (height - 8) * (1 - uv.getY(i))) / 2048,
    );
  const face = new T.Mesh(g, stock);
  face.position.set(x, y, z);
  face.rotation.y = yaw;
  face.receiveShadow = true;
  parent.add(face);
  return face;
}
