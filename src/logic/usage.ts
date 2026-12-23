import type { FielderUsage, Player, RelieverUsage, StarterUsage } from "../types/baseball";
import { getPitchingAbilityScore } from "./pitcherRoles";

export interface UsageOption<T extends string> {
  value: T;
  label: string;
  desc: string;
}

export const STARTER_USAGES: UsageOption<StarterUsage>[] = [
  { value: "condition", label: "調子次第", desc: "調子や球威に応じて降板のタイミングを調整する" },
  { value: "complete", label: "完投", desc: "ホールド・セーブがつく場面でも最後まで投げさせやすい" },
  { value: "staminaLimit", label: "スタミナ限界", desc: "スタミナが限界になるギリギリまで続投させる" },
  { value: "staminaSave", label: "スタミナ温存", desc: "スタミナに余裕があっても早めに中継ぎへ交代する" },
  { value: "win", label: "勝利投手", desc: "5回を投げてリードしていれば降板し、勝ち投手の権利を得やすい" },
];

export const RELIEVER_USAGES: UsageOption<RelieverUsage>[] = [
  { value: "omakase", label: "おまかせ", desc: "戦況に応じて自動で割り振る" },
  { value: "ace", label: "中継ぎエース", desc: "終盤の接戦で最優先。回またぎもする" },
  { value: "close", label: "接戦時", desc: "リード・同点の1〜3点差のシビアな場面で投入" },
  { value: "closer", label: "守護神", desc: "9回以降のリード（セーブがつく場面）で登板" },
  { value: "behind", label: "ビハインドでも", desc: "リードされている展開で登板し、火消しやイニング消化を担う" },
  { value: "mopUp", label: "敗戦処理", desc: "大差の展開で登板し、勝ちパターンを温存する" },
  { value: "onePoint", label: "ワンポイント", desc: "ピンチで左打者を抑えるために1人だけ投げる" },
];

export const FIELDER_USAGES: UsageOption<FielderUsage>[] = [
  { value: "regular", label: "レギュラー", desc: "原則として毎試合スタメンで出場する" },
  { value: "slumpSwap", label: "不調時入れ替え", desc: "不調・絶不調になったら控えとスタメンを入れ替える" },
  { value: "condition", label: "調子次第", desc: "本人の調子が悪い、または控えの調子が良いときに入れ替える" },
  { value: "vsLeft", label: "対左専用", desc: "相手の先発が左投手のときだけスタメン" },
  { value: "vsRight", label: "対右専用", desc: "相手の先発が右投手のときだけスタメン" },
  { value: "pinchHitter", label: "代打", desc: "チャンスで最優先に代打で送る（代打の切り札）" },
  { value: "pinchRunner", label: "代走", desc: "終盤の勝負どころで代走に送る" },
];

export const usageLabel = (options: UsageOption<string>[], value: string | undefined) =>
  options.find((o) => o.value === value)?.label ?? "";

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const isFirstTeam = (p: Player) => (p.rosterStatus || "二軍") === "一軍";

export const getStarterUsage = (p: Player | undefined): StarterUsage => p?.starterUsage ?? "condition";
export const getRelieverUsage = (p: Player | undefined): RelieverUsage => p?.relieverUsage ?? "omakase";
export const getFielderUsage = (p: Player | undefined): FielderUsage => p?.fielderUsage ?? "condition";

/** 完投型の目安：完投5以上かつ先発登板に対する完投率20%以上 */
export const isCompleteGameType = (p: Player): boolean => {
  const cg = p.stats?.pitchCompleteGames ?? 0;
  const starts = p.stats?.pitchStarts ?? 0;
  return cg >= 5 && starts > 0 && cg / starts >= 0.2;
};

const battingScore = (p: Player) => (p.contact || 0) + (p.power || 0) * 0.8;

