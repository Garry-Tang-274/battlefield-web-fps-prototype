import { distance } from "./core.js?rev=20261220-r1";

// Actual spoken lines, with a short translation rather than another
// objective banner. The mixer decides whether a call gets through.
export const captions = {
  drop: ["进入投放区，准备离机。", "Drop zone ahead. Stand by."],
  defend: ["终端遇袭，立刻回防。", "Terminal under attack. Fall back!"],
  linked: ["终端已接入，守住它。", "Uplink active. Hold it!"],
  cleared: ["入侵已排除。", "Intrusion cleared."],
  advance: ["防线突破，继续推进。", "Line breached. Keep moving."],
  retreat: ["防线失守，撤向下一道防线。", "Fall back to the next line."],
  smoke: ["烟幕就位，前进。", "Screen in place. Go!"],
  supply: ["补给到位。", "Supplies on station."],
  low: ["增援即将耗尽。", "Reinforcements running low."],
  victory: ["战区已控制。", "Sector secured."],
  defeat: ["行动中止，撤离。", "Abort mission. Pull out."],
  overtime: ["最后一搏，坚持住。", "Last chance. Hold on."],
  secure: ["目标已控制。", "Objective secured."],
  lost: ["目标失守。", "Objective lost."],
  sprint: ["最后一个航标，集中掩护。", "Cover the last beacon."],
  extract: ["带上黑匣，返回回收站。", "Bring the case back to base."],
  grenade: ["有手雷！", "Grenade!"],
  reviving: ["撑住，我来！", "Hang on. I've got you!"],
  thanks: ["多谢！", "Thanks!"],
  follow: ["我跟你走。", "I'm with you."],
  hold: ["我守这里。", "I'll hold here."],
  rally: ["明白，正在靠拢。", "Copy. Moving in."],
  cover: ["我来掩护，走！", "Covering you. Go!"],
  lock: ["锁定警报！", "Lock warning!"],
  inbound: ["收到，正在接近。", "Copy. Inbound."],
};

// Unlike the objective UI, the radio does not announce every flag flip
// across the archipelago. A distant post matters if we ordered a squad there.
export function reportFor(g, event) {
  if (!event) return;
  if ("winner" in event)
    return event.winner > 0 ? "victory" : event.winner < 0 ? "defeat" : null;
  switch (event.type) {
    case "advance":
      return g.attack === 1 ? "advance" : "retreat";
    case "overtime":
      return "overtime";
    case "dock":
      if (event.sprint) return "sprint";
      break;
    case "collect":
      return "extract";
    case "capture":
      if (event.team === 1) return event.present ? "secure" : null;
      if (
        event.team === -1 &&
        (g.order?.label === event.point.id ||
          (!g.player.dead && distance(g.player, event.point) < 48))
      )
        return "lost";
  }
}
