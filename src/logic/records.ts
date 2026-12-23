import type { Player } from "../types/baseball";
import { careerTotals, seasonStats } from "./careerStats";
import { ALL_TEAM_IDS, type TeamId } from "./league";

export const RECORDS_STORAGE_KEY = "baseball_records_v1";

export type RecordScope = "season" | "career";

export interface RecordMark {
  scope: RecordScope;
  key: string;
  label: string;
  value: number;
  display: string;
  playerId: string;
  playerName: string;
  teamId: TeamId;
  year: number;
}

export interface SeasonHonor {
  year: number;
  centralChamp?: TeamId;
  pacificChamp?: TeamId;
  japanChamp?: TeamId;
  interleagueChamp?: TeamId;
  titles: { label: string; playerName: string; teamId: TeamId; value: string; league?: "central" | "pacific" }[];
  bestNine?: { league: "central" | "pacific"; slot: string; playerName: string; teamId: TeamId; value: string }[];
  rookies?: { league: "central" | "pacific"; playerName: string; teamId: TeamId; value: string }[];
}

export interface MlbAlumnus {
  player: Player;
  fromTeamId: TeamId;
  year: number;
}

export interface RecordsBook {
  marks: RecordMark[];
  seasons: SeasonHonor[];
  mlbAlumni: MlbAlumnus[];
}

const emptyBook = (): RecordsBook => ({ marks: [], seasons: [], mlbAlumni: [] });

export const loadRecordsBook = (): RecordsBook => {
  if (typeof window === "undefined") return emptyBook();
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return emptyBook();
    const parsed = JSON.parse(raw) as RecordsBook;
    return {
      marks: Array.isArray(parsed.marks) ? parsed.marks : [],
      seasons: Array.isArray(parsed.seasons) ? parsed.seasons : [],
      mlbAlumni: Array.isArray(parsed.mlbAlumni) ? parsed.mlbAlumni : [],
    };
  } catch {
    return emptyBook();
  }
};

export const saveRecordsBook = (book: RecordsBook) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(book));
};

export const clearRecordsBook = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(RECORDS_STORAGE_KEY);
};

const MARKS: { key: string; label: string; season: (p: Player) => number; career: (p: Player) => number }[] = [
  { key: "hr", label: "本塁打", season: (p) => seasonStats(p).homeRuns || 0, career: (p) => careerTotals(p).homeRuns || 0 },
  { key: "hits", label: "安打", season: (p) => seasonStats(p).hits || 0, career: (p) => careerTotals(p).hits || 0 },
  { key: "rbi", label: "打点", season: (p) => seasonStats(p).rbis || 0, career: (p) => careerTotals(p).rbis || 0 },
  { key: "sb", label: "盗塁", season: (p) => seasonStats(p).steals || 0, career: (p) => careerTotals(p).steals || 0 },
  { key: "wins", label: "勝利", season: (p) => seasonStats(p).pitchWins || 0, career: (p) => careerTotals(p).pitchWins || 0 },
  { key: "saves", label: "セーブ", season: (p) => seasonStats(p).pitchSaves || 0, career: (p) => careerTotals(p).pitchSaves || 0 },
  { key: "so", label: "奪三振", season: (p) => seasonStats(p).pitchStrikeouts || 0, career: (p) => careerTotals(p).pitchStrikeouts || 0 },
];

const bestMark = (
  rosters: Record<TeamId, Player[]>,
  scope: RecordScope,
  key: string,
  label: string,
  pick: (p: Player) => number,
  year: number,
): RecordMark | null => {
  let best: RecordMark | null = null;
  for (const teamId of ALL_TEAM_IDS) {
    for (const player of rosters[teamId] ?? []) {
      const value = pick(player);
      if (value <= 0) continue;
      if (!best || value > best.value) {
        best = {
          scope,
          key,
          label,
          value,
          display: String(value),
          playerId: player.id,
          playerName: player.name,
          teamId,
          year,
        };
      }
    }
  }
  return best;
};

/** 今の全球団から、今季と通算の最高記録を拾う */
export const currentRecordMarks = (rosters: Record<TeamId, Player[]>, year: number): RecordMark[] => {
  const out: RecordMark[] = [];
  for (const mark of MARKS) {
    const season = bestMark(rosters, "season", mark.key, `シーズン${mark.label}`, mark.season, year);
    const career = bestMark(rosters, "career", mark.key, `通算${mark.label}`, mark.career, year);
    if (season) out.push(season);
    if (career) out.push(career);
  }
  return out;
};

/** 保存済みの最高を、今の成績で上回っていれば更新する */
export const mergeRecordMarks = (book: RecordsBook, live: RecordMark[]): RecordsBook => {
  const marks = [...book.marks];
  for (const row of live) {
    const idx = marks.findIndex((m) => m.scope === row.scope && m.key === row.key);
    if (idx < 0 || row.value > marks[idx].value) {
      if (idx >= 0) marks[idx] = row;
      else marks.push(row);
    }
  }
  return { ...book, marks, mlbAlumni: book.mlbAlumni ?? [] };
};

export const appendSeasonHonor = (book: RecordsBook, honor: SeasonHonor): RecordsBook => ({
  ...book,
  seasons: [honor, ...book.seasons.filter((s) => s.year !== honor.year)].slice(0, 40),
});

export const appendMlbAlumni = (book: RecordsBook, rows: MlbAlumnus[]): RecordsBook => {
  const ids = new Set(rows.map((r) => r.player.id));
  return {
    ...book,
    mlbAlumni: [...rows, ...(book.mlbAlumni ?? []).filter((r) => !ids.has(r.player.id))].slice(0, 240),
  };
};

export const mlbAlumniOfTeam = (book: RecordsBook, teamId: TeamId): Player[] =>
  (book.mlbAlumni ?? []).filter((row) => row.fromTeamId === teamId).map((row) => row.player);
