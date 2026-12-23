import type { Coach, Player } from "../types/baseball";
import { randomPlayerName } from "./playerNames";
import { ensurePlayerProfile } from "./playerProfile";
import { createInitialStats } from "./stats";
import { nextFreeJerseyForStatus } from "./jerseyNumbers";
import { ALL_TEAM_IDS, type TeamId } from "./league";
import { overallOf, scoutNoise, scoutVisibleCount, scoutedAbility } from "./scoutEval";
import { assignDefaultUsages } from "./usage";

export type ProspectSource = "高校" | "大学" | "社会人" | "独立" | "ファーム" | "海外";
export type DraftStage = "controlled" | "developmental";

export interface DraftProspect {
  id: string;
  name: string;
  source: ProspectSource;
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
  developmental?: boolean;
}

export interface DraftPick {
  round: number;
  teamId: TeamId;
  prospectId: string;
  prospectName: string;
  stage: DraftStage;
}

export interface LotteryGroup {
  prospectId: string;
  prospectName: string;
  teamIds: TeamId[];
  winnerId: TeamId;
}

export interface DraftState {
  prospects: DraftProspect[];
  developmentalProspects: DraftProspect[];
  picks: DraftPick[];
  /** 今指名する球団。null なら終了 */
  onClock: TeamId | null;
  round: number;
  order: TeamId[];
  pickIndex: number;
  stage: DraftStage;
  /** 1巡の指名。同じ選手へ重なってよい */
  nominations?: Partial<Record<TeamId, string>>;
  /** 1巡で外れ、再指名する球団 */
  redrawTeams?: TeamId[];
  /** 直近の1巡抽選 */
  lotteryLog?: LotteryGroup[];
  /** この会議で選択を終えた球団 */
  passedTeams?: TeamId[];
}

const FIELD_POS = ["捕", "一", "二", "三", "遊", "外"];
export const CONTROLLED_CAP = 120;
export const PRINCIPLE_TEAM_PICKS = 10;
const EXEMPT_SOURCES: ProspectSource[] = ["独立", "ファーム", "海外"];

const rand = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export const countsTowardCap = (prospect: Pick<DraftProspect, "source" | "developmental">): boolean =>
  !prospect.developmental && !EXEMPT_SOURCES.includes(prospect.source);

const rollSource = (rng: () => number, developmental: boolean): ProspectSource => {
  const n = rng();
  if (developmental) {
    if (n < 0.34) return "高校";
    if (n < 0.58) return "大学";
    if (n < 0.78) return "社会人";
    if (n < 0.88) return "独立";
    if (n < 0.95) return "ファーム";
    return "海外";
  }
  if (n < 0.3) return "高校";
  if (n < 0.58) return "大学";
  if (n < 0.82) return "社会人";
  if (n < 0.9) return "独立";
  if (n < 0.95) return "ファーム";
  return "海外";
};

const prospectAge = (source: ProspectSource): number => {
  if (source === "高校") return 18;
  if (source === "大学") return 22;
  if (source === "独立") return 21;
  if (source === "ファーム") return 20;
  if (source === "海外") return 25;
  return 23;
};

const makeProspect = (
  rng: () => number,
  year: number,
  index: number,
  used: string[],
  developmental: boolean,
): DraftProspect => {
  const isPitcher = rng() < 0.46;
  const source = rollSource(rng, developmental);
  const peak = developmental
    ? source === "社会人" || source === "海外" ? 50 : source === "大学" ? 46 : 40
    : source === "社会人" || source === "海外" ? 62 : source === "大学" ? 56 : 48;
  const name = randomPlayerName(source === "海外", used, rng);
  used.push(name);
  return {
    id: `${developmental ? "y" : "d"}${year}-${index}-${Math.floor(rng() * 1e6).toString(36)}`,
    name,
    source,
    isPitcher,
    position: isPitcher ? "投" : FIELD_POS[Math.floor(rng() * FIELD_POS.length)],
    contact: isPitcher ? rand(rng, 6, 18) : rand(rng, peak - 18, peak + 22),
    power: isPitcher ? rand(rng, 3, 12) : rand(rng, peak - 20, peak + 24),
    speed: isPitcher ? rand(rng, 8, 20) : rand(rng, peak - 16, peak + 20),
    pitchVelo: isPitcher ? rand(rng, peak - 16, peak + 26) : undefined,
    pitchControl: isPitcher ? rand(rng, peak - 18, peak + 22) : undefined,
    pitchMovement: isPitcher ? rand(rng, peak - 16, peak + 24) : undefined,
    pitchStamina: isPitcher ? rand(rng, peak - 12, peak + 22) : undefined,
    throws: rng() < 0.82 ? "右" : "左",
    bats: rng() < 0.62 ? "右" : "左",
    developmental,
  };
};

