// These read the same state as the HUD. Painted dials, selectors and
// round counts use fixed textures, not a canvas redraw on each shot.
import { canvasMap } from "./art.js?rev=20261226-r2";
import { damp } from "./core.js?rev=20261226-r2";
import { WEAPONS } from "./config.js?rev=20261226-r2";

const T = window.THREE;

function selector(body, i) {
  const compact = i === 1;
  const capacity = WEAPONS[i].mag;
  const span = compact ? capacity + 2 : 1;
  const cols = compact ? 8 : 1;
  const rows = Math.ceil((3 * span) / cols);
  const w = compact ? 160 : 64,
    h = compact ? 44 : 56;
  const map = canvasMap(w * cols, h * rows, (c, width, height) => {
    c.fillStyle = "#111914";
    c.fillRect(0, 0, width, height);
    c.textBaseline = "middle";
    c.textAlign = "center";
    for (let k = 0; k < 3 * span; k++) {
      c.save();
      c.translate((k % cols) * w, Math.floor(k / cols) * h);
      const mode = Math.floor(k / span),
        rounds = k % span;
      c.fillStyle = compact ? "#addbc8" : "#f3b764";
      if (compact) {
        c.font = "bold 23px Arial";
        c.fillText(["AUTO", "BURST", "SEMI"][mode], 41, 22, 68);
        c.fillRect(80, 7, 2, 30);
        c.font = "bold 37px Arial";
        if (rounds < 7) c.fillStyle = "#ff9955";
        c.fillText(
          rounds > capacity ? "––" : String(rounds).padStart(2, "0"),
          120,
          23,
        );
      } else {
        c.font = "900 42px Arial";
        c.fillText(["A", "3", "1"][mode], 32, 30);
      }
      c.restore();
    }
  });
  map.encoding = T.sRGBEncoding;
  map.repeat.set(1 / cols, 1 / rows);
  const panel = new T.Mesh(
    new T.PlaneGeometry(compact ? 0.057 : 0.016, compact ? 0.0156 : 0.014),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  panel.position.set(0, compact ? 0.057 : 0.0656, compact ? 0.0718 : 0.0901);
  body.add(panel);
  return (p, reload) => {
    const mode = p?.selectors?.[i];
    const mag = p?.inventory?.[i]?.mag ?? capacity;
    // A detached magazine opens the contact. Only show the fresh count
    // at close, when the simulation actually transfers the rounds.
    const count = reload > 0.219 ? capacity + 1 : mag;
    const tile =
      (mode === "burst" ? 1 : mode === "semi" ? 2 : 0) * span +
      (compact ? count : 0);
    map.offset.set(
      (tile % cols) / cols,
      1 - (Math.floor(tile / cols) + 1) / rows,
    );
  };
}

function rangeDrum(body, lever) {
  const map = canvasMap(768, 96, (c) => {
    c.fillStyle = "#232729";
    c.fillRect(0, 0, 768, 96);
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = "bold 48px Arial";
    for (let k = 0; k < 6; k++) {
      const x = k * 128 + 64;
      c.fillStyle = "#f6e1b1";
      c.fillText((1 + (k % 3)) * 100, x, 35);
      for (let j = -4; j <= 4; j++) {
        c.fillStyle = j ? "#e0ddca" : "#ffb354";
        c.fillRect(x - 2 + j * 13, j ? 79 : 67, j ? 3 : 6, j ? 10 : 22);
      }
    }
  });
  map.encoding = T.sRGBEncoding;
  const dial = new T.Mesh(
    new T.CylinderGeometry(0.02635, 0.02635, 0.019, 48, 1, true),
    new T.MeshStandardMaterial({ map, roughness: 0.57, metalness: 0.18 }),
  );
  dial.position.set(0, 0.161, -0.018);
  body.add(dial);
  dial.rotation.y = -0.85;
  return (p, reload, dt) => {
    const zero = p?.zero || 100;
    const turn = -0.85 - ((zero / 100 - 1) * Math.PI) / 3;
    dial.rotation.y = damp(dial.rotation.y, turn, 29, dt);
    lever.rotation.z = damp(
      lever.rotation.z,
      p?.zoom === 7 ? -1.29 : 0,
      23,
      dt,
    );
  };
}

export function instrument(group, body, i) {
  if (i < 2) return selector(body, i);
  if (i === 3) return rangeDrum(body, group.getObjectByName("zoomLever"));
}
