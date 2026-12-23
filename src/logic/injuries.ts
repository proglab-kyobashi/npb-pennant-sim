import type { BaseState, GamePlayerStats, Player } from "../types/baseball";
import { canPlayerPlayPosition } from "./positions";
import type { DayWeather } from "./schedule";

type Rng = () => number;
type InjuryRole = "batter" | "pitcher" | "runner";

/** 晴れ・疲労なしのときの、1打席で誰かが負傷する基準確率 */
export const INJURY_CHANCE_PER_PA = 0.0014;
/** 晴れ・疲労なしのときの、盗塁企図で走者が負傷する基準確率 */
export const INJURY_CHANCE_PER_STEAL = 0.004;

interface InjuryKind {
  label: string;
  minGames: number;
  maxGames: number;
  roles: InjuryRole[];
  /** 雨で出やすいケガ */
  rain?: boolean;
  /** 疲労で出やすいケガ */
  fatigue?: boolean;
  steal?: boolean;
}

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const isFirstTeam = (p: Player) => (p.rosterStatus || "二軍") === "一軍";

export const isInjured = (p: Player) => (p.injuryGamesLeft ?? 0) > 0;

const INJURY_KINDS: InjuryKind[] = [
  { label: "打撲", minGames: 4, maxGames: 7, roles: ["batter", "pitcher", "runner"] },
  { label: "張り", minGames: 4, maxGames: 8, roles: ["batter", "pitcher", "runner"], fatigue: true },
  { label: "違和感", minGames: 3, maxGames: 6, roles: ["batter", "pitcher", "runner"], fatigue: true },
  { label: "捻挫", minGames: 6, maxGames: 12, roles: ["batter", "runner"], rain: true, steal: true },
  { label: "肉離れ", minGames: 8, maxGames: 16, roles: ["batter", "runner"], rain: true, fatigue: true, steal: true },
  { label: "突き指", minGames: 4, maxGames: 8, roles: ["batter"] },
  { label: "腰痛", minGames: 5, maxGames: 11, roles: ["batter", "pitcher", "runner"], fatigue: true },
  { label: "脇腹痛", minGames: 5, maxGames: 10, roles: ["batter", "pitcher"], fatigue: true },
  { label: "太もも裏の張り", minGames: 6, maxGames: 12, roles: ["batter", "runner"], fatigue: true, steal: true },
  { label: "足首の捻挫", minGames: 7, maxGames: 14, roles: ["batter", "runner"], rain: true, steal: true },
  { label: "膝の違和感", minGames: 5, maxGames: 10, roles: ["batter", "runner"], steal: true },
  { label: "アキレス腱の張り", minGames: 8, maxGames: 16, roles: ["batter", "runner"], fatigue: true, steal: true },
  { label: "肩の張り", minGames: 6, maxGames: 12, roles: ["pitcher"], fatigue: true },
  { label: "肘の違和感", minGames: 7, maxGames: 14, roles: ["pitcher"], fatigue: true },
  { label: "腰の張り", minGames: 5, maxGames: 10, roles: ["pitcher"], fatigue: true },
  { label: "前腕の張り", minGames: 5, maxGames: 9, roles: ["pitcher"], fatigue: true },
  { label: "死球による打撲", minGames: 4, maxGames: 9, roles: ["batter"] },
];

const clampFatigue = (fatigue?: number) => Math.min(100, Math.max(0, fatigue ?? 0));

/** 晴れを1とした天候倍率。雨は足元が悪く、ケガが出やすい */
export const weatherInjuryMult = (weather: DayWeather = "晴れ") =>
  weather === "雨" ? 1.45 : weather === "曇り" ? 1.12 : 1;

/** 疲労0を1、疲労100を約1.95にする */
export const fatigueInjuryMult = (fatigue?: number) => 1 + (clampFatigue(fatigue) / 100) * 0.95;

export const injuryChanceForPa = (
  weather: DayWeather = "晴れ",
  batterFatigue?: number,
  pitcherFatigue?: number,
) =>
  INJURY_CHANCE_PER_PA *
  weatherInjuryMult(weather) *
  (0.62 * fatigueInjuryMult(batterFatigue) + 0.38 * fatigueInjuryMult(pitcherFatigue));

export const injuryChanceForSteal = (weather: DayWeather = "晴れ", runnerFatigue?: number) =>
  INJURY_CHANCE_PER_STEAL * weatherInjuryMult(weather) * fatigueInjuryMult(runnerFatigue) * (weather === "雨" ? 1.15 : 1);

