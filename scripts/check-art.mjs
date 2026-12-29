import { readFileSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { artFiles, loadout } from "../src/art.js";
import { routes } from "../sortie/routes.js";
import { SORTIES } from "../src/sorties.js";
import { MAPS } from "../src/maps.js";

// These node names are sockets in the game, not cosmetic asset metadata.
const shared = [
  "chest",
  "head",
  "carried",
  ...["L", "R"].flatMap((side) =>
    ["hip", "knee", "boot"].map((part) => part + side),
  ),
];
const close = [...shared, "sleeveL", "sleeveR"];
const joints = {
  patrol: shared,
  operator: close,
  lead: [...close, "sleeveShort"],
  gloves: [
    "grip",
    "support",
    "support_shell",
    "hour",
    "minute",
    "second",
    "terminal",
  ],
  switcher: ["switcher"],
  cistern: ["cistern"],
  scout: ["chassis", "turret", "wheel", "aerial"],
  mako: ["makoFrame", "quadWheel", "bars", "distant_mako"],
  petrel: ["petrelHull", "liftHub", "tailHub", "canopy", "distant_petrel"],
  swift: [
    "swiftFrame",
    "spoked",
    "fork",
    "clutch",
    "cuff",
    "shoulder",
    "distant_swift",
  ],
  bison: [
    "bisonHull",
    "roller",
    "trackLink",
    "bridge",
    "helm",
    "powerGauge",
    "rateGauge",
    "distant_bison",
  ],
  atlas: [
    "atlasBody",
    "haulerWheel",
    "bridge",
    "helm",
    "powerGauge",
    "rateGauge",
    "distant_atlas",
  ],
  ray: [
    "rayHull",
    "airScrew",
    "skirt",
    "vane",
    "bridge",
    "helm",
    "powerGauge",
    "rateGauge",
    "distant_ray",
  ],
  osprey: [
    "ospreyHull",
    "flapL",
    "flapR",
    "tiltPod",
    "sweep",
    "bridge",
    "distant_osprey",
  ],
  coaster: ["kestrel"],
  squall: [
    "squallHull",
    "trackLink",
    "roller",
    "pivot",
    "hoist",
    "ram",
    "battery",
    "sealPlug",
    "guardian",
    "guardTube",
    "spade",
    "commandDeck",
    "distant_squall",
    "distant_pivot",
    "distant_battery",
    "distant_guardTube",
  ],
  bastion: [
    "cradle",
    "citadel",
    "haunch",
    "shank",
    "claw",
    "pincers",
    "wingL",
    "wingR",
    "commandDeck",
    "distant_bastion",
  ],
  marlin: [
    "marlinHull",
    "beachWheel",
    "foilWing",
    "skegL",
    "skegR",
    "carousel",
    "sonar",
    "commandDeck",
    "distant_marlin",
  ],
  orca: [
    "orcaHull",
    "crown",
    "prism",
    "roller",
    "trackLink",
    "commandDeck",
    "distant_orca",
    "distant_crown",
    "distant_prism",
  ],
  kite: [
    "kiteHull",
    "pilot",
    "observer",
    "iris",
    "crystal",
    "upperRotor",
    "lowerRotor",
    "upperSweep",
    "lowerSweep",
    "flightDeck",
    "scopeDeck",
    "distant_kite",
    "distant_rotor",
    "distant_counter",
    "distant_iris",
  ],
  peregrine: [
    "peregrineHull",
    "pilot",
    "bubble",
    "jetDeck",
    ...["L", "R"].flatMap((s) => ["foil", "rudder", "vent"].map((n) => n + s)),
    ...["L", "R", "F"].flatMap((s) => ["gear" + s, "tyre" + s]),
    "distant_peregrine",
    "distant_gear",
  ],
  skylark: ["hull", "port", "starboard"],
  ...Object.fromEntries(
    loadout.map((key) => [
      key,
      [
        "body",
        "shuttle",
        key === "m12" ? "slide" : "cassette",
        ...(key === "s82" ? ["zoomLever"] : []),
      ],
    ]),
  ),
  rift: ["body", "cassette", "orbit"],
};
const paired = new Set(["case", "cargo", "barrier", "basalt", "compressor"]);
const foliage = new Set(["mangrove", "ferns", "brush", "weeds", "tufts"]);
function isWebP(bytes) {
  return (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    bytes.readUInt32LE(4) + 8 === bytes.length
  );
}
function inspectModel(id, bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length, "Truncated GLB");
  const end = 20 + bytes.readUInt32LE(12);
  assert.equal(bytes.toString("ascii", 16, 20), "JSON");
  const doc = JSON.parse(bytes.toString("utf8", 20, end));
  const bin = bytes.subarray(end + 8);
  assert.equal(bytes.readUInt32LE(end), bin.length, "Truncated GLB binary");
  for (const entry of [...doc.buffers, ...(doc.images ?? [])])
    assert.ok(!entry.uri, "External asset in GLB");
  const names = new Set(doc.nodes.map((n) => n.name));
  for (const joint of joints[id] ?? [])
    assert.ok(names.has(joint), "Missing pivot: " + joint);
  const pairs =
    id === "orca"
      ? [
          ["crown", "distant_crown"],
          ["prism", "distant_prism"],
        ]
      : id === "squall"
        ? ["pivot", "battery", "guardTube"].map((k) => [k, "distant_" + k])
        : id === "kite"
          ? [
              ["iris", "distant_iris"],
              ["lowerRotor", "distant_rotor"],
              ["upperRotor", "distant_counter"],
            ]
          : [];
  for (const [near, far] of pairs)
    assert.deepEqual(
      doc.nodes.find((n) => n.name === near).translation,
      doc.nodes.find((n) => n.name === far).translation,
      "Vehicle pivot mismatch: " + far,
    );
  if (joints[id]?.includes("distant_" + id)) {
    const shell = doc.meshes.find((m) => m.name === "distant_" + id + "_mesh");
    assert.ok(shell, "Missing distant vehicle shell");
    assert.ok(
      shell.primitives.length <= 2,
      "Distant vehicle exceeds two draw calls",
    );
    assert.ok(
      shell.primitives.some((p) => doc.materials[p.material]?.name === "paint"),
      "Distant livery surface missing",
    );
  }
  if (paired.has(id))
    assert.ok(names.has("distant_" + id), "Missing distant mesh");
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      for (const attr of [
        "POSITION",
        "NORMAL",
        "TEXCOORD_0",
        ...(joints[id] ? ["COLOR_0"] : []),
      ]) {
        assert.ok(
          doc.accessors[p.attributes[attr]]?.count > 0,
          "Missing " + attr,
        );
      }
    }
  if (!foliage.has(id)) return;
  const masks = doc.materials.filter((m) => m.alphaMode === "MASK");
  assert.ok(masks.length, "Missing cutout material");
  for (const material of masks) {
    const index = material.pbrMetallicRoughness.baseColorTexture.index;
    const tex = doc.textures[index],
      source = tex.extensions?.EXT_texture_webp?.source ?? tex.source;
    const view = doc.bufferViews[doc.images[source].bufferView],
      offset = view.byteOffset ?? 0;
    const data = bin.subarray(offset, offset + view.byteLength);
    // Without alpha the leaves become opaque rectangles. Both extended
    // WebP (VP8X) and lossless WebP (VP8L) expose an alpha flag.
    const type = data.toString("ascii", 12, 16);
    assert.ok(
      isWebP(data) &&
        ((type === "VP8X" && data[20] & 16) ||
          (type === "VP8L" && data[24] & 16)),
      "Missing leaf transparency",
    );
  }
}

