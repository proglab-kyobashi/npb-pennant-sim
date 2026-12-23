/** 12球団リーグ定義（球団マスタは data/franchises に一元化） */

import {
  FRANCHISES,
  getFranchise,
  type FranchiseDef,
  type LeagueId,
  type TeamId,
} from "../data/franchises";

export type { LeagueId, TeamId, FranchiseDef };

export interface LeagueTeamMeta {
  id: TeamId;
  league: LeagueId;
  /** セットアップ時の並び番号（1〜6） */
  slot: number;
  defaultVenue: string;
  name: string;
  shortName: string;
  prefecture: string;
  color: string;
}

export const CENTRAL_TEAM_IDS: TeamId[] = ["c1", "c2", "c3", "c4", "c5", "c6"];
export const PACIFIC_TEAM_IDS: TeamId[] = ["p1", "p2", "p3", "p4", "p5", "p6"];
export const ALL_TEAM_IDS: TeamId[] = [...CENTRAL_TEAM_IDS, ...PACIFIC_TEAM_IDS];

/** 表示名：ペリフェラル＝セ枠、アトランティック＝パ枠 */
export const LEAGUE_LABEL: Record<LeagueId, string> = {
  central: "ペリフェラル・リーグ",
  pacific: "アトランティック・リーグ",
};

export const LEAGUE_SHORT: Record<LeagueId, string> = {
  central: "ペリ",
  pacific: "アト",
};

export const LEAGUE_TEAMS: LeagueTeamMeta[] = FRANCHISES.map((f) => ({
  id: f.id,
  league: f.league,
  slot: ((f.numberId - 1) % 6) + 1,
  defaultVenue: f.parkName,
  name: f.name,
  shortName: f.shortName,
  prefecture: f.prefecture,
  color: f.color,
}));

export const getTeamMeta = (id: TeamId): LeagueTeamMeta =>
  LEAGUE_TEAMS.find((t) => t.id === id) ?? LEAGUE_TEAMS[0];

export const teamsInLeague = (league: LeagueId): TeamId[] =>
  league === "central" ? CENTRAL_TEAM_IDS : PACIFIC_TEAM_IDS;

export const isSameLeague = (a: TeamId, b: TeamId): boolean =>
  getTeamMeta(a).league === getTeamMeta(b).league;

export { FRANCHISES, getFranchise };