const kindWeight = (kind: InjuryKind, role: InjuryRole, weather: DayWeather, fatigue: number, steal: boolean) => {
  if (!kind.roles.includes(role)) return 0;
  let weight = 1;
  if (kind.rain && weather === "雨") weight *= 1.8;
  if (kind.fatigue) weight *= 1 + clampFatigue(fatigue) / 70;
  if (steal && kind.steal) weight *= 1.7;
  if (steal && !kind.steal && role === "runner") weight *= 0.55;
  return weight;
};

const pickKind = (
  rng: Rng,
  role: InjuryRole,
  weather: DayWeather,
  fatigue: number,
  steal: boolean,
): InjuryKind => {
  const weighted = INJURY_KINDS.map((kind) => ({ kind, weight: kindWeight(kind, role, weather, fatigue, steal) })).filter(
    (row) => row.weight > 0,
  );
  const total = weighted.reduce((sum, row) => sum + row.weight, 0);
  let roll = rng() * total;
  for (const row of weighted) {
    roll -= row.weight;
    if (roll <= 0) return row.kind;
  }
  return weighted[weighted.length - 1]?.kind ?? INJURY_KINDS[0];
};

export const rollInjurySpell = (
  rng: Rng = Math.random,
  opts: { role?: InjuryRole; weather?: DayWeather; fatigue?: number; steal?: boolean } = {},
): { games: number; label: string } => {
  const role = opts.role ?? "batter";
  const weather = opts.weather ?? "晴れ";
  const fatigue = clampFatigue(opts.fatigue);
  const kind = pickKind(rng, role, weather, fatigue, !!opts.steal);
  const span = kind.maxGames - kind.minGames;
  const games = kind.minGames + Math.floor(rng() * (span + 1));
  return { games, label: kind.label };
};

export const markInjured = (p: Player, games: number, label: string): Player => ({
  ...p,
  injuryGamesLeft: games,
  injuryLabel: label,
});

export const maybeInjureAfterPa = (
  rng: Rng = Math.random,
  ctx: {
    weather?: DayWeather;
    batterFatigue?: number;
    pitcherFatigue?: number;
  } = {},
): { target: "batter" | "pitcher"; games: number; label: string } | null => {
  const weather = ctx.weather ?? "晴れ";
  if (rng() >= injuryChanceForPa(weather, ctx.batterFatigue, ctx.pitcherFatigue)) return null;
  const batterWeight = 0.62 * fatigueInjuryMult(ctx.batterFatigue);
  const pitcherWeight = 0.38 * fatigueInjuryMult(ctx.pitcherFatigue);
  const target: "batter" | "pitcher" = rng() < batterWeight / (batterWeight + pitcherWeight) ? "batter" : "pitcher";
  const spell = rollInjurySpell(rng, {
    role: target,
    weather,
    fatigue: target === "batter" ? ctx.batterFatigue : ctx.pitcherFatigue,
  });
  return { target, ...spell };
};

export const maybeInjureOnSteal = (
  rng: Rng = Math.random,
  ctx: { weather?: DayWeather; runnerFatigue?: number } = {},
): { games: number; label: string } | null => {
  const weather = ctx.weather ?? "晴れ";
  if (rng() >= injuryChanceForSteal(weather, ctx.runnerFatigue)) return null;
  return rollInjurySpell(rng, { role: "runner", weather, fatigue: ctx.runnerFatigue, steal: true });
};

const benchScore = (p: Player) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);

/** 負傷退場の代わり。野手は同じ位置を守れる控えを優先し、投手はベンチの投手から選ぶ */
export const pickInjuryReplacement = (
  roster: Player[],
  injured: Player,
  activeIds: Iterable<string>,
  exitedIds: Iterable<string>,
  posIndex?: number,
): Player | null => {
  const active = new Set(activeIds);
  const exited = new Set(exitedIds);
  const pool = roster.filter(
    (p) =>
      isFirstTeam(p) &&
      !p.isBenchOut &&
      !isInjured(p) &&
      (p.illnessGamesLeft ?? 0) <= 0 &&
      !active.has(p.id) &&
      !exited.has(p.id),
  );
  if (isPitcher(injured)) {
    const pitchers = pool.filter(isPitcher);
    if (pitchers.length === 0) return null;
    return pitchers.reduce((best, p) =>
      ((p.pitchVelo ?? 0) + (p.pitchControl ?? 0) + (p.pitchMovement ?? 0)) >
      ((best.pitchVelo ?? 0) + (best.pitchControl ?? 0) + (best.pitchMovement ?? 0))
        ? p
        : best,
    );
  }
  const fielders = pool.filter((p) => !isPitcher(p));
  if (fielders.length === 0) return null;
  const samePos =
    typeof posIndex === "number" ? fielders.filter((p) => canPlayerPlayPosition(p, posIndex)) : [];
  const ranked = (samePos.length > 0 ? samePos : fielders).sort((a, b) => benchScore(b) - benchScore(a));
  return ranked[0] ?? null;
};

