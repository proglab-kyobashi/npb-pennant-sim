import type { Player } from "../types/baseball";
import { ALL_TEAM_IDS, getTeamMeta, type TeamId } from "./league";
import type { TeamRecord } from "./standings";
import { getERA } from "./stats";

export type AwardKey =
  | "batting"
  | "homeRuns"
  | "rbis"
  | "steals"
  | "hits"
  | "era"
  | "wins"
  | "strikeouts"
  | "saves"
  | "holds";

export interface AwardLeader {
  key: AwardKey;
  label: string;
  league: "central" | "pacific";
  playerId: string;
  playerName: string;
  teamId: TeamId;
  value: string;
  sortValue: number;
}

export const AWARD_LABELS: Record<AwardKey, string> = {
  batting: "首位打者",
  homeRuns: "本塁打王",
  rbis: "打点王",
  steals: "盗塁王",
  hits: "最多安打",
  era: "最優秀防御率",
  wins: "最多勝",
  strikeouts: "最多奪三振",
  saves: "最多セーブ",
  holds: "最多ホールド",
};

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");

const teamGames = (record: TeamRecord | undefined): number =>
  (record?.wins ?? 0) + (record?.losses ?? 0) + (record?.ties ?? 0);

const earned = (p: Player) => p.stats.pitchEarnedRuns ?? p.stats.pitchRuns ?? 0;

interface Candidate {
  player: Player;
  teamId: TeamId;
  sortValue: number;
  display: string;
}

const bestOf = (rows: Candidate[]): Candidate | null => {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => b.sortValue - a.sortValue || a.player.name.localeCompare(b.player.name, "ja"))[0];
};

/** リーグごとのタイトル争い。規定はチーム試合数に対する打数・投球回 */
export const computeAwardLeaders = (
  rosters: Record<TeamId, Player[]>,
  standings: Record<TeamId, TeamRecord>,
): AwardLeader[] => {
  const out: AwardLeader[] = [];
  for (const league of ["central", "pacific"] as const) {
    const teamIds = ALL_TEAM_IDS.filter((id) => getTeamMeta(id).league === league);
    const batters: Candidate[] = [];
    const pitchers: Candidate[] = [];
    for (const teamId of teamIds) {
      const games = Math.max(1, teamGames(standings[teamId]));
      const needAb = Math.max(20, Math.floor(games * 3.1));
      const needOuts = Math.max(15, games * 3);
      for (const player of rosters[teamId] ?? []) {
        if (isPitcher(player)) {
          if ((player.stats.pitchOuts || 0) > 0) {
            pitchers.push({ player, teamId, sortValue: 0, display: "" });
          }
        } else if ((player.stats.atBats || 0) > 0 || (player.stats.games || 0) > 0) {
          batters.push({ player, teamId, sortValue: 0, display: "" });
        }
      }
    }

    const qualifiedBat = (teamId: TeamId, p: Player) => {
      const games = Math.max(1, teamGames(standings[teamId]));
      return (p.stats.atBats || 0) >= Math.max(20, Math.floor(games * 3.1));
    };
    const qualifiedPit = (teamId: TeamId, p: Player) => {
      const games = Math.max(1, teamGames(standings[teamId]));
      return (p.stats.pitchOuts || 0) >= Math.max(15, games * 3);
    };

    const push = (key: AwardKey, row: Candidate | null) => {
      if (!row) return;
      out.push({
        key,
        label: AWARD_LABELS[key],
        league,
        playerId: row.player.id,
        playerName: row.player.name,
        teamId: row.teamId,
        value: row.display,
        sortValue: row.sortValue,
      });
    };

    push(
      "batting",
      bestOf(
        batters
          .filter((c) => qualifiedBat(c.teamId, c.player) && (c.player.stats.atBats || 0) > 0)
          .map((c) => {
            const avg = c.player.stats.hits / c.player.stats.atBats;
            return { ...c, sortValue: avg, display: avg.toFixed(3).replace(/^0/, "") };
          }),
      ),
    );
    const countingBat = (key: AwardKey, pick: (p: Player) => number) =>
      push(
        key,
        bestOf(
          batters
            .filter((c) => pick(c.player) > 0)
            .map((c) => ({ ...c, sortValue: pick(c.player), display: String(pick(c.player)) })),
        ),
      );
    countingBat("homeRuns", (p) => p.stats.homeRuns || 0);
    countingBat("rbis", (p) => p.stats.rbis || 0);
    countingBat("steals", (p) => p.stats.steals || 0);
    countingBat("hits", (p) => p.stats.hits || 0);

    push(
      "era",
      bestOf(
        pitchers
          .filter((c) => qualifiedPit(c.teamId, c.player))
          .map((c) => {
            const era = (earned(c.player) * 27) / Math.max(1, c.player.stats.pitchOuts);
            return { ...c, sortValue: -era, display: getERA(earned(c.player), c.player.stats.pitchOuts) };
          }),
      ),
    );
    const countingPit = (key: AwardKey, pick: (p: Player) => number) =>
      push(
        key,
        bestOf(
          pitchers
            .filter((c) => pick(c.player) > 0)
            .map((c) => ({ ...c, sortValue: pick(c.player), display: String(pick(c.player)) })),
        ),
      );
    countingPit("wins", (p) => p.stats.pitchWins || 0);
    countingPit("strikeouts", (p) => p.stats.pitchStrikeouts || 0);
    countingPit("saves", (p) => p.stats.pitchSaves || 0);
    countingPit("holds", (p) => p.stats.pitchHolds || 0);
  }
  return out;
};

export type BestNineSlot = "投" | "捕" | "一" | "二" | "三" | "遊" | "外" | "指";

