import type { FielderUsage, Player } from "../types/baseball";
import { getConditionModifier, getFatigueModifier } from "./condition";
import { canPlayerPlayPosition } from "./positions";
import { getFielderUsage } from "./usage";

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const formScore = (p: Player) =>
  ((p.contact || 0) + (p.power || 0) * 0.8 + (p.speed || 0) * 0.2) * getConditionModifier(p.condition) * getFatigueModifier(p.fatigue);

/** 相手先発の左右に合っているか（対左・対右専用以外はいつでも可） */
const fitsMatchup = (usage: FielderUsage, opponentThrows: "右" | "左") =>
  !(usage === "vsLeft" && opponentThrows !== "左") && !(usage === "vsRight" && opponentThrows !== "右");

export interface LineupUsageInput {
  /** 打順0〜8（野手）＋9（投手） */
  players: Player[];
  /** 起用設定・調子を含む最新のロースター */
  roster: Player[];
  opponentThrows: "右" | "左";
  /** 打順 idx の選手が守っている守備位置 */
  positionIndexOf: (p: Player, idx: number) => number;
  positionName: (posIdx: number) => string;
}

/**
 * 野手の起用設定に合わせて試合前のスタメンを入れ替える。
 * - 対左専用・対右専用：相手先発の左右に合わなければ控えと交代
 * - 不調時入れ替え：不調・絶不調なら交代
 * - 調子次第：不調なら交代。控えに好調で打力の高い選手がいれば交代
 * - 対左・対右専用の控えは、相手先発に合えばレギュラー以外の選手と入れ替わる
 * 代わりは同じ守備位置を守れる一軍の控え野手から選ぶ（代打・代走の専門家は最後の手段）。
 */
export const applyFielderUsageToLineup = (input: LineupUsageInput): { players: Player[]; notices: string[] } => {
  const { roster, opponentThrows, positionIndexOf, positionName } = input;
  const players = [...input.players];
  const notices: string[] = [];
  const latest = (p: Player) => roster.find((r) => r.id === p.id) ?? p;
  const inLineup = new Set(players.map((p) => p.id));
  let bench = roster.filter(
    (p) =>
      (p.rosterStatus || "二軍") === "一軍" &&
      !p.isBenchOut &&
      !isPitcher(p) &&
      !inLineup.has(p.id) &&
      !((p.illnessGamesLeft ?? 0) > 0) &&
      !((p.injuryGamesLeft ?? 0) > 0),
  );

  const pickSub = (posIdx: number) => {
    const ok = bench.filter((c) => canPlayerPlayPosition(c, posIdx) && fitsMatchup(getFielderUsage(c), opponentThrows) && (c.condition ?? 3) >= 3);
    const preferred = ok.filter((c) => !["pinchHitter", "pinchRunner"].includes(getFielderUsage(c)));
    const pool = preferred.length > 0 ? preferred : ok;
    return pool.reduce<Player | undefined>((best, c) => (!best || formScore(c) > formScore(best) ? c : best), undefined);
  };
  const replace = (idx: number, posIdx: number, sub: Player, why: string) => {
    const out = players[idx];
    players[idx] = { ...sub, currentPositionIndex: posIdx };
    bench = bench.filter((c) => c.id !== sub.id).concat(latest(out));
    notices.push(`${out.name}（${why}）に代わり${sub.name}が${positionName(posIdx)}でスタメン`);
  };

  for (let idx = 0; idx < 9; idx++) {
    const current = players[idx];
    if (!current || current.id.startsWith("dummy-")) continue;
    const p = latest(current);
    const usage = getFielderUsage(p);
    const cond = p.condition ?? 3;
    const posIdx = positionIndexOf(current, idx);
    let why: string | null = null;
    if (usage === "vsLeft" && opponentThrows !== "左") why = "対左専用のため右投手には温存";
    else if (usage === "vsRight" && opponentThrows !== "右") why = "対右専用のため左投手には温存";
    else if ((usage === "slumpSwap" || usage === "condition") && cond <= 2) why = cond <= 1 ? "絶不調" : "不調";
    if (why) {
      const sub = pickSub(posIdx);
      if (sub) replace(idx, posIdx, sub, why);
      continue;
    }
    if (usage === "condition") {
      const sub = pickSub(posIdx);
      if (sub && (sub.condition ?? 3) >= 4 && formScore(sub) > formScore(p) * 1.1) replace(idx, posIdx, sub, "好調の控えを起用");
    }
  }

  // 相手先発に合った対左・対右専用の控えを、レギュラー以外の打力の低い選手と入れ替える
  const specialists = bench.filter((c) => {
    const u = getFielderUsage(c);
    return ((u === "vsLeft" && opponentThrows === "左") || (u === "vsRight" && opponentThrows === "右")) && (c.condition ?? 3) >= 3;
  });
  for (const sp of specialists) {
    let target = -1;
    for (let idx = 0; idx < 9; idx++) {
      const cur = players[idx];
      if (!cur || cur.id.startsWith("dummy-")) continue;
      const u = getFielderUsage(latest(cur));
      if (u === "regular" || u === getFielderUsage(sp)) continue;
      if (!canPlayerPlayPosition(sp, positionIndexOf(cur, idx))) continue;
      if (formScore(sp) <= formScore(latest(cur))) continue;
      if (target < 0 || formScore(latest(cur)) < formScore(latest(players[target]))) target = idx;
    }
    if (target >= 0) {
      replace(target, positionIndexOf(players[target], target), sp, opponentThrows === "左" ? "対左投手用の起用" : "対右投手用の起用");
    }
  }

  return { players, notices };
};