/** 故障の残り試合を1日進め、治った選手は二軍で待機する */
export const processInjuryDay = (roster: Player[]): { roster: Player[]; notices: string[] } => {
  const notices: string[] = [];
  const next = roster.map((p) => {
    if (!isInjured(p)) return p;
    const left = (p.injuryGamesLeft ?? 0) - 1;
    if (left > 0) return { ...p, injuryGamesLeft: left };
    notices.push(`【故障】${p.name}が故障から回復（二軍で待機。一軍に再登録できます）`);
    return { ...p, injuryGamesLeft: undefined, injuryLabel: undefined };
  });
  return { roster: next, notices };
};

const syncLiveOntoRoster = (roster: Player[], live: Player | undefined): Player[] => {
  if (!live) return roster;
  return roster.map((rp) =>
    rp.id === live.id
      ? {
          ...rp,
          stats: live.stats,
          gameStats: live.gameStats,
          condition: live.condition,
          conditionGamesLeft: live.conditionGamesLeft,
          fatigue: live.fatigue,
          daysSinceLastPitch: live.daysSinceLastPitch,
          daysSinceLastPlay: live.daysSinceLastPlay,
        }
      : rp,
  );
};

const replaceRunner = (bases: BaseState, injuredId: string, incoming: Player): BaseState => {
  const swap = (runner: Player | null) =>
    runner && runner.id === injuredId ? { ...incoming, reachedOnError: runner.reachedOnError } : runner;
  return { first: swap(bases.first), second: swap(bases.second), third: swap(bases.third) };
};

/** 試合中の負傷。退場させて控えを入れ、故障の残り試合を付ける */
export const applyInjuryExit = (input: {
  players: Player[];
  roster: Player[];
  injuredId: string;
  games: number;
  label: string;
  bases: BaseState;
  exitedIds: string[];
  emptyGameStats: () => GamePlayerStats;
  posIndex?: number;
}): {
  players: Player[];
  roster: Player[];
  bases: BaseState;
  exitedIds: string[];
  message: string;
  replaced: boolean;
  incoming: Player | null;
  slot: number;
} => {
  const live = input.players.find((p) => p.id === input.injuredId);
  const fromRoster = input.roster.find((p) => p.id === input.injuredId);
  const source = live || fromRoster;
  if (!source) {
    return {
      players: input.players,
      roster: input.roster,
      bases: input.bases,
      exitedIds: input.exitedIds,
      message: "",
      replaced: false,
      incoming: null,
      slot: -1,
    };
  }

  const injured = markInjured(source, input.games, input.label);
  let roster = syncLiveOntoRoster(input.roster, live).map((p) =>
    p.id === injured.id ? markInjured({ ...p, stats: injured.stats, gameStats: injured.gameStats }, input.games, input.label) : p,
  );
  let players = input.players.map((p) => (p.id === injured.id ? { ...p, ...injured, id: p.id } : p));
  const slot = players.findIndex((p) => p.id === injured.id);
  const posIndex = input.posIndex ?? (slot >= 0 ? (players[slot].currentPositionIndex ?? slot) : undefined);
  const exitedIds = input.exitedIds.includes(injured.id) ? [...input.exitedIds] : [...input.exitedIds, injured.id];
  const replacement = pickInjuryReplacement(
    roster,
    injured,
    players.map((p) => p.id),
    exitedIds,
    posIndex,
  );

  if (!replacement || slot < 0) {
    return {
      players,
      roster,
      bases: input.bases,
      exitedIds: input.exitedIds,
      message: `【負傷】${injured.name}が${input.label}。控えがいないため、このまま続けます`,
      replaced: false,
      incoming: null,
      slot,
    };
  }

  const incoming: Player = {
    ...replacement,
    gameStats: input.emptyGameStats(),
    currentPositionIndex: players[slot].currentPositionIndex ?? slot,
  };
  players = [...players];
  players[slot] = incoming;
  roster = roster.map((p) => (p.id === incoming.id ? { ...p, ...incoming, id: p.id } : p));

  return {
    players,
    roster,
    bases: replaceRunner(input.bases, injured.id, incoming),
    exitedIds,
    message: `【負傷】${injured.name}が${input.label}で途中交代。${incoming.name}が入ります`,
    replaced: true,
    incoming,
    slot,
  };
};
