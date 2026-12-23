import type { Player } from "../types/baseball";

export const POSITION_SHORT_NAMES = ["二", "遊", "中", "一", "三", "左", "右", "捕", "指", "投"] as const;

/** ユーティリティが設定できる守備グループ */
export const UTILITY_ELIGIBLE_OPTIONS = ["捕", "一", "二", "三", "遊", "外"] as const;
export type UtilityEligibleOption = (typeof UTILITY_ELIGIBLE_OPTIONS)[number];

export const getPositionName = (index: number) => {
  return POSITION_SHORT_NAMES[index] || "野";
};

export const getFullPositionName = (shortName: string): string => {
  const n = (shortName || "").trim();
  if (n === "捕" || n === "捕手" || n === "捕る") return "捕手";

  const mapping: Record<string, string> = {
    二: "二塁手",
    遊: "遊撃手",
    中: "中堅手",
    一: "一塁手",
    三: "三塁手",
    左: "左翼手",
    右: "右翼手",
    外: "外野手",
    複: "ユーティリティ",
    野: "野手",
    指: "指名打者",
    投: "投手",
  };
  return mapping[n] || n;
};

export const getPositionIndexByName = (posName: string | undefined): number => {
  if (!posName) return 8;
  const idx = POSITION_SHORT_NAMES.indexOf(posName as (typeof POSITION_SHORT_NAMES)[number]);
  return idx !== -1 ? idx : 8;
};

export const getPlayerCurrentPositionIndex = (player: Player | undefined, defaultIdx: number): number => {
  if (!player) return defaultIdx;
  if (player.currentPositionIndex !== undefined) {
    return player.currentPositionIndex;
  }
  if (player.position) {
    return getPositionIndexByName(player.position);
  }
  return defaultIdx;
};

export const getPlayerByPositionIndex = (players: Player[], posIndex: number): Player => {
  const found = players.find((p, idx) => getPlayerCurrentPositionIndex(p, idx) === posIndex);
  if (found) return found;
  return players[posIndex] || players[0];
};

export const updatePlayerInTeamByPositionIndex = (
  players: Player[],
  posIndex: number,
  updatedPlayer: Player,
): Player[] => {
  return players.map((p, idx) => {
    const currentPos = getPlayerCurrentPositionIndex(p, idx);
    if (currentPos === posIndex) {
      return updatedPlayer;
    }
    return p;
  });
};

/** ユーティリティの守備適性（未設定時は全野手ポジション可 ※ensure後は通常ランダム済み） */
export const getUtilityEligible = (player: Player): string[] => {
  if (player.eligiblePositions && player.eligiblePositions.length > 0) {
    return player.eligiblePositions;
  }
  return [...UTILITY_ELIGIBLE_OPTIONS];
};

/** 初回生成用: 複の守備適性を2〜4箇所ランダム。まれに全ポジション可 */
export const rollUtilityEligiblePositions = (): string[] => {
  // 約8%で全守備可
  if (Math.random() < 0.08) {
    return [...UTILITY_ELIGIBLE_OPTIONS];
  }
  const pool = [...UTILITY_ELIGIBLE_OPTIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const n = 2 + Math.floor(Math.random() * 3); // 2〜4
  return pool.slice(0, n);
};

/** 複で守備適性が未設定ならランダム付与 */
export const ensureUtilityEligibleOnPlayer = (p: Player): Player => {
  if (p.position !== "複") return p;
  if (p.eligiblePositions && p.eligiblePositions.length > 0) return p;
  return { ...p, eligiblePositions: rollUtilityEligiblePositions() };
};

export const ensureUtilityEligibleOnRoster = (roster: Player[]): Player[] =>
  roster.map(ensureUtilityEligibleOnPlayer);

const utilityCanPlay = (eligible: string[], posIndex: number): boolean => {
  if (posIndex === 8) return true; // 指名打者は常に可
  if (posIndex === 9) return false;
  if (posIndex === 7) return eligible.includes("捕");
  if (posIndex === 0) return eligible.includes("二");
  if (posIndex === 1) return eligible.includes("遊");
  if (posIndex === 3) return eligible.includes("一");
  if (posIndex === 4) return eligible.includes("三");
  if (posIndex === 2 || posIndex === 5 || posIndex === 6) {
    return eligible.includes("外") || eligible.includes("左") || eligible.includes("中") || eligible.includes("右");
  }
  return false;
};

export const canPlayerPlayPosition = (player: Player, posIndex: number): boolean => {
  if (posIndex === 9) {
    return !!(player.isPitcher || player.position === "投");
  }

  if (player.position === "複") {
    if (player.isPitcher) return false;
    return utilityCanPlay(getUtilityEligible(player), posIndex);
  }

  if (posIndex === 8) {
    return !player.isPitcher && player.position !== "投";
  }

  const pPos = player.position || "";

  if (posIndex === 0) return pPos === "二";
  if (posIndex === 1) return pPos === "遊";
  if (posIndex === 3) return pPos === "一";
  if (posIndex === 4) return pPos === "三";

  if (posIndex === 2 || posIndex === 5 || posIndex === 6) {
    return ["外", "左", "中", "右"].includes(pPos);
  }

  if (posIndex === 7) {
    return pPos === "捕";
  }

  return false;
};

export const classifyRosterGroup = (
  p: Player,
): "pitcher" | "catcher" | "infield" | "outfield" | "utility" => {
  if (p.isPitcher || p.position === "投") return "pitcher";
  if (p.position === "捕") return "catcher";
  if (p.position === "複") return "utility";
  if (["一", "二", "三", "遊"].includes(p.position || "")) return "infield";
  return "outfield";
};
