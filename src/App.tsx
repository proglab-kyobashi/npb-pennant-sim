import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Play, Pause, RotateCcw, Download, Settings, CircleHelp } from 'lucide-react';
import {
  describeGameEnd,
  describeInjury,
  describePlay,
  describeScoringSituation,
  describeSteal,
  describeWalkOff,
  emptyHalfInningFlow,
  homeRunName,
  runnersCount,
  type BatterGameLine,
  type HalfInningFlow,
  type PlayKind,
} from './logic/commentary';
import {
  doubleLabel,
  homeRunDirection,
  outLabel,
  pitchesForPlateAppearance,
  singleLabel,
  strikeoutLabel,
  tripleLabel,
} from './logic/battedBall';
import { decidePinchHitter, decidePinchRunner, decidePitchingChange, type CpuSubstitution } from './logic/cpuManager';
import { decidePitchingRecords, type PitcherAppearance } from './logic/pitchingDecisions';
import { applyFielderUsageToLineup } from './logic/lineupUsage';
import {
  FIELDER_USAGES,
  RELIEVER_USAGES,
  STARTER_USAGES,
  assignDefaultUsages,
  getRelieverUsage,
  getStarterUsage,
  isCompleteGameType,
  usageLabel,
} from './logic/usage';
import { OUT_OF_POSITION_ABILITY_MULT, outOfPositionErrorChance, outOfPositionHitWeightMult, pickErringFielder } from './logic/outOfPosition';
import { PLAYER_NAME_MAX_LENGTH, randomPlayerName, validatePlayerName } from './logic/playerNames';
import {
  COACH_PERSONNEL_LIMIT,
  COACH_ROLES,
  SCORER_REVEAL_ABILITY,
  applyCoachingGrowth,
  canChangeCoachPersonnel,
  coachAbilityFromPlayer,
  coachFromPlayer,
  coachRoleInfo,
  generateCoach,
  generateCoachStaff,
  getCoachJerseyChoices,
  getCoachingModifiers,
  getGrowthPotential,
} from './logic/coaches';
import { canAttemptSteal, getStealSuccess, countEarnedRuns, findScoringRunners, FIELDING_ERROR_CHANCE } from './logic/stats';
import {
  buildBoxScoreFromTeams,
  createHistoryEntry,
  formatGameDateTime,
  loadMatchHistory,
  pickVenue,
  saveMatchToHistory,
} from './logic/gameHistory';
import type { TeamId } from './logic/league';
import { ALL_TEAM_IDS, CENTRAL_TEAM_IDS, LEAGUE_LABEL, LEAGUE_SHORT, PACIFIC_TEAM_IDS, getFranchise, getTeamMeta } from './logic/league';
import {
  WEATHER_EMOJI,
  WEEKDAY_LABELS,
  findInterleagueSpan,
  findTeamGameOnDay,
  formatCardProgress,
  formatScheduleDayFull,
  formatScheduleDayLabel,
  getScheduleWeekday,
  getWeatherGameMods,
  interleagueNoticesForDay,
  isInterleaguePeriod,
  monthKeyFromDate,
  normalizeDateKey,
  parseDateKey,
  RAIN_CALLED_CHANCE_PER_INNING,
  rollRainCalled,
  toDateKey,
  weatherForScheduleDay,
} from './logic/schedule';
import { buildInterleagueStandings, formatPct, rankInterleague, rankLeague, winningPct } from './logic/standings';
import { simulateCpuGame } from './logic/cpuGameSim';
import { applyQuickSimPitcherWear } from './logic/quickSim';
import { buildPostseasonSeries, leagueFinalWinner, phaseLabel, stageLabel, type ScheduleStage } from './logic/postseason';
import { addStats, ensureServiceYears } from './logic/careerStats';
import { computeAwardLeaders, computeBestNine, computeRookieAwards } from './logic/awards';
import {
  appendMlbAlumni,
  appendSeasonHonor,
  currentRecordMarks,
  loadRecordsBook,
  mergeRecordMarks,
  mlbAlumniOfTeam,
  saveRecordsBook,
} from './logic/records';
import { liveHighlightLabel, pickHighlights } from './logic/highlights';
import {
  applyDraftPass,
  applyDraftPick,
  autoDraftUntilUser,
  controlledCount,
  generateDevelopmentalClass,
  generateDraftClass,
  prospectToPlayer,
  startDraft,
  waiverOrder,
} from './logic/draft';
import {
  canSignForeign,
  candidateToPlayer,
  cpuSignForeigners,
  generateForeignMarket,
} from './logic/foreignMarket';
import {
  collectOtherFa,
  cpuAllowMlbIds,
  cpuRetireIds,
  emptyOffseason,
  removePlayers,
  resolveFaMarket,
  retirementCandidates,
  rollMlbRequests,
  type OffseasonState,
} from './logic/offseason';
import { autoReleaseIds, autoReplaceCoachIds, replaceCoaches } from './logic/contracts';
import { buildNextSeasonState, prepareRosterForNextSeason, resetCoachPersonnel } from './logic/nextSeason';
import RecordsPanel from './components/RecordsPanel';
import OffseasonPanel from './components/OffseasonPanel';
import TradePanel from './components/TradePanel';
import { applyTrade, cpuAcceptsTrade, tradeBlockReason, validateTrade } from './logic/trades';
import {
  advanceToDay,
  clearLegacyTeamStorage,
  createSeasonState,
  findNextUserGameDay,
  getDayWeather,
  getGameResult,
  getRecentUserGames,
  getTeamColor,
  getTeamName,
  getTeamShortName,
  getTeamVenue,
  isOffseason,
  isSeasonComplete,
  loadSeasonState,
  maybeAdvancePostseason,
  pendingGamesOnDay,
  recordResult,
  saveSeasonState,
  userExpectedToPlayAgain,
  userGameToday,
  type FranchiseMode,
  type SeasonState,
  type SetupDraftTeam,
} from './logic/season';
import { TEAM_NAME_MAX_LENGTH, validateTeamName } from './logic/teamNames';
import {
  bootstrapAllTeams,
  placeholderTeam,
  readStoredCoaches,
  readStoredPlayers,
  readStoredRoster,
  writeStoredCoaches,
  writeStoredPlayers,
  writeStoredRoster,
} from './logic/seasonBootstrap';
import type { Coach, CoachRole, FielderUsage, GameHistoryEntry, GrowthType, PeakAbilities, PlayStyle, RelieverUsage, StarterUsage } from './types/baseball';
import {
  assignPlayerProfiles,
  formatPlayerProfile,
  getGrowthType,
  getPeakSpanLabel,
  getPlayStyle,
  getPlayStyleAbilityMult,
  getPlayerAge,
  getPlayerCareerPhase,
} from './logic/playerProfile';
import { ErrorBoundary } from './components/ErrorBoundary';
import SeasonSetup from './components/SeasonSetup';
import GameHelpModal, { type HelpMode } from './components/GameHelpModal';
import { getLogEntryColorClass, getStatusRank, renderColoredRank } from './utils/rank';
import { JAPANESE_SURNAMES, JAPANESE_GIVEN_NAMES } from './data/names';
import { assignBalancedFirstTeamStatus, reassignBalancedFirstTeam, FIRST_TEAM_TOTAL_SLOTS, FIRST_TEAM_PITCHER_SLOTS, FIRST_TEAM_MAX_SLOTS } from './logic/roster';
import { getFullPositionName, canPlayerPlayPosition as canPlayPosLogic, getUtilityEligible, rollUtilityEligiblePositions, ensureUtilityEligibleOnPlayer, ensureUtilityEligibleOnRoster, classifyRosterGroup, UTILITY_ELIGIBLE_OPTIONS } from './logic/positions';
import {
  assignTraditionalJerseyNumbers,
  formatJerseyDisplay,
  getJerseyChoices,
  getJerseyMeaning,
  jerseySortKey,
  normalizeJerseyValue,
  repairPlayerJersey,
  nextFreeJerseyForStatus,
  repairRosterJerseys,
  validateJerseyInput,
} from './logic/jerseyNumbers';
import { overallOf } from './logic/scoutEval';
import {
  ACTIVE_GAME_DAY_LIMIT,
  countBenchOut,
  getBenchOutTargetCount,
  getFirstTeamPlayers,
  isGameDayEligible,
  pickNextRotationStarter,
} from './logic/gameDayRoster';
import {
  FOREIGN_BENCH_MAX,
  FOREIGN_FIRST_TEAM_MAX,
  REREGISTER_WAIT_GAMES,
  advanceRegistrationDay,
  assignForeignPlayers,
  autoAssignGameDayBench,
  countsAsForeign,
  enforceForeignBench,
  enforceForeignFirstTeam,
  getDemotionBlockReason,
  getPromotionBlockReason,
  getReregisterWait,
  isIll,
  markDemoted,
  placeInjuredPlayersOnList,
  processIllnessDay,
  summarizeForeign,
  toggleBenchOutWithRules,
  validateForeignBench,
} from './logic/registrationRules';
import { applyInjuryExit, isInjured, maybeInjureAfterPa, maybeInjureOnSteal, processInjuryDay } from './logic/injuries';
import { getPitchingAbilityScore } from './logic/pitcherRoles';
import {
  advanceRestDay,
  applyPostGameForm,
  ensureConditionFields,
  getConditionInfo,
  getConditionModifier,
  getFatigueModifier,
  getPitcherStaminaInfo,
  getRestIntervalInfo,
} from './logic/condition';

// Types & Logic (Mirroring Python) — shared modules: ./types, ./logic, ./utils

interface PlayerStats {
  games: number;
  atBats: number;
  hits: number;
  doubles: number;
  triples: number;
  homeRuns: number;
  rbis: number;
  steals: number;
  stealAttempts: number;
  outs: number;
  walks?: number;
  // 投手成績
  pitchOuts: number;
  pitchHits: number;
  pitchHrs: number;
  pitchRuns: number;
  /** 自責点。未記録の古いデータは失点をそのまま自責とみなす */
  pitchEarnedRuns?: number;
  pitchWalks?: number;
  pitchWins?: number;
  pitchLosses?: number;
  pitchHolds?: number;
  pitchSaves?: number;
  /** 先発登板数・完投・完封 */
  pitchStarts?: number;
  pitchCompleteGames?: number;
  pitchShutouts?: number;
  pitchStrikeouts?: number;
}

interface GamePlayerStats {
  atBats: number;
  hits: number;
  doubles: number;
  triples: number;
  homeRuns: number;
  rbis: number;
  steals: number;
  stealAttempts: number;
  outs: number;
  walks?: number;
  // 投手成績
  pitchOuts: number;
  pitchHits: number;
  pitchHrs: number;
  pitchRuns: number;
  pitchEarnedRuns?: number;
  pitchWalks?: number;
  pitchWins?: number;
  pitchLosses?: number;
  pitchHolds?: number;
  pitchSaves?: number;
  pitchStarts?: number;
  pitchCompleteGames?: number;
  pitchShutouts?: number;
  /** この試合の各打席の結果（例: 右フライ、四球） */
  plateResults?: string[];
  /** この試合の投球数 */
  pitchCount?: number;
  /** この試合の奪三振 */
  pitchStrikeouts?: number;
  /** この試合の対戦打者数 */
  battersFaced?: number;
}

interface Player {
  id: string;
  name: string;
  contact: number; // 0-100
  power: number;   // 0-100
  speed: number;   // 0-100
  isPitcher?: boolean;
  position?: string; // 補、一、二、三、遊、左、中、右、投、指、複
  currentPositionIndex?: number; // 実際の現在の守備位置 (0: 二, 1: 遊, 2: 中, 3: 一, 4: 三, 5: 左, 6: 右, 7: 捕, 8: 指, 9: 投)
  /** ユーティリティ（複）が守れる守備短名 */
  eligiblePositions?: string[];
  pitcherRole?: string; // 先発, 中継ぎ, セットアッパー, 抑え（生成時に固定）
  pitchVelo?: number;   // 0-100
  pitchControl?: number; // 0-100
  pitchMovement?: number; // 0-100
  pitchStamina?: number; // 0-100
  throws?: "右" | "左";
  bats?: "右" | "左";
  rosterStatus?: "一軍" | "二軍" | "育成";
  /** 背番号。支配下は "0"〜"99"/"00"、育成は "100" 以上 */
  jerseyNumber?: string | number;
  /** 試合当日のベンチ外（一軍のうち出場できない枠・投手のみ） */
  isBenchOut?: boolean;
  /** 調子 1=絶不調 … 5=絶好調 */
  condition?: number;
  /** 現在の調子が続く残り試合数（5〜6で再抽選） */
  conditionGamesLeft?: number;
  /** 蓄積疲労 0-100 */
  fatigue?: number;
  daysSinceLastPitch?: number;
  daysSinceLastPlay?: number;
  /** 塁上の走者がエラーで出塁したか（自責点の判定用） */
  reachedOnError?: boolean;
  /** 外国人選手 */
  isForeign?: boolean;
  /** 国内FA権を取得した外国人（外国人枠の対象外＝日本人扱い） */
  hasDomesticFA?: boolean;
  /** 一軍登録抹消後、再登録できるまでの残り試合数（10日ルール） */
  reregisterWaitGames?: number;
  /** 感染症特例で抹消中の残り試合数（>0 で体調不良） */
  illnessGamesLeft?: number;
  /** 故障者リスト入り中の残り試合数（>0 で故障） */
  injuryGamesLeft?: number;
  /** 故障の内容（打撲・張りなど） */
  injuryLabel?: string;
  /** 感染症特例の代替指名選手のとき、代わっている選手の id */
  replacementForId?: string;
  /** 年齢 18〜42 */
  age?: number;
  /** 成長タイプ */
  growthType?: GrowthType;
  /** プレースタイル（能力から決まる） */
  playStyle?: PlayStyle;
  /** 伸びしろ 0-100（未設定なら id から決まる値） */
  growthPotential?: number;
  /** 今季に変化する能力の合計目標（成長期・全盛期は上昇、衰退期は下降） */
  seasonGrowthBudget?: number;
  /** 成長枠の計算版。早熟の衰退開始を遅らせた版は 4 */
  seasonGrowthBudgetVersion?: number;
  /** 今季すでに変化した能力の合計 */
  seasonGrowthGained?: number;
  /** これまでで最も高かった能力（全盛期） */
  peakAbilities?: PeakAbilities;
  /** 起用設定（先発・中継ぎ・野手） */
  starterUsage?: StarterUsage;
  relieverUsage?: RelieverUsage;
  fielderUsage?: FielderUsage;
  stats: PlayerStats;
  careerStats?: PlayerStats;
  serviceYears?: number;
  debutYear?: number;
  gameStats?: GamePlayerStats;
}

interface Team {
  name: string;
  score: number;
  hits: number;
  inningScores: (number | string)[];
  batterIndex: number;
  players: Player[];
  roster: Player[];
}

const PITCH_DECISION_KEYS = [
  'pitchWins', 'pitchLosses', 'pitchSaves', 'pitchHolds', 'pitchStarts', 'pitchCompleteGames', 'pitchShutouts',
] as const;

/** 試合中に記録する登板（降板時のリードは降板したときに入る） */
interface TrackedAppearance {
  id: string;
  isStarter: boolean;
  entryLead: number;
  exitLead: number | null;
}

/** 選手交代1件。label は 打（代打）/ 走（代走）/ 投 / 守（イニング間の守備交代） */
interface SubstitutionRecord {
  slot: number;
  outId: string;
  inId: string;
  label: string;
  posIndex: number;
  /** 交代した半イニング（例: 7-T） */
  halfInning: string;
}

const createInitialStats = (): PlayerStats => ({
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
  walks: 0,
  pitchOuts: 0,
  pitchHits: 0,
  pitchHrs: 0,
  pitchRuns: 0,
  pitchEarnedRuns: 0,
  pitchWalks: 0,
  pitchWins: 0,
  pitchLosses: 0,
  pitchHolds: 0,
  pitchSaves: 0,
  pitchStrikeouts: 0,
});

/** パワプロ風の調子バッジ（絶不調〜絶好調） */
type PitchingStrategy = 'normal' | 'power' | 'breaking' | 'walk';

/** 投球作戦ごとの補正（能力倍率・四球/本塁打の重み倍率） */
const PITCH_STRATEGY_MODS: Record<PitchingStrategy, { velo: number; control: number; movement: number; walk: number; hr: number; label: string }> = {
  normal: { velo: 1, control: 1, movement: 1, walk: 1, hr: 1, label: '' },
  power: { velo: 1.15, control: 0.92, movement: 0.97, walk: 1.15, hr: 1.25, label: '【力で押す】' },
  breaking: { velo: 0.95, control: 0.97, movement: 1.2, walk: 1.1, hr: 0.8, label: '【変化球でかわす】' },
  walk: { velo: 1, control: 1, movement: 1, walk: 1, hr: 1, label: '' },
};

/** 外国人・体調不良（感染症特例）・故障・再登録待ち・代替指名のバッジ */
const RegistrationBadges = ({ player }: { player: Player }) => {
  const wait = getReregisterWait(player);
  const badge = "px-1 py-0.5 rounded text-[9px] font-bold shrink-0 border";
  return (
    <>
      {player.isForeign && (
        player.hasDomesticFA ? (
          <span className={`${badge} bg-sky-900 text-sky-100 border-sky-600`} title="国内FA権を取得した外国人。外国人枠の対象外（日本人扱い）">外(FA)</span>
        ) : (
          <span className={`${badge} bg-orange-800 text-orange-100 border-orange-500`} title="外国人枠の対象（一軍登録5名・ベンチ入り4名まで）">外</span>
        )
      )}
      {isIll(player) && (
        <span className={`${badge} bg-rose-900 text-rose-100 border-rose-500`} title="感染症特例で登録抹消中。回復すると一軍に自動復帰します">🤒 あと{player.illnessGamesLeft}試合</span>
      )}
      {isInjured(player) && (
        <span className={`${badge} bg-amber-900 text-amber-100 border-amber-500`} title="試合中の負傷で故障者リスト入り。回復後は二軍で待機し、自分で一軍に再登録します">故障 {player.injuryLabel || "負傷"} あと{player.injuryGamesLeft}試合</span>
      )}
      {wait > 0 && (
        <span className={`${badge} bg-gray-700 text-gray-200 border-gray-500`} title="登録抹消から10日間（10試合）は一軍に再登録できません">再登録まで{wait}試合</span>
      )}
      {player.replacementForId && (
        <span className={`${badge} bg-teal-900 text-teal-100 border-teal-500`} title="感染症特例の代替指名選手。元の選手が復帰すると自動で二軍に戻ります">代替</span>
      )}
    </>
  );
};

const AbilityValue = ({ label, value, tone }: { label: string; value: number; tone: string }) => (
  <span className={`inline-flex items-baseline gap-0.5 rounded border border-white/10 bg-black/35 px-1 py-0.5 text-[10px] font-mono ${tone}`}>
    <span className="font-sans font-bold">{label}</span>
    {renderColoredRank(getStatusRank(value))}
    <span className="font-bold text-white">{value}</span>
  </span>
);

const FielderAbilityValues = ({ player, stacked = false }: { player: Player; stacked?: boolean }) => (
  <span className={stacked ? "grid grid-cols-1 gap-0.5" : "inline-flex flex-wrap gap-1"}>
    <AbilityValue label="巧打" value={player.contact} tone="text-lime-300" />
    <AbilityValue label="長打" value={player.power} tone="text-orange-300" />
    <AbilityValue label="走力" value={player.speed} tone="text-cyan-300" />
  </span>
);

const PitcherAbilityValues = ({ player }: { player: Player }) => (
  <span className="inline-flex flex-wrap gap-1">
    <AbilityValue label="球速" value={player.pitchVelo ?? 50} tone="text-sky-300" />
    <AbilityValue label="制球" value={player.pitchControl ?? 50} tone="text-yellow-300" />
    <AbilityValue label="変化球" value={player.pitchMovement ?? 50} tone="text-violet-300" />
    <AbilityValue label="スタミナ" value={player.pitchStamina ?? 50} tone="text-pink-300" />
  </span>
);

const ConditionBadge = ({ player, compact = false }: { player: Player; compact?: boolean }) => {
  const info = getConditionInfo(player.condition);
  const left = player.conditionGamesLeft;
  const leftHint = left != null ? ` / あと${left}試合` : "";
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] border whitespace-nowrap ${info.className}`}
      title={`調子: ${info.label}${leftHint}${player.fatigue != null && player.fatigue > 0 ? ` / 疲労 ${Math.round(player.fatigue)}` : ""}`}
    >
      {compact ? info.short : info.label}
    </span>
  );
};

const createInitialGameStats = (): GamePlayerStats => ({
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
  pitchWins: 0,
  pitchLosses: 0,
  pitchHolds: 0,
  pitchSaves: 0
});

const getPositionName = (index: number) => {
  const positions = ["二", "遊", "中", "一", "三", "左", "右", "捕", "指", "投"];
  return positions[index] || "野";
};

/** 守備番号順。2捕手 → 9右翼、指名打者は末尾 */
const FIELD_DEFENSE_ORDER = [7, 3, 0, 4, 1, 5, 2, 6, 8] as const;

const getDefenseNumberLabel = (posIdx: number) => {
  const labels: Record<number, string> = {
    7: "2番",
    3: "3番",
    0: "4番",
    4: "5番",
    1: "6番",
    5: "7番",
    2: "8番",
    6: "9番",
    8: "指名",
  };
  return labels[posIdx] ?? "野手";
};

const getDefenseShortLabel = (posIdx: number) => {
  const labels: Record<number, string> = {
    7: "捕手",
    3: "一塁",
    0: "二塁",
    4: "三塁",
    1: "遊撃",
    5: "左翼",
    2: "中堅",
    6: "右翼",
    8: "打者",
  };
  return labels[posIdx] ?? getFullPositionName(getPositionName(posIdx));
};

const getPositionIndexByName = (posName: string | undefined): number => {
  if (!posName) return 8; // デフォルトは指名打者 (8)
  const positions = ["二", "遊", "中", "一", "三", "左", "右", "捕", "指", "投"];
  const idx = positions.indexOf(posName);
  return idx !== -1 ? idx : 8;
};

const getPlayerCurrentPositionIndex = (player: Player | undefined, defaultIdx: number): number => {
  if (!player) return defaultIdx;
  if (player.currentPositionIndex !== undefined) {
    return player.currentPositionIndex;
  }
  if (player.position) {
    return getPositionIndexByName(player.position);
  }
  return defaultIdx;
};

const getPlayerByPositionIndex = (players: Player[], posIndex: number): Player => {
  const found = players.find((p, idx) => getPlayerCurrentPositionIndex(p, idx) === posIndex);
  if (found) return found;
  return players[posIndex] || players[0];
};

const updatePlayerInTeamByPositionIndex = (players: Player[], posIndex: number, updatedPlayer: Player): Player[] => {
  return players.map((p, idx) => {
    const currentPos = getPlayerCurrentPositionIndex(p, idx);
    if (currentPos === posIndex) {
      return updatedPlayer;
    }
    return p;
  });
};

const canPlayerPlayPosition = (player: Player, posIndex: number): boolean =>
  canPlayPosLogic(player, posIndex);

const getBattingAvg = (hits: number, atBats: number) => {
  if (atBats === 0) return ".000";
  const avg = hits / atBats;
  if (avg >= 1) return avg.toFixed(3);
  return avg.toFixed(3).substring(1); // formatted like baseball .300
};

/** 表示用投手役割（セットアッパーは中継ぎ扱い） */
const displayPitcherRole = (role?: string) => {
  if (!role) return "投手";
  if (role === "セットアッパー") return "中継ぎ";
  return role;
};

/** 中継ぎ系か（セットアッパー含む） */
const isRelieverRole = (role?: string) =>
  !role || role === "中継ぎ" || role === "セットアッパー";

const getInningsPitched = (outs: number) => {
  const innings = Math.floor(outs / 3);
  const fraction = outs % 3;
  if (fraction === 0) return `${innings}`;
  return `${innings} ${fraction}/3`;
};

const getERA = (runs: number, outs: number) => {
  if (outs === 0) return "0.00";
  const era = (runs * 27) / outs;
  return era.toFixed(2);
};

/** 自責点（エラー導入前の記録は失点＝自責として扱う） */
const getEarnedRuns = (s: { pitchRuns: number; pitchEarnedRuns?: number }) =>
  s.pitchEarnedRuns ?? s.pitchRuns ?? 0;

/** 名鑑表示用: 今季はロースター成績を基本に、スタメン側のほうが進んでいればそちらを使う */
const resolveCareerStats = (team: Team, player: Player, scope: "season" | "career" = "season"): PlayerStats => {
  const live = team.players.find((sp) => sp.id === player.id);
  const rosterStats = player.stats || createInitialStats();
  const liveStats = live?.stats;
  let season = rosterStats;
  if (liveStats) {
    const liveGames = liveStats.games || 0;
    const rosterGames = rosterStats.games || 0;
    const liveAbs = (liveStats.atBats || 0) + (liveStats.pitchOuts || 0);
    const rosterAbs = (rosterStats.atBats || 0) + (rosterStats.pitchOuts || 0);
    if (liveGames > rosterGames || (liveGames === rosterGames && liveAbs >= rosterAbs)) {
      season = liveStats;
    }
  }
  if (scope === "career") {
    return player.careerStats ? addStats(player.careerStats, season) : { ...createInitialStats(), ...season };
  }
  return season;
};

type RosterStatusFilter = "支配下" | "全員" | "一軍" | "二軍" | "育成" | "メジャー";

const matchesRosterStatusFilter = (player: Player, filter: RosterStatusFilter) => {
  const status = player.rosterStatus || "二軍";
  if (filter === "全員" || filter === "メジャー") return true;
  if (filter === "支配下") return status === "一軍" || status === "二軍";
  return status === filter;
};

const getERADifference = (stats: PlayerStats, gs: GamePlayerStats) => {
  const afterRuns = getEarnedRuns(stats);
  const afterOuts = stats.pitchOuts;
  const afterERAVal = afterOuts === 0 ? 0 : (afterRuns * 27) / afterOuts;

  const beforeRuns = Math.max(0, afterRuns - getEarnedRuns(gs));
  const beforeOuts = Math.max(0, afterOuts - (gs.pitchOuts || 0));
  const beforeERAVal = beforeOuts === 0 ? 0 : (beforeRuns * 27) / beforeOuts;

  const beforeStr = beforeOuts === 0 ? "---" : beforeERAVal.toFixed(2);
  const afterStr = afterERAVal.toFixed(2);
  const diffVal = afterERAVal - beforeERAVal;

  return {
    beforeERA: beforeStr,
    afterERA: afterStr,
    diff: diffVal,
    hasPriorStats: beforeOuts > 0
  };
};

interface BaseState {
  first: Player | null;
  second: Player | null;
  third: Player | null;
}

interface LogEntry {
  inning: string;
  batter: string;
  result: string;
  type: string;
  outs: number;
  base: string;
  score: string;
  batterNumInInning?: number;
  battingOrder?: number;
  runs?: number;
}

const getRandomName = () => {
  const surname = JAPANESE_SURNAMES[Math.floor(Math.random() * JAPANESE_SURNAMES.length)];
  const givenName = JAPANESE_GIVEN_NAMES[Math.floor(Math.random() * JAPANESE_GIVEN_NAMES.length)];
  return `${surname} ${givenName}`;
};

const noInitialFarmFlagKey = (teamId: string) => `baseball_no_initial_farm_v1_${teamId}`;

const readReservedCoachJerseys = (teamId: string): string[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`baseball_coaches_${teamId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((c: { jerseyNumber?: string | number }) => formatJerseyDisplay(c?.jerseyNumber))
      .filter((n: string) => n !== "—");
  } catch {
    return [];
  }
};

/** 背番号を整える。新規は慣習割当、既存は欠け・区分違い・重複だけ直す */
const ensureJerseyNumbers = (roster: Player[], force = false, reserved: Iterable<string> = []): Player[] => {
  if (force) return assignTraditionalJerseyNumbers(roster, reserved);
  return repairRosterJerseys(roster, reserved);
};

/** 開始時に入れていた育成を支配下（二軍）へ戻し、背番号だけ付け直す */
const promoteInitialFarmRoster = (roster: Player[], reserved: Iterable<string> = []): Player[] => {
  const promoted = roster.map((p) =>
    (p.rosterStatus || "二軍") === "育成"
      ? { ...p, rosterStatus: "二軍" as const, isBenchOut: false }
      : p,
  );
  return repairRosterJerseys(promoted, reserved);
};

const loadRoster = (teamName: string, forceFresh = false, pitcherRoleCounts?: { starter: number; setup: number; closer: number }): Player[] => {
  const STORAGE_KEY = `baseball_roster_${teamName}`;
  let roster: Player[] = [];

  const PLAN_COUNTS: { [key: string]: { count: number; isPitcher: boolean } } = {
    "投": { count: 26, isPitcher: true },
    "捕": { count: 5, isPitcher: false },
    "一": { count: 3, isPitcher: false },
    "二": { count: 3, isPitcher: false },
    "三": { count: 3, isPitcher: false },
    "遊": { count: 3, isPitcher: false },
    "外": { count: 11, isPitcher: false },
    "複": { count: 4, isPitcher: false },
  };

  const saved = (!forceFresh && typeof window !== 'undefined') ? localStorage.getItem(STORAGE_KEY) : null;
  let isFresh = forceFresh;
  
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // ドラフト・引退で人数が変わっても、保存済みの名簿を使う
      if (Array.isArray(parsed) && parsed.length >= 20) {
        roster = parsed.map((p: any, idx: number) => {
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
            gameStats: p.gameStats || createInitialGameStats()
          };
        });
      } else {
        isFresh = true;
      }
    } catch (e) {
      isFresh = true;
    }
  } else {
    isFresh = true;
  }

  // Clear legacy/old starters to ensure we fetch correctly from the newly populated non-stale roster
  if (isFresh && typeof window !== 'undefined') {
    localStorage.removeItem(`baseball_players_${teamName}`);
    roster = [];
  }

  // 各ポジションごとの現在人数を集計して、不足分を補充する
  const currentCounts: { [key: string]: number } = {
    "投": 0, "捕": 0, "一": 0, "二": 0, "三": 0, "遊": 0, "外": 0, "複": 0
  };
  roster.forEach(p => {
    let pos = p.position || (p.isPitcher ? "投" : "外");
    if (["左", "中", "右", "野", "指"].includes(pos)) {
      pos = "外";
    }
    if (currentCounts[pos] !== undefined) {
      currentCounts[pos]++;
    }
  });

    const extraPlayers: Player[] = [];
    Object.entries(PLAN_COUNTS).forEach(([pos, info]) => {
    const current = currentCounts[pos] || 0;
    const needed = isFresh ? info.count - current : 0;
    if (needed > 0) {
      for (let i = 0; i < needed; i++) {
        const isPitcher = info.isPitcher;
        extraPlayers.push({
          id: Math.random().toString(36).substring(2, 9),
          name: getRandomName(),
          isPitcher,
          position: pos,
          eligiblePositions: pos === "複" ? rollUtilityEligiblePositions() : undefined,
          contact: isPitcher 
            ? 5 + Math.floor(Math.random() * 11)
            : 20 + Math.floor(Math.random() * 40),
          power: isPitcher 
            ? 2 + Math.floor(Math.random() * 9)
            : 10 + Math.floor(Math.random() * 50),
          speed: isPitcher 
            ? 5 + Math.floor(Math.random() * 11)
            : 10 + Math.floor(Math.random() * 60),
          pitchVelo: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchControl: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchMovement: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          pitchStamina: isPitcher ? 30 + Math.floor(Math.random() * 50) : undefined,
          throws: Math.random() < 0.85 ? "右" : "左",
          bats: Math.random() < 0.65 ? "右" : "左",
          condition: 1 + Math.floor(Math.random() * 5),
          conditionGamesLeft: Math.random() < 0.5 ? 5 : 6,
          fatigue: 0,
          stats: createInitialStats(),
          gameStats: createInitialGameStats()
        });
      }
    }
  });

  if (extraPlayers.length > 0) {
    roster = [...roster, ...extraPlayers];
  }

  // 投手陣の役割: 先発 / 中継ぎ / 抑え（旧セットアッパー枠も中継ぎ）
    const roleCounts = pitcherRoleCounts || { starter: 6, setup: 2, closer: 1 };
    let pitcherCount = 0;
    roster = roster.map(p => {
      if (p.isPitcher || p.position === "投") {
        pitcherCount++;
        let role = "中継ぎ";
        if (pitcherCount <= roleCounts.starter) {
          role = "先発";
        } else if (pitcherCount <= roleCounts.starter + roleCounts.setup) {
        role = "中継ぎ"; // 旧セットアッパー枠
        } else if (pitcherCount <= roleCounts.starter + roleCounts.setup + roleCounts.closer) {
          role = "抑え";
        } else {
          role = "中継ぎ";
        }
      const existing = p.pitcherRole === "セットアッパー" ? "中継ぎ" : p.pitcherRole;
      return { ...p, pitcherRole: existing || role };
      }
      return p;
    });

  // 新規生成時: 役割に応じたスタミナ（先発は高め）＋調子ランダム＋複の守備適性
  if (isFresh) {
    roster = roster.map((p) => {
      if (p.position === "複" && (!p.eligiblePositions || p.eligiblePositions.length === 0)) {
        p = { ...p, eligiblePositions: rollUtilityEligiblePositions() };
      }
      if (!(p.isPitcher || p.position === "投")) {
        return { ...p, condition: p.condition ?? 1 + Math.floor(Math.random() * 5), conditionGamesLeft: p.conditionGamesLeft ?? (Math.random() < 0.5 ? 5 : 6) };
      }
      const role = p.pitcherRole || "中継ぎ";
      let pitchStamina = p.pitchStamina ?? 50;
      if (role === "先発") pitchStamina = 62 + Math.floor(Math.random() * 33); // 62-94
      else if (role === "抑え") pitchStamina = 22 + Math.floor(Math.random() * 28);
      else pitchStamina = 30 + Math.floor(Math.random() * 38); // 中継ぎ
      return {
        ...p,
        pitchStamina,
        condition: 1 + Math.floor(Math.random() * 5),
        conditionGamesLeft: Math.random() < 0.5 ? 5 : 6,
      };
    });
        } else {
    roster = roster.map((p) => {
      let next = p;
      if (p.position === "複" && (!p.eligiblePositions || p.eligiblePositions.length === 0)) {
        next = { ...next, eligiblePositions: rollUtilityEligiblePositions() };
      }
      if (next.pitcherRole === "セットアッパー") {
        next = { ...next, pitcherRole: "中継ぎ" };
      }
      return next;
    });
  }

  // 外国人選手（9名）: 新規生成時、または外国人導入前のセーブを初めて読み込んだとき
  const FOREIGN_FLAG_KEY = `baseball_foreign_ready_${teamName}`;
  const foreignReady =
    !isFresh && typeof window !== "undefined" && localStorage.getItem(FOREIGN_FLAG_KEY) === "1";
  if (!foreignReady && !roster.some((p) => p.isForeign)) {
    roster = assignForeignPlayers(roster, !isFresh);
  }

  // ロースターステータスの初期割り当て（捕/内野/外野/複と投手役割でバランス）
  roster = assignBalancedFirstTeamStatus(roster);
  roster = enforceForeignFirstTeam(roster);
  if (typeof window !== "undefined") localStorage.setItem(FOREIGN_FLAG_KEY, "1");
  const reservedJerseys = readReservedCoachJerseys(teamName);
  if (!isFresh && typeof window !== "undefined" && localStorage.getItem(noInitialFarmFlagKey(teamName)) !== "1") {
    roster = promoteInitialFarmRoster(roster, reservedJerseys);
  }
  roster = ensureJerseyNumbers(roster, isFresh, reservedJerseys);
  if (typeof window !== "undefined") localStorage.setItem(noInitialFarmFlagKey(teamName), "1");
  roster = roster.map(ensureConditionFields);
  roster = ensureUtilityEligibleOnRoster(roster);
  roster = assignPlayerProfiles(roster, isFresh ? Math.random : undefined);

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(roster));
  }
  return roster;
};

/** 進行中セーブの開始時育成を、一度だけ支配下へ戻す */
const migrateStoredTeamsWithoutInitialFarm = () => {
  if (typeof window === "undefined") return;
  for (const id of ALL_TEAM_IDS) {
    if (localStorage.getItem(noInitialFarmFlagKey(id)) === "1") continue;
    const roster = readStoredRoster(id);
    if (!roster.length) {
      localStorage.setItem(noInitialFarmFlagKey(id), "1");
      continue;
    }
    const next = promoteInitialFarmRoster(roster, readReservedCoachJerseys(id));
    writeStoredRoster(id, next);
    const players = readStoredPlayers(id);
    if (players.length) {
      writeStoredPlayers(
        id,
        players.map((p) => {
          const found = next.find((r) => r.id === p.id);
          return found
            ? { ...p, jerseyNumber: found.jerseyNumber, rosterStatus: found.rosterStatus, isBenchOut: found.isBenchOut }
            : p;
        }),
      );
    }
    localStorage.setItem(noInitialFarmFlagKey(id), "1");
  }
};

const coachesStorageKey = (sym: string) => `baseball_coaches_${sym}`;

/** 保存済みのコーチ陣を読む。なければ（または足りない役職は）新しく作って保存する */
const loadCoaches = (sym: string, roster: Player[]): Coach[] => {
  let saved: Coach[] = [];
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(coachesStorageKey(sym)) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) saved = parsed.filter((c) => c && COACH_ROLES.some((r) => r.role === c.role));
  } catch (e) {
    console.error(`Failed to load coaches for team ${sym}`, e);
  }
  const used = new Set<string>([
    ...roster.map((p) => formatJerseyDisplay(p.jerseyNumber)),
    ...saved.map((c) => c.jerseyNumber),
  ]);
  const names = [...roster.map((p) => p.name), ...saved.map((c) => c.name)];
  const missing = COACH_ROLES.filter((r) => !saved.some((c) => c.role === r.role));
  if (missing.length === 0) return saved;
  const staff = [...saved, ...missing.map(({ role }) => {
    const coach = generateCoach(role, used, names);
    names.push(coach.name);
    return coach;
  })].sort((a, b) => COACH_ROLES.findIndex((r) => r.role === a.role) - COACH_ROLES.findIndex((r) => r.role === b.role));
  if (typeof window !== "undefined") localStorage.setItem(coachesStorageKey(sym), JSON.stringify(staff));
  return staff;
};

const loadStarters = (teamName: string, roster: Player[]): Player[] => {
  const STORAGE_KEY = `baseball_players_${teamName}`;
  const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && (parsed.length === 9 || parsed.length === 10)) {
        let loaded = [...parsed];
        if (loaded.length === 9) {
          const activeIds = new Set(loaded.map(p => p.id));
          const pFound = roster.find(p => (p.isPitcher || p.position === "投") && !activeIds.has(p.id)) || roster.find(p => p.isPitcher || p.position === "投");
          if (pFound) {
            loaded.push(pFound);
          } else {
            loaded.push(roster[0]);
          }
        }
        return loaded.map((savedPlayer: any, idx: number) => {
          const found = roster.find(p => p.id === savedPlayer.id) || roster.find(p => p.name === savedPlayer.name);
          if (found) {
            return {
              ...found,
              currentPositionIndex: savedPlayer.currentPositionIndex ?? found.currentPositionIndex,
              gameStats: savedPlayer.gameStats || createInitialGameStats()
            };
          }
          return {
            ...savedPlayer,
            id: savedPlayer.id || Math.random().toString(36).substring(2, 9),
            stats: savedPlayer.stats || createInitialStats(),
            gameStats: savedPlayer.gameStats || createInitialGameStats()
          };
        });
      }
    } catch (e) {
      console.error(`Failed to load starters for team ${teamName}`, e);
    }
  }

  // 一軍を優先し、能力スコアが高い選手から守備位置をアサイン
  const sortedRoster = [...roster].sort((a, b) => {
    const firstA = a.rosterStatus === "一軍" ? 1 : 0;
    const firstB = b.rosterStatus === "一軍" ? 1 : 0;
    if (firstB !== firstA) return firstB - firstA;
    const scoreA = (a.contact || 0) + (a.power || 0) + (a.speed || 0);
    const scoreB = (b.contact || 0) + (b.power || 0) + (b.speed || 0);
    return scoreB - scoreA;
  });

  // 初期時はロースターから、1〜10番（二, 遊, 中, 一, 三, 左, 右, 捕, 指, 投）のポジションに合致する選手をマッピング
  const idealPositions = ["二", "遊", "中", "一", "三", "左", "右", "捕", "指", "投"];
  let starters: Player[] = [];
  const selectedIds = new Set<string>();

  idealPositions.forEach((pos, posIdx) => {
    let found = sortedRoster.find(p => {
      if (selectedIds.has(p.id)) return false;
      return canPlayerPlayPosition(p, posIdx);
    });

    if (!found) {
      if (pos === "投") {
        found = sortedRoster.find(p => (p.isPitcher || p.position === "投") && !selectedIds.has(p.id));
      } else {
        found = sortedRoster.find(p => !p.isPitcher && p.position !== "投" && !selectedIds.has(p.id));
      }
    }
    if (!found) {
      found = sortedRoster.find(p => !selectedIds.has(p.id));
    }
    if (found) {
      selectedIds.add(found.id);
      starters.push({
        ...found,
        currentPositionIndex: posIdx
      });
    }
  });

  while (starters.length < 10) {
    const fallback = sortedRoster.find(p => !selectedIds.has(p.id)) || sortedRoster[Math.floor(Math.random() * sortedRoster.length)];
    if (fallback) {
      selectedIds.add(fallback.id);
      starters.push({
        ...fallback,
        currentPositionIndex: starters.length
      });
    }
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(starters));
  }
  return starters;
};

export default function App() {
  // --- Game State ---
  const [inning, setInning] = useState(1);
  const [isTop, setIsTop] = useState(true);
  const [outs, setOuts] = useState(0);
  const [bases, setBases] = useState<BaseState>({ first: null, second: null, third: null });
  const [season, setSeason] = useState<SeasonState | null>(() => loadSeasonState());
  const [matchAwayId, setMatchAwayId] = useState<TeamId | null>(null);
  const [matchHomeId, setMatchHomeId] = useState<TeamId | null>(null);
  const [matchGameId, setMatchGameId] = useState<string | null>(null);
  const [dayAdvanceNotices, setDayAdvanceNotices] = useState<string[]>([]);
  const [teamRenameDraft, setTeamRenameDraft] = useState("");
  const [teamRenameError, setTeamRenameError] = useState<string | null>(null);

  const [teamA, setTeamA] = useState<Team>(() => placeholderTeam("先攻"));
  const [teamB, setTeamB] = useState<Team>(() => placeholderTeam("後攻"));
  /** 各試合スロットの監督・コーチ陣（A=先攻=ビジター, B=後攻=ホーム） */
  const [coaches, setCoaches] = useState<{ A: Coach[]; B: Coach[] }>(() => ({ A: [], B: [] }));
  const coachMods = useMemo(
    () => ({ A: getCoachingModifiers(coaches.A), B: getCoachingModifiers(coaches.B) }),
    [coaches],
  );
  const saveCoaches = (sym: 'A' | 'B', list: Coach[]) => {
    setCoaches((prev) => ({ ...prev, [sym]: list }));
    const teamId = sym === "A" ? matchAwayId : matchHomeId;
    if (teamId) localStorage.setItem(coachesStorageKey(teamId), JSON.stringify(list));
    else localStorage.setItem(coachesStorageKey(sym), JSON.stringify(list));
  };
  const [gameOver, setGameOver] = useState(false);
  /** 手動試合が雨天コールドで終わった場合 */
  const [rainCalledGame, setRainCalledGame] = useState<{ inning: number } | null>(null);
  const [info, setInfo] = useState("開始前");
  const [detailLog, setDetailLog] = useState<LogEntry[]>([]);
  const [isAuto, setIsAuto] = useState(false);
  const [isFastForwarding, setIsFastForwarding] = useState(false);
  /** スキップ中にチャンス／ピンチで止める。全自動スキップでは false */
  const [skipStopsOnChance, setSkipStopsOnChance] = useState(false);
  const autoTimerRef = useRef<number | null>(null);
  /** 自動進行を始めた時点ですでにチャンス／ピンチなら、その場面は最後まで自動で進める */
  const skipThroughCurrentChanceRef = useRef(false);
  const controlModeA: "manual" | "auto" =
    season && matchAwayId && season.userTeamId === matchAwayId ? "manual" : "auto";
  const controlModeB: "manual" | "auto" =
    season && matchHomeId && season.userTeamId === matchHomeId ? "manual" : "auto";
  /** 自軍オフ日や試合未ロード時はライブ進行させない（両軍auto判定の誤作動防止） */
  const hasLiveMatchSlot = !!(matchGameId && matchAwayId && matchHomeId);
  const isPlaceholderMatch =
    teamA.name === "試合なし" ||
    teamB.name === "試合なし" ||
    teamA.name === "—" ||
    teamB.name === "—" ||
    teamA.players.some((p) => p.id.startsWith("placeholder-")) ||
    teamB.players.some((p) => p.id.startsWith("placeholder-"));
  const canManageTeamSlot = (teamSym: "A" | "B"): boolean => {
    if (!season) return true;
    const id = teamSym === "A" ? matchAwayId : matchHomeId;
    return !!id && id === season.userTeamId;
  };
  const assertCanManageTeam = (teamSym: "A" | "B"): boolean => {
    if (canManageTeamSlot(teamSym)) return true;
    setInfo("他球団の選手・監督・コーチは変更できません（閲覧のみ）");
    return false;
  };
  const userSlotSym: "A" | "B" | null =
    season && matchAwayId && season.userTeamId === matchAwayId
      ? "A"
      : season && matchHomeId && season.userTeamId === matchHomeId
        ? "B"
        : null;
  const [substitutionTarget, setSubstitutionTarget] = useState<{ team: 'A' | 'B'; activeIndex: number } | null>(null);
  const [activeStatsTab, setActiveStatsTab] = useState<"A" | "B">("A");
  const [jerseyEditError, setJerseyEditError] = useState<{ playerId: string; message: string } | null>(null);
  /** 背番号を表から選ぶ画面の対象選手 */
  const [jerseyPicker, setJerseyPicker] = useState<{ teamSym: "A" | "B"; playerId: string } | null>(null);
  /** 背番号の表で交換相手として選んだ番号（確認待ち） */
  const [jerseySwapValue, setJerseySwapValue] = useState<string | null>(null);
  /** 名前を変更する選手（または coachId があればコーチ）と入力中の名前 */
  const [renameTarget, setRenameTarget] = useState<{ teamSym: "A" | "B"; playerId: string; coachId?: string; draft: string; error: string | null } | null>(null);
  /** 背番号を選ぶ対象のコーチ */
  const [coachJerseyPicker, setCoachJerseyPicker] = useState<{ teamSym: "A" | "B"; coachId: string; error: string | null } | null>(null);
  /** 決定ボタンで確定する確認画面（取り消しにくい操作の前に出す） */
  const [confirmDialog, setConfirmDialog] = useState<{ title: string; lines: string[]; confirmLabel: string; onConfirm: () => void } | null>(null);
  /** 選手から就任させる役職（選手一覧を表示中） */
  const [appointRole, setAppointRole] = useState<{ teamSym: "A" | "B"; role: CoachRole; error: string | null } | null>(null);
  const [activeStrategyA, setActiveStrategyA] = useState<"ability" | "longTermAvg" | "todayHits" | null>(null);
  const [activeStrategyB, setActiveStrategyB] = useState<"ability" | "longTermAvg" | "todayHits" | null>(null);
  const [offensiveStrategy, setOffensiveStrategy] = useState<'normal' | 'bunt' | 'hitAndRun' | 'squeeze'>('normal');
  const [pitchingStrategy, setPitchingStrategy] = useState<PitchingStrategy>('normal');
  const [swappingSourceIdx, setSwappingSourceIdx] = useState<number | null>(null);
  const [isInningInterval, setIsInningInterval] = useState<boolean>(false);
  const [pendingInningState, setPendingInningState] = useState<{ inning: number; isTop: boolean } | null>(null);
  
  const [activeTab, setActiveTab] = useState<"home" | "game" | "team" | "clubs" | "calendar" | "standings" | "postseason" | "records" | "offseason" | "trade">("home");
  const [statsScope, setStatsScope] = useState<"season" | "career">("season");
  const [faWantIds, setFaWantIds] = useState<string[]>([]);
  const matchOfficialRef = useRef(true);
  const matchStatsSnapRef = useRef<Record<string, PlayerStats>>({});
  const [activeTeamSubTab, setActiveTeamSubTab] = useState<"order-batters" | "order-pitchers" | "roster-management" | "stats-batters" | "stats-pitchers" | "coaches">("order-batters");
  const [rosterBenchFilter, setRosterBenchFilter] = useState<"all" | "pitcher" | "catcher" | "infield" | "outfield" | "utility">("all");
  const [statsRosterFilter, setStatsRosterFilter] = useState<RosterStatusFilter>("支配下");
  const [showGameReport, setShowGameReport] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(() => !loadSeasonState());
  const [helpMode, setHelpMode] = useState<HelpMode>("brief");
  const [helpIntro, setHelpIntro] = useState(() => !loadSeasonState());
  const [confirmSettingsFresh, setConfirmSettingsFresh] = useState(false);
  const [pitcherRoleCounts, setPitcherRoleCounts] = useState<{ starter: number; setup: number; closer: number }>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem("pitcherRoleCounts") : null;
    if (saved) { try { return JSON.parse(saved); } catch {} }
    return { starter: 6, setup: 2, closer: 1 };
  });
  const [gameVenue, setGameVenue] = useState(() => pickVenue());
  const [gameStartedAt] = useState(() => new Date());
  const [matchHistory, setMatchHistory] = useState<GameHistoryEntry[]>(() => loadMatchHistory());
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  /** 試合履歴／他カードの打席経過を開いているエントリ */
  const [historyDetailId, setHistoryDetailId] = useState<string | null>(null);
  const [historyDetailTab, setHistoryDetailTab] = useState<"log" | "scoring" | "box" | "highlights">("log");
  const [scheduleLogGameId, setScheduleLogGameId] = useState<string | null>(null);
  /** 各球団タブ：閲覧中の球団（編集不可） */
  const [browseTeamId, setBrowseTeamId] = useState<TeamId | null>(null);
  const [browseRosterFilter, setBrowseRosterFilter] = useState<"一軍" | "二軍" | "育成" | "すべて">("一軍");
  /** チーム画面の名鑑で表示する球団（全市合スロット以外の球団も可） */
  const [catalogTeamId, setCatalogTeamId] = useState<TeamId | null>(null);
  /** 日程スキップ量（試合日数） */
  const [skipAmount, setSkipAmount] = useState<1 | 7 | 30>(1);
  /** 自軍カレンダーで表示中の月（YYYY-MM） */
  const [calendarMonthKey, setCalendarMonthKey] = useState<string | null>(null);
  /** カレンダーで選択中の日付（YYYY-MM-DD） */
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string | null>(null);
  const [isSkippingDays, setIsSkippingDays] = useState(false);

  /** 名鑑表示用：選択球団のロスターを localStorage から読む（試合スロット外の球団も可） */
  const resolveCatalogTeam = (id: TeamId | null): Team | null => {
    if (!id || !season) return null;
    const roster = ensureUtilityEligibleOnRoster(readStoredRoster(id));
    let players = readStoredPlayers(id);
    if (players.length < 10 && roster.length > 0) {
      players = roster.filter((p) => (p.rosterStatus || "二軍") === "一軍").slice(0, 10);
      while (players.length < 10) players.push(roster[players.length % roster.length]);
    }
    return {
      name: getTeamName(season, id),
      score: 0,
      hits: 0,
      inningScores: Array(12).fill(0),
      batterIndex: 0,
      players: players.length
        ? players
        : Array.from({ length: 10 }, (_, i) => ({
            id: `empty-${id}-${i}`,
            name: "未設定",
            contact: 0,
            power: 0,
            speed: 0,
            position: i === 9 ? "投" : "野",
            isPitcher: i === 9,
            rosterStatus: "一軍" as const,
            stats: {
              games: 0, atBats: 0, hits: 0, doubles: 0, triples: 0, homeRuns: 0, rbis: 0,
              steals: 0, stealAttempts: 0, outs: 0, pitchOuts: 0, pitchHits: 0, pitchHrs: 0, pitchRuns: 0,
            },
          })),
      roster,
    };
  };
  const displayStatsTeam: Team = (() => {
    if (catalogTeamId) {
      const t = resolveCatalogTeam(catalogTeamId);
      if (t) return t;
    }
    return activeStatsTab === "A" ? teamA : teamB;
  })();
  const displayStatsTeamId: TeamId | null =
    catalogTeamId ??
    (activeStatsTab === "A" ? matchAwayId : matchHomeId) ??
    season?.userTeamId ??
    null;
  const displayStatsIsEditable =
    !!season && !!displayStatsTeamId && displayStatsTeamId === season.userTeamId;

  const starterPitcherRef = useRef<{ A: string; B: string }>({ A: '', B: '' });
  /** 現在の半イニングで、エラーがなければアウトだった数（自責点の判定用） */
  const inningErrorOutsRef = useRef<{ key: string; count: number }>({ key: '', count: 0 });
  const halfInningKey = `${inning}-${isTop ? 'T' : 'B'}`;
  const getInningErrorOuts = () =>
    inningErrorOutsRef.current.key === halfInningKey ? inningErrorOutsRef.current.count : 0;
  /** 実況用: 半イニングの流れ・連続三振・チームの出塁数 */
  const halfInningFlowRef = useRef<HalfInningFlow>(emptyHalfInningFlow(''));
  const strikeoutStreakRef = useRef<{ pitcherId: string; streak: number }>({ pitcherId: '', streak: 0 });
  const gameReachedRef = useRef<{ A: number; B: number }>({ A: 0, B: 0 });
  /** 交代でベンチに下がった選手（再出場不可）と、CPU の代打・代走の使用数 */
  const exitedPlayersRef = useRef<{ A: string[]; B: string[] }>({ A: [], B: [] });
  /** 試合の途中から出場した選手 */
  const enteredPlayersRef = useRef<{ A: string[]; B: string[] }>({ A: [], B: [] });
  /** 勝ち・負け・セーブ・ホールドの判定用：各チームの登板の記録（登板順） */
  const pitcherAppearancesRef = useRef<{ A: TrackedAppearance[]; B: TrackedAppearance[] }>({ A: [], B: [] });
  /** 最後に勝ち越した場面（勝ち越したチームの投手と、許した投手） */
  const goAheadRef = useRef<{ leader: 'A' | 'B' | null; winPitcherId: string | null; lossPitcherId: string | null }>({
    leader: null,
    winPitcherId: null,
    lossPitcherId: null,
  });
  /** 守備側の投手の登板を記録する（投手が代わったら前の投手の降板時のリードを残す） */
  const recordPitcherAppearance = (sym: 'A' | 'B', pitcherId: string, lead: number) => {
    const apps = pitcherAppearancesRef.current[sym];
    const last = apps[apps.length - 1];
    if (last?.id === pitcherId) return;
    if (last && last.exitLead === null) last.exitLead = lead;
    apps.push({ id: pitcherId, isStarter: apps.length === 0, entryLead: lead, exitLead: null });
  };
  /** 得点でリードが入れ替わったら、勝ち越したチームの投手と許した投手を覚える */
  const trackLeadChange = (prevA: number, prevB: number, nextA: number, nextB: number, fieldingPitcherId: string) => {
    const before = Math.sign(prevA - prevB);
    const after = Math.sign(nextA - nextB);
    if (after === before) return;
    if (after === 0) {
      goAheadRef.current = { leader: null, winPitcherId: null, lossPitcherId: null };
      return;
    }
    const leader: 'A' | 'B' = after > 0 ? 'A' : 'B';
    const leaderPitcher = (leader === 'A' ? teamA : teamB).players[9]?.id ?? null;
    goAheadRef.current = { leader, winPitcherId: leaderPitcher, lossPitcherId: fieldingPitcherId };
  };
  const cpuBenchUsageRef = useRef<{ A: { pinchHit: number; pinchRun: number }; B: { pinchHit: number; pinchRun: number } }>({
    A: { pinchHit: 0, pinchRun: 0 },
    B: { pinchHit: 0, pinchRun: 0 },
  });
  /** 同じ場面で CPU 交代を繰り返さないための判定済みキー */
  const cpuDecidedKeysRef = useRef<Set<string>>(new Set());
  /** この試合の選手交代（試合成績に途中交代・途中出場の選手を並べるため） */
  const [substitutionLog, setSubstitutionLog] = useState<{ A: SubstitutionRecord[]; B: SubstitutionRecord[] }>({ A: [], B: [] });
  const resetGameCommentary = () => {
    halfInningFlowRef.current = emptyHalfInningFlow('');
    strikeoutStreakRef.current = { pitcherId: '', streak: 0 };
    gameReachedRef.current = { A: 0, B: 0 };
    exitedPlayersRef.current = { A: [], B: [] };
    enteredPlayersRef.current = { A: [], B: [] };
    pitcherAppearancesRef.current = { A: [], B: [] };
    goAheadRef.current = { leader: null, winPitcherId: null, lossPitcherId: null };
    cpuBenchUsageRef.current = { A: { pinchHit: 0, pinchRun: 0 }, B: { pinchHit: 0, pinchRun: 0 } };
    cpuDecidedKeysRef.current = new Set();
    setSubstitutionLog({ A: [], B: [] });
  };

  /** 指定チームがこの半イニングに出した代打・代走 */
  const getPinchSubstitutions = (sym: 'A' | 'B') =>
    substitutionLog[sym].filter((s) => s.halfInning === halfInningKey && (s.label === '打' || s.label === '走'));
  /** 攻撃中に代打・代走を出したチームが守備に就くときだけ、イニング間に守備配置を表示する */
  const needsDefenseReview = () => getPinchSubstitutions(isTop ? 'A' : 'B').length > 0;

  /** 守備適性のない位置に就いている選手か。この回に代打・代走で入ったばかりの選手は守備に就く前なので除く */
  const isOutOfPosition = (sym: 'A' | 'B', p: Player | null | undefined, slotIdx: number) => {
    if (!p || slotIdx === 9) return false;
    if (getPinchSubstitutions(sym).some((s) => s.inId === p.id)) return false;
    return !canPlayerPlayPosition(p, getPlayerCurrentPositionIndex(p, slotIdx));
  };
  /** 試合に出ている選手の巧打・長打・走力に掛ける倍率（適性のない位置なら半減） */
  const getAbilityMult = (sym: 'A' | 'B', p: Player | null | undefined) => {
    if (!p) return 1;
    const players = (sym === 'A' ? teamA : teamB).players;
    const idx = players.findIndex((x) => x.id === p.id);
    return idx >= 0 && isOutOfPosition(sym, players[idx], idx) ? OUT_OF_POSITION_ABILITY_MULT : 1;
  };
  /** 走者の試合中の走力（適性のない位置なら半減）。盗塁判定用で、プレースタイル補正は掛けない */
  const effSpeed = (sym: 'A' | 'B', runner: Player | null | undefined) =>
    runner ? (runner.speed || 0) * getAbilityMult(sym, runner) * coachMods[sym].runningMult : 0;
  /** 進塁用の走力。走塁型だけ小さく上げる */
  const advanceSpeed = (sym: 'A' | 'B', runner: Player | null | undefined) =>
    runner ? effSpeed(sym, runner) * getPlayStyleAbilityMult(runner, "speed") : 0;
  /** 守備側で適性のない位置に就いている野手の数（指名打者は除く） */
  const countOutOfPositionFielders = (sym: 'A' | 'B') => {
    const players = (sym === 'A' ? teamA : teamB).players;
    return players.filter((p, idx) => getPlayerCurrentPositionIndex(p, idx) !== 8 && isOutOfPosition(sym, p, idx)).length;
  };

  /** 打順枠（投手は 9）に出場した選手を出場順に返す。交代で退いた選手は交代時点の成績 */
  const getSlotParticipants = (team: Team, sym: 'A' | 'B', slot: number) => {
    const current = team.players[slot];
    const subs = substitutionLog[sym].filter((s) => s.slot === slot);
    const findPlayer = (id: string) => team.players.find((p) => p.id === id) ?? team.roster.find((p) => p.id === id);
    if (subs.length === 0) {
      return [{ player: current, posLabel: getPositionName(getPlayerCurrentPositionIndex(current, slot)), isSub: false }];
    }
    const first = findPlayer(subs[0].outId);
    const list = first ? [{ player: first, posLabel: getPositionName(subs[0].posIndex), isSub: false }] : [];
    subs.forEach((s, i) => {
      const p = findPlayer(s.inId);
      if (!p) return;
      const isLast = i === subs.length - 1;
      const pos = isLast && slot !== 9 ? getPositionName(getPlayerCurrentPositionIndex(current, slot)) : '';
      const prefix = s.label === '守' ? '' : s.label;
      list.push({ player: p, posLabel: slot === 9 ? '投' : `${prefix}${pos}` || s.label, isSub: true });
    });
    return list;
  };


  useEffect(() => {
    starterPitcherRef.current = {
      A: teamA.players[9]?.id || '',
      B: teamB.players[9]?.id || '',
    };
  }, []);

  const slotTeamId = (teamSym: "A" | "B") => (teamSym === "A" ? matchAwayId : matchHomeId) || teamSym;

  const writePlayersSlot = (teamSym: "A" | "B", players: Player[]) => {
    localStorage.setItem(`baseball_players_${slotTeamId(teamSym)}`, JSON.stringify(players));
  };
  const writeRosterSlot = (teamSym: "A" | "B", roster: Player[]) => {
    localStorage.setItem(`baseball_roster_${slotTeamId(teamSym)}`, JSON.stringify(roster));
  };

  const persistSlot = (teamSym: "A" | "B", players: Player[], roster: Player[]) => {
    writePlayersSlot(teamSym, players);
    writeRosterSlot(teamSym, roster);
  };

  // チームのスタメンとロースターの双方向保存＆同期
  const saveTeamState = (teamSym: "A" | "B", nextPlayers: Player[], nextRoster?: Player[]) => {
    if (teamSym === "A") {
      setTeamA(prev => {
        const rosterToUse = nextRoster || prev.roster;
        const updatedRoster = rosterToUse.map(rp => {
          const starter = nextPlayers.find(sp => sp.id === rp.id);
          return starter
            ? {
                ...rp,
                ...ensureConditionFields(starter),
                name: starter.name,
                stats: { ...starter.stats },
                gameStats: starter.gameStats ? { ...starter.gameStats } : rp.gameStats,
              }
            : ensureConditionFields(rp);
        });
        persistSlot("A", nextPlayers, updatedRoster);
        return { ...prev, players: nextPlayers, roster: updatedRoster };
      });
    } else {
      setTeamB(prev => {
        const rosterToUse = nextRoster || prev.roster;
        const updatedRoster = rosterToUse.map(rp => {
          const starter = nextPlayers.find(sp => sp.id === rp.id);
          return starter
            ? {
                ...rp,
                ...ensureConditionFields(starter),
                name: starter.name,
                stats: { ...starter.stats },
                gameStats: starter.gameStats ? { ...starter.gameStats } : rp.gameStats,
              }
            : ensureConditionFields(rp);
        });
        persistSlot("B", nextPlayers, updatedRoster);
        return { ...prev, players: nextPlayers, roster: updatedRoster };
      });
    }
  };

  /** 球団IDのロスター／スタメン／コーチを試合スロット（A=ビジター, B=ホーム）に載せる */
  const loadMatchSlots = (awayId: TeamId, homeId: TeamId, gameId: string, s: SeasonState) => {
    const awayRoster = ensureUtilityEligibleOnRoster(readStoredRoster(awayId));
    const homeRoster = ensureUtilityEligibleOnRoster(readStoredRoster(homeId));
    let awayPlayers = readStoredPlayers(awayId).map(ensureUtilityEligibleOnPlayer);
    let homePlayers = readStoredPlayers(homeId).map(ensureUtilityEligibleOnPlayer);
    if (awayPlayers.length < 10) awayPlayers = loadStarters(awayId, awayRoster).map(ensureUtilityEligibleOnPlayer);
    if (homePlayers.length < 10) homePlayers = loadStarters(homeId, homeRoster).map(ensureUtilityEligibleOnPlayer);
    const awayCoaches = loadCoaches(awayId, awayRoster);
    const homeCoaches = loadCoaches(homeId, homeRoster);
    setMatchAwayId(awayId);
    setMatchHomeId(homeId);
    setMatchGameId(gameId);
    setTeamA({
      name: getTeamName(s, awayId),
      score: 0,
      hits: 0,
      inningScores: Array(12).fill(0),
      batterIndex: 0,
      players: awayPlayers,
      roster: awayRoster,
    });
    setTeamB({
      name: getTeamName(s, homeId),
      score: 0,
      hits: 0,
      inningScores: Array(12).fill(0),
      batterIndex: 0,
      players: homePlayers,
      roster: homeRoster,
    });
    setCoaches({ A: awayCoaches, B: homeCoaches });
    starterPitcherRef.current = {
      A: awayPlayers[9]?.id || "",
      B: homePlayers[9]?.id || "",
    };
    setActiveStatsTab(s.userTeamId === awayId ? "A" : "B");
    const game = s.schedule.flatMap((d) => d.games).find((g) => g.id === gameId);
    matchOfficialRef.current = game?.stage !== "exhibition";
    const snap: Record<string, PlayerStats> = {};
    for (const p of [...awayRoster, ...homeRoster, ...awayPlayers, ...homePlayers]) {
      snap[p.id] = { ...(p.stats || createInitialStats()) };
    }
    matchStatsSnapRef.current = snap;
  };

  const readAllRosters = (): Record<TeamId, Player[]> =>
    Object.fromEntries(ALL_TEAM_IDS.map((id) => [id, readStoredRoster(id).map(ensureServiceYears)])) as Record<TeamId, Player[]>;

  const writeTeamRoster = (teamId: TeamId, roster: Player[]) => {
    writeStoredRoster(teamId, roster);
    const players = readStoredPlayers(teamId);
    const kept = players.filter((p) => roster.some((r) => r.id === p.id));
    if (kept.length >= 10) {
      writeStoredPlayers(
        teamId,
        kept.map((p) => {
          const r = roster.find((x) => x.id === p.id);
          return r ? { ...p, ...r, currentPositionIndex: p.currentPositionIndex } : p;
        }),
      );
    } else if (roster.length >= 10) {
      writeStoredPlayers(teamId, loadStarters(teamId, roster));
    }
  };

  const japanSeriesChamp = (s: SeasonState): TeamId | undefined => {
    const games = s.schedule.flatMap((d) => d.games.filter((g) => g.stage === "japan_series"));
    if (games.length === 0) return undefined;
    const wins = new Map<TeamId, number>();
    for (const g of games) {
      const r = s.gameResults?.[g.id];
      if (!r || r.homeScore === r.awayScore) continue;
      const winner = r.homeScore > r.awayScore ? g.homeId : g.awayId;
      wins.set(winner, (wins.get(winner) ?? 0) + 1);
    }
    return [...wins.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };

  const refreshRecords = (s: SeasonState, finalize: boolean) => {
    const rosters = readAllRosters();
    const leaders = computeAwardLeaders(rosters, s.standings);
    let book = mergeRecordMarks(loadRecordsBook(), currentRecordMarks(rosters, s.year));
    if (finalize) {
      book = appendSeasonHonor(book, {
        year: s.year,
        centralChamp: leagueFinalWinner(s.schedule, s.completedGameIds, s.gameResults ?? {}, "central") ?? undefined,
        pacificChamp: leagueFinalWinner(s.schedule, s.completedGameIds, s.gameResults ?? {}, "pacific") ?? undefined,
        japanChamp: japanSeriesChamp(s),
        interleagueChamp: rankInterleague(s.standings)[0]?.teamId,
        titles: leaders.map((row) => ({
          label: `${row.league === "central" ? "ペ" : "ア"} ${row.label}`,
          playerName: row.playerName,
          teamId: row.teamId,
          value: row.value,
          league: row.league,
        })),
        bestNine: computeBestNine(rosters).map((row) => ({
          league: row.league,
          slot: row.slot,
          playerName: row.playerName,
          teamId: row.teamId,
          value: row.value,
        })),
        rookies: computeRookieAwards(rosters, s.year).map((row) => ({
          league: row.league,
          playerName: row.playerName,
          teamId: row.teamId,
          value: row.value,
        })),
      });
    }
    saveRecordsBook(book);
    return { leaders, book };
  };

  const ensureOffseasonState = (s: SeasonState): SeasonState => {
    if (!isOffseason(s) || s.offseason) return s;
    refreshRecords(s, true);
    return { ...s, offseason: emptyOffseason() };
  };

  /** 全球団の1日進行（休養・登録・成長） */
  const advanceAllTeamsOneDay = (s: SeasonState, notices: string[]) => {
    for (const id of ALL_TEAM_IDS) {
      const name = getTeamName(s, id);
      const roster = readStoredRoster(id);
      if (!roster.length) continue;
      const teamCoaches = loadCoaches(id, roster);
      const rested = advanceRegistrationDay(advanceRestDay(roster.map(ensureConditionFields)));
      const injury = processInjuryDay(rested);
      notices.push(...injury.notices.map((n) => `${name}: ${n}`));
      const illness = processIllnessDay(injury.roster, FIRST_TEAM_MAX_SLOTS);
      notices.push(...illness.notices.map((n) => `${name}: ${n}`));
      // 今季あと何回日付が進むか（最終日前日の進行で残り1になる）
      const remainingDays = Math.max(1, s.schedule.length - s.currentDayIndex - 1);
      const growth = applyCoachingGrowth(illness.roster, teamCoaches, Math.random, remainingDays);
      notices.push(...growth.notices.map((n) => `${name}: ${n}`));
      writeStoredRoster(id, growth.roster);
      const players = readStoredPlayers(id);
      if (players.length) {
        const synced = players.map((p) => growth.roster.find((r) => r.id === p.id) || p);
        writeStoredPlayers(id, synced);
      }
    }
  };

  /** 指定日の未消化試合をすべて打席単位で瞬時消化（自軍戦も含められる） */
  const simAllPendingOnDay = (s: SeasonState, dayIndex: number, notices: string[], excludeUserTeam: boolean): SeasonState => {
    let next = s;
    const pending = pendingGamesOnDay(next, dayIndex, { excludeUserTeam });
    let savedAnyHistory = false;
    for (const g of pending) {
      const homeRoster = readStoredRoster(g.homeId);
      const awayRoster = readStoredRoster(g.awayId);
      const homePlayers = readStoredPlayers(g.homeId);
      const awayPlayers = readStoredPlayers(g.awayId);
      const day = next.schedule[dayIndex];
      const awayName = getTeamName(next, g.awayId);
      const homeName = getTeamName(next, g.homeId);
      const venue = getTeamVenue(next, g.homeId) || "球場";
      const result = simulateCpuGame({
        homeId: g.homeId,
        awayId: g.awayId,
        homeName,
        awayName,
        homeRoster,
        awayRoster,
        homePlayers,
        awayPlayers,
        homeMods: getCoachingModifiers(loadCoaches(g.homeId, homeRoster)),
        awayMods: getCoachingModifiers(loadCoaches(g.awayId, awayRoster)),
        weather: day ? weatherForScheduleDay(next.seed, day) : "晴れ",
        venue,
        officialStats: g.stage !== "exhibition",
      });
      const persistCpuSide = (teamId: TeamId, roster: Player[], players: Player[], starterId: string | null, nextRoster: Player[]) => {
        const played = nextRoster.length ? nextRoster : applyQuickSimPitcherWear(roster, starterId);
        const placed = placeInjuredPlayersOnList(played, FIRST_TEAM_MAX_SLOTS);
        notices.push(...placed.notices.map((n) => `${getTeamName(next, teamId)}: ${n}`));
        writeStoredRoster(teamId, placed.roster);
        if (players.length >= 10 && starterId) {
          const starter = placed.roster.find((p) => p.id === starterId) || roster.find((p) => p.id === starterId);
          if (starter) {
            const synced = [...players];
            synced[9] = { ...starter, currentPositionIndex: 9 };
            writeStoredPlayers(
              teamId,
              synced.map((p) => {
                const r = placed.roster.find((x) => x.id === p.id);
                return r ? { ...p, ...r, currentPositionIndex: p.currentPositionIndex } : p;
              }),
            );
          } else {
            writeStoredPlayers(
              teamId,
              players.map((p) => {
                const r = placed.roster.find((x) => x.id === p.id);
                return r ? { ...p, ...r, currentPositionIndex: p.currentPositionIndex } : p;
              }),
            );
          }
        }
      };
      persistCpuSide(g.homeId, homeRoster, homePlayers, result.homeStarterId, result.homeRoster);
      persistCpuSide(g.awayId, awayRoster, awayPlayers, result.awayStarterId, result.awayRoster);

      const dateForHistory = day?.date ? parseDateKey(normalizeDateKey(day.date)) : new Date();
      const historyEntry = createHistoryEntry(
        awayName,
        homeName,
        result.awayScore,
        result.homeScore,
        result.detailLog,
        result.venue,
        dateForHistory,
        {
          scheduleGameId: g.id,
          simulated: true,
          dateOverride: day?.date ? normalizeDateKey(day.date).replace(/-/g, "/") : undefined,
          boxScore: result.boxScore,
          inningScores: result.inningScores,
        },
      );
      saveMatchToHistory(historyEntry);
      savedAnyHistory = true;

      // 詳細ログは試合履歴側に保存（シーズンJSON肥大化を避ける）。gameResults には履歴IDとスコア表を残す
      next = recordResult(next, g.homeId, g.awayId, result.homeScore, result.awayScore, g.id, {
        rainCalled: result.rainCalled,
        calledAfterInning: result.calledAfterInning,
        inningScores: result.inningScores,
        historyId: historyEntry.id,
        simulated: true,
        venue: result.venue,
      });
      const isUserGame = g.homeId === next.userTeamId || g.awayId === next.userTeamId;
      const rainNote = result.rainCalled
        ? `【雨天コールド${result.calledAfterInning ?? "?"}回】`
        : "";
      notices.push(
        `${isUserGame ? "【自軍自動】" : "【他カード】"}${rainNote}${awayName} ${result.awayScore} - ${result.homeScore} ${homeName}`,
      );
    }
    if (savedAnyHistory) setMatchHistory(loadMatchHistory());
    return next;
  };


  /** 試合出場量から疲労ワークロードを組み立てる */
  const buildFormWorkloads = (players: Player[], roster: Player[]) => {
    const map = new Map<
      string,
      { playerId: string; pitchedOuts: number; isStarterPitcher: boolean; playedAsFielder: boolean }
    >();
    const consider = (p: Player) => {
      const gs = p.gameStats;
      if (!gs) return;
      const pitchedOuts = gs.pitchOuts || 0;
      const batAppeared =
        (gs.atBats || 0) + (gs.walks || 0) + (gs.hits || 0) + (gs.outs || 0) + (gs.steals || 0) > 0;
      if (pitchedOuts <= 0 && !batAppeared) return;
      const prev = map.get(p.id);
      map.set(p.id, {
        playerId: p.id,
        pitchedOuts: Math.max(prev?.pitchedOuts ?? 0, pitchedOuts),
        isStarterPitcher: prev?.isStarterPitcher || p.pitcherRole === "先発",
        playedAsFielder: prev?.playedAsFielder || batAppeared,
      });
    };
    players.forEach(consider);
    roster.forEach(consider);
    return [...map.values()];
  };

  // 自動編成ポリシーの実装
  const autoAssignStartersByPolicy = (teamSym: "A" | "B", policy: "contact" | "power" | "speed" | "total") => {
    const team = teamSym === "A" ? teamA : teamB;
    const roster = team.roster.filter(
      (p) => (p.rosterStatus || "二軍") === "一軍" && isGameDayEligible(p),
    );

    const sortedRoster = [...roster].sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;
      if (policy === "contact") {
        scoreA = a.contact || 0;
        scoreB = b.contact || 0;
      } else if (policy === "power") {
        scoreA = a.power || 0;
        scoreB = b.power || 0;
      } else if (policy === "speed") {
        scoreA = a.speed || 0;
        scoreB = b.speed || 0;
      } else {
        scoreA = (a.contact || 0) + (a.power || 0) + (a.speed || 0);
        scoreB = (b.contact || 0) + (b.power || 0) + (b.speed || 0);
      }
      if (scoreB === scoreA) {
        return ((b.contact || 0) + (b.power || 0) + (b.speed || 0)) - ((a.contact || 0) + (a.power || 0) + (a.speed || 0));
      }
      return scoreB - scoreA;
    });

    const idealPositions = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; // 二, 遊, 中, 一, 三, 左, 右, 捕, 指, 投
    let starters: Player[] = [];
    const selectedIds = new Set<string>();

    idealPositions.forEach((posIdx) => {
      let found = sortedRoster.find(p => {
        if (selectedIds.has(p.id)) return false;
        if (posIdx === 9) {
          // 本日先発は先発枠を優先
          return (p.pitcherRole === "先発" || !sortedRoster.some(x => x.pitcherRole === "先発" && !selectedIds.has(x.id)))
            && canPlayerPlayPosition(p, posIdx);
        }
        return canPlayerPlayPosition(p, posIdx);
      });

      if (!found) {
        if (posIdx === 9) {
          found = sortedRoster.find(p => (p.isPitcher || p.position === "投") && !selectedIds.has(p.id));
        } else {
          found = sortedRoster.find(p => !p.isPitcher && p.position !== "投" && !selectedIds.has(p.id));
        }
      }
      if (!found) {
        found = sortedRoster.find(p => !selectedIds.has(p.id));
      }
      if (found) {
        selectedIds.add(found.id);
        starters.push({
          ...found,
          currentPositionIndex: posIdx,
          gameStats: found.gameStats || createInitialGameStats()
        });
      }
    });

    while (starters.length < 10) {
      const fallback = sortedRoster.find(p => !selectedIds.has(p.id)) || team.roster[0];
      if (fallback) {
        selectedIds.add(fallback.id);
        starters.push({
          ...fallback,
          currentPositionIndex: starters.length,
          gameStats: fallback.gameStats || createInitialGameStats()
        });
      } else break;
    }

    // 守備配置で組んだあと、打順は打者9人だけ並べ替え（投手は常に index 9）
    const pitcher = starters.find((p) => p.currentPositionIndex === 9) || starters[starters.length - 1];
    const fielders = starters.filter((p) => p.id !== pitcher?.id).slice(0, 9);
    while (fielders.length < 9 && pitcher) {
      const extra = team.roster.find((p) => !selectedIds.has(p.id) && !p.isPitcher);
      if (!extra) break;
      selectedIds.add(extra.id);
      fielders.push({ ...extra, gameStats: extra.gameStats || createInitialGameStats() });
    }
    const nextPlayers = [...fielders.slice(0, 9), pitcher].filter(Boolean) as Player[];
    saveTeamState(teamSym, nextPlayers);
    return nextPlayers;
  };

  // ロースターの変更を保存し、スタメンにも名前や成績を逆マージ
  const saveRosterOnly = (teamSym: "A" | "B", nextRoster: Player[]) => {
    if (teamSym === "A") {
      setTeamA(prev => {
        const updatedPlayers = prev.players.map(p => {
          const found = nextRoster.find(rp => rp.id === p.id);
          return found ? { ...found, currentPositionIndex: p.currentPositionIndex, gameStats: p.gameStats || createInitialGameStats() } : p;
        });
        writePlayersSlot("A", updatedPlayers);
        writeRosterSlot("A", nextRoster);
        return { ...prev, players: updatedPlayers, roster: nextRoster };
      });
    } else {
      setTeamB(prev => {
        const updatedPlayers = prev.players.map(p => {
          const found = nextRoster.find(rp => rp.id === p.id);
          return found ? { ...found, currentPositionIndex: p.currentPositionIndex, gameStats: p.gameStats || createInitialGameStats() } : p;
        });
        writePlayersSlot("B", updatedPlayers);
        writeRosterSlot("B", nextRoster);
        return { ...prev, players: updatedPlayers, roster: nextRoster };
      });
    }
  };

  // 現在試合に出ているスタメン9名への、ロースターからの配置処理
  const handleAssignStarter = (teamSym: "A" | "B", starterIdx: number, rosterPlayerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const roster = team.roster;
    const selectedPlayer = roster.find(p => p.id === rosterPlayerId);
    if (!selectedPlayer) return;

    if (starterIdx === 9) {
      if ((selectedPlayer.rosterStatus || "二軍") !== "一軍") {
        setInfo("一軍の投手だけ先発にできます");
        return;
      }
      if (isInjured(selectedPlayer) || (selectedPlayer.illnessGamesLeft ?? 0) > 0) {
        setInfo(`${selectedPlayer.name}は出場できないため、先発にできません`);
        return;
      }
    }

    let nextStarters = [...team.players];
    const oldPlayer = nextStarters[starterIdx];

    // すでにスタメンに配置されている選手の場合
    const alreadyAtIdx = nextStarters.findIndex(p => p.id === rosterPlayerId);
    if (alreadyAtIdx !== -1) {
      // 相互入れ替えを実行
      const targetPosIdx = getPlayerCurrentPositionIndex(nextStarters[alreadyAtIdx], alreadyAtIdx);
      const originalPosIdx = oldPlayer ? getPlayerCurrentPositionIndex(oldPlayer, starterIdx) : starterIdx;

      nextStarters[alreadyAtIdx] = {
        ...oldPlayer,
        currentPositionIndex: targetPosIdx
      };

      nextStarters[starterIdx] = {
        ...selectedPlayer,
        currentPositionIndex: originalPosIdx,
        gameStats: selectedPlayer.gameStats || createInitialGameStats()
      };
    } else {
      const originalPosIdx = oldPlayer ? getPlayerCurrentPositionIndex(oldPlayer, starterIdx) : starterIdx;
      nextStarters[starterIdx] = {
        ...selectedPlayer,
        currentPositionIndex: originalPosIdx,
        gameStats: selectedPlayer.gameStats || createInitialGameStats()
      };
    }

    if (starterIdx === 9) {
      nextStarters[starterIdx] = { ...nextStarters[starterIdx], isBenchOut: false };
      const nextRoster = roster.map((p) => (p.id === rosterPlayerId ? { ...p, isBenchOut: false } : p));
      saveTeamState(teamSym, nextStarters, nextRoster);
      setInfo(`${team.name}の本日の先発を ${selectedPlayer.name} にしました`);
      return;
    }

    saveTeamState(teamSym, nextStarters);
  };

  /** 本日の先発候補。ローテの先発に、いま先発している投手がいれば加える */
  const listTodayStarterCandidates = (team: Team) => {
    const currentId = team.players[9]?.id;
    const pitchers = team.roster.filter(
      (p) => (p.rosterStatus || "二軍") === "一軍" && (p.isPitcher || p.position === "投"),
    );
    const rotation = pitchers
      .filter((p) => p.pitcherRole === "先発")
      .sort(
        (a, b) =>
          team.roster.findIndex((x) => x.id === a.id) - team.roster.findIndex((x) => x.id === b.id),
      );
    const extras = pitchers.filter((p) => p.id === currentId && p.pitcherRole !== "先発");
    return { rotation, candidates: [...rotation, ...extras], current: team.players[9] };
  };

  const starterChangeLocked = detailLog.length > 0 && !gameOver;

  const renderTodayStarterPicker = (teamSym: "A" | "B", compact = false) => {
    const team = teamSym === "A" ? teamA : teamB;
    const canEdit = canManageTeamSlot(teamSym) && !starterChangeLocked;
    const { rotation, candidates, current } = listTodayStarterCandidates(team);
    return (
      <div className={`rounded-lg border border-cyan-700/70 bg-cyan-950/35 ${compact ? "p-2" : "p-3"}`}>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <div className="text-cyan-200 font-black text-sm">本日の先発を選ぶ</div>
          {current && (
            <div className="text-[11px] text-white font-bold">
              いまの先発：#{formatJerseyDisplay(current.jerseyNumber)} {current.name}
              <span className="ml-1 text-cyan-300 font-normal">（{displayPitcherRole(current.pitcherRole)}）</span>
            </div>
          )}
        </div>
        <p className="text-[11px] text-cyan-100/80 mt-1 leading-relaxed">
          {starterChangeLocked
            ? "試合中は先発を変えられません。投手交代は試合画面の「投手交代」から行います。"
            : canManageTeamSlot(teamSym)
              ? "下の投手を押すと、この試合の先発が決まります。ベンチ外の投手を選ぶと、その投手は出場に戻ります。"
              : "相手球団の先発は閲覧のみです。"}
        </p>
        <div className={`mt-2 grid gap-1.5 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
          {candidates.length === 0 && (
            <div className="text-[11px] text-gray-400 col-span-full">選べる先発がいません</div>
          )}
          {candidates.map((p) => {
            const isToday = current?.id === p.id;
            const unavailable = isInjured(p) || (p.illnessGamesLeft ?? 0) > 0;
            const rest = getRestIntervalInfo(p);
            const rotIdx = rotation.findIndex((x) => x.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                disabled={!canEdit || unavailable}
                onClick={() => handleAssignStarter(teamSym, 9, p.id)}
                aria-pressed={isToday}
                className={`text-left rounded border px-2 py-1.5 transition-colors ${
                  isToday
                    ? "bg-cyan-700 border-cyan-300 text-white"
                    : "bg-black/40 border-gray-600 text-gray-100 hover:border-cyan-400 hover:bg-cyan-950"
                } ${!canEdit || unavailable ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {rotIdx >= 0 && (
                    <span className="w-5 h-5 shrink-0 rounded-full bg-black/40 text-[10px] font-black flex items-center justify-center">
                      {rotIdx + 1}
                    </span>
                  )}
                  <span className="font-black text-xs truncate">
                    #{formatJerseyDisplay(p.jerseyNumber)} {p.name}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] font-bold">
                    {isToday ? "本日の先発" : unavailable ? "出場不可" : "この投手にする"}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                  <span className="px-1 rounded bg-black/30 border border-white/10">{displayPitcherRole(p.pitcherRole)}</span>
                  <ConditionBadge player={p} compact />
                  {rest && (
                    <span className={`px-1 rounded border ${rest.className}`} title={rest.hint}>
                      {rest.label}
                    </span>
                  )}
                  {p.isBenchOut && <span className="px-1 rounded bg-zinc-700 text-zinc-100">ベンチ外</span>}
                  {typeof p.fatigue === "number" && <span className="text-gray-300">疲労 {p.fatigue}</span>}
                </div>
                <div className="mt-1">
                  <PitcherAbilityValues player={p} />
                </div>
              </button>
            );
          })}
        </div>
        {!compact && (
          <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">
            番号は先発ローテーションの順番です。▲▼は次の試合以降の登板順を変える操作で、今日の先発は上のボタンで選びます。
          </p>
        )}
      </div>
    );
  };

  // 背番号の手動設定。支配下=0〜99/00、育成=100以上。重複時は赤い文言で通知
  const handleSetJerseyNumber = (teamSym: "A" | "B", playerId: string, rawValue: string): boolean => {
    if (!canManageTeamSlot(teamSym)) return false;
    const team = teamSym === "A" ? teamA : teamB;
    const trimmed = rawValue.trim();
    if (trimmed === "") {
      setJerseyEditError(null);
      return true;
    }

    const player = team.roster.find((p) => p.id === playerId);
    if (!player) return false;

    const status = (player.rosterStatus || "二軍") as "一軍" | "二軍" | "育成";
    const parsed = validateJerseyInput(trimmed, status);
    if (!parsed.ok) {
      setJerseyEditError({ playerId, message: parsed.error });
      return false;
    }

    const conflict = team.roster.find(
      (p) => p.id !== playerId && formatJerseyDisplay(p.jerseyNumber) === parsed.value,
    );
    if (conflict) {
      setJerseyEditError({
        playerId,
        message: `${conflict.name}選手がつけているため着用できません`,
      });
      return false;
    }
    const coachConflict = coaches[teamSym].find((c) => formatJerseyDisplay(c.jerseyNumber) === parsed.value);
    if (coachConflict) {
      setJerseyEditError({
        playerId,
        message: `${coachConflict.name}（${coachRoleInfo(coachConflict.role).label}）がつけているため着用できません`,
      });
      return false;
    }

    setJerseyEditError(null);
    const nextRoster = team.roster.map((p) =>
      p.id === playerId ? { ...p, jerseyNumber: parsed.value } : p,
    );
    saveRosterOnly(teamSym, nextRoster);
    return true;
  };

  /** 選手名を変更する。失敗したらエラー文を返す */
  const handleRenamePlayer = (teamSym: "A" | "B", playerId: string, rawName: string): string | null => {
    if (!canManageTeamSlot(teamSym)) return "他球団は変更できません（閲覧のみ）";
    const team = teamSym === "A" ? teamA : teamB;
    const player = team.roster.find((p) => p.id === playerId);
    if (!player) return "選手が見つかりません。";
    const parsed = validatePlayerName(rawName, team.roster.filter((p) => p.id !== playerId).map((p) => p.name));
    if (!parsed.ok) return parsed.error;
    if (parsed.value === player.name) return null;

    saveRosterOnly(teamSym, team.roster.map((p) => (p.id === playerId ? { ...p, name: parsed.value } : p)));
    setBases((prev) => {
      const rename = (r: Player | null) => (r && r.id === playerId ? { ...r, name: parsed.value } : r);
      return { first: rename(prev.first), second: rename(prev.second), third: rename(prev.third) };
    });
    return null;
  };

  /** 選手の起用設定（先発・中継ぎ・野手）を変更する */
  const handleSetUsage = (
    teamSym: "A" | "B",
    playerId: string,
    patch: { starterUsage?: StarterUsage; relieverUsage?: RelieverUsage; fielderUsage?: FielderUsage },
  ) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    saveRosterOnly(teamSym, team.roster.map((p) => (p.id === playerId ? { ...p, ...patch } : p)));
  };

  /** 監督・コーチを解任し、新しいコーチ（名前・能力はランダム）を迎える。各役職1回まで。 */
  const handleReplaceCoach = (teamSym: "A" | "B", role: CoachRole) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const current = coaches[teamSym].find((c) => c.role === role);
    const label = coachRoleInfo(role).label;
    if (!canChangeCoachPersonnel(current)) {
      setInfo(`${team.name}: ${label}の人事はすでに${COACH_PERSONNEL_LIMIT}回使っています（これ以上入れ替えできません）`);
      return;
    }
    if (current && !window.confirm(`${label}の${current.name}を解任し、新しい${label}を迎えます。この役職の人事は${COACH_PERSONNEL_LIMIT}回までです。よろしいですか？`)) return;
    const others = coaches[teamSym].filter((c) => c.role !== role);
    const used = new Set([...team.roster.map((p) => formatJerseyDisplay(p.jerseyNumber)), ...others.map((c) => c.jerseyNumber)]);
    const names = [...team.roster.map((p) => p.name), ...coaches[teamSym].map((c) => c.name)];
    const hired = { ...generateCoach(role, used, names), personnelUsed: true };
    saveCoaches(teamSym, coaches[teamSym].map((c) => (c.role === role ? hired : c)));
    setInfo(`${team.name}: ${label}に${hired.name}が就任しました（この役職の人事は使い切り）`);
  };

  /** 選手を引退させて監督・コーチに就任させる（能力は全盛期の能力で決まる）。各役職1回まで。 */
  /** 戻り値: エラー文 / 成功なら null / 確認でやめたら undefined */
  const handleAppointPlayerAsCoach = (teamSym: "A" | "B", role: CoachRole, playerId: string): string | null | undefined => {
    if (!canManageTeamSlot(teamSym)) return "他球団は変更できません（閲覧のみ）";
    const team = teamSym === "A" ? teamA : teamB;
    const current = coaches[teamSym].find((c) => c.role === role);
    if (!canChangeCoachPersonnel(current)) {
      return `${coachRoleInfo(role).label}の人事はすでに${COACH_PERSONNEL_LIMIT}回使っています（これ以上変更できません）。`;
    }
    const player = team.roster.find((p) => p.id === playerId);
    if (!player) return "選手が見つかりません。";
    if (team.players.some((p) => p.id === playerId)) return "スタメン・本日の先発の選手は就任できません。先にオーダーから外してください。";
    if (team.roster.length <= 9) return "これ以上選手を減らせません（最低9人の登録が必要です）。";
    const label = coachRoleInfo(role).label;
    if (!window.confirm(`${player.name}を現役引退させ、${label}に就任させます（選手には戻せません）。この役職の人事は${COACH_PERSONNEL_LIMIT}回までです。よろしいですか？`)) return undefined;

    const others = coaches[teamSym].filter((c) => c.role !== role);
    const nextRoster = team.roster.filter((p) => p.id !== playerId);
    const used = new Set([...nextRoster.map((p) => formatJerseyDisplay(p.jerseyNumber)), ...others.map((c) => c.jerseyNumber)]);
    const coach = coachFromPlayer(player, role, used);
    saveRosterOnly(teamSym, nextRoster);
    saveCoaches(teamSym, coaches[teamSym].map((c) => (c.role === role ? coach : c)));
    setInfo(`${team.name}: ${player.name}が現役を引退し、${label}に就任しました（能力 ${coach.ability}／この役職の人事は使い切り）`);
    return null;
  };

  /** 監督・コーチの名前を変更する。失敗したらエラー文を返す */
  const handleRenameCoach = (teamSym: "A" | "B", coachId: string, rawName: string): string | null => {
    if (!canManageTeamSlot(teamSym)) return "他球団は変更できません（閲覧のみ）";
    const team = teamSym === "A" ? teamA : teamB;
    const others = [...team.roster.map((p) => p.name), ...coaches[teamSym].filter((c) => c.id !== coachId).map((c) => c.name)];
    const parsed = validatePlayerName(rawName, others);
    if (!parsed.ok) return parsed.error.replace("選手", "選手・コーチ");
    saveCoaches(teamSym, coaches[teamSym].map((c) => (c.id === coachId ? { ...c, name: parsed.value } : c)));
    return null;
  };

  /** 監督・コーチの背番号を変更する（70〜99、選手・他のコーチと重ならない番号） */
  const handleSetCoachJersey = (teamSym: "A" | "B", coachId: string, value: string): string | null => {
    if (!canManageTeamSlot(teamSym)) return "他球団は変更できません（閲覧のみ）";
    const team = teamSym === "A" ? teamA : teamB;
    const playerHolder = team.roster.find((p) => formatJerseyDisplay(p.jerseyNumber) === value);
    if (playerHolder) return `${playerHolder.name}選手がつけています`;
    const coachHolder = coaches[teamSym].find((c) => c.id !== coachId && c.jerseyNumber === value);
    if (coachHolder) return `${coachRoleInfo(coachHolder.role).label}の${coachHolder.name}がつけています`;
    saveCoaches(teamSym, coaches[teamSym].map((c) => (c.id === coachId ? { ...c, jerseyNumber: value } : c)));
    return null;
  };

  /** 背番号 value をつけている選手と、playerId の選手の背番号を入れ替える */
  const handleSwapJerseyNumber = (teamSym: "A" | "B", playerId: string, value: string): boolean => {
    if (!canManageTeamSlot(teamSym)) {
      setJerseyEditError({ playerId, message: "他球団の背番号は変更できません" });
      return false;
    }
    const team = teamSym === "A" ? teamA : teamB;
    const player = team.roster.find((p) => p.id === playerId);
    const holder = team.roster.find((p) => p.id !== playerId && formatJerseyDisplay(p.jerseyNumber) === value);
    if (!player || !holder) {
      setJerseyEditError({ playerId, message: "交換相手が見つからないため背番号を入れ替えできません" });
      return false;
    }

    const myNumber = normalizeJerseyValue(player.jerseyNumber);
    if (!myNumber) {
      setJerseyEditError({ playerId, message: "背番号がないため交換できません" });
      return false;
    }
    const playerStatus = (player.rosterStatus || "二軍") as "一軍" | "二軍" | "育成";
    const holderStatus = (holder.rosterStatus || "二軍") as "一軍" | "二軍" | "育成";
    const forPlayer = validateJerseyInput(value, playerStatus);
    const forHolder = validateJerseyInput(myNumber, holderStatus);
    if (!forPlayer.ok || !forHolder.ok) {
      const reason = !forPlayer.ok ? forPlayer.error : !forHolder.ok ? forHolder.error : "";
      setJerseyEditError({ playerId, message: `${holder.name}選手と交換できません（${reason}）` });
      return false;
    }

    setJerseyEditError(null);
    const nextRoster = team.roster.map((p) => {
      if (p.id === player.id) return { ...p, jerseyNumber: forPlayer.value };
      if (p.id === holder.id) return { ...p, jerseyNumber: forHolder.value };
      return p;
    });
    saveRosterOnly(teamSym, nextRoster);
    return true;
  };

  // 選手のステータス移動 (一軍/二軍/育成)。背番号は区分が合う限りそのまま残す
  const handleMoveRosterStatus = (teamSym: "A" | "B", playerId: string, targetStatus: "一軍" | "二軍" | "育成", confirmed = false) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const setTeam = teamSym === "A" ? setTeamA : setTeamB;

    const firstTeamCount = team.roster.filter(p => p.rosterStatus === "一軍").length;
    const totalRosterCount = team.roster.filter(p => p.rosterStatus === "一軍" || p.rosterStatus === "二軍").length;

    const player = team.roster.find(p => p.id === playerId);
    if (!player) return;

    const currentStatus = player.rosterStatus || "二軍";
    if (currentStatus === targetStatus) return;

    // バリデーション
    if (currentStatus === "育成" && targetStatus === "一軍") {
      alert(`${player.name}は育成選手のため一軍に登録できません。先に「二軍へ」で支配下登録してください。`);
      return;
    }
    if (targetStatus === "一軍" && currentStatus !== "一軍") {
      if (firstTeamCount >= FIRST_TEAM_MAX_SLOTS) {
        alert(`一軍登録枠は最大${FIRST_TEAM_MAX_SLOTS}人です。`);
        return;
      }
      const blockReason = getPromotionBlockReason(team.roster, player);
      if (blockReason) {
        alert(blockReason);
        return;
      }
    }
    if (currentStatus === "一軍" && targetStatus !== "一軍") {
      const blockReason = getDemotionBlockReason(team.roster, player);
      if (blockReason) {
        alert(blockReason);
        return;
      }
      if (!confirmed) {
        const inLineup = team.players.some((p) => p.id === playerId);
        setConfirmDialog({
          title: "一軍登録抹消の確認",
          lines: [
            `#${formatJerseyDisplay(player.jerseyNumber)} ${player.name} を一軍から${targetStatus}へ移します。`,
            `抹消後${REREGISTER_WAIT_GAMES}試合（10日）は一軍に再登録できません。`,
            ...(inLineup ? ["スタメン・本日の先発から外れます（オーダーの再設定が必要です）。"] : []),
          ],
          confirmLabel: "決定（登録抹消する）",
          onConfirm: () => handleMoveRosterStatus(teamSym, playerId, targetStatus, true),
        });
        return;
      }
    }
    if (targetStatus !== "育成" && currentStatus === "育成") {
      if (totalRosterCount >= 70) {
        alert("支配下登録枠は最大70人です。");
        return;
      }
    }

    let nextPlayers = [...team.players];
    const liveStarter = team.players.find(p => p.id === playerId);
    // 一軍から外れる場合、スタメンから強制的に外す（ダミー選手に置き換える）
    if (currentStatus === "一軍" && targetStatus !== "一軍") {
      if (liveStarter) {
        nextPlayers = team.players.map(p => {
          if (p.id === playerId) {
            return {
              id: `dummy-${Math.random()}`,
              name: "未設定",
              contact: 0, power: 0, speed: 0,
              position: p.position || "野",
              isPitcher: p.isPitcher,
              stats: createInitialStats(),
              rosterStatus: "一軍" as const
            };
          }
          return p;
        });
        alert(`${player.name} はスタメン・投手オーダーから外されました。（「未設定」になりますのでオーダーを再設定してください）`);
      }
    }

    // スタメン側の最新通算をロースターへ引き継いでからステータス変更
    const nextRosterRaw = team.roster.map(p => {
      if (p.id !== playerId) return p;
      const moved = {
        ...p,
        ...(liveStarter ? { name: liveStarter.name, stats: { ...liveStarter.stats } } : {}),
        rosterStatus: targetStatus,
        isBenchOut: targetStatus === "一軍" ? !!p.isBenchOut : false,
      };
      return currentStatus === "一軍" && targetStatus !== "一軍" ? markDemoted(moved) : moved;
    });
    // 一軍⇔二軍では番号を維持。育成との行き来で範囲が合わないときだけ、その選手の空き番号を付ける
    const reservedJerseys = coaches[teamSym].map((c) => formatJerseyDisplay(c.jerseyNumber));
    const usedJerseys = new Set<string>([
      ...reservedJerseys,
      ...nextRosterRaw.filter((p) => p.id !== playerId).map((p) => formatJerseyDisplay(p.jerseyNumber)),
    ]);
    let nextRoster = nextRosterRaw.map((p) => (p.id === playerId ? repairPlayerJersey(p, usedJerseys) : p));
    if (targetStatus === "一軍" && countsAsForeign(player)) {
      nextRoster = enforceForeignBench(nextRoster, nextPlayers.map((p) => p.id));
      if (nextRoster.find((p) => p.id === playerId)?.isBenchOut) {
        setInfo(`${player.name}を一軍登録しました（外国人のベンチ入りは${FOREIGN_BENCH_MAX}名までのため、本日はベンチ外）`);
      }
    }
    const nextTeam = { ...team, roster: nextRoster, players: nextPlayers };
    setTeam(nextTeam);
    saveRosterOnly(teamSym, nextRoster);
  };

  // 選手の放出（自由契約・削除）
  const handleRemovePlayer = (teamSym: "A" | "B", playerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;

    // スタメンにいる選手は削除不可とする（スタメンの整合性を守るため）
    const isStarter = team.players.some(p => p.id === playerId);
    if (isStarter) {
      alert("スタメン登録中の選手は退団させられません。先に「打順・オーダー設定」で別の控え選手と入れ替えてください。");
      return;
    }

    if (team.roster.length <= 9) {
      alert("これ以上所属選手を減らすことはできません（最低9人の登録が必要です）。");
      return;
    }

    if (window.confirm("この選手を自由契約（削除）してもよろしいですか？")) {
      const nextRoster = team.roster.filter(p => p.id !== playerId);
      saveRosterOnly(teamSym, nextRoster);
    }
  };

  /** 本日のベンチ外を、登板しない先発中心に自動設定（最大6名） */
  const handleAutoBenchOut = (teamSym: "A" | "B") => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const nextRoster = autoAssignGameDayBench(team.roster, team.players);
    saveRosterOnly(teamSym, nextRoster);
    const n = countBenchOut(nextRoster);
    setInfo(`${team.name}: ベンチ外を自動設定しました（${n}名 / 出場可能 ${getFirstTeamPlayers(nextRoster).length - n}名）`);
  };

  /** ベンチ外の手動トグル（投手、および外国人枠調整の外国人野手） */
  const handleToggleBenchOut = (teamSym: "A" | "B", playerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const result = toggleBenchOutWithRules(
      team.roster,
      playerId,
      team.players.map((p) => p.id),
    );
    if (result.ok === false) {
      alert(result.error);
      return;
    }
    saveRosterOnly(teamSym, result.roster);
  };

  /** 投手の役割（先発／中継ぎ／SU／抑え）を変更 */
  const handleSetPitcherRole = (teamSym: "A" | "B", playerId: string, role: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const nextRoster = team.roster.map((p) =>
      p.id === playerId ? { ...p, pitcherRole: role } : p,
    );
    saveRosterOnly(teamSym, nextRoster);
  };

  /** 先発ローテ内の並び替え */
  const handleReorderStarterRotation = (teamSym: "A" | "B", playerId: string, direction: -1 | 1) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    const byRosterOrder = team.roster.filter(
      (p) =>
        (p.rosterStatus || "二軍") === "一軍" &&
        (p.isPitcher || p.position === "投") &&
        p.pitcherRole === "先発",
    );
    const idx = byRosterOrder.findIndex((p) => p.id === playerId);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= byRosterOrder.length) return;
    const orderIds = byRosterOrder.map((p) => p.id);
    const tmp = orderIds[idx];
    orderIds[idx] = orderIds[swapIdx];
    orderIds[swapIdx] = tmp;

    const firstStarterPos = Math.min(
      ...byRosterOrder.map((p) => team.roster.findIndex((x) => x.id === p.id)),
    );
    const without = team.roster.filter((p) => !orderIds.includes(p.id));
    const reorderedStarters = orderIds.map((id) => team.roster.find((p) => p.id === id)!);
    const nextRoster = [
      ...without.slice(0, firstStarterPos),
      ...reorderedStarters,
      ...without.slice(firstStarterPos),
    ];
    saveRosterOnly(teamSym, nextRoster);
  };

  /** 一軍を最適構成（投手15・野手15＝計30）に再編成 */
  const handleRebalanceFirstTeam = (teamSym: "A" | "B", confirmed = false) => {
    if (!assertCanManageTeam(teamSym)) return;
    const team = teamSym === "A" ? teamA : teamB;
    if (!confirmed) {
      setConfirmDialog({
        title: "一軍の再編成の確認",
        lines: [
          `一軍を最適構成（投手${FIRST_TEAM_PITCHER_SLOTS}：先発6＋ブルペン9／野手15：捕3・内野7・外野4・複1／計${FIRST_TEAM_TOTAL_SLOTS}名）に組み直します。`,
          "育成以外の一軍・二軍が入れ替わります（外国人枠を守り、体調不良・故障・再登録待ちの選手は除きます）。",
          `一軍から外れた選手は${REREGISTER_WAIT_GAMES}試合（10日）一軍に再登録できません。`,
        ],
        confirmLabel: "決定（再編成する）",
        onConfirm: () => handleRebalanceFirstTeam(teamSym, true),
      });
      return;
    }

    const wasFirstIds = new Set(getFirstTeamPlayers(team.roster).map((p) => p.id));
    let nextRoster = enforceForeignFirstTeam(reassignBalancedFirstTeam(team.roster));
    // 再編成で一軍から外れた選手も登録抹消扱い（10日ルール）
    nextRoster = nextRoster.map((p) =>
      wasFirstIds.has(p.id) && (p.rosterStatus || "二軍") !== "一軍" ? markDemoted(p) : p,
    );
    nextRoster = autoAssignGameDayBench(nextRoster, team.players);

    // スタメンが二軍落ちした場合はダミー化
    const firstIds = new Set(getFirstTeamPlayers(nextRoster).map((p) => p.id));
    const nextPlayers = team.players.map((p, idx) => {
      if (firstIds.has(p.id) && !nextRoster.find((rp) => rp.id === p.id)?.isBenchOut) {
        const rp = nextRoster.find((x) => x.id === p.id)!;
        return { ...rp, gameStats: p.gameStats || createInitialGameStats(), currentPositionIndex: p.currentPositionIndex };
      }
      return {
        id: `dummy-${Math.random()}`,
        name: "未設定",
        contact: 0, power: 0, speed: 0,
        position: idx === 9 ? "投" : (p.position || "野"),
        isPitcher: idx === 9,
        stats: createInitialStats(),
        rosterStatus: "一軍" as const,
      };
    });

    if (teamSym === "A") {
      setTeamA((prev) => {
        const next = { ...prev, roster: nextRoster, players: nextPlayers };
        writePlayersSlot("A", nextPlayers);
        writeRosterSlot("A", nextRoster);
        return next;
      });
    } else {
      setTeamB((prev) => {
        const next = { ...prev, roster: nextRoster, players: nextPlayers };
        writePlayersSlot("B", nextPlayers);
        writeRosterSlot("B", nextRoster);
        return next;
      });
    }
    setInfo(`${team.name}: 一軍を最適構成（計${FIRST_TEAM_TOTAL_SLOTS}名）に再編成しました`);
  };



  const [showPregameOrderModal, setShowPregameOrderModal] = useState(false);
  /** 試合日の出来事（故障者リスト、感染症特例の抹消・復帰、スタメン補充など） */
  const [gameDayNotices, setGameDayNotices] = useState<string[]>([]);
  const [dragRosterPlayerId, setDragRosterPlayerId] = useState<string | null>(null);



  const handleSwapDefensePositions = (team: "A" | "B", posIndex1: number, posIndex2: number) => {
    if (!assertCanManageTeam(team)) return;
    if (posIndex1 < 0 || posIndex1 >= 10 || posIndex2 < 0 || posIndex2 >= 10) return;

    if (team === "A") {
      setTeamA(prev => {
        const nextPlayers = prev.players.map((p, idx) => {
          const currentPos = getPlayerCurrentPositionIndex(p, idx);
          if (currentPos === posIndex1) {
            return { ...p, currentPositionIndex: posIndex2 };
          }
          if (currentPos === posIndex2) {
            return { ...p, currentPositionIndex: posIndex1 };
          }
          return p;
        });
        writePlayersSlot("A", nextPlayers);
        return { ...prev, players: nextPlayers };
      });
    } else {
      setTeamB(prev => {
        const nextPlayers = prev.players.map((p, idx) => {
          const currentPos = getPlayerCurrentPositionIndex(p, idx);
          if (currentPos === posIndex1) {
            return { ...p, currentPositionIndex: posIndex2 };
          }
          if (currentPos === posIndex2) {
            return { ...p, currentPositionIndex: posIndex1 };
          }
          return p;
        });
        writePlayersSlot("B", nextPlayers);
        return { ...prev, players: nextPlayers };
      });
    }
  };

  const handleAssignPlayerToPosition = (teamSym: "A" | "B", posIdx: number, rosterPlayerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    if (posIdx < 0 || posIdx >= 9) return;
    const team = teamSym === "A" ? teamA : teamB;
    const roster = team.roster;
    const selectedPlayer = roster.find(p => p.id === rosterPlayerId);
    if (!selectedPlayer) return;

    let nextStarters = [...team.players];

    // 現在、スタメン（0〜8）の中でポジション posIdx を守っている選手を探す
    const currentStarterIdx = nextStarters.findIndex((p, idx) => idx < 9 && getPlayerCurrentPositionIndex(p, idx) === posIdx);

    // すでにこの選手がスタメンのどこかに割り当てられているか確認
    const alreadyAtIdx = nextStarters.findIndex((p, idx) => idx < 9 && p.id === rosterPlayerId);

    if (alreadyAtIdx !== -1) {
      // すでにスタメンにいる選手なら：ポジションの相互入れ替え
      if (currentStarterIdx !== -1) {
        const targetOldPosIdx = getPlayerCurrentPositionIndex(nextStarters[alreadyAtIdx], alreadyAtIdx); // 選択した選手がこれまで持っていたポジション
        nextStarters[alreadyAtIdx] = {
          ...nextStarters[alreadyAtIdx],
          currentPositionIndex: posIdx
        };
        nextStarters[currentStarterIdx] = {
          ...nextStarters[currentStarterIdx],
          currentPositionIndex: targetOldPosIdx
        };
      } else {
        nextStarters[alreadyAtIdx] = {
          ...nextStarters[alreadyAtIdx],
          currentPositionIndex: posIdx
        };
      }
    } else {
      // ロースターの控えから新しく配置する場合
      if (currentStarterIdx !== -1) {
        nextStarters[currentStarterIdx] = {
          ...selectedPlayer,
          currentPositionIndex: posIdx,
          gameStats: selectedPlayer.gameStats || createInitialGameStats()
        };
      } else {
        const firstEmptyOrReplaceIdx = nextStarters.findIndex((p, idx) => idx < 9 && p.currentPositionIndex === undefined);
        const targetIdx = firstEmptyOrReplaceIdx !== -1 ? firstEmptyOrReplaceIdx : 0;
        nextStarters[targetIdx] = {
          ...selectedPlayer,
          currentPositionIndex: posIdx,
          gameStats: selectedPlayer.gameStats || createInitialGameStats()
        };
      }
    }

    saveTeamState(teamSym, nextStarters);
  };

  const handleAssignBattingOrder = (teamSym: "A" | "B", batterIdx: number, selectedPlayerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    if (batterIdx < 0 || batterIdx >= 9) return;
    const team = teamSym === "A" ? teamA : teamB;
    let nextStarters = [...team.players];

    const sourceIdx = nextStarters.findIndex((p, idx) => idx < 9 && p.id === selectedPlayerId);
    if (sourceIdx !== -1 && sourceIdx !== batterIdx) {
      const temp = nextStarters[batterIdx];
      nextStarters[batterIdx] = nextStarters[sourceIdx];
      nextStarters[sourceIdx] = temp;
    }

    saveTeamState(teamSym, nextStarters);
  };

  const handleAssignLineupSlot = (teamSym: "A" | "B", batterIdx: number, rosterPlayerId: string) => {
    if (!assertCanManageTeam(teamSym)) return;
    if (batterIdx < 0 || batterIdx >= 9) return;
    const team = teamSym === "A" ? teamA : teamB;
    const selectedPlayer = team.roster.find((p) => p.id === rosterPlayerId);
    if (!selectedPlayer) return;

    const nextStarters = [...team.players];
    const sourceIdx = nextStarters.findIndex((p, idx) => idx < 9 && p.id === rosterPlayerId);
    if (sourceIdx !== -1) {
      if (sourceIdx !== batterIdx) {
        const temp = nextStarters[batterIdx];
        nextStarters[batterIdx] = nextStarters[sourceIdx];
        nextStarters[sourceIdx] = temp;
      }
      saveTeamState(teamSym, nextStarters);
      return;
    }

    const posIdx = getPlayerCurrentPositionIndex(nextStarters[batterIdx], batterIdx);
    if (!canPlayerPlayPosition(selectedPlayer, posIdx)) return;
    nextStarters[batterIdx] = {
      ...selectedPlayer,
      currentPositionIndex: posIdx,
      gameStats: selectedPlayer.gameStats || createInitialGameStats(),
    };
    saveTeamState(teamSym, nextStarters);
  };

  const handleSwapPlayers = (team: "A" | "B", index1: number, index2: number) => {
    if (!assertCanManageTeam(team)) return;
    if (index1 < 0 || index1 >= 9 || index2 < 0 || index2 >= 9) return;
    
    if (team === "A") {
      setActiveStrategyA(null);
      setTeamA(prev => {
        const nextPlayers = [...prev.players];
        const temp = nextPlayers[index1];
        nextPlayers[index1] = nextPlayers[index2];
        nextPlayers[index2] = temp;
        writePlayersSlot("A", nextPlayers);
        
        let nextBatterIndex = prev.batterIndex;
        if (prev.batterIndex === index1) nextBatterIndex = index2;
        else if (prev.batterIndex === index2) nextBatterIndex = index1;

        return { 
          ...prev, 
          players: nextPlayers,
          batterIndex: nextBatterIndex
        };
      });
    } else {
      setActiveStrategyB(null);
      setTeamB(prev => {
        const nextPlayers = [...prev.players];
        const temp = nextPlayers[index1];
        nextPlayers[index1] = nextPlayers[index2];
        nextPlayers[index2] = temp;
        writePlayersSlot("B", nextPlayers);
        
        let nextBatterIndex = prev.batterIndex;
        if (prev.batterIndex === index1) nextBatterIndex = index2;
        else if (prev.batterIndex === index2) nextBatterIndex = index1;

        return { 
          ...prev, 
          players: nextPlayers,
          batterIndex: nextBatterIndex
        };
      });
    }
  };

  const handleAutoOptimizeBattingOrder = (team: "A" | "B", strategy: "ability" | "longTermAvg" | "todayHits", playersOverride?: Player[]) => {
    if (!assertCanManageTeam(team)) return;
    const currentTeam = team === "A" ? teamA : teamB;
    const playersToOptimize = [...(playersOverride || currentTeam.players)];
    const pitcher = playersToOptimize[9] || playersToOptimize[playersToOptimize.length - 1];
    const batters = playersToOptimize.slice(0, 9);

    const currentBatterName = currentTeam.players[currentTeam.batterIndex]?.name;

    if (strategy === "ability") {
      const pool = [...batters];
      const chosenLineup: Player[] = Array(9).fill(null);

      pool.sort((a, b) => b.power - a.power);
      chosenLineup[3] = pool.shift()!;

      pool.sort((a, b) => (b.contact + b.power) - (a.contact + a.power));
      chosenLineup[2] = pool.shift()!;

      pool.sort((a, b) => b.power - a.power);
      chosenLineup[4] = pool.shift()!;

      pool.sort((a, b) => b.speed - a.speed);
      chosenLineup[0] = pool.shift()!;

      pool.sort((a, b) => (b.speed + b.contact) - (a.speed + a.contact));
      chosenLineup[1] = pool.shift()!;

      pool.sort((a, b) => b.contact - a.contact);
      chosenLineup[5] = pool.shift()!;
      chosenLineup[6] = pool.shift()!;
      chosenLineup[7] = pool.shift()!;
      chosenLineup[8] = pool.shift()!;

      batters.splice(0, batters.length, ...chosenLineup.filter(Boolean));

    } else if (strategy === "longTermAvg") {
      batters.sort((a, b) => {
        const avgA = a.stats.atBats > 0 ? (a.stats.hits / a.stats.atBats) : -1;
        const avgB = b.stats.atBats > 0 ? (b.stats.hits / b.stats.atBats) : -1;
        if (avgA !== avgB) {
          return avgB - avgA;
        }
        const ablA = a.contact * 1.5 + a.power;
        const ablB = b.contact * 1.5 + b.power;
        return ablB - ablA;
      });
    } else if (strategy === "todayHits") {
      batters.sort((a, b) => {
        const hitsA = a.gameStats?.hits || 0;
        const hitsB = b.gameStats?.hits || 0;
        if (hitsA !== hitsB) {
          return hitsB - hitsA;
        }
        const abA = a.gameStats?.atBats || 0;
        const abB = b.gameStats?.atBats || 0;
        const avgA = abA > 0 ? (hitsA / abA) : -1;
        const avgB = abB > 0 ? (hitsB / abB) : -1;
        if (avgA !== avgB) {
          return avgB - avgA;
        }
        const ablA = a.contact * 1.5 + a.power;
        const ablB = b.contact * 1.5 + b.power;
        return ablB - ablA;
      });
    }

    const nextPlayers = [...batters, pitcher];

    let nextBatterIndex = currentTeam.batterIndex;
    if (currentBatterName && nextBatterIndex < 9) {
      const foundIdx = batters.findIndex(p => p.name === currentBatterName);
      if (foundIdx !== -1) {
        nextBatterIndex = foundIdx;
      }
    }

    if (team === "A") {
      setActiveStrategyA(strategy);
      setTeamA(prev => {
        const nextRoster = prev.roster.map(rp => {
          const starter = nextPlayers.find(sp => sp.id === rp.id);
          return starter ? { ...rp, name: starter.name, stats: { ...starter.stats } } : rp;
        });
        writePlayersSlot("A", nextPlayers);
        writeRosterSlot("A", nextRoster);
        return {
          ...prev,
          players: nextPlayers,
          roster: nextRoster,
          batterIndex: nextBatterIndex
        };
      });
    } else {
      setActiveStrategyB(strategy);
      setTeamB(prev => {
        const nextRoster = prev.roster.map(rp => {
          const starter = nextPlayers.find(sp => sp.id === rp.id);
          return starter ? { ...rp, name: starter.name, stats: { ...starter.stats } } : rp;
        });
        writePlayersSlot("B", nextPlayers);
        writeRosterSlot("B", nextRoster);
        return {
          ...prev,
          players: nextPlayers,
          roster: nextRoster,
          batterIndex: nextBatterIndex
        };
      });
    }

    setInfo(`${currentTeam.name} の打順を自動最適化しました！`);
  };

  /** 守備ベスト配置＋能力重視打順を一括適用 */
  const handleApplyBestOrder = (teamSym: "A" | "B") => {
    if (!assertCanManageTeam(teamSym)) return;
    const next = autoAssignStartersByPolicy(teamSym, "total");
    // state更新前の結果で打順も組む
    if (next && next.length >= 10) {
      handleAutoOptimizeBattingOrder(teamSym, "ability", next);
      setInfo(`${teamSym === "A" ? teamA.name : teamB.name}: ベストオーダー（総合守備＋能力打順）を適用しました`);
    }
  };

  // --- Actions ---

  /** シーズンセットアップ完了：全球団生成→初戦ロード */
  const handleStartSeason = (draft: SetupDraftTeam[], userTeamId: TeamId, mode: FranchiseMode) => {
    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    clearLegacyTeamStorage();
    const seed = Date.now();
    const nextSeason = createSeasonState(draft, userTeamId, mode, seed);
    bootstrapAllTeams(nextSeason, loadRoster, loadStarters, draft);
    saveSeasonState(nextSeason);
    setSeason(nextSeason);
    setDayAdvanceNotices([]);
    setGameDayNotices([]);
    setMatchHistory([]);
    setDetailLog([]);
    setGameOver(false);
    setRainCalledGame(null);
    setIsAuto(false);
    setActiveStrategyA(null);
    setActiveStrategyB(null);
    setInning(1);
    setIsTop(true);
    setOuts(0);
    setBases({ first: null, second: null, third: null });
    inningErrorOutsRef.current = { key: "", count: 0 };
    resetGameCommentary();

    const firstDay = findNextUserGameDay(nextSeason, 0) ?? 0;
    const withDay = advanceToDay(nextSeason, firstDay);
    saveSeasonState(withDay);
    setSeason(withDay);
    const ug = userGameToday(withDay);
    if (ug) {
      loadMatchSlots(ug.awayId, ug.homeId, ug.id, withDay);
      setInfo(`${getTeamName(withDay, withDay.userTeamId)}のシーズン開始！ 第1戦の準備ができました`);
    } else {
      setInfo("日程の生成に失敗しました");
    }
    setActiveTab("home");
    setHelpMode("brief");
    setHelpIntro(true);
    setShowHelpModal(true);
  };

  /** 完全初期化 → セットアップ画面へ */
  const handleStartFresh = () => {
    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    clearLegacyTeamStorage();
    setSeason(null);
    setMatchAwayId(null);
    setMatchHomeId(null);
    setMatchGameId(null);
    setTeamA(placeholderTeam("先攻"));
    setTeamB(placeholderTeam("後攻"));
    setCoaches({ A: [], B: [] });
    setDetailLog([]);
    setGameOver(false);
    setRainCalledGame(null);
    setGameDayNotices([]);
    setDayAdvanceNotices([]);
    setMatchHistory([]);
    setIsAuto(false);
    setActiveTab("home");
    setInfo("データを初期化しました。新しいシーズンを設定してください");
    setHelpMode("brief");
    setHelpIntro(true);
    setShowHelpModal(true);
  };

  const patchOffseason = (base: SeasonState, offseason: OffseasonState, rosters?: Record<TeamId, Player[]>) => {
    if (rosters) {
      for (const id of ALL_TEAM_IDS) writeTeamRoster(id, rosters[id] ?? []);
    }
    const next = { ...base, offseason };
    saveSeasonState(next);
    setSeason(next);
    return next;
  };

  const openControlledSlot = (roster: Player[]): Player[] => {
    if (controlledCount(roster) < 70) return roster;
    const victim = [...roster]
      .filter((p) => (p.rosterStatus || "二軍") !== "育成")
      .sort((a, b) => overallOf(a) - overallOf(b))[0];
    if (!victim) return roster;
    const used = new Set(roster.map((p) => String(p.jerseyNumber ?? "")));
    return roster.map((p) =>
      p.id === victim.id
        ? { ...p, rosterStatus: "育成" as const, isBenchOut: false, jerseyNumber: nextFreeJerseyForStatus("育成", used) }
        : p,
    );
  };

  const finishDraftIfDone = (base: SeasonState, draft: NonNullable<OffseasonState["draft"]>, notices: string[]) => {
    if (draft.onClock) {
      patchOffseason(base, { ...(base.offseason ?? emptyOffseason()), step: "draft", draft, notices });
      return;
    }
    const rosters = readAllRosters();
    const debutYear = base.year + 1;
    const pool = [...draft.prospects, ...(draft.developmentalProspects ?? [])];
    for (const pick of draft.picks) {
      const prospect = pool.find((p) => p.id === pick.prospectId);
      if (!prospect) continue;
      const current = rosters[pick.teamId] ?? [];
      const roster = prospect.developmental ? current : openControlledSlot(current);
      rosters[pick.teamId] = [...roster, prospectToPlayer(prospect, roster, debutYear)];
      const roundLabel = pick.stage === "developmental" ? `育成${pick.round}巡` : `${pick.round}巡`;
      notices.push(`${getTeamName(base, pick.teamId)}が${roundLabel}で${pick.prospectName}を指名`);
    }
    const market = { candidates: generateForeignMarket(Math.random, base.year), signedIds: [] as string[], userDone: false };
    patchOffseason(base, { ...(base.offseason ?? emptyOffseason()), step: "foreign", draft, market, notices }, rosters);
    setInfo("ドラフトが終わりました。外国人獲得へ進みます");
  };

  const handleAdvanceTitles = () => {
    if (!season?.offseason) return;
    const roster = readStoredRoster(season.userTeamId);
    const retireIds = retirementCandidates(roster).map((p) => p.id);
    patchOffseason(season, { ...season.offseason, step: "retire", retireIds, notices: [...season.offseason.notices, "引退候補を確認してください"] });
    setActiveTab("offseason");
  };

  const handleConfirmRetire = () => {
    if (!season?.offseason) return;
    const rosters = readAllRosters();
    const notices = [...season.offseason.notices];
    const moves = [...season.offseason.moves];
    for (const id of ALL_TEAM_IDS) {
      const ids = new Set<string>(id === season.userTeamId ? season.offseason.retireIds : cpuRetireIds(rosters[id] ?? []));
      for (const p of rosters[id] ?? []) {
        if (!ids.has(p.id)) continue;
        moves.push({ playerId: p.id, playerName: p.name, fromTeamId: id, kind: "retire", note: "引退" });
        notices.push(`${getTeamName(season, id)}の${p.name}が引退`);
      }
      rosters[id] = removePlayers(rosters[id] ?? [], ids);
    }
    const blocked = new Set<string>(season.offseason.retireIds);
    const mlbRequestIds = rollMlbRequests(rosters[season.userTeamId] ?? [], blocked);
    const requestNote = mlbRequestIds.length > 0
      ? "メジャー挑戦を打診した選手の去就を決めてください"
      : "自軍からメジャー挑戦の打診はありません";
    patchOffseason(season, {
      ...season.offseason,
      step: "mlb",
      mlbIds: [],
      mlbRequestIds,
      moves,
      notices: [...notices, requestNote],
    }, rosters);
  };

  const handleConfirmMlb = () => {
    if (!season?.offseason) return;
    const rosters = readAllRosters();
    const notices = [...season.offseason.notices];
    const moves = [...season.offseason.moves];
    const blocked = new Set<string>(season.offseason.retireIds);
    const alumni: { player: Player; fromTeamId: TeamId; year: number }[] = [];
    for (const id of ALL_TEAM_IDS) {
      const requests = id === season.userTeamId
        ? (season.offseason.mlbRequestIds ?? [])
        : rollMlbRequests(rosters[id] ?? [], blocked);
      const allowed = new Set(id === season.userTeamId ? season.offseason.mlbIds : cpuAllowMlbIds(requests, rosters[id] ?? []));
      const leaving = new Set<string>();
      for (const playerId of requests) {
        const player = (rosters[id] ?? []).find((p) => p.id === playerId);
        if (!player) continue;
        if (allowed.has(player.id)) {
          leaving.add(player.id);
          alumni.push({ player: { ...player }, fromTeamId: id, year: season.year });
          moves.push({ playerId: player.id, playerName: player.name, fromTeamId: id, kind: "mlb", note: "メジャー移籍" });
          notices.push(`${player.name}がメジャーへ移籍`);
        } else {
          notices.push(`${player.name}のメジャー挑戦は見送り、残留`);
        }
      }
      rosters[id] = removePlayers(rosters[id] ?? [], leaving);
    }
    if (alumni.length > 0) saveRecordsBook(appendMlbAlumni(loadRecordsBook(), alumni));
    const faOtherDeclared = collectOtherFa(rosters, season.userTeamId, blocked);
    patchOffseason(season, {
      ...season.offseason,
      step: "fa",
      faDeclaredIds: [],
      faKeepIds: [],
      faOtherDeclared,
      moves,
      notices,
    }, rosters);
    setFaWantIds([]);
  };

  const handleConfirmFa = () => {
    if (!season?.offseason) return;
    const rosters = readAllRosters();
    const declared: { player: Player; from: TeamId }[] = [];
    for (const playerId of season.offseason.faDeclaredIds) {
      const player = (rosters[season.userTeamId] ?? []).find((p) => p.id === playerId);
      if (player) declared.push({ player, from: season.userTeamId });
    }
    for (const offer of season.offseason.faOtherDeclared ?? []) {
      const player = (rosters[offer.teamId] ?? []).find((p) => p.id === offer.playerId);
      if (player) declared.push({ player, from: offer.teamId });
    }
    const keep = new Set<string>(season.offseason.faKeepIds);
    for (const row of declared) {
      if (row.from !== season.userTeamId && overallOf(row.player) >= 70 && Math.random() < 0.35) keep.add(row.player.id);
    }
    const resolved = resolveFaMarket(rosters, declared, keep, season.userTeamId, new Set(faWantIds));
    const notices = [
      ...season.offseason.notices,
      ...resolved.moves.map((m) => `${m.playerName}: ${m.note}${m.toTeamId && m.toTeamId !== m.fromTeamId ? `（${getTeamName(season, m.toTeamId)}）` : ""}`),
    ];
    const ranked = [...ALL_TEAM_IDS].sort((a, b) => winningPct(season.standings[a]) - winningPct(season.standings[b]) || (season.standings[a].losses - season.standings[b].losses));
    const mainClass = generateDraftClass(Math.random, season.year);
    const draft = autoDraftUntilUser(
      startDraft(mainClass, waiverOrder(ranked), generateDevelopmentalClass(Math.random, season.year, mainClass.map((p) => p.name))),
      season.userTeamId,
      (id) => loadCoaches(id, resolved.rosters[id] ?? []),
      Math.random,
      (id) => resolved.rosters[id] ?? [],
    );
    const nextState = patchOffseason(season, {
      ...season.offseason,
      step: "draft",
      moves: [...season.offseason.moves, ...resolved.moves],
      notices,
      draft,
    }, resolved.rosters);
    finishDraftIfDone(nextState, draft, notices);
  };

  const handleDraftPick = (prospectId: string) => {
    if (!season?.offseason?.draft) return;
    if (season.offseason.draft.stage !== "developmental" && controlledCount(readStoredRoster(season.userTeamId)) >= 70) {
      setInfo("支配下が70人です。先に選手を育成へ移してください");
      return;
    }
    const picked = applyDraftPick(season.offseason.draft, prospectId);
    const draft = autoDraftUntilUser(
      picked,
      season.userTeamId,
      (id) => loadCoaches(id, readStoredRoster(id)),
      Math.random,
      (id) => readStoredRoster(id),
    );
    finishDraftIfDone(season, draft, [...season.offseason.notices]);
  };

  const handleDraftPass = () => {
    if (!season?.offseason?.draft) return;
    const passed = applyDraftPass(season.offseason.draft);
    const draft = autoDraftUntilUser(
      passed,
      season.userTeamId,
      (id) => loadCoaches(id, readStoredRoster(id)),
      Math.random,
      (id) => readStoredRoster(id),
    );
    finishDraftIfDone(season, draft, [...season.offseason.notices, "選択を終了しました"]);
  };

  const handleReleaseForeign = (playerId: string) => {
    if (!season) return;
    const roster = readStoredRoster(season.userTeamId).filter((p) => p.id !== playerId);
    writeTeamRoster(season.userTeamId, roster);
    setInfo("外国人選手を外しました");
  };

  const handleSignForeign = (candidateId: string) => {
    if (!season?.offseason?.market) return;
    const market = season.offseason.market;
    const candidate = market.candidates.find((c) => c.id === candidateId);
    if (!candidate || market.signedIds.includes(candidateId)) return;
    const roster = readStoredRoster(season.userTeamId);
    const block = canSignForeign(roster, candidate);
    if (block) {
      setInfo(block);
      return;
    }
    writeTeamRoster(season.userTeamId, [...roster, candidateToPlayer(candidate, roster, season.year + 1)]);
    patchOffseason(season, {
      ...season.offseason,
      market: { ...market, signedIds: [...market.signedIds, candidateId] },
      notices: [...season.offseason.notices, `${candidate.name}を獲得`],
    });
  };

  const handleFinishForeign = () => {
    if (!season?.offseason?.market) return;
    let market = { ...season.offseason.market, userDone: true };
    const rosters = readAllRosters();
    const notices = [...season.offseason.notices];
    for (const id of ALL_TEAM_IDS) {
      if (id === season.userTeamId) continue;
      const signed = cpuSignForeigners(market, id, rosters[id] ?? [], loadCoaches(id, rosters[id] ?? []), Math.random, season.year + 1);
      market = signed.market;
      rosters[id] = signed.roster;
    }
    patchOffseason(season, {
      ...season.offseason,
      step: "contract",
      market,
      releaseIds: [],
      replaceCoachIds: [],
      notices: [...notices, "外国人獲得が終わりました。契約更改へ進みます"],
    }, rosters);
  };

  const applyContract = (auto: boolean) => {
    if (!season?.offseason) return;
    const rosters = readAllRosters();
    const notices = [...season.offseason.notices];
    const moves = [...season.offseason.moves];
    for (const id of ALL_TEAM_IDS) {
      const roster = rosters[id] ?? [];
      const coaches = loadCoaches(id, roster);
      const releaseIds = id === season.userTeamId && !auto
        ? (season.offseason.releaseIds ?? [])
        : autoReleaseIds(roster);
      const replaceIds = id === season.userTeamId && !auto
        ? (season.offseason.replaceCoachIds ?? [])
        : autoReplaceCoachIds(coaches);
      const release = new Set<string>(releaseIds);
      for (const player of roster) {
        if (!release.has(player.id)) continue;
        moves.push({ playerId: player.id, playerName: player.name, fromTeamId: id, kind: "release", note: "戦力外" });
        notices.push(`${getTeamName(season, id)}の${player.name}が戦力外`);
      }
      rosters[id] = removePlayers(roster, release);
      if (replaceIds.length > 0) {
        writeStoredCoaches(id, replaceCoaches(coaches, new Set(replaceIds), rosters[id]));
        notices.push(`${getTeamName(season, id)}がコーチを${replaceIds.length}人交代`);
      }
    }
    patchOffseason(season, {
      ...season.offseason,
      step: "done",
      moves,
      notices: [...notices, auto ? "全自動で契約更改しました" : "契約更改が終わりました"],
    }, rosters);
  };

  const handleStartNextSeason = () => {
    if (!season) return;
    for (const id of ALL_TEAM_IDS) {
      writeTeamRoster(id, prepareRosterForNextSeason(readStoredRoster(id)));
      writeStoredCoaches(id, resetCoachPersonnel(loadCoaches(id, readStoredRoster(id))));
    }
    const next = buildNextSeasonState(season);
    const firstDay = findNextUserGameDay(next, 0) ?? 0;
    const withDay = advanceToDay(next, firstDay);
    saveSeasonState(withDay);
    setSeason(withDay);
    const ug = userGameToday(withDay);
    if (ug) loadMatchSlots(ug.awayId, ug.homeId, ug.id, withDay);
    setActiveTab("home");
    setInfo(`${withDay.year}年の練習試合が始まります`);
  };

  const handleProposeTrade = (otherId: TeamId, giveIds: string[], getIds: string[]): string => {
    if (!season) return "シーズンがありません";
    if (detailLog.length > 0 && !gameOver) return "試合中はトレードできません";
    const blocked = tradeBlockReason(season);
    if (blocked) return blocked;
    if (otherId === season.userTeamId) return "自球団とはトレードできません";
    const userRoster = readStoredRoster(season.userTeamId);
    const otherRoster = readStoredRoster(otherId);
    const invalid = validateTrade(userRoster, otherRoster, giveIds, getIds);
    if (invalid) return invalid;
    const gives = userRoster.filter((p) => giveIds.includes(p.id));
    const gets = otherRoster.filter((p) => getIds.includes(p.id));
    if (!cpuAcceptsTrade(gives, gets)) return `${getTeamName(season, otherId)}はこのトレードを断りました`;
    const next = applyTrade(userRoster, otherRoster, giveIds, getIds);
    writeTeamRoster(season.userTeamId, next.userRoster);
    writeTeamRoster(otherId, next.otherRoster);
    if (matchAwayId && matchHomeId && matchGameId) loadMatchSlots(matchAwayId, matchHomeId, matchGameId, season);
    const text = `${gives.map((p) => p.name).join("・")}と${gets.map((p) => p.name).join("・")}のトレードが成立しました`;
    setInfo(text);
    return text;
  };

  /** ホームの主ボタン: 試合前ならオーダー確認へ、試合中・試合後はそのまま試合画面へ */
  const handleHomePrimary = () => {
    if (!hasLiveMatchSlot || isPlaceholderMatch) {
      setInfo("この日に自軍戦がありません。他カード消化または次の自軍戦日へ進んでください");
      return;
    }
    setActiveTab("game");
    if (detailLog.length === 0 && !gameOver) {
      setShowPregameOrderModal(true);
      setInfo("試合前のオーダーを最終確認してください");
    }
  };

  // オフ日に誤ってライブ進行した残骸（試合なし相手など）を掃除
  useEffect(() => {
    if (hasLiveMatchSlot && !isPlaceholderMatch) return;
    if (!gameOver && detailLog.length === 0 && !isAuto && !isFastForwarding) return;
    setIsAuto(false);
    setIsFastForwarding(false);
    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (gameOver || detailLog.length > 0) {
      setGameOver(false);
      setRainCalledGame(null);
      setDetailLog([]);
      setInning(1);
      setIsTop(true);
      setOuts(0);
      setBases({ first: null, second: null, third: null });
    }
  }, [hasLiveMatchSlot, isPlaceholderMatch, gameOver, detailLog.length, isAuto, isFastForwarding]);

  // 保存済みシーズンがあれば試合スロットを復元（オフ日は飛ばさず、他カード結果を残す）
  useEffect(() => {
    const s = loadSeasonState();
    if (!s) return;
    migrateStoredTeamsWithoutInitialFarm();
    let target = maybeAdvancePostseason(s);
    const notices: string[] = [];
    const ug = userGameToday(target);
    const userPending = !!(ug && !target.completedGameIds.includes(ug.id));
    // 自軍オフ／自軍戦消化済みの日は、他カードを消化して結果が見えるようにする
    if (!userPending) {
      target = simAllPendingOnDay(target, target.currentDayIndex, notices, false);
      target = maybeAdvancePostseason(target);
    }
    saveSeasonState(target);
    setSeason(target);
    if (notices.length > 0) {
      setDayAdvanceNotices(notices.slice(0, 40));
    }
    if (userPending && ug) {
      loadMatchSlots(ug.awayId, ug.homeId, ug.id, target);
    } else {
      setMatchAwayId(null);
      setMatchHomeId(null);
      setMatchGameId(null);
      setTeamA(placeholderTeam(getTeamName(target, target.userTeamId)));
      setTeamB(placeholderTeam("試合なし"));
      setCatalogTeamId(target.userTeamId);
    }
    setCatalogTeamId((prev) => prev ?? target.userTeamId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!season || !isOffseason(season) || season.offseason) return;
    const next = ensureOffseasonState(season);
    saveSeasonState(next);
    setSeason(next);
    setActiveTab("offseason");
    setInfo("日本シリーズが終わり、オフシーズンに入りました");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season]);

  // Auto-download and stats persistence on Game Over
  useEffect(() => {
    if (gameOver) {
      // オフ日のプレースホルダ試合は履歴・成績に残さない
      if (!hasLiveMatchSlot || isPlaceholderMatch) {
        return;
      }
      const isDraw = teamA.score === teamB.score;
      const isWinnerA = teamA.score > teamB.score;
      const isWinnerB = teamB.score > teamA.score;
      const innCount = Math.max(9, Math.min(12, inning));
      const entry = createHistoryEntry(
        teamA.name, teamB.name, teamA.score, teamB.score,
        detailLog, gameVenue, gameStartedAt,
        {
          boxScore: buildBoxScoreFromTeams(teamA, teamB),
          inningScores: {
            away: teamA.inningScores.slice(0, innCount),
            home: teamB.inningScores.slice(0, innCount),
          },
        },
      );
      saveMatchToHistory(entry);
      setMatchHistory(loadMatchHistory());

      // 自軍戦の結果をシーズン順位表へ
      if (season && matchGameId && matchHomeId && matchAwayId) {
        setSeason((prev) => {
          if (!prev || prev.completedGameIds.includes(matchGameId)) return prev;
          const next = recordResult(prev, matchHomeId, matchAwayId, teamB.score, teamA.score, matchGameId, {
            rainCalled: !!rainCalledGame,
            calledAfterInning: rainCalledGame?.inning,
          });
          saveSeasonState(next);
          return next;
        });
      }

      // 勝ち・負け・セーブ・ホールド・完投・完封を公式記録に近い形で決める
      const finalLead = (sym: 'A' | 'B') => (sym === 'A' ? teamA.score - teamB.score : teamB.score - teamA.score);
      const outsOf = (team: Team, id: string) =>
        (team.players.find((p) => p.id === id) ?? team.roster.find((p) => p.id === id))?.gameStats?.pitchOuts ?? 0;
      const toAppearances = (sym: 'A' | 'B'): PitcherAppearance[] => {
        const team = sym === 'A' ? teamA : teamB;
        const tracked = pitcherAppearancesRef.current[sym];
        const list: TrackedAppearance[] = tracked.length > 0
          ? tracked
          : team.players[9] ? [{ id: team.players[9].id, isStarter: true, entryLead: 0, exitLead: null }] : [];
        return list.map((a) => ({ ...a, exitLead: a.exitLead ?? finalLead(sym), outs: outsOf(team, a.id) }));
      };
      const decisions = decidePitchingRecords({
        winner: isDraw ? null : isWinnerA ? 'A' : 'B',
        appearances: { A: toAppearances('A'), B: toAppearances('B') },
        goAhead: { winPitcherId: goAheadRef.current.winPitcherId, lossPitcherId: goAheadRef.current.lossPitcherId },
        runsAllowed: { A: teamB.score, B: teamA.score },
      });
      /** 判定をその選手の通算・今試合の成績に足し、出場数を1増やす */
      const credit = (p: Player): Player => {
        const inc: Record<(typeof PITCH_DECISION_KEYS)[number], number> = {
          pitchWins: decisions.winId === p.id ? 1 : 0,
          pitchLosses: decisions.lossId === p.id ? 1 : 0,
          pitchSaves: decisions.saveId === p.id ? 1 : 0,
          pitchHolds: decisions.holdIds.includes(p.id) ? 1 : 0,
          pitchStarts: decisions.startIds.includes(p.id) ? 1 : 0,
          pitchCompleteGames: decisions.completeGameIds.includes(p.id) ? 1 : 0,
          pitchShutouts: decisions.shutoutIds.includes(p.id) ? 1 : 0,
        };
        const stats = { ...(p.stats || createInitialStats()) };
        const gameStats = { ...(p.gameStats || createInitialGameStats()) };
        stats.games = (stats.games || 0) + 1;
        for (const k of PITCH_DECISION_KEYS) {
          stats[k] = (stats[k] ?? 0) + inc[k];
          gameStats[k] = (gameStats[k] ?? 0) + inc[k];
        }
        return { ...p, stats, gameStats };
      };
      /** スタメンと、交代で退いた選手に記録を付けてロースターへ反映する */
      const creditTeam = (sym: 'A' | 'B', players: Player[], roster: Player[]) => {
        const exited = new Set(exitedPlayersRef.current[sym]);
        const nextPlayers = players.map(credit);
        const nextRoster = roster.map((rp) => {
          const starter = nextPlayers.find((sp) => sp.id === rp.id);
          if (starter) return {
            ...rp,
            name: starter.name,
            stats: { ...starter.stats },
            gameStats: starter.gameStats,
            injuryGamesLeft: starter.injuryGamesLeft ?? rp.injuryGamesLeft,
            injuryLabel: starter.injuryLabel ?? rp.injuryLabel,
          };
          return exited.has(rp.id) ? credit(rp) : rp;
        });
        return { nextPlayers, nextRoster };
      };

      setTeamA(prev => {
        let { nextPlayers, nextRoster } = creditTeam('A', prev.players, prev.roster);
        const workloads = buildFormWorkloads(nextPlayers, nextRoster);
        nextRoster = applyPostGameForm(nextRoster, workloads).map(ensureConditionFields);
        nextPlayers = nextPlayers.map(p => {
          const rp = nextRoster.find(r => r.id === p.id);
          return rp
            ? {
            ...p,
                condition: rp.condition,
                conditionGamesLeft: rp.conditionGamesLeft,
                fatigue: rp.fatigue,
                daysSinceLastPitch: rp.daysSinceLastPitch,
                daysSinceLastPlay: rp.daysSinceLastPlay,
              }
            : ensureConditionFields(p);
        });
        writePlayersSlot("A", nextPlayers);
        writeRosterSlot("A", nextRoster);
        return { ...prev, players: nextPlayers, roster: nextRoster };
      });

      setTeamB(prev => {
        let { nextPlayers, nextRoster } = creditTeam('B', prev.players, prev.roster);
        const workloads = buildFormWorkloads(nextPlayers, nextRoster);
        nextRoster = applyPostGameForm(nextRoster, workloads).map(ensureConditionFields);
        nextPlayers = nextPlayers.map(p => {
          const rp = nextRoster.find(r => r.id === p.id);
          return rp
            ? {
            ...p,
                condition: rp.condition,
                conditionGamesLeft: rp.conditionGamesLeft,
                fatigue: rp.fatigue,
                daysSinceLastPitch: rp.daysSinceLastPitch,
                daysSinceLastPlay: rp.daysSinceLastPlay,
              }
            : ensureConditionFields(p);
        });
        writePlayersSlot("B", nextPlayers);
        writeRosterSlot("B", nextRoster);
        return { ...prev, players: nextPlayers, roster: nextRoster };
      });

      setShowGameReport(true);
      setIsAuto(false);
    }
  }, [gameOver]);

  /**
   * CPU 采配の選手交代。CPU が操作するチーム（オート進行・スキップ中は両チーム）について、
   * 打席の前に投手交代・代走・代打を判断する。交代したら true（この打席は次の操作で行う）
   */
  /**
   * 打席の前の交代案（CPU の采配と、手動チームへのおすすめで共通）。起用設定に沿って判断する。
   * shouldTry(key) が false の場面はもう判断済みとして飛ばす。
   */
  const planSubstitution = (
    side: 'fielding' | 'batting',
    shouldTry: (key: string) => boolean = () => true,
  ): { sym: 'A' | 'B'; kind: 'P' | 'R' | 'H'; decision: CpuSubstitution } | null => {
    if (gameOver || isInningInterval) return null;
    const battingSym: 'A' | 'B' = isTop ? 'A' : 'B';
    const fieldingSym: 'A' | 'B' = isTop ? 'B' : 'A';
    const battingTeam = isTop ? teamA : teamB;
    const fieldingTeam = isTop ? teamB : teamA;
    const runnersOn = (bases.first ? 1 : 0) + (bases.second ? 1 : 0) + (bases.third ? 1 : 0);
    const situationKey = `${halfInningKey}-${battingTeam.batterIndex}-${outs}-${bases.first?.id ?? ''}-${bases.second?.id ?? ''}-${bases.third?.id ?? ''}`;
    const benchOf = (sym: 'A' | 'B', team: Team) => {
      const activeIds = new Set(team.players.map((p) => p.id));
      const exited = exitedPlayersRef.current[sym];
      return team.roster.filter((p) => !activeIds.has(p.id) && isGameDayEligible(p) && !exited.includes(p.id));
    };
    const isPitcherPlayer = (p: Player) => !!(p.isPitcher || p.position === '投');
    /** 起用設定はロースター側が最新 */
    const withSettings = (team: Team, p: Player): Player => {
      const r = team.roster.find((x) => x.id === p.id);
      return { ...p, starterUsage: r?.starterUsage ?? p.starterUsage, relieverUsage: r?.relieverUsage ?? p.relieverUsage };
    };

    if (side === 'fielding') {
      if (!shouldTry(`P-${fieldingSym}-${situationKey}`)) return null;
      const flow = halfInningFlowRef.current;
      const isInningStart = outs === 0 && runnersOn === 0 && (flow.key !== halfInningKey || flow.batters === 0);
      const pitcher = withSettings(fieldingTeam, fieldingTeam.players[9]);
      const decision = decidePitchingChange({
        pitcher,
        isStarter: pitcher.id === starterPitcherRef.current[fieldingSym],
        starterUsage: getStarterUsage(pitcher),
        relieverUsage: getRelieverUsage(pitcher),
        bullpen: benchOf(fieldingSym, fieldingTeam).filter(isPitcherPlayer),
        inning,
        runnersOn,
        isInningStart,
        lead: fieldingTeam.score - battingTeam.score,
        batterBats: battingTeam.players[battingTeam.batterIndex]?.bats,
      });
      return decision ? { sym: fieldingSym, kind: 'P', decision } : null;
    }

    const usage = cpuBenchUsageRef.current[battingSym];
    const deficit = fieldingTeam.score - battingTeam.score;
    const fielders = benchOf(battingSym, battingTeam).filter((p) => !isPitcherPlayer(p));
    const indexOfActive = (id: string) => battingTeam.players.findIndex((p) => p.id === id);
    for (const runner of [bases.second, bases.third, bases.first]) {
      if (!runner) continue;
      const runnerIndex = indexOfActive(runner.id);
      if (runnerIndex < 0 || runnerIndex === 9) continue;
      if (!shouldTry(`R${runner.id}-${battingSym}-${situationKey}`)) continue;
      const decision = decidePinchRunner({
        runner,
        runnerIndex,
        positionIndex: getPlayerCurrentPositionIndex(battingTeam.players[runnerIndex], runnerIndex),
        bench: fielders,
        inning,
        deficit,
        usedCount: usage.pinchRun,
      });
      if (decision) return { sym: battingSym, kind: 'R', decision };
    }

    const bIdx = battingTeam.batterIndex;
    const batter = battingTeam.players[bIdx];
    // この試合の途中から出た選手には代打を出さない
    if (batter && bIdx !== 9 && !enteredPlayersRef.current[battingSym].includes(batter.id) && shouldTry(`H-${battingSym}-${situationKey}`)) {
      const decision = decidePinchHitter({
        batter,
        battingIndex: bIdx,
        positionIndex: getPlayerCurrentPositionIndex(batter, bIdx),
        bench: fielders,
        inning,
        deficit,
        hasRunnerInScoringPosition: !!(bases.second || bases.third),
        usedCount: usage.pinchHit,
      });
      if (decision) return { sym: battingSym, kind: 'H', decision };
    }
    return null;
  };

  /** 打席の前の交代を実行する（代打・代走は試合ごとの使用数を数える） */
  const applyPlannedSubstitution = (plan: { sym: 'A' | 'B'; kind: 'P' | 'R' | 'H'; decision: CpuSubstitution }, reason?: string) => {
    performSubstitution(plan.sym, plan.decision.activeIndex, plan.decision.incoming, reason);
    if (plan.kind === 'R') cpuBenchUsageRef.current[plan.sym].pinchRun += 1;
    if (plan.kind === 'H') cpuBenchUsageRef.current[plan.sym].pinchHit += 1;
  };

  const tryCpuSubstitution = (): boolean => {
    const autoBoth = isAuto || isFastForwarding;
    const shouldTry = (key: string) => {
      if (cpuDecidedKeysRef.current.has(key)) return false;
      cpuDecidedKeysRef.current.add(key);
      return true;
    };
    if (autoBoth || (isTop ? controlModeB : controlModeA) === 'auto') {
      const plan = planSubstitution('fielding', shouldTry);
      if (plan) {
        applyPlannedSubstitution(plan, plan.decision.reason);
        return true;
      }
    }
    if (autoBoth || (isTop ? controlModeA : controlModeB) === 'auto') {
      const plan = planSubstitution('batting', shouldTry);
      if (plan) {
        applyPlannedSubstitution(plan, plan.decision.reason);
        return true;
      }
    }
    return false;
  };

  const applyLiveInjury = (
    sym: "A" | "B",
    teamObj: Team,
    injuredId: string,
    games: number,
    label: string,
    basesNow: BaseState,
  ) => {
    const slot = teamObj.players.findIndex((p) => p.id === injuredId);
    const exit = applyInjuryExit({
      players: teamObj.players,
      roster: teamObj.roster,
      injuredId,
      games,
      label,
      bases: basesNow,
      exitedIds: exitedPlayersRef.current[sym],
      emptyGameStats: createInitialGameStats,
      posIndex: slot >= 0 ? getPlayerCurrentPositionIndex(teamObj.players[slot], slot) : undefined,
    });
    if (exit.replaced && exit.incoming) {
      exitedPlayersRef.current[sym] = exit.exitedIds;
      const entered = enteredPlayersRef.current[sym];
      if (!entered.includes(exit.incoming.id)) entered.push(exit.incoming.id);
      setSubstitutionLog((prev) => ({
        ...prev,
        [sym]: [
          ...prev[sym],
          {
            slot: exit.slot,
            outId: injuredId,
            inId: exit.incoming!.id,
            label: exit.slot === 9 ? "投" : "守",
            posIndex: exit.incoming!.currentPositionIndex ?? exit.slot,
            halfInning: halfInningKey,
          },
        ],
      }));
    }
    return {
      team: { ...teamObj, players: exit.players, roster: exit.roster },
      bases: exit.bases,
      message: exit.message,
    };
  };

  const step = () => {
    if (gameOver) return;
    if (showPregameOrderModal) return;
    // オフ日（試合スロットなし／プレースホルダ）では進行しない
    if (!hasLiveMatchSlot || isPlaceholderMatch) return;

    if (tryCpuSubstitution()) return;
    {
      const fieldingTeamNow = isTop ? teamB : teamA;
      const battingTeamNow = isTop ? teamA : teamB;
      recordPitcherAppearance(isTop ? 'B' : 'A', fieldingTeamNow.players[9].id, fieldingTeamNow.score - battingTeamNow.score);
    }

    // --- オートマチック作戦（AI チームの自動判断・実行） ---
    // 現在の攻撃側チームが 'auto' モードの場合、打つ（投球）前に自動で作戦（盗塁）を実行する
    const activeControl = isTop ? controlModeA : controlModeB;
    const battingSymForSteal: 'A' | 'B' = isTop ? 'A' : 'B';
    if (activeControl === 'auto') {
      // 1. 盗塁の自動判断 (走力に基づいて確率で単独または重盗を実行)
      if (bases.first && !bases.second && !bases.third) {
        const p = bases.first;
        if (effSpeed(battingSymForSteal, p) >= 60 && Math.random() < 0.22) { // 走力60以上で約22%の確率
          handleSpecificSteal('first', true);
          return;
        }
      } else if (!bases.first && bases.second && !bases.third) {
        const p = bases.second;
        if (effSpeed(battingSymForSteal, p) >= 65 && Math.random() < 0.12) { // 走力65以上で約12%の確率
          handleSpecificSteal('second', true);
          return;
        }
      } else if (bases.first && bases.second && !bases.third) {
        if (effSpeed(battingSymForSteal, bases.first) >= 55 && effSpeed(battingSymForSteal, bases.second) >= 55 && Math.random() < 0.08) { // 約8%の確率でダブルスチール
          handleSteal(true);
          return;
        }
      }
    }

    let currentTeam = isTop ? { ...teamA } : { ...teamB };
    let opposingTeam = isTop ? { ...teamB } : { ...teamA };
    const bIdx = currentTeam.batterIndex;
    const { reachedOnError: _staleRunnerFlag, ...batterBase } = currentTeam.players[bIdx];
    const player: Player = { ...batterBase };
    const batterName = player.name;
    let isError = false;
    
    // Pitcher is the 10th slot (index 9) of the opposing team
    const pIdx = 9;
    const pitcher = { ...opposingTeam.players[pIdx] };
    
    if (!player.stats) player.stats = createInitialStats();
    if (!pitcher.stats) pitcher.stats = createInitialStats();
    if (!player.gameStats) player.gameStats = createInitialGameStats();
    if (!pitcher.gameStats) pitcher.gameStats = createInitialGameStats();
    const toGameLine = (gs: GamePlayerStats): BatterGameLine => ({
      hits: gs.hits, doubles: gs.doubles, triples: gs.triples, homeRuns: gs.homeRuns, rbis: gs.rbis,
    });
    const batterBefore = toGameLine(player.gameStats);
    const basesBefore = { first: !!bases.first, second: !!bases.second, third: !!bases.third };
    let playKind: PlayKind = "strategy";
    /** 打席結果欄に残す短い結果（例: 右フライ） */
    let paShort = "";

    let resultLog = "";
    let runs = 0;
    let newOuts = outs;
    let newHits = currentTeam.hits;
    let walkOff = false;
    let newBases: BaseState = { first: bases.first, second: bases.second, third: bases.third };

    // --- Pitcher Attributes & Stamina Effects ---
    const pVelo = pitcher.pitchVelo ?? 50;
    const pControl = pitcher.pitchControl ?? 50;
    const pMovement = pitcher.pitchMovement ?? 50;
    const pStamina = pitcher.pitchStamina ?? 50;
    const battingSym: 'A' | 'B' = isTop ? 'A' : 'B';
    const fieldingSymNow: 'A' | 'B' = isTop ? 'B' : 'A';
    const matchDay = season?.schedule[season.currentDayIndex];
    const matchWeather = season && matchDay ? getDayWeather(season, matchDay) : "晴れ";
    const weatherMods = getWeatherGameMods(matchWeather);
    const formModBatter = getConditionModifier(player.condition) * getFatigueModifier(player.fatigue) * getAbilityMult(battingSym, player)
      * coachMods[battingSym].battingMult * weatherMods.offenseMult;
    const styleContact = getPlayStyleAbilityMult(player, "contact");
    const stylePower = getPlayStyleAbilityMult(player, "power");
    const styleSpeed = getPlayStyleAbilityMult(player, "speed");
    const inaptFielders = countOutOfPositionFielders(fieldingSymNow);
    const formModPitcher = getConditionModifier(pitcher.condition) * getFatigueModifier(pitcher.fatigue) * coachMods[fieldingSymNow].pitchingMult;
    
    // Stamina Fatigue limits (Starter vs Reliever roles) — 短間隔・蓄積疲労で上限が下がる
    const pitchOuts = pitcher.gameStats?.pitchOuts || 0;
    const isStarterRole = pitcher.pitcherRole === "先発";
    const baseStaminaLimit = isStarterRole 
      ? 15 + pStamina * 0.25 
      : 3 + pStamina * 0.08;
    const restDays = pitcher.daysSinceLastPitch ?? 99;
    let staminaLimitMult = 1 - (pitcher.fatigue ?? 0) * 0.004;
    if (isStarterRole && restDays <= 3) staminaLimitMult *= 0.82;
    else if (isStarterRole && restDays <= 4) staminaLimitMult *= 0.9;
    const staminaLimit = baseStaminaLimit * staminaLimitMult;
    
    let fatigueRatio = 0;
    if (pitchOuts > staminaLimit) {
      fatigueRatio = Math.min(0.5, (pitchOuts - staminaLimit) * 0.04);
    }
    
    const fieldingControl = isTop ? controlModeB : controlModeA;
    const activePitchStrategy: PitchingStrategy = fieldingControl === 'manual' ? pitchingStrategy : 'normal';
    const pitchMods = PITCH_STRATEGY_MODS[activePitchStrategy];

    const effVelo = pVelo * (1 - fatigueRatio) * formModPitcher * pitchMods.velo * getPlayStyleAbilityMult(pitcher, "pitchVelo");
    const effControl = pControl * (1 - fatigueRatio) * formModPitcher * pitchMods.control * coachMods[fieldingSymNow].controlMult * weatherMods.controlMult * getPlayStyleAbilityMult(pitcher, "pitchControl");
    const effMovement = pMovement * (1 - fatigueRatio) * formModPitcher * pitchMods.movement * getPlayStyleAbilityMult(pitcher, "pitchMovement");

    // --- Platoon Advantage (Left/Right Handedness Compatibility) ---
    const bBats = player.bats || "右";
    const pThrows = pitcher.throws || "右";
    let matchupBonus = 1.0;
    let matchupLabel = "";
    if (bBats === "左" && pThrows === "左") {
      matchupBonus = 0.88; // Left vs Left
      matchupLabel = "【左対左】";
    } else if (bBats === "右" && pThrows === "右") {
      matchupBonus = 0.94; // Right vs Right
      matchupLabel = "【右対右】";
    } else {
      matchupBonus = 1.08; // Platoon advantage
      matchupLabel = "【左右有利】";
    }

    // --- Batting Logic ---
    let isHit = false;
    let isWalk = false;
    let isStrikeout = false;
    let isStrategyExecuted = false;

    let activeStrategy = offensiveStrategy;

    // CPU automatic strategy decision
    if (activeControl === 'auto') {
      if (outs < 2 && bases.third) {
        // Runner on 3rd: Squeeze bunt chance!
        if (Math.random() < 0.15) {
          activeStrategy = 'squeeze';
        }
      } else if (outs < 2 && bases.first && !bases.second) {
        // Runner on 1st only: Bunt or Hit & Run!
        const rand = Math.random();
        if (rand < 0.15) {
          activeStrategy = 'bunt';
        } else if (rand < 0.28) {
          activeStrategy = 'hitAndRun';
        }
      } else if (outs < 2 && bases.second && !bases.third) {
        // Runner on 2nd only: Bunt!
        if (Math.random() < 0.20) {
          activeStrategy = 'bunt';
        }
      }
    }

    // Validate strategy requirements
    if (activeStrategy === 'bunt' && (outs >= 2 || (!bases.first && !bases.second))) {
      activeStrategy = 'normal';
    }
    if (activeStrategy === 'squeeze' && (outs >= 2 || !bases.third)) {
      activeStrategy = 'normal';
    }
    if (activeStrategy === 'hitAndRun' && !bases.first) {
      activeStrategy = 'normal';
    }
    // 敬遠は打者の作戦より優先
    if (activePitchStrategy === 'walk') {
      activeStrategy = 'normal';
    }

    // Reset strategy after action
    setOffensiveStrategy('normal');
    setPitchingStrategy('normal');

    if (activeStrategy === 'bunt') {
      isStrategyExecuted = true;
      // Sacrifice bunt simulation
      // Base success chance: 68%
      const successChance = Math.max(0.40, Math.min(0.92, 0.68 + (player.contact * formModBatter * styleContact - 50) * 0.003 - (effControl - 50) * 0.001 - (effMovement - 50) * 0.001));
      const rand = Math.random();

      if (rand < successChance) {
        // SUCCESS: Batter out, runners advance!
        newOuts += 1;
        player.stats.outs += 1;
        player.gameStats.outs += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;

        let next3rd = bases.second;
        let next2nd = bases.first;
        newBases = {
          third: next3rd || bases.third, // If runner on 3rd is already there, they stay
          second: next2nd,
          first: null
        };
        paShort = "犠打";
        resultLog = `【作戦成功】${batterName}の送りバント成功！きっちり転がしてランナーを進塁させた！`;
      } else {
        // FAILURE: Bunt failed! Let's choose a failure flavor
        const failRand = Math.random();
        if (failRand < 0.40) {
          // Bunt popup caught by pitcher
          newOuts += 1;
          player.stats.atBats += 1;
          player.stats.outs += 1;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 1;
          pitcher.stats.pitchOuts += 1;
          pitcher.gameStats.pitchOuts += 1;
          paShort = "バント失敗";
          resultLog = `【作戦失敗】${batterName}のバント失敗！ピッチャー前に上がった小フライを捕球されてアウト！ランナー進塁できず。`;
        } else if (failRand < 0.70 && (bases.first || bases.second)) {
          // Force out lead runner!
          newOuts += 1;
          player.stats.atBats += 1;
          player.stats.outs += 1;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 1;
          pitcher.stats.pitchOuts += 1;
          pitcher.gameStats.pitchOuts += 1;

          // If runner on 2nd, they are forced at 3rd, batter is safe at 1st.
          if (bases.second) {
            newBases = {
              third: null,
              second: bases.first,
              first: player
            };
            paShort = "バント失敗";
            resultLog = `【作戦失敗】${batterName}のバント失敗！ピッチャー正面に強く転がり、三塁へ送球されて進塁走者がアウト！打者は1塁へ。`;
          } else {
            // Runner on 1st forced at 2nd, batter safe at 1st
            newBases = {
              third: bases.third,
              second: null,
              first: player
            };
            paShort = "バント失敗";
            resultLog = `【作戦失敗】${batterName}のバント失敗！キャッチャー正面のゴロとなり、二塁送球アウト！打者は1塁へ。`;
          }
        } else {
          // Three bunt strikeout!
          isStrikeout = true;
          newOuts += 1;
          player.stats.atBats += 1;
          player.stats.outs += 1;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 1;
          pitcher.stats.pitchOuts += 1;
          pitcher.gameStats.pitchOuts += 1;
          paShort = "スリーバント失敗";
          resultLog = `【作戦失敗】${batterName}は2ストライクからバントを試みるもファウルとなり、スリーバント失敗で三振！`;
        }
      }
    } else if (activeStrategy === 'squeeze') {
      isStrategyExecuted = true;
      // Squeeze bunt simulation
      // Base success chance: 50%
      const successChance = Math.max(0.30, Math.min(0.85, 0.50 + (player.contact * formModBatter * styleContact - 50) * 0.004 - (effControl - 50) * 0.001));
      const rand = Math.random();

      if (rand < successChance) {
        // SUCCESS: Batter out, runner on 3rd scores! Other runners advance.
        runs += 1;
        newOuts += 1;
        player.stats.outs += 1;
        player.gameStats.outs += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;

        newBases = {
          third: bases.second,
          second: bases.first,
          first: null
        };
        paShort = "スクイズ";
        resultLog = `【作戦成功】${batterName}の見事なスクイズ成功！三塁走者が俊足を飛ばしてホームイン！`;
      } else {
        // FAILURE: Runner on 3rd caught or double play!
        const failRand = Math.random();
        if (failRand < 0.60) {
          // Missed bunt, runner tagged out at home!
          newOuts += 2; // Runner out + Batter out (Double play!)
          player.stats.atBats += 1;
          player.stats.outs += 2;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 2;
          pitcher.stats.pitchOuts += 2;
          pitcher.gameStats.pitchOuts += 2;

          newBases = {
            third: null,
            second: bases.second,
            first: bases.first
          };
          paShort = "スクイズ失敗";
          resultLog = `【作戦失敗】${batterName}が空振り、スクイズ失敗！本塁へ突入した三塁走者がキャッチャーにタッチアウト！打者もアウトになりダブルプレー！`;
        } else {
          // Bunt popup caught, runner doubled off!
          newOuts += 2;
          player.stats.atBats += 1;
          player.stats.outs += 2;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 2;
          pitcher.stats.pitchOuts += 2;
          pitcher.gameStats.pitchOuts += 2;

          newBases = {
            third: null,
            second: bases.second,
            first: bases.first
          };
          paShort = "スクイズ失敗";
          resultLog = `【作戦失敗】${batterName}のスクイズは小フライとなりピッチャーが直接捕球アウト！飛び出した三塁走者も帰塁できずダブルプレー！`;
        }
      }
    } else if (activeStrategy === 'hitAndRun') {
      isStrategyExecuted = true;
      // Hit & Run simulation
      // Base contact chance: 72%
      const successChance = Math.max(0.45, Math.min(0.90, 0.72 + (player.contact * formModBatter * styleContact - 50) * 0.003 - (effMovement - 50) * 0.001 - (effVelo - 50) * 0.001));
      const rand = Math.random();

      if (rand < successChance) {
        // Batter made contact! Let's determine if it's a Hit or a Grounder out.
        const hitRand = Math.random();
        if (hitRand < 0.45) {
          // Clean Hit! Runner easily advances extra bases (e.g. 1st to 3rd)
          isHit = true;
          playKind = "single";
          newHits += 1;

          player.stats.atBats += 1;
          player.stats.hits += 1;
          player.gameStats.atBats += 1;
          player.gameStats.hits += 1;
          pitcher.stats.pitchHits += 1;
          pitcher.gameStats.pitchHits += 1;

          let next3rd = bases.first;
          let next2nd = bases.second; // if runner on 2nd was also there
          
          if (bases.third) runs += 1;
          if (bases.second) {
            runs += 1;
            next2nd = null;
          }

          newBases = {
            third: next3rd,
            second: next2nd,
            first: player
          };
          paShort = "右前ヒット";
          resultLog = `【作戦大成功】ヒットエンドラン成功！${batterName}の放った打球はライト前ヒット！一塁走者は一気に三塁へ到達！`;
        } else {
          // Grounder out, but runner avoids DP because they got a jump! Runner safely reaches 2nd.
          newOuts += 1;
          player.stats.atBats += 1;
          player.stats.outs += 1;
          player.gameStats.atBats += 1;
          player.gameStats.outs += 1;
          pitcher.stats.pitchOuts += 1;
          pitcher.gameStats.pitchOuts += 1;

          let next2nd = bases.first;
          let next3rd = bases.second;
          if (bases.third) runs += 1; // Runner on 3rd scores on grounder

          newBases = {
            third: next3rd,
            second: next2nd,
            first: null
          };
          paShort = "内野ゴロ（進塁打）";
          resultLog = `【作戦成功】ヒットエンドラン！${batterName}は内野ゴロに倒れるも、スタートを切っていた一塁走者は無事二塁へ進塁！`;
        }
      } else {
        // Miss or Line drive! High risk of Double Play!
        const failRand = Math.random();
        if (failRand < 0.50) {
          // Missed strikeout, runner thrown out at 2nd!
          isStrikeout = true;
          
          if (outs === 2) {
            // 2 outs: Batter strikeout is the 3rd out, inning ends. Runner out is not recorded.
            // No stolen base attempt or caught stealing is recorded for the runner.
            newOuts += 1;
            player.stats.atBats += 1;
            player.stats.outs += 1;
            player.gameStats.atBats += 1;
            player.gameStats.outs += 1;
            pitcher.stats.pitchOuts += 1;
            pitcher.gameStats.pitchOuts += 1;

            newBases = {
              third: bases.third,
              second: bases.second,
              first: null
            };
            paShort = "空振り三振";
            resultLog = `【作戦失敗】ヒットエンドラン失敗！${batterName}は空振り三振！スタートを切っていた一塁走者も二塁へ送球されたが、3アウトのため盗塁企図・盗塁刺は記録されずイニング交代！`;
          } else {
            // Less than 2 outs: Double play! Strikeout + runner caught stealing.
            newOuts += 2;
            player.stats.atBats += 1;
            player.stats.outs += 1; // Batter gets 1 out charged
            player.gameStats.atBats += 1;
            player.gameStats.outs += 1; // Batter gets 1 out charged
            pitcher.stats.pitchOuts += 2;
            pitcher.gameStats.pitchOuts += 2;

            // Charge the runner with a steal attempt (caught stealing)
            if (bases.first) {
              const runnerId = bases.first.id;
              const rIdx = currentTeam.players.findIndex(p => p.id === runnerId);
              if (rIdx !== -1) {
                const updatedRunner = { ...currentTeam.players[rIdx] };
                updatedRunner.stats.stealAttempts += 1;
                if (!updatedRunner.gameStats) {
                  updatedRunner.gameStats = {
                    atBats: 0, hits: 0, doubles: 0, triples: 0, homeRuns: 0, rbis: 0,
                    steals: 0, stealAttempts: 0, outs: 0, pitchOuts: 0, pitchHits: 0,
                    pitchHrs: 0, pitchRuns: 0
                  };
                }
                updatedRunner.gameStats.stealAttempts += 1;
                currentTeam.players[rIdx] = updatedRunner;
              }
            }

            newBases = {
              third: bases.third,
              second: null,
              first: null
            };
            paShort = "空振り三振";
            resultLog = `【作戦失敗】ヒットエンドラン失敗！${batterName}は空振り三振！スタートを切っていた一塁走者も二塁で刺されダブルプレー！`;
          }
        } else {
          // Line drive to infielder, doubled off!
          if (outs === 2) {
            // 2 outs: Line drive is the 3rd out. Runner cannot be doubled off.
            newOuts += 1;
            player.stats.atBats += 1;
            player.stats.outs += 1;
            player.gameStats.atBats += 1;
            player.gameStats.outs += 1;
            pitcher.stats.pitchOuts += 1;
            pitcher.gameStats.pitchOuts += 1;

            newBases = {
              third: bases.third,
              second: bases.second,
              first: bases.first
            };
            paShort = "内野ライナー";
            resultLog = `【作戦失敗】ヒットエンドラン失敗！${batterName}の放った打球は内野ライナーとなりアウト！3アウトのため一塁走者は戻る必要なくイニング交代！`;
          } else {
            // Less than 2 outs: Double play!
            newOuts += 2;
            player.stats.atBats += 1;
            player.stats.outs += 1; // Batter gets 1 out charged
            player.gameStats.atBats += 1;
            player.gameStats.outs += 1; // Batter gets 1 out charged
            pitcher.stats.pitchOuts += 2;
            pitcher.gameStats.pitchOuts += 2;

            newBases = {
              third: bases.third,
              second: null,
              first: null
            };
            paShort = "内野ライナー";
            resultLog = `【作戦失敗】ヒットエンドラン失敗！${batterName}の強烈なライナーは内野手正面！飛び出した一塁走者も戻れずダブルプレー！`;
          }
        }
      }
    }

    if (!isStrategyExecuted) {
      // --- Weighted Probabilities ---
      // Effective contact is modified by pitcher's movement, speed and lefty/righty platoon advantage
      // スコアラーの相手分析：攻撃側は打ちやすく、守備側は抑えやすくなる
      const scoutingEdge = coachMods[battingSym].scoutingMult / coachMods[fieldingSymNow].scoutingMult;
      // 天候・スカウト補正は弱めにし、両軍合計だいたい7〜10点を目安にする
      const effContact = player.contact * formModBatter * styleContact * matchupBonus * (1.08 - effMovement / 550) * (1.1 - effVelo / 700) * Math.sqrt(scoutingEdge);
      const hitWeight = 19.5 * (Math.max(12, effContact) / 50) * outOfPositionHitWeightMult(inaptFielders);
      
      // Walk weighting is reduced by pitcher's control
      const walkWeight = 6.2 * (1.3 - effControl / 105) * pitchMods.walk;
      const outWeight = 74;
      const totalWeight = hitWeight + walkWeight + outWeight;

      const isIntentionalWalk = activePitchStrategy === 'walk';
      const randVal = isIntentionalWalk ? hitWeight + walkWeight / 2 : Math.random() * totalWeight;
      resultLog += pitchMods.label;

      let runnerOn3rd = newBases.third;
      let runnerOn2nd = newBases.second;
      let runnerOn1st = newBases.first;

      if (randVal < hitWeight) {
        isHit = true;
        // HIT - Determine quality
        const singleW = 20;
        const doubleW = 4.2 * ((player.power * formModBatter * stylePower) / 55);
        const tripleW = 1.1 * ((player.speed * formModBatter * styleSpeed * weatherMods.speedMult) / 70);
        const hrW = 2.2 * ((player.power * formModBatter * stylePower) / 55) * pitchMods.hr * (0.9 + 0.1 * weatherMods.hrMult);
        const totalHitW = singleW + doubleW + tripleW + hrW;
        
        const randType = Math.random() * totalHitW;
        newHits += 1;

        player.stats.atBats += 1;
        player.stats.hits += 1;
        pitcher.stats.pitchHits += 1;

        player.gameStats.atBats += 1;
        player.gameStats.hits += 1;
        pitcher.gameStats.pitchHits += 1;

        if (randType < singleW) {
          // Single
          const canScoreFrom2nd = Math.random() < (0.48 + advanceSpeed(battingSym, runnerOn2nd) / 240);
          const canAdvanceFrom1stTo3rd = Math.random() < (0.25 + advanceSpeed(battingSym, runnerOn1st) / 240);

          if (runnerOn3rd) runs += 1;
          
          let next3rd: Player | null = null;
          let next2nd: Player | null = null;

          if (runnerOn2nd) {
            if (canScoreFrom2nd) runs += 1;
            else next3rd = runnerOn2nd;
          }

          if (runnerOn1st) {
            if (canAdvanceFrom1stTo3rd && !next3rd) next3rd = runnerOn1st;
            else next2nd = runnerOn1st;
          }

          newBases = { third: next3rd, second: next2nd, first: player };
          playKind = "single";
          const label = singleLabel();
          paShort = label.short;
          resultLog += `${batterName} ${label.log}！`;
        } else if (randType < singleW + doubleW) {
          // Double
          const canScoreFrom1st = Math.random() < (0.28 + advanceSpeed(battingSym, runnerOn1st) / 250);
          
          if (runnerOn3rd) runs += 1;
          if (runnerOn2nd) runs += 1;
          
          let next3rd: Player | null = null;
          if (runnerOn1st) {
            if (canScoreFrom1st) runs += 1;
            else next3rd = runnerOn1st;
          }

          player.stats.doubles += 1;
          player.gameStats.doubles += 1;
          newBases = { third: next3rd, second: player, first: null };
          playKind = "double";
          const label = doubleLabel();
          paShort = label.short;
          resultLog += `${batterName} ${label.log}！`;
        } else if (randType < singleW + doubleW + tripleW) {
          // Triple
          if (runnerOn3rd) runs += 1;
          if (runnerOn2nd) runs += 1;
          if (runnerOn1st) runs += 1;

          player.stats.triples += 1;
          player.gameStats.triples += 1;
          newBases = { first: null, second: null, third: player };
          playKind = "triple";
          const label = tripleLabel();
          paShort = label.short;
          resultLog += `${batterName} ${label.log}！！！`;
        } else {
          // HR
          const runnersOn = (runnerOn3rd ? 1 : 0) + (runnerOn2nd ? 1 : 0) + (runnerOn1st ? 1 : 0);
          runs = 1 + runnersOn;
          playKind = "homeRun";

          player.stats.homeRuns += 1;
          pitcher.stats.pitchHrs += 1;
          player.gameStats.homeRuns += 1;
          pitcher.gameStats.pitchHrs += 1;
          newBases = { first: null, second: null, third: null };
          const direction = homeRunDirection();
          paShort = direction.short;
          resultLog += `${batterName} ${direction.log}${homeRunName(runnersOn)}！！！`;
        }
      } else if (randVal < hitWeight + walkWeight) {
        isWalk = true;
        // WALK / HIT-BY-PITCH
        const walkNameStr = isIntentionalWalk ? "敬遠四球" : Math.random() < 0.85 ? "四球" : "死球";
        playKind = isIntentionalWalk ? "intentionalWalk" : walkNameStr === "死球" ? "hitByPitch" : "walk";
        paShort = isIntentionalWalk ? "敬遠" : walkNameStr;
        resultLog += `${batterName} ${walkNameStr}！`;

        player.stats.walks = (player.stats.walks || 0) + 1;
        player.gameStats.walks = (player.gameStats.walks || 0) + 1;
        pitcher.stats.pitchWalks = (pitcher.stats.pitchWalks || 0) + 1;
        pitcher.gameStats.pitchWalks = (pitcher.gameStats.pitchWalks || 0) + 1;

        let nextThird = runnerOn3rd;
        let nextSecond = runnerOn2nd;
        let nextFirst = player;

        if (runnerOn1st) {
          nextSecond = runnerOn1st;
          if (runnerOn2nd) {
            nextThird = runnerOn2nd;
            if (runnerOn3rd) {
              runs += 1; // Forced run
            }
          }
        } else {
          nextFirst = player;
          nextSecond = runnerOn2nd;
          nextThird = runnerOn3rd;
        }
        newBases = { third: nextThird, second: nextSecond, first: nextFirst };
      } else {
        // OUT
        const koChance = Math.max(0.01, Math.min(0.40, 0.12 * (2.2 - (player.contact * formModBatter * styleContact) / 50) * (0.8 + effVelo / 120 + effMovement / 120)));
        isStrikeout = Math.random() < koChance;
        isError = !isStrikeout && Math.random() < outOfPositionErrorChance(FIELDING_ERROR_CHANCE, inaptFielders) * coachMods[fieldingSymNow].errorMult * weatherMods.errorMult;

        if (isError) {
          // 野手のエラー: 打者は出塁（安打ではない）、走者は1つずつ進塁
          const fielders = opposingTeam.players
            .map((fp, idx) => ({ fp, idx, pos: getPlayerCurrentPositionIndex(fp, idx) }))
            .filter(({ fp, pos }) => fp && pos !== 8);
          const erring = pickErringFielder<(typeof fielders)[number]>(fielders.map((f) => ({ item: f, inapt: isOutOfPosition(fieldingSymNow, f.fp, f.idx) })));
          const fielderLabel = erring ? `${getFullPositionName(getPositionName(erring.pos))}の${erring.fp.name}` : "野手";
          if (runnerOn3rd) runs += 1;
          newBases = {
            third: runnerOn2nd,
            second: runnerOn1st,
            first: { ...player, reachedOnError: true },
          };
          playKind = "error";
          paShort = erring ? `${getPositionName(erring.pos)}エラー出塁` : "エラー出塁";
          resultLog += `${batterName} の打球を${fielderLabel}がエラー！打者は出塁`;

          player.stats.atBats += 1;
          player.gameStats.atBats += 1;
        } else {
          newOuts += 1;
          playKind = isStrikeout ? "strikeout" : "out";
          const label = isStrikeout ? strikeoutLabel() : outLabel();
          paShort = label.short;
          resultLog += `${batterName} ${label.log}！`;

        player.stats.atBats += 1;
        player.stats.outs += 1;
        pitcher.stats.pitchOuts += 1;
        if (isStrikeout) pitcher.stats.pitchStrikeouts = (pitcher.stats.pitchStrikeouts || 0) + 1;

        player.gameStats.atBats += 1;
        player.gameStats.outs += 1;
        pitcher.gameStats.pitchOuts += 1;
        }
      }
    }
    
    currentTeam.batterIndex = (currentTeam.batterIndex + 1) % 9;

    if (runs > 0) {
      const scorers = findScoringRunners(bases, player, newBases, runs);
      const earned = countEarnedRuns(scorers, outs, getInningErrorOuts(), isError);
      // エラーによる得点には打点が付かない
      if (!isError) {
      player.stats.rbis += runs;
      player.gameStats.rbis += runs;
      }
      pitcher.stats.pitchEarnedRuns = getEarnedRuns(pitcher.stats) + earned;
      pitcher.gameStats.pitchEarnedRuns = getEarnedRuns(pitcher.gameStats) + earned;
      pitcher.stats.pitchRuns += runs;
      pitcher.gameStats.pitchRuns += runs;
      if (earned < runs) resultLog += `（自責点${earned}）`;
    }
    if (isError) {
      inningErrorOutsRef.current = { key: halfInningKey, count: getInningErrorOuts() + 1 };
    }

    // この試合の打席結果・投球数を記録（試合中の打者／投手カードに表示）
    const kind: PlayKind = isStrikeout ? "strikeout" : playKind;
    const plateLabel = paShort || (kind === "strikeout" ? "三振" : "凡退");
    const rbiThisPlate = runs > 0 && !isError ? runs : 0;
    player.gameStats = {
      ...player.gameStats,
      plateResults: [
        ...(player.gameStats.plateResults ?? []),
        rbiThisPlate > 0 ? `${plateLabel}（${rbiThisPlate}打点）` : plateLabel,
      ],
    };
    pitcher.gameStats = {
      ...pitcher.gameStats,
      pitchCount: (pitcher.gameStats.pitchCount ?? 0) + pitchesForPlateAppearance(kind),
      battersFaced: (pitcher.gameStats.battersFaced ?? 0) + 1,
      pitchStrikeouts: (pitcher.gameStats.pitchStrikeouts ?? 0) + (kind === "strikeout" ? 1 : 0),
    };

    currentTeam.players[bIdx] = player;
    opposingTeam.players[pIdx] = pitcher;

    // 通算はロースターにも随時反映（二軍落ち後も名鑑で見られるように）
    const mergeCareerToRoster = (teamObj: typeof currentTeam, ...updated: Player[]) => {
      const map = new Map(updated.map((p) => [p.id, p]));
      return {
        ...teamObj,
        roster: teamObj.roster.map((rp) => {
          const u = map.get(rp.id);
          return u?.stats ? { ...rp, name: u.name, stats: { ...u.stats } } : rp;
        }),
      };
    };
    currentTeam = mergeCareerToRoster(currentTeam, player);
    opposingTeam = mergeCareerToRoster(opposingTeam, pitcher);

    let newScoreA = isTop ? teamA.score + runs : teamA.score;
    let newScoreB = !isTop ? teamB.score + runs : teamB.score;
    trackLeadChange(teamA.score, teamB.score, newScoreA, newScoreB, pitcher.id);

    // 実況用の流れを更新（半イニング・チーム出塁・投手の連続三振）
    const batSym = isTop ? "A" : "B";
    const batterReached =
      kind === "homeRun" || [newBases.first, newBases.second, newBases.third].some((r) => r?.id === player.id);
    const prevFlow =
      halfInningFlowRef.current.key === halfInningKey ? halfInningFlowRef.current : emptyHalfInningFlow(halfInningKey);
    const flow: HalfInningFlow = {
      key: halfInningKey,
      batters: prevFlow.batters + 1,
      reached: prevFlow.reached + (batterReached ? 1 : 0),
      runs: prevFlow.runs + runs,
      hitStreak: isHit ? prevFlow.hitStreak + 1 : 0,
    };
    halfInningFlowRef.current = flow;
    gameReachedRef.current = {
      ...gameReachedRef.current,
      [batSym]: gameReachedRef.current[batSym] + (batterReached ? 1 : 0),
    };
    const prevStreak = strikeoutStreakRef.current;
    const strikeoutStreak =
      kind === "strikeout" ? (prevStreak.pitcherId === pitcher.id ? prevStreak.streak + 1 : 1) : 0;
    strikeoutStreakRef.current = { pitcherId: pitcher.id, streak: strikeoutStreak };

    const hitsA = isTop ? newHits : teamA.hits;
    const hitsB = isTop ? teamB.hits : newHits;
    const gameEndSummary = () => {
      const aWins = newScoreA > newScoreB;
      return ` → ${describeGameEnd({
        winnerName: aWins ? teamA.name : teamB.name,
        winnerScore: Math.max(newScoreA, newScoreB),
        loserScore: Math.min(newScoreA, newScoreB),
        loserHits: aWins ? hitsB : hitsA,
        loserReached: aWins ? gameReachedRef.current.B : gameReachedRef.current.A,
        inning,
      })}`;
    };

    // Check Walk-off
    let gameEnded = false;
    if (!isTop && inning >= 9) {
      if (newScoreB > newScoreA) {
        setGameOver(true);
        gameEnded = true;
        resultLog += ` → ${describeWalkOff(kind, runs, teamB.score < teamA.score, basesBefore.first && basesBefore.second && basesBefore.third)}`;
        walkOff = true;
      }
    }

    const phrases = describePlay({
      kind,
      isHit,
      inning,
      outsBefore: outs,
      outsAfter: newOuts,
      basesBefore,
      runnersLeft: newOuts >= 3 ? runnersCount({ first: !!newBases.first, second: !!newBases.second, third: !!newBases.third }) : 0,
      runs,
      battingBefore: isTop ? teamA.score : teamB.score,
      fieldingScore: isTop ? teamB.score : teamA.score,
      battingTeamName: currentTeam.name,
      teamHitsAfter: newHits,
      teamReachedAfter: gameReachedRef.current[batSym],
      half: flow,
      batterBefore,
      batterAfter: toGameLine(player.gameStats),
      pitcherStrikeouts: pitcher.gameStats.pitchStrikeouts ?? 0,
      pitcherStrikeoutStreak: strikeoutStreak,
      isLeadoffOfGame: inning === 1 && outs === 0 && bIdx === 0 && flow.batters === 1,
      isWalkOff: walkOff,
    });
    if (phrases.length > 0) resultLog += ` → ${phrases.join(" ")}`;
    if (walkOff) resultLog += gameEndSummary();

    let nextInning = inning;
    let nextTop = isTop;
    let finalOuts = newOuts;
    let finalBases = newBases;

    if (!walkOff && newOuts >= 3) {
      if (inning >= 9 && isTop && newScoreB > newScoreA) {
        setGameOver(true);
        gameEnded = true;
        resultLog += " (ゲームセット)" + gameEndSummary();
      }

      if (!(inning >= 9 && isTop && newScoreB > newScoreA)) {
        finalOuts = 0;
        finalBases = { first: null, second: null, third: null };

        if (!isTop) {
          // 5回裏終了以降・雨の日のみ、ごくまれに雨天コールド
          const liveDay = season?.schedule[season.currentDayIndex];
          const liveWeather = season && liveDay ? getDayWeather(season, liveDay) : null;
          const rainCall =
            !gameEnded &&
            inning >= 5 &&
            liveWeather === "雨" &&
            rollRainCalled(Math.random, RAIN_CALLED_CHANCE_PER_INNING);

          if (rainCall) {
            setGameOver(true);
            setRainCalledGame({ inning });
            gameEnded = true;
            resultLog += ` → 雨天コールド！（${inning}回終了）${newScoreA === newScoreB ? "引き分け" : gameEndSummary()}`;
            setInfo(`🌧 雨天コールド（${inning}回終了）`);
          } else if (inning >= 12 && newScoreA === newScoreB) {
            setGameOver(true);
            gameEnded = true;
            resultLog += " (引き分け終了)";
          } else if (inning >= 9 && newScoreA !== newScoreB) {
            setGameOver(true);
            gameEnded = true;
            resultLog += " (ゲームセット)" + gameEndSummary();
          } else {
            nextInning += 1;
            nextTop = true;
          }
        } else {
          nextTop = false;
        }
      }
    }

    const updatedInningScores = [...currentTeam.inningScores];
    updatedInningScores[inning - 1] = (Number(updatedInningScores[inning - 1]) || 0) + runs;

    const finalCurrentTeam = {
      ...currentTeam,
      inningScores: updatedInningScores,
      hits: newHits,
      score: currentTeam.score + runs
    };

    const isChg = !walkOff && !gameEnded && newOuts >= 3 && !isAuto && !isFastForwarding && needsDefenseReview();
    let liveBatting = finalCurrentTeam;
    let liveFielding = opposingTeam;
    let liveBases = isChg ? newBases : finalBases;
    const paInjury = maybeInjureAfterPa(Math.random, {
      weather: matchWeather,
      batterFatigue: player.fatigue,
      pitcherFatigue: pitcher.fatigue,
    });
    if (paInjury?.target === "batter") {
      const applied = applyLiveInjury(isTop ? "A" : "B", liveBatting, player.id, paInjury.games, paInjury.label, liveBases);
      liveBatting = applied.team;
      liveBases = applied.bases;
      if (applied.message) resultLog += ` ${describeInjury(applied.message)}`;
    } else if (paInjury?.target === "pitcher") {
      const applied = applyLiveInjury(isTop ? "B" : "A", liveFielding, pitcher.id, paInjury.games, paInjury.label, liveBases);
      liveFielding = applied.team;
      liveBases = applied.bases;
      if (applied.message) resultLog += ` ${describeInjury(applied.message)}`;
    }

    if (isTop) {
      setTeamA(liveBatting);
      setTeamB(liveFielding);
    } else {
      setTeamB(liveBatting);
      setTeamA(liveFielding);
    }

    if (isChg) {
      setOuts(3);
      setBases(liveBases);
      setIsInningInterval(true);
      setPendingInningState({ inning: nextInning, isTop: nextTop });
    } else {
      setOuts(walkOff ? newOuts : finalOuts);
      setBases(liveBases);
      setInning(nextInning);
      setIsTop(nextTop);
    }
    setInfo(resultLog);

    const baseStr = (newBases.third ? "3" : "") + (newBases.second ? "2" : "") + (newBases.first ? "1" : "") || "無";
    const currentInningStr = `${inning}${isTop ? '表' : '裏'}`;
    setDetailLog(prev => {
      const inningCount = prev.filter(l => l.inning === currentInningStr).length;
      return [...prev, {
        inning: currentInningStr,
        batter: batterName,
        result: resultLog,
        type: isHit ? "hit" : 
              isWalk ? "walk" : 
              isError ? "error" :
              isStrikeout ? "strikeout" : "out",
        outs: newOuts,
        base: baseStr,
        score: `${isTop ? finalCurrentTeam.score : teamA.score}-${!isTop ? finalCurrentTeam.score : teamB.score}`,
        batterNumInInning: inningCount + 1,
        battingOrder: bIdx + 1,
        runs: runs
      }];
    });
  };

  const handleSpecificSteal = (baseToStealFrom: 'first' | 'second', bypassAutoGuard = false) => {
    if (gameOver) return;
    if (isAuto && !bypassAutoGuard) return;
    if (!bases[baseToStealFrom]) {
      setInfo("その塁に走者がいません");
      return;
    }

    let newOuts = outs;
    let newBases = { ...bases };
    let stealLogs: string[] = [];
    let runs = 0;
    let earnedRuns = 0;

    let currentTeam = isTop ? { ...teamA } : { ...teamB };
    let opposingTeam = isTop ? { ...teamB } : { ...teamA };

    // Pitcher belongs to opposing team
    const pIdx = 9;
    const pitcher = { ...opposingTeam.players[pIdx] };
    if (!pitcher.stats) pitcher.stats = createInitialStats();
    if (!pitcher.gameStats) pitcher.gameStats = createInitialGameStats();

    const stealRunnerId = bases[baseToStealFrom]!.id;

    if (baseToStealFrom === 'second') {
      if (newBases.third) {
        setInfo("3塁走者がいるため二塁走者は単独盗塁できません");
        return;
      }
      const p = { ...newBases.second! };
      if (!p.stats) p.stats = createInitialStats();
      if (!p.gameStats) p.gameStats = createInitialGameStats();
      p.stats.stealAttempts += 1;
      p.gameStats.stealAttempts += 1;

      const success = getStealSuccess(effSpeed(isTop ? 'A' : 'B', p), 'third');
      if (success) {
        stealLogs.push(describeSteal(p.name, "三塁", true));
        p.stats.steals += 1;
        p.gameStats.steals += 1;
        newBases.third = p;
        newBases.second = null;
      } else {
        stealLogs.push(describeSteal(p.name, "三塁", false));
        newBases.second = null;
        newOuts += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;
      }

      const pIndex = currentTeam.players.findIndex(x => x.name === p.name);
      if (pIndex !== -1) currentTeam.players[pIndex] = p;
    }

    if (baseToStealFrom === 'first') {
      if (newBases.second) {
        setInfo("2塁走者がいるため一塁走者は単独盗塁できません");
        return;
      }
      const p = { ...newBases.first! };
      if (!p.stats) p.stats = createInitialStats();
      if (!p.gameStats) p.gameStats = createInitialGameStats();
      p.stats.stealAttempts += 1;
      p.gameStats.stealAttempts += 1;

      const success = getStealSuccess(effSpeed(isTop ? 'A' : 'B', p), 'second');
      if (success) {
        stealLogs.push(describeSteal(p.name, "二塁", true));
        p.stats.steals += 1;
        p.gameStats.steals += 1;
        newBases.second = p;
        newBases.first = null;
      } else {
        stealLogs.push(describeSteal(p.name, "二塁", false));
        newBases.first = null;
        newOuts += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;
      }

      const pIndex = currentTeam.players.findIndex(x => x.name === p.name);
      if (pIndex !== -1) currentTeam.players[pIndex] = p;
    }

    if (stealLogs.length === 0) return;

    let resultLog = stealLogs.join(" ");
    if (runs > 0) {
      resultLog += ` → ${describeScoringSituation(currentTeam.score, opposingTeam.score, runs, inning)}`;
    }
    let nextInning = inning;
    let nextTop = isTop;
    let finalOuts = newOuts;
    let finalBases = newBases;

    const updatedInningScores = [...currentTeam.inningScores];
    if (runs > 0) {
      updatedInningScores[inning - 1] = (Number(updatedInningScores[inning - 1]) || 0) + runs;
      pitcher.stats.pitchEarnedRuns = getEarnedRuns(pitcher.stats) + earnedRuns;
      pitcher.gameStats.pitchEarnedRuns = getEarnedRuns(pitcher.gameStats) + earnedRuns;
      pitcher.stats.pitchRuns += runs;
      pitcher.gameStats.pitchRuns += runs;
    }

    const finalCurrentTeam = {
      ...currentTeam,
      score: currentTeam.score + runs,
      inningScores: updatedInningScores,
    };

    opposingTeam.players[pIdx] = pitcher;

    // End of inning check
    if (newOuts >= 3) {
      resultLog += " (チェンジ)";
      finalOuts = 0;
      finalBases = { first: null, second: null, third: null };
      if (!isTop) {
        if (inning >= 12 || (inning >= 9 && teamA.score !== finalCurrentTeam.score)) {
          setGameOver(true);
        } else {
          nextInning += 1;
          nextTop = true;
        }
      } else {
        nextTop = false;
      }
    }

    const isChg = newOuts >= 3 && !gameOver && !isAuto && !isFastForwarding && needsDefenseReview();
    let liveBatting = finalCurrentTeam;
    let liveBases = isChg ? newBases : finalBases;
    const stealWeather = season && season.schedule[season.currentDayIndex]
      ? getDayWeather(season, season.schedule[season.currentDayIndex])
      : "晴れ";
    const stealRunner = liveBatting.players.find((p) => p.id === stealRunnerId) || liveBatting.roster.find((p) => p.id === stealRunnerId);
    const stealInjury = maybeInjureOnSteal(Math.random, { weather: stealWeather, runnerFatigue: stealRunner?.fatigue });
    if (stealInjury) {
      const applied = applyLiveInjury(isTop ? "A" : "B", liveBatting, stealRunnerId, stealInjury.games, stealInjury.label, liveBases);
      liveBatting = applied.team;
      liveBases = applied.bases;
      if (applied.message) resultLog += ` ${describeInjury(applied.message)}`;
    }

    if (isTop) {
      setTeamA(liveBatting);
      setTeamB(opposingTeam);
    } else {
      setTeamB(liveBatting);
      setTeamA(opposingTeam);
    }

    if (isChg) {
      setOuts(3);
      setBases(liveBases);
      setIsInningInterval(true);
      setPendingInningState({ inning: nextInning, isTop: nextTop });
    } else {
      setOuts(finalOuts);
      setBases(liveBases);
      setInning(nextInning);
      setIsTop(nextTop);
    }
    setInfo(resultLog);

    const currentInningStr = `${inning}${isTop ? '表' : '裏'}`;
    setDetailLog(prev => {
      const inningCount = prev.filter(l => l.inning === currentInningStr).length;
      return [...prev, {
        inning: currentInningStr,
        batter: "単独盗塁",
        result: resultLog,
        type: resultLog.includes("成功") ? "hit" : "out",
        outs: newOuts,
        base: (newBases.third ? "3" : "") + (newBases.second ? "2" : "") + (newBases.first ? "1" : "") || "無",
        score: `${isTop ? finalCurrentTeam.score : teamA.score}-${!isTop ? finalCurrentTeam.score : teamB.score}`,
        batterNumInInning: inningCount + 1,
        runs: runs
      }];
    });
  };

  const handleSubstitute = (benchPlayer: Player) => {
    if (!substitutionTarget) return;
    if (!assertCanManageTeam(substitutionTarget.team)) return;
    if (!substitutionTarget) return;
    performSubstitution(substitutionTarget.team, substitutionTarget.activeIndex, benchPlayer);
    setSubstitutionTarget(null);
  };
    
  /** 選手交代の本体（手動・CPU 共通）。cpuReason があれば CPU の采配として記録する */
  const performSubstitution = (team: 'A' | 'B', activeIndex: number, benchPlayer: Player, cpuReason?: string) => {
    const isTeamA = team === 'A';
    const targetTeam = isTeamA ? { ...teamA } : { ...teamB };
    const oldPlayer = targetTeam.players[activeIndex];
    const exited = exitedPlayersRef.current[team];
    if (!exited.includes(oldPlayer.id)) exited.push(oldPlayer.id);
    const entered = enteredPlayersRef.current[team];
    if (!entered.includes(benchPlayer.id)) entered.push(benchPlayer.id);
    
    // Create copies of active players and replace
    const newActivePlayers = [...targetTeam.players];
    newActivePlayers[activeIndex] = { 
      ...benchPlayer,
      // この試合に初めて出る選手は前の試合の成績を持ち込まない
      gameStats: exited.includes(benchPlayer.id) && benchPlayer.gameStats ? benchPlayer.gameStats : createInitialGameStats(),
      currentPositionIndex: getPlayerCurrentPositionIndex(oldPlayer, activeIndex)
    };

    // 交代で外れた選手の今試合成績をロースターへ残す（疲労計算用）
    const nextRoster = targetTeam.roster.map((rp) => {
      if (rp.id === oldPlayer.id) {
        return {
          ...rp,
          stats: oldPlayer.stats,
          gameStats: oldPlayer.gameStats,
          condition: oldPlayer.condition,
          conditionGamesLeft: oldPlayer.conditionGamesLeft,
          fatigue: oldPlayer.fatigue,
          daysSinceLastPitch: oldPlayer.daysSinceLastPitch,
          daysSinceLastPlay: oldPlayer.daysSinceLastPlay,
        };
      }
      if (rp.id === benchPlayer.id) {
        return { ...rp, ...ensureConditionFields(benchPlayer) };
      }
      return rp;
    });
    
    // Update team state and sync storage via saveTeamState
    saveTeamState(team, newActivePlayers, nextRoster);
    
    // If pitcher is replaced (activeIndex === 9)
    const isPitcherChange = activeIndex === 9;
    const isPinchRunner = !isPitcherChange && (
      (bases.first && bases.first.id === oldPlayer.id) ||
      (bases.second && bases.second.id === oldPlayer.id) ||
      (bases.third && bases.third.id === oldPlayer.id)
    );
    
    const baseMsg = isPitcherChange 
      ? `【交代】投手 ${oldPlayer.name} に代わりまして ${benchPlayer.name}（${displayPitcherRole(benchPlayer.pitcherRole)}）が登板します。`
      : (isPinchRunner
          ? `【交代】走者 ${oldPlayer.name} に代わりまして 代走 ${benchPlayer.name} が起用されます。`
          : isInningInterval
            ? `【守備交代】${oldPlayer.name} に代わりまして ${benchPlayer.name} が${getPositionName(getPlayerCurrentPositionIndex(oldPlayer, activeIndex))}に入ります。`
          : `【交代】${oldPlayer.name} に代わりまして 代打 ${benchPlayer.name} が入ります。`
        );
    const changeMsg = cpuReason ? `${baseMsg}（${targetTeam.name}ベンチ：${cpuReason}）` : baseMsg;
    const record: SubstitutionRecord = {
      slot: activeIndex,
      outId: oldPlayer.id,
      inId: benchPlayer.id,
      label: isPitcherChange ? '投' : isPinchRunner ? '走' : isInningInterval ? '守' : '打',
      posIndex: getPlayerCurrentPositionIndex(oldPlayer, activeIndex),
      halfInning: halfInningKey,
    };
    setSubstitutionLog((prev) => ({ ...prev, [team]: [...prev[team], record] }));
      
    setInfo(changeMsg);
    
    const incoming = newActivePlayers[activeIndex];
    setBases(prevBases => {
      const nextBases = { ...prevBases };
      // 代走はエラー出塁の扱いを引き継ぐ
      if (nextBases.first && nextBases.first.id === oldPlayer.id) nextBases.first = { ...incoming, reachedOnError: nextBases.first.reachedOnError };
      if (nextBases.second && nextBases.second.id === oldPlayer.id) nextBases.second = { ...incoming, reachedOnError: nextBases.second.reachedOnError };
      if (nextBases.third && nextBases.third.id === oldPlayer.id) nextBases.third = { ...incoming, reachedOnError: nextBases.third.reachedOnError };
      return nextBases;
    });

    // Write to detail log
    const currentInningStr = `${inning}${isTop ? '表' : '裏'}`;
    setDetailLog(prev => {
      const inningCount = prev.filter(l => l.inning === currentInningStr).length;
      return [...prev, {
        inning: currentInningStr,
        batter: "選手交代",
        result: changeMsg,
        type: "walk", // visual highlight color in logger
        outs: outs,
        base: (bases.third ? "3" : "") + (bases.second ? "2" : "") + (bases.first ? "1" : "") || "無",
        score: `${teamA.score}-${teamB.score}`,
        batterNumInInning: inningCount + 1,
        runs: 0
      }];
    });
  };

  const handleSteal = (bypassAutoGuard = false) => {
    if (gameOver) return;
    if (isAuto && !bypassAutoGuard) return;
    if (!canAttemptSteal(bases)) {
      setInfo("盗塁できる走者がいません（本盗はできません）");
      return;
    }

    let newOuts = outs;
    let newBases = { ...bases };
    let stealLogs: string[] = [];
    let runs = 0;
    let earnedRuns = 0;

    let currentTeam = isTop ? { ...teamA } : { ...teamB };
    let opposingTeam = isTop ? { ...teamB } : { ...teamA };

    // Pitcher belongs to opposing team (9th batting index slot, index 8)
    const pIdx = 9;
    const pitcher = { ...opposingTeam.players[pIdx] };
    if (!pitcher.stats) pitcher.stats = createInitialStats();
    if (!pitcher.gameStats) pitcher.gameStats = createInitialGameStats();
    const stealDay = season?.schedule[season.currentDayIndex];
    const stealWeatherMult = getWeatherGameMods(season && stealDay ? getDayWeather(season, stealDay) : "晴れ").speedMult;

    const doubleStealIds = [bases.second?.id, bases.first?.id].filter((id): id is string => !!id);

    // 前の走者から走る（本盗はしないので三塁走者は動かない）
    // 2nd to 3rd (only if 3rd is empty)
    if (newOuts < 3 && newBases.second && !newBases.third) {
      const p = { ...newBases.second };
      if (!p.stats) p.stats = createInitialStats();
      if (!p.gameStats) p.gameStats = createInitialGameStats();
      p.stats.stealAttempts += 1;
      p.gameStats.stealAttempts += 1;

      const success = getStealSuccess(effSpeed(isTop ? 'A' : 'B', p) * stealWeatherMult, 'third');
      if (success) {
        stealLogs.push(describeSteal(p.name, "三塁", true));
        p.stats.steals += 1;
        p.gameStats.steals += 1;
        newBases.third = p;
        newBases.second = null;
      } else {
        stealLogs.push(describeSteal(p.name, "三塁", false));
        newBases.second = null;
        newOuts += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;
      }

      const pIndex = currentTeam.players.findIndex(x => x.name === p.name);
      if (pIndex !== -1) currentTeam.players[pIndex] = p;
    }

    // 1st to 2nd (only if 2nd is/was empty)
    if (newOuts < 3 && newBases.first && !newBases.second) {
      const p = { ...newBases.first };
      if (!p.stats) p.stats = createInitialStats();
      if (!p.gameStats) p.gameStats = createInitialGameStats();
      p.stats.stealAttempts += 1;
      p.gameStats.stealAttempts += 1;

      const success = getStealSuccess(effSpeed(isTop ? 'A' : 'B', p) * stealWeatherMult, 'second');
      if (success) {
        stealLogs.push(describeSteal(p.name, "二塁", true));
        p.stats.steals += 1;
        p.gameStats.steals += 1;
        newBases.second = p;
        newBases.first = null;
      } else {
        stealLogs.push(describeSteal(p.name, "二塁", false));
        newBases.first = null;
        newOuts += 1;
        pitcher.stats.pitchOuts += 1;
        pitcher.gameStats.pitchOuts += 1;
      }

      const pIndex = currentTeam.players.findIndex(x => x.name === p.name);
      if (pIndex !== -1) currentTeam.players[pIndex] = p;
    }

    if (stealLogs.length === 0) return;

    let resultLog = stealLogs.join(" ");
    if (runs > 0) {
      resultLog += ` → ${describeScoringSituation(currentTeam.score, opposingTeam.score, runs, inning)}`;
    }
    let nextInning = inning;
    let nextTop = isTop;
    let finalOuts = newOuts;
    let finalBases = newBases;

    const updatedInningScores = [...currentTeam.inningScores];
    if (runs > 0) {
      updatedInningScores[inning - 1] = (Number(updatedInningScores[inning - 1]) || 0) + runs;
      pitcher.stats.pitchEarnedRuns = getEarnedRuns(pitcher.stats) + earnedRuns;
      pitcher.gameStats.pitchEarnedRuns = getEarnedRuns(pitcher.gameStats) + earnedRuns;
      pitcher.stats.pitchRuns += runs;
      pitcher.gameStats.pitchRuns += runs;
    }

    const finalCurrentTeam = {
      ...currentTeam,
      score: currentTeam.score + runs,
      inningScores: updatedInningScores,
    };

    opposingTeam.players[pIdx] = pitcher;

    // End of inning check
    if (newOuts >= 3) {
      resultLog += " (チェンジ)";
      finalOuts = 0;
      finalBases = { first: null, second: null, third: null };
      if (!isTop) {
        if (inning >= 12 || (inning >= 9 && teamA.score !== finalCurrentTeam.score)) {
          setGameOver(true);
        } else {
          nextInning += 1;
          nextTop = true;
        }
      } else {
        nextTop = false;
      }
    }

    const isChg = newOuts >= 3 && !gameOver && !isAuto && !isFastForwarding && needsDefenseReview();
    let liveBatting = finalCurrentTeam;
    let liveBases = isChg ? newBases : finalBases;
    const doubleStealWeather = season && season.schedule[season.currentDayIndex]
      ? getDayWeather(season, season.schedule[season.currentDayIndex])
      : "晴れ";
    for (const runnerId of doubleStealIds) {
      const runner = liveBatting.players.find((p) => p.id === runnerId) || liveBatting.roster.find((p) => p.id === runnerId);
      const stealInjury = maybeInjureOnSteal(Math.random, { weather: doubleStealWeather, runnerFatigue: runner?.fatigue });
      if (!stealInjury) continue;
      const applied = applyLiveInjury(isTop ? "A" : "B", liveBatting, runnerId, stealInjury.games, stealInjury.label, liveBases);
      liveBatting = applied.team;
      liveBases = applied.bases;
      if (applied.message) resultLog += ` ${describeInjury(applied.message)}`;
    }

    if (isTop) {
      setTeamA(liveBatting);
      setTeamB(opposingTeam);
    } else {
      setTeamB(liveBatting);
      setTeamA(opposingTeam);
    }

    if (isChg) {
      setOuts(3);
      setBases(liveBases);
      setIsInningInterval(true);
      setPendingInningState({ inning: nextInning, isTop: nextTop });
    } else {
      setOuts(finalOuts);
      setBases(liveBases);
      setInning(nextInning);
      setIsTop(nextTop);
    }
    setInfo(resultLog);

    const currentInningStr = `${inning}${isTop ? '表' : '裏'}`;
    setDetailLog(prev => {
      const inningCount = prev.filter(l => l.inning === currentInningStr).length;
      return [...prev, {
        inning: currentInningStr,
        batter: "盗塁企図",
        result: resultLog,
        type: resultLog.includes("成功") ? "hit" : "out",
        outs: newOuts,
        base: (newBases.third ? "3" : "") + (newBases.second ? "2" : "") + (newBases.first ? "1" : "") || "無",
        score: `${isTop ? finalCurrentTeam.score : teamA.score}-${!isTop ? finalCurrentTeam.score : teamB.score}`,
        batterNumInInning: inningCount + 1,
        runs: runs
      }];
    });
  };

  const proceedToNextInning = () => {
    if (!pendingInningState) return;
    setInning(pendingInningState.inning);
    setIsTop(pendingInningState.isTop);
    setOuts(0);
    setBases({ first: null, second: null, third: null });
    setIsInningInterval(false);
    setPendingInningState(null);
    setInfo(`${pendingInningState.inning}回${pendingInningState.isTop ? "表" : "裏"}の攻撃`);
  };

  const toggleAuto = () => {
    if (isAuto) {
      setIsAuto(false);
      return;
    }
    skipThroughCurrentChanceRef.current = hasScoringPositionRunner;
    setIsAuto(true);
  };

  const hasScoringPositionRunner = !!(bases.second || bases.third);
  const userTeamIsBatting = (isTop ? controlModeA : controlModeB) === "manual";

  const stopSkip = () => {
    setIsFastForwarding(false);
    setSkipStopsOnChance(false);
  };

  const pauseAutoForChanceOrPinch = () => {
    skipThroughCurrentChanceRef.current = false;
    setIsAuto(false);
    stopSkip();
    setInfo(
      userTeamIsBatting
        ? "チャンスで自動進行を止めました。作戦・代打・盗塁を自分で選べます。"
        : "ピンチで自動進行を止めました。配球・継投を自分で選べます。",
    );
  };

  const shouldPauseAutoForChanceOrPinch = () => {
    if (gameOver || isInningInterval) return false;
    if (isFastForwarding && !skipStopsOnChance) return false;
    if (!hasScoringPositionRunner) {
      skipThroughCurrentChanceRef.current = false;
      return false;
    }
    return !skipThroughCurrentChanceRef.current;
  };

  const startSkip = (stopOnChance: boolean) => {
    skipThroughCurrentChanceRef.current = stopOnChance && hasScoringPositionRunner;
    setSkipStopsOnChance(stopOnChance);
    setIsFastForwarding(true);
  };

  const triggerNextPlay = (isGlobalFast: boolean) => {
    if (gameOver) return;

    if (isInningInterval) {
      proceedToNextInning();
      return;
    }

    const currentControlMode = isTop ? controlModeA : controlModeB;
    let attemptedSteal = false;

    // Automate stealing decisions if the batting team is auto
    if (currentControlMode === 'auto' || isGlobalFast) {
      if (bases.first || bases.second || bases.third) {
        let stealBase: 'first' | 'second' | null = null;
        const runSpeed = (runner: Player | null) => effSpeed(isTop ? 'A' : 'B', runner);

        if (bases.second && !bases.third) {
          if (runSpeed(bases.second) >= 70 && Math.random() < 0.15) {
            stealBase = 'second';
          } else if (runSpeed(bases.second) >= 50 && Math.random() < 0.08) {
            stealBase = 'second';
          }
        } else if (bases.first && !bases.second) {
          if (runSpeed(bases.first) >= 75 && Math.random() < 0.25) {
            stealBase = 'first';
          } else if (runSpeed(bases.first) >= 55 && Math.random() < 0.15) {
            stealBase = 'first';
          } else if (runSpeed(bases.first) >= 35 && Math.random() < 0.05) {
            stealBase = 'first';
          }
        } else if (bases.first && bases.second && !bases.third) {
          if (runSpeed(bases.first) >= 60 && runSpeed(bases.second) >= 60 && Math.random() < 0.08) {
            handleSteal(true);
            attemptedSteal = true;
          }
        }

        if (stealBase && !attemptedSteal) {
          handleSpecificSteal(stealBase, true);
          attemptedSteal = true;
        }
      }
    }

    if (!attemptedSteal) {
      step();
    }
  };

  const triggerNextPlayRef = useRef<(isGlobalFast: boolean) => void>(triggerNextPlay);
  useEffect(() => {
    triggerNextPlayRef.current = triggerNextPlay;
  });

  useEffect(() => {
    if (gameOver || !hasLiveMatchSlot || isPlaceholderMatch || showPregameOrderModal) {
      if (isFastForwarding) stopSkip();
      return;
    }

    if (isFastForwarding) {
      if (shouldPauseAutoForChanceOrPinch()) {
        pauseAutoForChanceOrPinch();
        return;
      }
      const timer = window.setTimeout(() => {
        triggerNextPlayRef.current(true);
      }, 0);
      return () => {
        window.clearTimeout(timer);
      };
    }
  }, [
    isFastForwarding,
    skipStopsOnChance,
    gameOver,
    hasLiveMatchSlot,
    isPlaceholderMatch,
    showPregameOrderModal,
    isTop,
    bases,
    outs,
    inning,
    isInningInterval,
    teamA.score,
    teamB.score,
    teamA.batterIndex,
    teamB.batterIndex,
  ]);

  useEffect(() => {
    if (gameOver) return;
    if (isFastForwarding) return;
    // 自軍オフ日は matchId が消え両軍 auto になるため、ここで止めないと「試合なし」相手で試合が進む
    if (!hasLiveMatchSlot || isPlaceholderMatch || showPregameOrderModal) {
      if (autoTimerRef.current) {
        clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      if (isAuto) setIsAuto(false);
      return;
    }

    if (isAuto) {
      if (shouldPauseAutoForChanceOrPinch()) {
        pauseAutoForChanceOrPinch();
        return;
      }
      const intervalId = window.setInterval(() => {
        triggerNextPlayRef.current(true);
      }, 700);
      autoTimerRef.current = intervalId;
      return () => {
        window.clearInterval(intervalId);
        autoTimerRef.current = null;
      };
    }

    const battingMode = isTop ? controlModeA : controlModeB;
    const fieldingMode = !isTop ? controlModeA : controlModeB;
    if (battingMode === 'auto' && fieldingMode === 'auto') {
      if (shouldPauseAutoForChanceOrPinch()) {
        pauseAutoForChanceOrPinch();
        return;
      }
      const intervalId = window.setInterval(() => {
        triggerNextPlayRef.current(false);
      }, 1500);
      return () => {
        window.clearInterval(intervalId);
      };
    }
  }, [
    isAuto,
    isFastForwarding,
    gameOver,
    hasLiveMatchSlot,
    isPlaceholderMatch,
    showPregameOrderModal,
    isTop,
    controlModeA,
    controlModeB,
    bases,
  ]);

  /** 球団のスタメンをローテ・起用・欠場補填で整えて保存する */
  const prepareTeamLineup = (
    teamId: TeamId,
    previousStarterId: string,
    opponentStarter: Player | undefined,
    notices: string[],
  ): { players: Player[]; roster: Player[] } => {
    const name = season ? getTeamName(season, teamId) : teamId;
    let roster = assignDefaultUsages(readStoredRoster(teamId), readStoredPlayers(teamId).map((p) => p.id));
    let players = readStoredPlayers(teamId);
    if (players.length < 10) players = loadStarters(teamId, roster);

    const withRotationStarter = (pl: Player[], ros: Player[], prevId: string) => {
      const next = pickNextRotationStarter(ros, prevId);
      if (!next) return pl;
      const nextPlayers = [...pl];
      nextPlayers[9] = {
        ...next,
        currentPositionIndex: pl[9] ? getPlayerCurrentPositionIndex(pl[9], 9) : 9,
      };
      return nextPlayers;
    };

    const repairLineup = (pl: Player[], ros: Player[]) => {
      const isAvailable = (p: Player) => (p.rosterStatus || "二軍") === "一軍" && !isIll(p) && !isInjured(p);
      const used = new Set(pl.map((p) => p.id));
      return pl.map((p, idx) => {
        if (idx === 9 || p.id.startsWith("dummy-") || p.id.startsWith("placeholder-")) return p;
        const rp = ros.find((r) => r.id === p.id);
        if (!rp || isAvailable(rp)) return p;
        const posIdx = getPlayerCurrentPositionIndex(p, idx);
        const sub = ros
          .filter((c) => isAvailable(c) && !used.has(c.id) && !(c.isPitcher || c.position === "投") && canPlayerPlayPosition(c, posIdx))
          .sort((a, b) => (b.contact + b.power + b.speed) - (a.contact + a.power + a.speed))[0];
        const posName = getFullPositionName(getPositionName(posIdx));
        if (!sub) {
          notices.push(`${name}: ${p.name}の代わりに${posName}を守れる選手がいません（オーダーを設定してください）`);
          return {
            id: `dummy-${Math.random()}`,
            name: "未設定",
            contact: 0, power: 0, speed: 0,
            position: p.position || "野",
            isPitcher: false,
            stats: createInitialStats(),
            rosterStatus: "一軍" as const,
            currentPositionIndex: posIdx,
          };
        }
        used.add(sub.id);
        notices.push(`${name}: ${p.name}に代わり${sub.name}が${posName}でスタメン`);
        return { ...sub, currentPositionIndex: posIdx };
      });
    };

    const repaired = repairLineup(withRotationStarter(players, roster, previousStarterId), roster);
    const usage = applyFielderUsageToLineup({
      players: repaired,
      roster,
      opponentThrows: opponentStarter?.throws === "左" ? "左" : "右",
      positionIndexOf: getPlayerCurrentPositionIndex,
      positionName: (posIdx) => getFullPositionName(getPositionName(posIdx)),
    });
    notices.push(...usage.notices.map((n) => `${name}: 【起用】${n}`));
    const nextRoster = autoAssignGameDayBench(roster, usage.players);
    const synced = usage.players.map((p) => {
      const rp = nextRoster.find((r) => r.id === p.id) || p;
      return {
        ...ensureConditionFields(rp),
        currentPositionIndex: p.currentPositionIndex,
        gameStats: createInitialGameStats(),
      };
    });
    writeStoredRoster(teamId, nextRoster);
    writeStoredPlayers(teamId, synced);
    return { players: synced, roster: nextRoster };
  };

  /**
   * 日程を進めて次の自軍戦を探す（試合スロットがなくても可）。
   * レギュラー消化後は CS / 日本シリーズを自動で継ぎ足す。
   */
  const progressSeasonToNextUserGame = (from: SeasonState, notices: string[]) => {
    let next = maybeAdvancePostseason(from);
    const watchingNow = (s: SeasonState) =>
      !isSeasonComplete(s) && (s.phase ?? "regular") !== "regular" && !userExpectedToPlayAgain(s);
    // 当日の未消化を消化（自軍戦が残っていれば残す）
    const todayUg = userGameToday(next);
    if (todayUg && !next.completedGameIds.includes(todayUg.id)) {
      next = simAllPendingOnDay(next, next.currentDayIndex, notices, true);
      next = maybeAdvancePostseason(next);
      return { next, foundUser: true as const };
    }
    if (watchingNow(next)) {
      return { next, foundUser: false as const };
    }
    next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
    next = maybeAdvancePostseason(next);
    if (watchingNow(next)) {
      return { next, foundUser: false as const };
    }

    let day = next.currentDayIndex + 1;
    let maxDay = next.schedule.length;
    let guard = 0;
    while (day < maxDay && guard < 400) {
      guard += 1;
      advanceAllTeamsOneDay(next, notices);
      next = advanceToDay(next, day);
      notices.push(...interleagueNoticesForDay(next.schedule, day));
      next = maybeAdvancePostseason(next);
      maxDay = next.schedule.length;
      const ug = userGameToday(next);
      if (ug && !next.completedGameIds.includes(ug.id)) {
        next = simAllPendingOnDay(next, day, notices, true);
        next = maybeAdvancePostseason(next);
        return { next, foundUser: true as const };
      }
      if (watchingNow(next)) {
        return { next, foundUser: false as const };
      }
      next = simAllPendingOnDay(next, day, notices, false);
      next = maybeAdvancePostseason(next);
      if (watchingNow(next)) {
        return { next, foundUser: false as const };
      }
      maxDay = next.schedule.length;
      day += 1;
    }
    next = maybeAdvancePostseason(next);
    return { next, foundUser: false as const };
  };

  const persistCurrentMatchRosters = (): string[] => {
    if (!matchAwayId || !matchHomeId) return [];
    const notices: string[] = [];
    const restoreExhibitionStats = (roster: Player[]): Player[] => {
      if (matchOfficialRef.current) return roster;
      return roster.map((p) => {
        const snap = matchStatsSnapRef.current[p.id];
        return snap ? { ...p, stats: { ...snap } } : p;
      });
    };
    const saveSide = (teamId: TeamId, team: Team, coach: typeof coaches.A) => {
      const placed = gameOver
        ? placeInjuredPlayersOnList(restoreExhibitionStats(team.roster), FIRST_TEAM_MAX_SLOTS)
        : { roster: restoreExhibitionStats(team.roster), notices: [] as string[] };
      writeStoredRoster(teamId, placed.roster);
      writeStoredPlayers(
        teamId,
        restoreExhibitionStats(team.players).map((p) => {
          const r = placed.roster.find((x) => x.id === p.id);
          return r ? { ...p, ...r, currentPositionIndex: p.currentPositionIndex } : p;
        }),
      );
      writeStoredCoaches(teamId, coach);
      if (season) notices.push(...placed.notices.map((n) => `${getTeamName(season, teamId)}: ${n}`));
    };
    saveSide(matchAwayId, teamA, coaches.A);
    saveSide(matchHomeId, teamB, coaches.B);
    return notices;
  };

  const resetLiveGameFlags = () => {
    setInning(1);
    setIsTop(true);
    setOuts(0);
    setBases({ first: null, second: null, third: null });
    inningErrorOutsRef.current = { key: "", count: 0 };
    resetGameCommentary();
    setGameOver(false);
    setRainCalledGame(null);
    setDetailLog([]);
    setIsAuto(false);
    setIsFastForwarding(false);
    setIsInningInterval(false);
    setPendingInningState(null);
    setShowGameReport(false);
    setShowPregameOrderModal(false);
  };

  /**
   * 試合終了後の「次の試合」:
   * 同日の他カードだけ消化してホームへ戻る（他球団の結果を確認できるようにする）
   */
  const wrapUpAfterGame = () => {
    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (!season) {
      setInfo("シーズンが開始されていません");
      return;
    }

    const notices: string[] = [];
    notices.push(...persistCurrentMatchRosters());

    let next = season;
    if (matchGameId && matchHomeId && matchAwayId && gameOver && !next.completedGameIds.includes(matchGameId)) {
      next = recordResult(next, matchHomeId, matchAwayId, teamB.score, teamA.score, matchGameId, {
        rainCalled: !!rainCalledGame,
        calledAfterInning: rainCalledGame?.inning,
      });
    }

    next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
    next = maybeAdvancePostseason(next);
    notices.push(...interleagueNoticesForDay(next.schedule, next.currentDayIndex));

    saveSeasonState(next);
    setSeason(next);
    setDayAdvanceNotices(notices.slice(0, 50));
    setGameDayNotices(
      notices
        .filter(
          (n) =>
            n.includes("【起用】") ||
            n.includes("代わり") ||
            n.includes("成長") ||
            n.includes("衰退") ||
            n.includes("体調") ||
            n.includes("故障") ||
            n.includes("負傷") ||
            n.includes("【交流戦") ||
            n.includes("【他カード】"),
        )
        .slice(0, 30),
    );

    setMatchAwayId(null);
    setMatchHomeId(null);
    setMatchGameId(null);
    setTeamA(placeholderTeam(getTeamName(next, next.userTeamId)));
    setTeamB(placeholderTeam("試合なし"));
    setCoaches({ A: [], B: [] });
    resetLiveGameFlags();
    setActiveTab("home");

    const day = next.schedule[next.currentDayIndex];
    const otherDone = notices.filter((n) => n.includes("【他カード】")).length;
    if (isSeasonComplete(next)) {
      setInfo("日本シリーズまで完了。オフシーズンへ進みます");
    } else if (otherDone > 0) {
      setInfo(
        `${day ? formatScheduleDayLabel(day) + "　" : ""}他カード ${otherDone}試合の結果を反映しました。確認後「次の自軍戦日へ進む」で先へ進めます`,
      );
    } else {
      setInfo(
        `${day ? formatScheduleDayLabel(day) + "　" : ""}自軍戦のない日です。「次の自軍戦日へ進む」かスキップで先へ進んでください`,
      );
    }
  };

  /**
   * オフ日など: 他カードをすぐ消化し、次の自軍戦日まで進めてホームにロードする
   * （最終確認は出さない。自軍戦が用意できてから「試合を始める」）
   */
  const proceedToNextUserGame = () => {
    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (!season) {
      setInfo("シーズンが開始されていません");
      return;
    }
    if (detailLog.length > 0 && !gameOver) {
      alert("試合中は進められません。試合を終えてから実行してください。");
      return;
    }

    const notices: string[] = [];
    notices.push(...persistCurrentMatchRosters());

    let next = season;
    if (matchGameId && matchHomeId && matchAwayId && gameOver && !next.completedGameIds.includes(matchGameId)) {
      next = recordResult(next, matchHomeId, matchAwayId, teamB.score, teamA.score, matchGameId, {
        rainCalled: !!rainCalledGame,
        calledAfterInning: rainCalledGame?.inning,
      });
    }

    const prevAwayStarter = starterPitcherRef.current.A;
    const prevHomeStarter = starterPitcherRef.current.B;
    const prevAwayId = matchAwayId;
    const prevHomeId = matchHomeId;

    const pendingTodayBefore = pendingGamesOnDay(next, next.currentDayIndex).length;
    const watchingBefore =
      !isSeasonComplete(next) &&
      (next.phase ?? "regular") !== "regular" &&
      !userExpectedToPlayAgain(next);

    // 観戦中で当日未消化があるときは、先に結果だけ見せて日付は進めない
    if (watchingBefore && pendingTodayBefore > 0) {
      next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
      next = maybeAdvancePostseason(next);
      saveSeasonState(next);
      setSeason(next);
      setDayAdvanceNotices(notices.slice(0, 40));
      setGameDayNotices(notices.filter((n) => n.includes("【他カード】") || n.includes("故障") || n.includes("負傷")).slice(0, 30));
      setMatchAwayId(null);
      setMatchHomeId(null);
      setMatchGameId(null);
      setTeamA(placeholderTeam(getTeamName(next, next.userTeamId)));
      setTeamB(placeholderTeam("試合なし"));
      setCoaches({ A: [], B: [] });
      resetLiveGameFlags();
      setActiveTab("postseason");
      const dayNow = next.schedule[next.currentDayIndex];
      setInfo(
        isSeasonComplete(next)
          ? "日本シリーズまで完了。オフシーズンへ進みます"
          : `${phaseLabel(next.phase ?? "regular")}：${dayNow ? formatScheduleDayLabel(dayNow) + "　" : ""}結果を反映しました。ポストシーズン画面で確認できます`,
      );
      return;
    }

    // 当日の未消化他カードも消化してから先へ
    next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
    next = maybeAdvancePostseason(next);

    const loadUserGameOnHome = (ug: NonNullable<ReturnType<typeof userGameToday>>, state: SeasonState) => {
      const awayPrep = prepareTeamLineup(
        ug.awayId,
        ug.awayId === prevAwayId ? prevAwayStarter : ug.awayId === prevHomeId ? prevHomeStarter : "",
        undefined,
        notices,
      );
      const homePrep = prepareTeamLineup(
        ug.homeId,
        ug.homeId === prevHomeId ? prevHomeStarter : ug.homeId === prevAwayId ? prevAwayStarter : "",
        awayPrep.players[9],
        notices,
      );
      prepareTeamLineup(ug.awayId, awayPrep.players[9]?.id || "", homePrep.players[9], notices);
      loadMatchSlots(ug.awayId, ug.homeId, ug.id, state);
      saveSeasonState(state);
      setSeason(state);
      setDayAdvanceNotices(notices.slice(0, 40));
      setGameDayNotices(notices.filter((n) => !n.startsWith("【他カード】")).slice(-25));
      resetLiveGameFlags();
      const stageNote = ug.stage && ug.stage !== "regular" ? `／${stageLabel(ug.stage)}` : "";
      setInfo(
        `${formatScheduleDayLabel(state.schedule[state.currentDayIndex])}: ${getTeamName(state, ug.awayId)} VS ${getTeamName(state, ug.homeId)}${stageNote}`,
      );
      setActiveTab("home");
    };

    const todayUg = userGameToday(next);
    if (todayUg && !next.completedGameIds.includes(todayUg.id)) {
      loadUserGameOnHome(todayUg, next);
      return;
    }

    next = maybeAdvancePostseason(next);
    const watchingPostseason =
      !isSeasonComplete(next) &&
      (next.phase ?? "regular") !== "regular" &&
      !userExpectedToPlayAgain(next);

    if (watchingPostseason) {
      let guard = 0;
      while (guard < 40 && !isSeasonComplete(next)) {
        guard += 1;
        const maxDay = next.schedule.length;
        if (next.currentDayIndex >= maxDay - 1) {
          next = maybeAdvancePostseason(next);
          break;
        }
        advanceAllTeamsOneDay(next, notices);
        next = advanceToDay(next, next.currentDayIndex + 1);
        notices.push(...interleagueNoticesForDay(next.schedule, next.currentDayIndex));
        next = maybeAdvancePostseason(next);
        if ((next.schedule[next.currentDayIndex]?.games.length ?? 0) > 0) break;
      }
      saveSeasonState(next);
      setSeason(next);
      setDayAdvanceNotices(notices.slice(0, 40));
      setGameDayNotices(notices.filter((n) => n.includes("【他カード】") || n.includes("故障") || n.includes("負傷")).slice(0, 30));
      setMatchAwayId(null);
      setMatchHomeId(null);
      setMatchGameId(null);
      setTeamA(placeholderTeam(getTeamName(next, next.userTeamId)));
      setTeamB(placeholderTeam("試合なし"));
      setCoaches({ A: [], B: [] });
      resetLiveGameFlags();
      setActiveTab("postseason");
      const day = next.schedule[next.currentDayIndex];
      const pendingNow = pendingGamesOnDay(next, next.currentDayIndex).length;
      setInfo(
        isSeasonComplete(next)
          ? "日本シリーズまで完了。オフシーズンへ進みます"
          : pendingNow > 0
            ? `${phaseLabel(next.phase ?? "regular")}：${day ? formatScheduleDayLabel(day) + "　" : ""}カードを確認し、「他カードの結果を消化する」で進めます`
            : `${phaseLabel(next.phase ?? "regular")}：${day ? formatScheduleDayLabel(day) + "　" : ""}結果を確認できます。次の試合日へ進めます`,
      );
      return;
    }

    const progressed = progressSeasonToNextUserGame(next, notices);
    next = progressed.next;

    if (isSeasonComplete(next) || !progressed.foundUser) {
      saveSeasonState(next);
      setSeason(next);
      setDayAdvanceNotices(notices.slice(0, 40));
      setMatchAwayId(null);
      setMatchHomeId(null);
      setMatchGameId(null);
      setTeamA(placeholderTeam(getTeamName(next, next.userTeamId)));
      setTeamB(placeholderTeam("試合なし"));
      setCoaches({ A: [], B: [] });
      resetLiveGameFlags();
      const watching =
        !isSeasonComplete(next) &&
        (next.phase ?? "regular") !== "regular" &&
        !userExpectedToPlayAgain(next);
      setActiveTab(isOffseason(next) ? "offseason" : watching || isSeasonComplete(next) ? "postseason" : "home");
      const day = next.schedule[next.currentDayIndex];
      setInfo(
        isSeasonComplete(next)
          ? "日本シリーズまで完了。オフシーズンへ進みます"
          : watching
            ? `${phaseLabel(next.phase ?? "regular")}：${day ? formatScheduleDayLabel(day) + "　" : ""}自軍は出場していません。ポストシーズン画面で結果を追えます`
            : `${phaseLabel(next.phase ?? "regular")}：${day ? formatScheduleDayLabel(day) + "　" : ""}自軍の残り試合はありません（スキップで他カードを消化できます）`,
      );
      return;
    }

    const ug = userGameToday(next);
    if (!ug || next.completedGameIds.includes(ug.id)) {
      saveSeasonState(next);
      setSeason(next);
      setInfo("自軍戦が見つかりません");
      setActiveTab("home");
      return;
    }

    loadUserGameOnHome(ug, next);
  };

  /** 互換: 試合終了後の次へは当日結果確認優先 */
  const startNewGame = wrapUpAfterGame;

  /** 自軍オフ日の未消化他カードをすぐ消化し、その日の結果をホームに残す（日付は進めない） */
  const digestOtherGamesToday = (): boolean => {
    if (!season) return false;
    const todayUg = userGameToday(season);
    const userPendingToday = !!(todayUg && !season.completedGameIds.includes(todayUg.id));
    if (userPendingToday) return false;
    const pendingToday = pendingGamesOnDay(season, season.currentDayIndex);
    if (pendingToday.length === 0) return false;

    const notices: string[] = [];
    notices.push(...persistCurrentMatchRosters());
    let next = season;
    if (matchGameId && matchAwayId && matchHomeId && gameOver && !next.completedGameIds.includes(matchGameId)) {
      next = recordResult(next, matchHomeId, matchAwayId, teamB.score, teamA.score, matchGameId, {
        rainCalled: !!rainCalledGame,
        calledAfterInning: rainCalledGame?.inning,
      });
    }
    next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
    next = maybeAdvancePostseason(next);
    const otherLines = notices.filter((n) => n.includes("【他カード】"));
    saveSeasonState(next);
    setSeason(next);
    setDayAdvanceNotices(notices.slice(0, 50));
    setGameDayNotices(otherLines.slice(0, 30));
    setMatchAwayId(null);
    setMatchHomeId(null);
    setMatchGameId(null);
    setTeamA(placeholderTeam(getTeamName(next, next.userTeamId)));
    setTeamB(placeholderTeam("試合なし"));
    setCoaches({ A: [], B: [] });
    resetLiveGameFlags();
    setActiveTab("home");
    const dayLabel = formatScheduleDayLabel(
      next.schedule[next.currentDayIndex] ?? { dayIndex: next.currentDayIndex, date: "" },
    );
    setInfo(
      otherLines.length > 0
        ? `${dayLabel}の他カード ${otherLines.length}試合を消化しました（結果をホームで確認できます）`
        : `${dayLabel}：消化する他カードはありませんでした`,
    );
    return true;
  };

  /**
   * 指定した試合日数だけ先へ進める。
   * 途中の自軍戦も含めて自動消化し、到達日に自軍戦があれば手動用にロードする。
   * 自軍オフで未消化他カードがある日の「1日」は、日付を進めずその日の結果だけ見せる。
   */
  const skipSeasonByDays = (daysToSkip: 1 | 7 | 30) => {
    if (!season) {
      setInfo("シーズンが開始されていません");
      return;
    }
    if (detailLog.length > 0 && !gameOver) {
      alert("試合中はスキップできません。試合を終えるか、試合画面から終了してから実行してください。");
      return;
    }
    if (isSkippingDays) return;

    // オフ日＋未消化他カード＋1日 → 確認なしですぐ結果表示
    if (daysToSkip === 1 && digestOtherGamesToday()) {
      return;
    }

    const label =
      daysToSkip === 1 ? "1日" : daysToSkip === 7 ? "1週間（7試合日）" : "1ヶ月（30試合日）";
    const watchingSkip =
      season &&
      !isSeasonComplete(season) &&
      (season.phase ?? "regular") !== "regular" &&
      !userExpectedToPlayAgain(season);
    if (
      !window.confirm(
        watchingSkip
          ? `${label}先までスキップします。CS・日本シリーズの途中結果も自動消化されます。よろしいですか？`
          : `${label}先までスキップします。途中の自軍戦も自動消化されます。よろしいですか？`,
      )
    ) {
      return;
    }

    setIsSkippingDays(true);
    try {
      const notices: string[] = [];
      if (matchAwayId && matchHomeId) {
        writeStoredRoster(matchAwayId, teamA.roster);
        writeStoredPlayers(matchAwayId, teamA.players);
        writeStoredRoster(matchHomeId, teamB.roster);
        writeStoredPlayers(matchHomeId, teamB.players);
        writeStoredCoaches(matchAwayId, coaches.A);
        writeStoredCoaches(matchHomeId, coaches.B);
      }

      let next = season;
      if (matchGameId && matchAwayId && matchHomeId && gameOver && !next.completedGameIds.includes(matchGameId)) {
        next = recordResult(next, matchHomeId, matchAwayId, teamB.score, teamA.score, matchGameId, {
          rainCalled: !!rainCalledGame,
          calledAfterInning: rainCalledGame?.inning,
        });
      }

      const maxDay = next.schedule.length;
      if (maxDay <= 0) {
        setInfo("日程データがありません");
        return;
      }

      const targetDay = Math.min(next.currentDayIndex + daysToSkip, maxDay - 1);
      const prevAwayStarter = starterPitcherRef.current.A;
      const prevHomeStarter = starterPitcherRef.current.B;

      // 現在日：到達日より前なら全球団カードを消化、到達日なら自軍以外
      if (next.currentDayIndex < targetDay) {
        next = simAllPendingOnDay(next, next.currentDayIndex, notices, false);
      } else {
        next = simAllPendingOnDay(next, next.currentDayIndex, notices, true);
      }

      let day = next.currentDayIndex + 1;
      while (day <= targetDay && day < maxDay) {
        advanceAllTeamsOneDay(next, notices);
        next = advanceToDay(next, day);
        notices.push(...interleagueNoticesForDay(next.schedule, day));
        if (day < targetDay) {
          next = simAllPendingOnDay(next, day, notices, false);
        } else {
          next = simAllPendingOnDay(next, day, notices, true);
        }
        day += 1;
      }

      // 万一 current が target 未満のままなら揃える。CS開始へ飛んだあとは戻さない
      if (next.currentDayIndex !== targetDay && (next.phase ?? "regular") === "regular") {
        if (next.currentDayIndex < targetDay) {
          advanceAllTeamsOneDay(next, notices);
        }
        next = advanceToDay(next, targetDay);
        next = simAllPendingOnDay(next, targetDay, notices, true);
      }

      // レギュラー終了後は CS / 日本シリーズ日程を継ぎ足す
      next = maybeAdvancePostseason(next);

      saveSeasonState(next);
      setSeason(next);
      setDayAdvanceNotices(notices.slice(0, 50));
      setGameDayNotices(
        notices
          .filter(
            (n) =>
              n.includes("【起用】") ||
              n.includes("代わり") ||
              n.includes("成長") ||
              n.includes("衰退") ||
              n.includes("体調") ||
              n.includes("故障") ||
              n.includes("負傷") ||
              n.startsWith("【自軍自動】") ||
              n.includes("【交流戦") ||
              n.includes("【他カード】"),
          )
          .slice(0, 30),
      );

      setInning(1);
      setIsTop(true);
      setOuts(0);
      setBases({ first: null, second: null, third: null });
      inningErrorOutsRef.current = { key: "", count: 0 };
      resetGameCommentary();
      setGameOver(false);
      setRainCalledGame(null);
      setDetailLog([]);
      setIsAuto(false);
      setIsFastForwarding(false);
      setIsInningInterval(false);
      setPendingInningState(null);
      setShowGameReport(false);
      setShowPregameOrderModal(false);
      setActiveTab("home");

      const landedDay = next.schedule[next.currentDayIndex];
      if (landedDay?.date) {
        setCalendarMonthKey(monthKeyFromDate(landedDay.date));
        setCalendarSelectedDate(normalizeDateKey(landedDay.date));
      }

      if (isSeasonComplete(next)) {
        setMatchAwayId(null);
        setMatchHomeId(null);
        setMatchGameId(null);
        setTeamA(placeholderTeam("シーズン終了"));
        setTeamB(placeholderTeam("—"));
        setCoaches({ A: [], B: [] });
        setInfo(`${formatScheduleDayLabel(landedDay ?? { dayIndex: next.currentDayIndex, date: "" })}までスキップ（オフシーズン）`);
        if (isOffseason(next)) setActiveTab("offseason");
        return;
      }

      const ug = userGameToday(next);
      const landed = formatScheduleDayLabel(landedDay ?? { dayIndex: next.currentDayIndex, date: "" });
      const phaseNote = next.phase && next.phase !== "regular" ? `／${phaseLabel(next.phase)}` : "";
      if (ug && !next.completedGameIds.includes(ug.id)) {
        const awayPrep = prepareTeamLineup(
          ug.awayId,
          ug.awayId === matchAwayId ? prevAwayStarter : ug.awayId === matchHomeId ? prevHomeStarter : "",
          undefined,
          notices,
        );
        const homePrep = prepareTeamLineup(
          ug.homeId,
          ug.homeId === matchHomeId ? prevHomeStarter : ug.homeId === matchAwayId ? prevAwayStarter : "",
          awayPrep.players[9],
          notices,
        );
        prepareTeamLineup(ug.awayId, awayPrep.players[9]?.id || "", homePrep.players[9], notices);
        loadMatchSlots(ug.awayId, ug.homeId, ug.id, next);
        setInfo(
          `${landed}までスキップ → 自軍戦 ${getTeamName(next, ug.awayId)} VS ${getTeamName(next, ug.homeId)}${phaseNote}`,
        );
      } else {
        setMatchAwayId(null);
        setMatchHomeId(null);
        setMatchGameId(null);
        // プレースホルダの「先攻/後攻」を出さず、自軍名で休養日表示にする
        const userLabel = getTeamName(next, next.userTeamId);
        setTeamA(placeholderTeam(userLabel));
        setTeamB(placeholderTeam("試合なし"));
        setCoaches({ A: [], B: [] });
        setInfo(`${landed}までスキップしました（この日に自軍戦はありません）${phaseNote}`);
      }
    } finally {
      setIsSkippingDays(false);
    }
  };

  const confirmPregameOrder = () => {
    // 外国人のベンチ入り（4名まで・投手だけ/野手だけ不可）を守れていなければ自動でベンチ外に回す
    const fixed: string[] = [];
    ([["A", teamA], ["B", teamB]] as const).forEach(([sym, tm]) => {
      const benchIn = tm.roster.filter(isGameDayEligible);
      if (!validateForeignBench(benchIn)) return;
      const nextRoster = enforceForeignBench(tm.roster, tm.players.map((p) => p.id));
      const newlyOut = nextRoster.filter((p) => p.isBenchOut && !tm.roster.find((r) => r.id === p.id)?.isBenchOut);
      if (newlyOut.length > 0) fixed.push(`${tm.name}: ${newlyOut.map((p) => p.name).join("・")}`);
      saveRosterOnly(sym, nextRoster);
    });
    if (fixed.length > 0) {
      alert(`外国人のベンチ入り制限（${FOREIGN_BENCH_MAX}名まで）のため、ベンチ外にしました。\n${fixed.join("\n")}`);
    }
    setGameDayNotices([]);
    setShowPregameOrderModal(false);
    starterPitcherRef.current = {
      A: teamA.players[9]?.id || "",
      B: teamB.players[9]?.id || "",
    };
    setInfo("試合開始！オーダー確認完了");
  };

  const reset = startNewGame;

  /** リセット後はオーダー確認を出さずにホームへ戻す（確認はホームの「試合を始める」で出る） */
  const returnHomeAfterReset = () => {
    setShowPregameOrderModal(false);
    setActiveTab("home");
  };

  const downloadCSV = () => {
    const headers = ["回", "打者", "結果", "アウト", "塁", "スコア"];
    const csvRows = [headers.join(",")];
    detailLog.forEach(log => {
      csvRows.push([log.inning, log.batter, log.result.replace(/,/g, " "), log.outs, log.base, log.score].join(","));
    });
    const blob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "detail_history_web.csv";
    link.click();
  };

  const openTeamSubTab = (sub: typeof activeTeamSubTab) => {
    setActiveTeamSubTab(sub);
    if (userSlotSym) setActiveStatsTab(userSlotSym);
    setActiveTab("team");
  };

  const openClubsTab = (teamId?: TeamId) => {
    if (teamId) {
      setBrowseRosterFilter("一軍");
      setBrowseTeamId(teamId);
    }
    setActiveTab("clubs");
  };

  const openCalendarTab = (dateKey?: string | null) => {
    if (!season) {
      setActiveTab("calendar");
      return;
    }
    const today = season.schedule[season.currentDayIndex];
    const key =
      dateKey ??
      (today?.date
        ? normalizeDateKey(today.date)
        : season.schedule.find((d) => d.date)?.date
          ? normalizeDateKey(season.schedule.find((d) => d.date)!.date)
          : null);
    if (key) {
      setCalendarMonthKey(monthKeyFromDate(key));
      setCalendarSelectedDate(key);
    } else if (!calendarMonthKey) {
      const first = season.schedule.find((d) => d.date)?.date;
      if (first) setCalendarMonthKey(monthKeyFromDate(normalizeDateKey(first)));
    }
    setActiveTab("calendar");
  };

  const renderCalendarScreen = () => {
    if (!season) {
      return <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">シーズン未開始</div>;
    }
const monthKeys = [
            ...new Set(
              season.schedule.filter((d) => d.date).map((d) => monthKeyFromDate(d.date)),
            ),
          ].sort((a, b) => String(a).localeCompare(String(b)));
          const ym =
            calendarMonthKey && monthKeys.includes(calendarMonthKey)
              ? calendarMonthKey
              : monthKeys[0] ?? null;
          if (!ym) {
            return (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-white font-mono p-4">
                <p className="text-sm text-gray-300">表示できる日程がありません</p>
              </div>
            );
          }
          const monthIdx = monthKeys.indexOf(ym);
          const [yStr, mStr] = ym.split("-");
          const y = Number(yStr);
          const m = Number(mStr);
          const pad2 = (n: number) => String(n).padStart(2, "0");
          const startPad = new Date(y, m - 1, 1).getDay();
          const daysInCal = new Date(y, m, 0).getDate();
          const byDate = new Map<string, (typeof season.schedule)[number]>(
            season.schedule
              .filter((d) => d.date && monthKeyFromDate(d.date) === ym)
              .map((d) => [normalizeDateKey(d.date), d]),
          );
          type CalCell =
            | { type: "pad" }
            | { type: "day"; dom: number; day: (typeof season.schedule)[number] | undefined; dateKey: string };
          const cells: CalCell[] = [];
          for (let i = 0; i < startPad; i++) cells.push({ type: "pad" });
          for (let dom = 1; dom <= daysInCal; dom++) {
            const dateKey = `${y}-${pad2(m)}-${pad2(dom)}`;
            cells.push({ type: "day", dom, day: byDate.get(dateKey), dateKey });
          }
          while (cells.length % 7 !== 0) cells.push({ type: "pad" });
          const monthGames = season.schedule.filter(
            (d) => d.date && monthKeyFromDate(d.date) === ym && findTeamGameOnDay(d, season.userTeamId),
          );
          const selectedKey =
            calendarSelectedDate && monthKeyFromDate(calendarSelectedDate) === ym
              ? calendarSelectedDate
              : null;
          const selectedDay = selectedKey ? byDate.get(selectedKey) : undefined;
          const goMonth = (delta: number) => {
            const next = monthKeys[monthIdx + delta];
            if (next) {
              setCalendarMonthKey(next);
              setCalendarSelectedDate(null);
            }
          };
          const userGameResult = (gameId: string, awayId: string, homeId: string) => {
            const r = getGameResult(season, gameId);
            if (!r) return null;
            const user = season.userTeamId;
            const userScore = user === homeId ? r.homeScore : user === awayId ? r.awayScore : null;
            const oppScore = user === homeId ? r.awayScore : user === awayId ? r.homeScore : null;
            if (userScore == null || oppScore == null) {
              return { mark: null as "〇" | "×" | "△" | null, scoreLabel: `${r.awayScore}対${r.homeScore}` };
            }
            const mark: "〇" | "×" | "△" =
              userScore > oppScore ? "〇" : userScore < oppScore ? "×" : "△";
            return { mark, scoreLabel: `${userScore}対${oppScore}` };
          };
          /** カレンダー天気は「その日の1週間前」以降だけ表示（先すぎる予報は出さない） */
          const canShowCalendarWeather = (schedDay: (typeof season.schedule)[number] | undefined) => {
            if (!schedDay) return false;
            const cur = season.schedule[season.currentDayIndex];
            if (cur?.date && schedDay.date) {
              const curD = parseDateKey(normalizeDateKey(cur.date));
              const dayD = parseDateKey(normalizeDateKey(schedDay.date));
              const diffDays = Math.round((dayD.getTime() - curD.getTime()) / 86_400_000);
              return diffDays <= 7;
            }
            return schedDay.dayIndex <= season.currentDayIndex + 7;
          };
          return (
            <div className="flex-1 min-h-0 overflow-hidden flex flex-col text-white font-mono bg-black/30 border border-cyan-900/50 rounded-lg">
                <div className="shrink-0 px-4 py-3 border-b border-cyan-900 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-black text-cyan-200 text-lg">シーズンカレンダー</h3>
                    <p className="text-[10px] text-gray-400 font-sans mt-0.5">
                      {getTeamName(season, season.userTeamId)}　・　自軍
                      {season.schedule.filter((d) => findTeamGameOnDay(d, season.userTeamId)).length}試合
                      　／　日付を押すと全市合カードを表示
                      {season.phase && season.phase !== "regular" ? `　／　${phaseLabel(season.phase)}` : ""}
                    </p>
                  </div>
                  
                </div>

                <div className="shrink-0 px-3 py-2 border-b border-cyan-950 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={monthIdx <= 0}
                    onClick={() => goMonth(-1)}
                    className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
                      monthIdx <= 0
                        ? "border-gray-800 text-gray-600 cursor-not-allowed"
                        : "border-gray-600 text-white hover:bg-gray-800"
                    }`}
                  >
                    ← 前月
                  </button>
                  <select
                    value={ym}
                    onChange={(e) => {
                      setCalendarMonthKey(e.target.value);
                      setCalendarSelectedDate(null);
                    }}
                    className="flex-1 min-w-[8rem] bg-gray-950 border border-cyan-800 rounded px-2 py-1.5 text-sm font-bold text-lime-200 cursor-pointer"
                  >
                    {monthKeys.map((key) => {
                      const [yy, mm] = String(key).split("-");
                      const gamesInMonth = season.schedule.filter(
                        (d) => d.date && monthKeyFromDate(d.date) === key && findTeamGameOnDay(d, season.userTeamId),
                      ).length;
                      return (
                        <option key={key} value={key}>
                          {Number(yy)}年{Number(mm)}月（自軍{gamesInMonth}）
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    disabled={monthIdx >= monthKeys.length - 1}
                    onClick={() => goMonth(1)}
                    className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
                      monthIdx >= monthKeys.length - 1
                        ? "border-gray-800 text-gray-600 cursor-not-allowed"
                        : "border-gray-600 text-white hover:bg-gray-800"
                    }`}
                  >
                    次月 →
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-5">
                  {(() => {
                    const recent = getRecentUserGames(season, 6);
                    return (
                      <div className="rounded-xl border border-sky-900/60 bg-black/40 p-3 sm:p-4 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-sky-200">直近6試合</span>
                        </div>
                        {recent.length === 0 ? (
                          <p className="text-[11px] text-gray-500">まだ自軍の試合結果がありません</p>
                        ) : (
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            {recent.map((row) => (
                              <div
                                key={row.gameId}
                                className={`rounded-md border px-1.5 py-1.5 text-center ${
                                  row.mark === "〇"
                                    ? "border-lime-700 bg-lime-950/40"
                                    : row.mark === "×"
                                      ? "border-rose-800 bg-rose-950/35"
                                      : "border-amber-800 bg-amber-950/30"
                                }`}
                              >
                                <div
                                  className={`text-base font-black leading-none ${
                                    row.mark === "〇"
                                      ? "text-lime-300"
                                      : row.mark === "×"
                                        ? "text-rose-300"
                                        : "text-amber-200"
                                  }`}
                                >
                                  {row.mark}
                                </div>
                                <div className="text-[10px] text-gray-300 mt-1 font-bold">{row.weekday}</div>
                                <div className="text-[9px] text-gray-500 mt-0.5">
                                  {WEATHER_EMOJI[row.weather]}{row.weather}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className="rounded-xl border border-gray-700 bg-[#001800] p-3 sm:p-4">
                    <div className="mb-3 px-1 flex items-end justify-between gap-3">
                      <span className="text-base sm:text-lg font-black text-lime-300 tracking-wide">{y}年{m}月</span>
                      <span className="text-[11px] font-bold text-cyan-200/90">自軍戦 {monthGames.length}</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-[11px] sm:text-xs mb-1.5">
                      {WEEKDAY_LABELS.map((w, i) => (
                        <div
                          key={w}
                          className={`py-2 font-bold rounded-md bg-black/35 ${i === 0 ? "text-red-300" : i === 6 ? "text-sky-300" : "text-gray-400"}`}
                        >
                          {w}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                      {cells.map((cell, idx) => {
                        if (cell.type === "pad") {
                          return <div key={`pad-${ym}-${idx}`} className="min-h-[5.75rem] sm:min-h-[6.25rem] rounded-lg bg-black/15" />;
                        }
                        const { dom, day: sched, dateKey } = cell;
                        const wd = new Date(y, m - 1, dom).getDay();
                        const dayNumClass =
                          wd === 0 ? "text-red-300" : wd === 6 ? "text-sky-300" : "text-gray-100";
                        const selected = selectedKey === dateKey;
                        const isToday = sched?.dayIndex === season.currentDayIndex;
                        const g = sched ? findTeamGameOnDay(sched, season.userTeamId) : undefined;
                        const gameCount = sched?.games.length ?? 0;
                        const hasPost = sched?.games.some((x) => x.stage && x.stage !== "regular");
                        const dayWeather =
                          sched && canShowCalendarWeather(sched)
                            ? weatherForScheduleDay(season.seed, sched)
                            : null;
                        let body: React.ReactElement = (
                          <div className="text-[10px] text-gray-500 leading-snug">—</div>
                        );
                        if (sched && gameCount === 0) {
                          body = (
                            <div className="flex flex-col gap-0.5">
                              <div className="text-[10px] text-gray-500 leading-snug">休</div>
                              {dayWeather ? (
                                <div className="text-[9px] text-gray-500 leading-snug">
                                  {WEATHER_EMOJI[dayWeather]}
                                </div>
                              ) : null}
                            </div>
                          );
                        } else if (g) {
                          const isHome = g.homeId === season.userTeamId;
                          const opp = getTeamShortName(season, isHome ? g.awayId : g.homeId);
                          const done = season.completedGameIds.includes(g.id);
                          const result = done ? userGameResult(g.id, g.awayId, g.homeId) : null;
                          const markClass =
                            result?.mark === "〇"
                              ? "text-lime-300"
                              : result?.mark === "×"
                                ? "text-rose-300"
                                : result?.mark === "△"
                                  ? "text-amber-200"
                                  : "text-cyan-200";
                          body = (
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <div className="text-[9px] sm:text-[10px] font-bold text-white/90 truncate leading-snug">
                                VS {opp}
                              </div>
                              {result?.mark ? (
                                <>
                                  <div className={`text-base sm:text-lg font-black leading-none ${markClass}`}>
                                    {result.mark}
                                  </div>
                                  <div className={`text-[10px] sm:text-[11px] font-bold leading-snug ${markClass}`}>
                                    {result.scoreLabel}
                                  </div>
                                </>
                              ) : (
                                <div className="text-[10px] sm:text-[11px] font-bold leading-snug text-cyan-200">
                                  {isToday ? "今日" : done ? "済" : formatCardProgress(g) || "未"}
                                </div>
                              )}
                              {dayWeather ? (
                                <div className="text-[9px] text-sky-200/90 leading-snug">
                                  {WEATHER_EMOJI[dayWeather]}
                                </div>
                              ) : null}
                            </div>
                          );
                        } else if (gameCount > 0) {
                          body = (
                            <div className="flex flex-col gap-0.5">
                              <div className="text-[10px] sm:text-[11px] text-gray-200 leading-snug font-bold">
                                {gameCount}試合{hasPost ? "★" : ""}
                              </div>
                              {dayWeather ? (
                                <div className="text-[9px] text-sky-200/90 leading-snug">
                                  {WEATHER_EMOJI[dayWeather]}{dayWeather}
                                </div>
                              ) : null}
                            </div>
                          );
                        }
                        return (
                          <button
                            type="button"
                            key={dateKey}
                            onClick={() => setCalendarSelectedDate(dateKey)}
                            className={`min-h-[5.75rem] sm:min-h-[6.25rem] rounded-lg border px-1.5 py-1.5 sm:px-2 sm:py-2 text-left cursor-pointer transition-colors flex flex-col gap-1 ${
                              selected
                                ? "border-amber-400 bg-amber-950/50 ring-2 ring-amber-400/70"
                                : isToday
                                  ? "border-lime-500 bg-lime-950/40"
                                  : g
                                    ? "border-cyan-800/80 bg-cyan-950/30 hover:bg-cyan-950/50"
                                    : gameCount > 0
                                      ? "border-gray-700 bg-black/35 hover:bg-black/50"
                                      : "border-gray-800/80 bg-black/25 hover:bg-black/40"
                            }`}
                          >
                            <div className={`text-xs sm:text-sm font-bold leading-none ${dayNumClass}`}>{dom}</div>
                            {body}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border border-amber-900/70 rounded-xl bg-black/40 p-4">
                    {selectedDay ? (
                      <>
                        <div className="text-base font-black text-amber-200 mb-3">
                          {formatScheduleDayFull(selectedDay)}
                          {selectedDay.dayIndex === season.currentDayIndex ? (
                            <span className="ml-2 text-[11px] text-lime-300">本日</span>
                          ) : null}
                          {canShowCalendarWeather(selectedDay) ? (
                            (() => {
                              const w = weatherForScheduleDay(season.seed, selectedDay);
                              return (
                                <span className="ml-2 text-[11px] font-bold text-sky-200">
                                  {WEATHER_EMOJI[w]}{w}
                                  <span className="ml-1.5 font-normal text-gray-400">（{getWeatherGameMods(w).effectLabel}）</span>
                                </span>
                              );
                            })()
                          ) : (
                            <span className="ml-2 text-[11px] font-normal text-gray-500">天気は1週間前から表示</span>
                          )}
                        </div>
                        {selectedDay.games.length === 0 ? (
                          <p className="text-xs text-gray-400">この日は試合がありません（休養・移動日）</p>
                        ) : (
                          <ul className="flex flex-col gap-2 text-xs">
                            {selectedDay.games.map((g) => {
                              const mine = g.homeId === season.userTeamId || g.awayId === season.userTeamId;
                              const done = season.completedGameIds.includes(g.id);
                              const r = getGameResult(season, g.id);
                              const away = getTeamName(season, g.awayId);
                              const home = getTeamName(season, g.homeId);
                              const mineResult = mine && done ? userGameResult(g.id, g.awayId, g.homeId) : null;
                              const markClass =
                                mineResult?.mark === "〇"
                                  ? "text-lime-300"
                                  : mineResult?.mark === "×"
                                    ? "text-rose-300"
                                    : mineResult?.mark === "△"
                                      ? "text-amber-200"
                                      : "text-gray-200";
                              return (
                                <li
                                  key={g.id}
                                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border ${
                                    mine ? "border-lime-600 bg-lime-950/35" : "border-gray-800 bg-black/30"
                                  }`}
                                >
                                  <span className="min-w-0 truncate">
                                    <span className="font-bold">{away}</span>
                                    <span className="text-gray-500 mx-1.5">VS</span>
                                    <span className="font-bold">{home}</span>
                                    {g.stage && g.stage !== "regular" ? (
                                      <span className="ml-1.5 text-[10px] text-fuchsia-300">{stageLabel(g.stage)}</span>
                                    ) : g.interleague ? (
                                      <span className="ml-1.5 text-[10px] text-sky-300">交流戦</span>
                                    ) : null}
                                    {mine ? <span className="ml-1.5 text-[10px] text-lime-300">自軍</span> : null}
                                  </span>
                                  <span className="shrink-0 font-mono text-xs font-bold text-right flex flex-col items-end gap-1">
                                    {done && r ? (
                                      mineResult?.mark ? (
                                        <>
                                          <span className={`block text-lg leading-none ${markClass}`}>{mineResult.mark}</span>
                                          <span className={`block mt-0.5 ${markClass}`}>{mineResult.scoreLabel}</span>
                                          {r.rainCalled ? (
                                            <span className="block text-[9px] text-sky-300 font-bold">
                                              雨天コールド{r.calledAfterInning ? `${r.calledAfterInning}回` : ""}
                                            </span>
                                          ) : null}
                                        </>
                                      ) : (
                                        <>
                                          <span className="text-gray-200">
                                            {r.awayScore} - {r.homeScore}
                                          </span>
                                          {r.rainCalled ? (
                                            <span className="block text-[9px] text-sky-300 font-bold">
                                              雨天コールド{r.calledAfterInning ? `${r.calledAfterInning}回` : ""}
                                            </span>
                                          ) : null}
                                        </>
                                      )
                                    ) : done ? (
                                      <span className="text-gray-400">済</span>
                                    ) : (
                                      <span className="text-cyan-300">未消化</span>
                                    )}
                                    {done && r && (r.historyId || r.detailLog?.length) ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (r.historyId) {
                                            setHistoryDetailId(r.historyId);
                                            setShowHistoryModal(true);
                                            return;
                                          }
                                          setScheduleLogGameId(g.id);
                                        }}
                                        className="text-[9px] text-cyan-300 underline underline-offset-2 cursor-pointer font-bold"
                                      >
                                        経過を見る
                                      </button>
                                    ) : null}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-gray-400 leading-relaxed">カレンダーの日付を押すと、その日の全市合カードと結果を表示します。</p>
                    )}
                  </div>

                  <div className="text-[11px] text-gray-500 font-sans leading-relaxed px-1 pb-2">
                    凡例: 自軍戦は〇勝 / ×負 / △分の下に得点（自軍対相手）。他日は試合数。「休」＝試合なし　★＝CS・日本シリーズ　枠の黄＝選択中　緑＝今日　天気は当該日の1週間前から表示
                  </div>
                </div>
            </div>
          );
  };

  const renderClubsScreen = () => {
    if (!season) {
      return <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">シーズン未開始</div>;
    }

    if (browseTeamId) {
      const id = browseTeamId;
                const mine = season.userTeamId === id;
                const name = getTeamName(season, id);
                const shortName = getTeamShortName(season, id);
                const color = getTeamColor(season, id);
                const venue = getTeamVenue(season, id);
                const meta = getTeamMeta(id);
                const franchise = getFranchise(id);
                const st = season.standings[id];
                const ranked = rankLeague(season.standings, meta.league);
                const rankRow = ranked.find((r) => r.teamId === id);
                const roster = ensureUtilityEligibleOnRoster(readStoredRoster(id));
                const starters = readStoredPlayers(id);
                const staff = readStoredCoaches(id);
                const starterPitcher = starters[9];
                const filtered = roster.filter((p) => {
                  const status = p.rosterStatus || "二軍";
                  if (browseRosterFilter === "すべて") return true;
                  return status === browseRosterFilter;
                });
                const pitchers = filtered
                  .filter((p) => p.isPitcher || p.position === "投")
                  .sort((a, b) => jerseySortKey(a.jerseyNumber) - jerseySortKey(b.jerseyNumber));
                const fielders = filtered
                  .filter((p) => !(p.isPitcher || p.position === "投"))
                  .sort((a, b) => jerseySortKey(a.jerseyNumber) - jerseySortKey(b.jerseyNumber));
                const close = () => setBrowseTeamId(null);
                return (
                  <div
                    className="flex-1 min-h-0 overflow-hidden flex flex-col text-white font-mono bg-black/30 border border-cyan-900/50 rounded-lg"
                    style={{ borderTopColor: color }}
                  >
                      <div className="shrink-0 px-4 py-3 border-b border-cyan-900 flex items-start justify-between gap-3" style={{ borderLeft: `6px solid ${color}` }}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-black"
                              style={{ backgroundColor: color, color: "#111" }}
                            >
                              {shortName}
                            </span>
                            <h3 className="text-lg font-black text-cyan-200 truncate">{name}</h3>
                            {mine && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-lime-900 border border-lime-600 text-lime-200 font-bold">自球団</span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-400 mt-1 font-sans">
                            {LEAGUE_SHORT[meta.league]}　／　{venue || franchise.parkName}
                            {franchise.prefecture ? `　／　${franchise.prefecture}` : ""}
                            {franchise.philosophy ? `　／　方針: ${franchise.philosophy}` : ""}
                          </div>
                          <div className="text-[11px] text-gray-300 mt-0.5 font-sans">
                            {rankRow ? `${rankRow.rank}位` : "—"}　
                            {st
                              ? `${st.wins}勝${st.losses}敗${st.ties > 0 ? `${st.ties}分` : ""}　勝率 ${formatPct(rankRow?.pct ?? winningPct(st))}`
                              : "成績なし"}
                            {rankRow && rankRow.gb > 0 ? `　ゲーム差 ${rankRow.gb.toFixed(1)}` : ""}
                          </div>
                          <div className="text-[10px] text-amber-200/90 mt-1 font-sans">
                            閲覧のみです。選手の入れ替えや監督・コーチの人事は自球団のチーム画面から行えます。
                          </div>
                        </div>
                        <button type="button" onClick={close} className="text-gray-400 hover:text-white text-sm shrink-0 cursor-pointer">✕</button>
                      </div>

                      <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-4">
                        <div>
                          <div className="text-xs font-bold text-amber-200 mb-1.5">👔 監督・コーチ</div>
                          {staff.length === 0 ? (
                            <div className="text-[11px] text-gray-500">データなし</div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {COACH_ROLES.map(({ role, label }) => {
                                const c = staff.find((x) => x.role === role);
                                if (!c) return null;
                                return (
                                  <div key={role} className="flex items-center gap-2 px-2 py-1.5 rounded border border-gray-800 bg-black/40 text-[11px]">
                                    <span className="w-20 shrink-0 text-amber-200 font-bold">{label}</span>
                                    <span className="text-lime-300 font-bold">#{c.jerseyNumber}</span>
                                    <span className="font-bold text-white truncate">{c.name}</span>
                                    <span className="ml-auto text-gray-400 shrink-0">
                                      {renderColoredRank(getStatusRank(c.ability))}
                                      <span className="text-gray-500">({c.ability})</span>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-xs font-bold text-blue-200 mb-1.5">📋 本日オーダー（保存中）</div>
                          {starters.length < 10 ? (
                            <div className="text-[11px] text-gray-500">未設定</div>
                          ) : (
                            <div className="bg-black/40 border border-gray-800 rounded p-2 text-[11px]">
                              <div className="text-blue-300 font-bold mb-1">
                                先発: #{formatJerseyDisplay(starterPitcher?.jerseyNumber)} {starterPitcher?.name}
                                {starterPitcher ? `（${displayPitcherRole(starterPitcher.pitcherRole)}）` : ""}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-0.5">
                                {starters.slice(0, 9).map((p, idx) => (
                                  <div key={p.id} className="truncate text-gray-200">
                                    <span className="text-lime-400 font-bold mr-1">{idx + 1}</span>
                                    {getFullPositionName(getPositionName(getPlayerCurrentPositionIndex(p, idx)))}{" "}
                                    #{formatJerseyDisplay(p.jerseyNumber)} {p.name}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <div className="text-xs font-bold text-lime-300">👥 選手名簿</div>
                            <div className="flex gap-1">
                              {(["一軍", "二軍", "育成", "すべて"] as const).map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  onClick={() => setBrowseRosterFilter(f)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                    browseRosterFilter === f
                                      ? "bg-cyan-700 border-cyan-400 text-white"
                                      : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white"
                                  }`}
                                >
                                  {f}
                                </button>
                              ))}
                            </div>
                            <span className="text-[10px] text-gray-500 ml-auto">
                              表示 {filtered.length} / 登録 {roster.length}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <div className="text-[10px] font-bold text-cyan-400 mb-1">投手（{pitchers.length}）</div>
                              <div className="max-h-64 overflow-y-auto border border-gray-800 rounded divide-y divide-gray-900">
                                {pitchers.length === 0 ? (
                                  <div className="px-2 py-3 text-[11px] text-gray-500">なし</div>
                                ) : (
                                  pitchers.map((p) => (
                                    <div key={p.id} className="px-2 py-1.5 text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="text-lime-300 font-bold w-8">#{formatJerseyDisplay(p.jerseyNumber)}</span>
                                      <span className="font-bold text-white truncate max-w-[8rem]">{p.name}</span>
                                      {countsAsForeign(p) && <span className="text-orange-300 text-[9px]">[外]</span>}
                                      <span className="text-cyan-200 text-[10px]">{displayPitcherRole(p.pitcherRole)}</span>
                                      <span className="text-gray-500 text-[10px]">{p.rosterStatus || "二軍"}</span>
                                      <ConditionBadge player={p} compact />
                                      <span className="w-full text-[10px] text-gray-400 font-mono">
                                        球{renderColoredRank(getStatusRank(p.pitchVelo ?? 50))}
                                        制{renderColoredRank(getStatusRank(p.pitchControl ?? 50))}
                                        変{renderColoredRank(getStatusRank(p.pitchMovement ?? 50))}
                                        ス{renderColoredRank(getStatusRank(p.pitchStamina ?? 50))}
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-lime-400 mb-1">野手（{fielders.length}）</div>
                              <div className="max-h-64 overflow-y-auto border border-gray-800 rounded divide-y divide-gray-900">
                                {fielders.length === 0 ? (
                                  <div className="px-2 py-3 text-[11px] text-gray-500">なし</div>
                                ) : (
                                  fielders.map((p) => (
                                    <div key={p.id} className="px-2 py-1.5 text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="text-lime-300 font-bold w-8">#{formatJerseyDisplay(p.jerseyNumber)}</span>
                                      <span className="font-bold text-white truncate max-w-[8rem]">{p.name}</span>
                                      {countsAsForeign(p) && <span className="text-orange-300 text-[9px]">[外]</span>}
                                      <span className="text-green-200 text-[10px]">{getFullPositionName(p.position || "野")}</span>
                                      <span className="text-gray-500 text-[10px]">{p.rosterStatus || "二軍"}</span>
                                      <ConditionBadge player={p} compact />
                                      <span className="w-full text-[10px] text-gray-400 font-mono">
                                        巧{renderColoredRank(getStatusRank(p.contact))}
                                        長{renderColoredRank(getStatusRank(p.power))}
                                        走{renderColoredRank(getStatusRank(p.speed))}
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 border-t border-cyan-900 px-4 py-2 flex justify-end gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setCatalogTeamId(id);
                            close();
                            openTeamSubTab("stats-batters");
                          }}
                          className="px-3 py-1.5 text-xs font-bold rounded bg-cyan-800 hover:bg-cyan-700 text-white cursor-pointer"
                        >
                          名鑑で詳しく見る
                        </button>
                        {mine && (
                          <button
                            type="button"
                            onClick={() => {
                              close();
                              setCatalogTeamId(id);
                              if (userSlotSym) setActiveStatsTab(userSlotSym);
                              openTeamSubTab("stats-batters");
                            }}
                            className="px-3 py-1.5 text-xs font-bold rounded bg-lime-700 hover:bg-lime-600 text-white cursor-pointer"
                          >
                            自球団の編集画面へ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={close}
                          className="px-3 py-1.5 text-xs font-bold rounded bg-gray-800 hover:bg-gray-700 text-white border border-gray-600 cursor-pointer"
                        >
                          一覧へ戻る
                        </button>
                      </div>
                  </div>
                );
    }

    return (
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-4 py-4 px-2 text-white font-mono">
        <div className="w-full max-w-3xl">
          <h2 className="text-base font-black text-cyan-200 m-0">各球団</h2>
          <p className="text-[10px] text-gray-400 mt-1">全球団の選手・監督コーチを閲覧できます（編集は自球団のチーム画面のみ）。</p>
        </div>
        <div className="w-full max-w-3xl bg-black/40 border border-gray-700 rounded-lg p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {([
              { title: LEAGUE_LABEL.central, ids: CENTRAL_TEAM_IDS },
              { title: LEAGUE_LABEL.pacific, ids: PACIFIC_TEAM_IDS },
            ] as const).map((league) => (
              <div key={league.title} className="flex flex-col gap-1">
                <div className="text-[10px] font-bold text-gray-400 mb-0.5">{league.title}</div>
                {league.ids.map((id) => {
                  const mine = season.userTeamId === id;
                  const st = season.standings[id];
                  const color = getTeamColor(season, id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setBrowseRosterFilter("一軍");
                        setBrowseTeamId(id);
                      }}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                        mine
                          ? "border-lime-600 bg-lime-950/40 hover:bg-lime-950/60"
                          : "border-gray-800 bg-black/30 hover:border-cyan-700 hover:bg-black/50"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      <span className={`flex-1 min-w-0 truncate text-[11px] font-bold ${mine ? "text-lime-200" : "text-white"}`}>
                        {getTeamName(season, id)}
                        {mine ? "（自球団）" : ""}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0 font-mono">
                        {st ? `${st.wins}-${st.losses}` : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderStandingsScreen = () => {
    if (!season) {
      return <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">シーズン未開始</div>;
    }
    const centralRows = rankLeague(season.standings, "central");
    const pacificRows = rankLeague(season.standings, "pacific");
    const span = findInterleagueSpan(season.schedule);
    const cur = season.currentDayIndex;
    const inInterPeriod = isInterleaguePeriod(season.schedule, cur);
    const interAnnounceStart = (() => {
      if (!span?.startDate) return span?.startIdx ?? 0;
      const start = parseDateKey(normalizeDateKey(span.startDate));
      const weekBefore = new Date(start);
      weekBefore.setDate(weekBefore.getDate() - 7);
      const key = toDateKey(weekBefore);
      const idx = season.schedule.findIndex((d) => d.date && normalizeDateKey(d.date) === key);
      return idx >= 0 ? idx : Math.max(0, span.startIdx - 7);
    })();
    const showInterTable = !span ? false : cur >= interAnnounceStart;
    const interRows = rankInterleague(
      buildInterleagueStandings(season.schedule, season.completedGameIds, season.gameResults ?? {}),
    );
    const interNotices = interleagueNoticesForDay(season.schedule, cur);

    const renderLeagueTable = (title: string, rows: ReturnType<typeof rankLeague>) => (
      <div className="flex-1 min-w-0 bg-black/40 border border-gray-700 rounded-lg p-3">
        <div className="text-xs font-bold text-lime-300 mb-2">{title}</div>
        <table className="w-full text-[11px] text-left">
          <thead className="text-gray-500">
            <tr>
              <th className="py-1 pr-1">順</th>
              <th className="py-1">球団</th>
              <th className="py-1 text-right">勝</th>
              <th className="py-1 text-right">敗</th>
              <th className="py-1 text-right">分</th>
              <th className="py-1 text-right">率</th>
              <th className="py-1 text-right">差</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const name = getTeamName(season, r.teamId);
              const mine = season.userTeamId === r.teamId;
              return (
                <tr
                  key={r.teamId}
                  className={`${mine ? "text-lime-200 font-bold bg-lime-950/40" : "text-gray-200"} cursor-pointer hover:bg-white/10`}
                  onClick={() => openClubsTab(r.teamId)}
                  title="球団情報を見る（閲覧のみ）"
                >
                  <td className="py-1 pr-1">{r.rank}</td>
                  <td className="py-1 truncate max-w-[10rem]">
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle"
                      style={{ backgroundColor: getTeamColor(season, r.teamId) }}
                    />
                    {name}
                  </td>
                  <td className="py-1 text-right">{r.wins}</td>
                  <td className="py-1 text-right">{r.losses}</td>
                  <td className="py-1 text-right">{r.ties}</td>
                  <td className="py-1 text-right font-mono">{formatPct(r.pct)}</td>
                  <td className="py-1 text-right">{r.gb === 0 ? "-" : r.gb.toFixed(1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

    return (
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 p-3 text-white font-mono">
        <div className="shrink-0">
          <h2 className="text-base font-black text-amber-200 m-0">順位表</h2>
          <p className="text-[10px] text-gray-400 mt-0.5">
            球団名をタップすると「各球団」で詳細を閲覧できます（編集は自球団のみ）。
          </p>
        </div>

        {interNotices.length > 0 && (
          <div className="bg-sky-950/50 border border-sky-600/70 rounded-lg px-3 py-2.5 flex flex-col gap-1">
            {interNotices.map((n, i) => (
              <div key={i} className="text-[12px] font-bold text-sky-100 leading-snug">
                {n}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          {renderLeagueTable(LEAGUE_LABEL.central, centralRows)}
          {renderLeagueTable(LEAGUE_LABEL.pacific, pacificRows)}
        </div>

        {span && (
          <div className="bg-black/40 border border-sky-800/70 rounded-lg p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-xs font-bold text-sky-200">
                交流戦順位
                {inInterPeriod ? (
                  <span className="ml-2 text-[10px] text-lime-300">開催中</span>
                ) : showInterTable && cur < span.startIdx ? (
                  <span className="ml-2 text-[10px] text-amber-200">まもなく開幕</span>
                ) : cur > span.endIdx ? (
                  <span className="ml-2 text-[10px] text-gray-400">終了</span>
                ) : (
                  <span className="ml-2 text-[10px] text-gray-400">開幕前</span>
                )}
              </div>
              <div className="text-[10px] text-gray-400 font-mono">
                {formatScheduleDayLabel({ date: span.startDate, dayIndex: span.startIdx })}
                〜
                {formatScheduleDayLabel({ date: span.endDate, dayIndex: span.endIdx })}
              </div>
            </div>
            {!showInterTable ? (
              <p className="text-[11px] text-gray-500">
                交流戦順位は開幕1週間前から表示されます（告知もその日からホームに出ます）。
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead className="text-gray-500">
                      <tr>
                        <th className="py-1 pr-1">順</th>
                        <th className="py-1">球団</th>
                        <th className="py-1 text-right">勝</th>
                        <th className="py-1 text-right">敗</th>
                        <th className="py-1 text-right">分</th>
                        <th className="py-1 text-right">率</th>
                        <th className="py-1 text-right">差</th>
                      </tr>
                    </thead>
                    <tbody>
                      {interRows.map((r) => {
                        const name = getTeamName(season, r.teamId);
                        const mine = season.userTeamId === r.teamId;
                        const league = getTeamMeta(r.teamId).league;
                        return (
                          <tr
                            key={r.teamId}
                            className={`${mine ? "text-lime-200 font-bold bg-lime-950/40" : "text-gray-200"} cursor-pointer hover:bg-white/10`}
                            onClick={() => openClubsTab(r.teamId)}
                            title="球団情報を見る（閲覧のみ）"
                          >
                            <td className="py-1 pr-1">{r.rank}</td>
                            <td className="py-1 truncate max-w-[11rem]">
                              <span
                                className="inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle"
                                style={{ backgroundColor: getTeamColor(season, r.teamId) }}
                              />
                              {name}
                              <span className="ml-1 text-[9px] text-gray-500">{LEAGUE_SHORT[league]}</span>
                            </td>
                            <td className="py-1 text-right">{r.wins}</td>
                            <td className="py-1 text-right">{r.losses}</td>
                            <td className="py-1 text-right">{r.ties}</td>
                            <td className="py-1 text-right font-mono">{formatPct(r.pct)}</td>
                            <td className="py-1 text-right">
                              {r.wins + r.losses === 0 ? "-" : r.gb === 0 ? "-" : r.gb.toFixed(1)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[9px] text-gray-500 mt-2">
                  交流戦の対戦成績のみで全球団を並べています（リーグ順位とは別）。
                </p>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderPostseasonScreen = () => {
    if (!season) {
      return <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">シーズン未開始</div>;
    }
    const phase = season.phase ?? "regular";
    const series = buildPostseasonSeries(
      season.schedule,
      season.completedGameIds,
      season.gameResults ?? {},
    );
    const league = getTeamMeta(season.userTeamId).league;
    const ranked = rankLeague(season.standings, league);
    const userRank = ranked.findIndex((r) => r.teamId === season.userTeamId) + 1;
    const watching =
      phase !== "regular" && phase !== "complete" && !userExpectedToPlayAgain(season);
    const userNote =
      phase === "regular"
        ? "レギュラーシーズン終了後に、クライマックスシリーズと日本シリーズのカードがここに出ます。"
        : userExpectedToPlayAgain(season)
          ? `自軍はレギュラー${userRank}位。出場中または出場予定のシリーズを含めて確認できます。`
          : `自軍はレギュラー${userRank}位のため、この先のシリーズには出ていません。カードと結果を追いながら日程を進められます。`;

    const openGameLog = (gameId: string, historyId?: string, hasDetail?: boolean) => {
      if (historyId) {
        setHistoryDetailId(historyId);
        setShowHistoryModal(true);
        return;
      }
      if (hasDetail) setScheduleLogGameId(gameId);
    };

    return (
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col text-white font-mono bg-black/30 border border-fuchsia-900/50 rounded-lg">
        <div className="shrink-0 px-4 py-3 border-b border-fuchsia-900">
          <h3 className="font-black text-fuchsia-200 text-lg">ポストシーズン</h3>
          <p className="text-[10px] text-gray-400 font-sans mt-0.5">
            {phaseLabel(phase)}　・　{getTeamName(season, season.userTeamId)}
          </p>
          <p className="text-[11px] text-fuchsia-100/90 mt-1 leading-relaxed">{userNote}</p>
          {watching ? (
            <p className="text-[11px] text-amber-200 mt-1">
              観戦中です。ホームの「本日の結果を反映する」「次の試合日へ進む」で1試合日ずつ進めます。
            </p>
          ) : null}
        </div>
        <div className="p-3 flex flex-col gap-3">
          {series.length === 0 ? (
            <div className="text-sm text-gray-400 px-1 py-6 text-center">
              まだポストシーズンの日程はありません。レギュラーシーズンを終えると表示されます。
            </div>
          ) : (
            series.map((s) => {
              const aName = getTeamName(season, s.teamAId);
              const bName = getTeamName(season, s.teamBId);
              const aShow = s.teamAWins + s.teamAAdvantage;
              return (
                <section key={s.key} className="bg-black/40 border border-gray-700 rounded-lg p-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-xs font-black text-fuchsia-200">{s.title}</h4>
                    {s.winnerId ? (
                      <span className="text-[10px] font-bold text-lime-300">
                        勝者 {getTeamName(season, s.winnerId)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-gray-400">シリーズ継続中</span>
                    )}
                  </div>
                  <div className="text-sm font-black">
                    <span className={s.teamAId === season.userTeamId ? "text-lime-300" : "text-white"}>{aName}</span>
                    <span className="mx-2 text-amber-200">
                      {s.teamAAdvantage > 0 ? `${aShow}（実勝${s.teamAWins}＋アドバンテージ${s.teamAAdvantage}）` : s.teamAWins}
                      {" - "}
                      {s.teamBWins}
                    </span>
                    <span className={s.teamBId === season.userTeamId ? "text-lime-300" : "text-white"}>{bName}</span>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {s.games.map((g) => {
                      const away = getTeamName(season, g.awayId);
                      const home = getTeamName(season, g.homeId);
                      return (
                        <li
                          key={g.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded border border-gray-800 bg-black/30 text-[11px]"
                        >
                          <span className="min-w-0 truncate">
                            <span className="text-gray-500 mr-1.5">第{g.gameNo}戦</span>
                            <span className="text-gray-400 mr-1.5">{g.date.slice(5).replace("-", "/")}</span>
                            {away} VS {home}
                          </span>
                          <span className="shrink-0 font-mono text-right flex flex-col items-end gap-0.5">
                            {g.cancelled ? (
                              <span className="text-gray-500">打ち切り</span>
                            ) : g.completed && g.homeScore != null && g.awayScore != null ? (
                              <span className="text-white font-bold">{g.awayScore} - {g.homeScore}</span>
                            ) : (
                              <span className="text-cyan-300">未消化</span>
                            )}
                            {g.completed && (g.historyId || g.hasDetailLog) ? (
                              <button
                                type="button"
                                onClick={() => openGameLog(g.id, g.historyId, g.hasDetailLog)}
                                className="text-[9px] text-cyan-300 underline underline-offset-2 cursor-pointer font-bold"
                              >
                                経過を見る
                              </button>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })
          )}
        </div>
      </div>
    );
  };

  const renderHomeScreen = () => {
    const gameStarted = detailLog.length > 0;
    const pendingOtherToday =
      season && !userGameToday(season)
        ? pendingGamesOnDay(season, season.currentDayIndex).length
        : season
          ? pendingGamesOnDay(season, season.currentDayIndex, { excludeUserTeam: true }).length
          : 0;
    const watchingPostseason =
      !!season &&
      !isSeasonComplete(season) &&
      (season.phase ?? "regular") !== "regular" &&
      !userExpectedToPlayAgain(season);
    const statusText = !hasLiveMatchSlot || isPlaceholderMatch
      ? season && isSeasonComplete(season)
        ? "シーズン終了"
        : watchingPostseason
          ? pendingOtherToday > 0
            ? `ポストシーズン観戦（未消化 ${pendingOtherToday}試合）`
            : "ポストシーズン観戦（結果確認／次の試合日へ）"
        : pendingOtherToday > 0
          ? `自軍オフ日（未消化の他カード ${pendingOtherToday}試合）`
          : "自軍オフ日（他カード確認／次の自軍戦へ）"
      : gameOver
        ? `試合終了 ${teamA.name} ${teamA.score} - ${teamB.score} ${teamB.name}`
        : gameStarted
          ? `試合中 ${inning}回${isTop ? "表" : "裏"}　${teamA.name} ${teamA.score} - ${teamB.score} ${teamB.name}`
          : "試合前（オーダー確認から始まります）";
    const primaryLabel = gameOver ? "▶ 試合結果を見る・次の試合へ" : gameStarted ? "▶ 試合に戻る" : "▶ 試合を始める";

    const userName = season ? getTeamName(season, season.userTeamId) : "";
    const day = season ? season.schedule[season.currentDayIndex] : undefined;
    const todayGames = day?.games ?? [];
    const userRecord = season ? season.standings[season.userTeamId] : null;

    const teamCard = (tm: typeof teamA, mode: "manual" | "auto") => {
      const starter = tm.players[9];
      const rest = starter ? getRestIntervalInfo(starter) : null;
      const firstCount = tm.roster.filter((p) => (p.rosterStatus || "二軍") === "一軍").length;
      const hotCount = tm.roster.filter((p) => (p.rosterStatus || "二軍") === "一軍" && (p.condition ?? 3) >= 4).length;
  return (
        <div className="flex-1 min-w-0 bg-black/50 border border-gray-700 rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-lg font-black text-white truncate">{tm.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-gray-600 text-gray-300 shrink-0">
              {mode === "auto" ? "🤖 CPU" : "🎮 手動"}
            </span>
          </div>
          <div className="text-xs text-gray-300">
            <span className="text-gray-500">先発：</span>
            {starter ? (
              <span className="inline-flex items-center gap-1 flex-wrap align-middle">
                <span className="font-bold text-blue-200">{starter.name}</span>
                <ConditionBadge player={starter} compact />
                {rest && (
                  <span className={`px-1 rounded text-[10px] border ${rest.className}`} title={rest.hint}>
                    {rest.label}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-gray-500">未設定</span>
            )}
          </div>
          <div className="text-[11px] text-gray-400">
            一軍 {firstCount}/{FIRST_TEAM_MAX_SLOTS}人　好調以上 {hotCount}人
          </div>
        </div>
      );
    };

    const navItems: { icon: string; label: string; desc: string; onClick: () => void }[] = [
      {
        icon: "🏟️",
        label: "各球団",
        desc: "全球団の選手・監督コーチ（閲覧）",
        onClick: () => {
          setBrowseTeamId(null);
          setActiveTab("clubs");
        },
      },
      { icon: "📅", label: "カレンダー", desc: "全日程・日付別カード", onClick: () => openCalendarTab() },
      {
        icon: "📊",
        label: "順位表",
        desc: "リーグ順位・交流戦順位",
        onClick: () => setActiveTab("standings"),
      },
      {
        icon: "🏅",
        label: "タイトル・記録",
        desc: "首位打者などと歴代記録",
        onClick: () => setActiveTab("records"),
      },
      ...(season && isOffseason(season)
        ? [{
            icon: "🧳",
            label: "オフシーズン",
            desc: "引退・FA・ドラフト・外国人",
            onClick: () => setActiveTab("offseason"),
          }]
        : []),
      {
        icon: "🏆",
        label: "ポストシーズン",
        desc: season?.phase && season.phase !== "regular" ? "CS・日本シリーズを追う" : "レギュラー終了後に表示",
        onClick: () => setActiveTab("postseason"),
      },
      { icon: "📋", label: "オーダー設定（野手）", desc: "打順・守備位置", onClick: () => openTeamSubTab("order-batters") },
      { icon: "⚾", label: "オーダー設定（投手）", desc: "ローテ・本日の先発", onClick: () => openTeamSubTab("order-pitchers") },
      { icon: "🏆", label: "選手名鑑", desc: "能力・調子・今季と通算", onClick: () => openTeamSubTab("stats-batters") },
      { icon: "🏢", label: "一軍登録", desc: "昇格・降格・控え", onClick: () => openTeamSubTab("roster-management") },
      { icon: "🔁", label: "トレード", desc: "他球団と選手を交換", onClick: () => setActiveTab("trade") },
      { icon: "👔", label: "コーチ陣", desc: "監督・コーチの指導と調査", onClick: () => openTeamSubTab("coaches") },
      { icon: "📜", label: "試合履歴", desc: `直近${matchHistory.length}試合`, onClick: () => setShowHistoryModal(true) },
    ];

    return (
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-4 py-4 px-2 text-white font-mono">
        <div className="text-center flex flex-col items-center">
          <h1 className="m-0 p-0">
            <img
              src={`${import.meta.env.BASE_URL}title-logo.png`}
              alt="プロ野球ペナントシミュレータ"
              className="w-full max-w-[min(100%,28rem)] h-auto mx-auto drop-shadow-lg"
              draggable={false}
            />
          </h1>
          <p className="text-xs text-lime-200/70 mt-1">
            {season
              ? `${season.year}年シーズン（NPB公式日程）　自球団: ${userName}（手動）`
              : "セーブデータは自動で保存されています"}
          </p>
          {userRecord && day && (
            <p className="text-[11px] text-gray-300 mt-0.5">
              自軍成績 {userRecord.wins}勝{userRecord.losses}敗{userRecord.ties > 0 ? `${userRecord.ties}分` : ""}　
              本日 {formatScheduleDayFull(day)}
            </p>
          )}
          {season?.phase && season.phase !== "regular" && (
            <p className="text-[11px] text-amber-300 mt-0.5 font-bold">{phaseLabel(season.phase)}</p>
          )}
        </div>

        {season && (() => {
          const interNotices = interleagueNoticesForDay(season.schedule, season.currentDayIndex);
          if (interNotices.length === 0) return null;
          return (
            <div className="w-full max-w-3xl bg-sky-950/50 border border-sky-600/70 rounded-lg px-3 py-2.5 flex flex-col gap-2">
              {interNotices.map((n, i) => (
                <div key={i} className="text-[12px] font-bold text-sky-100 leading-snug">
                  {n}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab("standings")}
                className="self-start text-[11px] font-bold text-sky-200 underline underline-offset-2 hover:text-white cursor-pointer"
              >
                交流戦・リーグ順位表を見る →
              </button>
            </div>
          );
        })()}

        {dayAdvanceNotices.some((n) => n.includes("【他カード】")) && (
          <div className="w-full max-w-3xl rounded-lg border border-amber-800/70 bg-amber-950/30 px-3 py-2.5 flex flex-col gap-1.5">
            <div className="text-[11px] font-bold text-amber-200">他球団の試合結果（スキップ／消化）</div>
            <div className="max-h-40 overflow-y-auto text-[11px] text-amber-50/95 space-y-1">
              {dayAdvanceNotices
                .filter((n) => n.includes("【他カード】"))
                .slice(0, 20)
                .map((n, i) => (
                  <div key={i}>{n.replace("【他カード】", "")}</div>
                ))}
            </div>
          </div>
        )}

        {season && (() => {
          const recent = getRecentUserGames(season, 6);
          const todayWeather = day ? getDayWeather(season, day) : null;
          return (
            <div className="w-full max-w-3xl bg-black/40 border border-sky-900/60 rounded-lg p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-sky-200">直近6試合</div>
              </div>
              {recent.length === 0 ? (
                <p className="text-[11px] text-gray-500">まだ自軍の試合結果がありません</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {recent.map((row) => (
                    <div
                      key={row.gameId}
                      className={`rounded-md border px-1.5 py-1.5 text-center ${
                        row.mark === "〇"
                          ? "border-lime-700 bg-lime-950/40"
                          : row.mark === "×"
                            ? "border-rose-800 bg-rose-950/35"
                            : "border-amber-800 bg-amber-950/30"
                      }`}
                      title={`${row.date} ${getTeamShortName(season, row.opponentId)} ${row.weather}`}
                    >
                      <div
                        className={`text-base font-black leading-none ${
                          row.mark === "〇" ? "text-lime-300" : row.mark === "×" ? "text-rose-300" : "text-amber-200"
                        }`}
                      >
                        {row.mark}
                      </div>
                      <div className="text-[10px] text-gray-300 mt-1 font-bold">{row.weekday}</div>
                      <div className="text-[9px] text-gray-500 mt-0.5 truncate">
                        {WEATHER_EMOJI[row.weather]}{row.weather}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {todayWeather && (
                <div className="text-[11px] text-gray-300 border-t border-gray-800 pt-2">
                  本日の天気 {WEATHER_EMOJI[todayWeather]}
                  <span className="font-bold text-white ml-1">{todayWeather}</span>
                  <span className="text-gray-500 ml-2">（{getWeatherGameMods(todayWeather).effectLabel}）</span>
                </div>
              )}
            </div>
          );
        })()}

        <div className="w-full max-w-3xl bg-black/40 border border-gray-700 rounded-lg p-3">
          <div className="text-xs font-bold text-amber-200 mb-1.5">
            本日のカード
            {day ? (
              <span className="ml-2 text-amber-100/90 font-mono">
                {formatScheduleDayFull(day)}
                {season ? (() => {
                  const w = getDayWeather(season, day);
                  return (
                    <span className="ml-2 text-sky-200">
                      {WEATHER_EMOJI[w]}{w}
                      <span className="ml-1 text-gray-400 font-normal">（{getWeatherGameMods(w).effectLabel}）</span>
                    </span>
                  );
                })() : null}
              </span>
            ) : null}
          </div>
          {(() => {
            const renderGameRow = (g: (typeof todayGames)[number]) => {
              const mine = season && (g.homeId === season.userTeamId || g.awayId === season.userTeamId);
              const done = season?.completedGameIds.includes(g.id);
              const away = season ? getTeamName(season, g.awayId) : g.awayId;
              const home = season ? getTeamName(season, g.homeId) : g.homeId;
              const card = formatCardProgress(g);
              const result = season ? getGameResult(season, g.id) : undefined;
              const stage = g.stage && g.stage !== "regular" ? stageLabel(g.stage) : null;
              return (
                <div
                  key={g.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded border ${
                    mine ? "border-lime-600 bg-lime-950/40 text-lime-100" : "border-gray-800 text-gray-300"
                  }`}
                >
                  <span className="min-w-0 truncate">
                    {away} VS {home}
                    {card ? <span className="ml-1 text-[9px] text-amber-300">{card}</span> : null}
                    {g.interleague && !stage ? <span className="ml-1 text-[9px] text-sky-300">交流戦</span> : null}
                    {stage ? <span className="ml-1 text-[9px] text-fuchsia-300">{stage}</span> : null}
                  </span>
                  <span className="text-[10px] shrink-0 font-mono text-right">
                    {done && result
                      ? (
                        <>
                          <span>{result.awayScore}-{result.homeScore}</span>
                          {result.rainCalled ? (
                            <span className="block text-[9px] text-sky-300">雨天コールド{result.calledAfterInning ? `${result.calledAfterInning}回` : ""}</span>
                          ) : null}
                        </>
                      )
                      : done
                        ? "済"
                        : mine
                          ? "自軍戦"
                          : "自動"}
                  </span>
                </div>
              );
            };
            const centralToday = todayGames.filter((g) => !g.interleague && CENTRAL_TEAM_IDS.includes(g.homeId));
            const pacificToday = todayGames.filter((g) => !g.interleague && PACIFIC_TEAM_IDS.includes(g.homeId));
            const interToday = todayGames.filter((g) => g.interleague);
            if (todayGames.length === 0) {
              const wd = day ? getScheduleWeekday(day) : "";
              return (
                <div className="text-[11px] text-gray-400">
                  {wd === "月" ? "月曜は移動日・休養日（試合なし）" : "この日は試合なし（休養日）"}
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="flex flex-col gap-1">
                  <div className="text-[10px] font-bold text-lime-300/90 border-b border-lime-900 pb-0.5 mb-0.5">
                    {LEAGUE_LABEL.central}
                  </div>
                  {centralToday.length === 0 ? (
                    <div className="text-gray-500 px-1">カードなし</div>
                  ) : (
                    centralToday.map(renderGameRow)
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="text-[10px] font-bold text-sky-300/90 border-b border-sky-900 pb-0.5 mb-0.5">
                    {LEAGUE_LABEL.pacific}
                  </div>
                  {pacificToday.length === 0 ? (
                    <div className="text-gray-500 px-1">カードなし</div>
                  ) : (
                    pacificToday.map(renderGameRow)
                  )}
                </div>
                {interToday.length > 0 && (
                  <div className="sm:col-span-2 flex flex-col gap-1">
                    <div className="text-[10px] font-bold text-amber-300/90 border-b border-amber-900 pb-0.5 mb-0.5">
                      交流戦
                    </div>
                    {interToday.map(renderGameRow)}
                  </div>
                )}
              </div>
            );
          })()}
          {dayAdvanceNotices.length > 0 && (
            <div className="mt-2 text-[10px] text-gray-400 max-h-24 overflow-y-auto border-t border-gray-800 pt-1">
              {dayAdvanceNotices.slice(0, 12).map((n, i) => (
                <div key={i}>{n}</div>
              ))}
            </div>
          )}
        </div>

        <div className="w-full max-w-3xl flex flex-col gap-3 bg-[#003300] border-2 border-yellow-600/70 rounded-xl p-4 shadow-2xl">
          <div className="text-center text-sm font-bold text-yellow-300">{statusText}</div>
          {matchGameId ? (
            <>
              <div className="flex flex-col sm:flex-row items-stretch gap-3">
                {teamCard(teamA, controlModeA)}
                <div className="self-center text-xl font-black text-yellow-400 shrink-0">VS</div>
                {teamCard(teamB, controlModeB)}
              </div>
              <button
                type="button"
                onClick={handleHomePrimary}
                className="w-full py-4 border-b-4 font-extrabold text-lg rounded-lg shadow-lg bg-lime-500 hover:bg-lime-400 active:scale-[0.99] transition-all text-black border-lime-800 cursor-pointer"
              >
                {primaryLabel}
              </button>
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-yellow-800/80 bg-black/30 px-4 py-5 text-center flex flex-col gap-3">
              <div className="text-base font-black text-yellow-100/90">
                {season && isOffseason(season)
                  ? "オフシーズン"
                  : season && isSeasonComplete(season)
                  ? "シーズン終了"
                  : season?.phase && season.phase !== "regular"
                    ? `${phaseLabel(season.phase)}：この日に自軍戦はありません`
                    : "この日に自軍戦はありません"}
              </div>
              <p className="text-[11px] text-gray-300 leading-relaxed">
                {season && isOffseason(season)
                  ? "タイトル、引退、メジャー挑戦、FA、ドラフト、外国人獲得を進めます。"
                  : season && isSeasonComplete(season)
                  ? "クライマックスシリーズ・日本シリーズまで完了しました。"
                  : watchingPostseason
                    ? pendingOtherToday > 0
                      ? "自軍は出場していません。他カードの結果を消化し、ポストシーズン画面でシリーズを追えます。"
                      : "自軍は出場していません。結果を確認したら、次の試合日へ進めてCS・日本シリーズを追えます。"
                  : pendingOtherToday > 0
                    ? "先に他球団の試合結果を消化して確認できます。見終わったら「次の自軍戦日へ進む」でカレンダーを進めます。"
                    : "他カードは消化済みです。「次の自軍戦日へ進む」で次の自軍戦まで日程を進めます。"}
              </p>
              {season && isOffseason(season) && (
                <button
                  type="button"
                  onClick={() => setActiveTab("offseason")}
                  className="w-full py-3 border-b-4 font-extrabold text-sm rounded-lg shadow-lg bg-amber-500 hover:bg-amber-400 text-black border-amber-800 cursor-pointer"
                >
                  オフシーズンを進める
                </button>
              )}
              {season && (isSeasonComplete(season) || watchingPostseason || (season.phase && season.phase !== "regular")) && (
                <button
                  type="button"
                  onClick={() => setActiveTab("postseason")}
                  className="w-full py-3 border-b-4 font-extrabold text-sm rounded-lg shadow-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white border-fuchsia-900 cursor-pointer"
                >
                  🏆 ポストシーズンを見る
                </button>
              )}
              {season && !isSeasonComplete(season) && (
                <div className="flex flex-col gap-2">
                  {pendingOtherToday > 0 ? (
                    <button
                      type="button"
                      disabled={isSkippingDays}
                      onClick={() => {
                        digestOtherGamesToday();
                      }}
                      className="w-full py-4 border-b-4 font-extrabold text-lg rounded-lg shadow-lg bg-lime-500 hover:bg-lime-400 active:scale-[0.99] transition-all text-black border-lime-800 cursor-pointer"
                    >
                      ▶ 他カードの結果を消化する（{pendingOtherToday}試合）
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={isSkippingDays}
                    onClick={() => proceedToNextUserGame()}
                    className={`w-full py-4 border-b-4 font-extrabold text-lg rounded-lg shadow-lg active:scale-[0.99] transition-all cursor-pointer ${
                      pendingOtherToday > 0
                        ? "bg-amber-600 hover:bg-amber-500 text-black border-amber-900"
                        : "bg-lime-500 hover:bg-lime-400 text-black border-lime-800"
                    }`}
                  >
                    {watchingPostseason
                      ? pendingOtherToday > 0
                        ? "▶ 本日の結果を反映する"
                        : "▶ 次の試合日へ進む"
                      : "▶ 次の自軍戦日へ進む"}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2 border-t border-yellow-900/50 pt-3">
            <div className="text-[11px] font-bold text-yellow-200/90">日程スキップ</div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="スキップ期間">
              {([
                [1, "1日"],
                [7, "1週間"],
                [30, "1ヶ月"],
              ] as const).map(([n, label]) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={skipAmount === n}
                  onClick={() => setSkipAmount(n)}
                  className={`min-h-[2.75rem] px-2 py-1.5 rounded border text-[11px] font-bold cursor-pointer leading-tight ${
                    skipAmount === n
                      ? "bg-amber-600 border-amber-300 text-black"
                      : "bg-black/40 border-gray-600 text-gray-300 hover:border-amber-700"
                  }`}
                >
                  <span className="block">{label}</span>
                  <span className="block text-[9px] opacity-80 font-normal">カレンダー{n}日</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isSkippingDays || !season}
              onClick={() => skipSeasonByDays(skipAmount)}
              className={`w-full min-h-[2.75rem] py-2.5 text-sm font-black rounded border-b-4 ${
                isSkippingDays
                  ? "bg-gray-700 text-gray-400 border-gray-900 cursor-wait"
                  : "bg-amber-500 hover:bg-amber-400 text-black border-amber-800 cursor-pointer"
              }`}
            >
              {isSkippingDays
                ? "スキップ中…"
                : `${skipAmount === 1 ? "1日" : skipAmount === 7 ? "1週間" : "1ヶ月"}先までスキップ実行`}
            </button>
            <div className="text-center text-[10px] text-gray-400 leading-relaxed">
              自軍戦がない日の「1日」は、その日の他球団試合をすぐ消化して結果表示します（日付は進めません）。見終わったら「次の自軍戦日へ進む」か、まとめてスキップしてください。
            </div>
          </div>
          <div className="text-center text-[11px] text-gray-400">
            自軍戦のみ手動。オフ日に試合画面は開きません（他カード消化→次の自軍戦日へ）。
          </div>
        </div>

        <div className="w-full max-w-3xl grid grid-cols-2 sm:grid-cols-4 gap-2">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="bg-black/50 hover:bg-black/70 border border-gray-700 hover:border-lime-600 rounded-lg p-3 flex flex-col items-center gap-1 text-center transition-colors cursor-pointer"
            >
              <span className="text-2xl">{item.icon}</span>
              <span className="text-xs font-bold text-lime-200">{item.label}</span>
              <span className="text-[10px] text-gray-400">{item.desc}</span>
            </button>
          ))}
        </div>

        <p className="text-[10px] text-gray-500 text-center">
          データの初期化（新シーズン）は右上の「設定」から行えます。
        </p>
      </div>
    );
  };

  if (!season) {
    return (
      <>
        <SeasonSetup
          onStart={handleStartSeason}
          onOpenHelp={() => {
            setHelpMode("brief");
            setHelpIntro(false);
            setShowHelpModal(true);
          }}
        />
        {showHelpModal ? (
          <GameHelpModal
            mode={helpMode}
            intro={helpIntro}
            onModeChange={setHelpMode}
            onClose={() => {
              setShowHelpModal(false);
              setHelpIntro(false);
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="app-shell bg-[#004d00] p-2 font-mono select-none w-full">
      {showPregameOrderModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-[60] p-4">
          <div className="bg-[#002b00] border-4 border-lime-500 p-5 flex flex-col gap-3 shadow-2xl rounded max-w-4xl w-full max-h-[92vh] text-white font-mono">
            <div className="flex items-center justify-between border-b border-lime-800 pb-2 shrink-0">
              <h3 className="text-lg font-black text-lime-400">📋 試合前オーダー最終確認</h3>
              <span className="text-[10px] text-gray-400">打順・守備・本日の先発を確認してから開始</span>
            </div>
            {gameDayNotices.length > 0 && (
              <div className="bg-amber-950/60 border border-amber-600 rounded p-2 text-[11px] text-amber-100 shrink-0">
                <div className="font-bold text-amber-300 mb-1">📢 本日のお知らせ</div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {gameDayNotices.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto min-h-0 flex-1 pr-1">
              {([teamA, teamB] as const).map((tm, ti) => {
                const sym = ti === 0 ? "A" : "B";
                const pitcher = tm.players[9];
                return (
                  <div key={sym} className="bg-black/40 border border-gray-700 rounded p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300 text-sm">{tm.name}</span>
                      {canManageTeamSlot(sym) ? (
                      <button
                        type="button"
                        onClick={() => handleApplyBestOrder(sym)}
                        className="px-2 py-1 text-[10px] font-bold rounded bg-lime-700 hover:bg-lime-600 text-white border border-lime-500"
                      >
                        ⚡ ベストオーダー
                </button>
              ) : (
                        <span className="text-[10px] text-gray-500">閲覧のみ</span>
                      )}
                    </div>
                    {canManageTeamSlot(sym) ? (
                      renderTodayStarterPicker(sym, true)
                    ) : (
                      <div className="text-[10px] text-blue-300 font-bold">
                        先発: #{formatJerseyDisplay(pitcher?.jerseyNumber)} {pitcher?.name}（{displayPitcherRole(pitcher?.pitcherRole)}）
                        {pitcher && <span className="ml-1 inline-block align-middle"><ConditionBadge player={pitcher} compact /></span>}
                        {pitcher && <div className="mt-1"><PitcherAbilityValues player={pitcher} /></div>}
                      </div>
                    )}
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="text-gray-400">
                          <th className="text-left py-0.5">打順</th>
                          <th className="text-left">守備</th>
                          <th className="text-left">選手</th>
                          <th className="text-left">能力</th>
                          <th className="text-center">調子</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tm.players.slice(0, 9).map((p, idx) => (
                          <tr key={p.id} className="border-t border-gray-800">
                            <td className="py-0.5 text-lime-400 font-bold">{idx + 1}</td>
                            <td>{getFullPositionName(getPositionName(getPlayerCurrentPositionIndex(p, idx)))}</td>
                            <td className="font-bold text-white truncate max-w-[10rem]">#{formatJerseyDisplay(p.jerseyNumber)} {p.name}{countsAsForeign(p) && <span className="ml-1 text-orange-300">[外]</span>}</td>
                            <td><FielderAbilityValues player={p} /></td>
                            <td className="text-center"><ConditionBadge player={p} compact /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2 justify-end border-t border-lime-900 pt-3 shrink-0">
                    <button
                type="button"
                      onClick={() => {
                  setActiveTab("team");
                  setActiveTeamSubTab("order-batters");
                  if (userSlotSym) setActiveStatsTab(userSlotSym);
                  setShowPregameOrderModal(false);
                      }}
                className="px-3 py-2 text-xs font-bold rounded bg-gray-800 hover:bg-gray-700 border border-gray-600"
                    >
                オーダーを編集する
                    </button>
                    <button
                type="button"
                onClick={confirmPregameOrder}
                className="px-4 py-2 text-sm font-black rounded bg-lime-500 hover:bg-lime-400 text-black border-b-4 border-lime-800"
                    >
                試合開始
                    </button>
                  </div>
          </div>
        </div>
      )}

      <div className="app-main-card bg-[#004d00] border-4 border-gray-800 p-3 flex flex-col gap-2 shadow-2xl rounded-sm w-full max-w-none">
        
        {/* PAGE HEADER（各画面へはホームから移動する） */}
        <div className="flex shrink-0 bg-black/60 p-1 rounded border-2 border-gray-700 gap-2 items-center justify-between">
          <div className="flex-1 flex items-center gap-3 min-w-0">
            {activeTab === "home" ? (
              <span className="px-3 py-1.5 text-xs font-bold text-lime-300">🏠 ホーム</span>
            ) : (
              <>
            <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="px-3 py-1.5 text-xs font-bold rounded bg-lime-500 hover:bg-lime-400 text-black shadow transition-colors cursor-pointer shrink-0"
            >
                  ← ホームへ戻る
            </button>
                <span className="text-xs font-bold text-gray-300 truncate">
                  {activeTab === "game"
                    ? "🎮 試合シミュレーター"
                    : activeTab === "team"
                      ? "👥 チーム"
                      : activeTab === "clubs"
                        ? "🏟️ 各球団"
                        : activeTab === "standings"
                          ? "📊 順位表"
                          : activeTab === "postseason"
                            ? "🏆 ポストシーズン"
                            : activeTab === "records"
                              ? "🏅 タイトル・記録"
                              : activeTab === "offseason"
                                ? "🧳 オフシーズン"
                                : activeTab === "trade"
                                  ? "🔁 トレード"
                          : "📅 カレンダー"}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setHelpMode("brief");
                setHelpIntro(false);
                setShowHelpModal(true);
              }}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors flex items-center justify-center gap-1.5 font-bold text-xs"
              title="使用説明を開く"
            >
              <CircleHelp className="w-5 h-5" />
              <span className="hidden md:inline">使用説明</span>
            </button>
          <button
              type="button"
            onClick={() => setShowSettingsModal(true)}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors flex items-center justify-center gap-1.5 font-bold text-xs"
            title="ペナント設定を開く"
          >
            <Settings className="w-5 h-5" />
            <span className="hidden md:inline">設定</span>
          </button>
          </div>
        </div>

        {showHelpModal && (
          <GameHelpModal
            mode={helpMode}
            intro={helpIntro}
            onModeChange={setHelpMode}
            onClose={() => {
              setShowHelpModal(false);
              setHelpIntro(false);
            }}
          />
        )}

        {showSettingsModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-[#002b00] border-4 border-lime-600 p-6 flex flex-col gap-5 shadow-2xl rounded max-w-md w-full text-white font-mono">
              <div className="flex items-center justify-between border-b border-lime-800 pb-3">
                <h3 className="text-lg font-black text-lime-400 flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  ペナント設定
                </h3>
                <button 
                  onClick={() => {
                    setShowSettingsModal(false);
                    setConfirmSettingsFresh(false);
                  }}
                  className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer"
                >
                  ✕ 閉じる
                </button>
              </div>

              <div className="flex flex-col gap-4">
                {season && (
                  <div className="bg-black/40 p-3 rounded border border-lime-900/50 flex flex-col gap-2">
                    <div className="text-lime-300 font-bold text-xs">自球団名の変更</div>
                    <p className="text-[10px] text-gray-400 font-sans">
                      いまの自球団: {getTeamName(season, season.userTeamId)}（他球団名はセットアップ時のみ変更できます）
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={teamRenameDraft || getTeamName(season, season.userTeamId)}
                        maxLength={TEAM_NAME_MAX_LENGTH}
                        onChange={(e) => {
                          setTeamRenameDraft(e.target.value);
                          setTeamRenameError(null);
                        }}
                        className="flex-1 bg-gray-950 border border-gray-600 rounded px-2 py-1 text-xs text-white"
                      />
                      <button
                        type="button"
                        className="px-3 py-1 text-xs font-bold rounded bg-lime-700 hover:bg-lime-600 text-white cursor-pointer"
                        onClick={() => {
                          const draft = (teamRenameDraft || getTeamName(season, season.userTeamId)).trim();
                          const others = season.teams.filter((t) => t.id !== season.userTeamId).map((t) => t.name);
                          const parsed = validateTeamName(draft, others);
                          if (parsed.ok === false) {
                            setTeamRenameError(parsed.error);
                            return;
                          }
                          const next: SeasonState = {
                            ...season,
                            teams: season.teams.map((t) =>
                              t.id === season.userTeamId ? { ...t, name: parsed.value } : t,
                            ),
                          };
                          saveSeasonState(next);
                          setSeason(next);
                          localStorage.setItem(`teamName_${season.userTeamId}`, parsed.value);
                          if (matchAwayId === season.userTeamId) setTeamA((prev) => ({ ...prev, name: parsed.value }));
                          if (matchHomeId === season.userTeamId) setTeamB((prev) => ({ ...prev, name: parsed.value }));
                          setTeamRenameDraft(parsed.value);
                          setTeamRenameError(null);
                          setInfo(`自球団名を「${parsed.value}」に変更しました`);
                        }}
                      >
                        変更
                      </button>
                    </div>
                    {teamRenameError && <div className="text-[10px] text-red-300">{teamRenameError}</div>}
                  </div>
                )}

                {/* 最初から完全に初期化 */}
                <div className="bg-red-950/20 p-3 rounded border border-red-900/40 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-red-400 font-bold text-xs uppercase">
                    <span>💥</span>
                    <span>最初から完全に初期化 (強硬リセット)</span>
                  </div>
                  <p className="text-[10px] text-gray-300 leading-relaxed">
                    12球団の選手・コーチ・日程・順位・通算成績をすべて削除し、シーズンセットアップ（球団名の設定）からやり直します。
                  </p>
                  {!confirmSettingsFresh ? (
                    <button
                      onClick={() => setConfirmSettingsFresh(true)}
                      className="w-full mt-1 py-2 bg-red-700 hover:bg-red-600 text-white font-bold text-xs rounded shadow active:scale-95 transition-all text-center cursor-pointer animate-pulse"
                    >
                      完全に初期化して最初から始める
                    </button>
                  ) : (
                    <div className="flex flex-col gap-2 mt-1 p-2 bg-red-950/40 border border-red-800 rounded">
                      <div className="text-[10px] text-red-200 font-bold">本当にすべてのデータを初期状態にリセットしますか？</div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            handleStartFresh();
                            returnHomeAfterReset();
                            setShowSettingsModal(false);
                            setConfirmSettingsFresh(false);
                          }}
                          className="flex-1 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] rounded cursor-pointer transition-colors"
                        >
                          はい
                        </button>
                        <button
                          onClick={() => setConfirmSettingsFresh(false)}
                          className="flex-1 py-1 bg-gray-750 hover:bg-gray-650 text-white font-bold text-[10px] rounded cursor-pointer transition-colors"
                        >
                          いいえ
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 現在の試合をリセット */}
                <div className="bg-lime-950/20 p-3 rounded border border-lime-900/40 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-lime-400 font-bold text-xs uppercase">
                    <span>🔄</span>
                    <span>現在のイニング状況をリセット</span>
                  </div>
                  <p className="text-[10px] text-gray-300 leading-relaxed">
                    現在プレイしているゲームの進行状況（イニング、アウトカウント、塁上走者情報、スコアボード）をクリアし、1回表に戻してやり直します。（※選手名やこれまで累積された通算成績は消えません）
                  </p>
                  <button
                    onClick={() => {
                      reset();
                      returnHomeAfterReset();
                      setShowSettingsModal(false);
                      setInfo("ゲーム進行をリセットしました（通算成績は保持されます）");
                    }}
                    className="w-full mt-1 py-2 bg-gray-700 hover:bg-gray-650 text-white font-bold text-xs rounded shadow active:scale-95 transition-all text-center cursor-pointer"
                  >
                    試合状況をリセット
                  </button>
                </div>
              </div>

              <div className="flex justify-end border-t border-lime-800 pt-3">
                <button
                  onClick={() => {
                    setShowSettingsModal(false);
                    setConfirmSettingsFresh(false);
                  }}
                  className="px-4 py-1.5 bg-gray-800 hover:bg-gray-700 text-white font-bold text-xs rounded border border-gray-600 transition-all cursor-pointer"
                >
                  閉じる
                </button>
              </div>
            </div>
          </div>
        )}

        
        {scheduleLogGameId && season && (() => {
          const r = getGameResult(season, scheduleLogGameId);
          const g = season.schedule.flatMap((d) => d.games).find((x) => x.id === scheduleLogGameId);
          if (!r?.detailLog?.length) return null;
          return (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-gray-900 border-2 border-sky-700 p-5 rounded-lg max-w-lg w-full max-h-[80vh] overflow-hidden flex flex-col text-white">
                <div className="flex justify-between items-center mb-2 border-b border-gray-700 pb-2 shrink-0">
                  <h3 className="font-bold text-sky-300 text-sm">
                    試合経過
                    {g ? `　${getTeamName(season, g.awayId)} ${r.awayScore}-${r.homeScore} ${getTeamName(season, g.homeId)}` : ""}
                  </h3>
                  <button type="button" onClick={() => setScheduleLogGameId(null)} className="text-gray-400 hover:text-white text-sm cursor-pointer">
                    ✕
                  </button>
                </div>
                <div className="overflow-y-auto min-h-0 text-[10px] font-mono space-y-0.5 pr-1">
                  {r.detailLog.map((row, i) => (
                    <div key={i} className="text-gray-300 leading-snug">
                      <span className="text-amber-200/90">{row.inning}</span>{" "}
                      <span className="text-gray-500">{row.batter}</span> {row.result}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {showHistoryModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-gray-900 border-2 border-cyan-700 p-5 rounded-lg max-w-xl w-full max-h-[85vh] overflow-y-auto text-white">
              <div className="flex justify-between items-center mb-3 border-b border-gray-700 pb-2">
                <h3 className="font-bold text-cyan-400">試合履歴</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowHistoryModal(false);
                    setHistoryDetailId(null);
                  }}
                  className="text-gray-400 hover:text-white text-sm"
                >
                  ✕
                </button>
              </div>
              <p className="text-[10px] text-gray-500 mb-2">
                自軍戦にくわえ、スキップ／他カードで消化した試合（打席シミュ）もここに残ります。行を押すと経過を見れます。
              </p>
              {matchHistory.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-8">まだ履歴がありません</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {matchHistory.map((h) => {
                    const open = historyDetailId === h.id;
                    const scoringLog = (h.detailLog || []).filter((row) => (row.runs || 0) > 0);
                    const fmtIp = (outs: number) => `${Math.floor(outs / 3)}.${outs % 3}`;
                    const renderBatTable = (title: string, rows: NonNullable<typeof h.boxScore>["awayBatters"]) => (
                      <div className="mb-2">
                        <div className="text-[10px] font-bold text-lime-300 mb-0.5">{title}</div>
                        <table className="w-full text-[9px] text-left">
                          <thead className="text-gray-500">
                            <tr>
                              <th className="py-0.5">選手</th>
                              <th className="text-right">打</th>
                              <th className="text-right">安</th>
                              <th className="text-right">点</th>
                              <th className="text-right">打点</th>
                              <th className="text-right">本</th>
                              <th className="text-right">四</th>
                              <th className="text-right">三振</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((b) => (
                              <tr key={b.name} className="text-gray-200 border-t border-gray-800/80">
                                <td className="py-0.5 truncate max-w-[7rem]">{b.name}</td>
                                <td className="text-right">{b.ab}</td>
                                <td className="text-right">{b.h}</td>
                                <td className="text-right">{b.r}</td>
                                <td className="text-right">{b.rbi}</td>
                                <td className="text-right">{b.hr}</td>
                                <td className="text-right">{b.bb}</td>
                                <td className="text-right">{b.so}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                    const renderPitTable = (title: string, rows: NonNullable<typeof h.boxScore>["awayPitchers"]) => (
                      <div className="mb-2">
                        <div className="text-[10px] font-bold text-sky-300 mb-0.5">{title}</div>
                        <table className="w-full text-[9px] text-left">
                          <thead className="text-gray-500">
                            <tr>
                              <th className="py-0.5">投手</th>
                              <th className="text-right">回</th>
                              <th className="text-right">被安</th>
                              <th className="text-right">失</th>
                              <th className="text-right">自責</th>
                              <th className="text-right">四</th>
                              <th className="text-right">奪三</th>
                              <th className="text-right">被本</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((p) => (
                              <tr key={p.name} className="text-gray-200 border-t border-gray-800/80">
                                <td className="py-0.5 truncate max-w-[7rem]">{p.name}</td>
                                <td className="text-right">{fmtIp(p.outs)}</td>
                                <td className="text-right">{p.h}</td>
                                <td className="text-right">{p.r}</td>
                                <td className="text-right">{p.er}</td>
                                <td className="text-right">{p.bb}</td>
                                <td className="text-right">{p.so}</td>
                                <td className="text-right">{p.hr}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                    return (
                      <li key={h.id} className="bg-black/40 rounded border border-gray-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            if (open) setHistoryDetailId(null);
                            else {
                              setHistoryDetailId(h.id);
                              setHistoryDetailTab(h.boxScore ? "box" : "log");
                            }
                          }}
                          className="w-full text-left p-2 hover:bg-white/5 cursor-pointer"
                        >
                          <div className="font-bold text-lime-300">
                            {h.teamAName} {h.scoreA} - {h.scoreB} {h.teamBName}
                            {h.simulated ? (
                              <span className="ml-2 text-[9px] font-normal text-sky-300">CPU消化</span>
                            ) : null}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {h.date}（{h.weekday}） {h.time} / {h.venue}
                            <span className="ml-2 text-cyan-500">{open ? "▲ 閉じる" : "▼ 詳細"}</span>
                          </div>
                        </button>
                        {open && (
                          <div className="border-t border-gray-800 bg-black/50">
                            <div className="flex gap-1 px-2 pt-2">
                              {(
                                [
                                  ["highlights", "見どころ"],
                                  ["scoring", "得点実況"],
                                  ["log", "全打席"],
                                  ["box", "投打成績"],
                                ] as const
                              ).map(([tab, label]) => (
                                <button
                                  key={tab}
                                  type="button"
                                  onClick={() => setHistoryDetailTab(tab)}
                                  className={`px-2 py-1 text-[10px] font-bold rounded cursor-pointer ${
                                    historyDetailTab === tab
                                      ? "bg-cyan-800 text-white"
                                      : "bg-gray-800 text-gray-400 hover:text-white"
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            <div className="max-h-64 overflow-y-auto px-2 py-1.5 text-[10px] font-mono space-y-0.5">
                              {historyDetailTab === "box" ? (
                                h.boxScore ? (
                                  <div className="space-y-2 py-1">
                                    {h.inningScores ? (
                                      <div className="text-[9px] text-gray-400 mb-1">
                                        スコア進行（回） 先攻 {[...h.inningScores.away].map((v) => (v === "-" ? "·" : v)).join(" ")}
                                        ／ 後攻 {[...h.inningScores.home].map((v) => (v === "-" ? "·" : v)).join(" ")}
                                      </div>
                                    ) : null}
                                    {renderBatTable(`${h.teamAName}（打者）`, h.boxScore.awayBatters)}
                                    {renderPitTable(`${h.teamAName}（投手）`, h.boxScore.awayPitchers)}
                                    {renderBatTable(`${h.teamBName}（打者）`, h.boxScore.homeBatters)}
                                    {renderPitTable(`${h.teamBName}（投手）`, h.boxScore.homePitchers)}
                                  </div>
                                ) : (
                                  <div className="text-gray-500 py-2">投打成績データがありません</div>
                                )
                              ) : historyDetailTab === "highlights" ? (
                                pickHighlights(h.detailLog || []).length === 0 ? (
                                  <div className="text-gray-500 py-2">見どころはありません</div>
                                ) : (
                                  pickHighlights(h.detailLog || []).map((row) => (
                                    <div key={row.index} className="text-amber-100 leading-snug border-l-2 border-amber-500/70 pl-1.5 my-0.5">
                                      <span className="text-amber-300">{row.inning}</span>{" "}
                                      <span className="text-gray-400">{row.batter}</span> {row.result}
                                      <span className="text-lime-300/90"> {row.score}</span>
                                    </div>
                                  ))
                                )
                              ) : historyDetailTab === "scoring" ? (
                                scoringLog.length === 0 ? (
                                  <div className="text-gray-500 py-2">得点シーンがありません</div>
                                ) : (
                                  scoringLog.map((row, i) => (
                                    <div key={i} className="text-amber-100 leading-snug border-l-2 border-amber-500/70 pl-1.5 my-0.5">
                                      <span className="text-amber-300">{row.inning}</span>{" "}
                                      <span className="text-gray-400">{row.batter}</span> {row.result}
                                      <span className="text-lime-300/90"> （+{row.runs}点）</span>
                                    </div>
                                  ))
                                )
                              ) : (h.detailLog || []).length === 0 ? (
                                <div className="text-gray-500 py-2">経過ログがありません</div>
                              ) : (
                                h.detailLog.map((row, i) => (
                                  <div
                                    key={i}
                                    className={`leading-snug ${(row.runs || 0) > 0 ? "text-amber-100" : "text-gray-300"}`}
                                  >
                                    <span className="text-amber-200/90">{row.inning}</span>{" "}
                                    <span className="text-gray-500">{row.batter}</span> {row.result}
                                    {(row.runs || 0) > 0 ? (
                                      <span className="text-lime-300/80"> +{row.runs}</span>
                                    ) : null}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {renameTarget && (() => {
          const team = renameTarget.teamSym === "A" ? teamA : teamB;
          const coach = renameTarget.coachId ? coaches[renameTarget.teamSym].find((c) => c.id === renameTarget.coachId) : undefined;
          const rosterPlayer = team.roster.find((p) => p.id === renameTarget.playerId);
          const player = coach
            ? { id: coach.id, name: coach.name, jerseyNumber: coach.jerseyNumber, isForeign: false }
            : rosterPlayer;
          if (!player) return null;
          const save = () => {
            const error = coach
              ? handleRenameCoach(renameTarget.teamSym, coach.id, renameTarget.draft)
              : handleRenamePlayer(renameTarget.teamSym, player.id, renameTarget.draft);
            if (error) setRenameTarget({ ...renameTarget, error });
            else setRenameTarget(null);
          };
          const randomize = () => {
            const others = [...team.roster.map((p) => p.name), ...coaches[renameTarget.teamSym].map((c) => c.name)].filter((n) => n !== player.name);
            setRenameTarget({ ...renameTarget, draft: randomPlayerName(!!player.isForeign, others), error: null });
          };
          return (
            <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 font-mono" onClick={() => setRenameTarget(null)}>
              <div
                className="bg-[#002b00] border-4 border-lime-600 p-4 flex flex-col gap-3 shadow-2xl rounded max-w-md w-full text-white"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="名前を変更"
              >
                <div className="flex items-center justify-between border-b border-lime-800 pb-2">
                  <h3 className="text-sm sm:text-base font-black text-lime-400">
                    名前を変更：{coach ? `${coachRoleInfo(coach.role).label} ` : ""}#{formatJerseyDisplay(player.jerseyNumber)} {player.name}
                  </h3>
                  <button onClick={() => setRenameTarget(null)} className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer">
                    ✕ 閉じる
                  </button>
                </div>
                <input
                  type="text"
                  autoFocus
                  maxLength={PLAYER_NAME_MAX_LENGTH}
                  value={renameTarget.draft}
                  onChange={(e) => setRenameTarget({ ...renameTarget, draft: e.target.value, error: null })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) save();
                    if (e.key === "Escape") setRenameTarget(null);
                  }}
                  aria-label="新しい名前"
                  className={`w-full bg-gray-950 border rounded px-3 py-2 text-base font-bold focus:outline-none ${
                    renameTarget.error ? "border-red-500 text-red-300" : "border-gray-600 text-white focus:border-lime-500"
                  }`}
                />
                <div className="text-xs text-gray-400 font-sans">
                  {PLAYER_NAME_MAX_LENGTH}文字まで。{player.isForeign ? "外国人選手はカタカナの登録名" : "「名字 名前」"}がおすすめです。
                </div>
                {renameTarget.error && (
                  <div className="text-xs text-red-300 bg-red-950/50 border border-red-700 rounded px-3 py-1.5 font-sans">{renameTarget.error}</div>
                )}
                <div className="flex flex-wrap gap-2 justify-between">
                  <button
                    type="button"
                    onClick={randomize}
                    className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm font-bold rounded cursor-pointer"
                  >
                    🎲 ランダムで決める
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRenameTarget(null)}
                      className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm font-bold rounded cursor-pointer border border-gray-700"
                    >
                      やめる
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      className="px-4 py-2 bg-lime-500 hover:bg-lime-400 text-black text-sm font-bold rounded cursor-pointer"
                    >
                      変更する
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {confirmDialog && (
          <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[60] p-4 font-mono" onClick={() => setConfirmDialog(null)}>
            <div
              className="bg-[#002b00] border-4 border-amber-500 p-5 flex flex-col gap-3 shadow-2xl rounded max-w-md w-full text-white"
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-label={confirmDialog.title}
            >
              <h3 className="text-base font-black text-amber-300 border-b border-amber-800 pb-2">⚠️ {confirmDialog.title}</h3>
              <ul className="list-disc pl-5 space-y-1 text-sm font-sans text-gray-100">
                {confirmDialog.lines.map((line) => <li key={line}>{line}</li>)}
              </ul>
              <p className="text-sm font-bold text-white font-sans">本当によろしいですか？</p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm font-bold rounded cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { onConfirm } = confirmDialog;
                    setConfirmDialog(null);
                    onConfirm();
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-black rounded cursor-pointer"
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {coachJerseyPicker && (() => {
          const { teamSym, coachId } = coachJerseyPicker;
          const team = teamSym === "A" ? teamA : teamB;
          const coach = coaches[teamSym].find((c) => c.id === coachId);
          if (!coach) return null;
          const holders = new Map<string, string>([
            ...team.roster.map((p): [string, string] => [formatJerseyDisplay(p.jerseyNumber), p.name]),
            ...coaches[teamSym].filter((c) => c.id !== coachId).map((c): [string, string] => [c.jerseyNumber, `${c.name}（${coachRoleInfo(c.role).label}）`]),
          ]);
          const close = () => setCoachJerseyPicker(null);
          return (
            <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 font-mono" onClick={close}>
              <div
                className="bg-[#002b00] border-4 border-lime-600 p-4 flex flex-col gap-3 shadow-2xl rounded max-w-2xl w-full text-white"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="コーチの背番号を選ぶ"
              >
                <div className="flex items-center justify-between border-b border-lime-800 pb-2">
                  <h3 className="text-sm sm:text-base font-black text-lime-400">
                    背番号を選ぶ：{coachRoleInfo(coach.role).label} {coach.name}（現在 #{coach.jerseyNumber}）
                  </h3>
                  <button onClick={close} className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer">✕ 閉じる</button>
                </div>
                <div className="text-xs text-gray-300 font-sans">
                  監督・コーチは 70〜99 から選べます。<span className="text-blue-300 font-bold">青</span>が今の番号、名前入りの番号は選手・他のコーチがつけています。
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {getCoachJerseyChoices().map((value) => {
                    const holder = holders.get(value);
                    const isCurrent = value === coach.jerseyNumber;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={!!holder}
                        onClick={() => {
                          if (isCurrent) return close();
                          const error = handleSetCoachJersey(teamSym, coachId, value);
                          if (error) setCoachJerseyPicker({ ...coachJerseyPicker, error });
                          else close();
                        }}
                        title={holder ? `${holder}がつけています` : isCurrent ? "現在の背番号" : `#${value} にする`}
                        className={`py-1.5 rounded border text-xs font-bold leading-tight ${
                          isCurrent
                            ? "bg-blue-600 text-white border-blue-300 cursor-pointer"
                            : holder
                            ? "bg-gray-900 text-gray-600 border-gray-800 cursor-not-allowed"
                            : "bg-gray-950 text-lime-200 border-lime-800 hover:bg-lime-900 cursor-pointer"
                        }`}
                      >
                        {value}
                        {holder && <span className="block text-[9px] font-normal truncate px-0.5">{holder.split(" ")[0]}</span>}
                      </button>
                    );
                  })}
                </div>
                {coachJerseyPicker.error && (
                  <div className="text-xs text-red-300 bg-red-950/50 border border-red-700 rounded px-3 py-1.5 font-sans">{coachJerseyPicker.error}</div>
                )}
              </div>
            </div>
          );
        })()}

        {appointRole && (() => {
          const { teamSym, role } = appointRole;
          const team = teamSym === "A" ? teamA : teamB;
          const label = coachRoleInfo(role).label;
          const lineupIds = new Set(team.players.map((p) => p.id));
          const candidates = team.roster
            .filter((p) => !lineupIds.has(p.id))
            .map((p) => ({ p, ability: coachAbilityFromPlayer(p, role) }))
            .sort((a, b) => b.ability - a.ability);
          const close = () => setAppointRole(null);
          return (
            <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 font-mono" onClick={close}>
              <div
                className="bg-[#002b00] border-4 border-lime-600 p-4 flex flex-col gap-3 shadow-2xl rounded max-w-xl w-full max-h-full text-white"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="選手から就任させる"
              >
                <div className="flex items-center justify-between border-b border-lime-800 pb-2 shrink-0">
                  <h3 className="text-sm sm:text-base font-black text-lime-400">選手から{label}に就任させる（{team.name}）</h3>
                  <button onClick={close} className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer">✕ 閉じる</button>
                </div>
                <div className="text-xs text-gray-300 font-sans shrink-0">
                  選んだ選手は現役を引退して{label}になります。{label}としての能力は、全盛期の能力のうち{label}に関係するもので決まります。スタメン・本日の先発の選手は選べません。この役職の人事（入れ替え／選手から就任）は{COACH_PERSONNEL_LIMIT}回までです。
                </div>
                {appointRole.error && (
                  <div className="text-xs text-red-300 bg-red-950/50 border border-red-700 rounded px-3 py-1.5 font-sans shrink-0">{appointRole.error}</div>
                )}
                <div className="overflow-y-auto min-h-0 divide-y divide-lime-900/50 border border-lime-800/60 rounded bg-black/30">
                  {candidates.map(({ p, ability }) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lime-300 font-bold w-10 shrink-0">#{formatJerseyDisplay(p.jerseyNumber)}</span>
                        <span className="font-bold text-white truncate">{p.name}</span>
                        <span className="text-gray-400 shrink-0">
                          {p.isPitcher || p.position === "投" ? displayPitcherRole(p.pitcherRole) : getFullPositionName(p.position || "野")}・{p.rosterStatus || "二軍"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-gray-300">就任時の能力 <span className="font-bold">{renderColoredRank(getStatusRank(ability))}</span>({ability})</span>
                        <button
                          type="button"
                          onClick={() => {
                            const result = handleAppointPlayerAsCoach(teamSym, role, p.id);
                            if (result === undefined) return;
                            if (result) setAppointRole({ ...appointRole, error: result });
                            else close();
                          }}
                          className="px-2 py-1 bg-lime-600 hover:bg-lime-500 text-black font-bold rounded cursor-pointer"
                        >
                          就任させる
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {jerseyPicker && (() => {
          const team = jerseyPicker.teamSym === "A" ? teamA : teamB;
          const player = team.roster.find((p) => p.id === jerseyPicker.playerId);
          if (!player) return null;
          const status = (player.rosterStatus || "二軍") as "一軍" | "二軍" | "育成";
          const current = formatJerseyDisplay(player.jerseyNumber);
          const holders = new Map<string, string>(
            team.roster.filter((p) => p.id !== player.id).map((p) => [formatJerseyDisplay(p.jerseyNumber), p.name]),
          );
          const coachHolders = new Map<string, string>(
            coaches[jerseyPicker.teamSym].map((c) => [formatJerseyDisplay(c.jerseyNumber), `${c.name}（${coachRoleInfo(c.role).label}）`]),
          );
          const closePicker = () => {
            setJerseyPicker(null);
            setJerseySwapValue(null);
          };
          const choose = (value: string) => {
            if (value === current) {
              closePicker();
              return;
            }
            if (coachHolders.has(value)) {
              setJerseyEditError({ playerId: player.id, message: `${coachHolders.get(value)}がつけているため選べません` });
              return;
            }
            if (holders.has(value)) {
              setJerseyEditError(null);
              setJerseySwapValue(value);
              return;
            }
            if (handleSetJerseyNumber(jerseyPicker.teamSym, player.id, value)) closePicker();
          };
          const swapHolder = jerseySwapValue ? holders.get(jerseySwapValue) : undefined;
          const pickerError = jerseyEditError?.playerId === player.id ? jerseyEditError.message : null;
          return (
            <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 font-mono" onClick={closePicker}>
              <div
                className="bg-[#002b00] border-4 border-lime-600 p-4 flex flex-col gap-3 shadow-2xl rounded max-w-2xl w-full max-h-[calc(100dvh-2rem)] overflow-hidden text-white"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="背番号を選ぶ"
              >
                <div className="flex items-center justify-between border-b border-lime-800 pb-2 shrink-0">
                  <h3 className="text-sm sm:text-base font-black text-lime-400">
                    背番号を選ぶ：{player.name}（現在 #{current}）
                  </h3>
                  <button onClick={closePicker} className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer">
                    ✕ 閉じる
                  </button>
                </div>
                <div className="text-xs text-gray-300 font-sans shrink-0 flex flex-col gap-1">
                  <span>
                    {status === "育成" ? "育成選手は 100〜199" : "支配下選手は 00・0〜99"} から選べます。
                    <span className="text-blue-300 font-bold">青</span>が今の番号、名前入りの番号は他の選手がつけていて、押すと上に交換の確認が出ます。監督・コーチの番号は選べません。
                  </span>
                  {status !== "育成" && (
                    <span className="text-amber-200/90">
                      <span className="text-amber-400">◆</span> 意味のある番号：18 エースナンバー / 11 エース格・本格派投手 / 27 頭脳派・正捕手 / 10 捕手・主将 / 1〜9 主力・レギュラー / 0・00 俊足・ユーティリティ
                    </span>
                  )}
                </div>
                {pickerError && (
                  <div className="shrink-0 text-xs text-red-300 bg-red-950/50 border border-red-700 rounded px-3 py-1.5 font-sans">{pickerError}</div>
                )}
                {jerseySwapValue && swapHolder && (
                  <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-amber-950/60 border border-amber-600 rounded px-3 py-2 text-sm font-sans">
                    <span>
                      {player.name}（#{current}）と {swapHolder}（#{jerseySwapValue}）の背番号を交換しますか？
                    </span>
                    <span className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (handleSwapJerseyNumber(jerseyPicker.teamSym, player.id, jerseySwapValue)) closePicker();
                        }}
                        className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded cursor-pointer"
                      >
                        交換する
                      </button>
                      <button
                        type="button"
                        onClick={() => setJerseySwapValue(null)}
                        className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white font-bold rounded cursor-pointer"
                      >
                        やめる
                      </button>
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-10 gap-1 overflow-y-auto min-h-0 flex-1 pr-1">
                  {getJerseyChoices(status).map((value) => {
                    const coachHolder = coachHolders.get(value);
                    const holder = holders.get(value) ?? coachHolder;
                    const isCurrent = value === current;
                    const isSwapTarget = value === jerseySwapValue;
                    const meaning = getJerseyMeaning(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => choose(value)}
                        title={[
                          isCurrent
                            ? "現在の背番号"
                            : coachHolder
                            ? `${coachHolder}がつけています（選べません）`
                            : holder
                            ? `${holder}選手がつけています（押すと交換）`
                            : `#${value} にする`,
                          meaning,
                        ].filter(Boolean).join(" / ")}
                        className={`relative py-1.5 rounded border text-xs font-bold leading-tight cursor-pointer ${
                          isCurrent
                            ? "bg-blue-600 text-white border-blue-300"
                            : isSwapTarget
                            ? "bg-amber-700 text-white border-amber-300"
                            : coachHolder
                            ? "bg-gray-900 text-gray-600 border-gray-800 cursor-not-allowed"
                            : holder
                            ? "bg-gray-900 text-gray-400 border-gray-700 hover:bg-amber-950 hover:border-amber-600"
                            : "bg-gray-950 text-lime-200 border-lime-800 hover:bg-lime-900"
                        }`}
                      >
                        {meaning && status !== "育成" && <span className="absolute top-0 right-0.5 text-[8px] text-amber-400" aria-hidden>◆</span>}
                        {value}
                        {coachHolder ? (
                          <span className="block text-[9px] font-normal truncate px-0.5">コーチ</span>
                        ) : holder ? (
                          <span className="block text-[9px] font-normal truncate px-0.5">{holder.split(" ")[0]}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {substitutionTarget && (() => {
          const { team, activeIndex } = substitutionTarget;
          const isTeamA = team === 'A';
          const targetTeam = isTeamA ? teamA : teamB;
          const oldPlayer = targetTeam.players[activeIndex];
          
          const activeIds = new Set(targetTeam.players.map(p => p.id));
          // 一度交代で退いた選手は再出場できない
          const exitedIds = exitedPlayersRef.current[team];
          let benchPlayers = targetTeam.roster.filter(p => !activeIds.has(p.id) && isGameDayEligible(p) && !exitedIds.includes(p.id));
          
          const isPitcherSubstitution = activeIndex === 9;
          // 代打・代走は野手の控え全員から選べる。守備位置は攻守交代時の守備配置で調整する
          const isPinchUse = !isPitcherSubstitution && !isInningInterval;
          const targetPosIdx = getPlayerCurrentPositionIndex(oldPlayer, activeIndex);
          benchPlayers = isPinchUse
            ? benchPlayers.filter(p => !p.isPitcher && p.position !== '投')
            : benchPlayers.filter(p => canPlayerPlayPosition(p, targetPosIdx));
          
          return (
            <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-[#002b00] border-4 border-lime-600 p-6 flex flex-col gap-4 shadow-2xl rounded max-w-lg w-full text-white font-mono">
                <div className="flex items-center justify-between border-b border-lime-800 pb-3">
                  <h3 className="text-sm sm:text-base font-black text-lime-400 flex items-center gap-1.5">
                    <span>🔁</span>
                    <span>
                      {isPitcherSubstitution ? '投手交代・登板指示' : '野手交代・代打・代走指示'} ({targetTeam.name})
                    </span>
                  </h3>
                  <button 
                    onClick={() => setSubstitutionTarget(null)}
                    className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer"
                  >
                    ✕ 閉じる
                  </button>
                </div>

                <div className="bg-lime-950/40 p-3 rounded border border-lime-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-gray-400">退く選手:</span>
                    <span className="ml-2 font-bold text-red-400 text-sm">{oldPlayer.name}</span>
                    <span className="ml-1.5 text-[9px] bg-red-950 border border-red-800 px-1 rounded text-red-200">
                      {activeIndex === 9 ? '投手' : getFullPositionName(getPositionName(activeIndex) || '野')}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-300 font-sans">
                    {isPitcherSubstitution ? (
                      <>
                        球速:<span className="text-white ml-0.5 font-bold">{135 + Math.floor((oldPlayer.pitchVelo ?? 50) * 0.3)}km ({renderColoredRank(getStatusRank(oldPlayer.pitchVelo ?? 50))})</span> | 
                        制球:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.pitchControl ?? 50))}({oldPlayer.pitchControl ?? 50})</span> | 
                        変化球:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.pitchMovement ?? 50))}({oldPlayer.pitchMovement ?? 50})</span> | 
                        スタミナ:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.pitchStamina ?? 50))}({oldPlayer.pitchStamina ?? 50})</span>
                      </>
                    ) : (
                      <>
                        巧打:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.contact))}({oldPlayer.contact})</span> | 
                        長打:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.power))}({oldPlayer.power})</span> | 
                        走力:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(oldPlayer.speed))}({oldPlayer.speed})</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-xs font-bold text-lime-400">
                  交代する控え選手を選択してください（控: {benchPlayers.length}名）:
                  {isPinchUse && (
                    <div className="mt-0.5 text-[10px] font-normal text-gray-300 font-sans">
                      代打・代走は野手全員から選べます。{getPositionName(targetPosIdx)}を守れない選手は、攻守交代時の守備配置で位置を調整してください。
                    </div>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto border border-lime-800/60 rounded bg-black/30 divide-y divide-lime-900/40">
                  {benchPlayers.length === 0 ? (
                    <div className="p-4 text-center text-gray-400 text-xs">控えの該当ポジションのメンバーがいません</div>
                  ) : (
                    benchPlayers.map(p => {
                       const isSugPitcher = activeIndex === 9 && p.isPitcher;
                       return (
                        <div key={p.id} className="flex items-center justify-between p-2.5 hover:bg-lime-950/30 transition-all gap-2 text-xs">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-white text-sm">{p.name}</span>
                              <span className={`text-[9px] px-1 rounded border ${
                                p.isPitcher 
                                  ? 'bg-blue-950 border-blue-800 text-blue-200' 
                                  : 'bg-amber-950 border-amber-800 text-amber-200'
                              }`}>
                                {p.position || (p.isPitcher ? '投' : '野')}
                              </span>
                              {isSugPitcher && (
                                <span className="text-[8px] bg-green-950 border border-green-700 px-1 rounded text-green-300">おすすめ投手</span>
                              )}
                              {isPinchUse && !canPlayerPlayPosition(p, targetPosIdx) && (
                                <span className="text-[8px] bg-red-950 border border-red-700 px-1 rounded text-red-300" title={`${getPositionName(targetPosIdx)}の守備適性がありません`}>
                                  {getPositionName(targetPosIdx)}の守備適性なし
                                </span>
                              )}
                              <span className="text-[8px] bg-slate-800 border border-slate-600 px-1 rounded text-cyan-300">{p.throws || "右"}投/{p.bats || "右"}打</span>
                            </div>
                            <div className="text-[10px] text-gray-400 font-sans">
                              {isPitcherSubstitution ? (
                                <>
                                  球速:<span className="text-white ml-0.5 font-bold">{135 + Math.floor((p.pitchVelo ?? 50) * 0.3)}km ({renderColoredRank(getStatusRank(p.pitchVelo ?? 50))})</span>
                                  <span className="mx-1">/</span>
                                  制球:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.pitchControl ?? 50))}({p.pitchControl ?? 50})</span>
                                  <span className="mx-1">/</span>
                                  変化球:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.pitchMovement ?? 50))}({p.pitchMovement ?? 50})</span>
                                  <span className="mx-1">/</span>
                                  スタミナ:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.pitchStamina ?? 50))}({p.pitchStamina ?? 50})</span>
                                </>
                              ) : (
                                <>
                                  巧打:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.contact))}({p.contact})</span>
                                  <span className="mx-1">/</span>
                                  長打:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.power))}({p.power})</span>
                                  <span className="mx-1">/</span>
                                  走力:<span className="text-white ml-0.5 font-bold">{renderColoredRank(getStatusRank(p.speed))}({p.speed})</span>
                                </>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleSubstitute(p)}
                            className="px-3 py-1.5 bg-lime-500 hover:bg-lime-400 active:scale-95 text-black font-extrabold text-[11px] rounded transition-all cursor-pointer"
                          >
                            起用する ➔
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setSubstitutionTarget(null)}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-xs font-bold rounded transition-colors cursor-pointer border border-gray-700"
                  >
                    閉じる
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        <ErrorBoundary
          resetKey={`${activeTab}:${activeTeamSubTab}:${activeStatsTab}:${browseTeamId ?? ""}:${calendarMonthKey ?? ""}`}
          onRecover={() => setActiveTab("home")}
        >
        {activeTab === "home" ? (
          renderHomeScreen()
        ) : activeTab === "clubs" ? (
          renderClubsScreen()
        ) : activeTab === "calendar" ? (
          renderCalendarScreen()
        ) : activeTab === "standings" ? (
          renderStandingsScreen()
        ) : activeTab === "postseason" ? (
          renderPostseasonScreen()
        ) : activeTab === "records" && season ? (
          (() => {
            const rosters = readAllRosters();
            const leaders = computeAwardLeaders(rosters, season.standings);
            const book = mergeRecordMarks(loadRecordsBook(), currentRecordMarks(rosters, season.year));
            return (
              <RecordsPanel
                year={season.year}
                leaders={leaders}
                bestNine={computeBestNine(rosters)}
                rookies={computeRookieAwards(rosters, season.year)}
                marks={book.marks}
                seasons={book.seasons}
                teamName={(id) => getTeamName(season, id)}
                finalized={isSeasonComplete(season)}
              />
            );
          })()
        ) : activeTab === "offseason" && season?.offseason ? (
          <OffseasonPanel
            year={season.year}
            userTeamId={season.userTeamId}
            offseason={season.offseason}
            leaders={computeAwardLeaders(readAllRosters(), season.standings)}
            bestNine={computeBestNine(readAllRosters())}
            rookies={computeRookieAwards(readAllRosters(), season.year)}
            roster={readStoredRoster(season.userTeamId)}
            coaches={loadCoaches(season.userTeamId, readStoredRoster(season.userTeamId))}
            allRosters={readAllRosters()}
            teamName={(id) => getTeamName(season, id)}
            onAdvanceTitles={handleAdvanceTitles}
            onToggleRetire={(playerId) => {
              if (!season.offseason) return;
              const has = season.offseason.retireIds.includes(playerId);
              patchOffseason(season, {
                ...season.offseason,
                retireIds: has ? season.offseason.retireIds.filter((id) => id !== playerId) : [...season.offseason.retireIds, playerId],
              });
            }}
            onConfirmRetire={handleConfirmRetire}
            onToggleMlb={(playerId) => {
              if (!season.offseason) return;
              const has = season.offseason.mlbIds.includes(playerId);
              patchOffseason(season, {
                ...season.offseason,
                mlbIds: has ? season.offseason.mlbIds.filter((id) => id !== playerId) : [...season.offseason.mlbIds, playerId],
              });
            }}
            onConfirmMlb={handleConfirmMlb}
            onToggleFaDeclare={(playerId) => {
              if (!season.offseason) return;
              const has = season.offseason.faDeclaredIds.includes(playerId);
              const faDeclaredIds = has ? season.offseason.faDeclaredIds.filter((id) => id !== playerId) : [...season.offseason.faDeclaredIds, playerId];
              patchOffseason(season, {
                ...season.offseason,
                faDeclaredIds,
                faKeepIds: has ? season.offseason.faKeepIds.filter((id) => id !== playerId) : season.offseason.faKeepIds,
              });
            }}
            onToggleFaKeep={(playerId) => {
              if (!season.offseason) return;
              const has = season.offseason.faKeepIds.includes(playerId);
              patchOffseason(season, {
                ...season.offseason,
                faKeepIds: has ? season.offseason.faKeepIds.filter((id) => id !== playerId) : [...season.offseason.faKeepIds, playerId],
              });
            }}
            onToggleFaWant={(playerId) => {
              setFaWantIds((prev) => (prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]));
            }}
            faWantIds={faWantIds}
            onConfirmFa={handleConfirmFa}
            onDraftPick={handleDraftPick}
            onDraftPass={handleDraftPass}
            onReleaseForeign={handleReleaseForeign}
            onSignForeign={handleSignForeign}
            onFinishForeign={handleFinishForeign}
            onToggleRelease={(playerId) => {
              if (!season.offseason) return;
              const cur = season.offseason.releaseIds ?? [];
              const has = cur.includes(playerId);
              patchOffseason(season, {
                ...season.offseason,
                releaseIds: has ? cur.filter((id) => id !== playerId) : [...cur, playerId],
              });
            }}
            onToggleCoachReplace={(coachId) => {
              if (!season.offseason) return;
              const cur = season.offseason.replaceCoachIds ?? [];
              const has = cur.includes(coachId);
              patchOffseason(season, {
                ...season.offseason,
                replaceCoachIds: has ? cur.filter((id) => id !== coachId) : [...cur, coachId],
              });
            }}
            onConfirmContract={() => applyContract(false)}
            onAutoContract={() => applyContract(true)}
            onStartNextSeason={handleStartNextSeason}
          />
        ) : activeTab === "trade" && season ? (
          <TradePanel
            userTeamId={season.userTeamId}
            userRoster={readStoredRoster(season.userTeamId)}
            rosters={readAllRosters()}
            teamName={(id) => getTeamName(season, id)}
            blockReason={detailLog.length > 0 && !gameOver ? "試合中はトレードできません" : tradeBlockReason(season)}
            onPropose={handleProposeTrade}
          />
        ) : activeTab === "game" ? (
          (() => {
            const showDefenseInterval = !!(isInningInterval && pendingInningState && !gameOver);
            return (
          <div className={`app-game-panel${showDefenseInterval ? ' app-game-panel-defense' : ''}`}>
            {/* UPPER DASHBOARD GRID */}
            <div className={`game-layout-row${showDefenseInterval ? ' game-layout-row-defense' : ''}`}>

              {/* Left Column (Main Ballpark Simulator) — fixed-height slots */}
              {(() => {
                const battingMode = isTop ? controlModeA : controlModeB;
                const showPinchRunner = !gameOver && !isAuto && battingMode === 'manual' && !!(bases.first || bases.second || bases.third);
                const fieldingModeNow = isTop ? controlModeB : controlModeA;
                const canChooseStrategy = !isInningInterval && !isAuto && !isFastForwarding && !gameOver;
                const showBattingStrategy = battingMode === 'manual' && canChooseStrategy;
                const showPitchStrategy = fieldingModeNow === 'manual' && canChooseStrategy;
                const showStrategy = showBattingStrategy || showPitchStrategy;
                const showStealPanel = !gameOver && !isAuto && battingMode === 'manual' && !!(bases.first || bases.second);
                // 手動チームへのおすすめ交代（起用設定に沿った CPU と同じ判断）
                const suggestion = !gameOver && !isAuto && !isFastForwarding && !isInningInterval
                  ? (fieldingModeNow === 'manual' ? planSubstitution('fielding') : null)
                    ?? (battingMode === 'manual' ? planSubstitution('batting') : null)
                  : null;
                const suggestionText = (() => {
                  if (!suggestion) return '';
                  const { kind, decision, sym } = suggestion;
                  const team = sym === 'A' ? teamA : teamB;
                  const out = team.players[decision.activeIndex];
                  const incomingUsage = kind === 'P'
                    ? usageLabel(RELIEVER_USAGES, (team.roster.find((r) => r.id === decision.incoming.id) ?? decision.incoming).relieverUsage)
                    : '';
                  const what = kind === 'P'
                    ? `投手 ${out?.name ?? ''} → ${decision.incoming.name}${incomingUsage ? `（${incomingUsage}）` : ''}`
                    : `${kind === 'R' ? '代走' : '代打'} ${out?.name ?? ''} → ${decision.incoming.name}`;
                  return `${team.name}：${what}　${decision.reason}`;
                })();
                const { dateStr, weekday, timeStr } = formatGameDateTime(gameStartedAt);

                return (
              <>
                <div className={`game-main-cols${showDefenseInterval ? ' game-main-cols-defense' : ''}`}>
                  <div className={`game-left-col${showDefenseInterval ? ' game-left-col-defense' : ''}`}>
                  {/* Slot I: 守備設定（イニング間） */}
                  <div className="game-slot game-slot-defense">
                    {showDefenseInterval && pendingInningState ? (() => {
                      const nextDefenseTeam = pendingInningState.isTop ? 'B' : 'A';
                      const nextDefenseTeamObj = nextDefenseTeam === 'A' ? teamA : teamB;
                      /** 野手同士（指名打者を含む）は自由に入れ替え可。投手との入れ替えは双方が守れるときだけ */
                      const getSwapInfo = (fromIdx: number, toIdx: number) => {
                        const from = getPlayerByPositionIndex(nextDefenseTeamObj.players, fromIdx);
                        const to = getPlayerByPositionIndex(nextDefenseTeamObj.players, toIdx);
                        const bothApt = canPlayerPlayPosition(from, toIdx) && canPlayerPlayPosition(to, fromIdx);
                        return { possible: fromIdx === 9 || toIdx === 9 ? bothApt : true, bothApt };
                      };

                      return (
                      <div className="game-slot-inner game-defense-panel w-full bg-gray-950/90 border-2 border-cyan-700/60 rounded-lg p-3 shadow-2xl text-left font-mono">
                        <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="game-defense-header">
                          <span className="text-base font-black uppercase text-cyan-300 tracking-wider">🛡️ 守備配置 ({nextDefenseTeamObj.name})</span>
                          <span className="text-sm font-bold text-emerald-300 normal-case shrink-0">{pendingInningState.inning}回{pendingInningState.isTop ? '表' : '裏'} 開始前</span>
                          <span className="text-sm text-gray-300 font-sans w-full sm:w-auto">⇄ 位置クリックで入替 / 🔁 控えと交代</span>
                </div>

                        {(() => {
                          const changes = getPinchSubstitutions(nextDefenseTeam).flatMap((s) => {
                            const idx = nextDefenseTeamObj.players.findIndex((p) => p.id === s.inId);
                            if (idx < 0) return [];
                            const p = nextDefenseTeamObj.players[idx];
                            const posIdx = getPlayerCurrentPositionIndex(p, idx);
                            return [{ key: s.inId, kind: s.label === '走' ? '代走' : '代打', name: p.name, pos: getPositionName(posIdx), apt: canPlayerPlayPosition(p, posIdx) }];
                          });
                          if (changes.length === 0) return null;
                          return (
                            <div className="text-sm text-amber-100 bg-amber-950/40 border border-amber-700/50 rounded-lg px-3 py-1.5 font-sans shrink-0 flex flex-wrap gap-x-4 gap-y-0.5">
                              {changes.map((c) => (
                                <span key={c.key}>
                                  {c.kind} <strong>{c.name}</strong> → そのまま<strong>{c.pos}</strong>の守備へ{!c.apt && <span className="text-red-300 font-bold">（適性なし：巧打・長打・走力が半分、エラーも増えます）</span>}
                            </span>
                              ))}
                          </div>
                          );
                        })()}

                        {swappingSourceIdx !== null && (
                          <div className="text-sm text-cyan-100 bg-cyan-950/50 px-3 py-2 border border-cyan-700/50 rounded-lg leading-relaxed font-sans flex items-center justify-between shrink-0">
                            <span>
                              ⇄ <strong>{getPositionName(swappingSourceIdx)}</strong> の <strong>{nextDefenseTeamObj.players[swappingSourceIdx].name}</strong> と入れ替えるポジションを選択中...
                            </span>
                            <button
                              onClick={() => setSwappingSourceIdx(null)}
                              className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 rounded text-xs font-bold cursor-pointer shrink-0 ml-2"
                            >
                              キャンセル
                            </button>
                          </div>
                        )}
                </div>

                        <div className="game-defense-field-wrap">
                        <div className="game-defense-field">
                          <div className="game-defense-field-grass" aria-hidden />
                          <div className="game-defense-field-dirt" aria-hidden />
                          <div className="game-defense-field-lines" aria-hidden />
                          <div className="game-defense-field-foul game-defense-field-foul-left" aria-hidden />
                          <div className="game-defense-field-foul game-defense-field-foul-right" aria-hidden />
                          <div className="game-defense-field-mound" aria-hidden />
                          <div className="absolute w-3 h-3 bg-white border border-amber-900/60 rotate-45 bottom-[12%] left-[50%] -translate-x-1/2 pointer-events-none shadow-sm" />
                          <div className="absolute w-2.5 h-2.5 bg-white border border-amber-900/50 rotate-45 top-[44%] right-[22%] -translate-y-1/2 pointer-events-none shadow-sm" />
                          <div className="absolute w-2.5 h-2.5 bg-white border border-amber-900/50 rotate-45 top-[20%] left-[50%] -translate-x-1/2 pointer-events-none shadow-sm" />
                          <div className="absolute w-2.5 h-2.5 bg-white border border-amber-900/50 rotate-45 top-[44%] left-[22%] -translate-y-1/2 pointer-events-none shadow-sm" />

                              {(() => {
                            const positions = [
                              { idx: 5, name: "左翼手", short: "左", top: "10%", left: "16%" },
                              { idx: 2, name: "中堅手", short: "中", top: "5%", left: "50%" },
                              { idx: 6, name: "右翼手", short: "右", top: "10%", left: "84%" },
                              { idx: 1, name: "遊撃手", short: "遊", top: "30%", left: "30%" },
                              { idx: 0, name: "二塁手", short: "二", top: "30%", left: "70%" },
                              { idx: 4, name: "三塁手", short: "三", top: "54%", left: "16%" },
                              { idx: 3, name: "一塁手", short: "一", top: "54%", left: "84%" },
                              { idx: 9, name: "投手", short: "投", top: "44%", left: "50%" },
                              { idx: 7, name: "捕手", short: "捕", top: "84%", left: "50%" },
                            ];

                            return positions.map((pos) => {
                              const p = getPlayerByPositionIndex(nextDefenseTeamObj.players, pos.idx);
                              if (!p) return null;

                              const isSwappingSource = swappingSourceIdx === pos.idx;
                              const hasPositionAptitude = canPlayerPlayPosition(p, pos.idx);

                              let isSwapPossible = true;
                              let isSwapApt = true;
                              if (swappingSourceIdx !== null && swappingSourceIdx !== pos.idx) {
                                const swap = getSwapInfo(swappingSourceIdx, pos.idx);
                                isSwapPossible = swap.possible;
                                isSwapApt = swap.bothApt;
                              }

                              return (
                                <div
                                  key={pos.idx}
                                  style={{ top: pos.top, left: pos.left }}
                                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                                >
                            <button
                                    disabled={swappingSourceIdx !== null && swappingSourceIdx !== pos.idx && !isSwapPossible}
                              onClick={() => {
                                      if (swappingSourceIdx === null) {
                                        setSwappingSourceIdx(pos.idx);
                                      } else if (swappingSourceIdx === pos.idx) {
                                        setSwappingSourceIdx(null);
                                      } else {
                                        handleSwapDefensePositions(nextDefenseTeam, swappingSourceIdx, pos.idx);
                                        setSwappingSourceIdx(null);
                                      }
                                    }}
                                    className={`game-defense-pos-btn ${
                                      isSwappingSource
                                        ? "bg-cyan-400 text-black border-cyan-200 ring-2 ring-cyan-300 scale-105 z-20 shadow-[0_0_16px_rgba(6,182,212,0.65)]"
                                        : swappingSourceIdx !== null
                                        ? !isSwapPossible
                                          ? "opacity-30 bg-gray-900 border-gray-800 text-gray-500 cursor-not-allowed"
                                          : isSwapApt
                                          ? "bg-cyan-950/95 border-cyan-500 text-cyan-100 hover:bg-cyan-900/95"
                                          : "bg-amber-950/95 border-amber-500 text-amber-100 hover:bg-amber-900/95"
                                        : !hasPositionAptitude
                                        ? "bg-red-900/90 border-red-400 text-red-100 animate-pulse hover:bg-red-800/95"
                                        : "bg-gray-900/95 border-gray-600 text-white hover:bg-gray-800"
                                    }`}
                                    title={
                                      swappingSourceIdx !== null && swappingSourceIdx !== pos.idx && !isSwapPossible
                                        ? "投手は投手ができる選手としか入れ替えできません"
                                        : swappingSourceIdx !== null && swappingSourceIdx !== pos.idx && !isSwapApt
                                        ? "入れ替えできます（守備適性のない位置になります）"
                                        : !hasPositionAptitude
                                        ? `${p.name}はこのポジション（${pos.name}）に適性がありません！このままだと巧打・長打・走力が半分になり、エラーも増えます`
                                        : `${pos.name}: ${p.name} (${p.position || "野"})`
                                    }
                                  >
                                    <span className={`pos-label ${
                                      isSwappingSource ? "text-black" : !hasPositionAptitude ? "text-red-200" : "text-cyan-200"
                                    }`}>
                                      {pos.short} {!hasPositionAptitude && "⚠️"}
                                    </span>
                                    <span className="pos-name">{p.name}</span>
                                    <span className={`pos-meta ${isSwappingSource ? "text-black/70" : "text-gray-300"}`}>
                                      本職:{getFullPositionName(p.position || "野")} (走{p.speed})
                                    </span>
                                  </button>

                                  {!isSwappingSource && swappingSourceIdx === null && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSubstitutionTarget({ team: nextDefenseTeam, activeIndex: pos.idx });
                                      }}
                                      className="game-defense-sub-btn"
                                      title="控え選手と交代"
                                    >
                                      🔁交代
                            </button>
                          )}
                        </div>
                              );
                            });
                              })()}
                          </div>
                  </div>

                              {(() => {
                          const dhIdx = 8;
                          const p = getPlayerByPositionIndex(nextDefenseTeamObj.players, dhIdx);
                          const dhBlock = !p ? null : (() => {
                          const isSwappingSource = swappingSourceIdx === dhIdx;
                          let isSwapPossible = true;
                          let isSwapApt = true;
                          if (swappingSourceIdx !== null && swappingSourceIdx !== dhIdx) {
                            const swap = getSwapInfo(swappingSourceIdx, dhIdx);
                            isSwapPossible = swap.possible;
                            isSwapApt = swap.bothApt;
                          }

                                return (
                            <div className="flex items-center justify-between gap-2 bg-gray-900/60 p-2.5 rounded-lg border border-gray-700 min-h-[3.25rem]">
                              <span className="text-sm font-black text-amber-300 tracking-wider shrink-0">指名打者</span>
                              <div className="flex items-center gap-2 min-w-0">
                            <button
                                  disabled={swappingSourceIdx !== null && swappingSourceIdx !== dhIdx && !isSwapPossible}
                              onClick={() => {
                                    if (swappingSourceIdx === null) {
                                      setSwappingSourceIdx(dhIdx);
                                    } else if (swappingSourceIdx === dhIdx) {
                                      setSwappingSourceIdx(null);
                                    } else {
                                      handleSwapDefensePositions(nextDefenseTeam, swappingSourceIdx, dhIdx);
                                      setSwappingSourceIdx(null);
                                    }
                                  }}
                                  className={`px-3 py-2 text-sm font-bold rounded-lg border cursor-pointer flex items-center gap-2 transition-all min-w-0 ${
                                    isSwappingSource
                                      ? "bg-cyan-400 text-black border-cyan-200 ring-2 ring-cyan-300"
                                      : swappingSourceIdx !== null
                                      ? !isSwapPossible
                                        ? "opacity-30 bg-gray-900 border-gray-800 text-gray-500 cursor-not-allowed"
                                        : isSwapApt
                                        ? "bg-cyan-950/80 border-cyan-600 text-cyan-200"
                                        : "bg-amber-950/80 border-amber-500 text-amber-100"
                                      : "bg-gray-800 text-white border-gray-600 hover:bg-gray-750"
                                  }`}
                                >
                                  <span className="text-xs bg-amber-950/80 text-amber-300 border border-amber-700 px-1.5 rounded font-black shrink-0">指</span>
                                  <span className="font-bold truncate">{p.name}</span>
                                  <span className="text-xs text-gray-300 font-normal shrink-0 hidden sm:inline">本職:{p.position}</span>
                                </button>
                                
                                {!isSwappingSource && swappingSourceIdx === null && (
                                  <button
                                    onClick={() => setSubstitutionTarget({ team: nextDefenseTeam, activeIndex: dhIdx })}
                                    className="game-defense-sub-btn shrink-0"
                                  >
                                    🔁交代
                            </button>
                          )}
                        </div>
                            </div>
                          );
                          })();

                          return (
                        <div className="game-defense-footer">
                          <div className="min-w-0">{dhBlock}</div>
                          <div className="game-defense-footer-action">
                          <button
                            onClick={proceedToNextInning}
                            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow border-b-4 border-emerald-800 active:translate-y-0.5 transition-all text-base flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <span>守備確定 ➔</span>
                          </button>
                          </div>
                          </div>
                          );
                              })()}
                          </div>
                      );
                    })() : (
                      <div className="game-slot-inner flex items-center justify-center text-gray-600 text-xs border border-dashed border-gray-800/60 rounded-lg bg-black/20 px-2 text-center">
                        攻守交代時に守備配置を調整
                          </div>
                    )}
                        </div>

                {/* Slot E: 実況メッセージ */}
                <div className="game-slot">
                <div className="game-slot-inner bg-black text-white px-2 w-full text-center border-2 border-gray-800 flex flex-col items-center justify-center gap-0.5 font-bold text-base rounded leading-tight overflow-hidden">
                  <span className="truncate max-w-full">{gameOver ? <span className="text-red-500">試合終了</span> : info}</span>
                  {suggestion && (
                    <span className="flex items-center gap-2 max-w-full text-[11px] font-sans font-bold text-amber-200">
                      <span className="truncate" title={suggestionText}>💡 おすすめ：{suggestionText}</span>
                      <button
                        type="button"
                        onClick={() => applyPlannedSubstitution(suggestion)}
                        className="shrink-0 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-black cursor-pointer"
                      >
                        交代する
                      </button>
                    </span>
                    )}
                  </div>
                </div>

                {/* Slot F: 代走パネル */}
                <div className={`game-slot ${showPinchRunner ? '' : 'opacity-0 pointer-events-none'}`} aria-hidden={!showPinchRunner}>
                <div className="game-slot-inner flex flex-col gap-0.5 w-full bg-blue-950/20 p-1 rounded-lg border border-blue-900/40 text-center overflow-hidden">
                  <span className="text-[8px] text-cyan-400 font-extrabold uppercase tracking-widest shrink-0">🏃 代走交代</span>
                  <div className="flex flex-col gap-0.5 overflow-hidden flex-1 min-h-0">
                      {bases.first && (() => {
                        const runningTeam = isTop ? 'A' : 'B';
                        const teamObj = isTop ? teamA : teamB;
                        const idxOnRoster = teamObj.players.findIndex(sp => sp.id === bases.first!.id);
                        if (idxOnRoster === -1) return null;
                        return (
                          <button
                            onClick={() => setSubstitutionTarget({ team: runningTeam, activeIndex: idxOnRoster })}
                            className="px-3 py-1.5 text-left text-xs bg-cyan-950/40 hover:bg-cyan-900/40 text-cyan-100 border border-cyan-800/40 rounded transition-all flex items-center justify-between w-full shadow-sm cursor-pointer"
                          >
                            <span className="font-semibold text-[11px]">1塁走者: {bases.first.name} (走力:{bases.first.speed})</span>
                            <span className="text-[10px] text-cyan-300 font-black flex items-center gap-0.5">代走交代 🔁</span>
                          </button>
                        );
                      })()}
                      {bases.second && (() => {
                        const runningTeam = isTop ? 'A' : 'B';
                        const teamObj = isTop ? teamA : teamB;
                        const idxOnRoster = teamObj.players.findIndex(sp => sp.id === bases.second!.id);
                        if (idxOnRoster === -1) return null;
                        return (
                          <button
                            onClick={() => setSubstitutionTarget({ team: runningTeam, activeIndex: idxOnRoster })}
                            className="px-3 py-1.5 text-left text-xs bg-cyan-950/40 hover:bg-cyan-900/40 text-cyan-100 border border-cyan-800/40 rounded transition-all flex items-center justify-between w-full shadow-sm cursor-pointer"
                          >
                            <span className="font-semibold text-[11px]">2塁走者: {bases.second.name} (走力:{bases.second.speed})</span>
                            <span className="text-[10px] text-cyan-300 font-black flex items-center gap-0.5">代走交代 🔁</span>
                          </button>
                        );
                      })()}
                      {bases.third && (() => {
                        const runningTeam = isTop ? 'A' : 'B';
                        const teamObj = isTop ? teamA : teamB;
                        const idxOnRoster = teamObj.players.findIndex(sp => sp.id === bases.third!.id);
                        if (idxOnRoster === -1) return null;
                        return (
                          <button
                            onClick={() => setSubstitutionTarget({ team: runningTeam, activeIndex: idxOnRoster })}
                            className="px-3 py-1.5 text-left text-xs bg-cyan-950/40 hover:bg-cyan-900/40 text-cyan-100 border border-cyan-800/40 rounded transition-all flex items-center justify-between w-full shadow-sm cursor-pointer"
                          >
                            <span className="font-semibold text-[11px]">3塁走者: {bases.third.name} (走力:{bases.third.speed})</span>
                            <span className="text-[10px] text-cyan-300 font-black flex items-center gap-0.5">代走交代 🔁</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Slot G: ダイヤモンド + アウト */}
                <div className="game-slot game-slot-diamond">
                <div className="game-slot-inner">
                <div className="game-diamond-wrap">
                <div className="game-diamond-fit relative bg-slate-900 bg-opacity-20 rounded-full flex items-center justify-center">
                  {/* inset 25%: rotate-45 後の頂点が top/right/bottom/left の 15% 位置に来る */}
                  <div className="absolute inset-[25%] border-2 border-white/50 rotate-45 pointer-events-none"></div>
                  
                  {/* 1st Base — 右頂点 */}
                  <button
                    onClick={() => {
                      if (bases.first && !gameOver && !isAuto && !bases.second && (isTop ? controlModeA : controlModeB) === 'manual') {
                        handleSpecificSteal('first');
                      }
                    }}
                    disabled={!bases.first || gameOver || isAuto || !!bases.second || (isTop ? controlModeA : controlModeB) === 'auto'}
                    className={`absolute left-[85%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-[16%] max-w-12 min-w-8 aspect-square rotate-45 border-2 border-white flex items-center justify-center transition-all ${
                      bases.first
                        ? (bases.second ? 'bg-orange-800 text-gray-400 cursor-not-allowed opacity-80' : 'bg-lime-500 hover:bg-lime-400 cursor-pointer text-black shadow active:scale-95')
                        : 'bg-gray-700 text-gray-500'
                    }`}
                    title={bases.first ? `${bases.first.name} (走力:${bases.first.speed}) - ${bases.second ? '2塁が塞がっています' : 'クリックして2sへ盗塁'}` : "1塁"}
                  >
                    {bases.first && (
                      <span className="text-xs font-bold -rotate-45 leading-none">
                        {bases.first.speed}
                      </span>
                    )}
                  </button>

                  {/* 2nd Base — 上頂点 */}
                  <button
                    onClick={() => {
                      if (bases.second && !gameOver && !isAuto && !bases.third && (isTop ? controlModeA : controlModeB) === 'manual') {
                        handleSpecificSteal('second');
                      }
                    }}
                    disabled={!bases.second || gameOver || isAuto || !!bases.third || (isTop ? controlModeA : controlModeB) === 'auto'}
                    className={`absolute top-[15%] -translate-y-1/2 left-1/2 -translate-x-1/2 w-[16%] max-w-12 min-w-8 aspect-square rotate-45 border-2 border-white flex items-center justify-center transition-all ${
                      bases.second
                        ? (bases.third ? 'bg-orange-800 text-gray-400 cursor-not-allowed opacity-80' : 'bg-lime-500 hover:bg-lime-400 cursor-pointer text-black shadow active:scale-95')
                        : 'bg-gray-700 text-gray-500'
                    }`}
                    title={bases.second ? `${bases.second.name} (走力:${bases.second.speed}) - ${bases.third ? '3塁が塞がっています' : 'クリックして3sへ盗塁'}` : "2塁"}
                  >
                    {bases.second && (
                      <span className="text-xs font-bold -rotate-45 leading-none">
                        {bases.second.speed}
                      </span>
                    )}
                  </button>

                  {/* 3rd Base — 左頂点 */}
                  <button
                    disabled
                    className={`absolute left-[15%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-[16%] max-w-12 min-w-8 aspect-square rotate-45 border-2 border-white flex items-center justify-center transition-all ${
                      bases.third
                        ? 'bg-lime-500 text-black shadow'
                        : 'bg-gray-700 text-gray-500'
                    }`}
                    title={bases.third ? `${bases.third.name} (走力:${bases.third.speed}) - 本盗はできません` : "3塁"}
                  >
                    {bases.third && (
                      <span className="text-xs font-bold -rotate-45 leading-none">
                        {bases.third.speed}
                      </span>
                    )}
                  </button>
 
                  {/* Home — 下頂点 */}
                  <div className="absolute bottom-[15%] left-1/2 -translate-x-1/2 translate-y-1/2 w-[14%] max-w-10 min-w-7 aspect-square rotate-45 bg-white border-2 border-gray-800"></div>
                </div>
                </div>
 
                 <div className="flex gap-3 items-center justify-center shrink-0 py-1">
                   <span className="text-white font-black text-2xl font-sans italic leading-none">O</span>
                   <div className="flex gap-2">
                     {[0, 1, 2].map(i => (
                       <div key={i} className={`w-6 h-6 rounded-full border-2 border-gray-900 ${i < outs ? 'bg-red-600 shadow-[0_0_10px_red]' : 'bg-gray-700'}`}></div>
                     ))}
                   </div>
                 </div>
                   </div>
                 </div>
 
                {/* Slot K: 試合終了ボタン */}
                <div className="game-slot">
                <div className="game-slot-inner flex flex-row gap-1 items-center justify-center">
                  {gameOver ? (
                    <>
                    <button onClick={() => setShowGameReport(true)} className="flex items-center gap-2 px-3 py-1 bg-lime-600 hover:bg-lime-500 text-white border-b-4 border-lime-800 font-bold font-sans shadow text-xs">
                      📊 本日の1試合成績表を開く
                    </button>
                    <button onClick={downloadCSV} className="flex items-center gap-2 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white border-b-4 border-blue-800 font-bold italic font-sans shadow text-xs">
                      <Download size={14} /> CSVをダウンロード
                    </button>
                    </>
                  ) : (
                    <div className="h-full w-full" aria-hidden />
                  )}
                </div>
                </div>
                  </div>

                  <div className={`game-center-col${showDefenseInterval ? ' game-center-col-defense' : ''}`}>
                    <div className="game-merged-header game-slot">
                      <div className="flex flex-col items-center text-center">
                        <div className="font-black text-lime-300 text-sm tracking-wide truncate max-w-full">{teamA.name} vs {teamB.name}</div>
                        <div className="text-[11px] text-gray-400 leading-tight">
                          {dateStr}（{weekday}） {timeStr} / {gameVenue}
                          {season?.schedule[season.currentDayIndex] ? (() => {
                            const w = getDayWeather(season, season.schedule[season.currentDayIndex]);
                            return (
                              <span className="ml-2 text-sky-200">
                                {WEATHER_EMOJI[w]}{w}
                                <span className="text-gray-500">（{getWeatherGameMods(w).effectLabel}）</span>
                              </span>
                            );
                          })() : null}
                        </div>
                        <div className="mt-0.5 flex items-center justify-center gap-2 max-w-full font-black">
                          <span className="truncate text-xs text-white max-w-[38%]">{teamA.name}</span>
                          <span className="text-orange-300 text-2xl tabular-nums leading-none">{teamA.score}</span>
                          <span className="text-gray-500">-</span>
                          <span className="text-orange-300 text-2xl tabular-nums leading-none">{teamB.score}</span>
                          <span className="truncate text-xs text-white max-w-[38%]">{teamB.name}</span>
                        </div>
                        <button type="button" onClick={() => setShowHistoryModal(true)} className="text-[11px] text-cyan-400 hover:text-cyan-300 underline">
                          試合履歴 ({matchHistory.length})
                        </button>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className={`bg-black font-black text-xl px-3 py-0.5 rounded border-2 border-gray-700 min-w-[140px] text-center italic ${gameOver ? 'text-red-400' : 'text-lime-400'}`}>
                          {gameOver ? '試合終了' : `${inning}回 ${isTop ? '表' : '裏'}`}
                        </div>
                      </div>
                      <div className="game-scoreboard">
                        <table className="border-collapse text-xs mx-auto w-full">
                          <thead>
                            <tr className="bg-gray-700 text-white">
                              <th className="border border-gray-500 px-3 py-1 font-bold text-gray-300">チーム</th>
                              {Array.from({ length: Math.max(9, inning) }).map((_, i) => (
                                <th key={i} className="border border-gray-500 w-7 font-bold text-gray-300">{i + 1}</th>
                              ))}
                              <th className="border border-gray-500 w-10 font-black"><span className="text-orange-400 font-extrabold text-sm tracking-wide">R</span></th>
                              <th className="border border-gray-500 w-10 font-black"><span className="text-lime-400 font-extrabold text-sm tracking-wide">H</span></th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="bg-black text-white">
                              <td className="border border-gray-500 px-2 py-0.5 font-bold">
                                <div className="flex items-center justify-between gap-0.5 min-w-[6rem]">
                                  <span className="truncate text-sm">{teamA.name}</span>
                                  <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-black border opacity-90 select-none font-sans whitespace-nowrap uppercase tracking-widest flex items-center gap-0.5 border-indigo-800 text-indigo-400 bg-indigo-950/80">
                                    {controlModeA === 'auto' ? <>🤖 <span className="font-black">CPU</span></> : <>🎮 <span className="font-black">手動</span></>}
                                  </span>
                                </div>
                              </td>
                              {teamA.inningScores.slice(0, Math.max(9, inning)).map((scoreVal, i) => {
                                const inningNum = i + 1;
                                const isCompleted = inningNum < inning || (!isTop && inningNum === inning) || gameOver;
                                const isCurrentlyBatting = inningNum === inning && isTop && !gameOver;
                                let displayValue = '';
                                if (isCompleted) displayValue = String(scoreVal);
                                else if (isCurrentlyBatting) displayValue = Number(scoreVal) > 0 ? String(scoreVal) : '';
                                return (
                                  <td key={i} className={`border border-gray-500 text-center font-bold text-sm px-1 ${isCurrentlyBatting ? 'bg-gray-800' : ''}`}>{displayValue}</td>
                                );
                              })}
                              <td className="border border-gray-500 text-center text-orange-400 font-bold text-sm">{teamA.score}</td>
                              <td className="border border-gray-500 text-center font-bold text-sm">{teamA.hits}</td>
                            </tr>
                            <tr className="bg-black text-white">
                              <td className="border border-gray-500 px-2 py-0.5 font-bold">
                                <div className="flex items-center justify-between gap-0.5 min-w-[6rem]">
                                  <span className="truncate text-sm">{teamB.name}</span>
                                  <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-black border border-lime-600 text-lime-400 bg-lime-950 select-none font-sans whitespace-nowrap uppercase tracking-widest flex items-center gap-0.5 shadow-sm">
                                    {controlModeB === 'manual' ? <>🎮 <span className="font-black">手動</span></> : <>🤖 <span className="font-black">CPU</span></>}
                                  </span>
                                </div>
                              </td>
                              {teamB.inningScores.slice(0, Math.max(9, inning)).map((scoreVal, i) => {
                                const inningNum = i + 1;
                                const isCompleted = inningNum < inning || gameOver;
                                const isCurrentlyBatting = inningNum === inning && !isTop && !gameOver;
                                let displayValue = '';
                                if (isCompleted) {
                                  displayValue = String(scoreVal);
                                  if (gameOver && inningNum === inning) {
                                    if (isTop && teamB.score > teamA.score) displayValue = 'X';
                                    else if (!isTop && teamB.score > teamA.score) displayValue = String(scoreVal) + 'x';
                                  }
                                } else if (isCurrentlyBatting) {
                                  displayValue = Number(scoreVal) > 0 ? String(scoreVal) : '';
                                }
                                return (
                                  <td key={i} className={`border border-gray-500 text-center font-bold text-sm px-1 ${isCurrentlyBatting ? 'bg-gray-800' : ''}`}>{displayValue}</td>
                                );
                              })}
                              <td className="border border-gray-500 text-center text-orange-400 font-bold text-sm">{teamB.score}</td>
                              <td className="border border-gray-500 text-center font-bold text-sm">{teamB.hits}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Slot D: 打者/投手カード */}
                    <div className="game-slot">
                      <div className="game-slot-inner w-full h-full min-h-0 grid grid-cols-2 gap-1.5 items-stretch overflow-hidden">
                        <div className="bg-black/60 p-1.5 rounded-lg border border-gray-750 flex flex-col justify-start gap-1 overflow-hidden">
                          {gameOver ? (
                            <div className="h-full flex items-center justify-center text-center text-gray-500 text-sm font-bold font-sans">試合終了</div>
                          ) : (
                            <>
                              <div className="flex justify-between items-start">
                                <div>
                                  <div className="text-xs font-black uppercase text-lime-400 tracking-wide flex items-center gap-1.5">
                                    <span>⚔️ 打者 ({isTop ? teamA.name : teamB.name})</span>
                                    <span className="bg-lime-950 border border-lime-800 text-lime-400 px-1 py-0.5 rounded text-[10px] font-sans">
                                      {(isTop ? teamA.players[teamA.batterIndex].bats : teamB.players[teamB.batterIndex].bats) || '右'}打
                                    </span>
                                  </div>
                                  <div className="text-sm font-bold text-white mt-1 leading-tight flex items-center gap-2 flex-wrap">
                                    <span>{isTop ? teamA.players[teamA.batterIndex].name : teamB.players[teamB.batterIndex].name}</span>
                                    <ConditionBadge player={isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex]} />
                  {(() => {
                                      const batter = isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex];
                                      const pitcher = getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9);
                                      const batterBats = batter.bats || '右';
                                      const pitcherThrows = pitcher.throws || '右';
                                      if (batterBats === '左' && pitcherThrows === '左') return <span className="text-[10px] bg-red-950 border border-red-800 text-red-300 px-1 rounded font-black tracking-tighter">❄️ 相性不利</span>;
                                      if (batterBats === '右' && pitcherThrows === '左') return <span className="text-[10px] bg-lime-950 border border-lime-800 text-lime-300 px-1 rounded font-black tracking-tighter">🔥 相性有利</span>;
                                      if (batterBats === '左' && pitcherThrows === '右') return <span className="text-[10px] bg-lime-950 border border-lime-800 text-lime-300 px-1 rounded font-black tracking-tighter">🔥 相性有利</span>;
                                      return <span className="text-[10px] bg-gray-950 border border-gray-800 text-gray-400 px-1 rounded font-sans">相性平穏</span>;
                                    })()}
                        </div>
                                  <div className="text-xs text-gray-400 mt-1 leading-tight">
                                    <span title={getPeakSpanLabel(getGrowthType(isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex]))}>
                                      {formatPlayerProfile(isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex])}
                                    </span>
                                  </div>
                                  <div className="text-xs text-gray-400 mt-1 leading-tight">
                                    守備位置: {getPositionName(getPlayerCurrentPositionIndex(isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex], isTop ? teamA.batterIndex : teamB.batterIndex))} (本職: {(isTop ? teamA.players[teamA.batterIndex].position : teamB.players[teamB.batterIndex].position) || '野手'})
                                    {getAbilityMult(isTop ? 'A' : 'B', isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex]) < 1 && (
                                      <span className="ml-1 text-red-300 font-bold">⚠️ 守備適性なし（能力半減）</span>
                                    )}
                                  </div>
                                </div>
                                {!isInningInterval && (isTop ? controlModeA : controlModeB) === 'manual' && (
                                  <button
                                    onClick={() => setSubstitutionTarget({ team: isTop ? 'A' : 'B', activeIndex: isTop ? teamA.batterIndex : teamB.batterIndex })}
                                    className="px-2 py-1 bg-lime-900/60 hover:bg-lime-800 text-lime-300 text-xs rounded border border-lime-700/50 transition-all font-bold cursor-pointer"
                                    title="代打を送る"
                                  >
                                    🔁 代打交代
                                  </button>
                                )}
                              </div>
                              <div className="flex gap-2 mt-1 bg-white/5 p-1 rounded justify-around border border-white/5">
                                {(['contact', 'power', 'speed'] as const).map((stat) => {
                                  const batter = isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex];
                                  const val = Math.round((batter[stat] ?? 0) * getAbilityMult(isTop ? 'A' : 'B', batter));
                                  const labels = { contact: '巧打', power: '長打', speed: '走力' };
                                  const colors = { contact: 'text-lime-400', power: 'text-orange-400', speed: 'text-cyan-400' };
                                  return (
                                    <div key={stat} className="flex flex-col items-center">
                                      <span className="font-extrabold text-sm text-lime-200 flex items-center gap-0.5 font-mono leading-none">
                                        {renderColoredRank(getStatusRank(val))} <span className="text-xs text-gray-400 font-normal">({val})</span>
                                      </span>
                                      <span className={`text-xs ${colors[stat]} font-bold tracking-wide mt-0.5`}>{labels[stat]}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              {(() => {
                                const batter = isTop ? teamA.players[teamA.batterIndex] : teamB.players[teamB.batterIndex];
                                const gs = batter.gameStats;
                                const results = gs?.plateResults ?? [];
                                const circled = "①②③④⑤⑥⑦⑧⑨⑩";
                                return (
                                  <div className="bg-white/5 px-1 py-0.5 rounded border border-white/5 text-[11px] leading-tight min-h-0 overflow-y-auto">
                                    <div className="font-bold text-gray-300">
                                      今日の打席
                                      <span className="ml-1.5 font-normal text-gray-400">
                                        {gs?.atBats ?? 0}打数{gs?.hits ?? 0}安打
                                        {(gs?.rbis ?? 0) > 0 && ` ${gs?.rbis}打点`}
                                        {(gs?.walks ?? 0) > 0 && ` ${gs?.walks}四死球`}
                                        {(gs?.steals ?? 0) > 0 && ` ${gs?.steals}盗塁`}
                                      </span>
                                    </div>
                                    {results.length === 0 ? (
                                      <div className="text-gray-500">この試合の第1打席</div>
                                    ) : (
                                      <div className="flex flex-wrap gap-x-2 gap-y-0 text-gray-200">
                                        {results.map((r, i) => (
                                          <span key={i} className="whitespace-nowrap" title={`${i + 1}打席目`}>
                                            {circled[i] ?? `(${i + 1})`}{r}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </>
                          )}
                        </div>
                        <div className="bg-black/60 p-1.5 rounded-lg border border-gray-750 flex flex-col justify-start gap-1 overflow-hidden">
                          {gameOver ? (
                            <div className="h-full flex items-center justify-center text-center text-gray-500 text-sm font-bold font-sans">試合終了</div>
                          ) : (
                            <>
                              <div className="flex justify-between items-start">
                                <div>
                                  <div className="text-xs font-black uppercase text-blue-400 tracking-wide flex items-center gap-1 flex-wrap">
                                    <span>⚾ 投手 ({isTop ? teamB.name : teamA.name})</span>
                                    <span className="bg-blue-950 border border-blue-800 text-blue-300 px-1 py-0.5 rounded text-[10px] font-sans">
                                      {getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9).throws || '右'}投
                                    </span>
                                    {(() => {
                                      const p = getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9);
                                      const stamina = getPitcherStaminaInfo(p);
                                      const rest = getRestIntervalInfo(p);
                                      return (
                                        <>
                                          <ConditionBadge player={p} />
                                          {rest && (
                                            <span className={`px-1 rounded text-[10px] border ${rest.className}`} title={rest.hint}>
                                              {rest.label}
                                            </span>
                                          )}
                                          <span className={`px-1 rounded text-[10px] border font-black ${stamina.color}`}>スタミナ {stamina.label} ({stamina.pct}%)</span>
                                        </>
                                      );
                                    })()}
                                  </div>
                                  <div className="text-sm font-bold text-white mt-1 leading-tight flex items-center gap-1.5">
                                    <span>{getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9).name}</span>
                                    <span className="text-xs text-cyan-400 font-bold font-sans">
                                      ({displayPitcherRole(getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9).pitcherRole)})
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-gray-400 mt-0.5 leading-tight">
                                    <span title={getPeakSpanLabel(getGrowthType(getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9)))}>
                                      {formatPlayerProfile(getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9))}
                                    </span>
                                  </div>
                                </div>
                                {!isInningInterval && (isTop ? controlModeB : controlModeA) === 'manual' && (
                                  <button
                                    onClick={() => setSubstitutionTarget({ team: isTop ? 'B' : 'A', activeIndex: 9 })}
                                    className="px-2 py-1 bg-blue-900/60 hover:bg-blue-800 text-blue-300 text-xs rounded border border-blue-700/50 transition-all font-bold cursor-pointer"
                                    title="投手を交代する"
                                  >
                                    🔁 投手交代
                                  </button>
                                )}
                              </div>
                              <div className="flex gap-2 mt-1 bg-white/5 p-1 rounded justify-around border border-white/5 font-mono text-center">
                                <div className="flex flex-col items-center">
                                  <span className="font-extrabold text-sm text-blue-200 flex items-center gap-1 leading-none">
                                    {(() => {
                                      const velo = getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9).pitchVelo ?? 50;
                                      return <>{renderColoredRank(getStatusRank(velo))}<span className="text-xs">{135 + Math.floor(velo * 0.3)}km</span></>;
                                    })()}
                                  </span>
                                  <span className="text-xs text-cyan-400 font-bold tracking-wide mt-0.5">球速</span>
                                </div>
                                {(['pitchControl', 'pitchMovement', 'pitchStamina'] as const).map((stat) => {
                                  const p = getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9);
                                  const val = p[stat] ?? 50;
                                  const labels = { pitchControl: '制球', pitchMovement: '変化球', pitchStamina: 'スタミナ' };
                                  const colors = { pitchControl: 'text-yellow-400', pitchMovement: 'text-cyan-400', pitchStamina: 'text-pink-400' };
                                  return (
                                    <div key={stat} className="flex flex-col items-center">
                                      <span className="font-extrabold text-sm text-blue-200 flex items-center gap-0.5 font-mono leading-none">
                                        {renderColoredRank(getStatusRank(val))} <span className="text-xs text-gray-400 font-normal">({val})</span>
                                      </span>
                                      <span className={`text-xs ${colors[stat]} font-bold tracking-wide mt-0.5`}>{labels[stat]}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              {(() => {
                                const p = getPlayerByPositionIndex(isTop ? teamB.players : teamA.players, 9);
                                const gs = p.gameStats;
                                const runsAllowed = gs?.pitchRuns ?? 0;
                                const earned = gs ? getEarnedRuns(gs) : 0;
                                const items: { label: string; value: string; className: string }[] = [
                                  { label: "被安打", value: `${gs?.pitchHits ?? 0}`, className: "text-orange-300" },
                                  { label: "奪三振", value: `${gs?.pitchStrikeouts ?? 0}`, className: "text-lime-300" },
                                  { label: "四死球", value: `${gs?.pitchWalks ?? 0}`, className: "text-cyan-300" },
                                  { label: "被本塁打", value: `${gs?.pitchHrs ?? 0}`, className: "text-red-300" },
                                  { label: "失点", value: `${runsAllowed}（自責${earned}）`, className: "text-red-300" },
                                ];
                                return (
                                  <div className="bg-white/5 px-1 py-0.5 rounded border border-white/5 text-[11px] leading-tight min-h-0 overflow-y-auto">
                                    <div className="font-bold text-gray-300">
                                      今日の投球
                                      <span className="ml-1.5 font-black text-white">{gs?.pitchCount ?? 0}球</span>
                                      <span className="ml-1.5 font-normal text-gray-400">
                                        {getInningsPitched(gs?.pitchOuts ?? 0)}回・打者{gs?.battersFaced ?? 0}人
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap gap-x-2 gap-y-0 text-gray-400">
                                      {items.map((it) => (
                                        <span key={it.label} className="whitespace-nowrap">
                                          {it.label}<span className={`ml-0.5 font-bold ${it.className}`}>{it.value}</span>
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Slot H: 攻撃作戦 / 投球作戦選択 */}
                    <div className={`game-slot ${showStrategy ? '' : 'opacity-0 pointer-events-none'}`} aria-hidden={!showStrategy}>
                      <div className="game-slot-inner h-full min-h-0 w-full bg-gray-900/65 border border-gray-700/60 rounded-lg p-1.5 shadow-md overflow-hidden flex flex-col justify-center gap-1">
                        {showBattingStrategy && (
                        <>
                        <div className="text-xs font-black uppercase text-orange-400 tracking-wider shrink-0 text-center">🎯 攻撃作戦</div>
                        <div className={`grid grid-cols-4 gap-1.5 ${showPitchStrategy ? '' : 'mt-1'}`}>
                          <button
                            onClick={() => setOffensiveStrategy('normal')}
                            className={`px-1.5 py-1 text-xs font-bold rounded border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              offensiveStrategy === 'normal'
                                ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.25)]'
                                : 'bg-gray-800/50 text-gray-400 border-gray-700 hover:text-gray-200 hover:border-gray-600'
                            }`}
                          >
                            <span className="text-sm">⚔️</span>
                            <span>通常打撃</span>
                          </button>
                          {(() => {
                            const canBunt = (bases.first || bases.second) && outs < 2;
                            return (
                              <button
                                disabled={!canBunt}
                                onClick={() => setOffensiveStrategy('bunt')}
                                title={canBunt ? "走者を進塁させる犠牲バントを狙います" : "ランナーが塁にいる、かつ2アウト未満の時に使用できます"}
                                className={`px-1.5 py-1 text-xs font-bold rounded border transition-all flex flex-col items-center justify-center gap-0.5 ${
                                  !canBunt
                                    ? 'bg-gray-900/30 text-gray-600 border-gray-800/40 cursor-not-allowed'
                                    : offensiveStrategy === 'bunt'
                                    ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.25)] cursor-pointer'
                                    : 'bg-gray-800/50 text-gray-400 border-gray-700 hover:text-gray-200 hover:border-gray-600 cursor-pointer'
                                }`}
                              >
                                <span className="text-sm">📐</span>
                                <span>送りバント</span>
                              </button>
                            );
                          })()}
                          {(() => {
                            const canSqueeze = bases.third && outs < 2;
                            return (
                              <button
                                disabled={!canSqueeze}
                                onClick={() => setOffensiveStrategy('squeeze')}
                                title={canSqueeze ? "3塁走者を本塁へ還すスクイズバントを試みます" : "3塁ランナーがいる、かつ2アウト未満の時に使用できます"}
                                className={`px-1.5 py-1 text-xs font-bold rounded border transition-all flex flex-col items-center justify-center gap-0.5 ${
                                  !canSqueeze
                                    ? 'bg-gray-900/30 text-gray-600 border-gray-800/40 cursor-not-allowed'
                                    : offensiveStrategy === 'squeeze'
                                    ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.25)] cursor-pointer'
                                    : 'bg-gray-800/50 text-gray-400 border-gray-700 hover:text-gray-200 hover:border-gray-600 cursor-pointer'
                                }`}
                              >
                                <span className="text-sm">🏠</span>
                                <span>スクイズ</span>
                              </button>
                            );
                          })()}
                          {(() => {
                            const canHitAndRun = bases.first;
                            return (
                              <button
                                disabled={!canHitAndRun}
                                onClick={() => setOffensiveStrategy('hitAndRun')}
                                title={canHitAndRun ? "1塁走者が投球と同時に走り、打者が打ちにいきます" : "1塁ランナーがいる時に使用できます"}
                                className={`px-1.5 py-1 text-xs font-bold rounded border transition-all flex flex-col items-center justify-center gap-0.5 ${
                                  !canHitAndRun
                                    ? 'bg-gray-900/30 text-gray-600 border-gray-800/40 cursor-not-allowed'
                                    : offensiveStrategy === 'hitAndRun'
                                    ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.25)] cursor-pointer'
                                    : 'bg-gray-800/50 text-gray-400 border-gray-700 hover:text-gray-200 hover:border-gray-600 cursor-pointer'
                                }`}
                              >
                                <span className="text-sm">⚡</span>
                                <span>エンドラン</span>
                              </button>
                            );
                          })()}
                        </div>
                        </>
                        )}
                        {showPitchStrategy && (() => {
                          const compact = showBattingStrategy;
                          const options: { key: PitchingStrategy; icon: string; label: string; title: string }[] = [
                            { key: 'normal', icon: '⚾', label: '通常投球', title: '投手の能力どおりに投げます' },
                            { key: 'power', icon: '🔥', label: '力で押す', title: '球威で三振を狙います。制球が甘くなり、長打・四球も増えます' },
                            { key: 'breaking', icon: '🌀', label: '変化球でかわす', title: '変化球で打ち取ります。球速は落ちますが長打を防ぎます' },
                            { key: 'walk', icon: '🚶', label: '敬遠', title: '打者を歩かせます（満塁だと押し出しで1点）' },
                          ];
                              return (
                            <>
                              <div className="text-xs font-black uppercase text-cyan-400 tracking-wider shrink-0 text-center">⚾ 投球作戦</div>
                              <div className="grid grid-cols-4 gap-1.5">
                                {options.map((opt) => (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setPitchingStrategy(opt.key)}
                                    title={opt.title}
                                    className={`px-1.5 py-1 text-xs font-bold rounded border transition-all cursor-pointer flex ${compact ? 'flex-row gap-1' : 'flex-col gap-0.5'} items-center justify-center ${
                                      pitchingStrategy === opt.key
                                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.25)]'
                                        : 'bg-gray-800/50 text-gray-400 border-gray-700 hover:text-gray-200 hover:border-gray-600'
                                    }`}
                                  >
                                    <span className="text-sm">{opt.icon}</span>
                                    <span>{opt.label}</span>
                                  </button>
                                ))}
                                </div>
                            </>
                              );
                          })()}
                        </div>
                              </div>

                {/* Slot J: 操作ボタン + 盗塁指示 */}
                <div className="game-slot game-slot-inning-action overflow-hidden relative">
                  <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 transition-opacity ${isInningInterval && pendingInningState ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                    <div className="flex flex-col items-center gap-3 bg-gray-950/80 p-4 border border-emerald-900/40 rounded-xl shadow-xl max-w-sm mx-auto text-center w-full h-full justify-center">
                      <div className="text-sm font-bold text-emerald-400">攻守交代 / イニング間</div>
                          <button
                            onClick={proceedToNextInning}
                        className="w-full px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl border-b-4 border-emerald-800 active:translate-y-0.5 cursor-pointer transition-all flex items-center justify-center gap-2 shadow-lg text-sm"
                          >
                        <span>次の回（{pendingInningState?.inning}回{pendingInningState?.isTop ? '表' : '裏'}）へ進む ➔</span>
                          </button>
                      {gameOver && (
                        <button onClick={wrapUpAfterGame} className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-emerald-600 rounded-lg text-sm font-bold cursor-pointer">➔ 他カード結果を見てホームへ</button>
                      )}
                        </div>
                      </div>
                  <div className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity ${!(isInningInterval && pendingInningState) ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                    <div className={`grid grid-cols-2 gap-2 w-full h-full p-2 content-center ${showStealPanel ? "pb-28" : ""}`}>
                   <button
                      onClick={step}
                      disabled={gameOver || isAuto || isFastForwarding}
                        className={`flex items-center justify-center gap-1.5 px-3 py-3 min-h-[3.25rem] text-sm border-b-4 active:translate-y-0.5 disabled:opacity-50 font-bold font-sans cursor-pointer transition-all ${
                        (() => {
                          const battingMode = isTop ? controlModeA : controlModeB;
                          const fieldingMode = !isTop ? controlModeA : controlModeB;
                          if (battingMode === 'manual') {
                            return 'bg-lime-200 hover:bg-lime-100 text-lime-950 border-lime-500 hover:border-lime-400 shadow-[0_0_12px_rgba(132,204,22,0.3)]';
                          } else if (fieldingMode === 'manual') {
                            return 'bg-cyan-200 hover:bg-cyan-100 text-cyan-950 border-cyan-500 hover:border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.3)]';
                          } else {
                            return 'bg-gray-200 hover:bg-white text-black border-gray-400';
                          }
                        })()
                      }`}
                    >
                      {(() => {
                        const battingMode = isTop ? controlModeA : controlModeB;
                        const fieldingMode = !isTop ? controlModeA : controlModeB;
                        if (isFastForwarding) {
                          return '⚡ スキップ中...';
                        } else if (battingMode === 'manual') {
                          if (offensiveStrategy === 'bunt') return '📐 送りバント実行！';
                          if (offensiveStrategy === 'squeeze') return '🏠 スクイズ実行！';
                          if (offensiveStrategy === 'hitAndRun') return '⚡ エンドラン実行！';
                          return '▶ 打つ';
                        } else if (fieldingMode === 'manual') {
                            if (pitchingStrategy === 'power') return '🔥 力で押す！';
                            if (pitchingStrategy === 'breaking') return '🌀 変化球でかわす！';
                            if (pitchingStrategy === 'walk') return '🚶 敬遠する';
                          return '⚾ 投げる';
                        } else {
                          return '🤖 進める (オート作戦)';
                        }
                      })()}
                    </button>
                   <button
                      onClick={() => handleSteal(false)}
                      disabled={gameOver || isFastForwarding || (isTop ? controlModeA : controlModeB) === 'auto' || !canAttemptSteal(bases)}
                        className="flex items-center justify-center gap-1.5 px-3 py-3 min-h-[3.25rem] text-sm bg-orange-200 hover:bg-orange-100 text-orange-900 border-b-4 border-orange-400 active:translate-y-0.5 disabled:opacity-50 font-bold font-sans cursor-pointer"
                      title="全走者の重盗・一斉盗塁を試みます"
                    >
                      🏃一斉盗塁
                    </button>
                    <button
                        onClick={() => (isFastForwarding && !skipStopsOnChance ? stopSkip() : startSkip(false))}
                      disabled={gameOver || (isFastForwarding && skipStopsOnChance)}
                        className={`flex items-center justify-center gap-1.5 px-2 py-3 min-h-[3.25rem] text-xs sm:text-sm border-b-4 active:translate-y-0.5 cursor-pointer font-bold font-sans disabled:opacity-50 ${
                        isFastForwarding && !skipStopsOnChance
                          ? 'bg-amber-600 shadow-inner text-white font-black animate-pulse border-amber-900' 
                          : 'bg-[#ffc107] hover:bg-[#ffb300] text-amber-950 border-amber-700'
                      }`}
                      title="チャンスやピンチでも止まらず、試合終了まで自動で進めます。"
                    >
                      {isFastForwarding && !skipStopsOnChance ? '⏸ 全自動スキップ中' : '⚡ 全自動スキップ'}
                    </button>
                    <button
                        onClick={() => (isFastForwarding && skipStopsOnChance ? stopSkip() : startSkip(true))}
                      disabled={gameOver || (isFastForwarding && !skipStopsOnChance)}
                        className={`flex items-center justify-center gap-1.5 px-2 py-3 min-h-[3.25rem] text-xs sm:text-sm border-b-4 active:translate-y-0.5 cursor-pointer font-bold font-sans disabled:opacity-50 ${
                        isFastForwarding && skipStopsOnChance
                          ? 'bg-sky-700 shadow-inner text-white font-black animate-pulse border-sky-950'
                          : 'bg-sky-200 hover:bg-sky-100 text-sky-950 border-sky-500'
                      }`}
                      title="自動で進め、二塁・三塁に走者が出るチャンスやピンチだけで止まって自分で操作できます。"
                    >
                      {isFastForwarding && skipStopsOnChance ? '⏸ チャンス待ち中' : 'チャンス・ピンチで止まる'}
                    </button>
                      {gameOver && (
                        <button onClick={wrapUpAfterGame} className="flex items-center justify-center px-3 py-3 min-h-[3.25rem] text-sm bg-emerald-700 hover:bg-emerald-600 text-white border-b-4 border-emerald-900 font-bold font-sans">➔ ホーム（他カード結果）</button>
                      )}
                 </div>
                    <div className={`absolute inset-x-2 bottom-2 flex flex-col gap-1 w-[calc(100%-1rem)] bg-orange-950/25 p-2 rounded border border-orange-900/40 text-center overflow-hidden ${showStealPanel ? '' : 'opacity-0 pointer-events-none'}`} aria-hidden={!showStealPanel}>
                      <span className="text-xs text-orange-400 font-bold uppercase shrink-0">🏃 盗塁指示</span>
                      <div className="flex flex-col gap-0.5">
                       {bases.first && (
                         <button
                           onClick={() => handleSpecificSteal('first')}
                           disabled={!!bases.second}
                            className="px-3 py-2 text-sm bg-orange-900/50 hover:bg-orange-850 disabled:bg-gray-900 disabled:text-gray-600 disabled:border-gray-800 text-orange-100 border border-orange-800/40 rounded font-semibold transition-all flex items-center justify-between w-full shadow-sm"
                         >
                           <span>1塁: {bases.first.name} (走力:{bases.first.speed})</span>
                            <span className="text-xs text-orange-300 font-bold">{bases.second ? "▲ 2塁に走者あり" : "二盗企図 ➔"}</span>
                         </button>
                       )}
                       {bases.second && (
                         <button
                           onClick={() => handleSpecificSteal('second')}
                           disabled={!!bases.third}
                            className="px-3 py-2 text-sm bg-orange-900/50 hover:bg-orange-850 disabled:bg-gray-900 disabled:text-gray-600 disabled:border-gray-800 text-orange-100 border border-orange-800/40 rounded font-semibold transition-all flex items-center justify-between w-full shadow-sm"
                         >
                           <span>2塁: {bases.second.name} (走力:{bases.second.speed})</span>
                            <span className="text-xs text-orange-300 font-bold">{bases.third ? "▲ 3塁に走者あり" : "三盗企図 ➔"}</span>
                         </button>
                       )}
                     </div>
                   </div>
                </div>
                </div>

              </div>

              {/* Right Column (Play-By-Play Live Logs) */}
                  <div className="game-right-col bg-black border-2 border-gray-800 rounded p-2">
                <div className="text-white font-bold text-center border-b border-gray-700 pb-1 mb-1 text-xs italic tracking-widest shrink-0">リアルタイム実況</div>
                {(() => {
                  const last = detailLog[detailLog.length - 1];
                  const label = last ? liveHighlightLabel(last.result, gameOver) : null;
                  if (!label) return null;
                  return (
                    <div className="mb-1 rounded border border-yellow-500 bg-yellow-950/70 px-2 py-1 text-center text-[11px] font-black text-yellow-200">
                      {label}　{last?.batter}　{last?.score}
                    </div>
                  );
                })()}
                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 text-xs text-slate-300 font-mono">
                  {(() => {
                    const groups: { [key: string]: LogEntry[] } = {};
                    detailLog.forEach(log => {
                      if (!groups[log.inning]) groups[log.inning] = [];
                      groups[log.inning].push(log);
                    });

                    return Object.entries(groups).reverse().map(([inningName, logs]) => (
                      <div key={inningName} className="space-y-2">
                        <div className="bg-gray-800 text-lime-400 text-center py-0.5 rounded font-bold sticky top-0 z-10 text-xs border border-gray-700 shadow-sm">
                          --- {inningName} ---
                        </div>
                        {[...logs].reverse().map((log, i) => {
                          const colorClass = getLogEntryColorClass(log.type, log.result);
                          const orderStr = log.battingOrder ? `${log.battingOrder}番` : "";
                          const numStr = log.batterNumInInning ? `${log.batterNumInInning}人目` : "";
                          const logInfo = [numStr, orderStr].filter(Boolean).join("・");

                          return (
                            <div key={i} className={`border-l-2 pl-2 py-1 bg-white/5 rounded-r ${colorClass}`}>
                              <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                                {logInfo && (
                                  <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-gray-800 text-lime-400 border border-gray-700">
                                    {logInfo}
                                  </span>
                                )}
                                <span className="text-slate-400 font-medium">{log.batter}</span>
                              </div>
                              <span className={`font-bold text-xs ${log.runs && log.runs > 0 ? 'text-orange-400' : ''}`}>{log.result}</span><br/>
                              <span className="text-gray-500 font-mono font-normal">スコア: {log.score} / 走者: {log.base}</span>
                            </div>
                          );
                        })}
                      </div>
                    ));
                  })()}
                  {detailLog.length === 0 && <div className="text-gray-700 text-center mt-20 tracking-tighter">プレイボールを待っています...</div>}
                </div>
              </div>
                </div>
              </>
                );
              })()}

            </div>
          </div>
            );
          })()
        ) : (
          /* 👥 チーム */
          <div className="app-team-panel flex flex-col gap-3 w-full flex-1 min-h-0 overflow-hidden">
            <style>{`
              .team-readonly button:not(.team-tab-switch),
              .team-readonly select,
              .team-readonly input,
              .team-readonly [draggable="true"] {
                pointer-events: none !important;
                opacity: 0.55;
              }
            `}</style>
            {/* チーム内サブナビゲーション */}
            <div className="flex flex-wrap bg-black/60 p-1 rounded border border-gray-700 gap-1.5 self-start w-full shrink-0">
              <button
                onClick={() => setActiveTeamSubTab("order-batters")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "order-batters" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                📋 オーダー設定 (野手)
              </button>
              <button
                onClick={() => setActiveTeamSubTab("order-pitchers")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "order-pitchers" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                ⚾ オーダー設定 (投手)
              </button>
              <button
                onClick={() => setActiveTeamSubTab("stats-batters")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "stats-batters" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                🏆 選手能力・成績名鑑 (野手)
              </button>
              <button
                onClick={() => setActiveTeamSubTab("stats-pitchers")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "stats-pitchers" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                🔥 選手能力・成績名鑑 (投手)
              </button>
              <button
                onClick={() => setActiveTeamSubTab("roster-management")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "roster-management" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                🏢 支配下・一軍登録
              </button>
              <button
                onClick={() => setActiveTeamSubTab("coaches")}
                className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-extrabold rounded transition-all duration-150 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${activeTeamSubTab === "coaches" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
              >
                👔 コーチ陣
              </button>
            </div>

            {!canManageTeamSlot(activeStatsTab) &&
              (activeTeamSubTab === "order-batters" ||
                activeTeamSubTab === "order-pitchers" ||
                activeTeamSubTab === "coaches" ||
                activeTeamSubTab === "roster-management") && (
              <div className="shrink-0 px-3 py-2 rounded border border-amber-700 bg-amber-950/50 text-[11px] text-amber-100 font-sans">
                この球団は閲覧のみです。選手の入れ替え・オーダー変更・監督／コーチの人事は自球団だけできます。
              </div>
            )}
            <div
              className={`app-team-content flex-1 min-h-0 pr-0.5 ${
                activeTeamSubTab === "stats-batters" || activeTeamSubTab === "stats-pitchers"
                  ? "is-stats-locked"
                  : "overflow-y-auto overflow-x-hidden"
              } ${!canManageTeamSlot(activeStatsTab) && (activeTeamSubTab === "order-batters" || activeTeamSubTab === "order-pitchers" || activeTeamSubTab === "coaches" || activeTeamSubTab === "roster-management") ? "team-readonly" : ""}`}
            >
            {activeTeamSubTab === "order-batters" ? (
              /* 📋 打順・オーダー設定 */
              <div className="bg-black/60 p-4 rounded border-2 border-gray-800 w-full shadow-lg">
                <div className="flex justify-between items-center border-b-2 border-gray-700 pb-3 mb-4 flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-white font-bold text-sm italic">📋 オーダー設定 (野手)</span>
                <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                  <button
                    type="button"
                    onClick={() => setActiveStatsTab("A")}
                    className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "A" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                  >
                    {teamA.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStatsTab("B")}
                    className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "B" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                  >
                    {teamB.name}
                  </button>
                </div>
              </div>
            </div>

            {/* AUTO LINEUP OPTIMIZER CONTAINER */}
            <div className="bg-lime-950/20 p-3 rounded border border-lime-900/40 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-lime-400 font-bold text-xs tracking-wider flex items-center gap-1.5 uppercase">
                  ⚡ 打順自動最適化 / ベストオーダー
                </span>
                <span className="text-[10px] text-gray-400 mt-1 leading-relaxed">
                  ベストオーダーは総合守備配置＋能力重視の打順を一括適用します。個別の最適化も利用できます。
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleApplyBestOrder(activeStatsTab)}
                  className="font-bold text-[11px] px-3 py-1.5 rounded shadow active:scale-95 transition-all flex items-center gap-1 cursor-pointer border bg-amber-500 hover:bg-amber-400 text-black border-amber-300"
                >
                  👑 ベストオーダー
                </button>
                <button
                  onClick={() => handleAutoOptimizeBattingOrder(activeStatsTab, "ability")}
                  className={`font-bold text-[11px] px-3 py-1.5 rounded shadow active:scale-95 transition-all flex items-center gap-1 cursor-pointer border ${
                    (activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "ability"
                      ? "bg-lime-500 hover:bg-lime-400 text-black border-lime-300 ring-2 ring-lime-400/50 scale-102"
                      : "border-lime-500/30 text-lime-400 bg-lime-950/40 hover:bg-lime-900/40"
                  }`}
                >
                  <span>{(activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "ability" ? "👑" : "⚪"}</span> 能力・適性重視
                </button>
                <button
                  onClick={() => handleAutoOptimizeBattingOrder(activeStatsTab, "longTermAvg")}
                  className={`font-bold text-[11px] px-3 py-1.5 rounded shadow active:scale-95 transition-all flex items-center gap-1 cursor-pointer border ${
                    (activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "longTermAvg"
                      ? "bg-yellow-500 hover:bg-yellow-400 text-black border-yellow-300 ring-2 ring-yellow-400/50 scale-102"
                      : "border-yellow-500/30 text-yellow-400 bg-yellow-950/40 hover:bg-yellow-900/40"
                  }`}
                >
                  <span>{(activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "longTermAvg" ? "📈" : "⚪"}</span> 通算打率順
                </button>
                <button
                  onClick={() => handleAutoOptimizeBattingOrder(activeStatsTab, "todayHits")}
                  className={`font-bold text-[11px] px-3 py-1.5 rounded shadow active:scale-95 transition-all flex items-center gap-1 cursor-pointer border ${
                    (activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "todayHits"
                      ? "bg-cyan-500 hover:bg-cyan-400 text-black border-cyan-300 ring-2 ring-cyan-400/50 scale-102"
                      : "border-cyan-500/30 text-cyan-400 bg-cyan-950/40 hover:bg-cyan-900/40"
                  }`}
                >
                  <span>{(activeStatsTab === "A" ? activeStrategyA : activeStrategyB) === "todayHits" ? "🔥" : "⚪"}</span> 今日の絶好調順
                </button>
              </div>
            </div>

            <div className="mb-4 rounded-lg border border-lime-800/70 bg-black/30 px-3 py-2 text-[11px] text-gray-200 leading-relaxed">
              <div className="font-bold text-lime-300 mb-1">野手オーダーの決め方</div>
              <ol className="list-decimal pl-4 space-y-0.5">
                <li>各行が打順です。同じ行で守備位置と選手を選びます。</li>
                <li>▲▼で打順を入れ替えます。守備位置は選手と一緒に動きます。</li>
                <li>巧打・長打・走力は、名前の横に数字で出ます。</li>
              </ol>
            </div>

            <div className="bg-gray-900/40 p-4 rounded-lg border border-lime-500/30 mt-4">
              <div className="border-l-4 border-lime-500 pl-2.5 mb-3 flex flex-col md:flex-row md:items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-bold text-lime-400">打順と守備位置</h3>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    1番から9番まで、守備位置と選手を同じ行で決めます。守備を変えると、その位置の選手と入れ替わります。
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] text-orange-300 font-extrabold whitespace-nowrap bg-orange-950/40 px-1.5 py-0.5 rounded border border-orange-850/50">🪄 スタメン自動編成:</span>
                  <button
                    onClick={() => autoAssignStartersByPolicy(activeStatsTab, "contact")}
                    className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500 hover:text-black text-orange-400 border border-orange-500/30 text-[10px] rounded font-bold cursor-pointer transition-all active:scale-95"
                    title="巧打(Contact)が一番高い選手を各ポジションに割り当てます"
                  >
                    巧打最大
                  </button>
                  <button
                    onClick={() => autoAssignStartersByPolicy(activeStatsTab, "power")}
                    className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500 hover:text-black text-orange-400 border border-orange-500/30 text-[10px] rounded font-bold cursor-pointer transition-all active:scale-95"
                    title="長打(Power)が一番高い選手を各ポジションに割り当てます"
                  >
                    長打最大
                  </button>
                  <button
                    onClick={() => autoAssignStartersByPolicy(activeStatsTab, "speed")}
                    className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500 hover:text-black text-orange-400 border border-orange-500/30 text-[10px] rounded font-bold cursor-pointer transition-all active:scale-95"
                    title="走力(Speed)が一番高い選手を各ポジションに割り当てます"
                  >
                    走力最大
                  </button>
                  <button
                    onClick={() => autoAssignStartersByPolicy(activeStatsTab, "total")}
                    className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500 hover:text-black text-orange-400 border border-orange-500/30 text-[10px] rounded font-bold cursor-pointer transition-all active:scale-95"
                    title="合計能力(Total)が一番高い選手を各ポジションに割り当てます"
                  >
                    総合最大
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] md:text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-slate-300 pointer-events-none">
                      <th className="py-2 px-1 border border-gray-700 text-center w-16">打順</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-28">守備</th>
                      <th className="py-2 px-3 border border-gray-700">選手</th>
                      <th className="py-2 px-1 border border-gray-700 text-center w-14">巧打</th>
                      <th className="py-2 px-1 border border-gray-700 text-center w-14">長打</th>
                      <th className="py-2 px-1 border border-gray-700 text-center w-14">走力</th>
                      <th className="py-2 px-1 border border-gray-700 text-center text-yellow-400 font-bold w-14">打率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const currentTeam = activeStatsTab === "A" ? teamA : teamB;
                      return currentTeam.players.slice(0, 9).map((p, idx) => {
                        const stats = p.stats || createInitialStats();
                        const isCurrentBatter = !gameOver && (activeStatsTab === "A" ? isTop && teamA.batterIndex === idx : !isTop && teamB.batterIndex === idx);
                        const posIdx = getPlayerCurrentPositionIndex(p, idx);

                        return (
                          <tr key={p.id} className={`border border-gray-700 text-white transition-colors duration-150 ${isCurrentBatter ? "bg-lime-950/30 font-semibold" : "bg-black/10 hover:bg-white/5"}`}>
                            <td className="py-1.5 px-1 border border-gray-700 text-center font-bold">
                              <div className="flex items-center justify-center gap-1">
                                <span className="text-gray-400 text-xs font-mono mr-1">{idx + 1}</span>
                                <div className="flex gap-0.5">
                                  <button
                                    onClick={() => handleSwapPlayers(activeStatsTab, idx, idx - 1)}
                                    disabled={idx === 0}
                                    className="text-[9px] w-4.5 h-4.5 flex items-center justify-center bg-gray-800 text-slate-300 rounded border border-gray-700 hover:bg-lime-500 hover:text-black hover:border-lime-500 disabled:opacity-20 disabled:hover:bg-gray-800 disabled:hover:text-slate-300 transition-colors cursor-pointer"
                                    title="打順を上げる"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    onClick={() => handleSwapPlayers(activeStatsTab, idx, idx + 1)}
                                    disabled={idx === 8}
                                    className="text-[9px] w-4.5 h-4.5 flex items-center justify-center bg-gray-800 text-slate-300 rounded border border-gray-700 hover:bg-lime-500 hover:text-black hover:border-lime-500 disabled:opacity-20 disabled:hover:bg-gray-800 disabled:hover:text-slate-300 transition-colors cursor-pointer"
                                    title="打順を下げる"
                                  >
                                    ▼
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="py-1.5 px-2 border border-gray-700">
                              <select
                                value={posIdx}
                                onChange={(e) => handleAssignPlayerToPosition(activeStatsTab, Number(e.target.value), p.id)}
                                aria-label={`${idx + 1}番の守備位置`}
                                className="bg-gray-905 border border-gray-600 text-orange-300 rounded px-1 py-1 text-xs font-bold w-full cursor-pointer focus:outline-none focus:border-orange-500"
                              >
                                {FIELD_DEFENSE_ORDER.filter((opt) => opt === posIdx || canPlayerPlayPosition(p, opt)).map((opt) => (
                                  <option key={opt} value={opt} className="bg-gray-900 text-white">
                                    {getDefenseNumberLabel(opt)} {getDefenseShortLabel(opt)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-3 border border-gray-700 font-bold">
                              <div className="flex items-center justify-between gap-1.5">
                                <select
                                  value={p.id}
                                  onChange={(e) => handleAssignLineupSlot(activeStatsTab, idx, e.target.value)}
                                  aria-label={`${idx + 1}番の選手`}
                                  className="bg-gray-905 border border-gray-600 text-white rounded px-2 py-1 text-xs font-mono focus:border-lime-500 w-full cursor-pointer focus:outline-none"
                                >
                                  {currentTeam.roster
                                    .filter((rp) => isGameDayEligible(rp) && (rp.id === p.id || canPlayerPlayPosition(rp, posIdx)))
                                    .map((rp) => {
                                      const starterIdx = currentTeam.players.findIndex((sp) => sp.id === rp.id);
                                      const cond = getConditionInfo(rp.condition).short;
                                      let label = `${rp.name}（本職 ${rp.position || "野"}／巧打${rp.contact} 長打${rp.power} 走力${rp.speed}・${cond}）`;
                                      if (starterIdx !== -1 && starterIdx < 9 && starterIdx !== idx) {
                                        const currentPosOfStarter = getPlayerCurrentPositionIndex(currentTeam.players[starterIdx], starterIdx);
                                        label += ` ★${starterIdx + 1}番(${getDefenseShortLabel(currentPosOfStarter)})`;
                                      }
                                      return (
                                        <option key={rp.id} value={rp.id} className="bg-gray-900 text-white font-mono">
                                          {label}
                                        </option>
                                      );
                                    })}
                                </select>
                                <ConditionBadge player={p} compact />
                                {isCurrentBatter && <span className="bg-lime-500 text-black text-[8px] px-1.5 py-0.5 rounded font-black blink tracking-tighter shrink-0">NEXT UP</span>}
                              </div>
                            </td>
                            <td className="py-1.5 px-1 border border-gray-700 text-center font-mono">
                              <span className="font-bold">{renderColoredRank(getStatusRank(p.contact))}</span>
                              <span className="text-white ml-0.5">{p.contact}</span>
                            </td>
                            <td className="py-1.5 px-1 border border-gray-700 text-center font-mono">
                              <span className="font-bold">{renderColoredRank(getStatusRank(p.power))}</span>
                              <span className="text-white ml-0.5">{p.power}</span>
                            </td>
                            <td className="py-1.5 px-1 border border-gray-700 text-center font-mono">
                              <span className="font-bold">{renderColoredRank(getStatusRank(p.speed))}</span>
                              <span className="text-white ml-0.5">{p.speed}</span>
                            </td>
                            <td className="py-1.5 px-1 border border-gray-700 text-center text-yellow-400 font-bold font-mono">
                              {getBattingAvg(stats.hits, stats.atBats)}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 野手の起用設定 */}

            {(() => {
              const currentTeam = activeStatsTab === "A" ? teamA : teamB;
              const lineupIds = new Set(currentTeam.players.slice(0, 9).map((p) => p.id));
              const fielders = currentTeam.roster
                .filter((p) => (p.rosterStatus || "二軍") === "一軍" && !(p.isPitcher || p.position === "投"))
                .sort((a, b) => Number(lineupIds.has(b.id)) - Number(lineupIds.has(a.id)));
              return (
                <div className="mt-6 bg-gray-900/40 p-4 rounded-lg border border-sky-700/40">
                  <div className="border-l-4 border-sky-500 pl-2.5 mb-3">
                    <div className="text-sky-300 font-bold text-sm">◆ 野手の起用設定</div>
                    <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">
                      試合前のスタメン自動入れ替え（不調時入れ替え・調子次第・対左／対右専用）と、CPUの代打・代走、手動チームへのおすすめ交代がこの設定に従います。入れ替わった内容は試合前の「本日のお知らせ」に出ます。
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {fielders.map((p) => {
                      const usage = p.fielderUsage ?? "condition";
                      return (
                        <div key={p.id} className="flex items-center gap-2 p-1.5 rounded border border-gray-700 bg-gray-950/60 text-xs">
                          <span className="text-lime-300 font-bold w-9 shrink-0">#{formatJerseyDisplay(p.jerseyNumber)}</span>
                          <span className="font-bold text-white truncate min-w-[5rem]">{p.name}</span>
                          <span className="text-[10px] text-gray-400 shrink-0">{getFullPositionName(p.position || "野")}・{p.bats || "右"}打</span>
                          <FielderAbilityValues player={p} />
                          <ConditionBadge player={p} compact />
                          {lineupIds.has(p.id) && <span className="px-1 rounded text-[9px] font-bold bg-lime-800 text-lime-100 shrink-0">スタメン</span>}
                          <select
                            value={usage}
                            onChange={(e) => handleSetUsage(activeStatsTab, p.id, { fielderUsage: e.target.value as FielderUsage })}
                            title={FIELDER_USAGES.find((o) => o.value === usage)?.desc}
                            aria-label={`${p.name}の起用`}
                            className="ml-auto bg-gray-950 border border-sky-700 rounded px-1 py-0.5 text-[10px] font-bold text-sky-200 shrink-0"
                          >
                            {FIELDER_USAGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            </div>
          ) : activeTeamSubTab === "order-pitchers" ? (
            /* ⚾ オーダー設定 (投手) — パワプロ風ペナント配置 */
            <div className="bg-black/60 p-4 rounded border-2 border-gray-800 w-full shadow-lg">
              <div className="flex justify-between items-center border-b-2 border-gray-700 pb-3 mb-4 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold text-sm italic">⚾ オーダー設定（投手）</span>
                  <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                    <button
                      onClick={() => setActiveStatsTab("A")}
                      className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "A" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                    >
                      {teamA.name}
                    </button>
                    <button
                      onClick={() => setActiveStatsTab("B")}
                      className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "B" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                    >
                      {teamB.name}
                    </button>
                  </div>
                </div>
                      <button
                  type="button"
                  onClick={() => handleAutoBenchOut(activeStatsTab)}
                  className="px-2.5 py-1 text-[10px] font-bold rounded bg-zinc-700 hover:bg-zinc-600 text-white border border-zinc-500"
                >
                  先発休みでベンチ外を自動設定
                      </button>
              </div>

              {(() => {
                const currentTeam = activeStatsTab === "A" ? teamA : teamB;
                const todayStarter = currentTeam.players[9];
                const firstPitchers = currentTeam.roster.filter(
                  (p) => (p.rosterStatus || "二軍") === "一軍" && (p.isPitcher || p.position === "投"),
                );
                const sortInRole = (role: string) =>
                  firstPitchers
                    .filter((p) => (p.pitcherRole || "中継ぎ") === role)
                    .sort((a, b) => {
                      if (role === "先発") {
                return (
                          currentTeam.roster.findIndex((x) => x.id === a.id) -
                          currentTeam.roster.findIndex((x) => x.id === b.id)
                        );
                      }
                      return getPitchingAbilityScore(b) - getPitchingAbilityScore(a);
                    });

                const rotation = sortInRole("先発");
                const relievers = [
                  ...sortInRole("中継ぎ"),
                  ...sortInRole("セットアッパー"),
                ].sort((a, b) => getPitchingAbilityScore(b) - getPitchingAbilityScore(a));
                const closers = sortInRole("抑え");

                const renderPitcherCard = (p: Player, opts?: { rotationNo?: number; showReorder?: boolean }) => {
                  const isToday = todayStarter?.id === p.id;
                  const stam = getPitcherStaminaInfo(p);
                            return (
                    <div
                      key={p.id}
                      className={`flex flex-wrap items-center gap-2 p-2 rounded border text-xs ${
                        p.isBenchOut
                          ? "bg-zinc-900/80 border-zinc-600 opacity-80"
                          : isToday
                            ? "bg-cyan-950/40 border-cyan-600"
                            : "bg-gray-900/60 border-gray-700"
                      }`}
                    >
                      {opts?.rotationNo != null && (
                        <span className="w-6 h-6 flex items-center justify-center rounded-full bg-cyan-900 text-cyan-200 font-black text-[11px] shrink-0">
                          {opts.rotationNo}
                        </span>
                      )}
                      <span className="text-lime-300 font-bold w-8 shrink-0">#{formatJerseyDisplay(p.jerseyNumber)}</span>
                      <span className="font-bold text-white min-w-[5.5rem] truncate">{p.name}</span>
                      <RegistrationBadges player={p} />
                      <ConditionBadge player={p} compact />
                        {(() => {
                        const rest = getRestIntervalInfo(p);
                        if (!rest) return null;
                            return (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] border ${rest.className}`} title={rest.hint}>
                            {rest.label}
                          </span>
                        );
                      })()}
                      {p.isBenchOut && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-zinc-700 text-zinc-200">ベンチ外</span>
                      )}
                      {isToday && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-700 text-white">本日先発</span>
                      )}
                      <PitcherAbilityValues player={p} />
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${stam.color}`}>{stam.label}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950 text-cyan-200 border border-cyan-800">
                        {displayPitcherRole(p.pitcherRole)}
                      </span>
                      {p.pitcherRole === "先発" ? (
                        <>
                                  <select
                            value={getStarterUsage(p)}
                            onChange={(e) => handleSetUsage(activeStatsTab, p.id, { starterUsage: e.target.value as StarterUsage })}
                            title={STARTER_USAGES.find((o) => o.value === getStarterUsage(p))?.desc}
                            aria-label={`${p.name}の起用`}
                            className="bg-gray-950 border border-amber-700 rounded px-1 py-0.5 text-[10px] font-bold text-amber-200"
                          >
                            {STARTER_USAGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                  </select>
                          <span className="text-[10px] text-gray-400" title="完投／先発登板">
                            完投 {p.stats?.pitchCompleteGames ?? 0}/{p.stats?.pitchStarts ?? 0}
                          </span>
                          {isCompleteGameType(p) && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-800 text-amber-100" title="完投5以上・完投率20%以上">完投型</span>
                          )}
                                  </>
                                ) : (
                        <select
                          value={getRelieverUsage(p)}
                          onChange={(e) => handleSetUsage(activeStatsTab, p.id, { relieverUsage: e.target.value as RelieverUsage })}
                          title={RELIEVER_USAGES.find((o) => o.value === getRelieverUsage(p))?.desc}
                          aria-label={`${p.name}の起用`}
                          className="bg-gray-950 border border-teal-700 rounded px-1 py-0.5 text-[10px] font-bold text-teal-200"
                        >
                          {RELIEVER_USAGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      )}
                                    <button
                        type="button"
                        onClick={() => handleToggleBenchOut(activeStatsTab, p.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.isBenchOut ? "bg-lime-800 text-lime-100" : "bg-zinc-700 text-zinc-100"
                        }`}
                      >
                        {p.isBenchOut ? "出場可" : "ベンチ外"}
                      </button>
                      {p.pitcherRole === "先発" && (
                        <button
                          type="button"
                          onClick={() => handleAssignStarter(activeStatsTab, 9, p.id)}
                          disabled={isToday || starterChangeLocked}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-800 hover:bg-cyan-700 text-white disabled:opacity-40"
                        >
                          {isToday ? "本日の先発" : "この投手を先発に"}
                                    </button>
                                  )}
                      {opts?.showReorder && (
                        <div className="flex gap-0.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => handleReorderStarterRotation(activeStatsTab, p.id, -1)}
                            className="w-5 h-5 text-[9px] bg-gray-800 rounded border border-gray-600 text-gray-300"
                            title="ローテを上げる"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorderStarterRotation(activeStatsTab, p.id, 1)}
                            className="w-5 h-5 text-[9px] bg-gray-800 rounded border border-gray-600 text-gray-300"
                            title="ローテを下げる"
                          >
                            ▼
                          </button>
                  </div>
                      )}
                </div>
                  );
                };

                            return (
                  <div className="flex flex-col gap-4">
                    {renderTodayStarterPicker(activeStatsTab)}

                    <div className="bg-gray-900/50 border border-gray-700 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-cyan-400 font-bold text-xs">◆ 先発ローテーション（{rotation.length}名）</div>
                        <span className="text-[10px] text-gray-500">▲▼で登板順を変更</span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {rotation.length === 0 && <div className="text-gray-500 text-center py-3 text-xs">先発がいません</div>}
                        {rotation.map((p, i) => renderPitcherCard(p, { rotationNo: i + 1, showReorder: true }))}
                </div>
              </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="bg-gray-900/50 border border-teal-900/40 rounded-lg p-3">
                        <div className="text-teal-400 font-bold text-xs mb-2">◆ 中継ぎ（{relievers.length}名）</div>
                        <div className="flex flex-col gap-1.5 max-h-[40vh] overflow-y-auto">
                          {relievers.length === 0 && <div className="text-gray-500 text-center py-2 text-[10px]">なし</div>}
                          {relievers.map((p) => renderPitcherCard(p))}
                </div>
              </div>
                      <div className="bg-gray-900/50 border border-rose-900/40 rounded-lg p-3">
                        <div className="text-rose-400 font-bold text-xs mb-2">◆ 抑え（{closers.length}名）</div>
                        <div className="flex flex-col gap-1.5 max-h-[40vh] overflow-y-auto">
                          {closers.length === 0 && <div className="text-gray-500 text-center py-2 text-[10px]">なし</div>}
                          {closers.map((p) => renderPitcherCard(p))}
                        </div>
                      </div>
                    </div>

                    <div className="text-[10px] text-gray-400 leading-relaxed p-2.5 bg-black/30 rounded border border-gray-800">
                      役割（先発／中継ぎ／抑え）は生成時に固定です。本日の先発は画面上部のボタンで選びます。ベンチ外（投手のみ・最大6名）とローテ順は別に調整できます。
                      <br />
                      <span className="text-amber-200">起用</span>の欄で、先発は降板のさせ方（{STARTER_USAGES.map((o) => o.label).join("・")}）、
                      中継ぎ・抑えは登板する場面（{RELIEVER_USAGES.map((o) => o.label).join("・")}）を選べます。CPUの采配と、手動チームへのおすすめ交代がこの設定に従います（項目にカーソルを合わせると説明が出ます）。
                    </div>
                  </div>
                );
                        })()}
                  </div>
          ) : activeTeamSubTab === "coaches" ? (
            /* 👔 コーチ陣 */
            (() => {
              const sym = activeStatsTab;
              const team = sym === "A" ? teamA : teamB;
              const staff = coaches[sym];
              const mods = coachMods[sym];
              const scorer = staff.find((c) => c.role === "scorer");
              const canReveal = (scorer?.ability ?? 0) >= SCORER_REVEAL_ABILITY;
              const pct = (m: number) => `${m >= 1 ? "+" : ""}${Math.round((m - 1) * 100)}%`;
              const prospects = team.roster
                .map((p) => ({ p, pot: getGrowthPotential(p) }))
                .sort((a, b) => b.pot - a.pot)
                .slice(0, 8);
              const effects = [
                { label: "打撃", value: pct(mods.battingMult) },
                { label: "投球", value: pct(mods.pitchingMult) },
                { label: "制球（バッテリー）", value: pct(mods.controlMult) },
                { label: "走力", value: pct(mods.runningMult) },
                { label: "エラー率", value: pct(mods.errorMult) },
                { label: "相手分析", value: pct(mods.scoutingMult) },
              ];
              return (
                <div className="bg-black/60 p-4 rounded border-2 border-gray-800 w-full shadow-lg flex flex-col gap-3">
                  <div className="flex items-center gap-3 flex-wrap border-b-2 border-gray-700 pb-3">
                    <span className="text-white font-bold text-sm italic">👔 コーチ陣</span>
                    <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                      {(["A", "B"] as const).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setActiveStatsTab(slot)}
                          className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === slot ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                        >
                          {slot === "A" ? teamA.name : teamB.name}
                        </button>
                      ))}
                </div>
                    <span className="text-[11px] text-gray-400 font-sans">
                      試合中はコーチの能力に応じたボーナスが付き、日付が進むと成長期・全盛期の選手は能力が伸び、衰退期の選手は能力が下がります。成長期・全盛期の1年の上昇合計は平均25前後です。早熟・標準・晩成・持続で期の年齢が違います。各役職の入れ替え・選手から就任は合わせて{COACH_PERSONNEL_LIMIT}回までです。
                    </span>
              </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-sans">
                    <span className="text-gray-400 mr-1">試合中の効果：</span>
                    {effects.map((e) => (
                      <span key={e.label} className="px-2 py-0.5 rounded border border-gray-700 bg-gray-900 text-gray-200">
                        {e.label} <span className={`font-bold ${e.value.startsWith("+") === (e.label !== "エラー率") ? "text-lime-300" : "text-red-300"}`}>{e.value}</span>
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-col divide-y divide-gray-800 border border-gray-800 rounded">
                    {COACH_ROLES.map(({ role, label, effect }) => {
                      const c = staff.find((x) => x.role === role);
                      if (!c) return null;
                      const canPersonnel = canChangeCoachPersonnel(c);
                        return (
                        <div key={role} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className="w-28 shrink-0 font-bold text-amber-200">{label}</span>
                            <button
                              type="button"
                              onClick={() => setCoachJerseyPicker({ teamSym: sym, coachId: c.id, error: null })}
                              title="背番号を表から選ぶ（70〜99）"
                              className="w-12 shrink-0 bg-gray-950 border border-gray-600 rounded px-1 py-0.5 text-center font-bold text-lime-300 hover:border-lime-500 cursor-pointer"
                            >
                              #{c.jerseyNumber}
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenameTarget({ teamSym: sym, playerId: c.id, coachId: c.id, draft: c.name, error: null })}
                              title="名前を変更する"
                              className="font-bold text-white hover:text-lime-300 hover:underline cursor-pointer"
                            >
                              {c.name} <span className="text-[10px] text-gray-500" aria-hidden>✎</span>
                            </button>
                            {c.formerPlayer && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-950 border border-indigo-700 text-indigo-200">
                                元{c.formerPlayer.isPitcher ? "投手" : getFullPositionName(c.formerPlayer.position)}
                              </span>
                            )}
                            {!canPersonnel && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-gray-800 border border-gray-600 text-gray-300" title="この役職の入れ替え・選手から就任は使い切りです">
                                人事済
                              </span>
                            )}
                            <span className="text-gray-300">
                              {role === "scorer" || role === "scout" ? "分析力" : "指導力"} <span className="font-bold">{renderColoredRank(getStatusRank(c.ability))}</span>({c.ability})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleReplaceCoach(sym, role)}
                              disabled={!canPersonnel}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                canPersonnel
                                  ? "bg-gray-700 hover:bg-gray-600 text-white cursor-pointer"
                                  : "bg-gray-900 text-gray-600 cursor-not-allowed"
                              }`}
                              title={canPersonnel ? "解任して新しいコーチを迎える（各役職1回まで）" : "この役職の人事は使い切りです"}
                            >
                              入れ替え
                            </button>
                            <button
                              type="button"
                              onClick={() => setAppointRole({ teamSym: sym, role, error: null })}
                              disabled={!canPersonnel}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                canPersonnel
                                  ? "bg-indigo-800 hover:bg-indigo-700 text-white cursor-pointer"
                                  : "bg-gray-900 text-gray-600 cursor-not-allowed"
                              }`}
                              title={canPersonnel ? "選手を引退させて就任させる（各役職1回まで／全盛期の能力で決まる）" : "この役職の人事は使い切りです"}
                            >
                              選手から就任
                            </button>
                          </div>
                          <div className="w-full text-[11px] text-gray-400 font-sans pl-0 sm:pl-[7.5rem]">{effect}</div>
                        </div>
                      );
                    })}
                </div>

                  <div className="border border-gray-800 rounded p-3 flex flex-col gap-2">
                    <div className="text-xs font-bold text-amber-200">
                      🔍 スコアラーの自チーム分析：伸びしろの大きい選手
              </div>
                    {canReveal ? (
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {prospects.map(({ p, pot }) => (
                          <span key={p.id} className="px-2 py-0.5 rounded border border-gray-700 bg-gray-900 text-gray-200">
                            #{formatJerseyDisplay(p.jerseyNumber)} {p.name}（{p.rosterStatus || "二軍"}）伸びしろ <span className="font-bold">{renderColoredRank(getStatusRank(pot))}</span>
                          </span>
                        ))}
            </div>
                    ) : (
                      <div className="text-[11px] text-gray-400 font-sans">
                        スコアラーの分析力が{SCORER_REVEAL_ABILITY}以上になると、選手の伸びしろがわかります（いまは {scorer?.ability ?? 0}）。
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : activeTeamSubTab === "roster-management" ? (
            /* 🏢 支配下・一軍登録 */
            <div className="bg-black/60 p-4 rounded border-2 border-gray-800 w-full shadow-lg">
              <div className="flex justify-between items-center border-b-2 border-gray-700 pb-3 mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold text-sm italic">🏢 支配下・一軍登録管理</span>
                  <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                    <button
                      type="button"
                      onClick={() => setActiveStatsTab("A")}
                      className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "A" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                    >
                      {teamA.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveStatsTab("B")}
                      className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "B" ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                    >
                      {teamB.name}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRebalanceFirstTeam(activeStatsTab)}
                  className="px-2.5 py-1 text-[10px] font-bold rounded bg-cyan-900 hover:bg-cyan-800 text-cyan-100 border border-cyan-700"
                  title={`投手${FIRST_TEAM_PITCHER_SLOTS}・野手15の最適一軍（計${FIRST_TEAM_TOTAL_SLOTS}）に再編成`}
                >
                  一軍を最適構成に再編成
                </button>
              </div>
              
              {(() => {
                const team = activeStatsTab === "A" ? teamA : teamB;
                const sortByJersey = (list: Player[]) =>
                  [...list].sort((a, b) => jerseySortKey(a.jerseyNumber) - jerseySortKey(b.jerseyNumber));
                const rosterFirst = sortByJersey(team.roster.filter(p => p.rosterStatus === "一軍"));
                const rosterSecond = sortByJersey(team.roster.filter(p => p.rosterStatus === "二軍"));
                const rosterDev = sortByJersey(team.roster.filter(p => p.rosterStatus === "育成"));
                const totalFirstSecond = rosterFirst.length + rosterSecond.length;
                const benchOutTarget = getBenchOutTargetCount(rosterFirst.length);
                const benchOutNow = countBenchOut(team.roster);
                const activeToday = rosterFirst.length - benchOutNow;
                const firstPitchers = rosterFirst.filter(p => p.isPitcher || p.position === "投");
                const firstFielders = rosterFirst.filter(p => !p.isPitcher && p.position !== "投");
                const spCount = firstPitchers.filter(p => p.pitcherRole === "先発").length;
                const bullpenCount = firstPitchers.length - spCount;
                const catchers = firstFielders.filter(p => p.position === "捕").length;
                const infield = firstFielders.filter(p => ["一", "二", "三", "遊"].includes(p.position || "")).length;
                const outfield = firstFielders.filter(p => p.position === "外").length;
                const utility = firstFielders.filter(p => p.position === "複").length;
                const benchOutList = rosterFirst.filter(p => p.isBenchOut);

                const renderPlayerRow = (p: Player, currentStatus: "一軍"|"二軍"|"育成") => {
                  const jerseyErr = jerseyEditError?.playerId === p.id ? jerseyEditError.message : null;
                  const displayJersey = formatJerseyDisplay(p.jerseyNumber) === "—" ? "" : formatJerseyDisplay(p.jerseyNumber);
                  const isActiveStarter = team.players.some(sp => sp.id === p.id);
                  const utilEligible = p.position === "複" ? getUtilityEligible(p) : [];
                  return (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={() => setDragRosterPlayerId(p.id)}
                    onDragEnd={() => setDragRosterPlayerId(null)}
                    className={`p-2 rounded mb-1.5 text-xs text-white flex flex-col gap-1.5 cursor-grab active:cursor-grabbing ${
                      p.isBenchOut ? "bg-zinc-900/90 border border-zinc-600" : "bg-gray-800 border border-transparent"
                    } ${dragRosterPlayerId === p.id ? "opacity-60 ring-1 ring-lime-400" : ""}`}
                    title="ドラッグして一軍／二軍／育成へ移動できます"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-gray-500 text-[10px] shrink-0" aria-hidden>⠿</span>
                        <button
                          type="button"
                          onClick={() => {
                            setJerseyEditError(null);
                            setJerseySwapValue(null);
                            setJerseyPicker({ teamSym: activeStatsTab, playerId: p.id });
                          }}
                          title={`背番号を表から選ぶ（${currentStatus === "育成" ? "育成は100〜199" : "支配下は00・0〜99"}）`}
                          className={`w-12 shrink-0 bg-gray-950 border rounded px-1 py-0.5 text-center font-bold cursor-pointer hover:border-lime-500 ${
                            jerseyErr ? "border-red-500 text-red-400" : "border-gray-600 text-lime-300"
                          }`}
                        >
                          #{displayJersey || "—"}
                        </button>
                        <span className={`px-1.5 py-0.5 rounded font-bold shrink-0 ${p.isPitcher ? "bg-blue-900 text-blue-200" : "bg-green-900 text-green-200"}`}>
                          {p.isPitcher ? displayPitcherRole(p.pitcherRole) : getFullPositionName(p.position || "野")}
                        </span>
                        <ConditionBadge player={p} compact />
                        {p.isBenchOut && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 bg-zinc-700 text-zinc-200 border border-zinc-500">
                            ベンチ外
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setRenameTarget({ teamSym: activeStatsTab, playerId: p.id, draft: p.name, error: null })}
                          className="font-bold truncate min-w-[4.5rem] text-left hover:text-lime-300 hover:underline cursor-pointer"
                          title="名前を変更する"
                        >
                          {p.name} <span className="text-[10px] text-gray-500" aria-hidden>✎</span>
                        </button>
                        <RegistrationBadges player={p} />
                    </div>
                      <div className="flex gap-1 shrink-0 flex-wrap justify-end items-center">
                        {currentStatus === "一軍" && (p.isPitcher || p.position === "投" || (countsAsForeign(p) && !isActiveStarter)) && (
                          <button
                            type="button"
                            onClick={() => handleToggleBenchOut(activeStatsTab, p.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              p.isBenchOut
                                ? "bg-lime-800 hover:bg-lime-700 text-lime-100"
                                : "bg-zinc-700 hover:bg-zinc-600 text-zinc-100"
                            }`}
                            title={isActiveStarter ? "スタメンはベンチ外にできません" : "本日のベンチ外を切替（投手、外国人枠調整の外国人野手）"}
                          >
                            {p.isBenchOut ? "出場可へ" : "ベンチ外"}
                          </button>
                        )}
                      {currentStatus === "二軍" && <button onClick={() => handleMoveRosterStatus(activeStatsTab, p.id, "一軍")} className="bg-lime-700 hover:bg-lime-600 px-2 py-0.5 rounded text-[10px]">一軍へ</button>}
                      {currentStatus !== "二軍" && (
                        <button
                          onClick={() => handleMoveRosterStatus(activeStatsTab, p.id, "二軍")}
                          className="bg-gray-600 hover:bg-gray-500 px-2 py-0.5 rounded text-[10px]"
                          title={currentStatus === "育成" ? "支配下登録して二軍へ（一軍に上げるにはまず支配下登録が必要）" : undefined}
                        >
                          {currentStatus === "育成" ? "支配下登録（二軍へ）" : "二軍へ"}
                        </button>
                      )}
                      {currentStatus !== "育成" && <button onClick={() => handleMoveRosterStatus(activeStatsTab, p.id, "育成")} className="bg-orange-800 hover:bg-orange-700 px-2 py-0.5 rounded text-[10px]">育成へ</button>}
                    </div>
                    </div>
                    {jerseyErr && (
                      <div className="text-red-400 text-[10px] leading-tight pl-0.5 font-bold">
                        {jerseyErr}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-gray-300 font-mono pl-0.5">
                      {p.isPitcher || p.position === "投" ? (
                        <>
                          <span>球速 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.pitchVelo ?? 50))}</span><span className="text-gray-500">({p.pitchVelo ?? 50})</span></span>
                          <span>制球 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.pitchControl ?? 50))}</span><span className="text-gray-500">({p.pitchControl ?? 50})</span></span>
                          <span>変化 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.pitchMovement ?? 50))}</span><span className="text-gray-500">({p.pitchMovement ?? 50})</span></span>
                          <span>スタ <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.pitchStamina ?? 50))}</span><span className="text-gray-500">({p.pitchStamina ?? 50})</span></span>
                        </>
                      ) : (
                        <>
                          <span>巧打 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.contact))}</span><span className="text-gray-500">({p.contact})</span></span>
                          <span>長打 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.power))}</span><span className="text-gray-500">({p.power})</span></span>
                          <span>走力 <span className="text-white font-bold">{renderColoredRank(getStatusRank(p.speed))}</span><span className="text-gray-500">({p.speed})</span></span>
                        </>
                      )}
                      <span className="text-gray-500">{p.throws || "右"}投{p.bats || "右"}打</span>
                      <span className="text-amber-200/90" title={getPeakSpanLabel(getGrowthType(p))}>{formatPlayerProfile(p)}</span>
                    </div>
                    {p.position === "複" && (
                      <div className="flex flex-wrap items-center gap-1 pl-0.5 pt-0.5">
                        <span className="text-[9px] text-amber-400 font-bold shrink-0">守備適性（自動）:</span>
                        {utilEligible.length >= UTILITY_ELIGIBLE_OPTIONS.length ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-fuchsia-800 text-fuchsia-100 border border-fuchsia-500">
                            全ポジション可
                          </span>
                        ) : (
                          utilEligible.map((opt) => (
                            <span
                              key={opt}
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-700/80 text-amber-100 border border-amber-500"
                            >
                              {getFullPositionName(opt)}
                            </span>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
                };

                const starterIdSet = new Set(team.players.map((p) => p.id));
                const firstStarters = rosterFirst.filter((p) => starterIdSet.has(p.id));
                const firstBench = rosterFirst.filter((p) => !starterIdSet.has(p.id));

                const groupPlayers = (list: Player[]) => ({
                  pitcher: sortByJersey(list.filter((p) => classifyRosterGroup(p) === "pitcher")),
                  catcher: sortByJersey(list.filter((p) => classifyRosterGroup(p) === "catcher")),
                  infield: sortByJersey(list.filter((p) => classifyRosterGroup(p) === "infield")),
                  outfield: sortByJersey(list.filter((p) => classifyRosterGroup(p) === "outfield")),
                  utility: sortByJersey(list.filter((p) => classifyRosterGroup(p) === "utility")),
                });

                const renderGroupedList = (list: Player[], status: "一軍"|"二軍"|"育成", opts?: { filterable?: boolean }) => {
                  const g = groupPlayers(list);
                  const sections: { key: keyof typeof g; label: string; color: string; filter: typeof rosterBenchFilter }[] = [
                    { key: "pitcher", label: "投手", color: "text-cyan-400", filter: "pitcher" },
                    { key: "catcher", label: "捕手", color: "text-orange-400", filter: "catcher" },
                    { key: "infield", label: "内野手", color: "text-amber-400", filter: "infield" },
                    { key: "outfield", label: "外野手", color: "text-lime-400", filter: "outfield" },
                    { key: "utility", label: "ユーティリティ", color: "text-fuchsia-400", filter: "utility" },
                  ];
                  const visible = opts?.filterable
                    ? sections.filter((sec) => rosterBenchFilter === "all" || rosterBenchFilter === sec.filter)
                    : sections;
                return (
                    <div className="space-y-2">
                      {opts?.filterable && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {([
                            ["all", "すべて"],
                            ["pitcher", "投手"],
                            ["catcher", "捕手"],
                            ["infield", "内野手"],
                            ["outfield", "外野手"],
                            ["utility", "複"],
                          ] as const).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setRosterBenchFilter(key)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                rosterBenchFilter === key
                                  ? "bg-amber-600 text-white border-amber-400"
                                  : "bg-gray-900 text-gray-400 border-gray-700 hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                      {visible.map((sec) => (
                        <div key={sec.key}>
                          <div className={`text-[10px] font-bold ${sec.color} mb-1`}>
                            {sec.label}（{g[sec.key].length}）
                          </div>
                          {g[sec.key].length === 0 ? (
                            <div className="text-[10px] text-gray-600 mb-2 pl-1">—</div>
                          ) : (
                            g[sec.key].map((p) => renderPlayerRow(p, status))
                          )}
                        </div>
                      ))}
                    </div>
                  );
                };

                const dropZoneProps = (target: "一軍"|"二軍"|"育成") => ({
                  onDragOver: (e: React.DragEvent) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  },
                  onDrop: (e: React.DragEvent) => {
                    e.preventDefault();
                    if (dragRosterPlayerId) {
                      handleMoveRosterStatus(activeStatsTab, dragRosterPlayerId, target);
                      setDragRosterPlayerId(null);
                    }
                  },
                });

                return (
                  <div className="flex flex-col gap-3">
                    <div className="bg-gray-950/70 border border-cyan-900/50 rounded p-3 text-[11px] text-gray-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-cyan-300 text-xs">本日の出場枠（一軍{rosterFirst.length}名 → 出場{activeToday} / ベンチ外{benchOutNow}・上限{benchOutTarget}）</div>
                        <button
                          type="button"
                          onClick={() => handleAutoBenchOut(activeStatsTab)}
                          className="px-2.5 py-1 rounded text-[10px] font-bold bg-cyan-800 hover:bg-cyan-700 text-white border border-cyan-600"
                        >
                          先発休みで自動設定
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                        <div className="bg-black/40 rounded p-2 border border-gray-800">
                          <div className="text-cyan-400 font-bold">投手 {firstPitchers.length}（目安14〜16）</div>
                          <div>先発 {spCount} / ブルペン {bullpenCount}</div>
                        </div>
                        <div className="bg-black/40 rounded p-2 border border-gray-800">
                          <div className="text-lime-400 font-bold">野手 {firstFielders.length}（目安15）</div>
                          <div>捕{catchers} 内{infield} 外{outfield} 複{utility}</div>
                        </div>
                        {(() => {
                          const fFirst = summarizeForeign(rosterFirst);
                          const fBench = summarizeForeign(rosterFirst.filter((p) => !p.isBenchOut));
                          const firstErr = fFirst.total > FOREIGN_FIRST_TEAM_MAX || (fFirst.total >= 4 && (fFirst.pitchers === 0 || fFirst.fielders === 0));
                          const benchErr = !!validateForeignBench(rosterFirst.filter((p) => !p.isBenchOut));
                          return (
                            <div className="bg-black/40 rounded p-2 border border-orange-900/70 col-span-2 sm:col-span-4">
                              <div className="text-orange-300 font-bold">外国人枠</div>
                              <div>
                                一軍登録 <span className={firstErr ? "text-red-400 font-bold" : "text-white font-bold"}>{fFirst.total}</span> / {FOREIGN_FIRST_TEAM_MAX}（投{fFirst.pitchers}・野{fFirst.fielders}）
                                {" ／ "}ベンチ入り <span className={benchErr ? "text-red-400 font-bold" : "text-white font-bold"}>{fBench.total}</span> / {FOREIGN_BENCH_MAX}（投{fBench.pitchers}・野{fBench.fielders}）
                              </div>
                              <div className="text-gray-500">4名以上は投手・野手の両方が必要。ベンチ入りの超過分は外国人をベンチ外に（試合開始時に自動調整）。外(FA)は日本人扱い。</div>
                            </div>
                          );
                        })()}
                        <div className="bg-black/40 rounded p-2 border border-gray-800 col-span-2">
                          <div className="text-zinc-300 font-bold mb-0.5">ベンチ外（試合に出られない）</div>
                          {benchOutList.length === 0 ? (
                            <span className="text-gray-500">未設定 — 「先発休みで自動設定」を推奨</span>
                          ) : (
                            <span className="text-zinc-200">
                              {benchOutList.map((p) => `#${formatJerseyDisplay(p.jerseyNumber)} ${p.name}`).join(" / ")}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-[10px] text-gray-400 leading-relaxed">
                        移動は「ボタン」または「カードのドラッグ＆ドロップ」で一軍／二軍／育成を切り替えられます。控えは投手／捕手／内野／外野で切り替え表示できます。試合中に負傷した選手は試合後に故障者リスト（二軍）へ入ります。
                      </p>
                    </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div
                      className="bg-gray-900/50 p-2 rounded border border-lime-800/60 flex flex-col"
                      {...dropZoneProps("一軍")}
                    >
                      <div className="flex justify-between items-end mb-2 border-b border-gray-700 pb-1 shrink-0">
                        <span className="font-bold text-lime-400">一軍登録</span>
                        <span className="text-xs text-gray-400"><span className={rosterFirst.length > FIRST_TEAM_MAX_SLOTS ? "text-red-500" : "text-white"}>{rosterFirst.length}</span> / {FIRST_TEAM_MAX_SLOTS}（目安{FIRST_TEAM_TOTAL_SLOTS}・出場{activeToday}）</span>
                      </div>
                      <div className="overflow-y-auto pr-1 custom-scrollbar flex-1 space-y-3" style={{ maxHeight: "60vh" }}>
                        <div>
                          <div className="text-[10px] font-bold text-lime-300 mb-1 border-b border-lime-900/50 pb-0.5">本日スタメン（{firstStarters.length}）</div>
                          {firstStarters.length === 0 ? (
                            <div className="text-gray-500 text-center py-2 text-[10px]">未設定</div>
                          ) : (
                            firstStarters
                              .slice()
                              .sort((a, b) => {
                                const ia = team.players.findIndex((x) => x.id === a.id);
                                const ib = team.players.findIndex((x) => x.id === b.id);
                                return ia - ib;
                              })
                              .map((p) => renderPlayerRow(p, "一軍"))
                          )}
                      </div>
                        <div>
                          <div className="text-[10px] font-bold text-amber-300 mb-1 border-b border-amber-900/50 pb-0.5">控え選手（番号順ではなくポジション別）</div>
                          {firstBench.length === 0 ? (
                            <div className="text-gray-500 text-center py-2 text-[10px]">控えがいません</div>
                          ) : (
                            renderGroupedList(firstBench, "一軍", { filterable: true })
                          )}
                    </div>
                      </div>
                    </div>
                    <div
                      className="bg-gray-900/50 p-2 rounded border border-gray-700 flex flex-col"
                      {...dropZoneProps("二軍")}
                    >
                      <div className="flex justify-between items-end mb-2 border-b border-gray-700 pb-1 shrink-0">
                        <span className="font-bold text-gray-300">二軍</span>
                        <span className="text-xs text-gray-400">支配下: <span className={totalFirstSecond > 70 ? "text-red-500" : "text-white"}>{totalFirstSecond}</span> / 70</span>
                      </div>
                      <div className="overflow-y-auto pr-1 custom-scrollbar flex-1" style={{ maxHeight: "60vh" }}>
                        {(() => {
                          const injuredList = rosterSecond.filter((p) => isInjured(p));
                          return injuredList.length > 0 ? (
                            <div className="mb-2 rounded border border-amber-800/70 bg-amber-950/30 p-2">
                              <div className="text-[10px] font-bold text-amber-300 mb-1">故障者リスト（{injuredList.length}）</div>
                              <div className="space-y-1">
                                {injuredList.map((p) => (
                                  <div key={p.id} className="flex items-center justify-between gap-2 text-[10px] text-amber-100">
                                    <span className="truncate">#{formatJerseyDisplay(p.jerseyNumber)} {p.name}</span>
                                    <span className="shrink-0">{p.injuryLabel || "負傷"} あと{p.injuryGamesLeft}試合</span>
                                  </div>
                                ))}
                              </div>
                              <div className="text-[9px] text-amber-200/70 mt-1">回復すると二軍で待機します。一軍へは自分で再登録します。</div>
                            </div>
                          ) : null;
                        })()}
                        {rosterSecond.length === 0 ? (
                          <div className="text-gray-500 text-center py-4">選手がいません</div>
                        ) : (
                          renderGroupedList(rosterSecond, "二軍", { filterable: true })
                        )}
                      </div>
                    </div>
                    <div
                      className="bg-gray-900/50 p-2 rounded border border-orange-900/50 flex flex-col"
                      {...dropZoneProps("育成")}
                    >
                      <div className="flex justify-between items-end mb-2 border-b border-gray-700 pb-1 shrink-0">
                        <span className="font-bold text-orange-400">育成（100番台〜）</span>
                        <span className="text-xs text-gray-400"><span className="text-white">{rosterDev.length}</span> 人</span>
                      </div>
                      <div className="overflow-y-auto pr-1 custom-scrollbar flex-1" style={{ maxHeight: "60vh" }}>
                        {rosterDev.length === 0 ? (
                          <div className="text-gray-500 text-center py-4">選手がいません</div>
                        ) : (
                          renderGroupedList(rosterDev, "育成", { filterable: true })
                        )}
                      </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : activeTeamSubTab === "stats-batters" ? (
            /* 🏆 選手能力・成績名鑑 (野手) */
            <div className="stats-encyclopedia-panel bg-black/60 p-3 rounded border-2 border-gray-800 w-full shadow-lg">
              <div className="flex justify-between items-center border-b-2 border-gray-700 pb-2 mb-2 flex-wrap gap-2 shrink-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-white font-bold text-sm italic">🏆 選手能力・成績名鑑 (野手)</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setStatsScope("season")} className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${statsScope === "season" ? "bg-lime-500 text-black" : "bg-gray-800 text-gray-300"}`}>今季</button>
                    <button type="button" onClick={() => setStatsScope("career")} className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${statsScope === "career" ? "bg-lime-500 text-black" : "bg-gray-800 text-gray-300"}`}>通算</button>
                  </div>
                  {season ? (
                    <select
                      value={displayStatsTeamId ?? ""}
                      onChange={(e) => {
                        const id = e.target.value as TeamId;
                        setCatalogTeamId(id);
                        if (id === matchAwayId) setActiveStatsTab("A");
                        else if (id === matchHomeId) setActiveStatsTab("B");
                      }}
                      className="team-tab-switch bg-gray-900 border border-cyan-700 text-cyan-100 text-xs font-bold rounded px-2 py-1 max-w-[14rem] cursor-pointer"
                    >
                      {ALL_TEAM_IDS.map((id) => (
                        <option key={id} value={id}>
                          {getTeamName(season, id)}
                          {id === season.userTeamId ? "（自）" : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                      <button
                        onClick={() => { setCatalogTeamId(null); setActiveStatsTab("A"); }}
                        className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "A" && !catalogTeamId ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                      >
                        {teamA.name}
                      </button>
                      <button
                        onClick={() => { setCatalogTeamId(null); setActiveStatsTab("B"); }}
                        className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm transition-all duration-150 ${activeStatsTab === "B" && !catalogTeamId ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                      >
                        {teamB.name}
                      </button>
                    </div>
                  )}
                  {!displayStatsIsEditable && (
                    <span className="text-[10px] text-amber-200 border border-amber-700 rounded px-1.5 py-0.5">閲覧のみ</span>
                  )}
                </div>
                <div className="flex gap-1 bg-gray-900 p-0.5 rounded-sm border border-gray-700">
                  {(["支配下", "全員", "一軍", "二軍", "育成", "メジャー"] as RosterStatusFilter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setStatsRosterFilter(f)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-sm transition-all ${
                        statsRosterFilter === f
                          ? f === "一軍"
                            ? "bg-lime-600 text-white"
                            : f === "二軍"
                              ? "bg-zinc-500 text-white"
                              : f === "育成"
                                ? "bg-orange-700 text-white"
                                : f === "支配下"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-200 text-black"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* ポジション・役割サマリー */}
              {(() => {
                const currentTeam = displayStatsTeam;
                const roster = currentTeam.roster || [];
                const totalCount = roster.length || 1;
                
                const starterIds = new Set(currentTeam.players.slice(0, 9).map(sp => sp.id));
                const filteredRoster = roster.filter(p => !p.isPitcher && p.position !== "投");
                const nonStarters = filteredRoster.filter(p => !starterIds.has(p.id));

                const getScore = (p: any) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);
                const sortByScore = (list: any[]) => [...list].sort((a, b) => getScore(b) - getScore(a));

                const catchers = nonStarters.filter(p => p.position === "捕");
                const infielders = nonStarters.filter(p => ["一", "二", "三", "遊"].includes(p.position));
                const outfielders = nonStarters.filter(p => p.position === "外");
                const multiPos = nonStarters.filter(p => p.position === "複");

                const sortedCatchers = sortByScore(catchers);
                const sortedInfielders = sortByScore(infielders);
                const sortedOutfielders = sortByScore(outfielders);
                const sortedMulti = sortByScore(multiPos);

                const selectedBenchIds = new Set<string>();

                if (sortedCatchers.length > 0) {
                  selectedBenchIds.add(sortedCatchers[0].id);
                }

                const infsToSelect = Math.min(sortedInfielders.length, 4);
                for (let i = 0; i < infsToSelect; i++) {
                  selectedBenchIds.add(sortedInfielders[i].id);
                }
                let currentInfCount = sortedInfielders.filter(p => selectedBenchIds.has(p.id)).length;
                if (currentInfCount < 4) {
                  const needed = 4 - currentInfCount;
                  let added = 0;
                  for (let j = 0; j < sortedMulti.length && added < needed; j++) {
                    if (!selectedBenchIds.has(sortedMulti[j].id)) {
                      selectedBenchIds.add(sortedMulti[j].id);
                      added++;
                    }
                  }
                }

                const outsToSelect = Math.min(sortedOutfielders.length, 2);
                for (let i = 0; i < outsToSelect; i++) {
                  selectedBenchIds.add(sortedOutfielders[i].id);
                }

                const remainder = nonStarters.filter(p => !selectedBenchIds.has(p.id));
                const sortedRemainder = sortByScore(remainder);

                const targetBenchCount = 10;
                for (let k = 0; k < sortedRemainder.length && selectedBenchIds.size < targetBenchCount; k++) {
                  selectedBenchIds.add(sortedRemainder[k].id);
                }

                const totalCatchers = roster.filter(p => p.position === "捕").length;
                const totalInfielders = roster.filter(p => ["一", "二", "三", "遊"].includes(p.position || "")).length;
                const totalOutfielders = roster.filter(p => p.position === "外").length;
                const totalHitters = filteredRoster.length;

                // 各ポジションの内訳を算出 (複数を含む場合はその他に吸収されないように調整)
                const starCatchers = currentTeam.players.slice(0, 9).filter(p => p.position === "捕").length;
                const benchCatchers = catchers.filter(p => selectedBenchIds.has(p.id)).length;
                const farmCatchers = Math.max(0, totalCatchers - starCatchers - benchCatchers);

                const starInfielders = currentTeam.players.slice(0, 9).filter(p => ["一", "二", "三", "遊"].includes(p.position || "")).length;
                const benchInfielders = infielders.filter(p => selectedBenchIds.has(p.id)).length;
                const farmInfielders = Math.max(0, totalInfielders - starInfielders - benchInfielders);

                const starOutfielders = currentTeam.players.slice(0, 9).filter(p => p.position === "外").length;
                const benchOutfielders = outfielders.filter(p => selectedBenchIds.has(p.id)).length;
                const farmOutfielders = Math.max(0, totalOutfielders - starOutfielders - benchOutfielders);

                return (
                  <div className="mb-2 shrink-0 bg-gray-900/60 p-3 rounded border border-gray-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-300 font-mono">
                    <div className="bg-gray-950/50 p-2 rounded border border-gray-800 flex flex-col justify-center items-center text-center">
                      <span className="text-[9px] text-gray-400 font-bold">登録野手合計</span>
                      <span className="text-base font-black text-white mt-0.5">{totalHitters}人</span>
                      <span className="text-[8px] text-gray-405 mt-0.5">スタメン: 9人 / 控え: 10人</span>
                    </div>
                    <div className="bg-orange-950/20 p-2 rounded border border-orange-900/30 flex flex-col justify-center items-center text-center">
                      <span className="text-[9px] text-orange-400 font-bold font-sans">捕手 ({totalCatchers}人)</span>
                      <span className="text-base font-black text-orange-300 mt-0.5">{totalCatchers}人</span>
                      <span className="text-[8px] text-orange-400/80 mt-0.5">一軍: {starCatchers + benchCatchers}人 (控: {benchCatchers}) / ２軍: {farmCatchers}人</span>
                    </div>
                    <div className="bg-amber-950/20 p-2 rounded border border-amber-900/30 flex flex-col justify-center items-center text-center">
                      <span className="text-[9px] text-amber-400 font-bold font-sans">内野手 ({totalInfielders}人)</span>
                      <span className="text-base font-black text-amber-300 mt-0.5">{totalInfielders}人</span>
                      <span className="text-[8px] text-amber-400/80 mt-0.5">一軍: {starInfielders + benchInfielders}人 (控: {benchInfielders}) / ２軍: {farmInfielders}人</span>
                    </div>
                    <div className="bg-lime-950/20 p-2 rounded border border-lime-900/30 flex flex-col justify-center items-center text-center">
                      <span className="text-[9px] text-lime-400 font-bold font-sans">外野手 ({totalOutfielders}人)</span>
                      <span className="text-base font-black text-lime-300 mt-0.5">{totalOutfielders}人</span>
                      <span className="text-[8px] text-lime-400/80 mt-0.5">一軍: {starOutfielders + benchOutfielders}人 (控: {benchOutfielders}) / ２軍: {farmOutfielders}人</span>
                    </div>
                  </div>
                );
              })()}

              {/* ROSTER TABLE (野手・一軍/二軍/育成の通算成績) */}
              <div className="stats-roster-scroll select-text">
                <table className="stats-roster-table text-left text-[11px] md:text-xs">
                  <thead>
                    <tr className="text-slate-300 pointer-events-none whitespace-nowrap">
                      <th className="sticky-col sticky-col-1 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">状態</th>
                      <th className="sticky-col sticky-col-2 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">背番号</th>
                      <th className="sticky-col sticky-col-3 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">役割/守</th>
                      <th className="sticky-col sticky-col-4 py-2 px-3 border border-gray-700 whitespace-nowrap font-bold font-sans">選手氏名</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-14 whitespace-nowrap">調子</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-10 whitespace-nowrap">年齢</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-14 whitespace-nowrap">タイプ</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">成長</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">期</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">巧打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">長打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">走力</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">投打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-400 w-12 whitespace-nowrap">試合</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-400 w-12 whitespace-nowrap">打数</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-400 w-12 whitespace-nowrap">安打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-400 w-10 whitespace-nowrap">二塁</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-400 w-10 whitespace-nowrap">三塁</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-orange-400 w-12 whitespace-nowrap font-semibold">本塁打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-yellow-400 w-12 whitespace-nowrap">打点</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-cyan-400 w-14 whitespace-nowrap">盗塁</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-green-400 w-12 whitespace-nowrap">四球</th>
                      <th className="py-2 px-3 border border-gray-700 text-center text-yellow-500 font-bold w-16 whitespace-nowrap">通算打率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const currentTeam = displayStatsTeam;
                      const starterIds = new Set(currentTeam.players.slice(0, 9).map(sp => sp.id));
                      const statusOrder: Record<string, number> = { "一軍": 0, "二軍": 1, "育成": 2 };
                      const getScore = (p: Player) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);

                      const sourceRoster = statsRosterFilter === "メジャー" && displayStatsTeamId
                        ? mlbAlumniOfTeam(loadRecordsBook(), displayStatsTeamId)
                        : currentTeam.roster;
                      const filteredRoster = sourceRoster
                        .filter(p => !p.isPitcher && p.position !== "投")
                        .filter(p => matchesRosterStatusFilter(p, statsRosterFilter))
                        .sort((a, b) => {
                          const sa = statusOrder[a.rosterStatus || "二軍"] ?? 9;
                          const sb = statusOrder[b.rosterStatus || "二軍"] ?? 9;
                          if (sa !== sb) return sa - sb;
                          if (a.rosterStatus === "一軍" && b.rosterStatus === "一軍") {
                            const aStarter = starterIds.has(a.id);
                            const bStarter = starterIds.has(b.id);
                            if (aStarter && !bStarter) return -1;
                            if (!aStarter && bStarter) return 1;
                            if (aStarter && bStarter) {
                              return currentTeam.players.findIndex(sp => sp.id === a.id) - currentTeam.players.findIndex(sp => sp.id === b.id);
                            }
                          }
                          const jDiff = jerseySortKey(a.jerseyNumber) - jerseySortKey(b.jerseyNumber);
                          if (jDiff !== 0) return jDiff;
                          return getScore(b) - getScore(a);
                        });

                      if (filteredRoster.length === 0) {
                        return (
                          <tr>
                            <td colSpan={23} className="py-8 text-center text-gray-500 border border-gray-700">
                              該当する野手がいません（フィルタ: {statsRosterFilter}）
                            </td>
                          </tr>
                        );
                      }

                      let lastGroup = "";

                      return filteredRoster.map((rp) => {
                        const stats = resolveCareerStats(currentTeam, rp, statsScope);
                        const starterIdx = currentTeam.players.findIndex(sp => sp.id === rp.id);
                        const isStarter = starterIdx !== -1 && starterIdx < 9;
                        const status = rp.rosterStatus || "二軍";
                        const showGroupHeader = (statsRosterFilter === "全員" || statsRosterFilter === "支配下") && status !== lastGroup;
                        if (showGroupHeader) lastGroup = status;

                        const groupLabel =
                          status === "一軍" ? `⚡ 一軍野手（${statsScope === "career" ? "通算" : "今季"}成績）` :
                          status === "二軍" ? `💤 二軍野手（${statsScope === "career" ? "通算" : "今季"}成績）` :
                          `🌱 育成野手（${statsScope === "career" ? "通算" : "今季"}成績）`;
                        const groupClass =
                          status === "一軍" ? "bg-lime-950/20 text-lime-400" :
                          status === "二軍" ? "bg-gray-900/30 text-gray-400" :
                          "bg-orange-950/20 text-orange-400";

                        return (
                          <React.Fragment key={rp.id}>
                            {showGroupHeader && (
                              <tr className={`h-7 pointer-events-none ${groupClass}`}>
                                <td colSpan={23} className="px-3 border border-gray-700 font-extrabold tracking-wider text-[10px] text-left">
                                  {groupLabel}
                                </td>
                              </tr>
                            )}
                            <tr className="border border-gray-700 bg-black/20 hover:bg-white/5 font-mono">
                              <td className="sticky-col sticky-col-1 py-1.5 px-2 border border-gray-700 text-center font-bold whitespace-nowrap">
                                {isStarter ? (
                                  <span className="bg-lime-950 border border-lime-600 text-lime-400 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    スタメン({starterIdx + 1}番)
                                  </span>
                                ) : status === "一軍" ? (
                                  rp.isBenchOut ? (
                                  <span className="bg-zinc-800 border border-zinc-600 text-zinc-300 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    ベンチ外
                                  </span>
                                ) : (
                                  <span className="bg-amber-950 border border-amber-800 text-amber-400 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    一軍控え
                                  </span>
                                  )
                                ) : status === "二軍" ? (
                                  <span className="bg-zinc-800 border border-zinc-700 text-slate-400 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    二軍
                                  </span>
                                ) : (
                                  <span className="bg-orange-950 border border-orange-800 text-orange-300 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    育成
                                  </span>
                                )}
                              </td>
                              <td className="sticky-col sticky-col-2 py-1.5 px-2 border border-gray-700 text-center font-bold text-lime-300 whitespace-nowrap">
                                {formatJerseyDisplay(rp.jerseyNumber)}
                              </td>
                              <td className="sticky-col sticky-col-3 py-1.5 px-2 border border-gray-700 text-center font-bold whitespace-nowrap">
                                <span className={`text-[10px] font-sans font-bold px-1.5 py-0.5 rounded border whitespace-nowrap text-orange-400 bg-orange-950/40 border-orange-900`}>
                                  {rp.position === "複"
                                    ? (isStarter ? `${getFullPositionName(getPositionName(starterIdx))} (複)` : "ユーティリティ")
                                    : getFullPositionName(rp.position || "野")}
                                </span>
                              </td>
                              <td className="sticky-col sticky-col-4 py-1.5 px-3 border border-gray-700 font-bold text-white text-xs">
                                <span className="inline-flex items-center gap-1"><span className="truncate max-w-[150px] inline-block">{rp.name}</span><RegistrationBadges player={rp} /></span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center">
                                <ConditionBadge player={rp} />
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300 whitespace-nowrap">{getPlayerAge(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-amber-200 whitespace-nowrap text-[10px]">{getPlayStyle(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-cyan-200 whitespace-nowrap text-[10px]" title={getPeakSpanLabel(getGrowthType(rp))}>{getGrowthType(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-lime-200 whitespace-nowrap text-[10px]">{getPlayerCareerPhase(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold text-white mr-1">{renderColoredRank(getStatusRank(rp.contact))}</span>
                                <span className="text-[10px] text-gray-400">({rp.contact})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold text-white mr-1">{renderColoredRank(getStatusRank(rp.power))}</span>
                                <span className="text-[10px] text-gray-400">({rp.power})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold text-white mr-1">{renderColoredRank(getStatusRank(rp.speed))}</span>
                                <span className="text-[10px] text-gray-400">({rp.speed})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="text-[10px] font-sans">
                                  {rp.throws || "右"}{rp.bats || "右"}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-slate-400">{stats.games || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-slate-400">{stats.atBats}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-slate-400">{stats.hits}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-slate-400">{stats.doubles}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-slate-400">{stats.triples}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-orange-400 font-semibold">{stats.homeRuns}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-yellow-400 font-semibold">{stats.rbis}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-cyan-300 font-semibold">{stats.steals}/{stats.stealAttempts}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-green-400 font-semibold">{stats.walks || 0}</td>
                              <td className="py-1.5 px-3 border border-gray-700 text-center text-yellow-500 font-bold">
                                {getBattingAvg(stats.hits, stats.atBats)}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              <div className="text-[10px] text-gray-400 leading-relaxed p-2.5 mt-2 shrink-0 bg-gray-905/30 rounded border border-gray-800">
                <p className="font-extrabold text-lime-400 mb-1 font-sans">💡 野手成績名鑑のヘルプ：</p>
                <p>一軍・二軍を含む支配下登録選手の打撃能力と、今季または通算の成績を確認できます。右上フィルタの初期は「支配下」です。練習試合の成績は入りません。</p>
              </div>
            </div>
          ) : (
            /* 🏆 選手能力・成績名鑑 (投手) */
            <div className="stats-encyclopedia-panel bg-black/60 p-3 rounded border-2 border-gray-800 w-full shadow-lg">
              <div className="flex justify-between items-center border-b-2 border-gray-700 pb-2 mb-2 flex-wrap gap-2 shrink-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-white font-bold text-sm italic">🔥 選手能力・成績名鑑 (投手)</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setStatsScope("season")} className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${statsScope === "season" ? "bg-lime-500 text-black" : "bg-gray-800 text-gray-300"}`}>今季</button>
                    <button type="button" onClick={() => setStatsScope("career")} className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${statsScope === "career" ? "bg-lime-500 text-black" : "bg-gray-800 text-gray-300"}`}>通算</button>
                  </div>
                  {season ? (
                    <select
                      value={displayStatsTeamId ?? ""}
                      onChange={(e) => {
                        const id = e.target.value as TeamId;
                        setCatalogTeamId(id);
                        if (id === matchAwayId) setActiveStatsTab("A");
                        else if (id === matchHomeId) setActiveStatsTab("B");
                      }}
                      className="team-tab-switch bg-gray-900 border border-cyan-700 text-cyan-100 text-xs font-bold rounded px-2 py-1 max-w-[14rem] cursor-pointer"
                    >
                      {ALL_TEAM_IDS.map((id) => (
                        <option key={id} value={id}>
                          {getTeamName(season, id)}
                          {id === season.userTeamId ? "（自）" : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex gap-1 bg-gray-800 p-0.5 rounded-sm">
                      <button
                        onClick={() => { setCatalogTeamId(null); setActiveStatsTab("A"); }}
                        className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm ${activeStatsTab === "A" && !catalogTeamId ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                      >
                        {teamA.name}
                      </button>
                      <button
                        onClick={() => { setCatalogTeamId(null); setActiveStatsTab("B"); }}
                        className={`team-tab-switch px-3 py-1 text-xs font-bold rounded-sm ${activeStatsTab === "B" && !catalogTeamId ? "bg-lime-500 text-black shadow" : "text-gray-400 hover:text-white"}`}
                      >
                        {teamB.name}
                      </button>
                    </div>
                  )}
                  {!displayStatsIsEditable && (
                    <span className="text-[10px] text-amber-200 border border-amber-700 rounded px-1.5 py-0.5">閲覧のみ</span>
                  )}
                </div>
                <div className="flex gap-1 bg-gray-900 p-0.5 rounded-sm border border-gray-700">
                  {(["支配下", "全員", "一軍", "二軍", "育成", "メジャー"] as RosterStatusFilter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setStatsRosterFilter(f)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-sm transition-all ${
                        statsRosterFilter === f
                          ? f === "一軍"
                            ? "bg-lime-600 text-white"
                            : f === "二軍"
                              ? "bg-zinc-500 text-white"
                              : f === "育成"
                                ? "bg-orange-700 text-white"
                                : f === "支配下"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-200 text-black"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* 投手ポジション・役割サマリー */}
              {(() => {
                const currentTeam = displayStatsTeam;
                const roster = currentTeam.roster || [];
                const pitchers = roster.filter(p => p.isPitcher || p.position === "投");
                const starters = pitchers.filter(p => p.pitcherRole === "先発").length;
                const closers = pitchers.filter(p => p.pitcherRole === "抑え").length;
                const relievers = pitchers.filter(p => p.pitcherRole !== "先発" && p.pitcherRole !== "抑え").length;

                return (
                  <div className="mb-2 shrink-0 bg-gray-900/60 p-3 rounded border border-gray-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-300 font-mono">
                    <div className="bg-gray-950/50 p-2 rounded border border-gray-800 flex flex-col justify-center items-center text-center font-bold">
                      <span className="text-[9px] text-gray-400">登録投手合計</span>
                      <span className="text-sm font-black text-white mt-0.5">{pitchers.length}人</span>
                    </div>
                    <div className="bg-cyan-950/20 p-2 rounded border border-cyan-850/30 flex flex-col justify-center items-center text-center font-bold">
                      <span className="text-[9px] text-cyan-400">先発 (SP)</span>
                      <span className="text-sm text-cyan-300 mt-0.5">{starters}人</span>
                    </div>
                    <div className="bg-teal-950/25 p-2 rounded border border-teal-800/35 flex flex-col justify-center items-center text-center font-bold">
                      <span className="text-[9px] text-teal-400 font-bold">中継ぎ (RP)</span>
                      <span className="text-sm text-teal-300 mt-0.5">{relievers}人</span>
                    </div>
                    <div className="bg-rose-950/20 p-2 rounded border border-rose-800/30 flex flex-col justify-center items-center text-center font-bold">
                      <span className="text-[9px] text-rose-400 font-bold font-mono">抑え (CP)</span>
                      <span className="text-sm text-rose-400 mt-0.5">{closers}人</span>
                    </div>
                  </div>
                );
              })()}

              {/* ROSTER TABLE (投手・一軍/二軍/育成の通算成績) */}
              <div className="stats-roster-scroll select-text">
                <table className="stats-roster-table text-left text-[11px] md:text-xs font-mono">
                  <thead>
                    <tr className="text-slate-300 pointer-events-none whitespace-nowrap">
                      <th className="sticky-col sticky-col-1 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">状態</th>
                      <th className="sticky-col sticky-col-2 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">背番号</th>
                      <th className="sticky-col sticky-col-3 py-2 px-2 border border-gray-700 text-center whitespace-nowrap">役職</th>
                      <th className="sticky-col sticky-col-4 py-2 px-3 border border-gray-700 whitespace-nowrap font-bold font-sans">投手氏名</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-14 whitespace-nowrap">調子</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-10 whitespace-nowrap">年齢</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-14 whitespace-nowrap">タイプ</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">成長</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">期</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">間隔</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">球速</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">制球</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">変化</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">スタ</th>
                      <th className="py-2 px-2 border border-gray-700 text-center w-12 whitespace-nowrap">投打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-slate-300 w-12 whitespace-nowrap">登板</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-green-400 w-12 whitespace-nowrap">勝</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-red-500 w-12 whitespace-nowrap">敗</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-yellow-500 w-12 whitespace-nowrap">H</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-cyan-400 w-12 whitespace-nowrap">S</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-lime-400 w-14 whitespace-nowrap">投球回</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-lime-400 w-12 whitespace-nowrap">被安打</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-orange-400 w-12 whitespace-nowrap">被本</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-green-400 w-12 whitespace-nowrap">与四</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-red-400 w-12 whitespace-nowrap" title="エラーが絡んだ得点も含むすべての失点">失点</th>
                      <th className="py-2 px-2 border border-gray-700 text-center text-lime-400 w-12 whitespace-nowrap" title="エラーが絡まない失点（防御率の計算に使用）">自責</th>
                      <th className="py-2 px-3 border border-gray-700 text-center text-cyan-400 font-extrabold w-16 whitespace-nowrap">防御率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const currentTeam = displayStatsTeam;
                      const statusOrder: Record<string, number> = { "一軍": 0, "二軍": 1, "育成": 2 };
                      const rolePriority: { [key: string]: number } = {
                        "先発": 1,
                        "中継ぎ": 2,
                        "セットアッパー": 2,
                        "抑え": 3
                      };

                      const sourceRoster = statsRosterFilter === "メジャー" && displayStatsTeamId
                        ? mlbAlumniOfTeam(loadRecordsBook(), displayStatsTeamId)
                        : currentTeam.roster;
                      const filteredRoster = sourceRoster
                        .filter(p => p.isPitcher || p.position === "投")
                        .filter(p => matchesRosterStatusFilter(p, statsRosterFilter));
                      const sortedRoster = [...filteredRoster].sort((a, b) => {
                        const sa = statusOrder[a.rosterStatus || "二軍"] ?? 9;
                        const sb = statusOrder[b.rosterStatus || "二軍"] ?? 9;
                        if (sa !== sb) return sa - sb;

                        const aIdx = currentTeam.players.findIndex(sp => sp.id === a.id);
                        const bIdx = currentTeam.players.findIndex(sp => sp.id === b.id);
                        const aIsStarter = aIdx !== -1 && aIdx === 9;
                        const bIsStarter = bIdx !== -1 && bIdx === 9;
                        if (aIsStarter && !bIsStarter) return -1;
                        if (!aIsStarter && bIsStarter) return 1;

                        const aRoleVal = rolePriority[a.pitcherRole || ""] || 9;
                        const bRoleVal = rolePriority[b.pitcherRole || ""] || 9;
                        if (aRoleVal !== bRoleVal) return aRoleVal - bRoleVal;

                        const jDiff = jerseySortKey(a.jerseyNumber) - jerseySortKey(b.jerseyNumber);
                        if (jDiff !== 0) return jDiff;
                        return (b.speed || 0) - (a.speed || 0);
                      });

                      if (sortedRoster.length === 0) {
                        return (
                          <tr>
                            <td colSpan={27} className="py-8 text-center text-gray-500 border border-gray-700">
                              該当する投手がいません（フィルタ: {statsRosterFilter}）
                            </td>
                          </tr>
                        );
                      }

                      let lastGroup = "";

                      return sortedRoster.map((rp) => {
                        const stats = resolveCareerStats(currentTeam, rp, statsScope);
                        const starterIdx = currentTeam.players.findIndex(sp => sp.id === rp.id);
                        const isStarter = starterIdx !== -1 && starterIdx === 9;
                        const status = rp.rosterStatus || "二軍";

                        const roleNames: { [key: string]: string } = {
                          "先発": "🔥 先発投手 (SP)",
                          "中継ぎ": "⚡ 中継ぎ投手 (RP)",
                          "セットアッパー": "⚡ 中継ぎ投手 (RP)",
                          "抑え": "👑 抑え (CP)"
                        };
                        const displayRole = displayPitcherRole(rp.pitcherRole);
                        const currentGroup = `${status}:${displayRole}`;
                        const showGroupHeader = currentGroup !== lastGroup;
                        if (showGroupHeader) lastGroup = currentGroup;

                        const statusLabel =
                          status === "一軍" ? "一軍" :
                          status === "二軍" ? "二軍" : "育成";
                        const groupTitle = `${statusLabel} / ${roleNames[rp.pitcherRole || ""] || displayRole}（${statsScope === "career" ? "通算" : "今季"}）`;

                        return (
                          <React.Fragment key={rp.id}>
                            {showGroupHeader && (
                              <tr className="bg-cyan-950/40 text-cyan-400 h-7 pointer-events-none">
                                <td colSpan={27} className="px-3 border border-gray-700 font-extrabold tracking-wider text-[10px] text-left">
                                  {groupTitle}
                                </td>
                              </tr>
                            )}
                            <tr className="border border-gray-700 bg-black/20 hover:bg-white/5 font-mono text-xs">
                              <td className="sticky-col sticky-col-1 py-1.5 px-2 border border-gray-700 text-center font-bold whitespace-nowrap">
                                {isStarter ? (
                                  <span className="bg-cyan-950 border border-cyan-600 text-cyan-400 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    スタメン
                                  </span>
                                ) : status === "一軍" ? (
                                  rp.isBenchOut ? (
                                  <span className="bg-zinc-800 border border-zinc-600 text-zinc-300 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    ベンチ外
                                  </span>
                                ) : (
                                  <span className="bg-gray-800 border border-gray-650 text-gray-400 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    一軍控え
                                  </span>
                                  )
                                ) : status === "二軍" ? (
                                  <span className="bg-zinc-800 border border-zinc-700 text-slate-400 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    二軍
                                  </span>
                                ) : (
                                  <span className="bg-orange-950 border border-orange-800 text-orange-300 px-1 py-0.5 rounded text-[10px] whitespace-nowrap">
                                    育成
                                  </span>
                                )}
                              </td>
                              <td className="sticky-col sticky-col-2 py-1.5 px-2 border border-gray-700 text-center font-bold text-lime-300 whitespace-nowrap">
                                {formatJerseyDisplay(rp.jerseyNumber)}
                              </td>
                              <td className="sticky-col sticky-col-3 py-1.5 px-2 border border-gray-700 text-center font-bold whitespace-nowrap">
                                <span className="text-[10px] font-sans font-bold px-1.5 py-0.5 rounded border whitespace-nowrap text-cyan-400 bg-cyan-950/40 border-cyan-900">
                                  {displayPitcherRole(rp.pitcherRole)}
                                </span>
                              </td>
                              <td className="sticky-col sticky-col-4 py-1.5 px-3 border border-gray-700 font-bold text-white text-xs">
                                <span className="inline-flex items-center gap-1"><span className="truncate max-w-[150px] inline-block">{rp.name}</span><RegistrationBadges player={rp} /></span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center">
                                <ConditionBadge player={rp} />
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300 whitespace-nowrap">{getPlayerAge(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-amber-200 whitespace-nowrap text-[10px]">{getPlayStyle(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-cyan-200 whitespace-nowrap text-[10px]" title={getPeakSpanLabel(getGrowthType(rp))}>{getGrowthType(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-lime-200 whitespace-nowrap text-[10px]">{getPlayerCareerPhase(rp)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center">
                                {(() => {
                                  const rest = getRestIntervalInfo(rp);
                                  if (!rest) return <span className="text-gray-500">—</span>;
                                  return (
                                    <span className={`px-1 py-0.5 rounded text-[9px] border ${rest.className}`} title={rest.hint}>
                                      {rest.label}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold mr-1">{renderColoredRank(getStatusRank(rp.pitchVelo ?? 50))}</span>
                                <span className="text-[9px] font-normal text-gray-500">({135 + Math.floor((rp.pitchVelo ?? 50) * 0.3)}km)</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold mr-1">{renderColoredRank(getStatusRank(rp.pitchControl ?? 50))}</span>
                                <span className="text-[10px] text-gray-400">({rp.pitchControl ?? 50})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold mr-1">{renderColoredRank(getStatusRank(rp.pitchMovement ?? 50))}</span>
                                <span className="text-[10px] text-gray-400">({rp.pitchMovement ?? 50})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-300">
                                <span className="font-bold mr-1">{renderColoredRank(getStatusRank(rp.pitchStamina ?? 50))}</span>
                                <span className="text-[10px] text-gray-400">({rp.pitchStamina ?? 50})</span>
                              </td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-gray-350">{rp.throws || "右"}投</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center">{stats.games || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-green-400 font-bold">{stats.pitchWins || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-red-400 font-bold">{stats.pitchLosses || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-yellow-500 font-semibold">{stats.pitchHolds || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-cyan-300 font-bold">{stats.pitchSaves || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center font-bold text-lime-350">{getInningsPitched(stats.pitchOuts)}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center">{stats.pitchHits}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-orange-400">{stats.pitchHrs}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-green-400">{stats.pitchWalks || 0}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-red-400">{stats.pitchRuns}</td>
                              <td className="py-1.5 px-2 border border-gray-700 text-center text-lime-300">{getEarnedRuns(stats)}</td>
                              <td className="py-1.5 px-3 border border-gray-700 text-center font-bold text-cyan-400">
                                {getERA(getEarnedRuns(stats), stats.pitchOuts)}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              <div className="text-[10px] text-gray-400 leading-relaxed p-2.5 mt-2 shrink-0 bg-gray-905/30 rounded border border-gray-800">
                <p className="font-extrabold text-cyan-400 mb-1 font-sans">💡 投手成績名鑑のヘルプ：</p>
                <p>一軍・二軍を含む支配下登録投手の投球能力と、今季または通算の成績を確認できます。右上フィルタの初期は「支配下」です。練習試合の成績は入りません。</p>
              </div>
            </div>
          )}
            </div>
          </div>
        )}
        </ErrorBoundary>

      </div>

      {isFastForwarding && !gameOver && (
        <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center gap-4 z-50 font-mono text-white" role="status" aria-live="polite">
          <div className="text-2xl font-black text-amber-300 animate-pulse">
            {skipStopsOnChance ? "チャンス・ピンチまで自動進行中…" : "⚡ 全自動スキップ中…"}
          </div>
          <div className="text-sm text-gray-300">
            {inning}回{isTop ? '表' : '裏'}　{teamA.name} {teamA.score} - {teamB.score} {teamB.name}
          </div>
          <div className="text-xs text-gray-500">
            {skipStopsOnChance
              ? "チャンスやピンチになると止まって、自分で操作できます"
              : "チャンスやピンチでも止まらず、試合終了まで進みます"}
          </div>
          <button
            type="button"
            onClick={() => stopSkip()}
            className="mt-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm font-bold rounded border-b-4 border-gray-900 cursor-pointer"
          >
            ⏸ スキップを止める
          </button>
        </div>
      )}

      {/* GAME OVER MODAL REPORT (SINGLE GAME STATS) */}
      {showGameReport && gameOver && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-50 font-mono">
          <div className="bg-slate-900 border-4 border-gray-700 p-6 rounded shadow-2xl max-w-4xl w-full text-white max-h-full flex flex-col">
            <div className="shrink-0 flex justify-between items-center border-b border-gray-700 pb-3 mb-4">
              <h2 className="text-xl font-bold text-lime-400 italic">📊 本日の試合成績（1試合のみ）</h2>
              <button
                onClick={() => setShowGameReport(false)}
                className="text-gray-400 hover:text-white font-bold text-lg bg-gray-800 px-3 py-1 rounded"
              >
                ✕ 閉じる
              </button>
            </div>

            <div className="space-y-6 flex-1 min-h-0 overflow-y-auto pr-1">
              <div className="rounded border border-amber-700 bg-black/40 p-2">
                <div className="text-amber-300 font-bold text-xs mb-1">見どころ</div>
                {pickHighlights(detailLog).length === 0 ? (
                  <div className="text-[11px] text-gray-400">大きな見せ場はありませんでした。</div>
                ) : (
                  pickHighlights(detailLog).map((row) => (
                    <div key={row.index} className="text-[11px] text-amber-100 border-l-2 border-amber-500 pl-2 my-1">
                      <span className="text-amber-300">{row.inning}</span> {row.batter} {row.result}
                      <span className="text-lime-300"> {row.score}</span>
                    </div>
                  ))
                )}
              </div>
              {/* Team A stats */}
              <div>
                <div className="text-lime-400 font-bold text-sm mb-2 border-l-4 border-lime-500 pl-2">
                  {teamA.name} チーム - 打撃成績
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] md:text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-800 text-slate-300 h-8">
                        <th className="px-2 border border-gray-700 text-center w-8">打順</th>
                        <th className="px-2 border border-gray-700 text-center w-8">守</th>
                        <th className="px-3 border border-gray-700">選手名</th>
                        <th className="px-2 border border-gray-700 text-center w-12 font-bold text-gray-300">打数</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-lime-400 font-bold">安打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-orange-300 font-bold">本塁打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-yellow-450 font-bold">打点</th>
                        <th className="px-3 border border-gray-700 text-center w-16 text-cyan-400 font-bold">盗塁/企図</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-green-400 font-bold">四死球</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 9 }, (_, idx) => getSlotParticipants(teamA, 'A', idx).map((row) => ({ ...row, idx }))).flat().map(({ player: p, posLabel, isSub, idx }) => {
                        const gs = p.gameStats || createInitialGameStats();
                        return (
                          <tr key={`${idx}-${p.id}`} className="border border-gray-700 h-7 hover:bg-white/5">
                            <td className="px-2 border border-gray-700 text-center font-bold text-gray-500">{isSub ? '' : idx + 1}</td>
                            <td className="px-2 border border-gray-700 text-center text-orange-400 font-black whitespace-nowrap" title={`本職: ${p.position || "野"}`}>{posLabel}</td>
                            <td className={`px-3 border border-gray-700 font-bold truncate max-w-[150px] ${isSub ? 'pl-6 text-gray-200' : ''}`}>{p.name}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.atBats}</td>
                            <td className="px-2 border border-gray-700 text-center text-lime-400 font-bold">{gs.hits}</td>
                            <td className="px-2 border border-gray-700 text-center text-orange-300 font-bold">{gs.homeRuns}</td>
                            <td className="px-2 border border-gray-700 text-center text-yellow-400 font-bold">{gs.rbis}</td>
                            <td className="px-2 border border-gray-750 text-center text-cyan-300 font-semibold">{gs.steals}/{gs.stealAttempts}</td>
                            <td className="px-2 border border-gray-700 text-center text-green-400 font-bold">{gs.walks || 0}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Team A Pitcher */}
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-[11px] md:text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-800 text-slate-300 h-8">
                        <th className="px-3 border border-gray-700">[投]投手名</th>
                        <th className="px-2 border border-gray-700 text-center w-16 text-lime-300">投球回</th>
                        <th className="px-2 border border-gray-700 text-center w-12">被安打</th>
                        <th className="px-2 border border-gray-700 text-center w-12">被本塁打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-green-400 font-bold">与四死球</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-red-400">失点</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-lime-300">自責</th>
                        <th className="px-3 border border-gray-700 text-center w-24 text-cyan-400 font-bold">本日の防御率</th>
                        <th className="px-3 border border-gray-700 text-center w-36 text-yellow-450 font-bold">通算防御率の推移 (本日終了)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getSlotParticipants(teamA, 'A', 9).map(({ player: pitcher }) => {
                        const gs = pitcher.gameStats || createInitialGameStats();
                        const stats = pitcher.stats || createInitialStats();
                        const eraDiff = getERADifference(stats, gs);

                        let changeElem = null;
                        if (gs.pitchOuts > 0 && eraDiff.hasPriorStats) {
                          if (eraDiff.diff < 0) {
                            changeElem = <span className="text-green-400 font-bold">▼{Math.abs(eraDiff.diff).toFixed(2)} (改善 ↘)</span>;
                          } else if (eraDiff.diff > 0) {
                            changeElem = <span className="text-red-400 font-bold">▲{eraDiff.diff.toFixed(2)} (悪化 ↗)</span>;
                          } else {
                            changeElem = <span className="text-gray-400">→ ±0.00</span>;
                          }
                        } else {
                          changeElem = <span className="text-teal-400 font-bold">初登板</span>;
                        }

                        return (
                          <tr key={pitcher.id} className="border border-gray-700 h-8 hover:bg-white/5">
                            <td className="px-3 border border-gray-700 font-bold text-cyan-400">
                              {pitcher.name}
                              {[
                                gs.pitchWins ? "勝" : "",
                                gs.pitchLosses ? "敗" : "",
                                gs.pitchSaves ? "S" : "",
                                gs.pitchHolds ? "H" : "",
                                gs.pitchShutouts ? "完封" : gs.pitchCompleteGames ? "完投" : "",
                              ].filter(Boolean).map((mark) => (
                                <span key={mark} className="ml-1 px-1 rounded text-[10px] font-black bg-amber-700 text-amber-100">{mark}</span>
                              ))}
                            </td>
                            <td className="px-2 border border-gray-700 text-center font-bold text-lime-300">{getInningsPitched(gs.pitchOuts)}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.pitchHits}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.pitchHrs}</td>
                            <td className="px-2 border border-gray-700 text-center text-green-400 font-bold">{gs.pitchWalks || 0}</td>
                            <td className="px-2 border border-gray-700 text-center text-red-400">{gs.pitchRuns}</td>
                            <td className="px-2 border border-gray-700 text-center text-lime-300">{getEarnedRuns(gs)}</td>
                            <td className="px-3 border border-gray-700 text-center text-cyan-300 font-black">{getERA(getEarnedRuns(gs), gs.pitchOuts)}</td>
                            <td className="px-3 border border-gray-700 text-center text-[10px] select-all leading-tight">
                              <div className="flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
                                <span className="text-gray-400">{eraDiff.beforeERA}</span>
                                <span className="text-gray-500">→</span>
                                <span className="text-white font-bold">{eraDiff.afterERA}</span>
                                <span className="text-[9px] ml-1">{changeElem}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Team B stats */}
              <div>
                <div className="text-lime-400 font-bold text-sm mb-2 border-l-4 border-lime-500 pl-2">
                  {teamB.name} チーム - 打撃成績
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] md:text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-800 text-slate-300 h-8">
                        <th className="px-2 border border-gray-700 text-center w-8">打順</th>
                        <th className="px-2 border border-gray-700 text-center w-8">守</th>
                        <th className="px-3 border border-gray-700">選手名</th>
                        <th className="px-2 border border-gray-700 text-center w-12 font-bold text-gray-300">打数</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-lime-400 font-bold">安打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-orange-300 font-bold">本塁打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-yellow-450 font-bold">打点</th>
                        <th className="px-3 border border-gray-700 text-center w-16 text-cyan-400 font-bold">盗塁/企図</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-green-400 font-bold">四死球</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 9 }, (_, idx) => getSlotParticipants(teamB, 'B', idx).map((row) => ({ ...row, idx }))).flat().map(({ player: p, posLabel, isSub, idx }) => {
                        const gs = p.gameStats || createInitialGameStats();
                        return (
                          <tr key={`${idx}-${p.id}`} className="border border-gray-700 h-7 hover:bg-white/5">
                            <td className="px-2 border border-gray-700 text-center font-bold text-gray-500">{isSub ? '' : idx + 1}</td>
                            <td className="px-2 border border-gray-700 text-center text-orange-400 font-black whitespace-nowrap" title={`本職: ${p.position || "野"}`}>{posLabel}</td>
                            <td className={`px-3 border border-gray-700 font-bold truncate max-w-[150px] ${isSub ? 'pl-6 text-gray-200' : ''}`}>{p.name}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.atBats}</td>
                            <td className="px-2 border border-gray-700 text-center text-lime-400 font-bold">{gs.hits}</td>
                            <td className="px-2 border border-gray-700 text-center text-orange-300 font-bold">{gs.homeRuns}</td>
                            <td className="px-2 border border-gray-700 text-center text-yellow-400 font-bold">{gs.rbis}</td>
                            <td className="px-2 border border-gray-700 text-center text-cyan-300 font-semibold">{gs.steals}/{gs.stealAttempts}</td>
                            <td className="px-2 border border-gray-700 text-center text-green-400 font-bold">{gs.walks || 0}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Team B Pitcher */}
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-[11px] md:text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-800 text-slate-300 h-8">
                        <th className="px-3 border border-gray-700">[投]投手名</th>
                        <th className="px-2 border border-gray-700 text-center w-16 text-lime-300">投球回</th>
                        <th className="px-2 border border-gray-700 text-center w-12">被安打</th>
                        <th className="px-2 border border-gray-700 text-center w-12">被本塁打</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-green-400 font-bold">与四死球</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-red-400">失点</th>
                        <th className="px-2 border border-gray-700 text-center w-12 text-lime-300">自責</th>
                        <th className="px-3 border border-gray-700 text-center w-24 text-cyan-400 font-bold">本日の防御率</th>
                        <th className="px-3 border border-gray-700 text-center w-36 text-yellow-450 font-bold">通算防御率の推移 (本日終了)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getSlotParticipants(teamB, 'B', 9).map(({ player: pitcher }) => {
                        const gs = pitcher.gameStats || createInitialGameStats();
                        const stats = pitcher.stats || createInitialStats();
                        const eraDiff = getERADifference(stats, gs);

                        let changeElem = null;
                        if (gs.pitchOuts > 0 && eraDiff.hasPriorStats) {
                          if (eraDiff.diff < 0) {
                            changeElem = <span className="text-green-400 font-bold">▼{Math.abs(eraDiff.diff).toFixed(2)} (改善 ↘)</span>;
                          } else if (eraDiff.diff > 0) {
                            changeElem = <span className="text-red-400 font-bold">▲{eraDiff.diff.toFixed(2)} (悪化 ↗)</span>;
                          } else {
                            changeElem = <span className="text-gray-400">→ ±0.00</span>;
                          }
                        } else {
                          changeElem = <span className="text-teal-400 font-bold">初登板</span>;
                        }

                        return (
                          <tr key={pitcher.id} className="border border-gray-700 h-8 hover:bg-white/5">
                            <td className="px-3 border border-gray-700 font-bold text-cyan-400">
                              {pitcher.name}
                              {[
                                gs.pitchWins ? "勝" : "",
                                gs.pitchLosses ? "敗" : "",
                                gs.pitchSaves ? "S" : "",
                                gs.pitchHolds ? "H" : "",
                                gs.pitchShutouts ? "完封" : gs.pitchCompleteGames ? "完投" : "",
                              ].filter(Boolean).map((mark) => (
                                <span key={mark} className="ml-1 px-1 rounded text-[10px] font-black bg-amber-700 text-amber-100">{mark}</span>
                              ))}
                            </td>
                            <td className="px-2 border border-gray-700 text-center font-bold text-lime-300">{getInningsPitched(gs.pitchOuts)}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.pitchHits}</td>
                            <td className="px-2 border border-gray-700 text-center">{gs.pitchHrs}</td>
                            <td className="px-2 border border-gray-700 text-center text-green-400 font-bold">{gs.pitchWalks || 0}</td>
                            <td className="px-2 border border-gray-700 text-center text-red-400">{gs.pitchRuns}</td>
                            <td className="px-2 border border-gray-700 text-center text-lime-300">{getEarnedRuns(gs)}</td>
                            <td className="px-3 border border-gray-700 text-center text-cyan-300 font-black">{getERA(getEarnedRuns(gs), gs.pitchOuts)}</td>
                            <td className="px-3 border border-gray-700 text-center text-[10px] select-all leading-tight">
                              <div className="flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
                                <span className="text-gray-400">{eraDiff.beforeERA}</span>
                                <span className="text-gray-500">→</span>
                                <span className="text-white font-bold">{eraDiff.afterERA}</span>
                                <span className="text-[9px] ml-1">{changeElem}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="shrink-0 mt-4 flex justify-end">
              <button
                onClick={() => setShowGameReport(false)}
                className="px-6 py-2 bg-lime-500 hover:bg-lime-400 text-black font-bold text-sm tracking-wide active:translate-y-0.5 rounded shadow transition-all duration-150"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