export interface BestNinePick {
  league: "central" | "pacific";
  slot: BestNineSlot;
  playerId: string;
  playerName: string;
  teamId: TeamId;
  value: string;
}

export interface RookieAward {
  league: "central" | "pacific";
  playerId: string;
  playerName: string;
  teamId: TeamId;
  value: string;
}

const batterScore = (p: Player): number => {
  const ab = p.stats.atBats || 0;
  const avg = ab > 0 ? p.stats.hits / ab : 0;
  return avg * 180 + (p.stats.homeRuns || 0) * 4 + (p.stats.rbis || 0) + (p.stats.steals || 0) * 0.6 + (p.stats.games || 0) * 0.15;
};

const pitcherScore = (p: Player): number => {
  const outs = p.stats.pitchOuts || 0;
  const era = outs > 0 ? ((p.stats.pitchEarnedRuns ?? p.stats.pitchRuns ?? 0) * 27) / outs : 9;
  return (p.stats.pitchWins || 0) * 3 + (p.stats.pitchStrikeouts || 0) * 0.12 + (p.stats.pitchSaves || 0) * 2.2 + (p.stats.pitchHolds || 0) * 0.8 - era * 3 + outs / 30;
};

const posKey = (p: Player): string => {
  const pos = p.position || "";
  if (pos === "捕") return "捕";
  if (pos === "一") return "一";
  if (pos === "二") return "二";
  if (pos === "三") return "三";
  if (pos === "遊") return "遊";
  if (pos === "左" || pos === "中" || pos === "右" || pos === "外") return "外";
  return "指";
};

const pickBest = <T extends { score: number; player: Player }>(rows: T[]): T | null => {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => b.score - a.score || a.player.name.localeCompare(b.player.name, "ja"))[0];
};

/** リーグごとのベストナイン。パは指名打者も入れる */
export const computeBestNine = (rosters: Record<TeamId, Player[]>): BestNinePick[] => {
  const out: BestNinePick[] = [];
  for (const league of ["central", "pacific"] as const) {
    const teamIds = ALL_TEAM_IDS.filter((id) => getTeamMeta(id).league === league);
    const batters: { player: Player; teamId: TeamId; score: number }[] = [];
    const pitchers: { player: Player; teamId: TeamId; score: number }[] = [];
    for (const teamId of teamIds) {
      for (const player of rosters[teamId] ?? []) {
        if (isPitcher(player)) {
          if ((player.stats.pitchOuts || 0) >= 30) pitchers.push({ player, teamId, score: pitcherScore(player) });
        } else if ((player.stats.games || 0) >= 20 || (player.stats.atBats || 0) >= 40) {
          batters.push({ player, teamId, score: batterScore(player) });
        }
      }
    }
    const used = new Set<string>();
    const take = (slot: BestNineSlot, pool: { player: Player; teamId: TeamId; score: number }[], valueOf: (p: Player) => string) => {
      const row = pickBest(pool.filter((c) => !used.has(c.player.id)));
      if (!row) return;
      used.add(row.player.id);
      out.push({
        league,
        slot,
        playerId: row.player.id,
        playerName: row.player.name,
        teamId: row.teamId,
        value: valueOf(row.player),
      });
    };
    const avgText = (p: Player) => {
      const ab = p.stats.atBats || 0;
      const avg = ab > 0 ? (p.stats.hits / ab).toFixed(3).replace(/^0/, "") : ".000";
      return `${avg} ${p.stats.homeRuns || 0}本`;
    };
    take("投", pitchers, (p) => `${p.stats.pitchWins || 0}勝 防御率${(((p.stats.pitchEarnedRuns ?? p.stats.pitchRuns ?? 0) * 27) / Math.max(1, p.stats.pitchOuts)).toFixed(2)}`);
    for (const slot of ["捕", "一", "二", "三", "遊"] as const) {
      take(slot, batters.filter((c) => posKey(c.player) === slot), avgText);
    }
    for (let i = 0; i < 3; i++) take("外", batters.filter((c) => posKey(c.player) === "外"), avgText);
    if (league === "pacific") take("指", batters, avgText);
  }
  return out;
};

/** その年にプロ入りした選手から、リーグごとに1人 */
export const computeRookieAwards = (rosters: Record<TeamId, Player[]>, year: number): RookieAward[] => {
  const out: RookieAward[] = [];
  for (const league of ["central", "pacific"] as const) {
    const teamIds = ALL_TEAM_IDS.filter((id) => getTeamMeta(id).league === league);
    const rows: { player: Player; teamId: TeamId; score: number; value: string }[] = [];
    for (const teamId of teamIds) {
      for (const player of rosters[teamId] ?? []) {
        if (player.debutYear !== year) continue;
        if (isPitcher(player)) {
          if ((player.stats.pitchOuts || 0) < 15 && (player.stats.games || 0) < 8) continue;
          rows.push({
            player,
            teamId,
            score: pitcherScore(player),
            value: `${player.stats.pitchWins || 0}勝 ${player.stats.pitchStrikeouts || 0}奪三振`,
          });
        } else {
          if ((player.stats.atBats || 0) < 30 && (player.stats.games || 0) < 15) continue;
          const ab = player.stats.atBats || 0;
          const avg = ab > 0 ? (player.stats.hits / ab).toFixed(3).replace(/^0/, "") : ".000";
          rows.push({
            player,
            teamId,
            score: batterScore(player),
            value: `${avg} ${player.stats.homeRuns || 0}本 ${player.stats.rbis || 0}打点`,
          });
        }
      }
    }
    const best = pickBest(rows);
    if (!best) continue;
    out.push({
      league,
      playerId: best.player.id,
      playerName: best.player.name,
      teamId: best.teamId,
      value: best.value,
    });
  }
  return out;
};
