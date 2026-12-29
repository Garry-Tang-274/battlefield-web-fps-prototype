// A physical handset sits between the curled fingers; its display has
// six baked channels and a separate progress bar. No per-frame upload.
import { canvasMap, srgb } from "./art.js?rev=20261229-r3";
import { clamp } from "./core.js?rev=20261229-r3";

const T = window.THREE;
const channels = ["W", "M", "E", "grid", "drone", "repair"];

function screenAtlas() {
  const map = canvasMap(1152, 1024, (c) => {
    for (const [i, channel] of channels.entries()) {
      const hack = channel === "grid",
        repair = channel === "repair",
        grid = hack || repair,
        drone = channel === "drone";
      const light = hack ? "#ffc36c" : "#77f6dc";
      const line = hack ? "#805338" : "#225b60";
      c.save();
      c.translate((i % 3) * 384, Math.floor(i / 3) * 512);
      const sky = c.createLinearGradient(0, 0, 0, 465);
      sky.addColorStop(0, hack ? "#36271e" : "#143339");
      sky.addColorStop(1, "#06141a");
      c.fillStyle = sky;
      c.fillRect(0, 0, 384, 512);
      c.textBaseline = "middle";
      c.fillStyle = light;
      c.font = "900 48px Arial";
      c.fillText(
        repair
          ? "RESTORE"
          : hack
            ? "HACK"
            : drone
              ? "RL-12"
              : "LINK / " + channel,
        17,
        48,
        242,
      );
      for (let k = 0; k < 4; k++)
        c.fillRect(282 + k * 22, 54 - k * 11, 14, 17 + k * 11);
      c.fillRect(17, 89, 349, 3);
      c.fillStyle = line;
      for (let j = 0; j <= 8; j++) c.fillRect(20 + 43 * j, 114, 2, 259);
      for (let j = 0; j <= 6; j++) c.fillRect(20, 114 + 43 * j, 345, 2);
      c.strokeStyle = line;
      c.lineWidth = 4;
      for (const r of [56, 108]) {
        c.beginPath();
        c.arc(192, 244, r, 0, 2 * Math.PI);
        c.stroke();
      }
      c.fillStyle = light;
      if (drone) {
        c.lineCap = "round";
        c.strokeStyle = light;
        c.lineWidth = 12;
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            c.beginPath();
            c.moveTo(192, 244);
            c.lineTo(192 + 68 * a, 244 + 57 * b);
            c.stroke();
            c.beginPath();
            c.arc(192 + 68 * a, 244 + 57 * b, 36, 0, Math.PI * 2);
            c.stroke();
          }
        c.fillRect(164, 197, 56, 94);
        c.fillRect(176, 300, 32, 14);
      } else if (repair) {
        // A spanner, not a premature check mark while the link is busy.
        c.save();
        c.translate(192, 244);
        c.rotate(Math.PI / 4);
        c.beginPath();
        c.moveTo(-21, -105);
        c.lineTo(-21, -58);
        c.lineTo(0, -44);
        c.lineTo(21, -58);
        c.lineTo(21, -105);
        c.bezierCurveTo(68, -79, 52, -32, 17, -18);
        c.lineTo(23, 79);
        c.arc(0, 79, 23, 0, Math.PI);
        c.lineTo(-17, -18);
        c.bezierCurveTo(-52, -32, -68, -79, -21, -105);
        c.moveTo(10, 79);
        c.arc(0, 79, 10, 0, 2 * Math.PI);
        c.fill("evenodd");
        c.restore();
        for (const x of [38, 323]) {
          c.fillRect(x, 177, 23, 134);
          c.fillRect(x - 9, 237, 41, 14);
        }
      } else if (hack) {
        c.beginPath();
        c.moveTo(202, 142);
        for (const [x, y] of [
          [135, 264],
          [183, 264],
          [170, 343],
          [250, 225],
          [196, 225],
        ])
          c.lineTo(x, y);
        c.fill();
        for (const x of [60, 300]) {
          c.fillRect(x, 200, 24, 86);
          c.fillRect(x - 6, 238, 36, 8);
        }
      } else {
        // Profile of the low-bow relay frigate and three ranging arcs.
        c.beginPath();
        c.moveTo(47, 271);
        for (const [x, y] of [
          [215, 271],
          [248, 259],
          [337, 259],
          [303, 302],
          [71, 302],
        ])
          c.lineTo(x, y);
        c.fill();
        c.fillRect(82, 248, 73, 28);
        c.fillRect(147, 222, 69, 52);
        c.fillRect(167, 182, 22, 68);
        c.fillRect(151, 192, 54, 7);
        c.fillRect(263, 244, 31, 18);
        for (const r of [32, 52, 72]) {
          c.strokeStyle = light;
          c.lineWidth = 8;
          c.beginPath();
          c.arc(178, 187, r, -1.2, 0.06);
          c.stroke();
        }
        c.fillRect(53, 316, 211, 5);
        c.fillRect(77, 333, 95, 5);
        c.fillRect(274, 316, 35, 5);
      }
      c.font = "bold 33px monospace";
      c.fillText(grid ? "PANEL" : drone ? "DRONE" : "RELAY", 258, 413);
      c.fillRect(18, 408, 218, 4);
      c.fillStyle = line;
      c.fillRect(18, 445, 348, 46);
      c.restore();
    }
  });
  map.encoding = T.sRGBEncoding;
  map.repeat.set(1 / 3, 0.5);
  return map;
}

export function handset(left, terminal) {
  terminal.position.set(0.001, -0.026, -0.059);
  terminal.rotation.x = -Math.PI / 2;
  terminal.visible = false;
  left.add(terminal);
  const map = screenAtlas();
  const face = new T.Mesh(
    new T.PlaneGeometry(0.074, 0.101),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  face.position.set(0, 0.03, 0.03745);
  const bar = new T.Mesh(
    new T.PlaneGeometry(0.065, 0.007).translate(0.0325, 0, 0),
    new T.MeshBasicMaterial({ toneMapped: false }),
  );
  bar.position.set(-0.0325, -0.012, 0.0378);
  terminal.add(face, bar);
  const cyan = srgb(0x77f6dc),
    amber = srgb(0xffc36c);
  return (channel, work) => {
    terminal.visible = !!channel;
    if (!channel) return;
    const index = Math.max(0, channels.indexOf(channel));
    map.offset.set((index % 3) / 3, index >= 3 ? 0 : 0.5);
    bar.material.color.copy(channel === "grid" ? amber : cyan);
    bar.scale.x = clamp(work, 0, 1);
    bar.visible = bar.scale.x > 0;
  };
}
