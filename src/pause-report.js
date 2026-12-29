// A pause is a snapshot, not a second simulation. The right panel only
// reads already visible objectives and the player's own round counters.
import {
  MODES,
  HOLD_SECONDS,
  activePoint,
  isRange,
} from "./modes.js?rev=20261229-r4";
import {
  blackoutTitle,
  ARM_SECONDS,
  CLEAR_SECONDS,
  CUT_SECONDS,
  repairTooLate,
} from "./blackout.js?rev=20261229-r4";
import { SPRINT_METRES } from "./escort.js?rev=20261229-r4";
import { inbound, UPLINK_TIME } from "./signal-run.js?rev=20261229-r4";
import { BANK_TIME } from "./salvage.js?rev=20261229-r4";
import {
  carriedLink,
  pastLine,
  RIG_TIME,
  LINK_TIME,
} from "./broadside.js?rev=20261229-r4";
import { entryCue, entryNeedsReset } from "./entry-course.js?rev=20261229-r4";
import { RAINLINE } from "./rainline.js?rev=20261229-r4";
import { BATTERY } from "./barrage.js?rev=20261229-r4";
import { meritBoard } from "./merits.js?rev=20261229-r4";
import { formatTime } from "./match-ui.js?rev=20261229-r4";
import { armed, BUILDS } from "./gunplay.js?rev=20261229-r4";
import { GEAR } from "./config.js?rev=20261229-r4";

const $ = (id) => document.getElementById(id);
const node = (tag, label) => {
  const el = document.createElement(tag);
  el.textContent = label;
  return el;
};

