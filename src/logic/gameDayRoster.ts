import type { Player } from "../types/baseball";
import { isInjured } from "./injuries";
import { getPitchingAbilityScore } from "./pitcherRoles";

/** 一軍登録31名のうち、試合当日に出場できないベンチ外枠（投手の休み用） */
export const BENCH_OUT_SLOTS = 6;
/** 試合当日にベンチ入りできる上限（31 − 6） */
export const ACTIVE_GAME_DAY_LIMIT = 25;

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");

export const getFirstTeamPlayers = (roster: Player[]) =>
  roster.filter((p) => (p.rosterStatus || "二軍") === "一軍");

export const getFirstTeamPitchers = (roster: Player[]) =>
  getFirstTeamPlayers(roster).filter(isPitcher);

/** 一軍人数に応じたベンチ外目標人数（最大6、出場枠25を超えない） */
export const getBenchOutTargetCount = (firstTeamCount: number): number =>
  Math.min(BENCH_OUT_SLOTS, Math.max(0, firstTeamCount - ACTIVE_GAME_DAY_LIMIT));

/**
 * 本日のベンチ外を自動提案（投手のみ）。
 * 優先: 登板予定外の先発 → 不足分は他の一軍投手（能力下位）。
 */
export const suggestBenchOutIds = (
  roster: Player[],
  protectedIds: Iterable<string> = [],
): string[] => {
  const protectedSet = new Set(protectedIds);
  const first = getFirstTeamPlayers(roster);
  const target = getBenchOutTargetCount(first.length);
  if (target <= 0) return [];

  const picked: string[] = [];
  const tryAdd = (p: Player) => {
    if (picked.length >= target) return;
    if (!isPitcher(p)) return;
    if (protectedSet.has(p.id) || picked.includes(p.id)) return;
    picked.push(p.id);
  };

  const firstPitchers = first.filter(isPitcher);

  /** 短い登板間隔・高疲労の先発を優先してベンチ外へ（中5〜6確保の目安） */
  const restPriority = (p: Player) => {
    const days = p.daysSinceLastPitch;
    const restScore = days == null ? 50 : days; // 未登板は余裕あり扱い
    return restScore * 10 - (p.fatigue ?? 0);
  };

  const restingStarters = firstPitchers
    .filter((p) => p.pitcherRole === "先発" && !protectedSet.has(p.id))
    .sort((a, b) => {
      const d = restPriority(a) - restPriority(b);
      if (d !== 0) return d;
      return getPitchingAbilityScore(a) - getPitchingAbilityScore(b);
    });
  restingStarters.forEach(tryAdd);

  if (picked.length < target) {
    const leftovers = firstPitchers
      .filter((p) => !protectedSet.has(p.id) && !picked.includes(p.id))
      .sort((a, b) => {
        const d = restPriority(a) - restPriority(b);
        if (d !== 0) return d;
        return getPitchingAbilityScore(a) - getPitchingAbilityScore(b);
      });
    leftovers.forEach(tryAdd);
  }

  return picked.slice(0, target);
};

export const applyBenchOutFlags = (roster: Player[], benchOutIds: Iterable<string>): Player[] => {
  const set = new Set(benchOutIds);
  return roster.map((p) => {
    const onFirst = (p.rosterStatus || "二軍") === "一軍";
    // ベンチ外は投手のみ（野手は常にクリア）
    return {
      ...p,
      isBenchOut: onFirst && isPitcher(p) && set.has(p.id),
    };
  });
};

/** スタメン（出場予定）を保護してベンチ外を自動設定（投手のみ） */
export const autoAssignBenchOut = (roster: Player[], activePlayers: Player[]): Player[] => {
  const protectedIds = activePlayers.map((p) => p.id).filter(Boolean);
  return applyBenchOutFlags(roster, suggestBenchOutIds(roster, protectedIds));
};

/** 先発として登板できる最短間隔（中4） */
export const MIN_STARTER_REST_DAYS = 4;

/**
 * 次の試合の先発をローテ順（一軍先発のロースター並び順）で選ぶ。
 * 前回先発の次の投手から順に、中4以上空いている先発を選ぶ。
 * 全員が中3以下なら、最も休養できている先発を選ぶ。先発が一軍にいなければ null。
 */
export const pickNextRotationStarter = (roster: Player[], previousStarterId?: string): Player | null => {
  const rotation = getFirstTeamPitchers(roster).filter(
    (p) => p.pitcherRole === "先発" && !isInjured(p) && !((p.illnessGamesLeft ?? 0) > 0),
  );
  if (rotation.length === 0) return null;

  const restOf = (p: Player) => p.daysSinceLastPitch ?? Number.POSITIVE_INFINITY;
  const prevIdx = previousStarterId ? rotation.findIndex((p) => p.id === previousStarterId) : -1;
  const ordered = rotation.map((_, i) => rotation[(prevIdx + 1 + i) % rotation.length]);

  const ready = ordered.find((p) => restOf(p) >= MIN_STARTER_REST_DAYS);
  if (ready) return ready;
  return ordered.reduce((best, p) => (restOf(p) > restOf(best) ? p : best), ordered[0]);
};

export const countBenchOut = (roster: Player[]) =>
  getFirstTeamPlayers(roster).filter((p) => p.isBenchOut).length;

export const isGameDayEligible = (p: Player) =>
  (p.rosterStatus || "二軍") === "一軍" && !p.isBenchOut && !isInjured(p) && !((p.illnessGamesLeft ?? 0) > 0);

/**
 * ベンチ外の手動トグル（投手のみ）。
 */
export const toggleBenchOutPlayer = (
  roster: Player[],
  playerId: string,
  protectedIds: Iterable<string> = [],
): { ok: true; roster: Player[] } | { ok: false; error: string } => {
  const protectedSet = new Set(protectedIds);
  const player = roster.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: "選手が見つかりません。" };
  if ((player.rosterStatus || "二軍") !== "一軍") {
    return { ok: false, error: "ベンチ外は一軍登録選手のみ設定できます。" };
  }
  if (!isPitcher(player)) {
    return { ok: false, error: "ベンチ外は投手のみ設定できます（野手は常に出場可能枠です）。" };
  }
  if (protectedSet.has(playerId) && !player.isBenchOut) {
    return { ok: false, error: "本日のスタメン／登板投手はベンチ外にできません。" };
  }

  const firstCount = getFirstTeamPlayers(roster).length;
  const target = getBenchOutTargetCount(firstCount);
  const currentOut = countBenchOut(roster);

  if (!player.isBenchOut && currentOut >= target) {
    return {
      ok: false,
      error: `ベンチ外は最大${target}名です（投手の休み用）。先に他投手のベンチ外を解除してください。`,
    };
  }

  return {
    ok: true,
    roster: roster.map((p) => (p.id === playerId ? { ...p, isBenchOut: !p.isBenchOut } : p)),
  };
};
