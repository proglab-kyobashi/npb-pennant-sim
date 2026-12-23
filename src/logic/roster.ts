import { JAPANESE_GIVEN_NAMES, JAPANESE_SURNAMES } from "../data/names";
import type { PitcherRoleCounts, Player } from "../types/baseball";
import { assignTraditionalJerseyNumbers } from "./jerseyNumbers";
import { getPitchingAbilityScore } from "./pitcherRoles";
import { canPlayerPlayPosition } from "./positions";
import { createInitialGameStats, createInitialStats } from "./stats";
import { assignPlayerProfiles } from "./playerProfile";

export const rosterStorageKey = (teamName: string) => `baseball_roster_${teamName}`;
export const playersStorageKey = (teamName: string) => `baseball_players_${teamName}`;

const battingAbilityScore = (p: Player) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);

/** 一軍野手のポジション枠（合計15）
 * 捕手3 / 内野7（一2・二2・三1・遊2）/ 外野4 / 複1
 * 投手15 + 野手15 = 最適一軍30（上限31）
 */
export const FIRST_TEAM_FIELDER_QUOTAS = {
  catcher: 3,
  first: 2,
  second: 2,
  third: 1,
  shortstop: 2,
  outfield: 4,
  utility: 1,
} as const;

/** 一軍投手枠（合計15）
 * 先発6 + ブルペン9 ＝ 投手15 / 野手15 / 計30（最適）
 */
export const FIRST_TEAM_PITCHER_SLOTS = 15;

/** 最適一軍人数（再編成の目標） */
export const FIRST_TEAM_TOTAL_SLOTS =
  FIRST_TEAM_PITCHER_SLOTS +
  FIRST_TEAM_FIELDER_QUOTAS.catcher +
  FIRST_TEAM_FIELDER_QUOTAS.first +
  FIRST_TEAM_FIELDER_QUOTAS.second +
  FIRST_TEAM_FIELDER_QUOTAS.third +
  FIRST_TEAM_FIELDER_QUOTAS.shortstop +
  FIRST_TEAM_FIELDER_QUOTAS.outfield +
  FIRST_TEAM_FIELDER_QUOTAS.utility;

/** 一軍登録の上限人数 */
export const FIRST_TEAM_MAX_SLOTS = 31;

/**
 * 一軍を「名簿の上から」ではなく、捕手・内野各ポジション・外野・複と投手役割でバランスよく割り当てる。
 * 投手の先発/セットアッパー/抑えの人数は既存の pitcherRole を維持し、枠の余りを中継ぎで埋める。
 */
export const assignBalancedFirstTeamStatus = (
  roster: Player[],
  options?: {
    pitcherSlots?: number;
    fielderQuotas?: Partial<typeof FIRST_TEAM_FIELDER_QUOTAS>;
    /** 一軍候補にできるか（体調不良・再登録待ちの除外など） */
    isEligible?: (p: Player) => boolean;
  },
): Player[] => {
  const pitcherSlots = options?.pitcherSlots ?? FIRST_TEAM_PITCHER_SLOTS;
  const quotas = { ...FIRST_TEAM_FIELDER_QUOTAS, ...options?.fielderQuotas };
  const fielderSlots =
    quotas.catcher +
    quotas.first +
    quotas.second +
    quotas.third +
    quotas.shortstop +
    quotas.outfield +
    quotas.utility;

  const firstPitcherIds = new Set<string>();
  const firstFielderIds = new Set<string>();

  const candidates = roster.filter(
    (p) => p.rosterStatus !== "育成" && (options?.isEligible?.(p) ?? true),
  );
  const pitchers = candidates.filter((p) => p.isPitcher || p.position === "投");
  const fielders = candidates.filter((p) => !p.isPitcher && p.position !== "投");

  const sortPitchers = (list: Player[]) =>
    [...list].sort((a, b) => getPitchingAbilityScore(b) - getPitchingAbilityScore(a));
  const sortBatters = (list: Player[]) =>
    [...list].sort((a, b) => battingAbilityScore(b) - battingAbilityScore(a));

  const addPitchers = (list: Player[]) => {
    for (const p of list) {
      if (firstPitcherIds.size >= pitcherSlots) break;
      if (!firstPitcherIds.has(p.id)) firstPitcherIds.add(p.id);
    }
  };

  // 役割人数はそのまま：先発 → セットアッパー → 抑え → 中継ぎ（能力順）
  addPitchers(sortPitchers(pitchers.filter((p) => p.pitcherRole === "先発")));
  addPitchers(sortPitchers(pitchers.filter((p) => p.pitcherRole === "セットアッパー")));
  addPitchers(sortPitchers(pitchers.filter((p) => p.pitcherRole === "抑え")));
  addPitchers(sortPitchers(pitchers.filter((p) => p.pitcherRole === "中継ぎ" || !p.pitcherRole)));
  addPitchers(sortPitchers(pitchers));

  const addFielders = (list: Player[], limit: number) => {
    let added = 0;
    for (const p of list) {
      if (firstFielderIds.size >= fielderSlots || added >= limit) break;
      if (!firstFielderIds.has(p.id)) {
        firstFielderIds.add(p.id);
        added++;
      }
    }
  };

  addFielders(sortBatters(fielders.filter((p) => p.position === "捕")), quotas.catcher);
  addFielders(sortBatters(fielders.filter((p) => p.position === "一")), quotas.first);
  addFielders(sortBatters(fielders.filter((p) => p.position === "二")), quotas.second);
  addFielders(sortBatters(fielders.filter((p) => p.position === "三")), quotas.third);
  addFielders(sortBatters(fielders.filter((p) => p.position === "遊")), quotas.shortstop);
  addFielders(sortBatters(fielders.filter((p) => p.position === "外")), quotas.outfield);
  addFielders(sortBatters(fielders.filter((p) => p.position === "複")), quotas.utility);

  // 枠が余ったら能力上位の残り野手で埋める
  addFielders(sortBatters(fielders), fielderSlots);

  return roster.map((p) => {
    if (p.rosterStatus) return p;
    const isPitcher = p.isPitcher || p.position === "投";
    const onFirst = isPitcher ? firstPitcherIds.has(p.id) : firstFielderIds.has(p.id);
    return { ...p, rosterStatus: onFirst ? "一軍" : "二軍", isBenchOut: false };
  });
};

