import { ALL_TEAM_IDS, type LeagueId, type TeamId, teamsInLeague } from "./league";
import type { ScheduleDay } from "./schedule";
import type { GameResultEntry } from "./postseason";

export interface TeamRecord {
  teamId: TeamId;
  wins: number;
  losses: number;
  ties: number;
  runsFor: number;
  runsAgainst: number;
}

export const emptyRecord = (teamId: TeamId): TeamRecord => ({
  teamId,
  wins: 0,
  losses: 0,
  ties: 0,
  runsFor: 0,
  runsAgainst: 0,
});

export const createEmptyStandings = (): Record<TeamId, TeamRecord> =>
  Object.fromEntries(ALL_TEAM_IDS.map((id) => [id, emptyRecord(id)])) as Record<TeamId, TeamRecord>;

export const winningPct = (r: TeamRecord): number => {
  const decided = r.wins + r.losses;
  if (decided === 0) return 0;
  return r.wins / decided;
};

export const gamesBehind = (leader: TeamRecord, team: TeamRecord): number => {
  const diff = (leader.wins - team.wins + (team.losses - leader.losses)) / 2;
  return Math.max(0, diff);
};

/** 試合結果を順位表に反映（同点は引き分け） */
export const applyGameResult = (
  standings: Record<TeamId, TeamRecord>,
  homeId: TeamId,
  awayId: TeamId,
  homeScore: number,
  awayScore: number,
): Record<TeamId, TeamRecord> => {
  const next = {
    ...standings,
    [homeId]: { ...standings[homeId] },
    [awayId]: { ...standings[awayId] },
  };
  next[homeId].runsFor += homeScore;
  next[homeId].runsAgainst += awayScore;
  next[awayId].runsFor += awayScore;
  next[awayId].runsAgainst += homeScore;
  if (homeScore > awayScore) {
    next[homeId].wins++;
    next[awayId].losses++;
  } else if (awayScore > homeScore) {
    next[awayId].wins++;
    next[homeId].losses++;
  } else {
    next[homeId].ties++;
    next[awayId].ties++;
  }
  return next;
};

export interface StandingRow extends TeamRecord {
  rank: number;
  pct: number;
  gb: number;
}

/** リーグ内順位（勝率→勝利数→得失点差） */
export const rankLeague = (
  standings: Record<TeamId, TeamRecord>,
  league: LeagueId,
): StandingRow[] => {
  const rows = teamsInLeague(league).map((id) => standings[id]);
  rows.sort((a, b) => {
    const pa = winningPct(a);
    const pb = winningPct(b);
    if (pb !== pa) return pb - pa;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const da = a.runsFor - a.runsAgainst;
    const db = b.runsFor - b.runsAgainst;
    return db - da;
  });
  const leader = rows[0];
  return rows.map((r, i) => ({
    ...r,
    rank: i + 1,
    pct: winningPct(r),
    gb: i === 0 ? 0 : gamesBehind(leader, r),
  }));
};

export const formatPct = (pct: number): string => {
  if (pct <= 0) return ".000";
  const s = pct.toFixed(3);
  return s.startsWith("0") ? s.slice(1) : s;
};

/** 交流戦成績のみで全球団の勝敗を集計 */
export const buildInterleagueStandings = (
  schedule: ScheduleDay[],
  completedGameIds: string[],
  gameResults: Record<string, GameResultEntry> = {},
): Record<TeamId, TeamRecord> => {
  let standings = createEmptyStandings();
  const done = new Set(completedGameIds);
  for (const day of schedule) {
    for (const g of day.games) {
      if (!g.interleague || (g.stage && g.stage !== "regular")) continue;
      if (!done.has(g.id)) continue;
      const r = gameResults[g.id];
      if (!r) continue;
      standings = applyGameResult(standings, g.homeId, g.awayId, r.homeScore, r.awayScore);
    }
  }
  return standings;
};

/** 交流戦順位（12球団・勝率→勝利数→得失点差） */
export const rankInterleague = (standings: Record<TeamId, TeamRecord>): StandingRow[] => {
  const rows = ALL_TEAM_IDS.map((id) => standings[id]);
  rows.sort((a, b) => {
    const decidedA = a.wins + a.losses;
    const decidedB = b.wins + b.losses;
    // 未消化だけの球団は下へ
    if (decidedA === 0 && decidedB > 0) return 1;
    if (decidedB === 0 && decidedA > 0) return -1;
    const pa = winningPct(a);
    const pb = winningPct(b);
    if (pb !== pa) return pb - pa;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const da = a.runsFor - a.runsAgainst;
    const db = b.runsFor - b.runsAgainst;
    return db - da;
  });
  const leader = rows.find((r) => r.wins + r.losses > 0) ?? rows[0];
  return rows.map((r, i) => ({
    ...r,
    rank: i + 1,
    pct: winningPct(r),
    gb: i === 0 || !leader || r.wins + r.losses === 0 ? 0 : gamesBehind(leader, r),
  }));
};
