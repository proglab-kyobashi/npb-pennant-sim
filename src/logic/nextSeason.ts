import type { Coach, Player } from "../types/baseball";
import { archiveSeasonStats, ensureServiceYears } from "./careerStats";
import { AGE_MAX, getPlayerAge } from "./playerProfile";
import { assignSeasonGrowthBudgets } from "./coaches";
import { ensureConditionFields } from "./condition";
import { grantDomesticFa } from "./offseason";
import { generateSeasonSchedule, prependExhibitionSchedule } from "./schedule";
import { createEmptyStandings } from "./standings";
import type { SeasonState } from "./season";
import { ALL_TEAM_IDS, type TeamId } from "./league";

const grantAgeSafe = (player: Player): Player => {
  const age = Math.min(AGE_MAX, getPlayerAge(player) + 1);
  return { ...player, age };
};

/** 開幕前の状態へ戻す */
export const preparePlayerForNextSeason = (player: Player, rng: () => number = Math.random): Player => {
  const aged = ensureServiceYears(archiveSeasonStats(grantAgeSafe(player)));
  const reset: Player = {
    ...aged,
    condition: 3,
    conditionGamesLeft: rng() < 0.5 ? 5 : 6,
    fatigue: 0,
    daysSinceLastPitch: 7,
    daysSinceLastPlay: 7,
    injuryGamesLeft: 0,
    injuryLabel: undefined,
    illnessGamesLeft: 0,
    reregisterWaitGames: 0,
    replacementForId: undefined,
    isBenchOut: false,
    seasonGrowthGained: 0,
    seasonGrowthBudget: undefined,
    seasonGrowthBudgetVersion: undefined,
    serviceYears: (aged.serviceYears ?? 0) + 1,
    debutYear: aged.debutYear,
  };
  return ensureConditionFields(grantDomesticFa(reset));
};

export const prepareRosterForNextSeason = (roster: Player[], rng: () => number = Math.random): Player[] =>
  assignSeasonGrowthBudgets(
    roster.map((p) => preparePlayerForNextSeason(p, rng)),
    rng,
  );

export const resetCoachPersonnel = (coaches: Coach[]): Coach[] =>
  coaches.map((c) => ({ ...c, personnelUsed: false }));

/** 翌年のレギュラー日程と練習試合を組む */
export const buildNextSeasonState = (state: SeasonState): SeasonState => {
  const year = state.year + 1;
  const regular = generateSeasonSchedule(state.seed + year, year);
  const schedule = prependExhibitionSchedule(regular, year);
  return {
    ...state,
    year,
    seed: state.seed + year,
    schedule,
    currentDayIndex: 0,
    standings: createEmptyStandings(),
    completedGameIds: [],
    gameResults: {},
    phase: "regular",
    offseason: undefined,
  };
};

export const rostersRecord = (
  read: (id: TeamId) => Player[],
): Record<TeamId, Player[]> =>
  Object.fromEntries(ALL_TEAM_IDS.map((id) => [id, read(id)])) as Record<TeamId, Player[]>;
