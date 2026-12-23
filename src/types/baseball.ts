export interface PlayerStats {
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
  /** シーズン奪三振 */
  pitchStrikeouts?: number;
}

export interface GamePlayerStats {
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

export interface Player {
  id: string;
  name: string;
  contact: number;
  power: number;
  speed: number;
  isPitcher?: boolean;
  position?: string;
  currentPositionIndex?: number;
  /** ユーティリティ（複）が守れる守備（例: ["二","遊","外"]） */
  eligiblePositions?: string[];
  pitcherRole?: string;
  pitchVelo?: number;
  pitchControl?: number;
  pitchMovement?: number;
  pitchStamina?: number;
  throws?: "右" | "左";
  bats?: "右" | "左";
  rosterStatus?: "一軍" | "二軍" | "育成";
  /** 背番号。支配下は "0"〜"99"/"00"、育成は "100" 以上 */
  jerseyNumber?: string | number;
  /** 試合当日のベンチ外（一軍のうち出場できない枠・投手のみ） */
  isBenchOut?: boolean;
  /** 調子 1=絶不調 … 5=絶好調（パワプロ風） */
  condition?: number;
  /** 現在の調子が続く残り試合数（5〜6試合で再抽選） */
  conditionGamesLeft?: number;
  /** 蓄積疲労 0-100 */
  fatigue?: number;
  /** 前回登板からの経過日数（中N） */
  daysSinceLastPitch?: number;
  /** 前回出場からの経過日数（野手） */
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
  /** これまでで最も高かった能力（全盛期）。監督・コーチ就任時の能力に使う */
  peakAbilities?: PeakAbilities;
  /** 起用設定（先発・中継ぎ・野手） */
  starterUsage?: StarterUsage;
  relieverUsage?: RelieverUsage;
  fielderUsage?: FielderUsage;
  /** 今季の公式戦成績。練習試合は含めない */
  stats: PlayerStats;
  /** 今季より前の通算。表示上の通算はこれと今季の合計 */
  careerStats?: PlayerStats;
  /** プロ在籍年数。FA資格の判定に使う */
  serviceYears?: number;
  /** プロ入りした年。新人王の判定に使う */
  debutYear?: number;
  gameStats?: GamePlayerStats;
}

/** 成長タイプ：早熟／標準／晩成／持続 */
export type GrowthType = "早熟" | "標準" | "晩成" | "持続";
/** 選手のキャリア段階 */
export type CareerPhase = "成長期" | "全盛期" | "衰退期";
/** プレースタイル。野手は巧打型・長打型・走塁型・万能型、投手は速球派・技巧派・変化球派・万能型 */
export type PlayStyle = "巧打型" | "長打型" | "走塁型" | "速球派" | "技巧派" | "変化球派" | "万能型";

/** 先発の起用：完投／スタミナ限界／スタミナ温存／調子次第／勝利投手 */
export type StarterUsage = "complete" | "staminaLimit" | "staminaSave" | "condition" | "win";
/** 中継ぎ・抑えの起用：中継ぎエース／接戦時／守護神／ビハインドでも／敗戦処理／ワンポイント／おまかせ */
export type RelieverUsage = "ace" | "close" | "closer" | "behind" | "mopUp" | "onePoint" | "omakase";
/** 野手の起用：レギュラー／不調時入れ替え／調子次第／対左専用／対右専用／代打／代走 */
export type FielderUsage = "regular" | "slumpSwap" | "condition" | "vsLeft" | "vsRight" | "pinchHitter" | "pinchRunner";

export interface PeakAbilities {
  contact: number;
  power: number;
  speed: number;
  pitchVelo: number;
  pitchControl: number;
  pitchMovement: number;
  pitchStamina: number;
}

export type CoachRole =
  | "manager"
  | "head"
  | "batting"
  | "pitching"
  | "fielding"
  | "battery"
  | "farm"
  | "scorer"
  | "scout";

export interface Coach {
  id: string;
  name: string;
  role: CoachRole;
  /** 背番号（70〜99） */
  jerseyNumber: string;
  /** 指導力・分析力 0-100 */
  ability: number;
  /** 選手から就任した場合の経歴 */
  formerPlayer?: { position: string; isPitcher: boolean };
  /**
   * この役職枠ですでに「入れ替え」「選手から就任」を1回使ったか。
   * true の間は再人事できない（データリセットで解除）。
   */
  personnelUsed?: boolean;
}

export interface Team {
  name: string;
  score: number;
  hits: number;
  inningScores: (number | string)[];
  batterIndex: number;
  players: Player[];
  roster: Player[];
}

export interface BaseState {
  first: Player | null;
  second: Player | null;
  third: Player | null;
}

export interface LogEntry {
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

export interface PitcherRoleCounts {
  starter: number;
  setup: number;
  closer: number;
}

export interface PitcherRolePattern {
  key: string;
  label: string;
  icon: string;
  desc: string;
  counts: PitcherRoleCounts;
}

export interface HistoryBoxBatter {
  name: string;
  ab: number;
  h: number;
  r: number;
  rbi: number;
  hr: number;
  bb: number;
  so: number;
}

export interface HistoryBoxPitcher {
  name: string;
  outs: number;
  h: number;
  r: number;
  er: number;
  bb: number;
  so: number;
  hr: number;
}

export interface HistoryBoxScore {
  awayBatters: HistoryBoxBatter[];
  homeBatters: HistoryBoxBatter[];
  awayPitchers: HistoryBoxPitcher[];
  homePitchers: HistoryBoxPitcher[];
}

export interface GameHistoryEntry {
  id: string;
  date: string;
  weekday: string;
  time: string;
  venue: string;
  teamAName: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  detailLog: LogEntry[];
  /** シーズンスケジュール上の試合ID（他カード／スキップ含む） */
  scheduleGameId?: string;
  /** CPU打席シミュで消化 */
  simulated?: boolean;
  /** 投打成績（CPU消化試合） */
  boxScore?: HistoryBoxScore;
  inningScores?: { away: (number | string)[]; home: (number | string)[] };
}

export type ControlMode = "manual" | "auto";