export function nextMove(g) {
  const attack = g.attack === 1;
  const p = g.player;
  const sight = g.rainline?.sight;
  if (sight?.order) {
    if (sight.battery && !sight.order.launched)
      return [
        "正在架炮，首发前可按 G 取消。",
        "Bracing. Press G to cancel before ignition.",
      ];
    return [
      "落区已锁定。F 回看，右键返回，不会中断齐射。",
      "F refocuses the impact zone. RMB exits. The salvo will continue.",
    ];
  }
  if (sight)
    return [
      "WASD 移动落区，R 换弹幕，左键连发 " +
        (sight.battery ? BATTERY.tubes : RAINLINE.tubes) +
        " 枚。",
      "WASD moves the zone. R changes the pattern. LMB fires the salvo.",
    ];
  if (p.ride?.chassis.artillery || g.rainline?.equipped)
    return [
      "右键打开俯瞰瞄准。WASD 移动落区，左键齐射。",
      "RMB opens the overhead sight. WASD moves the zone. LMB fires.",
    ];
  if (g.course?.entry) {
    const [, zh, en] = entryCue(g, g.course.current);
    if (entryNeedsReset(g, g.course.current)) return [zh, en];
    return [zh + "　K 重试。", en + " K retries."];
  }
  if (g.order?.kind === "stack" && !p.vehicle && !p.dead)
    return [
      "队友在门旁待命。靠近黄叉按 8，绿灯后再按 8。X 取消命令。",
      "The squad is stacking up. At the yellow X press 8, then 8 on green. X cancels the order.",
    ];
  if (g.course?.rocket && g.course.current)
    return [
      "雷幕演练 · 按 7 架炮，右键俯瞰，WASD 对准靶车，左键齐射。",
      "Press 7, then RMB. Use WASD to cover the tank. LMB fires.",
    ];
  if (g.broadside) {
    const q = carriedLink(g);
    if (q)
      return pastLine(g, q, p)
        ? [
            "在露天平地按住 E " + RIG_TIME + " 秒。受击会中断架设。",
            "Hold E in the open. Stay still and avoid taking damage.",
          ]
        : [
            q.id + " · 徒步沿本路向北越线，找到露天空地。",
            "Carry the case north across your lane’s line.",
          ];
    const links = g.broadside.lanes
      .filter((q) => q.phase === "link")
      .sort((a, b) => a.left - b.left);
    if (links.length) {
      const link = links[0],
        time = link.left.toFixed(1) + " s";
      return link.side === 1
        ? [
            link.id + " · 保护天线，" + time + " 后发射。",
            "Protect the mast until launch.",
          ]
        : [
            link.id + " · 击毁敌方天线，距发射还有 " + time + "。",
            "Destroy the enemy mast to stop the launch.",
          ];
    }
    return [
      "携火控器越线，按住 E 架设，守住 " +
        LINK_TIME +
        " 秒。先命中 " +
        g.goal +
        " 次取胜。",
      "Cross the line, hold E and guard the mast. First to " +
        g.goal +
        " hits.",
    ];
  }
  if (g.mode === "breakthrough") {
    const sites = g.world.points.filter((q) => activePoint(g, q));
    const ids = sites.map((q) => q.id).join(" / ");
    if (g.blackout) {
      const active = sites
        .map((q) => q.panel)
        .filter((t) => t.state === "armed")
        .sort((a, b) => a.left - b.left);
      if (active.length) {
        const t = active[0];
        const left = t.left.toFixed(1) + " s";
        if (!attack) {
          // Pausing releases E. The player's previous hold cannot be
          // counted as progress toward a new repair after resuming.
          const open = active.find(
            (t) =>
              (t.worker == null || t.worker === "player") &&
              !repairTooLate(t, 0),
          );
          if (open)
            return [
              open.id +
                " · 剩 " +
                open.left.toFixed(1) +
                " 秒。徒步按住 E 修复 " +
                CLEAR_SECONDS +
                " 秒。",
              "Reach " +
                open.id +
                " on foot. Hold E for " +
                CLEAR_SECONDS +
                " s to restore it.",
            ];
          const ally = active.find(
            (t) =>
              t.worker != null && t.worker !== "player" && !repairTooLate(t),
          );
          if (ally)
            return repairTooLate(ally, 0)
              ? [
                  ally.id + " · 掩护正在修复的队友，已来不及换人。",
                  "Cover the technician at " + ally.id + ". No time to switch.",
                ]
              : [
                  ally.id + " · 掩护队友，靠近按住 E 候补。",
                  "Cover your ally at " +
                    ally.id +
                    ". Hold E nearby as backup.",
                ];
          return [
            t.id + " · 剩 " + left + "，已来不及修复。",
            t.id + " · " + left + " to cut. Too late to repair.",
          ];
        }
        if (g.front && g.blackout.critical == null)
          return [
            t.id + " · 掩护 " + left + "，派人入侵第二处终端。",
            "Guard " + t.id + ". Hack another terminal to break the line.",
          ];
        return [
          t.id + " · 掩护终端，阻止敌军修复。",
          "Guard " + t.id + " for " + left + ". Stop the repair.",
        ];
      }
      return attack
        ? [
            ids +
              " · 徒步按住 E 入侵 " +
              ARM_SECONDS +
              " 秒，掩护 " +
              CUT_SECONDS +
              " 秒。",
            g.front
              ? "Cut power to two terminals on this line."
              : "Keep the terminal armed until power goes out.",
          ]
        : [
            ids + " · 保卫终端，遇袭时按住 E 修复。",
            "Defend the grid. Clear an intrusion by holding E for " +
              CLEAR_SECONDS +
              " s.",
          ];
    }
    if (g.front) {
      const left = (HOLD_SECONDS - g.front.hold).toFixed(1) + " s";
      if (g.front.hold > 0)
        return attack
          ? [
              ids + " · 再守 " + left + "，保持两点优势。",
              "Keep two sites under control for " + left + ".",
            ]
          : [
              ids + " · " + left + " 内夺回据点，中断敌军推进。",
              "Break their hold in " + left + " by taking a site back.",
            ];
      return attack
        ? [
            ids + " · 同时控制两处 " + HOLD_SECONDS + " 秒。",
            "Take and hold any two sites for " + HOLD_SECONDS + " seconds.",
          ]
        : [
            ids + " · 守住两处，阻止敌军突破。",
            "Deny the enemy their second site.",
          ];
    }
    return attack
      ? ["拿下 " + ids + "，继续推进。", "Take " + ids + " to advance."]
      : [
          "守住 " + ids + "，阻止敌军推进。",
          "Prevent the enemy from taking " + ids + ".",
        ];
  }
  if (g.mode === "conquest") {
    const points = g.world.points,
      own = points.filter((q) => q.owner === 1).length;
    const enemy = points.filter((q) => q.owner === -1).length;
    const balance = own + " : " + enemy;
    return own > enemy
      ? [
          balance + " · 守住优势，持续消耗敌方增援。",
          "You hold more flags. Defend the lead to drain enemy tickets.",
        ]
      : [
          balance + " · 夺取更多据点，扭转增援差距。",
          "Take more flags than the enemy to drain their tickets.",
        ];
  }
  if (g.escort?.sprint)
    return [
      "决胜航标 · 累计推进 " + SPRINT_METRES + " 米或直接送达。",
      "Push the last drone " + SPRINT_METRES + " m or reach the dock.",
    ];
  if (g.escort?.lanes.length > 1)
    return [
      "以人数优势北推，先送达两台航标。",
      "Outnumber rivals in the ring. Power a side relay to gain speed.",
    ];
  if (g.salvage && p.haul)
    return [
      "携带 " + p.haul + " 件 · 在蓝色回收站停留 " + BANK_TIME + " 秒。",
      "Return on foot. Stay at blue for " +
        BANK_TIME +
        " s to bank your cases.",
    ];
  if (g.signal) {
    const s = g.signal;
    if (s.side < 0) {
      if (s.uplink || s.reconnect)
        return [
          "瞄准红圈内的持标者。传输时命中一次就能清空进度。",
          "Hit the carrier in the red ring to reset an active upload.",
        ];
      return p.vehicle
        ? ["封锁红圈入口，拦截持标者。", "Block the approach to the red ring."]
        : [
            "按住 T，选右侧截击后松开。小队会抢占回程路口。",
            "Hold T, choose right and release to cut off the carrier.",
          ];
    }
    if (s.carrier === p)
      return s.uplink || s.reconnect
        ? [
            "留在蓝圈内，寻找掩护。被敌人击中会清空传输进度。",
            "Take cover inside blue. Enemy hits reset your upload.",
          ]
        : [
            "返回蓝圈守 " + UPLINK_TIME + " 秒，或面向附近队友按 E 交棒。",
            "Hold blue for " +
              UPLINK_TIME +
              " s or face a nearby ally and tap E to pass.",
          ];
    if (s.side === 1)
      return s.uplink || s.reconnect || p.vehicle
        ? [
            "掩护持标队友，压制朝蓝圈射击的敌人。",
            "Cover the carrier. Suppress fire into the blue ring.",
          ]
        : [
            "掩护队友，或靠近持标者，面向他按 E 接棒。",
            "Escort the carrier or face them up close and tap E to take over.",
          ];
    if (inbound(s)) {
      const zone =
        s.x > 0
          ? ["东侧", "east"]
          : s.x < 0
            ? ["西侧", "west"]
            : ["中路", "at centre"];
      return [
        "下一枚信标将在" + zone[0] + "落地。先抢掩体，再徒步拾取。",
        "Next landing: " + zone[1] + ". Take cover, then collect on foot.",
      ];
    }
    if (s.resetIn)
      return [
        "赶往掉落处，徒步捡回信标。",
        "Recover the dropped beacon on foot before it resets.",
      ];
    return [
      "徒步靠近信标即可拾取。面向队友按 E 交接，先传输三次获胜。",
      "Collect on foot. Face an ally and tap E to pass. First to 3 wins.",
    ];
  }
  if (g.mode === "skirmish")
    return [
      "先取得 " +
        g.goal +
        " 次击倒 · 我方还需 " +
        Math.max(0, g.goal - g.tickets.blue) +
        " 次。",
      "First team to " + g.goal + " wins. Help finish wounded enemies.",
    ];
  if (g.course?.current)
    return [
      "演练 " +
        (g.course.steps.indexOf(g.course.current) + 1) +
        " / " +
        g.course.steps.length +
        " · 按 K 可跳过当前项目。",
      "Follow the range instruction or press K to skip.",
    ];
  return MODES[g.mode].copy;
}

