import type { Player } from "../types/baseball";
import { ensureServiceYears, getServiceYears, isFaEligible } from "./careerStats";
import { getPlayerAge, getPlayerCareerPhase } from "./playerProfile";
import { overallOf } from "./scoutEval";
import { ALL_TEAM_IDS, type TeamId } from "./league";
import type { DraftState } from "./draft";
import type { ForeignMarketState } from "./foreignMarket";

export type OffseasonStep = "titles" | "retire" | "mlb" | "fa" | "draft" | "foreign" | "contract" | "done";

export interface OffseasonMove {
  playerId: string;
  playerName: string;
  fromTeamId: TeamId;
  kind: "retire" | "mlb" | "fa" | "release";
  toTeamId?: TeamId;
  note: string;
}

export interface FaOffer {
  playerId: string;
  teamId: TeamId;
}

export interface OffseasonState {
  step: OffseasonStep;
  retireIds: string[];
  mlbIds: string[];
  /** 自分からメジャー挑戦を打診した自軍選手 */
  mlbRequestIds: string[];
  faDeclaredIds: string[];
  faKeepIds: string[];
  /** 他球団が宣言したFA */
  faOtherDeclared: FaOffer[];
  releaseIds: string[];
  replaceCoachIds: string[];
  moves: OffseasonMove[];
  draft?: DraftState;
  market?: ForeignMarketState;
  notices: string[];
}

export const OFFSEASON_STEPS: { id: OffseasonStep; label: string }[] = [
  { id: "titles", label: "タイトル" },
  { id: "retire", label: "引退" },
  { id: "mlb", label: "メジャー挑戦" },
  { id: "fa", label: "FA" },
  { id: "draft", label: "ドラフト" },
  { id: "foreign", label: "外国人" },
  { id: "contract", label: "契約更改" },
];

export const emptyOffseason = (): OffseasonState => ({
  step: "titles",
  retireIds: [],
  mlbIds: [],
  mlbRequestIds: [],
  faDeclaredIds: [],
  faKeepIds: [],
  faOtherDeclared: [],
  releaseIds: [],
  replaceCoachIds: [],
  moves: [],
  notices: [],
});

const ability = (p: Player) => overallOf(p);

export const retirementCandidates = (roster: Player[]): Player[] =>
  roster.filter((p) => {
    const age = getPlayerAge(p);
    if (age >= 42) return true;
    if (age < 36) return false;
    const phase = getPlayerCareerPhase(p);
    return phase === "衰退期" && ability(p) < 48;
  });

/** 総合80以上が、少ない確率で自分からメジャー挑戦を打診する */
export const rollMlbRequests = (roster: Player[], blocked: Set<string>, rng: () => number = Math.random): string[] =>
  roster
    .filter((p) => !blocked.has(p.id) && ability(p) >= 80 && getPlayerAge(p) <= 34 && rng() < 0.08)
    .map((p) => p.id);

export const faCandidates = (roster: Player[]): Player[] =>
  roster.map(ensureServiceYears).filter((p) => isFaEligible(p) && getPlayerAge(p) < 40);

export const cpuRetireIds = (roster: Player[], rng: () => number = Math.random): string[] =>
  retirementCandidates(roster)
    .filter((p) => getPlayerAge(p) >= 40 || rng() < 0.65)
    .map((p) => p.id);

export const cpuAllowMlbIds = (requestIds: string[], roster: Player[], rng: () => number = Math.random): string[] =>
  requestIds.filter((id) => {
    const player = roster.find((p) => p.id === id);
    if (!player) return false;
    return ability(player) >= 84 ? rng() < 0.55 : rng() < 0.35;
  });

export const cpuFaDeclareIds = (roster: Player[], blocked: Set<string>, rng: () => number = Math.random): string[] => {
  const declared: string[] = [];
  const pool = faCandidates(roster)
    .filter((p) => !blocked.has(p.id) && ability(p) >= 64)
    .sort((a, b) => ability(b) - ability(a));
  for (const player of pool) {
    if (declared.length >= 2) break;
    if (rng() < 0.18) declared.push(player.id);
  }
  return declared;
};

export const collectOtherFa = (
  rosters: Record<TeamId, Player[]>,
  userTeamId: TeamId,
  blocked: Set<string>,
  rng: () => number = Math.random,
): FaOffer[] => {
  const offers: FaOffer[] = [];
  for (const teamId of ALL_TEAM_IDS) {
    if (teamId === userTeamId) continue;
    for (const playerId of cpuFaDeclareIds(rosters[teamId] ?? [], blocked, rng)) {
      offers.push({ playerId, teamId });
    }
  }
  return offers;
};

export const removePlayers = (roster: Player[], ids: Set<string>): Player[] =>
  roster.filter((p) => !ids.has(p.id));

const controlled = (roster: Player[]) => roster.filter((p) => (p.rosterStatus || "二軍") !== "育成").length;

/** FA宣言した選手を、空きのある球団へ移す。元の球団が残留を選んだ選手は残す */
export const resolveFaMarket = (
  rosters: Record<TeamId, Player[]>,
  declared: { player: Player; from: TeamId }[],
  keepIds: Set<string>,
  userTeamId: TeamId,
  userWantIds: Set<string>,
  rng: () => number = Math.random,
): { rosters: Record<TeamId, Player[]>; moves: OffseasonMove[] } => {
  const next = { ...rosters };
  for (const id of ALL_TEAM_IDS) next[id] = [...(rosters[id] ?? [])];
  const moves: OffseasonMove[] = [];
  const ordered = [...declared].sort((a, b) => ability(b.player) - ability(a.player));

  for (const row of ordered) {
    if (keepIds.has(row.player.id)) {
      moves.push({
        playerId: row.player.id,
        playerName: row.player.name,
        fromTeamId: row.from,
        kind: "fa",
        toTeamId: row.from,
        note: "残留",
      });
      continue;
    }
    next[row.from] = next[row.from].filter((p) => p.id !== row.player.id);
    const suitors = ALL_TEAM_IDS.filter((id) => id !== row.from && controlled(next[id]) < 70);
    let dest: TeamId | null = null;
    if (userWantIds.has(row.player.id) && suitors.includes(userTeamId) && row.from !== userTeamId) {
      dest = userTeamId;
    } else if (suitors.length > 0) {
      const ranked = [...suitors].sort((a, b) => controlled(next[a]) - controlled(next[b]));
      dest = ranked[Math.floor(rng() * Math.min(3, ranked.length))] ?? ranked[0];
      if (dest === userTeamId && !userWantIds.has(row.player.id)) {
        dest = ranked.find((id) => id !== userTeamId) ?? null;
      }
    }
    if (!dest) {
      next[row.from] = [...next[row.from], row.player];
      moves.push({
        playerId: row.player.id,
        playerName: row.player.name,
        fromTeamId: row.from,
        kind: "fa",
        toTeamId: row.from,
        note: "受け入れ先がなく残留",
      });
      continue;
    }
    next[dest] = [...next[dest], { ...row.player, rosterStatus: "二軍", isBenchOut: false }];
    moves.push({
      playerId: row.player.id,
      playerName: row.player.name,
      fromTeamId: row.from,
      kind: "fa",
      toTeamId: dest,
      note: dest === row.from ? "残留" : "移籍",
    });
  }
  return { rosters: next, moves };
};

export const grantDomesticFa = (player: Player): Player => {
  const years = getServiceYears(player);
  if (player.isForeign && years >= 8) return { ...player, hasDomesticFA: true, serviceYears: years };
  return { ...player, serviceYears: years };
};
