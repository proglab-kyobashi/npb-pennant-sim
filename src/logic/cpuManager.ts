import type { Player, RelieverUsage, StarterUsage } from "../types/baseball";
import { getConditionModifier, getFatigueModifier, getPitcherStaminaInfo } from "./condition";
import { getPitchingAbilityScore } from "./pitcherRoles";
import { canPlayerPlayPosition } from "./positions";
import { getFielderUsage, getRelieverUsage } from "./usage";

/** CPU の交代判断（どの打順枠に誰を入れるか、その理由） */
export interface CpuSubstitution {
  activeIndex: number;
  incoming: Player;
  reason: string;
}

/** 1試合で CPU が使う代打・代走の上限 */
export const CPU_PINCH_HITTER_LIMIT = 3;
export const CPU_PINCH_RUNNER_LIMIT = 2;

const formOf = (p: Player) => getConditionModifier(p.condition) * getFatigueModifier(p.fatigue);
/** 救援投手の起用しやすさ（能力×調子・疲労、前日登板は割り引く） */
const relieverScore = (p: Player) =>
  getPitchingAbilityScore(p) * formOf(p) - (p.daysSinceLastPitch === 0 ? 15 : 0);
const battingScore = (p: Player) => ((p.contact || 0) + (p.power || 0) * 0.8) * formOf(p);

const maxBy = <T,>(list: T[], score: (x: T) => number): T | undefined =>
  list.reduce<T | undefined>((best, x) => (best === undefined || score(x) > score(best) ? x : best), undefined);
const minBy = <T,>(list: T[], score: (x: T) => number): T | undefined => maxBy(list, (x) => -score(x));

export interface PitchingChangeContext {
  pitcher: Player;
  /** この試合の先発投手か（役割が中継ぎでも先発した日は先発として扱う） */
  isStarter: boolean;
  /** 先発の起用設定（先発のときだけ使う） */
  starterUsage?: StarterUsage;
  /** 今投げている救援投手の起用設定 */
  relieverUsage?: RelieverUsage;
  /** ベンチにいて登板できる投手（relieverUsage を含む） */
  bullpen: Player[];
  inning: number;
  runnersOn: number;
  /** イニングの先頭打者を迎える場面か */
  isInningStart: boolean;
  /** 守備側から見た点差（プラスならリード） */
  lead: number;
  /** 次の打者の打席（ワンポイント判断用） */
  batterBats?: "右" | "左";
}

/** 先発の起用設定ごとの降板の目安 */
const STARTER_LIMITS: Record<StarterUsage, { emergencyStamina: number; maxPitches: number; tiredStamina: number; pitches: number }> = {
  condition: { emergencyStamina: 30, maxPitches: 125, tiredStamina: 50, pitches: 105 },
  complete: { emergencyStamina: 20, maxPitches: 135, tiredStamina: 35, pitches: 125 },
  staminaLimit: { emergencyStamina: 15, maxPitches: 140, tiredStamina: 25, pitches: 130 },
  staminaSave: { emergencyStamina: 45, maxPitches: 110, tiredStamina: 70, pitches: 85 },
  win: { emergencyStamina: 30, maxPitches: 125, tiredStamina: 50, pitches: 105 },
};

/** 場面に合う救援を起用設定から選ぶ。合う設定の投手がいなければ従来の判断で選ぶ */
const pickReliever = (pool: Player[], inning: number, lead: number, forCloser: boolean): Player | undefined => {
  const byUsage = (u: RelieverUsage) => pool.filter((p) => getRelieverUsage(p) === u);
  const isCloserLike = (p: Player) => getRelieverUsage(p) === "closer" || p.pitcherRole === "抑え";
  let order: RelieverUsage[];
  if (forCloser || (inning >= 9 && lead >= 1 && lead <= 3)) order = ["closer"];
  else if (inning >= 9 && lead === 0) order = ["closer", "ace", "close"];
  else if (lead <= -4 || lead >= 5) order = ["mopUp", "behind", "omakase"];
  else if (lead < 0) order = ["behind", "omakase", "mopUp"];
  else if (inning >= 8) order = ["ace", "close", "omakase"];
  else if (inning >= 6) order = ["close", "ace", "omakase"];
  else order = ["behind", "omakase", "close"];

  for (const u of order) {
    const cands = byUsage(u);
    if (cands.length > 0) return u === "mopUp" ? minBy(cands, relieverScore) : maxBy(cands, relieverScore);
  }

  // 抑え・守護神は9回以降の同点・リード時まで温存。ワンポイントは通常の継投では使わない
  const keepCloser = !(inning >= 9 && lead >= 0);
  const general = pool.filter((p) => (!keepCloser || !isCloserLike(p)) && getRelieverUsage(p) !== "onePoint");
  const candidates = general.length > 0 ? general : pool;
  if (lead <= -4) return minBy(candidates, relieverScore);
  if (inning <= 5) return maxBy(candidates, (p) => (p.pitchStamina ?? 50) * formOf(p));
  return maxBy(candidates, relieverScore);
};

