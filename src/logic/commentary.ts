/** ダメ押しと表現し始める回 */
const INSURANCE_RUN_INNING = 8;
/** ノーヒット・パーフェクト継続を伝え始める回 */
const NO_HIT_WATCH_INNING = 6;

export type PlayKind =
  | "single"
  | "double"
  | "triple"
  | "homeRun"
  | "walk"
  | "hitByPitch"
  | "intentionalWalk"
  | "strikeout"
  | "out"
  | "error"
  | "strategy";

export interface BasesOccupied {
  first: boolean;
  second: boolean;
  third: boolean;
}

/** 半イニングの流れ（このプレー後の値） */
export interface HalfInningFlow {
  key: string;
  batters: number;
  /** 出塁（本塁打・エラー出塁を含む）した打者数 */
  reached: number;
  runs: number;
  hitStreak: number;
}

export const emptyHalfInningFlow = (key: string): HalfInningFlow => ({
  key,
  batters: 0,
  reached: 0,
  runs: 0,
  hitStreak: 0,
});

export interface BatterGameLine {
  hits: number;
  doubles: number;
  triples: number;
  homeRuns: number;
  rbis: number;
}

export interface PlayCommentaryInput {
  kind: PlayKind;
  isHit: boolean;
  inning: number;
  outsBefore: number;
  outsAfter: number;
  basesBefore: BasesOccupied;
  /** 3アウト時点で塁に残った走者数 */
  runnersLeft: number;
  runs: number;
  battingBefore: number;
  fieldingScore: number;
  battingTeamName: string;
  /** 打撃側チームのこの試合の安打数（プレー後） */
  teamHitsAfter: number;
  /** 打撃側チームのこの試合の出塁者数（プレー後） */
  teamReachedAfter: number;
  half: HalfInningFlow;
  batterBefore: BatterGameLine;
  batterAfter: BatterGameLine;
  /** 投手のこの試合の奪三振（プレー後） */
  pitcherStrikeouts: number;
  /** 投手の連続奪三振（プレー後） */
  pitcherStrikeoutStreak: number;
  isLeadoffOfGame: boolean;
  isWalkOff: boolean;
}

export const runnersCount = (b: BasesOccupied) => Number(b.first) + Number(b.second) + Number(b.third);
const isBasesLoaded = (b: BasesOccupied) => b.first && b.second && b.third;
const hasScoringPosition = (b: BasesOccupied) => b.second || b.third;

/** 塁上の走者数から本塁打の呼び名を決める */
export const homeRunName = (runnersOn: number): string => {
  if (runnersOn >= 3) return "満塁ホームラン";
  if (runnersOn === 2) return "スリーランホームラン";
  if (runnersOn === 1) return "ツーランホームラン";
  return "ソロホームラン";
};

/**
 * 得点したときの試合状況を実況文にする（先制・追加点・ダメ押し・反撃・同点・勝ち越し・逆転）。
 * battingBefore / fieldingScore は得点前のスコア。
 */
export const describeScoringSituation = (
  battingBefore: number,
  fieldingScore: number,
  runs: number,
  inning: number,
): string => {
  if (runs <= 0) return "";
  const after = battingBefore + runs;
  const drama = inning >= 10 ? "延長戦で" : inning >= 9 ? "土壇場で" : "";

  if (battingBefore === 0 && fieldingScore === 0) {
    if (inning >= 7) return runs === 1 ? "終盤に均衡を破る先制点！" : `終盤に均衡を破る${runs}点先制！`;
    return runs === 1 ? "先制点！" : `${runs}点を先制！`;
  }
  if (battingBefore > fieldingScore) {
    const lead = after - fieldingScore;
    if (inning >= INSURANCE_RUN_INNING) return `ダメ押しの${runs}点！（${lead}点リード）`;
    if (runs >= 3) return `${runs}点追加で突き放した！（${lead}点リード）`;
    return runs === 1 ? `追加点！（${lead}点リード）` : `${runs}点追加！（${lead}点リード）`;
  }
  if (battingBefore === fieldingScore) {
    return `${drama}勝ち越し！（${after - fieldingScore}点リード）`;
  }
  const deficit = fieldingScore - battingBefore;
  if (after < fieldingScore) {
    const left = fieldingScore - after;
    return left === 1 ? `${runs}点を返し1点差に詰め寄る！` : `${runs}点を返す！（${left}点差）`;
  }
  if (after === fieldingScore) {
    if (deficit >= 3) return `${drama}${deficit}点差を追いついた！同点！`;
    return runs === 1 ? `${drama}同点！` : `${drama}${runs}点を返して同点！`;
  }
  const lead = after - fieldingScore;
  return deficit >= 3 ? `${drama}${deficit}点差をひっくり返す大逆転！（${lead}点リード）` : `${drama}逆転！（${lead}点リード）`;
};

