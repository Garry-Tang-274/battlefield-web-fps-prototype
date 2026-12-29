import { orderName } from "./orders.js?rev=20261229-r4";

const icons = {
  rally: "M5 22V3m0 1h13l-3 4 3 4H5",
  follow: "M7 5a3 3 0 1 0 .01 0M2 19v-1a5 5 0 0 1 10 0v1m3-11 5 4-5 4m-3-4h8",
  guard: "M12 2 3 6v5c0 4 4 8 9 11 5-3 9-7 9-11V6Zm-4 10 3 3 5-6",
  task: "M12 1v5m0 12v5M1 12h5m12 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M10 12h4m-2-2v4",
  release: "M14 3h7v7m0-7-7 7M3 14v7h7m-7 0 7-7M3 3l8 8m2 2 8 8",
};
const help = {
  rally: "向准星所指处集结 / Regroup at the reticle",
  follow: "在身后跟随你 / Move with you on foot",
  guard: "留守你现在的位置 / Hold this area",
  task: "协助争夺任务目标 / Support the objective",
  release: "撤销命令，各自行动 / Resume individual duties",
};

export function sector(x, y) {
  if (x * x + y * y < 18 * 18) return -1;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 1 : 3;
  return y < 0 ? 0 : 2;
}

// No timer or pointer capture of its own. Only a held T opens the wheel;
// an ordinary tap still sends a reticle rally. Movement keys stay live.
export function createOrderWheel() {
  const root = document.getElementById("orderWheel");
  const hint = root.querySelector("p");
  const slices = [...root.querySelectorAll(".order-slice")];
  let open = false,
    started = null,
    index = -1,
    choices,
    cutoff,
    x = 0,
    y = 0;
  function select(i, force = false) {
    if (!force && i === index) return;
    index = i;
    slices.forEach((slice, n) => slice.classList.toggle("selected", n === i));
    hint.textContent =
      i < 0
        ? "鼠标、滚轮或方向键 / Mouse · Wheel · Arrows"
        : cutoff && choices[i] === "task"
          ? "抢占信标前方路口 / Cut off the carrier"
          : help[choices[i]];
    root.classList.toggle("chosen", i >= 0);
    root.querySelector("strong").textContent =
      i < 0 ? "小队 / SQUAD" : "松开 T / SEND";
  }
  function hide() {
    open = false;
    started = null;
    root.hidden = true;
  }
  function label(slice, i) {
    const kind = choices[i];
    const [zh, en] = orderName({
      kind,
      cutoff: cutoff && kind === "task",
    }).split(" / ");
    slice.querySelector("b").textContent = zh;
    slice.querySelector("small").textContent = en;
    slice.querySelector("path").setAttribute("d", icons[kind]);
  }
  return {
    get open() {
      return open;
    },
    get pending() {
      return started !== null;
    },
    begin() {
      started = performance.now();
    },
    update(g) {
      // A turnover while T is held must show the order release will send.
      if (open && cutoff !== (g.signal?.side === -1)) {
        cutoff = !cutoff;
        label(slices[1], 1);
        if (index === 1) select(1, true);
      }
      if (started === null || open || performance.now() - started < 230)
        return false;
      choices = [
        "rally",
        g.mode === "skirmish" ? "release" : "task",
        "follow",
        "guard",
      ];
      cutoff = g.signal?.side === -1;
      open = true;
      x = y = 0;
      slices.forEach(label);
      select(-1, true);
      root.hidden = false;
      return true;
    },
    move(dx, dy) {
      x += dx;
      y += dy;
      const scale = Math.max(1, Math.hypot(x, y) / 64);
      x /= scale;
      y /= scale;
      select(sector(x, y));
    },
    rotate(delta) {
      this.choose(index < 0 ? 0 : (index + Math.sign(delta) + 4) % 4);
    },
    choose(i) {
      x = [0, 42, 0, -42][i];
      y = [-42, 0, 42, 0][i];
      select(i);
    },
    release() {
      const kind =
        started === null ? null : open ? (choices[index] ?? null) : "rally";
      hide();
      return kind;
    },
    cancel: hide,
  };
}
