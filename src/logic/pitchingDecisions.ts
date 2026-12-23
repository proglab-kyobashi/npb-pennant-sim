/** 1人の投手の登板（登板順に並べる） */
export interface PitcherAppearance {
  id: string;
  isStarter: boolean;
  /** 登板したときの自チームのリード（マイナスはビハインド） */
  entryLead: number;
  /** 降板したときの自チームのリード。最後まで投げた投手は試合終了時のリード */
  exitLead: number;
  /** この試合で取ったアウト数 */
  outs: number;
}

export interface DecisionInput {
  /** 勝ったチーム。引き分けは null */
  winner: "A" | "B" | null;
  appearances: { A: PitcherAppearance[]; B: PitcherAppearance[] };
  /** 最後に勝ち越した場面：勝ち越したチームの投手と、勝ち越しを許した投手 */
  goAhead: { winPitcherId: string | null; lossPitcherId: string | null };
  /** 各チームが許した失点 */
  runsAllowed: { A: number; B: number };
}

export interface PitchingDecisions {
  winId: string | null;
  lossId: string | null;
  saveId: string | null;
  holdIds: string[];
  startIds: string[];
  completeGameIds: string[];
  shutoutIds: string[];
}

/** 先発が勝ち投手になるのに必要なアウト数（5回） */
export const STARTER_WIN_OUTS = 15;

/**
 * 勝ち・負け・セーブ・ホールド・完投・完封を公式記録に近い形で決める。
 * - 勝ち：最後に勝ち越したときのチームの投手。ただし先発は5回以上投げていなければ、最も長く投げた救援に勝ちが付く
 * - 負け：最後に勝ち越しを許した投手
 * - セーブ：勝ったチームの最後の投手（勝ち投手を除く）が、3点差以内で登板して1回以上、または3回以上投げた
 * - ホールド：最後の投手・勝ち投手以外の救援が、3点差以内のリードで登板し、アウトを取ってリードを保ったまま降板
 * - 完投：1人で最後まで投げた先発。完封は完投して無失点
 */
export const decidePitchingRecords = (input: DecisionInput): PitchingDecisions => {
  const { winner, appearances, goAhead, runsAllowed } = input;
  const result: PitchingDecisions = {
    winId: null,
    lossId: null,
    saveId: null,
    holdIds: [],
    startIds: [],
    completeGameIds: [],
    shutoutIds: [],
  };

  for (const sym of ["A", "B"] as const) {
    const apps = appearances[sym];
    const starter = apps.find((a) => a.isStarter);
    if (starter) result.startIds.push(starter.id);
    if (apps.length === 1 && starter) {
      result.completeGameIds.push(starter.id);
      if (runsAllowed[sym] === 0) result.shutoutIds.push(starter.id);
    }
  }

  if (winner) {
    const loser = winner === "A" ? "B" : "A";
    const winApps = appearances[winner];
    let winId = goAhead.winPitcherId;
    const winApp = winApps.find((a) => a.id === winId);
    if (!winApp) winId = winApps[0]?.id ?? null;
    if (winApp?.isStarter && winApp.outs < STARTER_WIN_OUTS) {
      const relievers = winApps.filter((a) => !a.isStarter);
      const best = relievers.reduce<PitcherAppearance | undefined>((b, a) => (!b || a.outs > b.outs ? a : b), undefined);
      if (best) winId = best.id;
    }
    result.winId = winId;
    result.lossId = goAhead.lossPitcherId ?? appearances[loser][0]?.id ?? null;

    const finisher = winApps[winApps.length - 1];
    if (finisher && finisher.id !== winId && !finisher.isStarter && finisher.entryLead >= 1
      && ((finisher.entryLead <= 3 && finisher.outs >= 3) || finisher.outs >= 9)) {
      result.saveId = finisher.id;
    }
  }

  for (const sym of ["A", "B"] as const) {
    const apps = appearances[sym];
    apps.forEach((a, i) => {
      const isLast = i === apps.length - 1;
      if (a.isStarter || isLast || a.id === result.winId || a.id === result.saveId) return;
      if (a.entryLead >= 1 && a.entryLead <= 3 && a.outs >= 1 && a.exitLead >= 1) result.holdIds.push(a.id);
    });
  }
  return result;
};
