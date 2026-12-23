import type { Coach, Player } from "../types/baseball";
import { FOREIGN_SURNAMES } from "../data/names";
import { ensurePlayerProfile } from "./playerProfile";
import { createInitialStats } from "./stats";
import { nextFreeJerseyForStatus } from "./jerseyNumbers";
import { countsAsForeign } from "./registrationRules";
import { overallOf, scoutNoise, scoutVisibleCount, scoutedAbility } from "./scoutEval";
import { assignDefaultUsages } from "./usage";
import type { TeamId } from "./league";

export interface ForeignCandidate {
  id: string;
  name: string;
  isPitcher: boolean;
  position: string;
  contact: number;
  power: number;
  speed: number;
  pitchVelo?: number;
  pitchControl?: number;
  pitchMovement?: number;
  pitchStamina?: number;
  throws: "右" | "左";
  bats: "右" | "左";
  age: number;
}

export interface ForeignMarketState {
  candidates: ForeignCandidate[];
  signedIds: string[];
  userDone: boolean;
}

const rand = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export const generateForeignMarket = (rng: () => number = Math.random, year = 2027): ForeignCandidate[] => {
  const names = [...FOREIGN_SURNAMES];
  const list: ForeignCandidate[] = [];
  for (let i = 0; i < 24; i++) {
    const isPitcher = i < 12;
    const name = names.splice(Math.floor(rng() * names.length), 1)[0] || `助っ人${i + 1}`;
    list.push({
      id: `fx${year}-${i}`,
      name,
      isPitcher,
      position: isPitcher ? "投" : ["捕", "一", "二", "三", "遊", "外"][i % 6],
      contact: isPitcher ? rand(rng, 6, 16) : rand(rng, 35, 88),
      power: isPitcher ? rand(rng, 3, 12) : rand(rng, 40, 96),
      speed: isPitcher ? rand(rng, 8, 18) : rand(rng, 20, 80),
      pitchVelo: isPitcher ? rand(rng, 48, 96) : undefined,
      pitchControl: isPitcher ? rand(rng, 32, 88) : undefined,
      pitchMovement: isPitcher ? rand(rng, 36, 92) : undefined,
      pitchStamina: isPitcher ? rand(rng, 40, 90) : undefined,
      throws: rng() < 0.75 ? "右" : "左",
      bats: rng() < 0.58 ? "右" : "左",
      age: rand(rng, 25, 34),
    });
  }
  return list;
};

export const visibleForeignCandidates = (market: ForeignMarketState, coaches: Coach[]): ForeignCandidate[] => {
  const open = market.candidates.filter((c) => !market.signedIds.includes(c.id));
  const noise = scoutNoise(coaches);
  const ranked = [...open].sort(
    (a, b) => scoutedAbility(overallOf(b), noise, b.id) - scoutedAbility(overallOf(a), noise, a.id),
  );
  return ranked.slice(0, scoutVisibleCount(coaches, ranked.length));
};

const foreignSides = (roster: Player[]) => {
  const foreigners = roster.filter(countsAsForeign);
  return {
    pitchers: foreigners.filter((p) => p.isPitcher || p.position === "投").length,
    fielders: foreigners.filter((p) => !(p.isPitcher || p.position === "投")).length,
  };
};

export const canSignForeign = (roster: Player[], candidate: ForeignCandidate): string | null => {
  if (roster.filter((p) => (p.rosterStatus || "二軍") !== "育成").length >= 70) return "支配下が70人です";
  if (roster.filter(countsAsForeign).length >= 9) return "外国人が9名です。先に1人外してください";
  const sides = foreignSides(roster);
  if (candidate.isPitcher && sides.fielders === 0 && sides.pitchers >= 1) {
    return "外国人は投手と野手の両方を残してください";
  }
  if (!candidate.isPitcher && sides.pitchers === 0 && sides.fielders >= 1) {
    return "外国人は投手と野手の両方を残してください";
  }
  return null;
};

export const candidateToPlayer = (candidate: ForeignCandidate, roster: Player[], debutYear?: number): Player => {
  const used = new Set(roster.map((p) => String(p.jerseyNumber ?? "")));
  const player = ensurePlayerProfile({
    id: candidate.id,
    name: candidate.name,
    contact: candidate.contact,
    power: candidate.power,
    speed: candidate.speed,
    isPitcher: candidate.isPitcher,
    position: candidate.position,
    pitchVelo: candidate.pitchVelo,
    pitchControl: candidate.pitchControl,
    pitchMovement: candidate.pitchMovement,
    pitchStamina: candidate.pitchStamina,
    throws: candidate.throws,
    bats: candidate.bats,
    isForeign: true,
    hasDomesticFA: false,
    rosterStatus: "二軍",
    jerseyNumber: nextFreeJerseyForStatus("二軍", used),
    age: candidate.age,
    serviceYears: 0,
    debutYear,
    stats: createInitialStats(),
  });
  return assignDefaultUsages([player], [])[0];
};

export const cpuSignForeigners = (
  market: ForeignMarketState,
  teamId: TeamId,
  roster: Player[],
  coaches: Coach[],
  rng: () => number = Math.random,
  debutYear?: number,
): { market: ForeignMarketState; roster: Player[] } => {
  let nextRoster = roster;
  let signed = [...market.signedIds];
  const noise = scoutNoise(coaches);
  const weakestForeign = (roster: Player[], pitcher: boolean): Player | null => {
    const rows = roster.filter((p) => countsAsForeign(p) && !!(p.isPitcher || p.position === "投") === pitcher);
    if (rows.length === 0) return null;
    return [...rows].sort((a, b) => overallOf(a) - overallOf(b))[0];
  };
  for (let n = 0; n < 2; n++) {
    let pool = nextRoster;
    if (pool.filter(countsAsForeign).length >= 9) {
      const drop = weakestForeign(pool, n === 0);
      if (drop) pool = pool.filter((p) => p.id !== drop.id);
    }
    const open = market.candidates
      .filter((c) => !signed.includes(c.id) && !canSignForeign(pool, c))
      .sort((a, b) => scoutedAbility(overallOf(b), noise, `${teamId}:${b.id}`) - scoutedAbility(overallOf(a), noise, `${teamId}:${a.id}`));
    const pick = open[0];
    if (!pick || rng() < 0.35) break;
    nextRoster = [...pool, candidateToPlayer(pick, pool, debutYear)];
    signed = [...signed, pick.id];
  }
  return { market: { ...market, signedIds: signed }, roster: nextRoster };
};