/**
 * 起用設定が未設定の選手に、能力と役割から初期値を割り振る（設定済みの選手は変えない）。
 * lineupIds は今のスタメン（野手はレギュラーになる）。
 */
export const assignDefaultUsages = (roster: Player[], lineupIds: Iterable<string>): Player[] => {
  const lineup = new Set(lineupIds);
  const next = roster.map((p) => ({ ...p }));
  const pitchers = next.filter(isPitcher);
  const fielders = next.filter((p) => !isPitcher(p));

  const firstTeamFirst = (a: Player, b: Player) => Number(isFirstTeam(b)) - Number(isFirstTeam(a));

  // 先発：最もスタミナのある一軍の先発はスタミナ限界、スタミナの低い先発は温存、ほかは調子次第
  const starters = pitchers.filter((p) => p.pitcherRole === "先発");
  if (!starters.some((p) => p.starterUsage === "staminaLimit")) {
    const iron = starters
      .filter((p) => !p.starterUsage)
      .sort((a, b) => firstTeamFirst(a, b) || (b.pitchStamina ?? 50) - (a.pitchStamina ?? 50))[0];
    if (iron) iron.starterUsage = "staminaLimit";
  }
  for (const p of starters) {
    if (!p.starterUsage) p.starterUsage = (p.pitchStamina ?? 50) < 45 ? "staminaSave" : "condition";
  }

  const relievers = pitchers
    .filter((p) => p.pitcherRole !== "先発")
    .sort((a, b) => firstTeamFirst(a, b) || getPitchingAbilityScore(b) - getPitchingAbilityScore(a));
  const has = (u: RelieverUsage) => relievers.some((p) => p.relieverUsage === u);
  const unset = () => relievers.filter((p) => !p.relieverUsage);
  for (const p of unset()) if (p.pitcherRole === "抑え") p.relieverUsage = "closer";
  if (!has("ace")) {
    const best = unset()[0];
    if (best) best.relieverUsage = "ace";
  }
  for (const p of unset()) if (p.pitcherRole === "セットアッパー") p.relieverUsage = "close";
  if (!has("close")) for (const p of unset().slice(0, 2)) p.relieverUsage = "close";
  if (!has("onePoint")) {
    const lefty = unset().find((p) => p.throws === "左");
    if (lefty) lefty.relieverUsage = "onePoint";
  }
  if (!has("behind")) {
    const long = [...unset()].sort((a, b) => firstTeamFirst(a, b) || (b.pitchStamina ?? 50) - (a.pitchStamina ?? 50))[0];
    if (long) long.relieverUsage = "behind";
  }
  if (!has("mopUp")) {
    const weakest = unset().filter(isFirstTeam).at(-1) ?? unset().at(-1);
    if (weakest) weakest.relieverUsage = "mopUp";
  }
  for (const p of unset()) p.relieverUsage = "omakase";

  // 野手：スタメンはレギュラー。一軍の控えから俊足を代走、打力の高い選手を代打に。ほかは調子次第
  for (const p of fielders) if (!p.fielderUsage && lineup.has(p.id)) p.fielderUsage = "regular";
  const bench = fielders.filter((p) => !p.fielderUsage);
  const firstBench = bench.filter(isFirstTeam);
  if (!fielders.some((p) => p.fielderUsage === "pinchRunner")) {
    const runners = firstBench.filter((p) => (p.speed || 0) >= 75).sort((a, b) => (b.speed || 0) - (a.speed || 0)).slice(0, 1);
    for (const p of runners) p.fielderUsage = "pinchRunner";
  }
  if (!fielders.some((p) => p.fielderUsage === "pinchHitter")) {
    const hitters = firstBench.filter((p) => !p.fielderUsage).sort((a, b) => battingScore(b) - battingScore(a)).slice(0, 2);
    for (const p of hitters) p.fielderUsage = "pinchHitter";
  }
  for (const p of bench) if (!p.fielderUsage) p.fielderUsage = "condition";

  return next;
};
