import { clamp } from "./core.js?rev=20261226-r2";
import { sides } from "./scenery.js?rev=20261226-r2";
import { trackTravel } from "./vehicle-pose.js?rev=20261226-r2";

const T = window.THREE;
// Keep glTF's quantized payload and dequantization transform. One instance
// buffer per finish lets the entire crawler's running gear use two draws.
function repeatPart(parent, name, count) {
  const template = parent.getObjectByName(name);
  template.parent.remove(template);
  template.position.set(0, 0, 0);
  template.updateMatrixWorld(true);
  const parts = [];
  template.traverse((m) => {
    if (!m.isMesh) return;
    const geometry = new T.BufferGeometry();
    geometry.setIndex(m.geometry.index);
    for (const [key, attribute] of Object.entries(m.geometry.attributes))
      geometry.setAttribute(key, attribute);
    geometry.boundingBox = new T.Box3();
    const batch = new T.InstancedMesh(geometry, m.material, count);
    batch.castShadow = batch.receiveShadow = true;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(batch);
    parts.push({ batch, bind: m.matrixWorld, bounds: m.geometry.boundingBox });
  });
  const pivot = new T.Object3D(),
    matrix = new T.Matrix4(),
    box = new T.Box3();
  let initialized = false;
  return {
    set(i, x, y, z, spin, yaw = 0) {
      pivot.position.set(x, y, z);
      pivot.rotation.set(spin, yaw, 0, "YXZ");
      pivot.updateMatrix();
      for (const { batch, bind, bounds } of parts) {
        matrix.multiplyMatrices(pivot.matrix, bind);
        batch.setMatrixAt(i, matrix);
        if (!initialized)
          batch.geometry.boundingBox.union(
            box.copy(bounds).applyMatrix4(matrix),
          );
      }
    },
    upload() {
      for (const { batch } of parts) {
        if (!initialized) {
          // r128 does not compute aggregate instance bounds. Use the parked
          // pose in the locker, plus steering and suspension travel for culling.
          const shape = batch.geometry;
          shape.boundingSphere = shape.boundingBox.getBoundingSphere(
            new T.Sphere(),
          );
          shape.boundingSphere.radius += 0.29;
          batch.frustumCulled = true;
        }
        batch.instanceMatrix.needsUpdate = true;
      }
      initialized = true;
    },
  };
}

function bounce(j, x, z) {
  return clamp(
    -j.bump * 0.76 +
      (j.pitch - j.grade) * z * 0.77 -
      (j.roll - j.bank) * x * 0.83,
    -0.103,
    0.103,
  );
}

export function trailBike(g) {
  const back = g.getObjectByName("spoked"),
    fork = g.getObjectByName("fork");
  const front = back.clone();
  front.position.set(0, 0.35 - fork.position.y, -0.787 - fork.position.z);
  fork.add(front);
  const axis = new T.Vector3(0, 0.926, 0.378).normalize();
  return {
    fork,
    contactPatch: [{ x: 0, z: 0.756 }],
    animate(j, dt) {
      fork.quaternion.setFromAxisAngle(axis, j.steering * 0.329);
      back.rotation.x = dt
        ? back.rotation.x - (j.speed * dt) / j.chassis.radius
        : 0;
      front.rotation.x = back.rotation.x;
      back.position.y = 0.35 + bounce(j, 0, 0.756);
      front.position.y = 0.35 - fork.position.y + bounce(j, 0, -0.787);
    },
  };
}

export function sixWheeler(g) {
  const wheels = repeatPart(g, "haulerWheel", 6),
    axles = [-2.28, 1.338, 2.656];
  let spin = 0;
  return {
    contactPatch: sides.map((s) => ({ x: 1.028 * s, z: axles[2] })),
    animate(j, dt) {
      if (!dt) spin = 0;
      else spin -= (j.speed * dt) / j.chassis.radius;
      let i = 0;
      for (const s of sides)
        for (const z of axles) {
          const x = 1.028 * s;
          wheels.set(
            i++,
            x,
            0.56 + bounce(j, x, z),
            z,
            -spin * s,
            (s > 0 ? Math.PI : 0) + (z < 0 ? j.steering * 0.406 : 0),
          );
        }
      wheels.upload();
    },
  };
}

export function crawler(g, heavy = false) {
  const count = heavy ? 76 : 64;
  const span = heavy ? 1.381 : 1.166;
  const rollers = heavy ? 8 : 7;
  const shoes = repeatPart(g, "trackLink", count * 2);
  const hubs = repeatPart(g, "roller", rollers * 2);
  const end = heavy ? 2.57 : 2.223,
    r = heavy ? 0.478 : 0.422,
    center = heavy ? 0.539 : 0.463,
    hubHeight = heavy ? 0.463 : 0.458,
    rollerRadius = heavy ? 0.351 : 0.362,
    arc = Math.PI * r;
  const circumference = 4 * end + 2 * arc,
    spacing = circumference / count;
  const phases = [0, 0],
    offsets = new Float32Array(rollers),
    wheelbase = (2 * end) / (rollers - 1);
  let yaw = 0,
    pitch = 0,
    roll = 0,
    bump = 0;
  return {
    contactPatch: sides.map((s) => ({ x: s * span, z: end })),
    animate(j, dt) {
      const angle = dt ? j.yaw - yaw : 0;
      const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
      yaw = j.yaw;
      if (
        dt &&
        !j.speed &&
        !j.drift &&
        !turn &&
        Math.abs(j.pitch - pitch) < 0.001 &&
        Math.abs(j.roll - roll) < 0.001 &&
        Math.abs(j.bump - bump) < 0.003
      )
        return;
      pitch = j.pitch;
      roll = j.roll;
      bump = j.bump;
      let i = 0,
        b = 0;
      for (let lane = 0; lane < 2; lane++) {
        const x = span * sides[lane];
        trackTravel(j, x, end, offsets);
        // Inside and outside runs travel different distances. A stationary
        // pivot counter-rotates them without advancing the hull.
        const pass = dt ? phases[lane] + j.speed * dt + turn * x : 0;
        phases[lane] = pass;
        const start = ((pass % spacing) + spacing) % spacing;
        for (let k = 0; k < count; k++) {
          const d = start + k * spacing;
          let y, z, a;
          if (d < 2 * end) {
            const index = Math.min(rollers - 2, Math.floor(d / wheelbase));
            const rise = offsets[index + 1] - offsets[index];
            a = -Math.atan(rise / wheelbase);
            y = -r + offsets[index] + rise * (d / wheelbase - index);
            z = d - end;
          } else if (d < 2 * end + arc) {
            a = -(d - 2 * end) / r;
            y = -r * Math.cos(a);
            y += offsets[rollers - 1] * (0.5 - y / (2 * r));
            z = end - r * Math.sin(a);
          } else if (d < 4 * end + arc) {
            a = -Math.PI;
            y = r;
            z = 3 * end + arc - d;
          } else {
            a = -Math.PI - (d - 4 * end - arc) / r;
            y = -r * Math.cos(a);
            y += offsets[0] * (0.5 - y / (2 * r));
            z = -end - r * Math.sin(a);
          }
          shoes.set(i++, x, center + y, z, a);
        }
        for (let k = 0; k < rollers; k++)
          hubs.set(
            b++,
            x,
            hubHeight + offsets[k],
            end * ((2 * k) / (rollers - 1) - 1),
            (sides[lane] * pass) / rollerRadius,
            x > 0 ? Math.PI : 0,
          );
      }
      shoes.upload();
      hubs.upload();
    },
  };
}
