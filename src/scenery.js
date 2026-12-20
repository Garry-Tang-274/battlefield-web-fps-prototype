// Reusable architectural kit. Model and collision extents are chosen by world.js.
import { srgb, scan, tile, canvasMap, glowMap } from "./art.js?rev=20261220-r1";
import { rng } from "./core.js?rev=20261220-r1";
import { twilight, portTime, glowInMist } from "./daylight.js?rev=20261220-r1";
import { powerUniforms, powerVertex } from "./line-power.js?rev=20261220-r1";
import { prepareSpan, spanMaterial } from "./line-span.js?rev=20261220-r1";
const T = window.THREE;
const unit = new T.BoxGeometry(1, 1, 1);
const pipe = new T.CylinderGeometry(1, 1, 1, 14);
const up = new T.Vector3(0, 1, 0);
const palette = new Map(),
  solidColours = new WeakSet(),
  kits = new Map(),
  scans = new Map(),
  signs = new Map();
export const sides = [-1, 1],
  half = Math.PI / 2;
export function material(color, metalness = 0.18, roughness = 0.68) {
  if (typeof color !== "number") return color;
  const key = color + "/" + metalness + "/" + roughness;
  if (!palette.has(key)) {
    const coat = new T.MeshStandardMaterial({
      color: srgb(color),
      metalness,
      roughness,
      envMapIntensity: 0.52,
    });
    palette.set(key, coat);
    solidColours.add(coat);
  }
  return palette.get(key);
}

// Light occupied rooms, not a flat emissive tint over every window. Nearby
// panes share a workbench height; the wraparound watchtower has many bays.
export function watchGlass(color = 0x21333c, bays = 1) {
  const key = "watch/" + color + "/" + bays;
  if (palette.has(key)) return palette.get(key);
  const mat = new T.MeshStandardMaterial({
    color: srgb(color),
    metalness: 0.61,
    roughness: 0.25,
    envMapIntensity: 0.58,
  });
  mat.userData.watchGlass = true;
  mat.onBeforeCompile = (s) => {
    s.uniforms.dusk = twilight;
    s.uniforms.bays = { value: bays };
    Object.assign(s.uniforms, powerUniforms);
    const header = "uniform float dusk,bays; varying vec4 pane;\n";
    s.vertexShader =
      header +
      powerVertex +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 base=(modelMatrix*instanceMatrix[3]).xyz;
      #else
        vec3 base=modelMatrix[3].xyz;
      #endif
      pane=vec4(uv.x*bays,uv.y,dot(floor(base.xz),vec2(.137,.251)),linePower(base.xz));
      `,
      );
    s.fragmentShader =
      header +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      if(dusk>.5 && pane.w>0.){
        float room=fract(pane.z+floor(pane.x)*.6321);
        float x=fract(pane.x);
        float y=pane.y;
        vec3 tone=mix(vec3(.164,.314,.413),vec3(.587,.281,.084),step(.51,room));
        float shade=smoothstep(.01,.076,min(min(x,1.-x),min(y,1.-y)));
        float bars=1.-.55*step(.87,fract(y*11.));
        float slat=1.-.39*step(.42,fract(x*1.84+room));
        float screen=step(abs(x-.56),.18)*step(abs(y-.36),.126);
        float fluorescent=step(abs(y-.81),.031)*step(abs(x-.5),.32);
        float interior=smoothstep(.14,.68,y)*bars*slat*(1.-screen)+fluorescent*.54;
        totalEmissiveRadiance+=tone*(.13+interior)*shade*smoothstep(.13,.46,room)*pane.w;
      }`,
      );
  };
  palette.set(key, mat);
  return mat;
}
function sheet(type, color) {
  const metal = type === "oxide" || type === "patina";
  return tile(
    type,
    color,
    metal ? 0.79 : 0.96,
    metal ? 0.38 : 0,
    type === "oxide" ? 1.35 : 0.82,
  );
}
export function finish(type, color = 0xffffff, repeat = 3.65) {
  const key = type + "/" + color + "/" + repeat;
  if (!kits.has(key)) {
    const m = sheet(type, color);
    m.userData.metres = repeat;
    m.userData.sheet = type;
    kits.set(key, m);
  }
  return kits.get(key);
}

