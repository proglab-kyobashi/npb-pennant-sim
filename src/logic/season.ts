import type { Coach } from "../types/baseball";
import { FRANCHISES, getFranchise } from "../data/franchises";
import { ALL_TEAM_IDS, LEAGUE_SHORT, getTeamMeta, type TeamId } from "./league";
import {
  GAMES_PER_TEAM,
  NPB_2027_YEAR,
  generateSeasonSchedule,
  prependExhibitionSchedule,
  ensureScheduleDates,
  type ScheduleDay,
  type ScheduledGame,
  findTeamGameOnDay,
  nextUserGameDayIndex,
  countGamesPerTeam,
  getScheduleWeekday,
  weatherForScheduleDay,
  type DayWeather,
} from "./schedule";
import {
  appendClimaxFinalStage,
  appendClimaxFirstStage,
  appendJapanSeries,
  cancelRemainingSeriesGames,
  firstStageWinner,
  isFinalStageDecided,
  isFirstStageDecided,
  isJapanSeriesDecided,
  isRegularSeasonComplete,
  leagueFinalWinner,
  type GameResultEntry,
  type SeasonPhase,
} from "./postseason";
import {
  applyGameResult,
  createEmptyStandings,
  rankLeague,
  type TeamRecord,
} from "./standings";

export type { SeasonPhase, GameResultEntry };
import {
  randomTeamNames,
  validateTeamColor,
  validateTeamName,
  validateTeamShortName,
} from "./teamNames";

export const SEASON_STORAGE_KEY = "baseball_season_v1";

/** official=指定の公式12球団 / custom=名前・略名・色も自由な12球団 */
export type FranchiseMode = "official" | "custom";

export interface SeasonTeamInfo {
  id: TeamId;
  name: string;
  shortName: string;
  color: string;
  venue: string;
  pitcherOverall: number;
  fielderOverall: number;
}

export interface SeasonState {
  version: 1;
  seed: number;
  year: number;
  userTeamId: TeamId;
  /** 未保存の旧セーブは official 扱い */
  franchiseMode?: FranchiseMode;
  teams: SeasonTeamInfo[];
  schedule: ScheduleDay[];
  /** 次に消化する試合日（0始まり） */
  currentDayIndex: number;
  standings: Record<TeamId, TeamRecord>;
  /** 消化済みの ScheduledGame.id */
  completedGameIds: string[];
  /** 試合スコア（gameId → 得点） */
  gameResults?: Record<string, GameResultEntry>;
  /** レギュラー / CS / 日本シリーズ / オフ */
  phase?: SeasonPhase;
  /** セットアップ完了済み */
  started: boolean;
  /** オフシーズンの途中状態 */
  offseason?: import("./offseason").OffseasonState;
}

export interface SetupDraftTeam {
  id: TeamId;
  name: string;
  shortName: string;
  color: string;
  venue: string;
  pitcherOverall: number;
  fielderOverall: number;
}

const clampOverall = (n: number) => Math.max(40, Math.min(95, Math.round(n)));

const catalogPitcherOverall = (id: TeamId) => clampOverall(getFranchise(id).ratings.pitching);
const catalogFielderOverall = (id: TeamId) => {
  const r = getFranchise(id).ratings;
  return clampOverall((r.batting + r.defense + r.speed) / 3);
};

const CUSTOM_DEFAULT_COLORS = [
  "#4CAF50", "#2196F3", "#FF9800", "#E91E63", "#9C27B0", "#00BCD4",
  "#FF5722", "#3F51B5", "#8BC34A", "#795548", "#607D8B", "#F44336",
];

/** 公式12球団ドラフト（名称・略名・色は固定、選手総合値のみ変更可） */
export const createOfficialDraft = (): SetupDraftTeam[] =>
  FRANCHISES.map((f) => ({
    id: f.id,
    name: f.name,
    shortName: f.shortName,
    color: f.color,
    venue: f.parkName,
    pitcherOverall: catalogPitcherOverall(f.id),
    fielderOverall: catalogFielderOverall(f.id),
  }));

/** オリジナル12球団ドラフト（名称・略名・色・総合値を自由編集） */
export const createCustomDraft = (rng: () => number = Math.random): SetupDraftTeam[] => {
  const names = randomTeamNames(FRANCHISES.length, rng);
  return FRANCHISES.map((f, i) => ({
    id: f.id,
    name: names[i],
    shortName: `オリ${i + 1}`,
    color: CUSTOM_DEFAULT_COLORS[i % CUSTOM_DEFAULT_COLORS.length],
    venue: `${names[i]}球場`,
    pitcherOverall: clampOverall(55 + rng() * 30),
    fielderOverall: clampOverall(55 + rng() * 30),
  }));
};

