/**
 * CPU同士の打席単位シミュレーション（スキップ／他カード用）。
 * 先発はローテ＋休養、試合中は手動試合と同じ継投判断を使う。
 */
import type { BaseState, LogEntry, Player, Team } from "../types/baseball";
import {
  doubleLabel,
  homeRunDirection,
  outLabel,
  singleLabel,
  strikeoutLabel,
  tripleLabel,
} from "./battedBall";
import type { CoachingModifiers } from "./coaches";
import { describeScoringSituation, describeWalkOff, homeRunName, type PlayKind } from "./commentary";
import { applyPostGameForm, getConditionModifier, getFatigueModifier } from "./condition";
import { decidePitchingChange } from "./cpuManager";
import {
  autoAssignBenchOut,
  isGameDayEligible,
  pickNextRotationStarter,
} from "./gameDayRoster";
import type { TeamId } from "./league";
import { getWeatherGameMods, rainCalledInning, rollRainCalled, type DayWeather } from "./schedule";
import { assignDefaultUsages, getRelieverUsage, getStarterUsage } from "./usage";
import { getPlayStyleAbilityMult } from "./playerProfile";
import { applyInjuryExit, isInjured, markInjured, maybeInjureAfterPa, pickInjuryReplacement } from "./injuries";
import { decidePitchingRecords, type PitcherAppearance } from "./pitchingDecisions";

export interface CpuGameSimInput {
  homeId: TeamId;
  awayId: TeamId;
  homeName: string;
  awayName: string;
  homeRoster: Player[];
  awayRoster: Player[];
  homePlayers?: Player[];
  awayPlayers?: Player[];
  homeMods?: CoachingModifiers;
  awayMods?: CoachingModifiers;
  weather?: DayWeather;
  venue?: string;
  rng?: () => number;
  /** false なら練習試合。公式の今季成績は増やさない */
  officialStats?: boolean;
}

export interface CpuBoxBatter {
  name: string;
  ab: number;
  h: number;
  r: number;
  rbi: number;
  hr: number;
  bb: number;
  so: number;
}

export interface CpuBoxPitcher {
  name: string;
  outs: number;
  h: number;
  r: number;
  er: number;
  bb: number;
  so: number;
  hr: number;
}

export interface CpuBoxScore {
  awayBatters: CpuBoxBatter[];
  homeBatters: CpuBoxBatter[];
  awayPitchers: CpuBoxPitcher[];
  homePitchers: CpuBoxPitcher[];
}

export interface CpuGameSimResult {
  homeId: TeamId;
  awayId: TeamId;
  homeScore: number;
  awayScore: number;
  homeStarterId: string | null;
  awayStarterId: string | null;
  homeRoster: Player[];
  awayRoster: Player[];
  detailLog: LogEntry[];
  inningScores: { away: (number | string)[]; home: (number | string)[] };
  boxScore: CpuBoxScore;
  rainCalled?: boolean;
  calledAfterInning?: number;
  venue: string;
}

const isPitcherPlayer = (p: Player) => !!(p.isPitcher || p.position === "投");

const formOf = (p: Player) => getConditionModifier(p.condition) * getFatigueModifier(p.fatigue);

const emptyGameStats = (): NonNullable<Player["gameStats"]> => ({
  atBats: 0,
  hits: 0,
  doubles: 0,
  triples: 0,
  homeRuns: 0,
  rbis: 0,
  steals: 0,
  stealAttempts: 0,
  outs: 0,
  walks: 0,
  pitchOuts: 0,
  pitchHits: 0,
  pitchHrs: 0,
  pitchRuns: 0,
  pitchEarnedRuns: 0,
  pitchWalks: 0,
  plateResults: [],
  pitchCount: 0,
  pitchStrikeouts: 0,
  battersFaced: 0,
});

const ensureGs = (p: Player): Player => ({
  ...p,
  gameStats: p.gameStats ? { ...emptyGameStats(), ...p.gameStats } : emptyGameStats(),
  stats: { ...p.stats },
});

/** 直近に先発したローテ投手（休養日数が最も少ない先発） */
const lastRotationStarterId = (roster: Player[]): string | undefined => {
  const rotation = roster.filter(
    (p) =>
      (p.rosterStatus || "二軍") === "一軍" &&
      isPitcherPlayer(p) &&
      p.pitcherRole === "先発" &&
      p.daysSinceLastPitch != null,
  );
  if (rotation.length === 0) return undefined;
  return rotation.reduce((best, p) =>
    (p.daysSinceLastPitch ?? 99) < (best.daysSinceLastPitch ?? 99) ? p : best,
  ).id;
};

