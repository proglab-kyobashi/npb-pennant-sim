import type { Coach, Player, Team } from "../types/baseball";
import { assignSeasonGrowthBudgets, generateCoachStaff } from "./coaches";
import { assignPlayerProfiles } from "./playerProfile";
import { autoAssignGameDayBench, countsAsForeign, enforceForeignBench } from "./registrationRules";
import { assignDefaultUsages } from "./usage";
import { formatJerseyDisplay } from "./jerseyNumbers";
import { ALL_TEAM_IDS, type TeamId } from "./league";
import {
  coachesStorageKeyFor,
  type SeasonState,
  type SetupDraftTeam,
  getTeamName,
} from "./season";
import { ensureUtilityEligibleOnPlayer, ensureUtilityEligibleOnRoster } from "./positions";

type LoadRosterFn = (teamName: string, forceFresh?: boolean) => Player[];
type LoadStartersFn = (teamName: string, roster: Player[]) => Player[];

export interface BootstrappedTeam {
  id: TeamId;
  name: string;
  roster: Player[];
  players: Player[];
  coaches: Coach[];
}

export interface TeamStrengthTargets {
  pitcherOverall: number;
  fielderOverall: number;
}

const clampStat = (n: number) => Math.max(5, Math.min(99, Math.round(n)));

/** セットアップの投手／野手総合値に合わせて能力を寄せる */
export const applyTeamStrengthToRoster = (
  roster: Player[],
  targets: TeamStrengthTargets,
  rng: () => number = Math.random,
): Player[] => {
  const jitter = (center: number, spread = 14) =>
    clampStat(center + (rng() * 2 - 1) * spread);

  return roster.map((p) => {
    const isPitcher = !!(p.isPitcher || p.position === "投");
    if (isPitcher) {
      const t = targets.pitcherOverall;
      return {
        ...p,
        pitchVelo: jitter(t),
        pitchControl: jitter(t),
        pitchMovement: jitter(t),
        pitchStamina: jitter(t + 2),
        contact: clampStat(8 + rng() * 12),
        power: clampStat(4 + rng() * 10),
        speed: clampStat(8 + rng() * 14),
      };
    }
    const t = targets.fielderOverall;
    return {
      ...p,
      contact: jitter(t),
      power: jitter(t - 2),
      speed: jitter(t),
    };
  });
};

/** 全球団のロスター・スタメン・コーチを新規生成して localStorage に保存 */
export const bootstrapAllTeams = (
  season: SeasonState,
  loadRoster: LoadRosterFn,
  loadStarters: LoadStartersFn,
  draft?: SetupDraftTeam[],
): BootstrappedTeam[] => {
  const strengthById = Object.fromEntries(
    (draft ?? season.teams).map((t) => [
      t.id,
      { pitcherOverall: t.pitcherOverall, fielderOverall: t.fielderOverall },
    ]),
  ) as Partial<Record<TeamId, TeamStrengthTargets>>;

  const result: BootstrappedTeam[] = [];
  for (const id of ALL_TEAM_IDS) {
    const name = getTeamName(season, id);
    let loaded = ensureUtilityEligibleOnRoster(
      loadRoster(id, true).map((p) =>
        p.isPitcher || p.position === "投" || countsAsForeign(p) ? p : { ...p, isBenchOut: false },
      ),
    );
    const strength = strengthById[id];
    if (strength) loaded = applyTeamStrengthToRoster(loaded, strength);
    loaded = assignPlayerProfiles(loaded);
    const playersRaw = loadStarters(id, loaded).map(ensureUtilityEligibleOnPlayer);
    const benchSet =
      loaded.filter((p) => p.isBenchOut).length === 0
        ? autoAssignGameDayBench(loaded, playersRaw)
        : enforceForeignBench(loaded, playersRaw.map((p) => p.id));
    const roster = assignSeasonGrowthBudgets(assignDefaultUsages(benchSet, playersRaw.map((p) => p.id)));
    const byPlayerId = Object.fromEntries(roster.map((p) => [p.id, p]));
    const players = playersRaw.map((p) => ({
      ...(byPlayerId[p.id] ?? p),
      currentPositionIndex: p.currentPositionIndex,
    }));

    const usedJerseys = new Set(roster.map((p) => formatJerseyDisplay(p.jerseyNumber)));
    const coaches = generateCoachStaff(usedJerseys, roster.map((p) => p.name));

    if (typeof window !== "undefined") {
      localStorage.setItem(`baseball_roster_${id}`, JSON.stringify(roster));
      localStorage.setItem(`baseball_players_${id}`, JSON.stringify(players));
      localStorage.setItem(coachesStorageKeyFor(id), JSON.stringify(coaches));
      localStorage.setItem(`teamName_${id}`, name);
    }

    result.push({ id, name, roster, players, coaches });
  }
  return result;
};

export const teamFromBundle = (bundle: BootstrappedTeam): Team => ({
  name: bundle.name,
  score: 0,
  hits: 0,
  inningScores: Array(12).fill(0),
  batterIndex: 0,
  players: bundle.players,
  roster: bundle.roster,
});

export const readStoredRoster = (id: TeamId): Player[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`baseball_roster_${id}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? assignPlayerProfiles(parsed) : [];
  } catch {
    return [];
  }
};

export const readStoredPlayers = (id: TeamId): Player[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`baseball_players_${id}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? assignPlayerProfiles(parsed) : [];
  } catch {
    return [];
  }
};

export const readStoredCoaches = (id: TeamId): Coach[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(coachesStorageKeyFor(id));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const writeStoredRoster = (id: TeamId, roster: Player[]) => {
  if (typeof window !== "undefined") localStorage.setItem(`baseball_roster_${id}`, JSON.stringify(roster));
};

export const writeStoredPlayers = (id: TeamId, players: Player[]) => {
  if (typeof window !== "undefined") localStorage.setItem(`baseball_players_${id}`, JSON.stringify(players));
};

export const writeStoredCoaches = (id: TeamId, coaches: Coach[]) => {
  if (typeof window !== "undefined") localStorage.setItem(coachesStorageKeyFor(id), JSON.stringify(coaches));
};

/** 試合スロット用の空チーム（セットアップ前） */
export const placeholderTeam = (name = "準備中"): Team => ({
  name,
  score: 0,
  hits: 0,
  inningScores: Array(12).fill(0),
  batterIndex: 0,
  players: Array.from({ length: 10 }, (_, i) => ({
    id: `placeholder-${i}`,
    name: "未設定",
    contact: 0,
    power: 0,
    speed: 0,
    position: i === 9 ? "投" : "野",
    isPitcher: i === 9,
    rosterStatus: "一軍" as const,
    stats: {
      games: 0, atBats: 0, hits: 0, doubles: 0, triples: 0, homeRuns: 0, rbis: 0,
      steals: 0, stealAttempts: 0, outs: 0, pitchOuts: 0, pitchHits: 0, pitchHrs: 0, pitchRuns: 0,
    },
  })),
  roster: [],
});