/** @deprecated createOfficialDraft へ */
export const createSetupDraft = (): SetupDraftTeam[] => createOfficialDraft();

export const resetSetupToCatalog = (): SetupDraftTeam[] => createOfficialDraft();

export const rerollSetupNames = (): SetupDraftTeam[] => createOfficialDraft();

export const randomizeTeamOveralls = (
  team: SetupDraftTeam,
  rng: () => number = Math.random,
): SetupDraftTeam => ({
  ...team,
  pitcherOverall: clampOverall(48 + rng() * 42),
  fielderOverall: clampOverall(48 + rng() * 42),
});

export const randomizeAllTeamOveralls = (
  draft: SetupDraftTeam[],
  rng: () => number = Math.random,
): SetupDraftTeam[] => draft.map((t) => randomizeTeamOveralls(t, rng));

export const resetOverallsToCatalog = (draft: SetupDraftTeam[]): SetupDraftTeam[] =>
  draft.map((t) => ({
    ...t,
    pitcherOverall: catalogPitcherOverall(t.id),
    fielderOverall: catalogFielderOverall(t.id),
  }));

export const validateSetupDraft = (
  draft: SetupDraftTeam[],
  userTeamId: TeamId | null,
  mode: FranchiseMode = "official",
): string | null => {
  if (!userTeamId) return "自球団を選んでください";
  if (!draft.some((t) => t.id === userTeamId)) return "自球団の指定が不正です";
  const names: string[] = [];
  const shorts: string[] = [];
  for (const t of draft) {
    const meta = getTeamMeta(t.id);
    const label = `${LEAGUE_SHORT[meta.league]}${meta.slot}`;
    if (mode === "custom") {
      const parsed = validateTeamName(t.name, names);
      if (parsed.ok === false) return `${label}: ${parsed.error}`;
      names.push(parsed.value);
      const short = validateTeamShortName(t.shortName, shorts);
      if (short.ok === false) return `${label}: ${short.error}`;
      shorts.push(short.value);
      const color = validateTeamColor(t.color);
      if (color.ok === false) return `${label}: ${color.error}`;
    }
    if (t.pitcherOverall < 40 || t.pitcherOverall > 95 || t.fielderOverall < 40 || t.fielderOverall > 95) {
      return `${label}: 総合値は40〜95にしてください`;
    }
  }
  return null;
};

export const createSeasonState = (
  draft: SetupDraftTeam[],
  userTeamId: TeamId,
  mode: FranchiseMode,
  seed = Date.now(),
): SeasonState => {
  const year = NPB_2027_YEAR;
  const schedule = prependExhibitionSchedule(generateSeasonSchedule(seed, year), year);
  const teams = draft.map((t) => {
    if (mode === "official") {
      const f = getFranchise(t.id);
      return {
        id: t.id,
        name: f.name,
        shortName: f.shortName,
        color: f.color,
        venue: f.parkName,
        pitcherOverall: clampOverall(t.pitcherOverall),
        fielderOverall: clampOverall(t.fielderOverall),
      };
    }
    const parsed = validateTeamName(t.name);
    const short = validateTeamShortName(t.shortName);
    const color = validateTeamColor(t.color);
    return {
      id: t.id,
      name: parsed.ok ? parsed.value : t.name.trim() || t.id,
      shortName: short.ok ? short.value : t.shortName.trim() || t.id,
      color: color.ok ? color.value : "#4CAF50",
      venue: t.venue.trim() || `${t.name}球場`,
      pitcherOverall: clampOverall(t.pitcherOverall),
      fielderOverall: clampOverall(t.fielderOverall),
    };
  });
  return {
    version: 1,
    seed,
    year,
    userTeamId,
    franchiseMode: mode,
    teams,
    schedule,
    currentDayIndex: 0,
    standings: createEmptyStandings(),
    completedGameIds: [],
    gameResults: {},
    phase: "regular",
    started: true,
  };
};

export const loadSeasonState = (): SeasonState | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SEASON_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeasonState;
    if (!parsed || parsed.version !== 1 || !parsed.started) return null;
    if (!Array.isArray(parsed.schedule) || !parsed.userTeamId) return null;
    const year = parsed.year || new Date().getFullYear();
    parsed.year = year;
    parsed.schedule = ensureScheduleDates(parsed.schedule, year);
    parsed.gameResults = parsed.gameResults ?? {};
    parsed.phase = parsed.phase ?? "regular";
    if (parsed.phase === "complete") parsed.phase = "offseason";
    // 進行中の2027年セーブへ練習試合は遡って入れない
    // レギュラー消化済みセーブを開いたときに CS / 日本シリーズへ継ぎ足す
    return maybeAdvancePostseason(parsed);
  } catch {
    return null;
  }
};