/** サヨナラの決まり方を実況文にする */
export const describeWalkOff = (kind: PlayKind, runs: number, wasBehind: boolean, basesLoaded: boolean): string => {
  const comeback = wasBehind ? "逆転" : "";
  if (kind === "homeRun") return `${comeback}${basesLoaded ? "満塁" : ""}サヨナラホームラン！！`;
  if (kind === "walk" || kind === "intentionalWalk") return `押し出しでサヨナラ！！`;
  if (kind === "hitByPitch") return `押し出し死球でサヨナラ！！`;
  if (kind === "error") return `${comeback}サヨナラエラー！！`;
  if (kind === "single" || kind === "double" || kind === "triple") {
    return `${comeback}${runs >= 2 ? `${runs}点` : ""}サヨナラタイムリー！！`;
  }
  return `${comeback}サヨナラゲーム！！`;
};

const timelyName = (kind: PlayKind) =>
  kind === "double" ? "タイムリーツーベース" : kind === "triple" ? "タイムリースリーベース" : "タイムリーヒット";

const singlesOf = (b: BatterGameLine) => Math.max(0, b.hits - b.doubles - b.triples - b.homeRuns);
const cycleTypes = (b: BatterGameLine) =>
  [singlesOf(b) > 0, b.doubles > 0, b.triples > 0, b.homeRuns > 0];
const CYCLE_LABELS = ["単打", "二塁打", "三塁打", "本塁打"];

/** 盗塁の実況。成功と失敗を短く伝える */
export const describeSteal = (runnerName: string, baseLabel: string, success: boolean): string =>
  success
    ? `【実況】${runnerName}、${baseLabel}へ盗塁成功！`
    : `【実況】${runnerName}の${baseLabel}盗塁は失敗。タッチアウト！`;

/** 負傷交代の実況 */
export const describeInjury = (message: string): string =>
  message.startsWith("【実況】") ? message : `【実況】${message.replace(/^【負傷】/, "負傷。")}`;

