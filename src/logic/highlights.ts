import type { LogEntry } from "../types/baseball";

export interface HighlightPlay {
  index: number;
  inning: string;
  batter: string;
  result: string;
  score: string;
}

const isHighlight = (row: LogEntry): boolean => {
  if ((row.runs || 0) > 0) return true;
  const text = row.result || "";
  return text.includes("ホームラン") || text.includes("本塁打") || text.includes("サヨナラ") || text.includes("試合終了");
};

/** 得点・本塁打・サヨナラ・試合終了を見どころとして抜き出す */
export const pickHighlights = (log: LogEntry[]): HighlightPlay[] =>
  log
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => isHighlight(row))
    .map(({ row, index }) => ({
      index,
      inning: row.inning,
      batter: row.batter,
      result: row.result,
      score: row.score,
    }));

/** 試合中の短い見出し。本塁打・サヨナラ・試合終了だけ */
export const liveHighlightLabel = (resultLog: string, gameEnded: boolean): string | null => {
  if (resultLog.includes("サヨナラ")) return "サヨナラ";
  if (resultLog.includes("ホームラン") || resultLog.includes("本塁打")) return "ホームラン";
  if (gameEnded) return "試合終了";
  return null;
};