export const generateDraftClass = (rng: () => number = Math.random, year = 2027): DraftProspect[] => {
  const used: string[] = [];
  const list: DraftProspect[] = [];
  for (let i = 0; i < 168; i++) list.push(makeProspect(rng, year, i, used, false));
  return list.sort((a, b) => overallOf(b) - overallOf(a));
};

export const generateDevelopmentalClass = (rng: () => number = Math.random, year = 2027, usedNames: string[] = []): DraftProspect[] => {
  const used = [...usedNames];
  const list: DraftProspect[] = [];
  for (let i = 0; i < 84; i++) list.push(makeProspect(rng, year, i, used, true));
  return list.sort((a, b) => overallOf(b) - overallOf(a));
};

/** 成績の悪い球団から指名するウェーバー順 */
export const waiverOrder = (rankedWorstFirst: TeamId[]): TeamId[] =>
  rankedWorstFirst.length === ALL_TEAM_IDS.length ? rankedWorstFirst : [...ALL_TEAM_IDS];

export const startDraft = (
  prospects: DraftProspect[],
  order: TeamId[],
  developmentalProspects: DraftProspect[] = [],
): DraftState => ({
  prospects,
  developmentalProspects,
  picks: [],
  onClock: order[0] ?? null,
  round: 1,
  order,
  pickIndex: 0,
  stage: "controlled",
  nominations: {},
  redrawTeams: [],
  lotteryLog: [],
  passedTeams: [],
});

const poolOf = (state: DraftState) =>
  state.stage === "developmental" ? state.developmentalProspects : state.prospects;

const prospectById = (state: DraftState, id: string) =>
  [...state.prospects, ...state.developmentalProspects].find((p) => p.id === id);

const available = (state: DraftState) => {
  const taken = new Set(state.picks.map((p) => p.prospectId));
  return poolOf(state).filter((p) => !taken.has(p.id));
};

export const countedControlledPicks = (state: DraftState): number =>
  state.picks.filter((pick) => {
    if (pick.stage !== "controlled") return false;
    const prospect = prospectById(state, pick.prospectId);
    return prospect ? countsTowardCap(prospect) : true;
  }).length;

export const teamStagePicks = (state: DraftState, teamId: TeamId, stage: DraftStage = state.stage): number =>
  state.picks.filter((pick) => pick.teamId === teamId && pick.stage === stage).length;

const roundOrder = (state: DraftState): TeamId[] => {
  if (state.stage === "developmental" && state.round % 2 === 0) return [...state.order].reverse();
  return state.order;
};

const activeTeams = (state: DraftState): TeamId[] => {
  const passed = new Set(state.passedTeams ?? []);
  return roundOrder(state).filter((id) => !passed.has(id));
};

const finishControlled = (state: DraftState): DraftState => {
  if (countedControlledPicks(state) >= CONTROLLED_CAP || state.developmentalProspects.length === 0) {
    return { ...state, onClock: null, nominations: {}, redrawTeams: [], passedTeams: [] };
  }
  return {
    ...state,
    stage: "developmental",
    round: 1,
    pickIndex: 0,
    onClock: state.order[0] ?? null,
    nominations: {},
    redrawTeams: [],
    passedTeams: [],
  };
};

const finishStage = (state: DraftState): DraftState =>
  state.stage === "controlled" ? finishControlled(state) : { ...state, onClock: null, passedTeams: state.passedTeams ?? [] };

const advanceAfterAction = (state: DraftState): DraftState => {
  if (state.stage === "controlled" && countedControlledPicks(state) >= CONTROLLED_CAP) return finishControlled(state);
  if (available(state).length === 0) return finishStage(state);
  const passed = new Set(state.passedTeams ?? []);
  const order = roundOrder(state);
  const start = state.onClock ? order.indexOf(state.onClock) : -1;
  for (let i = start + 1; i < order.length; i++) {
    if (!passed.has(order[i])) return { ...state, onClock: order[i], pickIndex: state.pickIndex + 1 };
  }
  const nextRound = state.round + 1;
  const nextState = { ...state, round: nextRound, pickIndex: state.pickIndex + 1 };
  const nextActive = activeTeams(nextState);
  if (nextActive.length === 0) return finishStage(nextState);
  return { ...nextState, onClock: nextActive[0] };
};