export const saveSeasonState = (state: SeasonState) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(SEASON_STORAGE_KEY, JSON.stringify(state));
};

export const clearSeasonState = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SEASON_STORAGE_KEY);
};

/** 旧 A/B セーブや球団キーをまとめて消す */
export const clearLegacyTeamStorage = () => {
  if (typeof window === "undefined") return;
  const legacy = ["A", "B", ...ALL_TEAM_IDS];
  for (const key of legacy) {
    localStorage.removeItem(`baseball_roster_${key}`);
    localStorage.removeItem(`baseball_players_${key}`);
    localStorage.removeItem(`baseball_coaches_${key}`);
    localStorage.removeItem(`teamName_${key}`);
    localStorage.removeItem(`baseball_no_initial_farm_v1_${key}`);
  }
  localStorage.removeItem("baseball_control_modes");
  localStorage.removeItem("baseball_match_history");
  localStorage.removeItem("baseball_records_v1");
  clearSeasonState();
};

export const getTeamName = (state: SeasonState, id: TeamId): string =>
  state.teams.find((t) => t.id === id)?.name ?? id;

export const getTeamShortName = (state: SeasonState, id: TeamId): string =>
  state.teams.find((t) => t.id === id)?.shortName ?? getFranchise(id).shortName;

export const getTeamColor = (state: SeasonState, id: TeamId): string =>
  state.teams.find((t) => t.id === id)?.color ?? getFranchise(id).color;

export const getTeamVenue = (state: SeasonState, id: TeamId): string =>
  state.teams.find((t) => t.id === id)?.venue ?? getTeamMeta(id).defaultVenue;

export const currentDay = (state: SeasonState): ScheduleDay | undefined =>
  state.schedule[state.currentDayIndex];

export const userGameToday = (state: SeasonState): ScheduledGame | undefined =>
  findTeamGameOnDay(currentDay(state), state.userTeamId);

/** 今日以降に自軍の未消化試合が残っているか */
export const userHasRemainingGames = (state: SeasonState): boolean =>
  state.schedule.some((day, i) => {
    if (i < state.currentDayIndex) return false;
    return day.games.some(
      (g) =>
        (g.homeId === state.userTeamId || g.awayId === state.userTeamId) &&
        !state.completedGameIds.includes(g.id),
    );
  });

/**
 * 自軍が今後まだ試合に出られるか。
 * 1位のCSファースト休みや、相手リーグ待ちの間も true。
 * レギュラー4位以下やシリーズ敗退後は false（観戦進行に切り替える）。
 */
export const userExpectedToPlayAgain = (state: SeasonState): boolean => {
  if ((state.phase ?? "regular") === "complete" || state.phase === "offseason") return false;
  if (userHasRemainingGames(state)) return true;
  const phase = state.phase ?? "regular";
  if (phase === "regular") return true;
  const league = getTeamMeta(state.userTeamId).league;
  const rank =
    rankLeague(state.standings, league).findIndex((r) => r.teamId === state.userTeamId) + 1;
  const results = state.gameResults ?? {};
  if (phase === "cs_first") {
    if (rank === 1) return true;
    if (rank !== 2 && rank !== 3) return false;
    if (!isFirstStageDecided(state.schedule, state.completedGameIds, results, league)) return true;
    return firstStageWinner(state.schedule, state.completedGameIds, results, league) === state.userTeamId;
  }
  if (phase === "cs_final") {
    const inFinal = state.schedule.some((d) =>
      d.games.some(
        (g) =>
          g.stage === "cs_final" &&
          g.seriesLeague === league &&
          (g.homeId === state.userTeamId || g.awayId === state.userTeamId),
      ),
    );
    if (!inFinal) return false;
    if (!isFinalStageDecided(state.schedule, state.completedGameIds, results, league)) return true;
    return leagueFinalWinner(state.schedule, state.completedGameIds, results, league) === state.userTeamId;
  }
  return false;
};

export const isGameCompleted = (state: SeasonState, gameId: string): boolean =>
  state.completedGameIds.includes(gameId);

export const markGameCompleted = (state: SeasonState, gameId: string): SeasonState => {
  if (state.completedGameIds.includes(gameId)) return state;
  return { ...state, completedGameIds: [...state.completedGameIds, gameId] };
};

