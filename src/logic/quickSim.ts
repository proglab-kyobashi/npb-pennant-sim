import type { Player } from "../types/baseball";
import type { CoachingModifiers } from "./coaches";
import type { TeamId } from "./league";
import { getWeatherGameMods, rainCalledInning, rollRainCalled, type DayWeather } from "./schedule";

export interface QuickSimInput {
  homeId: TeamId;
  awayId: TeamId;
  homeRoster: Player[];
  awayRoster: Player[];
  homeMods?: CoachingModifiers;
  awayMods?: CoachingModifiers;
  weather?: DayWeather;
  rng?: () => number;
}

export interface QuickSimResult {
  homeId: TeamId;
  awayId: TeamId;
  homeScore: number;
  awayScore: number;
  /** 簡易の先発候補（疲労加算用） */
  homeStarterId: string | null;
  awayStarterId: string | null;
  rainCalled?: boolean;
  calledAfterInning?: number;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 50);

const firstTeam = (roster: Player[]) =>
  roster.filter((p) => (p.rosterStatus || "二軍") === "一軍" && !p.isBenchOut);

const battingStrength = (roster: Player[], mods?: CoachingModifiers): number => {
  const bats = firstTeam(roster)
    .filter((p) => !(p.isPitcher || p.position === "投"))
    .slice(0, 9);
  const pool = bats.length
    ? bats
    : roster.filter((p) => !(p.isPitcher || p.position === "投")).slice(0, 9);
  const raw = avg(pool.map((p) => ((p.contact || 0) + (p.power || 0) + (p.speed || 0)) / 3));
  const mult = mods?.battingMult ?? 1;
  return raw * mult;
};

const pitchingStrength = (roster: Player[], mods?: CoachingModifiers): number => {
  const starters = firstTeam(roster)
    .filter((p) => (p.isPitcher || p.position === "投") && (p.pitcherRole || "").includes("先発"))
    .sort((a, b) => (a.daysSinceLastPitch ?? 99) - (b.daysSinceLastPitch ?? 99));
  const pick =
    starters[0] ||
    firstTeam(roster).find((p) => p.isPitcher || p.position === "投") ||
    roster.find((p) => p.isPitcher || p.position === "投");
  if (!pick) return 45;
  const raw = avg([
    pick.pitchVelo ?? 50,
    pick.pitchControl ?? 50,
    pick.pitchMovement ?? 50,
    pick.pitchStamina ?? 50,
  ]);
  const mult = ((mods?.pitchingMult ?? 1) + (mods?.controlMult ?? 1)) / 2;
  return raw * mult;
};

const pickStarterId = (roster: Player[]): string | null => {
  const starters = firstTeam(roster)
    .filter((p) => (p.isPitcher || p.position === "投") && (p.pitcherRole || "").includes("先発"))
    .sort((a, b) => (b.daysSinceLastPitch ?? 0) - (a.daysSinceLastPitch ?? 0));
  return (
    starters[0]?.id ||
    firstTeam(roster).find((p) => p.isPitcher || p.position === "投")?.id ||
    null
  );
};

/** ポアソン風の得点（0〜15程度） */
const sampleRuns = (expected: number, rng: () => number): number => {
  const lam = Math.max(0.4, Math.min(8.5, expected));
  // 簡易: 正規近似を丸める
  const u1 = Math.max(1e-9, rng());
  const u2 = Math.max(1e-9, rng());
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  const v = lam + z * Math.sqrt(lam) * 0.85;
  return Math.max(0, Math.min(18, Math.round(v)));
};

/**
 * CPU同士の瞬時試合。能力差から得点をサンプリングし、同点なら延長風に1点差で決着。
 */
export const quickSimGame = (input: QuickSimInput): QuickSimResult => {
  const rng = input.rng ?? Math.random;
  const weatherMods = getWeatherGameMods(input.weather ?? "晴れ");
  const homeBat = battingStrength(input.homeRoster, input.homeMods);
  const awayBat = battingStrength(input.awayRoster, input.awayMods);
  const homePit = pitchingStrength(input.homeRoster, input.homeMods) * weatherMods.controlMult;
  const awayPit = pitchingStrength(input.awayRoster, input.awayMods) * weatherMods.controlMult;

  // 基準: 打撃50・投手50で期待得点 ~4.2。相手投手が高いほど抑えられる。天候で得点・本塁打寄りを補正
  const weatherScoreMult = weatherMods.offenseMult * (0.85 + 0.15 * weatherMods.hrMult);
  const homeExpected =
    4.2 * (homeBat / 50) * (50 / Math.max(30, awayPit)) * (input.homeMods?.scoutingMult ?? 1) * weatherScoreMult;
  const awayExpected =
    4.2 * (awayBat / 50) * (50 / Math.max(30, homePit)) * (input.awayMods?.scoutingMult ?? 1) * weatherScoreMult;

  let homeScore = sampleRuns(homeExpected, rng);
  let awayScore = sampleRuns(awayExpected, rng);

  // 雨の日のみ、ごくまれに雨天コールド（5〜8回相当で打ち切り・同点可）
  if (input.weather === "雨" && rollRainCalled(rng)) {
    const innings = rainCalledInning(rng);
    const scale = innings / 9;
    homeScore = Math.max(0, Math.round(homeScore * scale * (0.85 + rng() * 0.3)));
    awayScore = Math.max(0, Math.round(awayScore * scale * (0.85 + rng() * 0.3)));
    return {
      homeId: input.homeId,
      awayId: input.awayId,
      homeScore,
      awayScore,
      homeStarterId: pickStarterId(input.homeRoster),
      awayStarterId: pickStarterId(input.awayRoster),
      rainCalled: true,
      calledAfterInning: innings,
    };
  }

  // 引き分けなし（延長簡易）
  let extra = 0;
  while (homeScore === awayScore && extra < 12) {
    extra++;
    if (rng() < 0.5) homeScore++;
    else awayScore++;
  }

  return {
    homeId: input.homeId,
    awayId: input.awayId,
    homeScore,
    awayScore,
    homeStarterId: pickStarterId(input.homeRoster),
    awayStarterId: pickStarterId(input.awayRoster),
  };
};

/** 瞬時試合後の先発に軽い疲労・登板間隔リセットを付ける */
export const applyQuickSimPitcherWear = (roster: Player[], starterId: string | null): Player[] => {
  if (!starterId) return roster;
  return roster.map((p) => {
    if (p.id !== starterId) return p;
    return {
      ...p,
      fatigue: Math.min(100, (p.fatigue ?? 0) + 18 + Math.floor(Math.random() * 10)),
      daysSinceLastPitch: 0,
      stats: {
        ...p.stats,
        games: (p.stats?.games ?? 0) + 1,
        pitchStarts: (p.stats?.pitchStarts ?? 0) + 1,
        pitchOuts: (p.stats?.pitchOuts ?? 0) + 15 + Math.floor(Math.random() * 9),
      },
    };
  });
};