/** 育成以外の一軍/二軍をいったん外し、最適枠で一軍を再割当 */
export const reassignBalancedFirstTeam = (roster: Player[]): Player[] => {
  const cleared = roster.map((p) =>
    p.rosterStatus === "育成"
      ? p
      : { ...p, rosterStatus: undefined, isBenchOut: false },
  );
  return assignBalancedFirstTeamStatus(cleared, {
    isEligible: (p) =>
      !((p.illnessGamesLeft ?? 0) > 0) && !((p.injuryGamesLeft ?? 0) > 0) && !((p.reregisterWaitGames ?? 0) > 0),
  });
};

export const getRandomName = () => {
  const surname = JAPANESE_SURNAMES[Math.floor(Math.random() * JAPANESE_SURNAMES.length)];
  const givenName = JAPANESE_GIVEN_NAMES[Math.floor(Math.random() * JAPANESE_GIVEN_NAMES.length)];
  return `${surname} ${givenName}`;
};

const PLAN_COUNTS: { [key: string]: { count: number; isPitcher: boolean } } = {
  投: { count: 26, isPitcher: true },
  捕: { count: 5, isPitcher: false },
  一: { count: 3, isPitcher: false },
  二: { count: 3, isPitcher: false },
  三: { count: 3, isPitcher: false },
  遊: { count: 3, isPitcher: false },
  外: { count: 11, isPitcher: false },
  複: { count: 4, isPitcher: false },
};

export const loadRoster = (
  teamName: string,
  forceFresh = false,
  pitcherRoleCounts?: PitcherRoleCounts,
): Player[] => {
  const STORAGE_KEY = rosterStorageKey(teamName);
  let roster: Player[] = [];
  let isFresh = forceFresh;

  const saved = !forceFresh && typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        roster = parsed.map((p: Player, idx: number) => {
          let pos = p.position;
          if (!pos) {
            if (p.isPitcher) {
              pos = "投";
            } else {
              const positions = ["捕", "一", "二", "三", "遊", "外", "複"];
              pos = positions[idx % positions.length] || "野";
            }
          } else if (["左", "中", "右", "野", "指"].includes(pos)) {
            pos = "外";
          }
          return {
            ...p,
            id: p.id || Math.random().toString(36).substring(2, 9),
            position: pos,
            isPitcher: pos === "投",
            stats: p.stats || createInitialStats(),
            gameStats: p.gameStats || createInitialGameStats(),
          };
        });
      } else {
        isFresh = true;
      }
    } catch {
      isFresh = true;
    }
  } else {
    isFresh = true;
  }

  if (isFresh && typeof window !== "undefined") {
    localStorage.removeItem(playersStorageKey(teamName));
    roster = [];

    const extraPlayers: Player[] = [];
    Object.entries(PLAN_COUNTS).forEach(([pos, info]) => {
      for (let i = 0; i < info.count; i++) {
        const isPitcher = info.isPitcher;
        extraPlayers.push({
          id: Math.random().toString(36).substring(2, 9),
          name: getRandomName(),
          isPitcher,
          position: pos,
          contact: isPitcher ? 5 + Math.floor(Math.random() * 11) : 20 + Math.floor(Math.random() * 40),
          power: isPitcher ? 2 + Math.floor(Math.random() * 9) : 10 + Math.floor(Math.random() * 50),
          speed: isPitcher ? 5 + Math.floor(Math.random() * 11) : 10 + Math.floor(Math.random() * 60),
          pitchVelo: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchControl: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchMovement: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchStamina: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          throws: Math.random() < 0.85 ? "右" : "左",
          bats: Math.random() < 0.65 ? "右" : "左",
          stats: createInitialStats(),
          gameStats: createInitialGameStats(),
        });
      }
    });
    roster = extraPlayers;

    const roleCounts = pitcherRoleCounts || { starter: 6, setup: 2, closer: 1 };
    let pitcherCount = 0;
    roster = roster.map((p) => {
      if (p.isPitcher || p.position === "投") {
        pitcherCount++;
        let role = "中継ぎ";
        if (pitcherCount <= roleCounts.starter) {
          role = "先発";
        } else if (pitcherCount <= roleCounts.starter + roleCounts.setup) {
          role = "セットアッパー";
        } else if (pitcherCount <= roleCounts.starter + roleCounts.setup + roleCounts.closer) {
          role = "抑え";
        }
        return { ...p, pitcherRole: role };
      }
      return p;
    });

    roster = assignBalancedFirstTeamStatus(roster);
    roster = assignTraditionalJerseyNumbers(roster);
  }

  roster = assignPlayerProfiles(roster, isFresh ? Math.random : undefined);

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(roster));
  }
  return roster;
};