export function checkArt(root) {
  const files = [
    ...artFiles(),
    "breakwater.jpg",
    "loadout.webp",
    "sights/hip.jpg",
    "sights/optic.jpg",
    ...Object.keys(MAPS).map((id) => id + ".webp"),
    ...Object.keys(MAPS)
      .filter((id) => id !== "breakwater")
      .map((id) => "briefings/" + id + ".webp"),
    ...Object.keys(SORTIES).map((id) => "sorties/" + id + ".webp"),
    ...routes.map(({ photo }) => "screenshots/" + photo + ".jpg"),
    "radio/dispatch.ogg",
    ...[
      "soundings",
      "beacon",
      "crosscurrent",
      "wake",
      "arrival",
      "adrift",
      "crest",
      "undertow",
    ].map((name) => `music/${name}.ogg`),
  ];
  for (const file of files) {
    try {
      const data = readFileSync(path.join(root, "assets", file));
      if (file.endsWith(".glb"))
        inspectModel(path.basename(file, ".glb"), data);
      else if (file.endsWith(".webp")) assert.ok(isWebP(data), "Damaged WebP");
      else if (file.endsWith(".ogg"))
        assert.ok(
          data.toString("ascii", 0, 4) === "OggS" && data.includes("OpusHead"),
          "Damaged Opus audio",
        );
      else
        assert.ok(
          data.readUInt16BE(0) === 0xffd8 &&
            data.readUInt16BE(data.length - 2) === 0xffd9,
          "Damaged JPEG",
        );
    } catch (err) {
      throw new Error(file + ": " + err.message, { cause: err });
    }
  }
  console.log(
    files.length +
      " battlefield assets: model joints, UVs, vertex colours, cutouts, textures, map and sortie previews, manual stills, music and radio headers OK",
  );
}