const nextNominator = (state: DraftState, nominations: Partial<Record<TeamId, string>>, redraw: TeamId[]): TeamId | null => {
  const queue = redraw.length > 0 ? redraw : state.order;
  return queue.find((id) => !nominations[id]) ?? null;
};

/** 1巡の重複指名を抽選し、外れた球団は残りの候補から再指名する */
export const resolveRound1 = (state: DraftState, rng: () => number = Math.random): DraftState => {
  const nominations = state.nominations ?? {};
  const groups = new Map<string, TeamId[]>();
  for (const teamId of state.order) {
    const prospectId = nominations[teamId];
    if (!prospectId) continue;
    groups.set(prospectId, [...(groups.get(prospectId) ?? []), teamId]);
  }
  const picks = [...state.picks];
  const alreadyWon = new Set(picks.filter((p) => p.stage === "controlled" && p.round === 1).map((p) => p.teamId));
  const winners = new Set<TeamId>();
  const losers: TeamId[] = [];
  const lotteryLog: LotteryGroup[] = [];
  for (const [prospectId, teams] of groups) {
    const prospect = state.prospects.find((p) => p.id === prospectId);
    if (!prospect) continue;
    const winner = teams[Math.floor(rng() * teams.length)] ?? teams[0];
    winners.add(winner);
    picks.push({
      round: 1,
      teamId: winner,
      prospectId: prospect.id,
      prospectName: prospect.name,
      stage: "controlled",
    });
    lotteryLog.push({ prospectId: prospect.id, prospectName: prospect.name, teamIds: teams, winnerId: winner });
    for (const teamId of teams) if (teamId !== winner) losers.push(teamId);
  }
  for (const teamId of state.order) {
    if (alreadyWon.has(teamId) || winners.has(teamId) || losers.includes(teamId)) continue;
    losers.push(teamId);
  }
  const taken = new Set(picks.map((p) => p.prospectId));
  const remainingProspects = state.prospects.filter((p) => !taken.has(p.id));
  const afterLottery: DraftState = { ...state, picks, lotteryLog, nominations: {}, redrawTeams: [] };
  if (countedControlledPicks(afterLottery) >= CONTROLLED_CAP) return finishControlled(afterLottery);
  if (losers.length === 0 || remainingProspects.length === 0) {
    return {
      ...afterLottery,
      round: 2,
      pickIndex: 0,
      onClock: state.order[0] ?? null,
      passedTeams: [],
    };
  }
  const orderedLosers = state.order.filter((id) => losers.includes(id));
  return {
    ...afterLottery,
    redrawTeams: orderedLosers,
    round: 1,
    onClock: orderedLosers[0] ?? null,
  };
};

export const applyDraftPick = (state: DraftState, prospectId: string, rng: () => number = Math.random): DraftState => {
  if (!state.onClock) return state;
  const prospect = available(state).find((p) => p.id === prospectId);
  if (!prospect) return state;
  if (state.stage === "controlled" && state.round === 1) {
    const nominations = { ...(state.nominations ?? {}), [state.onClock]: prospect.id };
    const redraw = state.redrawTeams ?? [];
    const nextTeam = nextNominator(state, nominations, redraw);
    if (nextTeam) return { ...state, nominations, onClock: nextTeam };
    return resolveRound1({ ...state, nominations, onClock: null }, rng);
  }
  const picks = [
    ...state.picks,
    {
      round: state.round,
      teamId: state.onClock,
      prospectId: prospect.id,
      prospectName: prospect.name,
      stage: state.stage,
    },
  ];
  return advanceAfterAction({ ...state, picks });
};

/** その球団はこの会議の選択を終える */
export const applyDraftPass = (state: DraftState): DraftState => {
  if (!state.onClock) return state;
  if (state.stage === "controlled" && state.round === 1) return state;
  const passedTeams = [...new Set([...(state.passedTeams ?? []), state.onClock])];
  return advanceAfterAction({ ...state, passedTeams });
};

export const cpuChooseProspect = (state: DraftState, coaches: Coach[], rng: () => number = Math.random): string | null => {
  const pool = available(state);
  if (pool.length === 0) return null;
  const noise = scoutNoise(coaches);
  const ranked = [...pool].sort(
    (a, b) =>
      scoutedAbility(overallOf(b), noise, `${b.id}:cpu`) - scoutedAbility(overallOf(a), noise, `${a.id}:cpu`),
  );
  const top = ranked.slice(0, Math.min(4, ranked.length));
  return top[Math.floor(rng() * top.length)]?.id ?? ranked[0].id;
};