function fieldCard(item, texture) {
  const card = node("article", "");
  const patch = node("canvas", "");
  patch.width = 108;
  patch.height = 104;
  patch
    .getContext("2d")
    .drawImage(texture.image, 36, 56, 392, 380, 0, 0, 108, 104);
  const row = node("div", "");
  const label = node("strong", item.name.join(" / "));
  const reached = item.fraction >= 1;
  const count = node(
    "b",
    item.owned
      ? "✓"
      : reached
        ? "✓"
        : item.count + "/" + item.target + item.unit,
  );
  const status = item.owned
    ? "已拥有 / OWNED"
    : reached
      ? "已达成 / EARNED"
      : item.zh + " / " + item.en;
  row.append(label, count, node("span", status), node("i", ""));
  card.append(patch, row);
  card.style.setProperty(
    "--progress",
    (item.owned ? 100 : 100 * item.fraction) + "%",
  );
  card.classList.toggle("owned", item.owned);
  card.classList.toggle("complete", reached && !item.owned);
  return card;
}

function stat(label, n) {
  const cell = node("div", "");
  cell.append(node("span", label), node("b", n));
  return cell;
}

function practice(g, details) {
  const p = g.player,
    gun = armed(p);
  const mode = g.mode === "challenge";
  $("pauseTopic").textContent = mode
    ? "分段得分　/　10 s SPLITS"
    : "当前装备　/　EQUIPPED";
  if (mode) {
    details.replaceChildren(
      ...g.splits.map(({ score }, i) =>
        stat(
          formatTime(i * 10) + " – " + formatTime((i + 1) * 10),
          i * 10 <= g.time ? score : "—",
        ),
      ),
    );
  } else if (g.rainline?.equipped || g.rainline?.sight) {
    const { rack, sight } = g.rainline;
    const vehicle = sight?.battery;
    details.replaceChildren(
      stat("武器 / GEAR", vehicle ? "SQUALL" : "RL-12"),
      stat("变焦 / ZOOM", sight ? sight.zoom + "×" : "—"),
      stat(
        "余弹 / LEFT",
        vehicle
          ? BATTERY.tubes -
              (sight.order?.fired ??
                (vehicle.power.charge < 1 ? BATTERY.tubes : 0))
          : RAINLINE.tubes - rack.fired,
      ),
    );
  } else if (p.ride) {
    const v = p.ride;
    details.replaceChildren(
      stat("载具 / VEHICLE", v.chassis.code),
      stat("耐久 / HULL", Math.ceil(v.health)),
      stat("车载命中 / HITS", g.stats.vehicleHits),
    );
  } else {
    const ammo = p.inventory[p.weapon];
    details.replaceChildren(
      stat("装备 / GEAR", GEAR[p.weapon].name),
      stat("改装 / BUILD", BUILDS[gun.build].name.split(" / ")[1]),
      stat("弹药 / AMMO", ammo.mag + " / " + ammo.reserve),
    );
  }
}