/** 投手交代の判断。交代しないなら null */
export const decidePitchingChange = (ctx: PitchingChangeContext): CpuSubstitution | null => {
  const { pitcher, isStarter, bullpen, inning, runnersOn, isInningStart, lead } = ctx;
  if (bullpen.length === 0) return null;

  const gs = pitcher.gameStats;
  const pitchCount = gs?.pitchCount ?? 0;
  const runsAllowed = gs?.pitchRuns ?? 0;
  const outsRecorded = gs?.pitchOuts ?? 0;
  const battersFaced = gs?.battersFaced ?? 0;
  const stamina = getPitcherStaminaInfo(pitcher).pct;
  const starterUsage = ctx.starterUsage ?? "condition";
  const relieverUsage = ctx.relieverUsage ?? (pitcher.pitcherRole === "抑え" ? "closer" : "omakase");
  const isCloser = !isStarter && (relieverUsage === "closer" || pitcher.pitcherRole === "抑え");
  const isSaveSituation = inning >= 9 && lead >= 1 && lead <= 3;
  const isClose = Math.abs(lead) <= 3;
  const relievers = bullpen.filter((p) => p.pitcherRole !== "先発");
  const pool = relievers.length > 0 ? relievers : bullpen;
  const hasCloser = pool.some((p) => getRelieverUsage(p) === "closer" || p.pitcherRole === "抑え");

  // 先発は起用設定で目安が変わる。調子次第は調子で球数の目安を前後させる
  const limits = STARTER_LIMITS[starterUsage];
  const conditionShift = starterUsage === "condition" ? ((pitcher.condition ?? 3) - 3) * 8 : 0;
  const starterPitches = limits.pitches + conditionShift;
  const completeKeeps = starterUsage === "complete" && stamina > 40 && runsAllowed <= 2;

  // 救援の起用設定ごとの交代の目安（アウト数・球数）
  const isWinningPattern = inning >= 7 && lead >= 1 && lead <= 3;
  const relieverOutLimit =
    relieverUsage === "ace" ? 6
    : relieverUsage === "behind" ? 6
    : relieverUsage === "mopUp" ? 9
    : relieverUsage === "close" ? 3
    : isWinningPattern ? 3 : 6;
  const relieverPitchLimit = relieverUsage === "mopUp" ? 50 : relieverUsage === "ace" ? 40 : 35;

  let reason: string | null = null;
  let forCloser = false;
  let onePointIn: Player | undefined;

  if (isStarter) {
    if (stamina <= limits.emergencyStamina) reason = "疲れが見えたため";
    else if (pitchCount >= limits.maxPitches) reason = `球数が${pitchCount}球に達したため`;
    else if (runsAllowed >= (starterUsage === "complete" ? 7 : 6)) reason = `${runsAllowed}失点と打ち込まれたため`;
    else if (
      !isInningStart && runsAllowed >= (starterUsage === "condition" && (pitcher.condition ?? 3) <= 2 ? 3 : 4)
      && inning <= 6 && runnersOn >= 2 && starterUsage !== "staminaLimit" && starterUsage !== "complete"
    ) reason = "ピンチを迎えたため";
    else if (isInningStart) {
      if (isSaveSituation && hasCloser && !completeKeeps) {
        reason = "守護神を投入";
        forCloser = true;
      } else if (starterUsage === "win" && inning >= 6 && lead >= 1 && outsRecorded >= 15) {
        reason = "勝利投手の権利を持って降板";
      } else if (stamina <= limits.tiredStamina) reason = "スタミナ切れのため";
      else if (pitchCount >= starterPitches) reason = `球数${pitchCount}球で降板`;
      else if (starterUsage === "staminaSave" && inning >= 6) reason = "スタミナを温存して継投";
      else if ((starterUsage === "condition" || starterUsage === "win") && inning >= 7 && isClose && pitchCount >= 95) reason = "終盤の継投策";
      else if ((starterUsage === "condition" || starterUsage === "win") && inning >= 8 && lead >= 1 && lead <= 3 && pitchCount >= 85) reason = "勝ちパターンの継投";
    }
  } else {
    if (stamina <= 30) reason = "疲れが見えたため";
    else if (relieverUsage === "onePoint" && battersFaced >= 1) reason = "ワンポイントの役目を終えて";
    else if (runsAllowed >= 3 && runnersOn >= 1) reason = "流れを断ち切るため";
    else if (isInningStart) {
      if (isSaveSituation && !isCloser && hasCloser) {
        reason = "守護神を投入";
        forCloser = true;
      } else if (!isCloser && (outsRecorded >= relieverOutLimit || pitchCount >= relieverPitchLimit)) reason = "継投";
      else if (isCloser && outsRecorded >= 3) reason = "継投";
    }
  }

  // ワンポイント：終盤のピンチで右投手が左打者を迎えたら、左のワンポイントを送る
  if (!reason && !isInningStart && ctx.batterBats === "左" && pitcher.throws !== "左" && inning >= 6 && runnersOn >= 1 && isClose
    && !isCloser && !(isStarter && pitchCount < 80)) {
    onePointIn = maxBy(
      pool.filter((p) => getRelieverUsage(p) === "onePoint" && p.throws === "左"),
      relieverScore,
    );
    if (onePointIn) reason = "左打者にワンポイント";
  }
  if (!reason) return null;

  const incoming = onePointIn ?? pickReliever(pool, inning, lead, forCloser);
  return incoming ? { activeIndex: 9, incoming, reason } : null;
};

