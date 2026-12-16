import { model, glowMap, canvasMap } from "./art.js?rev=20261216-r7";
const T = window.THREE;

// Shared origin and heading keep the cargo aligned with the rear ramp.
export const period = 65,
  overhead = 3.45;
export function course(out, dir, t) {
  // A level crossing over the pad, climbing clear of the offshore ridge.
  const climb = 35 * T.MathUtils.smoothstep(Math.abs(t), 3, 13.5);
  return out.set(
    dir * 33 * t,
    25.3 + t * t * 0.217 + 1.36 * Math.sin(t * 0.64) + climb,
    10 * dir + 9.57 * t + 13.8 * Math.sin(t * 0.43),
  );
}

// A looping supply flight. Match time drives both the
// aircraft and its sound. No movement on pause or in the cartographic pass.
export function createFlight(scene) {
  const plane = model("skylark");
  scene.add(plane);
  plane.visible = false;
  const fans = ["port", "starboard"].map((key) => plane.getObjectByName(key));
  const rotation = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -0.44,
  );
  const axis = new T.Vector3(0, 1, 0).applyQuaternion(rotation);
  const blur = canvasMap(256, 256, (c) => {
    c.translate(128, 128);
    for (let j = 0; j < 4; j++) {
      c.rotate(Math.PI * 0.5);
      for (let k = 0; k < 20; k++) {
        c.lineWidth = 4.82;
        c.strokeStyle = "rgba(25,30,32," + (0.148 - k * 0.002) + ")";
        c.beginPath();
        c.arc(0, 0, 27 + k * 5, 0, 0.91);
        c.stroke();
      }
    }
    c.strokeStyle = "#deb4723a";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 119, 0, Math.PI * 2);
    c.stroke();
  });
  const mat = new T.MeshBasicMaterial({
    map: blur,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (const fan of fans) {
    const disc = new T.Mesh(new T.PlaneGeometry(8.54, 8.54), mat);
    disc.rotation.x = -0.44 - Math.PI / 2;
    fan.add(disc);
  }
  const lamps = [
    [-5.923, 1.72, -0.689, 0xff3d22],
    [5.923, 1.72, -0.689, 0x72ffc5],
    [0, -1.56, 1.79, 0xff5821],
    [0, 1.65, 3.49, 0xff4126],
    [0, -0.69, -5.48, 0xffe6c3],
  ].map(([x, y, z, color]) => {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap(),
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    light.position.set(x, y, z);
    plane.add(light);
    return light;
  });
  return (time) => {
    const t = ((time + 18) % period) - 18 - overhead;
    if (time == null || Math.abs(t) > 15) {
      plane.visible = false;
      return null;
    }
    const dir = Math.floor((time + 18) / period) & 1 ? -1 : 1;
    const slope = 0.29 + 0.18 * Math.cos(t * 0.43);
    plane.visible = true;
    course(plane.position, dir, t);
    plane.rotation.set(
      -0.042 + 0.013 * t,
      -Math.atan2(dir, slope),
      dir * (0.046 + 0.184 * Math.sin(t * 0.73)),
      "YXZ",
    );
    fans[0].quaternion.setFromAxisAngle(axis, time * 27.36);
    fans[1].quaternion.setFromAxisAngle(axis, -time * 27.36);
    for (let i = 0; i < lamps.length; i++) {
      const flash = (time + i * 0.17) % 1.18 < 0.084;
      lamps[i].scale.setScalar(
        i === 4 ? 1.68 : flash ? 3.63 : i < 2 ? 0.95 : 0.22,
      );
    }
    return plane.position;
  };
}