const cpuShouldPass = (
  state: DraftState,
  teamId: TeamId,
  coaches: Coach[],
  roster: Player[] | undefined,
  rng: () => number,
): boolean => {
  if (state.stage === "controlled" && state.round === 1) return false;
  const pool = available(state);
  if (pool.length === 0) return true;
  const noise = scoutNoise(coaches);
  const best = Math.max(...pool.map((p) => scoutedAbility(overallOf(p), noise, `${p.id}:cpu`)));
  const mine = teamStagePicks(state, teamId);
  if (state.stage === "developmental") {
    const farm = (roster ?? []).filter((p) => (p.rosterStatus || "二軍") === "育成").length;
    if (mine >= 5 || farm >= 18) return true;
    if (mine >= 2 && best < 46) return true;
    if (mine >= 3 && rng() < 0.35) return true;
    return false;
  }
  const controlled = (roster ?? []).filter((p) => (p.rosterStatus || "二軍") !== "育成").length;
  if (controlled >= 70) return true;
  const othersFinishedShort = state.order.some((id) => id !== teamId && (state.passedTeams ?? []).includes(id) && teamStagePicks(state, id, "controlled") < PRINCIPLE_TEAM_PICKS);
  if (mine >= PRINCIPLE_TEAM_PICKS) {
    if (othersFinishedShort && countedControlledPicks(state) < CONTROLLED_CAP && controlled < 68 && best >= 58) return false;
    return true;
  }
  if (mine >= 6 && best < 52) return true;
  if (mine >= 8 && rng() < 0.28) return true;
  return false;
};

/** 自軍以外の指名を、自軍の番か終了まで進める */
export const autoDraftUntilUser = (
  state: DraftState,
  userTeamId: TeamId,
  coachesOf: (id: TeamId) => Coach[],
  rng: () => number = Math.random,
  rosterOf?: (id: TeamId) => Player[],
): DraftState => {
  let next = state;
  let guard = 0;
  while (next.onClock && next.onClock !== userTeamId && guard++ < 800) {
    const teamId = next.onClock;
    const coaches = coachesOf(teamId);
    if (cpuShouldPass(next, teamId, coaches, rosterOf?.(teamId), rng)) {
      next = applyDraftPass(next);
      continue;
    }
    const id = cpuChooseProspect(next, coaches, rng);
    if (!id) {
      next = applyDraftPass(next);
      continue;
    }
    next = applyDraftPick(next, id, rng);
  }
  return next;
};

export const visibleProspects = (state: DraftState, coaches: Coach[]): DraftProspect[] => {
  const pool = available(state);
  const noise = scoutNoise(coaches);
  const ranked = [...pool].sort(
    (a, b) => scoutedAbility(overallOf(b), noise, b.id) - scoutedAbility(overallOf(a), noise, a.id),
  );
  return ranked.slice(0, scoutVisibleCount(coaches, ranked.length));
};

export const prospectToPlayer = (
  prospect: DraftProspect,
  roster: Player[],
  debutYear: number,
): Player => {
  const developmental = !!prospect.developmental;
  const status = developmental ? "育成" : "二軍";
  const used = new Set(roster.map((p) => String(p.jerseyNumber ?? "")));
  const player = ensurePlayerProfile({
    id: prospect.id,
    name: prospect.name,
    contact: prospect.contact,
    power: prospect.power,
    speed: prospect.speed,
    isPitcher: prospect.isPitcher,
    position: prospect.position,
    pitchVelo: prospect.pitchVelo,
    pitchControl: prospect.pitchControl,
    pitchMovement: prospect.pitchMovement,
    pitchStamina: prospect.pitchStamina,
    throws: prospect.throws,
    bats: prospect.bats,
    isForeign: prospect.source === "海外",
    rosterStatus: status,
    jerseyNumber: nextFreeJerseyForStatus(status, used),
    age: prospectAge(prospect.source),
    serviceYears: 0,
    debutYear,
    stats: createInitialStats(),
  });
  return assignDefaultUsages([player], [])[0];
};

export const controlledCount = (roster: Player[]): number =>
  roster.filter((p) => (p.rosterStatus || "二軍") !== "育成").length;

export const draftRoundLabel = (state: DraftState): string =>
  state.stage === "developmental" ? `育成${state.round}巡` : `${state.round}巡`;

export const canPassDraft = (state: DraftState): boolean =>
  !!state.onClock && !(state.stage === "controlled" && state.round === 1);
