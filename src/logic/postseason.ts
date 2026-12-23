/**
 * NPB 2027 クライマックスシリーズ / 日本シリーズ
 * 日程は https://npb.jp/games/2027/schedule_10.pdf に準拠。
 */
import type { LogEntry } from "../types/baseball";
import type { TeamId } from "./league";
import type { ScheduleDay, ScheduledGame } from "./schedule";
import { rankLeague } from "./standings";
import type { TeamRecord } from "./standings";

export type SeasonPhase =
  | "regular"
  | "cs_first"
  | "cs_final"
  | "japan_series"
  | "offseason"
  | "complete";

export type ScheduleStage = "regular" | "exhibition" | "cs_first" | "cs_final" | "japan_series";

export interface GameResultEntry {
  homeScore: number;
  awayScore: number;
  /** 雨天コールドで成立した試合 */
  rainCalled?: boolean;
  /** 何回終了時点で打ち切ったか（5〜8など） */
  calledAfterInning?: number;
  /** 打席単位シミュの経過ログ（スキップ／他カード含む） */
  detailLog?: LogEntry[];
  /** イニング得点 */
  inningScores?: { away: (number | string)[]; home: (number | string)[] };
  /** 試合履歴への紐付け */
  historyId?: string;
  /** CPU打席シミュで消化した試合 */
  simulated?: boolean;
  venue?: string;
}