// The UVs already encode metres per repeat. Store paint on the vertices,
// sharing the packed normal and roughness material across every tint.
// Use the same factory: cloning a material drops its shader hooks in r128.
function paintedSurface(mat) {
  const type = mat.userData.sheet;
  const key = "batch/" + (type ?? mat.metalness + "/" + mat.roughness);
  if (!kits.has(key)) {
    const base = type
      ? sheet(type, 0xffffff)
      : material(0xffffff, mat.metalness, mat.roughness).clone();
    base.vertexColors = true;
    kits.set(key, base);
  }
  return kits.get(key);
}
export function group(parent, x = 0, y = 0, z = 0, angle = 0) {
  const obj = new T.Group();
  parent.add(obj);
  obj.position.set(x, y, z);
  obj.rotation.y = angle;
  return obj;
}

export function cube(parent, x, y, z, w, h, d, color, shadow = true) {
  const mat = material(color);
  const m = new T.Mesh(unit, mat);
  if (mat.userData.metres) {
    // Preserve world texel density when panes and structural beams have very
    // different aspect ratios. These surfaces are later merged by material.
    const g = (m.geometry = new T.BoxGeometry(w, h, d)),
      t = g.attributes.uv;
    for (let i = 0; i < t.count; i++) {
      t.setXY(
        i,
        (t.getX(i) * (i < 8 ? d : w)) / mat.userData.metres,
        (t.getY(i) * (i >= 8 && i < 16 ? d : h)) / mat.userData.metres,
      );
    }
  } else m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function tube(parent, x, y, z, r, h, color, n = 14) {
  const m = new T.Mesh(
    n === 14 ? pipe : new T.CylinderGeometry(1, 1, 1, n),
    material(color),
  );
  m.position.set(x, y, z);
  m.scale.set(r, h, r);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function beam(parent, a, b, r, color, flat = false) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b);
  const length = from.distanceTo(to);
  const m = flat
    ? cube(parent, 0, 0, 0, r, length, r, color)
    : tube(parent, 0, 0, 0, r, length, color, 7);
  m.position.copy(from).lerp(to, 0.5);
  m.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
  return m;
}
export function cable(parent, pts, r = 0.021, color = 0x232522, n = 18) {
  const g = new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))),
    n,
    r,
    5,
    false,
  );
  const m = new T.Mesh(g, material(color));
  parent.add(m);
  return m;
}
// Beyond the second LOD the slats and seams of each small object cost
// more than the entire island. Only batched scenery uses these proxies.
const silhouettes = {
  cargo: 0x8d6f4c,
  case: 0x505138,
  sack: 0x938762,
  barrier: 0x96958d,
};
export function place(parent, key, x, y, z, w, h, d, angle = 0) {
  if (!scans.has(key)) {
    const source = scan(key);
    if (silhouettes[key] && source.getObjectByName("distant_" + key))
      source.userData.proxy = silhouettes[key];
    scans.set(key, source);
  }
  const source = scans.get(key),
    item = source.clone();
  const [sx, sy, sz] = item.userData.size;
  item.scale.set(w / sx, h / sy, d / sz);
  item.position.set(x, y, z);
  item.rotation.y = angle;
  parent.add(item);
  return item;
}

// Pack the individual stencils on buildings and container doors together.
// Their UVs then survive the same static mesh merge as the walls, rather
// than making every distinct serial number a separate draw call.
const signPages = [];
let signWeathering;
// All stencils use the same scale, seed and chipping. Build one transparent
// stamp at the atlas' native pixel size instead of repainting each fleck on
// every serial number, room sign and range marker.
function weathering() {
  const sheet = document.createElement("canvas");
  sheet.width = 496;
  sheet.height = 120;
  const c = sheet.getContext("2d");
  c.scale(496 / 512, 120 / 128);
  const r = rng(62);
  for (let i = 0; i < 1200; i++) {
    c.fillStyle = i % 2 ? "#29231d49" : "#dcd4ab25";
    c.fillRect(r() * 512, r() * 128, 2 + r() * 5, r() * 3.5);
  }
  return sheet;
}

