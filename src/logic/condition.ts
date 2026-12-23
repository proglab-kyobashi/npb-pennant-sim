import type { Player } from "../types/baseball";
import { ensureUtilityEligibleOnPlayer } from "./positions";

/** パワプロ風の調子（1=絶不調 … 5=絶好調） */
export type ConditionLevel = 1 | 2 | 3 | 4 | 5;

export const CONDITION_LEVELS: ConditionLevel[] = [1, 2, 3, 4, 5];

export const getConditionInfo = (level?: number) => {
  const n = Math.min(5, Math.max(1, Math.round(level ?? 3))) as ConditionLevel;
  switch (n) {
    case 5:
      return {
        level: n as ConditionLevel,
        label: "絶好調",
        short: "◎",
        className: "text-red-400 bg-red-950/50 border-red-500 font-black",
        barClass: "bg-red-500",
      };
    case 4:
      return {
        level: n as ConditionLevel,
        label: "好調",
        short: "○",
        className: "text-orange-400 bg-orange-950/40 border-orange-500 font-bold",
        barClass: "bg-orange-500",
      };
    case 3:
      return {
        level: n as ConditionLevel,
        label: "普通",
        short: "−",
        className: "text-yellow-300 bg-yellow-950/30 border-yellow-600 font-bold",
        barClass: "bg-yellow-500",
      };
    case 2:
      return {
        level: n as ConditionLevel,
        label: "不調",
        short: "△",
        className: "text-sky-400 bg-sky-950/40 border-sky-600 font-bold",
        barClass: "bg-sky-500",
      };
    default:
      return {
        level: 1 as ConditionLevel,
        label: "絶不調",
        short: "✕",
        className: "text-indigo-300 bg-indigo-950/50 border-indigo-500 font-black",
        barClass: "bg-indigo-500",
      };
  }
};

/** 調子による能力補正 */
export const getConditionModifier = (level?: number): number => {
  const n = Math.min(5, Math.max(1, Math.round(level ?? 3)));
  const table: Record<number, number> = {
    1: 0.82,
    2: 0.91,
    3: 1.0,
    4: 1.08,
    5: 1.16,
  };
  return table[n] ?? 1;
};

/** 蓄積疲労による能力補正（最大 -18%） */
export const getFatigueModifier = (fatigue?: number): number => {
  const f = Math.min(100, Math.max(0, fatigue ?? 0));
  return 1 - (f / 100) * 0.18;
};

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");

/**
 * 登板間隔表示。前回登板からの経過日数 = 中N。
 * 中5〜6が先発の標準。中3でも投げられるが疲労が増えやすい。
 */
export const getRestIntervalInfo = (p: Player) => {
  if (!isPitcher(p)) return null;
  const days = p.daysSinceLastPitch;
  if (days == null) {
    return {
      days: null as number | null,
      label: "未登板",
      hint: "間隔なし",
      className: "text-gray-400 bg-gray-900 border-gray-600",
      shortRest: false,
      ideal: true,
    };
  }
  const label = `中${days}`;
  if (days <= 2) {
    return {
      days,
      label,
      hint: "連投級・疲労大",
      className: "text-red-300 bg-red-950/50 border-red-600 font-bold",
      shortRest: true,
      ideal: false,
    };
  }
  if (days <= 3) {
    return {
      days,
      label,
      hint: "中3可・疲労しやすい",
      className: "text-orange-300 bg-orange-950/40 border-orange-600 font-bold",
      shortRest: true,
      ideal: false,
    };
  }
  if (days <= 4) {
    return {
      days,
      label,
      hint: "中4・やや短め",
      className: "text-yellow-300 bg-yellow-950/30 border-yellow-600",
      shortRest: false,
      ideal: false,
    };
  }
  if (days <= 6) {
    return {
      days,
      label,
      hint: "標準間隔",
      className: "text-lime-300 bg-lime-950/40 border-lime-700 font-bold",
      shortRest: false,
      ideal: true,
    };
  }
  return {
    days,
    label,
    hint: "十分休養",
    className: "text-cyan-300 bg-cyan-950/40 border-cyan-700",
    shortRest: false,
    ideal: true,
  };
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** 調子の持続試合数（5または6） */
const rollConditionDuration = () => (Math.random() < 0.5 ? 5 : 6);

const rollCondition = (fatigue: number, prev?: number): ConditionLevel => {
  const f = fatigue;
  // 疲労が高いほど低調子側に偏る
  const weights =
    f >= 70
      ? [28, 32, 25, 12, 3]
      : f >= 45
        ? [12, 28, 35, 20, 5]
        : f >= 25
          ? [6, 18, 40, 26, 10]
          : [4, 12, 38, 30, 16];

  // 前回調子の慣性
  const p = clamp(Math.round(prev ?? 3), 1, 5);
  const adjusted = weights.map((w, i) => {
    const level = i + 1;
    const dist = Math.abs(level - p);
    return w * (dist === 0 ? 1.35 : dist === 1 ? 1.1 : 0.85);
  });
  const total = adjusted.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < 5; i++) {
    r -= adjusted[i];
    if (r <= 0) return (i + 1) as ConditionLevel;
  }
  return 3;
};

export const ensureConditionFields = (p: Player): Player => {
  const hasCondition = p.condition != null;
  const condition = clamp(
    Math.round(hasCondition ? (p.condition as number) : 1 + Math.floor(Math.random() * 5)),
    1,
    5,
  );
  const conditionGamesLeft =
    p.conditionGamesLeft != null && p.conditionGamesLeft > 0
      ? clamp(Math.round(p.conditionGamesLeft), 1, 6)
      : rollConditionDuration();
  return ensureUtilityEligibleOnPlayer({
    ...p,
    condition,
    conditionGamesLeft,
    fatigue: clamp(p.fatigue ?? 0, 0, 100),
    daysSinceLastPitch: p.daysSinceLastPitch,
    daysSinceLastPlay: p.daysSinceLastPlay,
  });
};