/** 2027年の日付を、指定年へずらす */
export const shiftPostseasonDate = (iso: string, year: number): string => {
  const delta = year - 2027;
  const [y, m, d] = iso.split("-").map(Number);
  return `${y + delta}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** 2027年ポストシーズン日程（公式PDF） */
export const CS_FIRST_DATES = ["2027-10-09", "2027-10-10", "2027-10-11"] as const;
export const CS_FINAL_DATES = [
  "2027-10-13",
  "2027-10-14",
  "2027-10-15",
  "2027-10-16",
  "2027-10-17",
] as const;
export const JAPAN_SERIES_DATES = [
  "2027-10-23",
  "2027-10-24",
  "2027-10-26",
  "2027-10-27",
  "2027-10-28",
  "2027-10-30",
  "2027-10-31",
] as const;

const isRegularGame = (g: ScheduledGame) => !g.stage || g.stage === "regular";

export const regularSeasonGames = (schedule: ScheduleDay[]): ScheduledGame[] =>
  schedule.flatMap((d) => d.games.filter(isRegularGame));

export const isRegularSeasonComplete = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
): boolean => {
  const games = regularSeasonGames(schedule);
  if (games.length === 0) return false;
  return games.every((g) => completedGameIds.includes(g.id));
};

const reindex = (days: ScheduleDay[]): ScheduleDay[] =>
  days.map((d, i) => ({ ...d, dayIndex: i }));

const ensureDay = (schedule: ScheduleDay[], date: string): ScheduleDay[] => {
  if (schedule.some((d) => d.date === date)) return schedule;
  return reindex([...schedule, { dayIndex: schedule.length, date, games: [] }].sort((a, b) =>
    a.date.localeCompare(b.date),
  ));
};

const addGameToDate = (schedule: ScheduleDay[], date: string, game: ScheduledGame): ScheduleDay[] => {
  let next = ensureDay(schedule, date);
  next = next.map((d) =>
    d.date === date ? { ...d, games: [...d.games, game] } : d,
  );
  return reindex(next);
};

export const countSeriesWins = (
  games: ScheduledGame[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  teamA: TeamId,
  teamB: TeamId,
): { a: number; b: number } => {
  let a = 0;
  let b = 0;
  for (const g of games) {
    if (!completedGameIds.includes(g.id)) continue;
    const r = gameResults[g.id];
    if (!r) continue;
    const homeWon = r.homeScore > r.awayScore;
    const awayWon = r.awayScore > r.homeScore;
    if (!homeWon && !awayWon) continue;
    const winner = homeWon ? g.homeId : g.awayId;
    if (winner === teamA) a++;
    else if (winner === teamB) b++;
  }
  return { a, b };
};

const stageGames = (schedule: ScheduleDay[], stage: ScheduleStage, league?: "central" | "pacific") =>
  schedule.flatMap((d) =>
    d.games.filter((g) => {
      if (g.stage !== stage) return false;
      if (!league) return true;
      return g.seriesLeague === league;
    }),
  );

/** ファーストステージ（最大3戦・先に2勝）を両リーグ分追加 */
export const appendClimaxFirstStage = (
  schedule: ScheduleDay[],
  standings: Record<TeamId, TeamRecord>,
  year = 2027,
): ScheduleDay[] => {
  if (schedule.some((d) => d.games.some((g) => g.stage === "cs_first"))) return schedule;
  let next = [...schedule];
  for (const league of ["central", "pacific"] as const) {
    const rows = rankLeague(standings, league);
    const second = rows[1]?.teamId;
    const third = rows[2]?.teamId;
    if (!second || !third) continue;
    CS_FIRST_DATES.forEach((raw, i) => {
      const date = shiftPostseasonDate(raw, year);
      next = addGameToDate(next, date, {
        id: `cs-first-${league}-${i + 1}`,
        homeId: second,
        awayId: third,
        interleague: false,
        cardGame: i + 1,
        cardLength: 3,
        stage: "cs_first",
        seriesLeague: league,
      });
    });
  }
  return next;
};

/** ファイナルステージ（優勝チームに1勝のアドバンテージ、最大6戦＝挑戦者が4勝必要） */
export const appendClimaxFinalStage = (
  schedule: ScheduleDay[],
  standings: Record<TeamId, TeamRecord>,
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  year = 2027,
): ScheduleDay[] => {
  if (schedule.some((d) => d.games.some((g) => g.stage === "cs_final"))) return schedule;
  let next = [...schedule];
  for (const league of ["central", "pacific"] as const) {
    const rows = rankLeague(standings, league);
    const champ = rows[0]?.teamId;
    const firstGames = stageGames(schedule, "cs_first", league);
    if (!champ || firstGames.length === 0) continue;
    const second = firstGames[0].homeId;
    const third = firstGames[0].awayId;
    const w = countSeriesWins(firstGames, completedGameIds, gameResults, second, third);
    const challenger = w.a >= 2 ? second : w.b >= 2 ? third : w.a >= w.b ? second : third;
    CS_FINAL_DATES.forEach((raw, i) => {
      const date = shiftPostseasonDate(raw, year);
      next = addGameToDate(next, date, {
        id: `cs-final-${league}-${i + 1}`,
        homeId: champ,
        awayId: challenger,
        interleague: false,
        cardGame: i + 1,
        cardLength: 6,
        stage: "cs_final",
        seriesLeague: league,
      });
    });
  }
  return next;
};

/** 日本シリーズ（2027=奇数年度 → パ・リーグ本拠地が第1・2・6・7戦） */
export const appendJapanSeries = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  year = 2027,
): ScheduleDay[] => {
  if (schedule.some((d) => d.games.some((g) => g.stage === "japan_series"))) return schedule;
  const centralChamp = decideFinalWinner(schedule, completedGameIds, gameResults, "central");
  const pacificChamp = decideFinalWinner(schedule, completedGameIds, gameResults, "pacific");
  if (!centralChamp || !pacificChamp) return schedule;

  let next = [...schedule];
  // 奇数年度: G1,2,6,7 パ本拠、G3,4,5 セ本拠。偶数年度は逆
  const pacificHomeGames = year % 2 === 1 ? new Set([1, 2, 6, 7]) : new Set([3, 4, 5]);
  JAPAN_SERIES_DATES.forEach((raw, i) => {
    const date = shiftPostseasonDate(raw, year);
    const n = i + 1;
    const pacificHome = pacificHomeGames.has(n);
    next = addGameToDate(next, date, {
      id: `japan-series-${year}-${n}`,
      homeId: pacificHome ? pacificChamp : centralChamp,
      awayId: pacificHome ? centralChamp : pacificChamp,
      interleague: true,
      cardGame: n,
      cardLength: 7,
      stage: "japan_series",
    });
  });
  return next;
};

const decideFinalWinner = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  league: "central" | "pacific",
): TeamId | null => {
  const games = stageGames(schedule, "cs_final", league);
  if (games.length === 0) return null;
  const champ = games[0].homeId;
  const chall = games[0].awayId;
  // アドバンテージ1勝
  const w = countSeriesWins(games, completedGameIds, gameResults, champ, chall);
  const champTotal = w.a + 1;
  const challTotal = w.b;
  if (champTotal >= 4) return champ;
  if (challTotal >= 4) return chall;
  // 全試合消化済みなら多い方
  if (games.every((g) => completedGameIds.includes(g.id))) {
    return champTotal >= challTotal ? champ : chall;
  }
  return null;
};

export const isFirstStageDecided = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  league: "central" | "pacific",
): boolean => {
  const games = stageGames(schedule, "cs_first", league);
  if (games.length === 0) return false;
  const high = games[0].homeId;
  const low = games[0].awayId;
  const w = countSeriesWins(games, completedGameIds, gameResults, high, low);
  return w.a >= 2 || w.b >= 2 || games.every((g) => completedGameIds.includes(g.id));
};

export const isFinalStageDecided = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  league: "central" | "pacific",
): boolean => decideFinalWinner(schedule, completedGameIds, gameResults, league) != null;

export const isJapanSeriesDecided = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
): boolean => {
  const games = stageGames(schedule, "japan_series");
  if (games.length === 0) return false;
  const homeLeagueTeam = games[0].homeId; // G1 home = pacific champ in 2027
  const awayLeagueTeam = games[0].awayId;
  const w = countSeriesWins(games, completedGameIds, gameResults, homeLeagueTeam, awayLeagueTeam);
  return w.a >= 4 || w.b >= 4 || games.every((g) => completedGameIds.includes(g.id));
};

/** シリーズが決着した残り試合を消化済み扱い（スコアなし）にして進行を止めない */
export const cancelRemainingSeriesGames = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  stage: ScheduleStage,
  league?: "central" | "pacific",
): string[] => {
  const games = stageGames(schedule, stage, league);
  if (games.length === 0) return completedGameIds;
  let decided = false;
  if (stage === "cs_first" && league) {
    decided = isFirstStageDecided(schedule, completedGameIds, gameResults, league);
  } else if (stage === "cs_final" && league) {
    decided = isFinalStageDecided(schedule, completedGameIds, gameResults, league);
  } else if (stage === "japan_series") {
    decided = isJapanSeriesDecided(schedule, completedGameIds, gameResults);
  }
  if (!decided) return completedGameIds;
  const next = [...completedGameIds];
  for (const g of games) {
    if (!next.includes(g.id)) next.push(g.id);
  }
  return next;
};

export const stageLabel = (stage?: ScheduleStage): string => {
  switch (stage) {
    case "cs_first":
      return "CSファースト";
    case "cs_final":
      return "CSファイナル";
    case "japan_series":
      return "日本シリーズ";
    case "exhibition":
      return "練習試合";
    default:
      return "公式戦";
  }
};

export interface PostseasonGameView {
  id: string;
  date: string;
  gameNo: number;
  homeId: TeamId;
  awayId: TeamId;
  completed: boolean;
  cancelled: boolean;
  homeScore?: number;
  awayScore?: number;
  historyId?: string;
  hasDetailLog?: boolean;
}

export interface PostseasonSeriesView {
  key: string;
  stage: ScheduleStage;
  league?: "central" | "pacific";
  title: string;
  /** シリーズ上の「左」側（CSはホーム側、日本シリーズはパ・リーグ優勝） */
  teamAId: TeamId;
  teamBId: TeamId;
  teamAWins: number;
  teamBWins: number;
  /** ファイナルの1位側アドバンテージ */
  teamAAdvantage: number;
  winnerId: TeamId | null;
  games: PostseasonGameView[];
}

const stageGamesOnSchedule = (
  schedule: ScheduleDay[],
  stage: ScheduleStage,
  league?: "central" | "pacific",
) =>
  schedule.flatMap((d) =>
    d.games
      .filter((g) => g.stage === stage && (!league || g.seriesLeague === league))
      .map((g) => ({ day: d, game: g })),
  );

const firstStageWinnerId = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  league: "central" | "pacific",
): TeamId | null => {
  const games = stageGames(schedule, "cs_first", league);
  if (games.length === 0) return null;
  const high = games[0].homeId;
  const low = games[0].awayId;
  const w = countSeriesWins(games, completedGameIds, gameResults, high, low);
  if (w.a >= 2) return high;
  if (w.b >= 2) return low;
  if (games.every((g) => completedGameIds.includes(g.id))) return w.a >= w.b ? high : low;
  return null;
};

/** クライマックス／日本シリーズの対戦カードとシリーズ成績（自軍が出ていなくても閲覧用） */
export const buildPostseasonSeries = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
): PostseasonSeriesView[] => {
  const out: PostseasonSeriesView[] = [];
  const pushSeries = (
    stage: ScheduleStage,
    league: "central" | "pacific" | undefined,
    title: string,
    teamAId: TeamId,
    teamBId: TeamId,
    advantageA: number,
  ) => {
    const rows = stageGamesOnSchedule(schedule, stage, league);
    if (rows.length === 0) return;
    const games: PostseasonGameView[] = rows.map(({ day, game }, i) => {
      const completed = completedGameIds.includes(game.id);
      const r = gameResults[game.id];
      return {
        id: game.id,
        date: day.date,
        gameNo: game.cardGame ?? i + 1,
        homeId: game.homeId,
        awayId: game.awayId,
        completed,
        cancelled: completed && !r,
        homeScore: r?.homeScore,
        awayScore: r?.awayScore,
        historyId: r?.historyId,
        hasDetailLog: !!r?.detailLog?.length,
      };
    });
    const played = rows.map((x) => x.game);
    const w = countSeriesWins(played, completedGameIds, gameResults, teamAId, teamBId);
    const aTotal = w.a + advantageA;
    const bTotal = w.b;
    let winnerId: TeamId | null = null;
    if (stage === "cs_first") {
      if (w.a >= 2) winnerId = teamAId;
      else if (w.b >= 2) winnerId = teamBId;
    } else if (stage === "cs_final") {
      if (aTotal >= 4) winnerId = teamAId;
      else if (bTotal >= 4) winnerId = teamBId;
    } else if (stage === "japan_series") {
      if (w.a >= 4) winnerId = teamAId;
      else if (w.b >= 4) winnerId = teamBId;
    }
    if (!winnerId && games.every((g) => g.completed)) {
      winnerId = aTotal >= bTotal ? teamAId : teamBId;
    }
    out.push({
      key: `${stage}-${league ?? "js"}`,
      stage,
      league,
      title,
      teamAId,
      teamBId,
      teamAWins: w.a,
      teamBWins: w.b,
      teamAAdvantage: advantageA,
      winnerId,
      games,
    });
  };

  for (const league of ["central", "pacific"] as const) {
    const lg = league === "central" ? "セ" : "パ";
    const firstRows = stageGamesOnSchedule(schedule, "cs_first", league);
    if (firstRows.length > 0) {
      pushSeries(
        "cs_first",
        league,
        `${lg} CSファースト（2位 vs 3位・先に2勝）`,
        firstRows[0].game.homeId,
        firstRows[0].game.awayId,
        0,
      );
    }
    const finalRows = stageGamesOnSchedule(schedule, "cs_final", league);
    if (finalRows.length > 0) {
      pushSeries(
        "cs_final",
        league,
        `${lg} CSファイナル（1位に1勝のアドバンテージ）`,
        finalRows[0].game.homeId,
        finalRows[0].game.awayId,
        1,
      );
    }
  }

  const jsRows = stageGamesOnSchedule(schedule, "japan_series");
  if (jsRows.length > 0) {
    // 2027は奇数年度のため第1戦ホームがパ・リーグ優勝
    const pacificChamp = jsRows[0].game.homeId;
    const centralChamp = jsRows[0].game.awayId;
    pushSeries(
      "japan_series",
      undefined,
      "日本シリーズ（先に4勝）",
      pacificChamp,
      centralChamp,
      0,
    );
  }
  return out;
};

export const firstStageWinner = firstStageWinnerId;

export const leagueFinalWinner = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry>,
  league: "central" | "pacific",
): TeamId | null => decideFinalWinner(schedule, completedGameIds, gameResults, league);

export const phaseLabel = (phase: SeasonPhase): string => {
  switch (phase) {
    case "cs_first":
      return "クライマックスシリーズ ファーストステージ";
    case "cs_final":
      return "クライマックスシリーズ ファイナルステージ";
    case "japan_series":
      return "日本シリーズ";
    case "offseason":
      return "オフシーズン";
    case "complete":
      return "シーズン終了";
    default:
      return "レギュラーシーズン";
  }
};
