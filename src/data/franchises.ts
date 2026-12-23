/** league.ts と同じID体系（循環import回避のためここで定義） */
export type LeagueId = "central" | "pacific";
export type TeamId = "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "p1" | "p2" | "p3" | "p4" | "p5" | "p6";

/** チーム方針（試合ロジックへの自動反映は将来用。現状はデータ保持のみ） */
export type TeamPhilosophy =
  | "バランス型"
  | "粘り強い打線"
  | "投手・守備型"
  | "打撃型"
  | "長打型"
  | "機動力型"
  | "守備・走力型"
  | "データ野球型"
  | "粘り強い投手型"
  | "超攻撃型"
  | "総合力型"
  | "長打・剛速球型";

/** 球団能力（各0〜100） */
export interface FranchiseRatings {
  pitching: number;
  batting: number;
  defense: number;
  speed: number;
}

/**
 * 将来拡張用（未設定の値は試合処理に使わない）
 * - funds: 資金力
 * - popularity: 人気度
 * - history: 球団の歴史
 * - development: 選手育成力
 * - homeAdvantage: ホームアドバンテージ
 * - fanBase: ファン規模
 * - rivals: ライバル球団ID
 */
export interface FranchiseExtensions {
  funds?: number;
  popularity?: number;
  history?: string;
  development?: number;
  homeAdvantage?: number;
  fanBase?: number;
  rivals?: TeamId[];
}

export interface FranchiseDef extends FranchiseExtensions {
  /** 内部ID（セーブ・日程と一致） */
  id: TeamId;
  /** 表示用の通し番号 1〜12 */
  numberId: number;
  league: LeagueId;
  name: string;
  shortName: string;
  prefecture: string;
  parkName: string;
  /** HEX カラー */
  color: string;
  ratings: FranchiseRatings;
  philosophy: TeamPhilosophy;
}

const avg4 = (r: FranchiseRatings): number =>
  Math.round((r.pitching + r.batting + r.defense + r.speed) / 4);

/** 総合能力（投手・打撃・守備・走力の単純平均） */
export const franchiseOverall = (f: Pick<FranchiseDef, "ratings">): number => avg4(f.ratings);

/**
 * 架空12球団の一元定義。
 * ペリフェラル＝旧セ枠（c1〜c6）、アトランティック＝旧パ枠（p1〜p6）。
 */
export const FRANCHISES: FranchiseDef[] = [
  {
    id: "c1",
    numberId: 1,
    league: "central",
    name: "青森アップルバンクス",
    shortName: "バンクス",
    prefecture: "青森県",
    parkName: "アップルパーク",
    color: "#D94A42",
    ratings: { pitching: 72, batting: 73, defense: 72, speed: 70 },
    philosophy: "バランス型",
  },
  {
    id: "c2",
    numberId: 2,
    league: "central",
    name: "水戸ネバネバズ",
    shortName: "ネバネバ",
    prefecture: "茨城県",
    parkName: "ネバネバフィールド",
    color: "#D6A928",
    ratings: { pitching: 69, batting: 78, defense: 75, speed: 65 },
    philosophy: "粘り強い打線",
  },
  {
    id: "c3",
    numberId: 3,
    league: "central",
    name: "富山YKKクローザーズ",
    shortName: "クローズ",
    prefecture: "富山県",
    parkName: "YKKスタジアム",
    color: "#2774B8",
    ratings: { pitching: 86, batting: 65, defense: 85, speed: 65 },
    philosophy: "投手・守備型",
  },
  {
    id: "c4",
    numberId: 4,
    league: "central",
    name: "山梨シャトレーゼスイーツ",
    shortName: "スイーツ",
    prefecture: "山梨県",
    parkName: "スイーツパーク",
    color: "#E88BB4",
    ratings: { pitching: 66, batting: 87, defense: 66, speed: 70 },
    philosophy: "打撃型",
  },
  {
    id: "c5",
    numberId: 5,
    league: "central",
    name: "新潟亀田ハッピーズ",
    shortName: "ハッピー",
    prefecture: "新潟県",
    parkName: "ハッピードーム",
    color: "#E98235",
    ratings: { pitching: 68, batting: 88, defense: 65, speed: 63 },
    philosophy: "長打型",
  },
  {
    id: "c6",
    numberId: 6,
    league: "central",
    name: "滋賀レイクス",
    shortName: "レイクス",
    prefecture: "滋賀県",
    parkName: "レイクサイド球場",
    color: "#36A8C9",
    ratings: { pitching: 73, batting: 70, defense: 74, speed: 88 },
    philosophy: "機動力型",
  },
  {
    id: "p1",
    numberId: 7,
    league: "pacific",
    name: "鳥取サンドストームズ",
    shortName: "ストーム",
    prefecture: "鳥取県",
    parkName: "デザートフィールド",
    color: "#C69A43",
    ratings: { pitching: 74, batting: 65, defense: 84, speed: 86 },
    philosophy: "守備・走力型",
  },
  {
    id: "p2",
    numberId: 8,
    league: "pacific",
    name: "岡山ベネッセスカラーズ",
    shortName: "カラーズ",
    prefecture: "岡山県",
    parkName: "ベネッセスタジアム",
    color: "#3378CE",
    ratings: { pitching: 79, batting: 74, defense: 80, speed: 73 },
    philosophy: "データ野球型",
  },
  {
    id: "p3",
    numberId: 9,
    league: "pacific",
    name: "香川コシガアルズ",
    shortName: "コシガ",
    prefecture: "香川県",
    parkName: "うどんスタジアム",
    color: "#E7E2D4",
    ratings: { pitching: 84, batting: 70, defense: 77, speed: 68 },
    philosophy: "粘り強い投手型",
  },
  {
    id: "p4",
    numberId: 10,
    league: "pacific",
    name: "高知カツオファクトリーズ",
    shortName: "カツオ",
    prefecture: "高知県",
    parkName: "一本釣りスタジアム",
    color: "#B83232",
    ratings: { pitching: 63, batting: 91, defense: 62, speed: 75 },
    philosophy: "超攻撃型",
  },
  {
    id: "p5",
    numberId: 11,
    league: "pacific",
    name: "島根イズモゴッズ",
    shortName: "ゴッズ",
    prefecture: "島根県",
    parkName: "出雲神話スタジアム",
    color: "#8060A8",
    ratings: { pitching: 77, batting: 77, defense: 77, speed: 77 },
    philosophy: "総合力型",
  },
  {
    id: "p6",
    numberId: 12,
    league: "pacific",
    name: "鹿児島IHIロケッツ",
    shortName: "ロケッツ",
    prefecture: "鹿児島県",
    parkName: "ロケットフィールド",
    color: "#253D65",
    ratings: { pitching: 70, batting: 92, defense: 65, speed: 67 },
    philosophy: "長打・剛速球型",
  },
];

const byId = Object.fromEntries(FRANCHISES.map((f) => [f.id, f])) as Record<TeamId, FranchiseDef>;

export const getFranchise = (id: TeamId): FranchiseDef => byId[id] ?? FRANCHISES[0];

export const franchisesInLeague = (league: LeagueId): FranchiseDef[] =>
  FRANCHISES.filter((f) => f.league === league);

/** アクセント文字色（明るい背景色向け） */
export const franchiseContrastText = (hex: string): string => {
  const h = hex.replace("#", "");
  if (h.length !== 6) return "#ffffff";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#111111" : "#ffffff";
};