export function pauseReport(g, finishes) {
  const {
    world: { map },
    stats: s,
  } = g;
  const range = isRange(g.mode);
  $("pauseArea").closest("section").dataset.area = map.id;
  $("pauseArea").textContent =
    map.name +
    " / " +
    map.en +
    (range ? "" : "　·　" + g.teamSize + " v " + g.teamSize);
  $("pauseClock").textContent =
    g.mode === "training"
      ? formatTime(Math.floor(g.time))
      : (g.overtime ? "OT " : "") +
        formatTime(g.blackout && g.overtime ? g.grace : g.remaining);
  $("pauseOperation").textContent = g.blackout
    ? blackoutTitle(g.blackout)
    : MODES[g.mode].title;
  const [zh, en] = nextMove(g);
  $("pausePlan").replaceChildren(zh, node("span", en));
  $("pauseTotals").replaceChildren(
    stat("得分 / SCORE", s.score),
    range
      ? stat("倒靶 / TARGETS", s.kills)
      : stat("击杀 / 阵亡 · K/D", s.kills + " / " + s.deaths),
    stat(
      "命中率 / ACC",
      s.shots ? Math.round((100 * s.hits) / s.shots) + "%" : "—",
    ),
    range ? stat("射击 / SHOTS", s.shots) : stat("支援 / SUPPORT", s.support),
  );
  const details = $("pauseDetails");
  details.classList.toggle("practice", range);
  if (range) return practice(g, details);
  const items = meritBoard(g, finishes.book);
  $("pauseTopic").textContent = "本局功勋 · 结算时解锁　/　MERITS AT MATCH END";
  details.replaceChildren(
    ...items.map((i) =>
      fieldCard(i, finishes.textures[finishes.standard + i.index]),
    ),
  );
}
