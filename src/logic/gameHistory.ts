import type {
  GameHistoryEntry,
  HistoryBoxBatter,
  HistoryBoxPitcher,
  HistoryBoxScore,
  LogEntry,
  Player,
  Team,
} from "../types/baseball";

const HISTORY_KEY = "baseball_match_history";
/** 自軍戦＋他カード（スキップ含む）の経過を残す */
const MAX_HISTORY = 80;

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export const VENUES = ["甲子園球場", "東京ドーム", "マツダスタジアム", "バンテリンドーム", "エスコンフィールド"];

export const formatGameDateTime = (date = new Date()) => {
  const weekday = WEEKDAYS[date.getDay()];
  const dateStr = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
  const timeStr = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return { weekday, dateStr, timeStr };
};

export const pickVenue = () => VENUES[Math.floor(Math.random() * VENUES.length)];

export const loadMatchHistory = (): GameHistoryEntry[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveMatchToHistory = (entry: GameHistoryEntry) => {
  if (typeof window === "undefined") return;
  const history = loadMatchHistory();
  history.unshift(entry);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
};

const batterLine = (p: Player): HistoryBoxBatter => {
  const gs = p.gameStats;
  const so = (gs?.plateResults || []).filter((x) => String(x).includes("三振")).length;
  return {
    name: p.name,
    ab: gs?.atBats || 0,
    h: gs?.hits || 0,
    r: 0,
    rbi: gs?.rbis || 0,
    hr: gs?.homeRuns || 0,
    bb: gs?.walks || 0,
    so,
  };
};

const pitcherLine = (p: Player): HistoryBoxPitcher => ({
  name: p.name,
  outs: p.gameStats?.pitchOuts || 0,
  h: p.gameStats?.pitchHits || 0,
  r: p.gameStats?.pitchRuns || 0,
  er: p.gameStats?.pitchEarnedRuns ?? p.gameStats?.pitchRuns ?? 0,
  bb: p.gameStats?.pitchWalks || 0,
  so: p.gameStats?.pitchStrikeouts || 0,
  hr: p.gameStats?.pitchHrs || 0,
});

/** 手動試合のチーム状態から履歴用ボックススコアを組み立てる（teamA=先攻） */
export const buildBoxScoreFromTeams = (away: Team, home: Team): HistoryBoxScore => {
  const pitchersOf = (team: Team) => {
    const seen = new Set<string>();
    const list: Player[] = [];
    const push = (p: Player | undefined) => {
      if (!p || seen.has(p.id) || !(p.gameStats?.pitchOuts || p.gameStats?.battersFaced)) return;
      seen.add(p.id);
      list.push(p);
    };
    // 先発枠（index 9）を先頭に
    push(team.players[9]);
    for (const p of [...team.players, ...team.roster]) push(p);
    if (list.length === 0 && team.players[9]) list.push(team.players[9]);
    return list.map(pitcherLine);
  };
  return {
    awayBatters: away.players.slice(0, 9).map(batterLine),
    homeBatters: home.players.slice(0, 9).map(batterLine),
    awayPitchers: pitchersOf(away),
    homePitchers: pitchersOf(home),
  };
};

export const createHistoryEntry = (
  teamAName: string,
  teamBName: string,
  scoreA: number,
  scoreB: number,
  detailLog: LogEntry[],
  venue: string,
  startedAt: Date,
  extra?: {
    scheduleGameId?: string;
    simulated?: boolean;
    dateOverride?: string;
    boxScore?: HistoryBoxScore;
    inningScores?: { away: (number | string)[]; home: (number | string)[] };
  },
): GameHistoryEntry => {
  const { weekday, dateStr, timeStr } = formatGameDateTime(startedAt);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: extra?.dateOverride || dateStr,
    weekday,
    time: timeStr,
    venue,
    teamAName,
    teamBName,
    scoreA,
    scoreB,
    detailLog,
    ...(extra?.scheduleGameId ? { scheduleGameId: extra.scheduleGameId } : {}),
    ...(extra?.simulated ? { simulated: true } : {}),
    ...(extra?.boxScore ? { boxScore: extra.boxScore } : {}),
    ...(extra?.inningScores ? { inningScores: extra.inningScores } : {}),
  };
};

export const loadControlModes = (): { controlModeA: "manual" | "auto"; controlModeB: "manual" | "auto" } => {
  if (typeof window === "undefined") return { controlModeA: "auto", controlModeB: "manual" };
  try {
    const raw = localStorage.getItem("baseball_control_modes");
    if (!raw) return { controlModeA: "auto", controlModeB: "manual" };
    return JSON.parse(raw);
  } catch {
    return { controlModeA: "auto", controlModeB: "manual" };
  }
};

export const saveControlModes = (controlModeA: "manual" | "auto", controlModeB: "manual" | "auto") => {
  if (typeof window === "undefined") return;
  localStorage.setItem("baseball_control_modes", JSON.stringify({ controlModeA, controlModeB }));
};
