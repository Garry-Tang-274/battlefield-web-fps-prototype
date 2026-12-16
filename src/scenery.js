// Reusable architectural kit. Model and collision extents are chosen by world.js.
import { srgb, scan, tile, canvasMap, glowMap } from "./art.js?rev=20261216-r7";
import { rng } from "./core.js?rev=20261216-r7";
const T = window.THREE;
const unit = new T.BoxGeometry(1, 1, 1);
const pipe = new T.CylinderGeometry(1, 1, 1, 14);
const up = new T.Vector3(0, 1, 0);
const palette = new Map(),
  kits = new Map(),
  scans = new Map(),
  signs = new Map();
export const sides = [-1, 1],
  half = Math.PI / 2;
export function material(color, metalness = 0.18, roughness = 0.68) {
  if (typeof color !== "number") return color;
  const key = color + "/" + metalness + "/" + roughness;
  if (!palette.has(key))
    palette.set(
      key,
      new T.MeshStandardMaterial({
        color: srgb(color),
        metalness,
        roughness,
        envMapIntensity: 0.52,
      }),
    );
  return palette.get(key);
}
export function finish(type, color = 0xffffff, repeat = 3.65) {
  const key = type + "/" + color + "/" + repeat;
  if (!kits.has(key)) {
    const metal = type === "oxide" || type === "patina";
    const m = tile(
      type,
      color,
      metal ? 0.79 : 0.96,
      metal ? 0.38 : 0,
      type === "oxide" ? 1.35 : 0.82,
    );
    m.userData.metres = repeat;
    kits.set(key, m);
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
function stencil(key, bg, paint) {
  const slot = signs.size % 64;
  if (!slot) {
    const map = canvasMap(2048, 2048, () => {});
    map.encoding = T.sRGBEncoding;
    signPages.push(
      new T.MeshStandardMaterial({
        map,
        roughness: 0.67,
        envMapIntensity: 0.53,
      }),
    );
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
      const r = rng(62);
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
      for (let i = 0; i < 1200; i++) {
        c.fillStyle = i % 2 ? "#29231d49" : "#dcd4ab25";
        c.fillRect(r() * 512, r() * 128, 2 + r() * 5, r() * 3.5);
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
  return light;
}

// The apron lights all use one additive glow. Preserve their individual
// colours and billboard sizes without one draw call per light.
function batchLamps(root, lamps, inverse) {
  if (lamps.length < 5) return;
  const material = new T.MeshBasicMaterial({
    map: glowMap(),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += position.xy * vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      gl_Position = projectionMatrix * mvPosition;
    `,
    );
  };
  const batch = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    material,
    lamps.length,
  );
  const matrix = new T.Matrix4();
  lamps.forEach((sprite, i) => {
    batch.setMatrixAt(i, matrix.multiplyMatrices(inverse, sprite.matrixWorld));
    batch.setColorAt(i, sprite.material.color);
    sprite.parent.remove(sprite);
  });
  batch.matrixAutoUpdate = batch.frustumCulled = false;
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
  let fov, aspect;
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
      camera.position.distanceToSquared(eye) < 0.64 &&
      Math.abs(rotation.dot(camera.quaternion)) > 0.99995
    )
      return view;
    eye.copy(camera.position);
    rotation.copy(camera.quaternion);
    fov = camera.fov;
    aspect = camera.aspect;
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

// Repeated geometry is instanced (including quantized GLB data, without a CPU
// decode). Merge the remaining unique opaque, indexed meshes with tiled UVs.
export function batchScenery(root, owners, selective = false) {
  root.updateMatrixWorld(true);
  const groups = new Map(),
    unique = new Map();
  const inverse = root.matrixWorld.clone().invert();
  const levels = [];
  const lamps = [];
  function visit(m, anchor = null) {
    if (m.userData.stationLamp) lamps.push(m);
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
        if (part.userData.coverIndex != null)
          proxy.userData.coverIndex = part.userData.coverIndex;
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
      (!m.material.transparent || m.userData.detail === "fixed")
    ) {
      if (anchor) m.userData.anchor = anchor;
      const key = [
        m.material.id,
        m.geometry.id,
        m.castShadow,
        m.userData.detail,
      ].join(".");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    for (const child of m.children) visit(child, anchor);
  }
  visit(root);
  batchLamps(root, lamps, inverse);
  for (const list of groups.values()) {
    const first = list[0];
    if (list.length === 1 && !first.userData.detail) {
      const g = first.geometry;
      if (
        !g.index ||
        !g.attributes.uv ||
        !g.attributes.normal ||
        g.attributes.color ||
        g.attributes.position.normalized
      )
        continue;
      const key = first.material.id + "." + first.castShadow;
      if (!unique.has(key)) unique.set(key, []);
      unique.get(key).push(first);
      continue;
    }
    const m = new T.InstancedMesh(first.geometry, first.material, list.length);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      m.setMatrixAt(
        i,
        new T.Matrix4().multiplyMatrices(inverse, item.matrixWorld),
      );
      item.parent.remove(item);
    }
    m.receiveShadow = first.receiveShadow;
    m.castShadow = first.castShadow;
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
      (m.geometry.index?.count ?? m.geometry.attributes.position.count) *
        list.length >
        24000;
    if (detail || dense) {
      // Hold on to the original transforms. Compact only the active level
      // into the instance buffer, shared by both the colour and shadow pass.
      const blockers =
        owners && list.map((part) => owners[part.userData.coverIndex].collider);
      if (dense && !m.geometry.boundingBox) m.geometry.computeBoundingBox();
      levels.push({
        m,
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
  for (const list of unique.values()) {
    if (list.length < 2) continue;
    const p = [],
      n = [],
      uv = [],
      indices = [];
    for (const m of list) {
      const g = m.geometry
        .clone()
        .applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
      const start = p.length / 3;
      for (const i of g.index.array) indices.push(i + start);
      for (const x of g.attributes.position.array) p.push(x);
      for (const x of g.attributes.normal.array) n.push(x);
      for (const x of g.attributes.uv.array) uv.push(x);
      m.parent.remove(m);
      g.dispose();
    }
    const g = new T.BufferGeometry();
    for (const [key, array, dim] of [
      ["position", p, 3],
      ["normal", n, 3],
      ["uv", uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(array, dim));
    g.setIndex(indices);
    g.computeBoundingSphere();
    const merged = new T.Mesh(g, list[0].material);
    merged.castShadow = list[0].castShadow;
    merged.receiveShadow = true;
    merged.matrixAutoUpdate = false;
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
    for (const { m, detail, poses, centers, blockers, bounds } of levels) {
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
        if (blockers?.[i / 16].disabled) continue;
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
        for (let j = 0; j < 16; j++) {
          const slot = n * 16 + j;
          if (m.instanceMatrix.array[slot] !== poses[i + j]) {
            m.instanceMatrix.array[slot] = poses[i + j];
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