export const loadStarters = (teamName: string, roster: Player[]): Player[] => {
  const STORAGE_KEY = playersStorageKey(teamName);
  const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && (parsed.length === 9 || parsed.length === 10)) {
        let loaded = [...parsed];
        if (loaded.length === 9) {
          const activeIds = new Set(loaded.map((p) => p.id));
          const pFound =
            roster.find((p) => (p.isPitcher || p.position === "投") && !activeIds.has(p.id)) ||
            roster.find((p) => p.isPitcher || p.position === "投");
          if (pFound) {
            loaded.push(pFound);
          } else {
            loaded.push(roster[0]);
          }
        }
        return loaded.map((savedPlayer: Player) => {
          const found = roster.find((p) => p.id === savedPlayer.id) || roster.find((p) => p.name === savedPlayer.name);
          if (found) {
            return {
              ...found,
              gameStats: savedPlayer.gameStats || createInitialGameStats(),
            };
          }
          return {
            ...savedPlayer,
            id: savedPlayer.id || Math.random().toString(36).substring(2, 9),
            stats: savedPlayer.stats || createInitialStats(),
            gameStats: savedPlayer.gameStats || createInitialGameStats(),
          };
        });
      }
    } catch (e) {
      console.error(`Failed to load starters for team ${teamName}`, e);
    }
  }

  const sortedRoster = [...roster].sort((a, b) => {
    const firstA = a.rosterStatus === "一軍" ? 1 : 0;
    const firstB = b.rosterStatus === "一軍" ? 1 : 0;
    if (firstB !== firstA) return firstB - firstA;
    const scoreA = (a.contact || 0) + (a.power || 0) + (a.speed || 0);
    const scoreB = (b.contact || 0) + (b.power || 0) + (b.speed || 0);
    return scoreB - scoreA;
  });

  const idealPositions = ["二", "遊", "中", "一", "三", "左", "右", "捕", "指", "投"];
  const starters: Player[] = [];
  const selectedIds = new Set<string>();

  idealPositions.forEach((pos, posIdx) => {
    let found = sortedRoster.find((p) => {
      if (selectedIds.has(p.id)) return false;
      return canPlayerPlayPosition(p, posIdx);
    });

    if (!found) {
      if (pos === "投") {
        found = sortedRoster.find((p) => (p.isPitcher || p.position === "投") && !selectedIds.has(p.id));
      } else {
        found = sortedRoster.find((p) => !p.isPitcher && p.position !== "投" && !selectedIds.has(p.id));
      }
    }
    if (!found) {
      found = sortedRoster.find((p) => !selectedIds.has(p.id));
    }
    if (found) {
      selectedIds.add(found.id);
      starters.push({
        ...found,
        currentPositionIndex: posIdx,
      });
    }
  });

  while (starters.length < 10) {
    const fallback =
      sortedRoster.find((p) => !selectedIds.has(p.id)) ||
      sortedRoster[Math.floor(Math.random() * sortedRoster.length)];
    if (fallback) {
      selectedIds.add(fallback.id);
      starters.push({
        ...fallback,
        currentPositionIndex: starters.length,
      });
    }
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(starters));
  }
  return starters;
};