function stencil(key, bg, paint) {
  const slot = signs.size % 64;
  if (!slot) {
    const map = canvasMap(2048, 2048, () => {});
    map.encoding = T.sRGBEncoding;
    const sign = new T.MeshStandardMaterial({
      map,
      roughness: 0.67,
      envMapIntensity: 0.53,
    });
    sign.onBeforeCompile = (s) => {
      s.uniforms.dusk = twilight;
      s.fragmentShader =
        "uniform float dusk;\n" +
        s.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*dusk*.115;",
        );
    };
    signPages.push(sign);
  }
  const surface = signPages[signPages.length - 1];
  const x = (slot % 4) * 512,
    y = Math.floor(slot / 4) * 128;
  const c = surface.map.image.getContext("2d");
  c.save();
  // Leave a coloured gutter to avoid sampling the next label at oblique angles.
  c.fillStyle = bg;
  c.fillRect(x, y, 512, 128);
  c.translate(x + 8, y + 4);
  c.scale(496 / 512, 120 / 128);
  c.beginPath();
  c.rect(0, 0, 512, 128);
  c.clip();
  paint(c);
  c.restore();
  c.drawImage((signWeathering ??= weathering()), x + 8, y + 4);
  surface.map.needsUpdate = true;
  signs.set(key, { surface, x: x + 8, y: 2048 - y - 124 });
}