const pickCpuStarter = (roster: Player[]): Player | null => {
  const next = pickNextRotationStarter(roster, lastRotationStarterId(roster));
  if (next) return next;
  return (
    roster.find((p) => isPitcherPlayer(p) && isGameDayEligible(p)) ||
    roster.find((p) => (p.rosterStatus || "二軍") === "一軍" && isPitcherPlayer(p) && !isInjured(p)) ||
    null
  );
};

const pickBatters = (roster: Player[], storedPlayers?: Player[]): Player[] => {
  const byId = new Map(roster.map((p) => [p.id, p]));
  if (storedPlayers && storedPlayers.length >= 9) {
    const fromStored = storedPlayers
      .slice(0, 9)
      .map((p) => byId.get(p.id) || p)
      .filter((p) => !isPitcherPlayer(p) && isGameDayEligible(p));
    if (fromStored.length === 9) {
      return fromStored.map((p) => ensureGs({ ...p, gameStats: emptyGameStats() }));
    }
  }

  const fielders = roster
    .filter((p) => isGameDayEligible(p) && !isPitcherPlayer(p))
    .sort(
      (a, b) =>
        (b.contact + b.power * 0.8) * formOf(b) - (a.contact + a.power * 0.8) * formOf(a),
    );
  const bats = fielders.slice(0, 9).map((p) => ensureGs({ ...p, gameStats: emptyGameStats() }));
  while (bats.length < 9 && roster.length > 0) {
    bats.push(ensureGs({ ...roster[bats.length % roster.length], gameStats: emptyGameStats() }));
  }
  return bats.slice(0, 9);
};

const basesStr = (b: BaseState) =>
  `${b.first ? "1" : "-"}${b.second ? "2" : "-"}${b.third ? "3" : "-"}`;

const dummyPitcher = (name: string): Player => ({
  id: `${name}-sp`,
  name: "投手",
  contact: 20,
  power: 20,
  speed: 20,
  isPitcher: true,
  position: "投",
  pitcherRole: "先発",
  pitchVelo: 50,
  pitchControl: 50,
  pitchMovement: 50,
  pitchStamina: 50,
  stats: {
    games: 0,
    atBats: 0,
    hits: 0,
    doubles: 0,
    triples: 0,
    homeRuns: 0,
    rbis: 0,
    steals: 0,
    stealAttempts: 0,
    outs: 0,
    pitchOuts: 0,
    pitchHits: 0,
    pitchHrs: 0,
    pitchRuns: 0,
  },
  gameStats: emptyGameStats(),
});

