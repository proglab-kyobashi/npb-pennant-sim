import type { CareerPhase, Coach, CoachRole, PeakAbilities, Player } from "../types/baseball";
import { randomPlayerName } from "./playerNames";
import { ensurePlayerProfile, getPlayerCareerPhase } from "./playerProfile";

type Rng = () => number;

export interface CoachRoleInfo {
  role: CoachRole;
  label: string;
  /** 画面に出す効果の説明 */
  effect: string;
  /** 背番号の候補（先頭ほど優先） */
  jerseys: string[];
}

export const COACH_ROLES: CoachRoleInfo[] = [
  { role: "manager", label: "監督", effect: "チーム全体の打撃・投球・成長をわずかに底上げ", jerseys: ["77", "88", "80", "90", "81"] },
  { role: "head", label: "ヘッドコーチ", effect: "各コーチの指導（成長）を後押し", jerseys: ["78", "79", "82"] },
  { role: "batting", label: "打撃コーチ", effect: "試合中の巧打・長打アップ／野手の巧打・長打が伸びる", jerseys: ["72", "73", "74"] },
  { role: "pitching", label: "投手コーチ", effect: "試合中の球威・制球・変化球アップ／投手能力が伸びる", jerseys: ["71", "75", "76"] },
  { role: "fielding", label: "守備・走塁コーチ", effect: "エラー減少・走力アップ／野手の走力が伸びる", jerseys: ["84", "85", "86"] },
  { role: "battery", label: "バッテリーコーチ", effect: "試合中の制球アップ／投手の制球が伸びる", jerseys: ["87", "89", "83"] },
  { role: "farm", label: "二軍・育成コーチ", effect: "二軍・育成選手の能力が伸びる", jerseys: ["91", "92", "93"] },
  { role: "scorer", label: "スコアラー", effect: "相手の分析で打ちやすく・抑えやすく／自チームの伸びしろがわかる", jerseys: ["94", "95", "96"] },
  { role: "scout", label: "スカウト（獲得調査）", effect: "ドラフトと外国人候補の能力表示を正確にし、調査で見える候補の幅を広げます", jerseys: ["97", "98", "99"] },
];

export const COACH_JERSEY_MIN = 70;
export const COACH_JERSEY_MAX = 99;

/** 各役職の「入れ替え」「選手から就任」は合わせてこの回数まで（1回） */
export const COACH_PERSONNEL_LIMIT = 1;

/** この役職枠でまだ人事できるか（入れ替え／選手から就任） */
export const canChangeCoachPersonnel = (coach: Coach | undefined): boolean =>
  !coach?.personnelUsed;