/**
 * 試合と試合のあいだ（翌日）: 休養日＋1、疲労回復。
 * 調子は 5〜6 試合ごとに再抽選（毎試合は変えない）。
 */
export const advanceRestDay = (roster: Player[]): Player[] =>
  roster.map((raw) => {
    const p = ensureConditionFields(raw);
    const fatigue = p.fatigue ?? 0;
    const daysPitch = p.daysSinceLastPitch;
    const daysPlay = p.daysSinceLastPlay;

    const nextDaysPitch = daysPitch == null ? undefined : daysPitch + 1;
    const nextDaysPlay = daysPlay == null ? undefined : daysPlay + 1;

    // 休養が進むほど回復量が上がる（中5〜6でしっかり戻る）
    const restBonus = isPitcher(p)
      ? Math.min(18, 4 + (nextDaysPitch ?? 8) * 2.2)
      : Math.min(14, 5 + (nextDaysPlay ?? 3) * 1.5);
    const nextFatigue = clamp(fatigue - restBonus, 0, 100);

    const left = (p.conditionGamesLeft ?? 1) - 1;
    let nextCondition = p.condition ?? 3;
    let nextGamesLeft = left;
    if (left <= 0) {
      nextCondition = rollCondition(nextFatigue, p.condition);
      nextGamesLeft = rollConditionDuration();
    }

    return {
      ...p,
      daysSinceLastPitch: nextDaysPitch,
      daysSinceLastPlay: nextDaysPlay,
      fatigue: nextFatigue,
      condition: nextCondition,
      conditionGamesLeft: nextGamesLeft,
    };
  });

type Workload = {
  playerId: string;
  pitchedOuts: number;
  isStarterPitcher: boolean;
  playedAsFielder: boolean;
};

/**
 * 試合終了後: 登板・出場した選手に疲労を加算し、間隔をリセット。
 * 先発が中3以下で投げると疲労が大幅に増える。
 * 調子自体は試合終了では変えず、5〜6試合周期で advanceRestDay が更新する。
 */
export const applyPostGameForm = (roster: Player[], workloads: Workload[]): Player[] => {
  const map = new Map(workloads.map((w) => [w.playerId, w]));
  return roster.map((raw) => {
    const p = ensureConditionFields(raw);
    const w = map.get(p.id);
    if (!w) return p;

    let gain = 0;
    if (w.pitchedOuts > 0) {
      const inningsApprox = w.pitchedOuts / 3;
      const restDays = p.daysSinceLastPitch ?? 99;
      let shortRestMult = 1;
      if (w.isStarterPitcher) {
        if (restDays <= 2) shortRestMult = 2.6;
        else if (restDays <= 3) shortRestMult = 2.1; // 中3
        else if (restDays <= 4) shortRestMult = 1.45; // 中4
        else shortRestMult = 1.0; // 中5+
      } else {
        // 中継ぎの連投
        if (restDays <= 0) shortRestMult = 1.8;
        else if (restDays <= 1) shortRestMult = 1.35;
      }
      gain += inningsApprox * (w.isStarterPitcher ? 4.2 : 5.5) * shortRestMult;
      // 長投追加
      if (w.pitchedOuts >= 21) gain += 8;
    }
    if (w.playedAsFielder) {
      gain += 4 + Math.random() * 4;
    }

    const nextFatigue = clamp((p.fatigue ?? 0) + gain, 0, 100);

    return {
      ...p,
      fatigue: nextFatigue,
      daysSinceLastPitch: w.pitchedOuts > 0 ? 0 : p.daysSinceLastPitch,
      daysSinceLastPlay: w.playedAsFielder || w.pitchedOuts > 0 ? 0 : p.daysSinceLastPlay,
    };
  });
};

/** スタミナ表示（今試合の球数＋蓄積疲労＋登板間隔） */
export const getPitcherStaminaInfo = (p: Player) => {
  const pitchOuts = p.gameStats?.pitchOuts || 0;
  const isStarterRole = p.pitcherRole === "先発";
  const baseLimit = isStarterRole ? 15 + (p.pitchStamina || 50) * 0.25 : 3 + (p.pitchStamina || 50) * 0.08;
  const fatigue = p.fatigue ?? 0;
  const restDays = p.daysSinceLastPitch ?? 99;
  // 短間隔・高疲労だとスタミナ上限が早く来る
  let limitMult = 1 - fatigue * 0.004;
  if (isStarterRole && restDays <= 3) limitMult *= 0.82;
  else if (isStarterRole && restDays <= 4) limitMult *= 0.9;
  const limit = baseLimit * limitMult;

  if (pitchOuts <= limit) {
    const pct = Math.round(100 - fatigue * 0.35);
    return {
      pct: clamp(pct, 55, 100),
      label: fatigue >= 55 ? "蓄積疲労" : "万全",
      color:
        fatigue >= 55
          ? "text-orange-300 bg-orange-950/40 border-orange-700"
          : "text-green-400 bg-green-950/40 border-green-800",
    };
  }
  const ratio = Math.min(1, (pitchOuts - limit) * 0.05);
  const pct = Math.round(100 - ratio * 80 - fatigue * 0.2);
  const label = pct > 70 ? "平気" : pct > 40 ? "疲労" : "限界";
  const color =
    pct > 70 ? "text-yellow-400 bg-yellow-950/40 border-yellow-800" : "text-red-400 bg-red-950/40 border-red-800";
  return { pct: clamp(pct, 15, 100), label, color };
};
