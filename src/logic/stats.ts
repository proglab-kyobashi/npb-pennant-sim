import type { GamePlayerStats, Player, PlayerStats } from "../types/baseball";

export const createInitialStats = (): PlayerStats => ({
  games: 0,
  atBats: 0,
  hits: 0,
  doubles: 0,
  triples: 0,
  homeRuns: 0,
  rbis: 0,
  steals: 0,
  stealAttempts: 0,
  outs: 0,
  walks: 0,
  pitchOuts: 0,
  pitchHits: 0,
  pitchHrs: 0,
  pitchRuns: 0,
  pitchWalks: 0,
  pitchWins: 0,
  pitchLosses: 0,
  pitchHolds: 0,
  pitchSaves: 0,
  pitchStrikeouts: 0,
});

export const createInitialGameStats = (): GamePlayerStats => ({
  atBats: 0,
  hits: 0,
  doubles: 0,
  triples: 0,
  homeRuns: 0,
  rbis: 0,
  steals: 0,
  stealAttempts: 0,
  outs: 0,
  walks: 0,
  pitchOuts: 0,
  pitchHits: 0,
  pitchHrs: 0,
  pitchRuns: 0,
  pitchWalks: 0,
  pitchWins: 0,
  pitchLosses: 0,
  pitchHolds: 0,
  pitchSaves: 0,
});

export const getBattingAvg = (hits: number, atBats: number) => {
  if (atBats === 0) return ".000";
  const avg = hits / atBats;
  if (avg >= 1) return avg.toFixed(3);
  return avg.toFixed(3).substring(1);
};

export const getInningsPitched = (outs: number) => {
  const innings = Math.floor(outs / 3);
  const fraction = outs % 3;
  if (fraction === 0) return `${innings}`;
  return `${innings} ${fraction}/3`;
};

export const getERA = (runs: number, outs: number) => {
  if (outs === 0) return "0.00";
  const era = (runs * 27) / outs;
  return era.toFixed(2);
};

export const getERADifference = (stats: PlayerStats, gs: GamePlayerStats) => {
  const afterRuns = stats.pitchRuns;
  const afterOuts = stats.pitchOuts;
  const afterERAVal = afterOuts === 0 ? 0 : (afterRuns * 27) / afterOuts;

  const beforeRuns = Math.max(0, afterRuns - (gs.pitchRuns || 0));
  const beforeOuts = Math.max(0, afterOuts - (gs.pitchOuts || 0));
  const beforeERAVal = beforeOuts === 0 ? 0 : (beforeRuns * 27) / beforeOuts;

  const beforeStr = beforeOuts === 0 ? "---" : beforeERAVal.toFixed(2);
  const afterStr = afterERAVal.toFixed(2);
  const diffVal = afterERAVal - beforeERAVal;

  return {
    beforeERA: beforeStr,
    afterERA: afterStr,
    diff: diffVal,
    hasPriorStats: beforeOuts > 0,
  };
};

/** 凡打がエラーになる確率（三振以外のアウト1つあたり） */
export const FIELDING_ERROR_CHANCE = 0.03;

/**
 * 1プレーの得点のうち自責点になる数。
 * - エラーによるプレーの得点は自責にならない
 * - エラーで出塁した走者の得点は自責にならない
 * - エラーがなければ3アウトだった（アウト数＋エラー数が3以上）後の得点は自責にならない
 */
export const countEarnedRuns = (
  scorers: ReadonlyArray<{ reachedOnError?: boolean }>,
  outsBeforePlay: number,
  errorOutsThisInning: number,
  isErrorPlay = false,
): number => {
  if (isErrorPlay) return 0;
  if (outsBeforePlay + errorOutsThisInning >= 3) return 0;
  return scorers.filter((s) => !s.reachedOnError).length;
};

/**
 * 得点した走者を特定する（先の塁の走者から順に得点する前提）。
 * プレー前の走者と打者のうち、プレー後に塁に残っていない者を先頭から runs 人。
 */