export const coachRoleInfo = (role: CoachRole): CoachRoleInfo =>
  COACH_ROLES.find((r) => r.role === role) ?? COACH_ROLES[0];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const avg = (...xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const isPitcherPlayer = (p: Player) => !!(p.isPitcher || p.position === "投");

/** 監督・コーチの背番号の選択肢（70〜99） */
export const getCoachJerseyChoices = (): string[] =>
  Array.from({ length: COACH_JERSEY_MAX - COACH_JERSEY_MIN + 1 }, (_, i) => String(COACH_JERSEY_MIN + i));

const pickCoachJersey = (role: CoachRole, used: Set<string>): string => {
  const candidates = [...coachRoleInfo(role).jerseys, ...getCoachJerseyChoices()];
  const free = candidates.find((n) => !used.has(n)) ?? Array.from({ length: 70 }, (_, i) => String(69 - i)).find((n) => !used.has(n)) ?? "99";
  used.add(free);
  return free;
};

const newCoachId = (rng: Rng) => `coach-${Date.now().toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`;

/** 名前・能力をランダムに決めた新しいコーチ */
export const generateCoach = (role: CoachRole, usedJerseys: Set<string>, usedNames: string[], rng: Rng = Math.random): Coach => ({
  id: newCoachId(rng),
  name: randomPlayerName(false, usedNames, rng),
  role,
  jerseyNumber: pickCoachJersey(role, usedJerseys),
  ability: Math.round(35 + rng() * 45),
  personnelUsed: false,
});

/** 球団のコーチ陣を作る。usedJerseys には選手がつけている背番号を渡す */
export const generateCoachStaff = (usedJerseys: Iterable<string>, usedNames: string[] = [], rng: Rng = Math.random): Coach[] => {
  const used = new Set(usedJerseys);
  const names = [...usedNames];
  return COACH_ROLES.map(({ role }) => {
    const coach = generateCoach(role, used, names, rng);
    names.push(coach.name);
    return coach;
  });
};

/** 全盛期の能力（記録がなければ今の能力） */
export const getPeakAbilities = (p: Player): PeakAbilities => {
  const now: PeakAbilities = {
    contact: p.contact || 0,
    power: p.power || 0,
    speed: p.speed || 0,
    pitchVelo: p.pitchVelo ?? 0,
    pitchControl: p.pitchControl ?? 0,
    pitchMovement: p.pitchMovement ?? 0,
    pitchStamina: p.pitchStamina ?? 0,
  };
  const peak = p.peakAbilities;
  if (!peak) return now;
  return Object.fromEntries(
    (Object.keys(now) as (keyof PeakAbilities)[]).map((k) => [k, Math.max(now[k], peak[k] ?? 0)]),
  ) as unknown as PeakAbilities;
};

/** 選手から監督・コーチに就任したときの能力。全盛期の能力のうち、その役職に関係する能力で決まる */
export const coachAbilityFromPlayer = (p: Player, role: CoachRole): number => {
  const pk = getPeakAbilities(p);
  const pitcher = isPitcherPlayer(p);
  const pitching = avg(pk.pitchVelo, pk.pitchControl, pk.pitchMovement, pk.pitchStamina);
  const batting = avg(pk.contact, pk.power);
  const overall = pitcher ? pitching : avg(pk.contact, pk.power, pk.speed);
  const relevant: Record<CoachRole, number> = {
    manager: overall,
    head: overall,
    farm: overall,
    batting: pitcher ? batting * 0.6 : batting,
    pitching: pitcher ? pitching : 30,
    fielding: pitcher ? 30 : pk.speed,
    battery: pitcher ? pk.pitchControl : p.position === "捕" ? Math.max(60, batting + 15) : 35,
    scorer: overall * 0.6 + 25,
    scout: overall * 0.6 + 25,
  };
  return clamp(Math.round(15 + relevant[role] * 0.85), 20, 95);
};

/** 選手を引退させて監督・コーチにする。背番号は 70〜99 ならそのまま、違えば空き番号 */
export const coachFromPlayer = (p: Player, role: CoachRole, usedJerseys: Set<string>, rng: Rng = Math.random): Coach => {
  const own = String(p.jerseyNumber ?? "");
  const num = Number(own);
  const keep = /^\d+$/.test(own) && num >= COACH_JERSEY_MIN && num <= COACH_JERSEY_MAX && !usedJerseys.has(own);
  if (keep) usedJerseys.add(own);
  return {
    id: newCoachId(rng),
    name: p.name,
    role,
    jerseyNumber: keep ? own : pickCoachJersey(role, usedJerseys),
    ability: coachAbilityFromPlayer(p, role),
    formerPlayer: { position: p.position || (isPitcherPlayer(p) ? "投" : "野"), isPitcher: isPitcherPlayer(p) },
    personnelUsed: true,
  };
};

/** 伸びしろ 0-100。未設定の選手は id から決まる値（25〜95） */
export const getGrowthPotential = (p: Player): number => {
  if (typeof p.growthPotential === "number") return p.growthPotential;
  let h = 2166136261;
  for (const ch of p.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 25 + ((h >>> 0) % 71);
};

/** スコアラーの分析力がこれ以上だと、自チームの伸びしろがわかる */
export const SCORER_REVEAL_ABILITY = 50;

const coachAbility = (coaches: Coach[], role: CoachRole) => coaches.find((c) => c.role === role)?.ability ?? 50;
/** 能力 50 を基準に -1〜+1 */
const factor = (ability: number) => clamp((ability - 50) / 50, -1, 1);

export interface CoachingModifiers {
  /** 打者の巧打・長打に掛ける倍率 */
  battingMult: number;
  /** 投手の球速・制球・変化球に掛ける倍率 */
  pitchingMult: number;
  /** 投手の制球に追加で掛ける倍率（バッテリーコーチ） */
  controlMult: number;
  /** 走者の走力に掛ける倍率 */
  runningMult: number;
  /** エラー率に掛ける倍率 */
  errorMult: number;
  /** 相手の分析：攻撃時の打ちやすさ・守備時の抑えやすさに掛ける倍率 */
  scoutingMult: number;
}

/** 試合中のコーチ陣の効果 */
export const getCoachingModifiers = (coaches: Coach[]): CoachingModifiers => {
  const manager = factor(coachAbility(coaches, "manager"));
  const head = factor(coachAbility(coaches, "head"));
  const team = 0.02 * manager + 0.01 * head;
  return {
    battingMult: 1 + 0.05 * factor(coachAbility(coaches, "batting")) + team,
    pitchingMult: 1 + 0.05 * factor(coachAbility(coaches, "pitching")) + team,
    controlMult: 1 + 0.03 * factor(coachAbility(coaches, "battery")),
    runningMult: 1 + 0.05 * factor(coachAbility(coaches, "fielding")),
    errorMult: 1 - 0.3 * factor(coachAbility(coaches, "fielding")),
    scoutingMult: 1 + 0.04 * factor(coachAbility(coaches, "scorer")),
  };
};

type GrowthStat = "contact" | "power" | "speed" | "pitchVelo" | "pitchControl" | "pitchMovement" | "pitchStamina";
const STAT_LABEL: Record<GrowthStat, string> = {
  contact: "巧打",
  power: "長打",
  speed: "走力",
  pitchVelo: "球速",
  pitchControl: "制球",
  pitchMovement: "変化球",
  pitchStamina: "スタミナ",
};

/** 1試合で1つの能力が伸びる基本確率（旧仕様。年間枠の配分に切り替えたあとも参照用に残す） */
export const BASE_GROWTH_CHANCE = 0.012;

/** 成長期・全盛期で1年に伸びる能力合計の目安。平均25 */
export const YEARLY_GROWTH_AVG = 25;
/** 旧仕様の成長枠（7〜36）。途中セーブの維持に使う */
export const YEARLY_GROWTH_MIN = 7;
export const YEARLY_GROWTH_MAX = 36;

export const YEARLY_GROWTH_PHASE_MIN = 20;
export const YEARLY_GROWTH_PHASE_MAX = 36;
export const YEARLY_PEAK_MIN = 12;
export const YEARLY_PEAK_MAX = 32;
export const YEARLY_DECLINE_MIN = 4;
export const YEARLY_DECLINE_MAX = 14;

const fourSampleNoise = (rng: Rng, spread: number) => ((rng() + rng() + rng() + rng()) / 4 - 0.5) * spread;

const clampBudgetForPhase = (budget: number, phase: CareerPhase): number => {
  if (phase === "成長期") return clamp(budget, YEARLY_GROWTH_PHASE_MIN, YEARLY_GROWTH_PHASE_MAX);
  if (phase === "衰退期") return clamp(budget, YEARLY_DECLINE_MIN, YEARLY_DECLINE_MAX);
  return clamp(budget, YEARLY_PEAK_MIN, YEARLY_PEAK_MAX);
};

/**
 * 今季の変化枠を決める。伸びしろが大きい選手ほど成長期・全盛期は伸びやすく、衰退期は下がりにくい。
 * 成長期は平均より多め、全盛期は平均前後、衰退期は下降量。4回の乱数平均で中央に寄せる。
 */
export const rollYearlyGrowthBudget = (
  potential: number,
  rng: Rng = Math.random,
  phase: CareerPhase = "全盛期",
): number => {
  const pot = clamp(potential, 0, 100);
  if (phase === "衰退期") {
    const noise = fourSampleNoise(rng, 10);
    const potShift = (60 - pot) * 0.07;
    return clamp(Math.round(9 + noise + potShift), YEARLY_DECLINE_MIN, YEARLY_DECLINE_MAX);
  }
  if (phase === "成長期") {
    const noise = fourSampleNoise(rng, 20);
    const potShift = (pot - 60) * 0.13;
    return clamp(Math.round(28 + noise + potShift), YEARLY_GROWTH_PHASE_MIN, YEARLY_GROWTH_PHASE_MAX);
  }
  const noise = fourSampleNoise(rng, 24);
  const potShift = (pot - 60) * 0.15;
  return clamp(Math.round(24.2 + noise + potShift), YEARLY_PEAK_MIN, YEARLY_PEAK_MAX);
};

const GROWTH_BUDGET_VERSION = 4;

export const ensureSeasonGrowthBudget = (p: Player, rng: Rng = Math.random): Player => {
  const profiled = ensurePlayerProfile(p);
  const gained = Math.max(0, profiled.seasonGrowthGained ?? 0);
  const phase = getPlayerCareerPhase(profiled);
  const version = profiled.seasonGrowthBudgetVersion;
  const keepExisting =
    typeof profiled.seasonGrowthBudget === "number" &&
    (version === GROWTH_BUDGET_VERSION || gained > 0);
  if (keepExisting) {
    const rawBudget = profiled.seasonGrowthBudget ?? YEARLY_GROWTH_AVG;
    const keptBudget =
      version === GROWTH_BUDGET_VERSION
        ? clampBudgetForPhase(rawBudget, phase)
        : clamp(rawBudget, YEARLY_GROWTH_MIN, YEARLY_GROWTH_MAX);
    return {
      ...profiled,
      seasonGrowthBudget: keptBudget,
      seasonGrowthGained: gained,
      seasonGrowthBudgetVersion: version === GROWTH_BUDGET_VERSION ? GROWTH_BUDGET_VERSION : version ?? 2,
    };
  }
  return {
    ...profiled,
    growthPotential: getGrowthPotential(profiled),
    seasonGrowthBudget: rollYearlyGrowthBudget(getGrowthPotential(profiled), rng, phase),
    seasonGrowthGained: 0,
    seasonGrowthBudgetVersion: GROWTH_BUDGET_VERSION,
  };
};

export const assignSeasonGrowthBudgets = (roster: Player[], rng: Rng = Math.random): Player[] =>
  roster.map((p) => ensureSeasonGrowthBudget(p, rng));

const lessonsFor = (p: Player): { stat: GrowthStat; role: CoachRole }[] =>
  isPitcherPlayer(p)
    ? [
        { stat: "pitchVelo", role: "pitching" },
        { stat: "pitchControl", role: "pitching" },
        { stat: "pitchMovement", role: "pitching" },
        { stat: "pitchStamina", role: "pitching" },
        { stat: "pitchControl", role: "battery" },
      ]
    : [
        { stat: "contact", role: "batting" },
        { stat: "power", role: "batting" },
        { stat: "speed", role: "fielding" },
      ];

const declineStatsFor = (p: Player): GrowthStat[] =>
  isPitcherPlayer(p) ? ["pitchVelo", "pitchControl", "pitchMovement", "pitchStamina"] : ["contact", "power", "speed"];

/** 衰退期は今の能力が高いものから優先して下げる。1未満にはしない */
const pickDeclineStat = (player: Player, rng: Rng): GrowthStat | null => {
  const open = declineStatsFor(player).filter((stat) => ((player[stat] as number | undefined) ?? 0) > 1);
  if (open.length === 0) return null;
  const weights = open.map((stat) => Math.max(1, (player[stat] as number | undefined) ?? 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < open.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return open[i];
  }
  return open[open.length - 1];
};

const grantsForDay = (left: number, daysLeft: number, rng: Rng): number => {
  if (daysLeft <= 1) return left;
  const expected = left / daysLeft;
  let grants = Math.floor(expected);
  if (rng() < expected - grants) grants += 1;
  return Math.min(left, grants);
};

const pickWeightedLesson = (
  lessons: { stat: GrowthStat; role: CoachRole }[],
  player: Player,
  coaches: Coach[],
  firstTeam: boolean,
  support: number,
  rng: Rng,
): { stat: GrowthStat; role: CoachRole } | null => {
  const open = lessons.filter(({ stat }) => ((player[stat] as number | undefined) ?? 0) < 99);
  if (open.length === 0) return null;
  const weights = open.map(({ stat, role }) => {
    const teacher = firstTeam ? role : "farm";
    const current = (player[stat] as number | undefined) ?? 0;
    const headroom = Math.max(0.05, 1 - current / 110);
    return Math.max(0.05, (coachAbility(coaches, teacher) / 50) * support * headroom);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < open.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return open[i];
  }
  return open[open.length - 1];
};

/**
 * 1日ごとの能力変化。成長期・全盛期はコーチ指導で伸ばし、衰退期は能力を下げる。
 * 成長期・全盛期の上昇合計は平均25前後。衰退期の下降は年間4〜14。
 */
export const applyCoachingGrowth = (
  roster: Player[],
  coaches: Coach[],
  rng: Rng = Math.random,
  remainingDays = 1,
): { roster: Player[]; notices: string[] } => {
  const support = 1 + 0.2 * factor(coachAbility(coaches, "head")) + 0.2 * factor(coachAbility(coaches, "manager"));
  const daysLeft = Math.max(1, remainingDays);
  const grown: string[] = [];
  const declined: string[] = [];
  const next = roster.map((raw) => {
    const p = ensureSeasonGrowthBudget(raw, rng);
    const budget = p.seasonGrowthBudget ?? YEARLY_GROWTH_AVG;
    let gained = p.seasonGrowthGained ?? 0;
    const left = Math.max(0, budget - gained);
    if (left <= 0) {
      return p === raw ? raw : p;
    }
    const grants = grantsForDay(left, daysLeft, rng);
    if (grants <= 0) {
      return p === raw ? raw : p;
    }

    const phase = getPlayerCareerPhase(p);
    if (phase === "衰退期") {
      let updated = p;
      const losses: string[] = [];
      for (let i = 0; i < grants; i++) {
        const stat = pickDeclineStat(updated, rng);
        if (!stat) break;
        const current = (updated[stat] as number | undefined) ?? 0;
        updated = { ...updated, [stat]: Math.max(1, current - 1) };
        gained += 1;
        losses.push(`${STAT_LABEL[stat]}-1`);
      }
      if (losses.length === 0) {
        return updated === raw ? raw : { ...updated, seasonGrowthGained: gained };
      }
      declined.push(`${p.name} ${losses.join("・")}`);
      return ensurePlayerProfile({
        ...updated,
        peakAbilities: getPeakAbilities(p),
        seasonGrowthGained: gained,
      });
    }

    const firstTeam = (p.rosterStatus || "二軍") === "一軍";
    const lessons = lessonsFor(p);
    let updated = p;
    const gains: string[] = [];
    for (let i = 0; i < grants; i++) {
      const lesson = pickWeightedLesson(lessons, updated, coaches, firstTeam, support, rng);
      if (!lesson) break;
      const current = (updated[lesson.stat] as number | undefined) ?? 0;
      updated = { ...updated, [lesson.stat]: current + 1 };
      gained += 1;
      gains.push(`${STAT_LABEL[lesson.stat]}+1`);
    }
    if (gains.length === 0) {
      return updated === raw ? raw : { ...updated, seasonGrowthGained: gained };
    }
    const peak = getPeakAbilities(updated);
    grown.push(`${p.name} ${gains.join("・")}`);
    return ensurePlayerProfile({ ...updated, peakAbilities: peak, seasonGrowthGained: gained });
  });
  const notices = [
    ...(grown.length > 0 ? [`【成長】${grown.join(" / ")}（コーチの指導）`] : []),
    ...(declined.length > 0 ? [`【衰退】${declined.join(" / ")}`] : []),
  ];
  return { roster: next, notices };
};