export interface PinchHitContext {
  batter: Player;
  battingIndex: number;
  positionIndex: number;
  /** ベンチにいて出場できる野手 */
  bench: Player[];
  inning: number;
  /** 打撃側から見たビハインド点差（プラスなら負けている） */
  deficit: number;
  hasRunnerInScoringPosition: boolean;
  usedCount: number;
}

/** 代打の判断。終盤の接戦で使う。「代打」設定の選手は少し早い回から最優先で送る */
export const decidePinchHitter = (ctx: PinchHitContext): CpuSubstitution | null => {
  const { batter, bench, inning, deficit, hasRunnerInScoringPosition } = ctx;
  if (ctx.usedCount >= CPU_PINCH_HITTER_LIMIT) return null;
  if (deficit < 0 || deficit > 3) return null;

  const eligible = bench.filter((p) => canPlayerPlayPosition(p, ctx.positionIndex));
  const specialists = eligible.filter((p) => getFielderUsage(p) === "pinchHitter");
  const ace = maxBy(specialists, battingScore);
  const chance = hasRunnerInScoringPosition ? "チャンスで代打の切り札" : "終盤の反撃へ代打の切り札";
  if (ace && (inning >= 7 || (inning >= 6 && hasRunnerInScoringPosition)) && battingScore(ace) >= battingScore(batter)) {
    return { activeIndex: ctx.battingIndex, incoming: ace, reason: chance };
  }

  if (inning < 7) return null;
  if (!hasRunnerInScoringPosition && inning < 8) return null;
  const others = eligible.filter((p) => getFielderUsage(p) !== "pinchRunner");
  const best = maxBy(others, battingScore);
  if (!best || battingScore(best) - battingScore(batter) < 12) return null;
  return {
    activeIndex: ctx.battingIndex,
    incoming: best,
    reason: hasRunnerInScoringPosition ? "チャンスで勝負の代打" : "終盤の反撃へ代打",
  };
};

export interface PinchRunContext {
  runner: Player;
  runnerIndex: number;
  positionIndex: number;
  bench: Player[];
  inning: number;
  deficit: number;
  usedCount: number;
}

/** 代走の判断。終盤の接戦で、鈍足の走者に俊足の控え（「代走」設定を優先）を送る */
export const decidePinchRunner = (ctx: PinchRunContext): CpuSubstitution | null => {
  const { runner, bench, inning, deficit } = ctx;
  if (ctx.usedCount >= CPU_PINCH_RUNNER_LIMIT) return null;
  if (inning < 7 || deficit < 0 || deficit > 2) return null;

  const eligible = bench.filter((p) => canPlayerPlayPosition(p, ctx.positionIndex));
  const specialist = maxBy(
    eligible.filter((p) => getFielderUsage(p) === "pinchRunner" && (p.speed || 0) - (runner.speed || 0) >= 10),
    (p) => p.speed || 0,
  );
  if (specialist && (inning >= 8 || deficit <= 1)) {
    return { activeIndex: ctx.runnerIndex, incoming: specialist, reason: "勝負どころで代走の切り札" };
  }

  if (inning < 8 || deficit > 1 || (runner.speed || 0) >= 50) return null;
  const best = maxBy(
    eligible.filter((p) => (p.speed || 0) >= 65 && (p.speed || 0) - (runner.speed || 0) >= 20),
    (p) => p.speed || 0,
  );
  return best ? { activeIndex: ctx.runnerIndex, incoming: best, reason: "俊足の代走" } : null;
};