export function sign(
  parent,
  text,
  x,
  y,
  z,
  w,
  h,
  angle = 0,
  bg = "#18303a",
  ink = "#f4edcf",
) {
  const key = text + bg + ink;
  if (!signs.has(key)) {
    stencil(key, bg, (c) => {
      c.fillStyle = ink;
      c.strokeStyle = ink;
      c.lineWidth = 3;
      if (text === "///") {
        for (let i = -1; i < 9; i++) {
          c.beginPath();
          c.moveTo(64 * i, 128);
          c.lineTo(64 * i + 68, 0);
          c.lineTo(64 * i + 100, 0);
          c.lineTo(64 * i + 32, 128);
          c.fill();
        }
      } else {
        c.strokeRect(7, 7, 498, 114);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "900 83px Arial";
        c.save();
        c.translate(256, 67);
        c.scale(436 / c.measureText(text).width, 1.04);
        c.fillText(text, 0, 0);
        c.restore();
        for (const u of [17, 495])
          for (const v of [17, 111]) {
            c.beginPath();
            c.arc(u, v, 4, 0, Math.PI * 2);
            c.fill();
          }
      }
    });
  }
  const tile = signs.get(key);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), tile.surface);
  const uv = m.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (tile.x + uv.getX(i) * 496) / 2048,
      (tile.y + uv.getY(i) * 120) / 2048,
    );
  m.position.set(x, y, z);
  m.rotation.y = angle;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function lamp(parent, x, y, z, color = 0xffae59, size = 0.5) {
  const key = "lit" + color;
  if (!palette.has(key)) {
    palette.set(
      key,
      new T.SpriteMaterial({
        map: glowMap(),
        color,
        opacity: 0.7,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    palette.set(
      key + "bulb",
      new T.MeshBasicMaterial({ color, toneMapped: false }),
    );
  }
  const light = new T.Sprite(palette.get(key));
  light.userData.stationLamp = true;
  light.scale.setScalar(size);
  light.position.set(x, y, z);
  parent.add(light);
  const bulb = tube(
    parent,
    x,
    y,
    z,
    size * 0.061,
    size * 0.125,
    palette.get(key + "bulb"),
  );
  bulb.castShadow = false;
  bulb.userData.stationLens = true;
  return light;
}

// The apron lights all use one additive glow. Preserve their individual
// colours and billboard sizes without one draw call per light.
function batchLamps(root, lamps, lenses, inverse) {
  if (lamps.length < 5 && !lenses.length) return;
  const matrix = new T.Matrix4();
  // Keep the opaque lens in sync with its halo, without changing the
  // palette shared by battery lights and vehicles of the same colour.
  if (lenses.length) {
    const glass = new T.MeshBasicMaterial({ toneMapped: false });
    glass.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, powerUniforms);
      shader.vertexShader =
        powerVertex +
        shader.vertexShader.replace(
          "#include <color_vertex>",
          `
        #include <color_vertex>
        vColor=mix(vec3(.031,.038,.044),vColor,linePower((modelMatrix*instanceMatrix[3]).xz));
      `,
        );
    };
    const fixtures = new T.InstancedMesh(pipe, glass, lenses.length);
    lenses.forEach((lens, i) => {
      fixtures.setMatrixAt(
        i,
        matrix.multiplyMatrices(inverse, lens.matrixWorld),
      );
      fixtures.setColorAt(i, lens.material.color);
      lens.parent.remove(lens);
    });
    fixtures.matrixAutoUpdate = fixtures.frustumCulled = false;
    root.add(fixtures);
  }
  const material = new T.MeshBasicMaterial({
    map: glowMap(),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, powerUniforms, { dusk: twilight, portTime });
    glowInMist(shader);
    shader.vertexShader =
      powerVertex +
      "attribute float gridFed; uniform float dusk,portTime;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      float warning=step(9.,instanceMatrix[3].y)*(1.-step(.39,instanceColor.g));
      float cycle=fract(portTime*.71+instanceMatrix[3].x*.0043);
      float pulse=warning*exp(-280.*(cycle-.5)*(cycle-.5));
      size=mix(size,max(size*(1.55+pulse),vec2(-mvPosition.z*.013)),dusk);
      vColor=mix(vColor,pow(vColor,vec3(2.75))*(1.67+pulse*1.34-.31*warning),dusk);
      if(gridFed>.5)vColor*=linePower((modelMatrix*instanceMatrix[3]).xz);
      mvPosition.xy += position.xy * size;
      gl_Position = projectionMatrix * mvPosition;
    `,
      );
  };
  const batch = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    material,
    lamps.length,
  );
  const feed = new T.InstancedBufferAttribute(
    new Float32Array(lamps.length),
    1,
  );
  batch.geometry.setAttribute("gridFed", feed);
  lamps.forEach((sprite, i) => {
    feed.setX(i, Number(!!sprite.userData.gridFed));
    batch.setMatrixAt(i, matrix.multiplyMatrices(inverse, sprite.matrixWorld));
    batch.setColorAt(i, sprite.material.color);
    sprite.parent.remove(sprite);
  });
  batch.matrixAutoUpdate = batch.frustumCulled = false;
  if (lenses.length) batch.renderOrder = -1;
  root.add(batch);
}

// r128 can't cull individual members of an instanced draw. Clip dense
// batches once for both passes. A caster can be behind the eye while its
// shadow is still visible: test the whole sweep down to the seabed.
export function drawRegion(sun) {
  const clip = new T.Frustum(),
    projection = new T.Matrix4();
  const eye = new T.Vector3(),
    rotation = new T.Quaternion();
  let fov, aspect, lastSun;
  const view = {
    serial: 0,
    visible({ center, radius }, shadow) {
      const sweep = shadow ? Math.max(0, (center.y + radius + 4) / sun.y) : 0;
      // Cover sub-metre movement and the small angular dead band below.
      const pad = radius + 1.1 + 0.026 * (eye.distanceTo(center) + sweep);
      for (const plane of clip.planes) {
        const extension = Math.max(0, -plane.normal.dot(sun)) * sweep;
        if (plane.distanceToPoint(center) + extension < -pad) return false;
      }
      return true;
    },
  };
  return (camera) => {
    if (
      fov === camera.fov &&
      aspect === camera.aspect &&
      lastSun === sun.y &&
      camera.position.distanceToSquared(eye) < 0.64 &&
      Math.abs(rotation.dot(camera.quaternion)) > 0.99995
    )
      return view;
    eye.copy(camera.position);
    rotation.copy(camera.quaternion);
    fov = camera.fov;
    aspect = camera.aspect;
    lastSun = sun.y;
    camera.updateMatrixWorld();
    clip.setFromProjectionMatrix(
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    view.serial++;
    return view;
  };
}

// The fixed colour batches can contain thousands of parts. Cull blocks of
// neighbouring beams together, including their possible shadows. Buffer
// copies are contiguous and only occur when a block enters or exits.
function paintedBlocks(mesh, parts) {
  const byCell = new Map(),
    box = new T.Box3();
  const { geometry, instanceMatrix, instanceColor } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  for (let i = 0; i < parts.length; i++) {
    const world = parts[i].matrixWorld,
      e = world.elements;
    const key = Math.floor(e[12] / 24) * 128 + Math.floor(e[14] / 24);
    if (!byCell.has(key)) byCell.set(key, { bounds: new T.Box3(), items: [] });
    const group = byCell.get(key);
    group.bounds.union(box.copy(geometry.boundingBox).applyMatrix4(world));
    group.items.push(i);
  }
  const blocks = [];
  for (const { bounds, items } of byCell.values()) {
    const poses = new Float32Array(items.length * 16),
      colours = new Float32Array(items.length * 3);
    for (let j = 0; j < items.length; j++) {
      const i = items[j];
      poses.set(instanceMatrix.array.subarray(i * 16, i * 16 + 16), j * 16);
      colours.set(instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3);
    }
    blocks.push({
      bounds: bounds.getBoundingSphere(new T.Sphere()),
      poses,
      colours,
      visible: true,
    });
  }
  instanceMatrix.setUsage(T.DynamicDrawUsage);
  instanceColor.setUsage(T.DynamicDrawUsage);
  return (view) => {
    let changed = false;
    for (const b of blocks) {
      const visible = !view || view.visible(b.bounds, mesh.castShadow);
      if (b.visible !== visible) changed = true;
      b.visible = visible;
    }
    if (!changed) return;
    let n = 0;
    for (const b of blocks) {
      if (!b.visible) continue;
      instanceMatrix.array.set(b.poses, n * 16);
      instanceColor.array.set(b.colours, n * 3);
      n += b.colours.length / 3;
    }
    mesh.visible = n > 0;
    mesh.count = n;
    if (!n) return;
    instanceMatrix.updateRange.count = n * 16;
    instanceColor.updateRange.count = n * 3;
    instanceMatrix.needsUpdate = instanceColor.needsUpdate = true;
  };
}

// Tinting lets a roof panel and a cable on another island share a draw.
// Cull their index ranges, not the whole triangle buffer. A turn which
// keeps the same cells in view does not upload anything to the GPU.
function indexBlocks(parts) {
  const cells = new Map(),
    box = new T.Box3(),
    at = new T.Vector3();
  for (const m of parts) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld).getCenter(at);
    const key = Math.floor(at.x / 36) * 128 + Math.floor(at.z / 36);
    if (!cells.has(key))
      cells.set(key, { box: new T.Box3(), parts: [], count: 0, visible: true });
    const group = cells.get(key);
    group.box.union(box);
    group.parts.push(m);
    group.count += m.geometry.index.count;
  }
  if (cells.size < 2) return;
  const regions = [];
  parts.length = 0;
  let start = 0;
  for (const cell of cells.values()) {
    for (const part of cell.parts) parts.push(part);
    regions.push({
      bounds: cell.box.getBoundingSphere(new T.Sphere()),
      visible: true,
      start,
      end: start + cell.count,
    });
    start += cell.count;
  }
  return (mesh) => {
    const index = mesh.geometry.index;
    const all = index.array.slice();
    index.setUsage(T.DynamicDrawUsage);
    return (view) => {
      let changed = false;
      for (const cell of regions) {
        const visible = !view || view.visible(cell.bounds, mesh.castShadow);
        if (cell.visible !== visible) changed = true;
        cell.visible = visible;
      }
      if (!changed) return;
      let count = 0;
      for (const cell of regions)
        if (cell.visible) {
          index.array.set(all.subarray(cell.start, cell.end), count);
          count += cell.end - cell.start;
        }
      mesh.visible = count > 0;
      mesh.geometry.setDrawRange(0, count);
      if (count) {
        index.updateRange.count = count;
        index.needsUpdate = true;
      }
    };
  };
}

// Repeated geometry is instanced (including quantized GLB data, without a CPU
// decode). Merge the remaining unique opaque, indexed meshes with tiled UVs.
export function batchScenery(
  root,
  owners,
  selective = false,
  prepareMarks = null,
) {
  root.updateMatrixWorld(true);
  const groups = new Map(),
    unique = new Map();
  const inverse = root.matrixWorld.clone().invert();
  const levels = [];
  const lamps = [],
    lenses = [];
  const blocks = [];
  // A yellow stripe and the black stripe next to it need different paint,
  // not different draws. Limit this to fixed primitives from our palette:
  // no textured scans, scripted materials, destructibles or distance swaps.
  const colours = (m) =>
    selective &&
    !owners &&
    !m.userData.detail &&
    (m.geometry === unit || m.geometry === pipe) &&
    solidColours.has(m.material);
  function visit(m, anchor = null) {
    if (m.userData.stationLamp) lamps.push(m);
    if (m.userData.stationLens && m.userData.gridFed) {
      lenses.push(m);
      return;
    }
    if (selective && m.userData.sweep) {
      // A moving assembly owns its own visibility. Its bounds here must
      // include *all* poses around the stationary pivot, even a raised gate.
      const bounds = new T.Sphere(
        new T.Vector3(),
        m.userData.sweep,
      ).applyMatrix4(m.matrixWorld);
      blocks.push((view) => {
        m.visible = !view || view.visible(bounds, true);
      });
    }
    if (m.userData.dynamic || m.isInstancedMesh || m.isSprite) return;
    if (m.userData.proxy) {
      const [sx, sy, sz] = m.userData.size;
      const proxy = new T.Mesh(unit, material(m.userData.proxy, 0.025, 0.9));
      proxy.position.y = sy * 0.5;
      proxy.scale.set(sx * 0.98, sy * 0.97, sz * 0.99);
      proxy.castShadow = proxy.receiveShadow = true;
      proxy.userData.detail = "silhouette";
      m.traverse((part) => {
        if (part.userData.detail === "far") part.userData.detail = "middle";
        if (part.userData.coverIndex != null) {
          proxy.userData.coverIndex = part.userData.coverIndex;
          proxy.userData.row = part.userData.row;
        }
      });
      m.add(proxy);
      proxy.updateMatrixWorld(true);
      anchor = new T.Vector3()
        .setFromMatrixPosition(proxy.matrixWorld)
        .applyMatrix4(inverse);
    }
    if (
      m.isMesh &&
      !Array.isArray(m.material) &&
      (!m.material.transparent ||
        m.material === spanMaterial ||
        m.userData.detail === "fixed")
    ) {
      if (anchor) m.userData.anchor = anchor;
      const key = [
        colours(m)
          ? "paint/" + m.material.metalness + "/" + m.material.roughness
          : m.material.id,
        m.geometry.id,
        m.castShadow,
        m.receiveShadow,
        m.userData.detail,
      ].join(".");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    for (const child of m.children) visit(child, anchor);
  }
  visit(root);
  batchLamps(root, lamps, lenses, inverse);
  for (const list of groups.values()) {
    const first = list[0];
    if (list.length === 1 && !first.userData.detail) {
      const g = first.geometry;
      // Unique tower glazing needs its world-space centre. Merging both
      // airfields into one surface would assign them to the origin's grid.
      if (first.material.userData.watchGlass) continue;
      if (
        !g.index ||
        !g.attributes.uv ||
        !g.attributes.normal ||
        g.attributes.color ||
        g.attributes.position.normalized
      )
        continue;
      const mat = first.material;
      const tint =
        selective && !owners && (mat.userData.sheet || solidColours.has(mat));
      const coat = tint ? paintedSurface(mat) : mat;
      const key = coat.id + "." + first.castShadow + "." + first.receiveShadow;
      if (!unique.has(key)) unique.set(key, { coat, list: [] });
      unique.get(key).list.push(first);
      continue;
    }
    const paint = colours(first);
    const coat = paint
      ? material(0xffffff, first.material.metalness, first.material.roughness)
      : first.material;
    const m = new T.InstancedMesh(first.geometry, coat, list.length);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (paint) m.setColorAt(i, item.material.color);
      m.setMatrixAt(
        i,
        new T.Matrix4().multiplyMatrices(inverse, item.matrixWorld),
      );
      item.parent.remove(item);
    }
    m.receiveShadow = first.receiveShadow;
    m.castShadow = first.castShadow;
    if (paint) blocks.push(paintedBlocks(m, list));
    if (m.castShadow && m.material.alphaTest) {
      m.customDepthMaterial = new T.MeshDepthMaterial({
        map: m.material.map,
        alphaTest: m.material.alphaTest,
        side: T.DoubleSide,
        depthPacking: T.RGBADepthPacking,
      });
    }
    const detail = first.userData.detail;
    const dense =
      selective &&
      !paint &&
      (m.geometry.index?.count ?? m.geometry.attributes.position.count) *
        list.length >
        24000;
    if (detail || dense) {
      // Hold on to the original transforms. Compact only the active level
      // into the instance buffer, shared by both the colour and shadow pass.
      const blockers =
        owners &&
        list.map((part) => {
          const { coverIndex, row } = part.userData;
          const owner = owners[coverIndex];
          return row == null ? owner.collider : owner.rows[row];
        });
      if (dense && !m.geometry.boundingBox) m.geometry.computeBoundingBox();
      levels.push({
        m,
        mark: prepareMarks?.(m, blockers[0], detail),
        detail: detail ?? "fixed",
        bounds: dense
          ? list.map((part) =>
              m.geometry.boundingBox
                .clone()
                .applyMatrix4(part.matrixWorld)
                .getBoundingSphere(new T.Sphere()),
            )
          : null,
        poses: m.instanceMatrix.array.slice(),
        // Use the exact same center in every LOD, even for offset GLB pivots.
        centers: list.map(
          (part) =>
            part.userData.anchor ??
            new T.Vector3()
              .setFromMatrixPosition(part.matrixWorld)
              .applyMatrix4(inverse),
        ),
        blockers,
      });
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    m.matrixAutoUpdate = false;
    root.add(m);
  }
  for (const { coat, list } of unique.values()) {
    if (list.length < 2) continue;
    let count = 0,
      elements = 0;
    for (const { geometry: g } of list) {
      count += g.attributes.position.count;
      elements += g.index.count;
    }
    const prune =
      selective && !owners && elements >= 12000 && indexBlocks(list);
    const p = new Float32Array(count * 3),
      n = new Float32Array(count * 3),
      uv = new Float32Array(count * 2),
      indices =
        count >= 65535 ? new Uint32Array(elements) : new Uint16Array(elements),
      colors = coat.vertexColors ? new Float32Array(count * 3) : null;
    let start = 0,
      index = 0;
    const transform = new T.Matrix4();
    for (const m of list) {
      const g = m.geometry
        .clone()
        .applyMatrix4(transform.multiplyMatrices(inverse, m.matrixWorld));
      for (const i of g.index.array) indices[index++] = i + start;
      p.set(g.attributes.position.array, start * 3);
      n.set(g.attributes.normal.array, start * 3);
      uv.set(g.attributes.uv.array, start * 2);
      if (colors)
        for (let i = 0; i < g.attributes.position.count; i++)
          m.material.color.toArray(colors, (start + i) * 3);
      start += g.attributes.position.count;
      m.parent.remove(m);
      g.dispose();
    }
    const g = new T.BufferGeometry();
    for (const [key, array, dim] of [
      ["position", p, 3],
      ["normal", n, 3],
      ["uv", uv, 2],
    ])
      g.setAttribute(key, new T.BufferAttribute(array, dim));
    if (colors) g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.setIndex(new T.BufferAttribute(indices, 1));
    g.computeBoundingSphere();
    const merged = new T.Mesh(g, coat);
    if (coat === spanMaterial) prepareSpan(merged);
    merged.castShadow = list[0].castShadow;
    merged.receiveShadow = list[0].receiveShadow;
    merged.matrixAutoUpdate = false;
    if (prune) blocks.push(prune(merged));
    root.add(merged);
  }
  function prune(parent) {
    for (let i = parent.children.length - 1; i >= 0; i--) {
      const child = parent.children[i];
      if (child.userData.dynamic || !child.isGroup) continue;
      prune(child);
      if (!child.children.length) parent.remove(child);
    }
  }
  prune(root);
  root.matrixAutoUpdate = false;
  const localEye = new T.Vector3();
  let lastX = Infinity,
    lastY = Infinity,
    lastZ = Infinity,
    lastHigh,
    lastRevision,
    lastView;
  return (camera, high, revision = 0, view = null) => {
    const { x, y, z } = localEye.copy(camera.position).applyMatrix4(inverse);
    const stationary =
      revision === lastRevision &&
      high === lastHigh &&
      (x - lastX) ** 2 + (y - lastY) ** 2 + (z - lastZ) ** 2 < 0.72;
    if (stationary && lastView === view?.serial) return;
    if (lastView !== view?.serial) for (const update of blocks) update(view);
    lastView = view?.serial;
    if (!stationary) {
      lastX = x;
      lastY = y;
      lastZ = z;
    } else {
      // Turning alone can update the dense near level but skip its cheap
      // far proxy. Keep both on the same side of their LOD boundary.
      localEye.set(lastX, lastY, lastZ);
    }
    lastHigh = high;
    lastRevision = revision;
    for (const {
      m,
      detail,
      poses,
      centers,
      blockers,
      bounds,
      mark,
    } of levels) {
      if (stationary && !bounds) continue;
      const limit =
        detail === "shrub"
          ? high
            ? 53
            : 30
          : detail === "grass"
            ? high
              ? 36
              : 18
            : high
              ? 22
              : 14;
      let n = 0,
        changed = false;
      for (let i = 0; i < poses.length; i += 16) {
        const blocker = blockers?.[i / 16];
        if (blocker?.disabled) continue;
        const d2 = centers[i / 16].distanceToSquared(localEye);
        const near = d2 < limit * limit,
          distant = d2 >= (high ? 46 : 32) ** 2;
        if (
          detail === "silhouette"
            ? !distant
            : detail === "middle"
              ? near || distant
              : detail === "far"
                ? near
                : detail !== "fixed" && !near
        )
          continue;
        if (bounds && view && !view.visible(bounds[i / 16], m.castShadow))
          continue;
        if (mark) mark(n, blocker);
        for (let j = 0; j < 16; j++) {
          const slot = n * 16 + j;
          const value =
            j === 13 && blocker?.shift
              ? Math.fround(poses[i + j] + blocker.shift)
              : poses[i + j];
          if (m.instanceMatrix.array[slot] !== value) {
            m.instanceMatrix.array[slot] = value;
            changed = true;
          }
        }
        n++;
      }
      m.count = n;
      m.visible = n > 0;
      if (changed) m.instanceMatrix.needsUpdate = true;
    }
  };
}