export const recordResult = (
  state: SeasonState,
  homeId: TeamId,
  awayId: TeamId,
  homeScore: number,
  awayScore: number,
  gameId: string,
  meta?: {
    rainCalled?: boolean;
    calledAfterInning?: number;
    detailLog?: import("../types/baseball").LogEntry[];
    inningScores?: { away: (number | string)[]; home: (number | string)[] };
    historyId?: string;
    simulated?: boolean;
    venue?: string;
  },
): SeasonState => {
  let next = markGameCompleted(state, gameId);
  const game = next.schedule.flatMap((d) => d.games).find((g) => g.id === gameId);
  const isPost = game?.stage && game.stage !== "regular";
  next = {
    ...next,
    gameResults: {
      ...(next.gameResults ?? {}),
      [gameId]: {
        homeScore,
        awayScore,
        ...(meta?.rainCalled ? { rainCalled: true, calledAfterInning: meta.calledAfterInning } : {}),
        ...(meta?.detailLog ? { detailLog: meta.detailLog } : {}),
        ...(meta?.inningScores ? { inningScores: meta.inningScores } : {}),
        ...(meta?.historyId ? { historyId: meta.historyId } : {}),
        ...(meta?.simulated ? { simulated: true } : {}),
        ...(meta?.venue ? { venue: meta.venue } : {}),
      },
    },
    // ポストシーズンはレギュラー順位表に加算しない
    standings: isPost
      ? next.standings
      : applyGameResult(next.standings, homeId, awayId, homeScore, awayScore),
  };
  return maybeAdvancePostseason(next);
};

/** レギュラー終了後に CS → 日本シリーズへ日程を継ぎ足す */
export const maybeAdvancePostseason = (state: SeasonState): SeasonState => {
  let next: SeasonState = {
    ...state,
    gameResults: state.gameResults ?? {},
    phase: state.phase ?? "regular",
  };
  const results = next.gameResults ?? {};

  if (next.phase === "regular" && isRegularSeasonComplete(next.schedule, next.completedGameIds)) {
    next = {
      ...next,
      phase: "cs_first",
      schedule: appendClimaxFirstStage(next.schedule, next.standings, next.year),
    };
    const firstCs = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "cs_first"));
    if (firstCs >= 0 && next.currentDayIndex < firstCs) {
      next = { ...next, currentDayIndex: firstCs };
    }
  }

  // スキップ途中で日程が継ぎ足されたあと、到達日がCS開始前に戻っても開始日へ合わせる
  if (next.phase === "cs_first") {
    const firstCs = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "cs_first"));
    if (firstCs >= 0 && next.currentDayIndex < firstCs) {
      next = { ...next, currentDayIndex: firstCs };
    }
  }

  if (next.phase === "cs_first") {
    let ids = next.completedGameIds;
    ids = cancelRemainingSeriesGames(next.schedule, ids, results, "cs_first", "central");
    ids = cancelRemainingSeriesGames(next.schedule, ids, results, "cs_first", "pacific");
    next = { ...next, completedGameIds: ids };
    if (
      isFirstStageDecided(next.schedule, ids, results, "central") &&
      isFirstStageDecided(next.schedule, ids, results, "pacific")
    ) {
      next = {
        ...next,
        phase: "cs_final",
        schedule: appendClimaxFinalStage(next.schedule, next.standings, ids, results, next.year),
      };
      const firstFinal = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "cs_final"));
      if (firstFinal >= 0 && next.currentDayIndex < firstFinal) {
        next = { ...next, currentDayIndex: firstFinal };
      }
    }
  }

  if (next.phase === "cs_final") {
    const firstFinal = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "cs_final"));
    if (firstFinal >= 0 && next.currentDayIndex < firstFinal) {
      next = { ...next, currentDayIndex: firstFinal };
    }
  }

  if (next.phase === "cs_final") {
    let ids = next.completedGameIds;
    ids = cancelRemainingSeriesGames(next.schedule, ids, results, "cs_final", "central");
    ids = cancelRemainingSeriesGames(next.schedule, ids, results, "cs_final", "pacific");
    next = { ...next, completedGameIds: ids };
    if (
      isFinalStageDecided(next.schedule, ids, results, "central") &&
      isFinalStageDecided(next.schedule, ids, results, "pacific")
    ) {
      next = {
        ...next,
        phase: "japan_series",
        schedule: appendJapanSeries(next.schedule, ids, results, next.year),
      };
      const firstJs = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "japan_series"));
      if (firstJs >= 0 && next.currentDayIndex < firstJs) {
        next = { ...next, currentDayIndex: firstJs };
      }
    }
  }

  if (next.phase === "japan_series") {
    const firstJs = next.schedule.findIndex((d) => d.games.some((g) => g.stage === "japan_series"));
    if (firstJs >= 0 && next.currentDayIndex < firstJs) {
      next = { ...next, currentDayIndex: firstJs };
    }
  }

  if (next.phase === "japan_series") {
    let ids = cancelRemainingSeriesGames(
      next.schedule,
      next.completedGameIds,
      results,
      "japan_series",
    );
    next = { ...next, completedGameIds: ids };
    if (isJapanSeriesDecided(next.schedule, ids, results)) {
      next = { ...next, phase: "offseason" };
    }
  }

  return next;
};

