import type { CareerPhase, GrowthType, Player, PlayStyle } from "../types/baseball";

type Rng = () => number;

export const GROWTH_TYPES: GrowthType[] = ["早熟", "標準", "晩成", "持続"];
export const FIELDER_PLAY_STYLES: PlayStyle[] = ["巧打型", "長打型", "走塁型", "万能型"];
export const PITCHER_PLAY_STYLES: PlayStyle[] = ["速球派", "技巧派", "変化球派", "万能型"];

export const PLAY_STYLE_BONUS = 1.04;
export const AGE_MIN = 18;
export const AGE_MAX = 42;

const isPitcherPlayer = (p: Player) => !!(p.isPitcher || p.position === "投");

const hashId = (id: string): number => {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

const clampAge = (age: number) => Math.max(AGE_MIN, Math.min(AGE_MAX, Math.round(age)));

const ageFromHash = (p: Player): number => {
  const h = hashId(p.id || p.name || "player");
  if (p.rosterStatus === "育成") return 18 + (h % 6);
  if (p.isForeign) return 24 + (h % 17);
  return 18 + (h % 21);
};

const growthTypeFromHash = (p: Player): GrowthType => GROWTH_TYPES[hashId(`${p.id}:growth`) % GROWTH_TYPES.length];

/** 新規選手の年齢。日本人はおおむね18〜38、外国人はやや高め、育成は若め */
export const rollPlayerAge = (p: Player, rng: Rng = Math.random): number => {
  if (p.rosterStatus === "育成") return 18 + Math.floor(rng() * 6);
  if (p.isForeign) return 24 + Math.floor(rng() * 17);
  const band = rng();
  if (band < 0.16) return 18 + Math.floor(rng() * 4);
  if (band < 0.78) return 22 + Math.floor(rng() * 11);
  return 33 + Math.floor(rng() * 6);
};

export const rollGrowthType = (rng: Rng = Math.random): GrowthType => {
  const r = rng();
  if (r < 0.22) return "早熟";
  if (r < 0.62) return "標準";
  if (r < 0.84) return "晩成";
  return "持続";
};

/** 能力からプレースタイルを決める。差が小さいときは万能型 */
export const derivePlayStyle = (p: Player): PlayStyle => {
  if (isPitcherPlayer(p)) {
    const velo = p.pitchVelo ?? 0;
    const control = p.pitchControl ?? 0;
    const movement = p.pitchMovement ?? 0;
    const ranked = [
      { style: "速球派" as const, value: velo },
      { style: "技巧派" as const, value: control },
      { style: "変化球派" as const, value: movement },
    ].sort((a, b) => b.value - a.value);
    if (ranked[0].value - ranked[1].value < 8) return "万能型";
    return ranked[0].style;
  }
  const ranked = [
    { style: "巧打型" as const, value: p.contact || 0 },
    { style: "長打型" as const, value: p.power || 0 },
    { style: "走塁型" as const, value: p.speed || 0 },
  ].sort((a, b) => b.value - a.value);
  if (ranked[0].value - ranked[1].value < 8) return "万能型";
  return ranked[0].style;
};

export const getPlayerAge = (p: Player): number =>
  typeof p.age === "number" ? clampAge(p.age) : ageFromHash(p);

export const getGrowthType = (p: Player): GrowthType =>
  p.growthType && GROWTH_TYPES.includes(p.growthType) ? p.growthType : growthTypeFromHash(p);

/** 早熟だけ全盛期が短く、標準・晩成・持続は短くない */
export const isShortPeak = (growthType: GrowthType): boolean => growthType === "早熟";

export const getPeakAgeRange = (growthType: GrowthType): { start: number; end: number } => {
  if (growthType === "早熟") return { start: 21, end: 27 };
  if (growthType === "晩成") return { start: 26, end: 33 };
  if (growthType === "持続") return { start: 20, end: 35 };
  return { start: 22, end: 30 };
};

export const getPeakSpanLabel = (growthType: GrowthType): string =>
  isShortPeak(growthType) ? "全盛期が短い" : "全盛期が短くない";

/** 年齢と成長タイプから、成長期・全盛期・衰退期を決める */
export const getCareerPhase = (age: number, growthType: GrowthType): CareerPhase => {
  if (growthType === "早熟") {
    if (age <= 20) return "成長期";
    if (age <= 27) return "全盛期";
    return "衰退期";
  }
  if (growthType === "晩成") {
    if (age <= 25) return "成長期";
    if (age <= 33) return "全盛期";
    return "衰退期";
  }
  if (growthType === "持続") {
    if (age <= 19) return "成長期";
    if (age <= 35) return "全盛期";
    return "衰退期";
  }
  if (age <= 21) return "成長期";
  if (age <= 30) return "全盛期";
  return "衰退期";
};

export const getPlayerCareerPhase = (p: Player): CareerPhase =>
  getCareerPhase(getPlayerAge(p), getGrowthType(p));

export const getPlayStyle = (p: Player): PlayStyle => p.playStyle ?? derivePlayStyle(p);

export const formatPlayerProfile = (p: Player): string =>
  `${getPlayerAge(p)}歳 ${getPlayStyle(p)} ${getGrowthType(p)} ${getPlayerCareerPhase(p)}`;

/**
 * 欠けている年齢・成長タイプを埋め、プレースタイルを今の能力に合わせる。
 * rng があるときは新規向けに振り直し、ないときは id から決めて既存セーブを安定させる。
 */
export const ensurePlayerProfile = (p: Player, rng?: Rng): Player => {
  const age = typeof p.age === "number" ? clampAge(p.age) : rng ? rollPlayerAge(p, rng) : ageFromHash(p);
  const growthType =
    p.growthType && GROWTH_TYPES.includes(p.growthType) ? p.growthType : rng ? rollGrowthType(rng) : growthTypeFromHash(p);
  return {
    ...p,
    age,
    growthType,
    playStyle: derivePlayStyle(p),
  };
};

export const assignPlayerProfiles = (roster: Player[], rng?: Rng): Player[] =>
  roster.map((p) => ensurePlayerProfile(p, rng));

type StyleStat = "contact" | "power" | "speed" | "pitchVelo" | "pitchControl" | "pitchMovement";

/** プレースタイルによる得意能力の小さな補正。万能型は補正なし */
export const getPlayStyleAbilityMult = (p: Player, stat: StyleStat): number => {
  const style = getPlayStyle(p);
  if (style === "巧打型" && stat === "contact") return PLAY_STYLE_BONUS;
  if (style === "長打型" && stat === "power") return PLAY_STYLE_BONUS;
  if (style === "走塁型" && stat === "speed") return PLAY_STYLE_BONUS;
  if (style === "速球派" && stat === "pitchVelo") return PLAY_STYLE_BONUS;
  if (style === "技巧派" && stat === "pitchControl") return PLAY_STYLE_BONUS;
  if (style === "変化球派" && stat === "pitchMovement") return PLAY_STYLE_BONUS;
  return 1;
};

export const styledAbility = (p: Player, stat: StyleStat, base?: number): number =>
  (base ?? ((p[stat] as number | undefined) ?? 0)) * getPlayStyleAbilityMult(p, stat);
