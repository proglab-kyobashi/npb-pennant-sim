import type { Player, PlayerStats } from "../types/baseball";
import { createInitialStats } from "./stats";
import { getPlayerAge } from "./playerProfile";

const STAT_KEYS: (keyof PlayerStats)[] = [
  "games",
  "atBats",
  "hits",
  "doubles",
  "triples",
  "homeRuns",
  "rbis",
  "steals",
  "stealAttempts",
  "outs",
  "walks",
  "pitchOuts",
  "pitchHits",
  "pitchHrs",
  "pitchRuns",
  "pitchEarnedRuns",
  "pitchWalks",
  "pitchWins",
  "pitchLosses",
  "pitchHolds",
  "pitchSaves",
  "pitchStarts",
  "pitchCompleteGames",
  "pitchShutouts",
  "pitchStrikeouts",
];

const num = (stats: PlayerStats | undefined, key: keyof PlayerStats): number =>
  Number(stats?.[key] ?? 0);

/** 2つの成績を足す */
export const addStats = (a: PlayerStats | undefined, b: PlayerStats | undefined): PlayerStats => {
  const out = createInitialStats();
  for (const key of STAT_KEYS) {
    (out as unknown as Record<string, number>)[key] = num(a, key) + num(b, key);
  }
  return out;
};

/** 表示用の通算。careerStats が無い旧セーブは今季成績をそのまま通算とみなす */
export const careerTotals = (player: Player): PlayerStats =>
  player.careerStats ? addStats(player.careerStats, player.stats) : { ...createInitialStats(), ...player.stats };

export const seasonStats = (player: Player): PlayerStats => ({
  ...createInitialStats(),
  ...player.stats,
});

const hashId = (id: string): number => {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

/** 初年度セーブ向け。入団年齢をずらして、在籍8年のFA資格者が一度に増えすぎないようにする */
export const inferredServiceYears = (player: Player): number => {
  const age = getPlayerAge(player);
  const h = hashId(`${player.id}:svc`);
  if (player.isForeign) return 1 + (h % 6);
  const debutAge = 21 + (h % 4);
  return Math.max(0, Math.min(16, age - debutAge));
};

/**
 * 在籍年数を埋める。
 * 通算がまだ無い初年度は、昔の「年齢-18」だとFAが多すぎるので推定し直す。
 * ドラフト・新外国人の0年はそのまま残す。
 */
export const ensureServiceYears = (player: Player): Player => {
  if (player.serviceYears === 0) return { ...player, serviceYears: 0 };
  if (player.careerStats && typeof player.serviceYears === "number" && Number.isFinite(player.serviceYears)) {
    return { ...player, serviceYears: Math.max(0, Math.round(player.serviceYears)) };
  }
  if (!player.careerStats) {
    return { ...player, serviceYears: inferredServiceYears(player) };
  }
  if (typeof player.serviceYears === "number" && Number.isFinite(player.serviceYears)) {
    return { ...player, serviceYears: Math.max(0, Math.round(player.serviceYears)) };
  }
  return { ...player, serviceYears: inferredServiceYears(player) };
};

export const getServiceYears = (player: Player): number =>
  ensureServiceYears(player).serviceYears ?? 0;

/** 今季成績を通算へ足し、今季を空にする */
export const archiveSeasonStats = (player: Player): Player => {
  const withYears = ensureServiceYears(player);
  return {
    ...withYears,
    careerStats: careerTotals(withYears),
    stats: createInitialStats(),
  };
};

export const isFaEligible = (player: Player): boolean => getServiceYears(player) >= 8;