/** 当日の未消化試合（自軍戦を除くオプションあり） */
export const pendingGamesOnDay = (
  state: SeasonState,
  dayIndex: number,
  options?: { excludeUserTeam?: boolean },
): ScheduledGame[] => {
  const day = state.schedule[dayIndex];
  if (!day) return [];
  return day.games.filter((g) => {
    if (state.completedGameIds.includes(g.id)) return false;
    if (options?.excludeUserTeam) {
      if (g.homeId === state.userTeamId || g.awayId === state.userTeamId) return false;
    }
    return true;
  });
};

/** 当日がすべて消化済みなら true */
export const isDayFullyCompleted = (state: SeasonState, dayIndex: number): boolean => {
  const day = state.schedule[dayIndex];
  if (!day) return true;
  return day.games.every((g) => state.completedGameIds.includes(g.id));
};

/** 次の試合日へ（最終日を超えない） */
export const advanceToDay = (state: SeasonState, dayIndex: number): SeasonState => {
  const maxIdx = Math.max(0, state.schedule.length - 1);
  return {
    ...state,
    currentDayIndex: Math.min(Math.max(0, dayIndex), maxIdx),
  };
};

export const findNextUserGameDay = (state: SeasonState, fromDayIndex = state.currentDayIndex): number | null =>
  nextUserGameDayIndex(state.schedule, fromDayIndex, state.userTeamId);

export const isSeasonComplete = (state: SeasonState): boolean => {
  const phase = state.phase ?? "regular";
  return phase === "complete" || phase === "offseason";
};

export const isOffseason = (state: SeasonState): boolean => (state.phase ?? "regular") === "offseason";

export const getGameResult = (
  state: SeasonState,
  gameId: string,
): GameResultEntry | undefined => state.gameResults?.[gameId];

export interface RecentUserGameRow {
  gameId: string;
  dayIndex: number;
  date: string;
  weekday: string;
  mark: "〇" | "×" | "△";
  opponentId: TeamId;
  isHome: boolean;
  weather: DayWeather;
}

/** 自軍の直近 N 試合（古い→新しい）。結果マークと曜日付き */
export const getRecentUserGames = (state: SeasonState, limit = 6): RecentUserGameRow[] => {
  const collected: RecentUserGameRow[] = [];
  for (let i = state.schedule.length - 1; i >= 0 && collected.length < limit; i--) {
    const day = state.schedule[i];
    const g = findTeamGameOnDay(day, state.userTeamId);
    if (!g || !state.completedGameIds.includes(g.id)) continue;
    const r = state.gameResults?.[g.id];
    if (!r) continue;
    const isHome = g.homeId === state.userTeamId;
    const us = isHome ? r.homeScore : r.awayScore;
    const them = isHome ? r.awayScore : r.homeScore;
    const mark: RecentUserGameRow["mark"] = us > them ? "〇" : us < them ? "×" : "△";
    collected.push({
      gameId: g.id,
      dayIndex: day.dayIndex,
      date: day.date,
      weekday: getScheduleWeekday(day),
      mark,
      opponentId: isHome ? g.awayId : g.homeId,
      isHome,
      weather: weatherForScheduleDay(state.seed, day),
    });
  }
  return collected.reverse();
};

export const getDayWeather = (state: SeasonState, day: ScheduleDay): DayWeather =>
  weatherForScheduleDay(state.seed, day);

export const assertScheduleIntegrity = (schedule: ScheduleDay[]): string | null => {
  const counts = countGamesPerTeam(schedule);
  for (const id of ALL_TEAM_IDS) {
    // NPB公式PDF時点の確定カードは球団により140〜143（予備日除く）
    if (counts[id] < 140 || counts[id] > GAMES_PER_TEAM) {
      return `${id} の試合数が ${counts[id]}（期待範囲 140〜${GAMES_PER_TEAM}）`;
    }
  }
  return null;
};

/** コーチ配列の保存キー */
export const coachesStorageKeyFor = (teamId: TeamId | string) => `baseball_coaches_${teamId}`;

export type { Coach };