export const findScoringRunners = <T extends { id: string }>(
  before: { first: T | null; second: T | null; third: T | null },
  batter: T,
  after: { first: T | null; second: T | null; third: T | null },
  runs: number,
): T[] => {
  if (runs <= 0) return [];
  const remaining = new Set([after.first, after.second, after.third].filter(Boolean).map((p) => p!.id));
  return [before.third, before.second, before.first, batter]
    .filter((p): p is T => !!p && !remaining.has(p.id))
    .slice(0, runs);
};

/** 盗塁は二盗・三盗のみ（本盗はしない） */
export type StealTarget = "second" | "third";

/** 盗塁の成功率。二盗は走力60で約70%（走力1につき±1%）、三盗は少し難しい */
export const getStealSuccessChance = (speed: number, target: StealTarget = "second"): number => {
  const base = 0.7 + (speed - 60) * 0.01;
  const difficulty = target === "third" ? 0.08 : 0;
  return Math.max(0.05, Math.min(0.95, base - difficulty));
};

/** 盗塁できる走者がいるか。二塁走者は三塁が空いていれば、一塁走者は二塁が空く（二塁走者も走れる）なら走れる */
export const canAttemptSteal = (bases: { first: unknown; second: unknown; third: unknown }): boolean =>
  !!(bases.second && !bases.third) || !!(bases.first && (!bases.second || !bases.third));

export const getStealSuccess = (speed: number, target: StealTarget = "second", rng: () => number = Math.random): boolean =>
  rng() < getStealSuccessChance(speed, target);

export interface PitcherDecisionContext {
  isDraw: boolean;
  isWinnerA: boolean;
  isWinnerB: boolean;
  winningMargin: number;
  starterPitcherId?: string;
  currentPitcherId?: string;
  enteredInning?: number;
  enteredIsTop?: boolean;
  gameInning: number;
  saveSituation: boolean;
  holdSituation: boolean;
}

export const applyPitcherWinLoss = (
  player: Player,
  idx: number,
  teamIsA: boolean,
  ctx: PitcherDecisionContext,
): { wins: number; losses: number; holds: number; saves: number; gameWins: number; gameLosses: number; gameHolds: number; gameSaves: number } => {
  const stats = player.stats || createInitialStats();
  const gameStats = player.gameStats || createInitialGameStats();

  let wins = stats.pitchWins || 0;
  let losses = stats.pitchLosses || 0;
  let holds = stats.pitchHolds || 0;
  let saves = stats.pitchSaves || 0;
  let gameWins = gameStats.pitchWins || 0;
  let gameLosses = gameStats.pitchLosses || 0;
  let gameHolds = gameStats.pitchHolds || 0;
  let gameSaves = gameStats.pitchSaves || 0;

  if (idx !== 9 || ctx.isDraw) {
    return { wins, losses, holds, saves, gameWins, gameLosses, gameHolds, gameSaves };
  }

  const teamWon = teamIsA ? ctx.isWinnerA : ctx.isWinnerB;
  const teamLost = teamIsA ? ctx.isWinnerB : ctx.isWinnerA;

  if (teamWon && ctx.currentPitcherId === player.id) {
    wins += 1;
    gameWins += 1;
    if (ctx.saveSituation) {
      saves += 1;
      gameSaves += 1;
    } else if (ctx.holdSituation) {
      holds += 1;
      gameHolds += 1;
    }
  } else if (teamLost && ctx.starterPitcherId === player.id) {
    losses += 1;
    gameLosses += 1;
  }

  return { wins, losses, holds, saves, gameWins, gameLosses, gameHolds, gameSaves };
};

export const isSaveSituation = (lead: number, enteredInning: number, gameInning: number): boolean => {
  return lead > 0 && lead <= 3 && enteredInning >= gameInning - 1;
};

export const isHoldSituation = (lead: number, enteredInning: number, gameInning: number, isStarter: boolean): boolean => {
  if (isStarter || lead <= 0) return false;
  return enteredInning < gameInning && !isSaveSituation(lead, enteredInning, gameInning);
};
