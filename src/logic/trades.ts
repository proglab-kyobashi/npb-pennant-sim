import type { Player } from "../types/baseball";
import { countsAsForeign } from "./registrationRules";
import { nextFreeJerseyForStatus } from "./jerseyNumbers";
import { overallOf } from "./scoutEval";
import { normalizeDateKey } from "./schedule";
import type { SeasonState } from "./season";
import { isOffseason } from "./season";

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const controlled = (roster: Player[]) => roster.filter((p) => (p.rosterStatus || "二軍") !== "育成").length;

export const TRADE_DEADLINE = "07-31";
export const TRADE_MAX_PLAYERS = 3;

/** トレードできない理由。できるなら null */
export const tradeBlockReason = (season: SeasonState): string | null => {
  const phase = season.phase ?? "regular";
  if (phase !== "regular" && !isOffseason(season)) return "ポストシーズン中はトレードできません";
  if (isOffseason(season)) return null;
  const date = season.schedule[season.currentDayIndex]?.date;
  if (!date) return null;
  const key = normalizeDateKey(date).slice(5);
  if (key > TRADE_DEADLINE) return "トレード期限（7月31日）を過ぎています";
  return null;
};

const foreignBalanceOk = (roster: Player[]): boolean => {
  const foreign = roster.filter(countsAsForeign);
  if (foreign.length === 0) return true;
  const pitchers = foreign.filter(isPitcher).length;
  const fielders = foreign.length - pitchers;
  return pitchers > 0 && fielders > 0;
};

const sideOk = (roster: Player[]): string | null => {
  if (controlled(roster) > 70) return "支配下が70人を超えます";
  if (roster.filter(countsAsForeign).length > 9) return "外国人が9名を超えます";
  if (!foreignBalanceOk(roster)) return "外国人は投手と野手の両方を残す必要があります";
  if (roster.filter(isPitcher).length < 8) return "投手が足りなくなります";
  if (roster.filter((p) => !isPitcher(p)).length < 10) return "野手が足りなくなります";
  return null;
};

const relocate = (player: Player, roster: Player[]): Player => {
  const status = player.rosterStatus === "育成" ? "育成" : "二軍";
  const used = new Set(roster.map((p) => String(p.jerseyNumber ?? "")));
  return {
    ...player,
    rosterStatus: status,
    isBenchOut: false,
    currentPositionIndex: undefined,
    jerseyNumber: nextFreeJerseyForStatus(status, used),
  };
};

export interface TradeProposal {
  userGives: Player[];
  userGets: Player[];
}

export const validateTrade = (
  userRoster: Player[],
  otherRoster: Player[],
  giveIds: string[],
  getIds: string[],
): string | null => {
  if (giveIds.length === 0 || getIds.length === 0) return "出す選手と迎える選手を選んでください";
  if (giveIds.length > TRADE_MAX_PLAYERS || getIds.length > TRADE_MAX_PLAYERS) return `一度に動かせるのは各球団${TRADE_MAX_PLAYERS}人までです`;
  const gives = giveIds.map((id) => userRoster.find((p) => p.id === id));
  const gets = getIds.map((id) => otherRoster.find((p) => p.id === id));
  if (gives.some((p) => !p) || gets.some((p) => !p)) return "選んだ選手が見つかりません";
  const giveSet = new Set(giveIds);
  const getSet = new Set(getIds);
  const nextUserBase = userRoster.filter((p) => !giveSet.has(p.id));
  const nextOtherBase = otherRoster.filter((p) => !getSet.has(p.id));
  const nextUser = [...nextUserBase, ...gets.map((p) => relocate(p!, nextUserBase))];
  const nextOther = [...nextOtherBase, ...gives.map((p) => relocate(p!, nextOtherBase))];
  return sideOk(nextUser) ?? sideOk(nextOther);
};

export const applyTrade = (
  userRoster: Player[],
  otherRoster: Player[],
  giveIds: string[],
  getIds: string[],
): { userRoster: Player[]; otherRoster: Player[] } => {
  const giveSet = new Set(giveIds);
  const getSet = new Set(getIds);
  const gives = userRoster.filter((p) => giveSet.has(p.id));
  const gets = otherRoster.filter((p) => getSet.has(p.id));
  const nextUserBase = userRoster.filter((p) => !giveSet.has(p.id));
  const nextOtherBase = otherRoster.filter((p) => !getSet.has(p.id));
  const movedGets = gets.map((p) => relocate(p, nextUserBase));
  const movedGives = gives.map((p) => relocate(p, nextOtherBase));
  return {
    userRoster: [...nextUserBase, ...movedGets],
    otherRoster: [...nextOtherBase, ...movedGives],
  };
};

const packageValue = (players: Player[]) => players.reduce((sum, p) => sum + overallOf(p), 0);

/** 相手球団が受けるか。出す選手の合計が、迎える選手より大きく下回ると断る */
export const cpuAcceptsTrade = (userGives: Player[], userGets: Player[]): boolean => {
  if (userGives.length === 0 || userGets.length === 0) return false;
  const give = packageValue(userGives);
  const get = packageValue(userGets);
  const bestGet = Math.max(...userGets.map(overallOf));
  const bestGive = Math.max(...userGives.map(overallOf));
  if (bestGet >= 78 && bestGive < bestGet - 8) return false;
  return give + 4 >= get;
};