const resolvePa = (
  batter: Player,
  pitcher: Player,
  bases: BaseState,
  outs: number,
  battingMods: CoachingModifiers | undefined,
  fieldingMods: CoachingModifiers | undefined,
  weather: DayWeather,
  rng: () => number,
) => {
  const weatherMods = getWeatherGameMods(weather);
  const formBat = formOf(batter);
  const formPit = formOf(pitcher) * (fieldingMods?.pitchingMult ?? 1);
  const pitchOuts = pitcher.gameStats?.pitchOuts || 0;
  const pStamina = pitcher.pitchStamina ?? 50;
  const isStarterRole = pitcher.pitcherRole === "先発";
  const baseStaminaLimit = isStarterRole ? 15 + pStamina * 0.25 : 3 + pStamina * 0.08;
  const restDays = pitcher.daysSinceLastPitch ?? 99;
  let staminaLimitMult = 1 - (pitcher.fatigue ?? 0) * 0.004;
  if (isStarterRole && restDays <= 3) staminaLimitMult *= 0.82;
  else if (isStarterRole && restDays <= 4) staminaLimitMult *= 0.9;
  const staminaLimit = baseStaminaLimit * staminaLimitMult;
  const fatigueRatio =
    pitchOuts > staminaLimit ? Math.min(0.5, (pitchOuts - staminaLimit) * 0.04) : 0;

  const effVelo = (pitcher.pitchVelo ?? 50) * (1 - fatigueRatio) * formPit * getPlayStyleAbilityMult(pitcher, "pitchVelo");
  const effControl =
    (pitcher.pitchControl ?? 50) *
    (1 - fatigueRatio) *
    formPit *
    (fieldingMods?.controlMult ?? 1) *
    weatherMods.controlMult *
    getPlayStyleAbilityMult(pitcher, "pitchControl");
  const effMovement = (pitcher.pitchMovement ?? 50) * (1 - fatigueRatio) * formPit * getPlayStyleAbilityMult(pitcher, "pitchMovement");
  const scoutingEdge = Math.sqrt((battingMods?.scoutingMult ?? 1) / (fieldingMods?.scoutingMult ?? 1));
  const weatherOff = 0.92 + 0.08 * weatherMods.offenseMult;
  const styleContact = getPlayStyleAbilityMult(batter, "contact");
  const stylePower = getPlayStyleAbilityMult(batter, "power");
  const styleSpeed = getPlayStyleAbilityMult(batter, "speed");
  const effContact =
    batter.contact * formBat * styleContact * (1.08 - effMovement / 550) * (1.1 - effVelo / 700) * scoutingEdge * weatherOff;

  const hitWeight = 19.5 * (Math.max(12, effContact) / 50) * (battingMods?.battingMult ?? 1);
  const walkWeight = 6.2 * (1.3 - effControl / 105);
  const outWeight = 74;
  const randVal = rng() * (hitWeight + walkWeight + outWeight);

  let newBases = { ...bases };
  let newOuts = outs;
  let runs = 0;
  let hit = false;
  let type = "out";
  let short = "凡打";
  let logResult = "";

  const b = ensureGs(batter);
  const p = ensureGs(pitcher);
  p.gameStats!.battersFaced = (p.gameStats!.battersFaced || 0) + 1;
  p.gameStats!.pitchCount = (p.gameStats!.pitchCount || 0) + 3 + Math.floor(rng() * 4);

  const r3 = newBases.third;
  const r2 = newBases.second;
  const r1 = newBases.first;
  const spd = (pl: Player | null) => (pl ? pl.speed * formOf(pl) * weatherMods.speedMult * getPlayStyleAbilityMult(pl, "speed") : 0);

  if (randVal < hitWeight) {
    hit = true;
    const singleW = 20;
    const doubleW = 4.2 * ((batter.power * formBat * stylePower) / 55);
    const tripleW = 1.1 * ((batter.speed * formBat * styleSpeed * weatherMods.speedMult) / 70);
    const hrW = 2.2 * ((batter.power * formBat * stylePower) / 55) * (0.9 + 0.1 * weatherMods.hrMult);
    const randType = rng() * (singleW + doubleW + tripleW + hrW);

    b.stats.atBats += 1;
    b.stats.hits += 1;
    b.gameStats!.atBats += 1;
    b.gameStats!.hits += 1;
    p.stats.pitchHits += 1;
    p.gameStats!.pitchHits += 1;

    if (randType < singleW) {
      if (r3) runs += 1;
      let n3: Player | null = null;
      let n2: Player | null = null;
      if (r2) {
        if (rng() < 0.48 + spd(r2) / 240) runs += 1;
        else n3 = r2;
      }
      if (r1) {
        if (rng() < 0.25 + spd(r1) / 240 && !n3) n3 = r1;
        else n2 = r1;
      }
      newBases = { third: n3, second: n2, first: b };
      const label = singleLabel(rng);
      type = "single";
      short = label.short;
      logResult = `${b.name} ${label.log}！`;
    } else if (randType < singleW + doubleW) {
      if (r3) runs += 1;
      if (r2) runs += 1;
      let n3: Player | null = null;
      if (r1) {
        if (rng() < 0.28 + spd(r1) / 250) runs += 1;
        else n3 = r1;
      }
      b.stats.doubles += 1;
      b.gameStats!.doubles += 1;
      newBases = { third: n3, second: b, first: null };
      const label = doubleLabel(rng);
      type = "double";
      short = label.short;
      logResult = `${b.name} ${label.log}！`;
    } else if (randType < singleW + doubleW + tripleW) {
      if (r3) runs += 1;
      if (r2) runs += 1;
      if (r1) runs += 1;
      b.stats.triples += 1;
      b.gameStats!.triples += 1;
      newBases = { first: null, second: null, third: b };
      const label = tripleLabel(rng);
      type = "triple";
      short = label.short;
      logResult = `${b.name} ${label.log}！！！`;
    } else {
      const runnersOn = (r3 ? 1 : 0) + (r2 ? 1 : 0) + (r1 ? 1 : 0);
      runs = 1 + runnersOn;
      b.stats.homeRuns += 1;
      b.gameStats!.homeRuns += 1;
      p.stats.pitchHrs += 1;
      p.gameStats!.pitchHrs += 1;
      newBases = { first: null, second: null, third: null };
      const direction = homeRunDirection(rng);
      type = "homeRun";
      short = direction.short;
      logResult = `${b.name} ${direction.log}${homeRunName(runnersOn)}！！！`;
    }
    if (runs > 0) {
      b.stats.rbis += runs;
      b.gameStats!.rbis += runs;
    }
  } else if (randVal < hitWeight + walkWeight) {
    const isHbp = rng() < 0.12;
    type = isHbp ? "hitByPitch" : "walk";
    short = isHbp ? "死球" : "四球";
    logResult = `${b.name} ${short}！`;
    b.stats.walks = (b.stats.walks || 0) + 1;
    b.gameStats!.walks = (b.gameStats!.walks || 0) + 1;
    p.stats.pitchWalks = (p.stats.pitchWalks || 0) + 1;
    p.gameStats!.pitchWalks = (p.gameStats!.pitchWalks || 0) + 1;
    let n3 = r3;
    let n2 = r2;
    const n1 = b;
    if (r1) {
      n2 = r1;
      if (r2) {
        n3 = r2;
        if (r3) runs += 1;
      }
    }
    newBases = { third: n3, second: n2, first: n1 };
    if (runs > 0) {
      b.stats.rbis += runs;
      b.gameStats!.rbis += runs;
    }
  } else {
    const koChance = Math.max(
      0.08,
      Math.min(0.38, 0.14 * (2.15 - (batter.contact * formBat * styleContact) / 52) * (0.85 + effVelo / 140 + effMovement / 140)),
    );
    const isStrikeout = rng() < koChance;
    const isError = !isStrikeout && rng() < 0.018 * (fieldingMods?.errorMult ?? 1) * weatherMods.errorMult;
    if (isError) {
      if (r3 && rng() < 0.55) runs += 1;
      newBases = { third: r2, second: r1, first: { ...b, reachedOnError: true } };
      type = "error";
      short = "エラー出塁";
      logResult = `${b.name} の打球を野手がエラー！`;
      b.stats.atBats += 1;
      b.gameStats!.atBats += 1;
    } else {
      newOuts += 1;
      type = isStrikeout ? "strikeout" : "out";
      const label = isStrikeout ? strikeoutLabel(rng) : outLabel(rng);
      short = label.short;
      logResult = `${b.name} ${label.log}！`;
      b.stats.atBats += 1;
      b.stats.outs += 1;
      b.gameStats!.atBats += 1;
      b.gameStats!.outs += 1;
      p.stats.pitchOuts += 1;
      p.gameStats!.pitchOuts += 1;
      if (isStrikeout) {
        p.gameStats!.pitchStrikeouts = (p.gameStats!.pitchStrikeouts || 0) + 1;
        p.stats.pitchStrikeouts = (p.stats.pitchStrikeouts || 0) + 1;
      }
    }
  }

  b.gameStats!.plateResults = [...(b.gameStats!.plateResults || []), short];
  if (runs > 0) {
    p.stats.pitchRuns += runs;
    p.gameStats!.pitchRuns += runs;
    p.gameStats!.pitchEarnedRuns = (p.gameStats!.pitchEarnedRuns || 0) + runs;
  }

  return { batter: b, pitcher: p, bases: newBases, outs: newOuts, runs, hit, logResult, type };
};

