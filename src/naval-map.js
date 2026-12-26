import { BERTHS, salvoPoint } from "./flotilla.js?rev=20261226-r2";
import { STRIP } from "./theatre.js?rev=20261226-r2";
import {
  SECTOR_WIDTH,
  FLIGHT_TIME,
  LINK_TIME,
} from "./broadside.js?rev=20261226-r2";

// The field chart, overview and replay share the real uplink and missile positions.
const ink = "#07171e";
const tint = (s) => (s === 1 ? "#8bf5da" : s === -1 ? "#ff826b" : "#ffdb8b");
export function navalMap(c, state, x, z, scale, ratio) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const b of BERTHS) {
    const w = Math.max(5.6 * scale, 2 * ratio),
      h = 37 * scale * b.team;
    c.save();
    c.translate(x(b.x), z(b.z));
    c.strokeStyle = ink;
    c.fillStyle = tint(b.team);
    c.lineWidth = ratio;
    c.beginPath();
    c.moveTo(0, -h);
    c.lineTo(w, -h * 0.51);
    c.lineTo(w * 0.9, h);
    c.lineTo(-w * 0.9, h);
    c.lineTo(-w, -h * 0.51);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = ink;
    c.fillRect(-0.57 * w, -0.26 * h, 1.14 * w, 0.58 * h);
    c.restore();
  }
  for (const q of state.lanes) {
    const center = q.lane * STRIP;
    const px = x(q.x),
      pz = z(q.z);
    for (const team of [1, -1]) {
      const front = z(-team * state.line);
      const widths = SECTOR_WIDTH * scale;
      c.fillStyle = tint(team) + "22";
      c.fillRect(x(center) - widths, front, 2 * widths, -team * 14 * scale);
      c.lineWidth = 1.2 * ratio;
      c.strokeStyle = tint(team) + "d0";
      c.setLineDash([4 * ratio, 1.8 * ratio]);
      c.beginPath();
      c.moveTo(x(center) - widths, front);
      c.lineTo(x(center) + widths, front);
      c.stroke();
      c.setLineDash([]);
    }
    if (q.phase === "flight") {
      const t = 1 - q.left / FLIGHT_TIME;
      c.beginPath();
      let at;
      for (let i = 0; i <= 22; i++) {
        at = salvoPoint(q.side, q.lane, (t * i) / 22);
        c.lineTo(x(at.x), z(at.z));
      }
      c.strokeStyle = tint(q.side);
      c.lineWidth = 1.5 * ratio;
      c.stroke();
      c.beginPath();
      c.arc(x(at.x), z(at.z), 3.4 * ratio, 0, Math.PI * 2);
      c.fillStyle = "#fff6e3";
      c.fill();
      continue;
    }
    const r = 6 * ratio;
    const colour = tint(q.side);
    c.save();
    c.globalAlpha = q.phase === "reset" ? 0.52 : 1;
    c.translate(px, pz);
    c.strokeStyle = colour;
    c.fillStyle = ink;
    c.lineWidth = 1.25 * ratio;
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    if (q.phase === "link") {
      c.lineWidth = 2 * ratio;
      c.beginPath();
      c.arc(
        0,
        0,
        r + ratio * 2.6,
        -Math.PI / 2,
        2 * Math.PI * (1 - q.left / LINK_TIME) - Math.PI / 2,
      );
      c.stroke();
    }
    c.fillStyle = colour;
    c.font = "bold " + 9 * ratio + "px Arial";
    c.fillText(q.id, 0, ratio * 0.45);
    c.restore();
  }
  c.restore();
}
