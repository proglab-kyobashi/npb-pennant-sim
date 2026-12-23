import type { PlayKind } from "./commentary";

type Rng = () => number;

/** 実況用の言い方（log）と、打席結果欄用の短い言い方（short） */
export interface BattedBallLabel {
  log: string;
  short: string;
}

const pick = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

const SINGLES: readonly BattedBallLabel[] = [
  { log: "レフト前ヒット", short: "左前ヒット" },
  { log: "センター前ヒット", short: "中前ヒット" },
  { log: "ライト前ヒット", short: "右前ヒット" },
];
const INFIELD_SINGLES: readonly BattedBallLabel[] = [
  { log: "ショートへの内野安打", short: "内野安打" },
  { log: "サードへの内野安打", short: "内野安打" },
  { log: "セカンドへの内野安打", short: "内野安打" },
];
const DOUBLES: readonly BattedBallLabel[] = [
  { log: "レフト線への二塁打", short: "左翼線二塁打" },
  { log: "左中間を破る二塁打", short: "左中間二塁打" },
  { log: "右中間を破る二塁打", short: "右中間二塁打" },
  { log: "ライト線への二塁打", short: "右翼線二塁打" },
  { log: "センターオーバーの二塁打", short: "中越二塁打" },
];
const TRIPLES: readonly BattedBallLabel[] = [
  { log: "右中間を深々と破る三塁打", short: "右中間三塁打" },
  { log: "左中間を深々と破る三塁打", short: "左中間三塁打" },
  { log: "ライト線を破る三塁打", short: "右翼線三塁打" },
  { log: "センターオーバーの三塁打", short: "中越三塁打" },
];
const HOME_RUN_DIRECTIONS: readonly BattedBallLabel[] = [
  { log: "レフトスタンドへ", short: "左本塁打" },
  { log: "左中間スタンドへ", short: "左中本塁打" },
  { log: "バックスクリーンへ", short: "中本塁打" },
  { log: "右中間スタンドへ", short: "右中本塁打" },
  { log: "ライトスタンドへ", short: "右本塁打" },
];
const GROUNDERS: readonly BattedBallLabel[] = [
  { log: "ショートゴロ", short: "遊ゴロ" },
  { log: "セカンドゴロ", short: "二ゴロ" },
  { log: "サードゴロ", short: "三ゴロ" },
  { log: "ファーストゴロ", short: "一ゴロ" },
  { log: "ピッチャーゴロ", short: "投ゴロ" },
];
const FLIES: readonly BattedBallLabel[] = [
  { log: "レフトフライ", short: "左フライ" },
  { log: "センターフライ", short: "中フライ" },
  { log: "ライトフライ", short: "右フライ" },
  { log: "ショートフライ", short: "遊フライ" },
  { log: "セカンドフライ", short: "二フライ" },
  { log: "キャッチャーファウルフライ", short: "捕邪飛" },
  { log: "サードファウルフライ", short: "三邪飛" },
];
const LINERS: readonly BattedBallLabel[] = [
  { log: "ショートライナー", short: "遊ライナー" },
  { log: "セカンドライナー", short: "二ライナー" },
  { log: "サードライナー", short: "三ライナー" },
  { log: "ファーストライナー", short: "一ライナー" },
  { log: "センターライナー", short: "中ライナー" },
];

export const singleLabel = (rng: Rng = Math.random) => (rng() < 0.1 ? pick(INFIELD_SINGLES, rng) : pick(SINGLES, rng));
export const doubleLabel = (rng: Rng = Math.random) => pick(DOUBLES, rng);
export const tripleLabel = (rng: Rng = Math.random) => pick(TRIPLES, rng);
export const homeRunDirection = (rng: Rng = Math.random) => pick(HOME_RUN_DIRECTIONS, rng);

export const strikeoutLabel = (rng: Rng = Math.random): BattedBallLabel =>
  rng() < 0.65 ? { log: "空振り三振", short: "空振り三振" } : { log: "見逃し三振", short: "見逃し三振" };

/** 凡打の打球（ゴロ約5割・フライ約4割・ライナー約1割） */
export const outLabel = (rng: Rng = Math.random): BattedBallLabel => {
  const r = rng();
  if (r < 0.48) return pick(GROUNDERS, rng);
  if (r < 0.88) return pick(FLIES, rng);
  return pick(LINERS, rng);
};

/** 打席結果に応じた投球数の目安（申告敬遠は0球） */
export const pitchesForPlateAppearance = (kind: PlayKind, rng: Rng = Math.random): number => {
  const between = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  switch (kind) {
    case "strikeout": return between(3, 8);
    case "walk": return between(4, 8);
    case "intentionalWalk": return 0;
    case "hitByPitch": return between(1, 5);
    case "strategy": return between(1, 3);
    default: return between(1, 6);
  }
};