interface SideState {
  team: Team;
  pitcher: Player;
  starterId: string;
  usedPitchers: Player[];
  exitedIds: string[];
  appearances: PitcherAppearance[];
}

const buildSide = (name: string, rosterIn: Player[], storedPlayers?: Player[]): SideState => {
  let roster = assignDefaultUsages(rosterIn, storedPlayers?.map((p) => p.id) ?? []);
  const batters = pickBatters(roster, storedPlayers);
  const starterRaw = pickCpuStarter(roster);
  roster = autoAssignBenchOut(roster, [...batters, ...(starterRaw ? [starterRaw] : [])]);
  const starter = starterRaw
    ? roster.find((p) => p.id === starterRaw.id) || starterRaw
    : null;
  const pitcher = ensureGs(
    starter ? { ...starter, gameStats: emptyGameStats() } : dummyPitcher(name),
  );
  const team: Team = {
    name,
    score: 0,
    hits: 0,
    inningScores: Array.from({ length: 12 }, () => "-" as number | string),
    batterIndex: 0,
    players: batters,
    roster: roster.map((p) => ensureGs({ ...p, gameStats: emptyGameStats() })),
  };
  return {
    team,
    pitcher,
    starterId: pitcher.id,
    usedPitchers: [pitcher],
    exitedIds: [],
    appearances: [{ id: pitcher.id, isStarter: true, entryLead: 0, exitLead: 0, outs: 0 }],
  };
};