/** 1プレーの実況（決まり方・試合状況・個人記録・攻撃の流れ・投手・イニング終了） */
export const describePlay = (input: PlayCommentaryInput): string[] => {
  const {
    kind, isHit, inning, outsBefore, outsAfter, basesBefore, runs, half,
    batterBefore, batterAfter, isWalkOff,
  } = input;
  const out: string[] = [];
  const isWalkKind = kind === "walk" || kind === "hitByPitch" || kind === "intentionalWalk";

  // 決まり方
  if (kind === "homeRun") {
    if (input.isLeadoffOfGame) out.push("初回先頭打者ホームラン！");
    if (isBasesLoaded(basesBefore)) out.push("グランドスラム！");
    if (batterAfter.homeRuns >= 3) out.push(`1試合${batterAfter.homeRuns}本塁打の大爆発！`);
    else if (batterAfter.homeRuns === 2) out.push("この試合2本目のホームラン！");
  } else if (runs > 0 && !isWalkOff) {
    if (kind === "single" || kind === "double" || kind === "triple") {
      const twoOut = outsBefore === 2 ? "ツーアウトからの" : "";
      const sweep = isBasesLoaded(basesBefore) && runs >= 3 ? "走者一掃の" : "";
      const count = runs >= 2 && !sweep ? `${runs}点` : "";
      out.push(`${twoOut}${sweep}${count}${timelyName(kind)}！`);
    } else if (isWalkKind) {
      out.push(kind === "hitByPitch" ? "押し出し死球！" : kind === "intentionalWalk" ? "敬遠策が裏目、押し出し！" : "押し出し！");
    } else if (kind === "error") {
      out.push("エラーの間に得点！");
    } else if (kind === "out") {
      out.push("アウトの間に得点！");
    }
  }

  // 試合状況
  if (runs > 0 && !isWalkOff) {
    out.push(describeScoringSituation(input.battingBefore, input.fieldingScore, runs, inning));
  }

  // 打者の記録
  if (isHit) {
    const before = cycleTypes(batterBefore).filter(Boolean).length;
    const after = cycleTypes(batterAfter);
    const afterCount = after.filter(Boolean).length;
    if (afterCount === 4 && before < 4) {
      out.push("サイクルヒット達成！！");
    } else if (afterCount === 3 && before < 3) {
      out.push(`サイクルヒットに王手！（あと${CYCLE_LABELS[after.indexOf(false)]}）`);
    }
    if (batterAfter.hits === 3) out.push("猛打賞！");
    else if (batterAfter.hits >= 4) out.push(`1試合${batterAfter.hits}安打の固め打ち！`);
    if (input.teamHitsAfter === 1 && inning >= 4) out.push(`${input.battingTeamName}、待望のチーム初ヒット！`);
  }
  if (batterAfter.rbis >= 4 && batterAfter.rbis > batterBefore.rbis) {
    out.push(`この試合${batterAfter.rbis}打点の大活躍！`);
  }

  // 攻撃の流れ
  if (isHit && half.hitStreak >= 3) out.push(`${half.hitStreak}連打！`);
  if (runs > 0 && half.runs > runs && half.runs >= 3) {
    out.push(half.runs >= 5 ? `この回${half.runs}点目！ビッグイニング！` : `この回${half.runs}点目！`);
  }
  if (half.batters === 10) out.push("打者一巡の猛攻！");

  // 投手
  const isThreeUpThreeDown = outsAfter >= 3 && !isWalkOff && half.batters === 3 && half.reached === 0;
  if (kind === "strikeout") {
    const streak = input.pitcherStrikeoutStreak;
    if (streak >= 3 && !(isThreeUpThreeDown && streak === 3)) out.push(`${streak}者連続三振！`);
    if (input.pitcherStrikeouts === 10) out.push("2桁奪三振！");
    else if (input.pitcherStrikeouts > 10) out.push(`この試合${input.pitcherStrikeouts}個目の奪三振！`);
  }

  // イニング終了
  if (outsAfter >= 3 && !isWalkOff) {
    if (isThreeUpThreeDown) {
      out.push(input.pitcherStrikeoutStreak >= 3 ? "三者連続三振でチェンジ！" : "三者凡退！");
    } else if (half.runs === 0 && isBasesLoaded(basesBefore)) {
      out.push(kind === "strikeout" ? "満塁のピンチを三振で切り抜けた！" : "満塁のピンチを無失点で切り抜けた！");
    } else if (half.runs === 0 && hasScoringPosition(basesBefore)) {
      out.push(kind === "strikeout" ? "ピンチを三振で切り抜けた！" : "ピンチをしのいだ！");
    }
    if (input.runnersLeft >= 2) out.push(`（${input.runnersLeft}者残塁）`);

    if (inning >= NO_HIT_WATCH_INNING && input.teamHitsAfter === 0) {
      const scoreless = input.battingBefore + runs === 0;
      if (input.teamReachedAfter === 0) out.push(`【${input.battingTeamName}は${inning}回までパーフェクトに抑えられている】`);
      else if (scoreless) out.push(`【${input.battingTeamName}は${inning}回までノーヒットノーラン】`);
      else out.push(`【${input.battingTeamName}は${inning}回まで無安打】`);
    }
  }

  return out.filter(Boolean);
};

export interface GameEndInput {
  winnerName: string;
  winnerScore: number;
  loserScore: number;
  loserHits: number;
  loserReached: number;
  inning: number;
}

/** 試合終了時の総括 */
export const describeGameEnd = (g: GameEndInput): string => {
  const margin = g.winnerScore - g.loserScore;
  if (g.loserScore === 0 && g.loserReached === 0) return `${g.winnerName}、完全試合達成！！`;
  if (g.loserScore === 0 && g.loserHits === 0) return `${g.winnerName}、ノーヒットノーラン達成！！`;
  if (g.inning >= 10) return `${g.winnerName}が延長${g.inning}回の熱戦を制した！`;
  if (g.loserScore === 0) return `${g.winnerName}の完封勝ち！`;
  if (margin >= 7) return `${g.winnerName}の大勝！`;
  if (margin === 1) return `${g.winnerName}が1点差の接戦を制した！`;
  return `${g.winnerName}の勝利！`;
};