const closeAppearance = (side: SideState, exitLead: number) => {
  const current = side.appearances[side.appearances.length - 1];
  if (!current || current.id !== side.pitcher.id) return;
  current.exitLead = exitLead;
  current.outs = side.pitcher.gameStats?.pitchOuts || 0;
};

const openAppearance = (side: SideState, pitcher: Player, entryLead: number) => {
  side.appearances.push({
    id: pitcher.id,
    isStarter: false,
    entryLead,
    exitLead: entryLead,
    outs: 0,
  });
};

const bullpenOf = (side: SideState): Player[] => {
  const used = new Set(side.usedPitchers.map((p) => p.id));
  return side.team.roster.filter(
    (p) => isPitcherPlayer(p) && isGameDayEligible(p) && !used.has(p.id) && p.id !== side.pitcher.id,
  );
};

const savePitcher = (side: SideState, pitcher: Player) => {
  const idx = side.usedPitchers.findIndex((p) => p.id === pitcher.id);
  if (idx >= 0) side.usedPitchers[idx] = pitcher;
  else side.usedPitchers.push(pitcher);
  side.team.roster = side.team.roster.map((p) => (p.id === pitcher.id ? pitcher : p));
  side.pitcher = pitcher;
};

const maybeChangePitcher = (
  side: SideState,
  battingTeam: Team,
  ctx: {
    inning: number;
    outs: number;
    bases: BaseState;
    battingScore: number;
    batterBats?: "右" | "左";
  },
): { changed: boolean; reason?: string; incoming?: Player } => {
  const runnersOn =
    (ctx.bases.first ? 1 : 0) + (ctx.bases.second ? 1 : 0) + (ctx.bases.third ? 1 : 0);
  const pitcher = side.pitcher;
  const rosterPitcher = side.team.roster.find((p) => p.id === pitcher.id);
  const withUsage = {
    ...pitcher,
    starterUsage: rosterPitcher?.starterUsage ?? pitcher.starterUsage,
    relieverUsage: rosterPitcher?.relieverUsage ?? pitcher.relieverUsage,
  };
  const decision = decidePitchingChange({
    pitcher: withUsage,
    isStarter: pitcher.id === side.starterId,
    starterUsage: getStarterUsage(withUsage),
    relieverUsage: getRelieverUsage(withUsage),
    bullpen: bullpenOf(side).map((p) => {
      const r = side.team.roster.find((x) => x.id === p.id);
      return { ...p, relieverUsage: r?.relieverUsage ?? p.relieverUsage };
    }),
    inning: ctx.inning,
    runnersOn,
    isInningStart: ctx.outs === 0 && runnersOn === 0,
    lead: side.team.score - ctx.battingScore,
    batterBats: ctx.batterBats,
  });
  if (!decision) return { changed: false };
  savePitcher(side, side.pitcher);
  const lead = side.team.score - ctx.battingScore;
  closeAppearance(side, lead);
  const incoming = ensureGs({ ...decision.incoming, gameStats: emptyGameStats() });
  side.pitcher = incoming;
  side.usedPitchers.push(incoming);
  openAppearance(side, incoming, lead);
  side.team.roster = side.team.roster.map((p) => (p.id === incoming.id ? incoming : p));
  return { changed: true, reason: decision.reason, incoming };
};

const mergeRoster = (
  original: Player[],
  liveBatters: Player[],
  usedPitchers: Player[],
  starterId: string,
  liveRoster: Player[] = [],
  officialStats = true,
): Player[] => {
  const live = new Map<string, Player>();
  for (const p of liveBatters) live.set(p.id, p);
  for (const p of usedPitchers) live.set(p.id, p);
  const injuredById = new Map(liveRoster.filter(isInjured).map((p) => [p.id, p]));

  const withInjury = (p: Player): Player => {
    const inj = injuredById.get(p.id) || (isInjured(p) ? p : live.get(p.id));
    if (!inj || !isInjured(inj)) return p;
    return { ...p, injuryGamesLeft: inj.injuryGamesLeft, injuryLabel: inj.injuryLabel };
  };

  const merged = original.map((p) => {
    const u = live.get(p.id);
    if (!u) return withInjury({ ...p, isBenchOut: false });
    const appeared =
      (u.gameStats?.atBats || 0) +
        (u.gameStats?.walks || 0) +
        (u.gameStats?.pitchOuts || 0) +
        (u.gameStats?.battersFaced || 0) >
      0;
    if (!appeared && p.id !== starterId && !usedPitchers.some((x) => x.id === p.id)) {
      return withInjury({ ...p, isBenchOut: false });
    }
    return withInjury({
      ...p,
      ...u,
      id: p.id,
      name: p.name,
      isBenchOut: false,
      stats: officialStats
        ? {
            ...u.stats,
            games: (p.stats.games || 0) + 1,
          }
        : { ...p.stats },
      gameStats: u.gameStats,
    });
  });

  const workloads = merged
    .map((p) => {
      const gs = p.gameStats;
      if (!gs) return null;
      const pitchedOuts = gs.pitchOuts || 0;
      const faced = gs.battersFaced || 0;
      const batAppeared =
        (gs.atBats || 0) + (gs.walks || 0) + (gs.hits || 0) + (gs.outs || 0) > 0;
      if (pitchedOuts <= 0 && faced <= 0 && !batAppeared && p.id !== starterId) return null;
      return {
        playerId: p.id,
        pitchedOuts: pitchedOuts > 0 ? pitchedOuts : faced > 0 ? 1 : 0,
        isStarterPitcher: p.id === starterId,
        playedAsFielder: batAppeared,
      };
    })
    .filter((w): w is NonNullable<typeof w> => !!w);

  return applyPostGameForm(merged, workloads);
};

export const simulateCpuGame = (input: CpuGameSimInput): CpuGameSimResult => {
  const rng = input.rng ?? Math.random;
  const weather = input.weather ?? "晴れ";
  const venue = input.venue || "球場";

  const awaySide = buildSide(input.awayName, input.awayRoster, input.awayPlayers);
  const homeSide = buildSide(input.homeName, input.homeRoster, input.homePlayers);
  const away = awaySide.team;
  const home = homeSide.team;

  const detailLog: LogEntry[] = [];
  const runsById = new Map<string, number>();
  let inning = 1;
  let isTop = true;
  let outs = 0;
  let bases: BaseState = { first: null, second: null, third: null };
  let rainCalled = false;
  let calledAfterInning: number | undefined;
  let gameOver = false;
  let goAhead = { winPitcherId: null as string | null, lossPitcherId: null as string | null };

  const addInningRuns = (top: boolean, inn: number, add: number) => {
    const team = top ? away : home;
    const idx = inn - 1;
    const cur = team.inningScores[idx];
    team.inningScores[idx] = (typeof cur === "number" ? cur : 0) + add;
  };

  const creditRuns = (before: BaseState, after: BaseState, batterId: string, runCount: number, kind: string) => {
    if (runCount <= 0) return;
    const still = new Set(
      [after.first?.id, after.second?.id, after.third?.id].filter(Boolean) as string[],
    );
    const candidates = [before.third, before.second, before.first].filter(Boolean) as Player[];
    let left = runCount;
    for (const runner of candidates) {
      if (left <= 0) break;
      if (!still.has(runner.id)) {
        runsById.set(runner.id, (runsById.get(runner.id) || 0) + 1);
        left -= 1;
      }
    }
    if (left > 0 && (kind === "homeRun" || !still.has(batterId))) {
      runsById.set(batterId, (runsById.get(batterId) || 0) + left);
    }
  };

  const pushChangeLog = (fieldingName: string, incoming: Player, reason: string) => {
    detailLog.push({
      inning: `${inning}回${isTop ? "表" : "裏"}`,
      batter: incoming.name,
      result: `${fieldingName}、${incoming.name}が登板（${reason}）`,
      type: "pitchingChange",
      outs,
      base: basesStr(bases),
      score: `${away.name} ${away.score} - ${home.score} ${home.name}`,
    });
  };

  let guard = 0;
  while (!gameOver && guard++ < 4000) {
    if (inning === 9 && !isTop && outs === 0 && !bases.first && !bases.second && !bases.third && home.score > away.score) {
      gameOver = true;
      break;
    }
    if (inning > 12) {
      gameOver = true;
      break;
    }

    const team = isTop ? away : home;
    const fieldingSide = isTop ? homeSide : awaySide;
    const fielding = isTop ? home : away;
    const batter = ensureGs(team.players[team.batterIndex % team.players.length]);
    const fieldingMods = isTop ? input.homeMods : input.awayMods;
    const battingMods = isTop ? input.awayMods : input.homeMods;

    const change = maybeChangePitcher(fieldingSide, team, {
      inning,
      outs,
      bases,
      battingScore: team.score,
      batterBats: batter.bats,
    });
    if (change.changed && change.incoming && change.reason) {
      pushChangeLog(fielding.name, change.incoming, change.reason);
    }

    const pitcher = fieldingSide.pitcher;
    const battingBefore = team.score;
    const fieldingScore = fielding.score;
    const basesBefore = { ...bases };
    const outsBefore = outs;

    const pa = resolvePa(batter, pitcher, bases, outs, battingMods, fieldingMods, weather, rng);

    team.players = team.players.map((p) => (p.id === pa.batter.id ? pa.batter : p));
    savePitcher(fieldingSide, pa.pitcher);

    bases = pa.bases;
    outs = pa.outs;
    if (pa.hit) team.hits += 1;

    let resultText = pa.logResult;
    const paInjury = maybeInjureAfterPa(rng, {
      weather,
      batterFatigue: pa.batter.fatigue,
      pitcherFatigue: pa.pitcher.fatigue,
    });
    if (paInjury?.target === "batter") {
      const battingSide = isTop ? awaySide : homeSide;
      const exit = applyInjuryExit({
        players: team.players,
        roster: team.roster,
        injuredId: pa.batter.id,
        games: paInjury.games,
        label: paInjury.label,
        bases,
        exitedIds: battingSide.exitedIds,
        emptyGameStats,
      });
      team.players = exit.players;
      team.roster = exit.roster;
      bases = exit.bases;
      battingSide.exitedIds = exit.exitedIds;
      if (exit.message) resultText += ` ${exit.message}`;
    } else if (paInjury?.target === "pitcher") {
      const marked = markInjured(fieldingSide.pitcher, paInjury.games, paInjury.label);
      savePitcher(fieldingSide, marked);
      fieldingSide.team.roster = fieldingSide.team.roster.map((p) =>
        p.id === marked.id ? markInjured({ ...p, stats: marked.stats, gameStats: marked.gameStats }, paInjury.games, paInjury.label) : p,
      );
      const activeIds = [...fieldingSide.team.players.map((p) => p.id), marked.id];
      const repl = pickInjuryReplacement(fieldingSide.team.roster, marked, activeIds, fieldingSide.exitedIds);
      if (repl) {
        fieldingSide.exitedIds = [...fieldingSide.exitedIds, marked.id];
        closeAppearance(fieldingSide, fielding.score - team.score);
        const incoming = ensureGs({ ...repl, gameStats: emptyGameStats() });
        savePitcher(fieldingSide, incoming);
        openAppearance(fieldingSide, incoming, fielding.score - team.score);
        fieldingSide.team.roster = fieldingSide.team.roster.map((p) => (p.id === incoming.id ? { ...p, ...incoming, id: p.id } : p));
        resultText += ` 【負傷】${marked.name}が${paInjury.label}で途中交代。${incoming.name}が登板します`;
      } else {
        resultText += ` 【負傷】${marked.name}が${paInjury.label}。控え投手がいないため、このまま続けます`;
      }
    }
    if (pa.runs > 0) {
      team.score += pa.runs;
      addInningRuns(isTop, inning, pa.runs);
      creditRuns(basesBefore, bases, pa.batter.id, pa.runs, pa.type);
      if (battingBefore <= fieldingScore && team.score > fielding.score) {
        const battingSide = isTop ? awaySide : homeSide;
        goAhead = { winPitcherId: battingSide.pitcher.id, lossPitcherId: fieldingSide.pitcher.id };
      }

      const kind = pa.type as PlayKind;
      const isWalkOff = !isTop && inning >= 9 && team.score > fieldingScore;
      const sit = describeScoringSituation(battingBefore, fieldingScore, pa.runs, inning);
      if (sit) resultText += ` ${sit}`;
      if (isWalkOff) {
        resultText += ` ${describeWalkOff(
          kind,
          pa.runs,
          battingBefore < fieldingScore,
          !!(basesBefore.first && basesBefore.second && basesBefore.third),
        )}`;
      } else if (kind === "single" || kind === "double" || kind === "triple") {
        const twoOut = outsBefore === 2 ? "ツーアウトから" : "";
        resultText += ` ${twoOut}タイムリー！`;
      } else if (kind === "walk" || kind === "hitByPitch") {
        resultText += " 押し出し！";
      }
    }

    detailLog.push({
      inning: `${inning}回${isTop ? "表" : "裏"}`,
      batter: pa.batter.name,
      result: resultText,
      type: pa.type,
      outs,
      base: basesStr(bases),
      score: `${away.name} ${away.score} - ${home.score} ${home.name}`,
      battingOrder: (team.batterIndex % 9) + 1,
      runs: pa.runs || undefined,
    });

    team.batterIndex = (team.batterIndex + 1) % Math.max(1, team.players.length);

    if (!isTop && inning >= 9 && home.score > away.score) {
      gameOver = true;
      break;
    }

    if (outs >= 3) {
      if (weather === "雨" && inning >= 5 && rollRainCalled(rng)) {
        rainCalled = true;
        calledAfterInning = Math.min(inning, rainCalledInning(rng));
        gameOver = true;
        break;
      }

      outs = 0;
      bases = { first: null, second: null, third: null };

      if (isTop) {
        if (inning >= 9 && home.score > away.score) {
          gameOver = true;
          break;
        }
        isTop = false;
      } else {
        if (inning >= 9 && home.score !== away.score) {
          gameOver = true;
          break;
        }
        if (inning >= 12) {
          gameOver = true;
          break;
        }
        isTop = true;
        inning += 1;
      }
    }
  }

  const toBatterLines = (players: Player[]): CpuBoxBatter[] =>
    players.map((p) => {
      const gs = p.gameStats;
      const so = (gs?.plateResults || []).filter((x) => x.includes("三振")).length;
      return {
        name: p.name,
        ab: gs?.atBats || 0,
        h: gs?.hits || 0,
        r: runsById.get(p.id) || 0,
        rbi: gs?.rbis || 0,
        hr: gs?.homeRuns || 0,
        bb: gs?.walks || 0,
        so,
      };
    });

  const toPitcherLine = (p: Player): CpuBoxPitcher => ({
    name: p.name,
    outs: p.gameStats?.pitchOuts || 0,
    h: p.gameStats?.pitchHits || 0,
    r: p.gameStats?.pitchRuns || 0,
    er: p.gameStats?.pitchEarnedRuns || 0,
    bb: p.gameStats?.pitchWalks || 0,
    so: p.gameStats?.pitchStrikeouts || 0,
    hr: p.gameStats?.pitchHrs || 0,
  });

  const innCount = Math.max(9, Math.min(12, inning));
  const officialStats = input.officialStats !== false;
  closeAppearance(awaySide, away.score - home.score);
  closeAppearance(homeSide, home.score - away.score);
  const winner = home.score === away.score ? null : home.score > away.score ? "B" : "A";
  const decisions = decidePitchingRecords({
    winner,
    appearances: { A: awaySide.appearances, B: homeSide.appearances },
    goAhead,
    runsAllowed: { A: home.score, B: away.score },
  });
  const creditDecisions = (roster: Player[]): Player[] => {
    if (!officialStats) return roster;
    return roster.map((p) => {
      const wins = decisions.winId === p.id ? 1 : 0;
      const losses = decisions.lossId === p.id ? 1 : 0;
      const saves = decisions.saveId === p.id ? 1 : 0;
      const holds = decisions.holdIds.includes(p.id) ? 1 : 0;
      const starts = decisions.startIds.includes(p.id) ? 1 : 0;
      const cg = decisions.completeGameIds.includes(p.id) ? 1 : 0;
      const sho = decisions.shutoutIds.includes(p.id) ? 1 : 0;
      if (!wins && !losses && !saves && !holds && !starts && !cg && !sho) return p;
      return {
        ...p,
        stats: {
          ...p.stats,
          pitchWins: (p.stats.pitchWins || 0) + wins,
          pitchLosses: (p.stats.pitchLosses || 0) + losses,
          pitchSaves: (p.stats.pitchSaves || 0) + saves,
          pitchHolds: (p.stats.pitchHolds || 0) + holds,
          pitchStarts: (p.stats.pitchStarts || 0) + starts,
          pitchCompleteGames: (p.stats.pitchCompleteGames || 0) + cg,
          pitchShutouts: (p.stats.pitchShutouts || 0) + sho,
        },
      };
    });
  };
  return {
    homeId: input.homeId,
    awayId: input.awayId,
    homeScore: home.score,
    awayScore: away.score,
    homeStarterId: homeSide.starterId,
    awayStarterId: awaySide.starterId,
    homeRoster: creditDecisions(mergeRoster(input.homeRoster, home.players, homeSide.usedPitchers, homeSide.starterId, homeSide.team.roster, officialStats)),
    awayRoster: creditDecisions(mergeRoster(input.awayRoster, away.players, awaySide.usedPitchers, awaySide.starterId, awaySide.team.roster, officialStats)),
    detailLog,
    inningScores: {
      away: away.inningScores.slice(0, innCount),
      home: home.inningScores.slice(0, innCount),
    },
    boxScore: {
      awayBatters: toBatterLines(away.players),
      homeBatters: toBatterLines(home.players),
      awayPitchers: awaySide.usedPitchers.map(toPitcherLine),
      homePitchers: homeSide.usedPitchers.map(toPitcherLine),
    },
    rainCalled: rainCalled || undefined,
    calledAfterInning,
    venue,
  };
};
