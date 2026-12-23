import { buildNpb2027ScheduleDays, NPB_2027_YEAR } from "../data/npb2027Schedule";
import {
  ALL_TEAM_IDS,
  CENTRAL_TEAM_IDS,
  PACIFIC_TEAM_IDS,
  type TeamId,
} from "./league";
import type { ScheduleStage } from "./postseason";

export { NPB_2027_YEAR };

/** 1試合（ホーム＝後攻） */
export interface ScheduledGame {
  id: string;
  homeId: TeamId;
  awayId: TeamId;
  /** 交流戦なら true */
  interleague: boolean;
  /** 同一カード内の何戦目か（1始まり） */
  cardGame?: number;
  /** 同一カードの試合数（基本3） */
  cardLength?: number;
  /** レギュラー以外（練習試合・CS・日本シリーズ） */
  stage?: ScheduleStage;
  /** CS の所属リーグ */
  seriesLeague?: "central" | "pacific";
}

/** 試合日の天候（抽選比率 晴れ6：雨1：曇り3） */
export type DayWeather = "晴れ" | "雨" | "曇り";

/** 旧固定比率（季節なしフォールバック） */
export const WEATHER_WEIGHTS = { 晴れ: 6, 雨: 1, 曇り: 3 } as const;
export const WEATHER_EMOJI: Record<DayWeather, string> = {
  晴れ: "☀",
  雨: "🌧",
  曇り: "☁",
};

/**
 * 日本の春夏秋冬（太平洋側・NPBシーズン）に寄せた月別天候重み。
 * 6月梅雨・9月台風期は雨多め、冬〜早春・真夏は晴れ寄り。
 */
export const MONTH_WEATHER_WEIGHTS: Record<number, { 晴れ: number; 雨: number; 曇り: number }> = {
  1: { 晴れ: 6, 雨: 1, 曇り: 3 }, // 冬：乾燥・晴れ多め
  2: { 晴れ: 6, 雨: 1, 曇り: 3 },
  3: { 晴れ: 5, 雨: 2, 曇り: 3 }, // 春先
  4: { 晴れ: 5, 雨: 2, 曇り: 3 }, // 開幕期
  5: { 晴れ: 4, 雨: 3, 曇り: 3 }, // 梅雨入り前
  6: { 晴れ: 2, 雨: 5, 曇り: 3 }, // 梅雨
  7: { 晴れ: 4, 雨: 3, 曇り: 3 }, // 梅雨明け〜盛夏
  8: { 晴れ: 6, 雨: 2, 曇り: 2 }, // 真夏：晴れ多い（夕立は雨枠）
  9: { 晴れ: 3, 雨: 4, 曇り: 3 }, // 秋雨・台風
  10: { 晴れ: 5, 雨: 2, 曇り: 3 }, // 秋晴れ
  11: { 晴れ: 5, 雨: 2, 曇り: 3 },
  12: { 晴れ: 5, 雨: 1, 曇り: 4 }, // 冬入り
};

/** 雨天日の自動試合で雨天コールドになる確率（ごくまれ・1試合につき1回判定） */
export const RAIN_CALLED_CHANCE = 0.018;
/** 手動試合：5回裏終了以降の各イニング終了時の判定確率（積み上がってもごくまれ） */
export const RAIN_CALLED_CHANCE_PER_INNING = 0.004;

export const weatherWeightsForMonth = (month1to12: number) =>
  MONTH_WEATHER_WEIGHTS[month1to12] ?? WEATHER_WEIGHTS;

/** 天候が試合に与える補正 */
export interface WeatherGameMods {
  /** 打撃・得点期待値 */
  offenseMult: number;
  /** 投手制球 */
  controlMult: number;
  /** 本塁打 */
  hrMult: number;
  /** エラー率 */
  errorMult: number;
  /** 走塁・盗塁 */
  speedMult: number;
  /** UI用の短い説明 */
  effectLabel: string;
}

export const getWeatherGameMods = (weather: DayWeather): WeatherGameMods => {
  switch (weather) {
    case "晴れ":
      return {
        offenseMult: 1.06,
        controlMult: 1.0,
        hrMult: 1.12,
        errorMult: 0.9,
        speedMult: 1.02,
        effectLabel: "打球よく飛ぶ・エラー減",
      };
    case "雨":
      return {
        offenseMult: 0.86,
        controlMult: 0.9,
        hrMult: 0.72,
        errorMult: 1.4,
        speedMult: 0.88,
        effectLabel: "打球伸びず・エラー増・制球↓",
      };
    case "曇り":
    default:
      return {
        offenseMult: 0.97,
        controlMult: 1.0,
        hrMult: 0.94,
        errorMult: 1.08,
        speedMult: 0.98,
        effectLabel: "やや抑えめ",
      };
  }
};

/** 1カレンダー日（試合なし＝休み日もあり） */
export interface ScheduleDay {
  dayIndex: number;
  /** YYYY-MM-DD（ローカル日付） */
  date: string;
  games: ScheduledGame[];
  /** 保存済み天候（なければ seed から決定論的に抽選） */
  weather?: DayWeather;
}

/** 対戦カード（同一カード＝同じホームで連戦） */
interface SeriesCard {
  homeId: TeamId;
  awayId: TeamId;
  interleague: boolean;
  length: number;
  idBase: string;
}

export const GAMES_PER_TEAM = 143;
export const INTRA_GAMES_PER_OPPONENT = 25;
export const INTER_GAMES_PER_TEAM = 18;
/** 交流戦は相手リーグ各球団と3試合（＝1カード） */
export const INTER_GAMES_PER_OPPONENT = 3;

export const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;
/** カレンダー表示用（月曜始まり＝NPBの週に合わせる） */
export const WEEKDAY_LABELS_MON_START = ["月", "火", "水", "木", "金", "土", "日"] as const;

/** どんな日付文字列でも YYYY-MM-DD にそろえる */
export const normalizeDateKey = (date: string): string => {
  const parts = date.split("-").map(Number);
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return date;
  const [y, m, d] = parts;
  return `${y}-${pad2(m)}-${pad2(d)}`;
};

/** YYYY-MM */
export const monthKeyFromDate = (date: string): string => normalizeDateKey(date).slice(0, 7);

/** その月1日の、月曜始まりカレンダーでのパディング数（月=0 … 日=6） */
export const mondayStartPad = (year: number, month1to12: number): number => {
  const sundayIndex = new Date(year, month1to12 - 1, 1).getDay(); // 0=日
  return (sundayIndex + 6) % 7;
};

type Rng = () => number;

const mulberry32 = (seed: number): Rng => {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(arr: T[], rng: Rng): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Date → YYYY-MM-DD（ローカル） */
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const parseDateKey = (key: string): Date => {
  const [y, m, day] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, day || 1);
};

export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

/** 表示用: 4/5（土） */
export const formatScheduleDayLabel = (day: Pick<ScheduleDay, "date" | "dayIndex">): string => {
  if (day.date) {
    const d = parseDateKey(day.date);
    return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_LABELS[d.getDay()]}）`;
  }
  return `第${day.dayIndex + 1}日`;
};

/** 表示用: 2026年4月5日（土） */
export const formatScheduleDayFull = (day: Pick<ScheduleDay, "date" | "dayIndex">): string => {
  if (day.date) {
    const d = parseDateKey(day.date);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAY_LABELS[d.getDay()]}）`;
  }
  return `第${day.dayIndex + 1}日`;
};

export const getScheduleWeekday = (day: Pick<ScheduleDay, "date">): string => {
  if (!day.date) return "";
  return WEEKDAY_LABELS[parseDateKey(day.date).getDay()];
};

export const pickDayWeather = (
  rng: Rng,
  weights: { 晴れ: number; 雨: number; 曇り: number } = WEATHER_WEIGHTS,
): DayWeather => {
  const total = weights.晴れ + weights.雨 + weights.曇り;
  let roll = rng() * total;
  if (roll < weights.晴れ) return "晴れ";
  roll -= weights.晴れ;
  if (roll < weights.雨) return "雨";
  return "曇り";
};

/** seed + 日付から天候を決定（月別の春夏秋冬比率。保存なしでも同じ結果） */
export const weatherForScheduleDay = (
  seed: number,
  day: Pick<ScheduleDay, "dayIndex" | "date" | "weather">,
): DayWeather => {
  if (day.weather) return day.weather;
  let h = (seed >>> 0) ^ 0x57454154; // "WEAT"
  const key = day.date || `d${day.dayIndex}`;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x9e3779b1);
  }
  h ^= Math.imul(day.dayIndex + 1, 0x85ebca6b);
  const month = day.date ? Number(normalizeDateKey(day.date).slice(5, 7)) : 4;
  return pickDayWeather(mulberry32(h >>> 0), weatherWeightsForMonth(month));
};

/** 雨の日に雨天コールドするか（ごくまれ） */
export const rollRainCalled = (
  rng: Rng = Math.random,
  chance: number = RAIN_CALLED_CHANCE,
): boolean => rng() < chance;

export const rainCalledInning = (rng: Rng = Math.random): number =>
  5 + Math.floor(rng() * 4); // 5〜8回で打ち切り

/** NPB風開幕: その年の3/25以降の最初の火曜日 */
export const seasonOpeningTuesday = (year: number): Date => {
  let d = new Date(year, 2, 25);
  while (d.getDay() !== 2) d = addDays(d, 1);
  return d;
};

/** 開幕週の月曜日（カレンダー起点） */
export const seasonCalendarStartMonday = (year: number): Date => {
  const tue = seasonOpeningTuesday(year);
  return addDays(tue, -1);
};

/** 試合数を 3連戦カード中心に分割（余りは2連戦。単独試合は作らず 3+1→2+2 に再配分） */
const splitIntoCardLengths = (total: number): number[] => {
  const lengths: number[] = [];
  let left = total;
  while (left >= 3) {
    lengths.push(3);
    left -= 3;
  }
  if (left === 2) lengths.push(2);
  if (left === 1) {
    const idx = lengths.lastIndexOf(3);
    if (idx >= 0) {
      lengths.splice(idx, 1, 2, 2);
    } else {
      lengths.push(1);
    }
  }
  return lengths;
};

const pushHomeCards = (
  homeId: TeamId,
  awayId: TeamId,
  homeGames: number,
  interleague: boolean,
  idPrefix: string,
  counter: { n: number },
): SeriesCard[] => {
  const lengths = splitIntoCardLengths(homeGames);
  return lengths.map((length) => ({
    homeId,
    awayId,
    interleague,
    length,
    idBase: `${idPrefix}-${counter.n++}`,
  }));
};

/** 同リーグ全ペア: 25試合＝ホーム13/12をカード分割 */
const buildIntraCards = (ids: TeamId[], rng: Rng): SeriesCard[] => {
  const cards: SeriesCard[] = [];
  const counter = { n: 0 };
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i];
      const b = ids[j];
      const aHomeHeavy = rng() < 0.5;
      const heavy = aHomeHeavy ? a : b;
      const light = aHomeHeavy ? b : a;
      cards.push(...pushHomeCards(heavy, light, 13, false, `intra-${a}-${b}`, counter));
      cards.push(...pushHomeCards(light, heavy, 12, false, `intra-${a}-${b}`, counter));
    }
  }
  return shuffle(cards, rng);
};

/** 交流戦: 各セ×パ＝3試合＝1カード */
const buildInterCards = (rng: Rng): SeriesCard[] => {
  const cards: SeriesCard[] = [];
  let n = 0;
  for (let ci = 0; ci < CENTRAL_TEAM_IDS.length; ci++) {
    for (let pi = 0; pi < PACIFIC_TEAM_IDS.length; pi++) {
      const c = CENTRAL_TEAM_IDS[ci];
      const p = PACIFIC_TEAM_IDS[pi];
      const cHomeFirst = (ci + pi) % 2 === 0;
      const homeId = cHomeFirst ? c : p;
      const awayId = cHomeFirst ? p : c;
      cards.push({
        homeId,
        awayId,
        interleague: true,
        length: INTER_GAMES_PER_OPPONENT,
        idBase: `inter-${c}-${p}-${n++}`,
      });
    }
  }
  return shuffle(cards, rng);
};

const expandCardToGames = (card: SeriesCard): ScheduledGame[] => {
  const games: ScheduledGame[] = [];
  for (let i = 0; i < card.length; i++) {
    games.push({
      id: `${card.idBase}-g${i + 1}`,
      homeId: card.homeId,
      awayId: card.awayId,
      interleague: card.interleague,
      cardGame: i + 1,
      cardLength: card.length,
    });
  }
  return games;
};

/**
 * 空きがちな球団を優先して、重ならないカードを最大 maxCards 枚選ぶ。
 * （実NPB同様、各スロットで可能な限り全球団を埋める）
 */
const pickNonOverlappingCards = (
  pool: SeriesCard[],
  maxCards: number,
  rng: Rng,
  idleDays: Map<TeamId, number>,
): SeriesCard[] => {
  const scored = pool
    .map((card) => ({
      card,
      score:
        (idleDays.get(card.homeId) ?? 0) +
        (idleDays.get(card.awayId) ?? 0) +
        rng() * 0.01,
    }))
    .sort((a, b) => b.score - a.score);

  const picked: SeriesCard[] = [];
  const used = new Set<TeamId>();
  for (const { card } of scored) {
    if (picked.length >= maxCards) break;
    if (used.has(card.homeId) || used.has(card.awayId)) continue;
    used.add(card.homeId);
    used.add(card.awayId);
    picked.push(card);
  }
  return picked;
};

/**
 * 1スロット（火水木 or 金土日）分のカードを選ぶ。
 * リーグ戦: セ3＋パ3＝1日6試合。
 * 交流戦: 6カード＝12球団すべて（火水木も金土日も全球団が試合）。
 */
const pickSlotCards = (
  pool: SeriesCard[],
  rng: Rng,
  idleDays: Map<TeamId, number>,
): SeriesCard[] => {
  if (pool.length === 0) return [];
  const allInter = pool.every((c) => c.interleague);
  if (allInter) {
    // 交流戦は1スロットで全球団（6カード）を埋める
    return pickNonOverlappingCards(pool, 6, rng, idleDays);
  }
  const central = pool.filter((c) => !c.interleague && CENTRAL_TEAM_IDS.includes(c.homeId));
  const pacific = pool.filter((c) => !c.interleague && PACIFIC_TEAM_IDS.includes(c.homeId));
  return [
    ...pickNonOverlappingCards(central, 3, rng, idleDays),
    ...pickNonOverlappingCards(pacific, 3, rng, idleDays),
  ];
};

const removeCards = (pool: SeriesCard[], taken: SeriesCard[]): SeriesCard[] => {
  const ids = new Set(taken.map((c) => c.idBase));
  return pool.filter((c) => !ids.has(c.idBase));
};

const bumpIdle = (idleDays: Map<TeamId, number>, played: Set<TeamId>) => {
  for (const id of ALL_TEAM_IDS) {
    if (played.has(id)) idleDays.set(id, 0);
    else idleDays.set(id, (idleDays.get(id) ?? 0) + 1);
  }
};

/** カード群を火水木／金土日に展開して days へ追記。次の月曜を返す */
const appendCardsToCalendar = (
  days: ScheduleDay[],
  cards: SeriesCard[],
  startMonday: Date,
  rng: Rng,
  idleDays: Map<TeamId, number>,
): Date => {
  let pool = [...cards];
  let monday = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate());
  let guard = 0;
  const maxWeeks = 120;

  const pushDay = (date: Date, games: ScheduledGame[]) => {
    days.push({
      dayIndex: days.length,
      date: toDateKey(date),
      games,
    });
  };

  const placeSlot = (offsetStart: number) => {
    const slotCards = pickSlotCards(pool, rng, idleDays);
    pool = removeCards(pool, slotCards);
    const byOffset: ScheduledGame[][] = [[], [], []];
    const played = new Set<TeamId>();
    for (const card of slotCards) {
      played.add(card.homeId);
      played.add(card.awayId);
      const games = expandCardToGames(card);
      for (let i = 0; i < games.length && i < 3; i++) {
        byOffset[i].push(games[i]);
      }
    }
    for (let i = 0; i < 3; i++) {
      pushDay(addDays(monday, offsetStart + i), byOffset[i]);
    }
    bumpIdle(idleDays, played);
  };

  while (pool.length > 0 && guard++ < maxWeeks) {
    // 月曜休み
    pushDay(monday, []);
    // 火水木
    placeSlot(1);
    // 金土日
    placeSlot(4);
    monday = addDays(monday, 7);
  }

  return monday;
};

const trimToLastSunday = (days: ScheduleDay[]): ScheduleDay[] => {
  let lastGameIdx = -1;
  for (let i = 0; i < days.length; i++) {
    if (days[i].games.length > 0) lastGameIdx = i;
  }
  if (lastGameIdx < 0) return days.map((d, i) => ({ ...d, dayIndex: i }));
  const lastDate = parseDateKey(days[lastGameIdx].date);
  const lastDow = lastDate.getDay();
  const daysToSunday = lastDow === 0 ? 0 : 7 - lastDow;
  const endKey = toDateKey(addDays(lastDate, daysToSunday));
  return days.filter((d) => d.date <= endKey).map((d, i) => ({ ...d, dayIndex: i }));
};

/**
 * 対戦カードをペアごとに前後半へ均等分割する。
 * （配列を単純に半分すると一部球団の後半カードが極端に減り、日程がスカスカになる）
 */
const splitCardsBalanced = (cards: SeriesCard[], rng: Rng): [SeriesCard[], SeriesCard[]] => {
  const byPair = new Map<string, SeriesCard[]>();
  for (const card of cards) {
    const key = [card.homeId, card.awayId].sort().join("|");
    const list = byPair.get(key) ?? [];
    list.push(card);
    byPair.set(key, list);
  }
  const early: SeriesCard[] = [];
  const late: SeriesCard[] = [];
  for (const group of byPair.values()) {
    const shuffled = shuffle(group, rng);
    const mid = Math.ceil(shuffled.length / 2);
    early.push(...shuffled.slice(0, mid));
    late.push(...shuffled.slice(mid));
  }
  return [shuffle(early, rng), shuffle(late, rng)];
};

const shiftDateKey = (date: string, year: number): string => {
  const delta = year - NPB_2027_YEAR;
  const [y, m, d] = date.split("-").map(Number);
  return `${y + delta}-${pad2(m)}-${pad2(d)}`;
};

/** 2027年の対戦カードを、指定年の同じ月日へずらす */
export const shiftNpbScheduleToYear = (year: number): ScheduleDay[] => {
  const base = buildNpb2027ScheduleDays() as ScheduleDay[];
  if (year === NPB_2027_YEAR) return base;
  return base.map((day, dayIndex) => {
    const date = shiftDateKey(day.date, year);
    return {
      ...day,
      dayIndex,
      date,
      games: day.games.map((g, i) => ({
        ...g,
        id: `npb${year}-${date}-${i}-${g.homeId}-${g.awayId}`,
      })),
    };
  });
};

const exhibitionPairs = (round: number): Array<[TeamId, TeamId]> => {
  const ids = [...ALL_TEAM_IDS];
  const rotated = ids.map((_, i) => ids[(i + round) % ids.length]);
  const pairs: Array<[TeamId, TeamId]> = [];
  for (let i = 0; i < rotated.length / 2; i++) {
    const home = rotated[i];
    const away = rotated[rotated.length - 1 - i];
    pairs.push(round % 2 === 0 ? [home, away] : [away, home]);
  }
  return pairs;
};

/** 開幕前の練習試合。各球団8試合。月曜は休み */
export const buildExhibitionDays = (year: number): ScheduleDay[] => {
  const days: ScheduleDay[] = [];
  let cursor = new Date(year, 1, 20);
  const end = new Date(year, 2, 18);
  let round = 0;
  while (cursor <= end && round < 8) {
    if (cursor.getDay() !== 1) {
      const date = toDateKey(cursor);
      days.push({
        dayIndex: days.length,
        date,
        games: exhibitionPairs(round).map(([homeId, awayId], i) => ({
          id: `ex-${year}-${date}-${i}-${homeId}-${awayId}`,
          homeId,
          awayId,
          interleague: getLeagueSafe(homeId) !== getLeagueSafe(awayId),
          cardGame: 1,
          cardLength: 1,
          stage: "exhibition" as const,
        })),
      });
      round += 1;
      cursor = addDays(cursor, 2);
    } else {
      cursor = addDays(cursor, 1);
    }
  }
  return days;
};

const getLeagueSafe = (id: TeamId): "central" | "pacific" => (id.startsWith("p") ? "pacific" : "central");

/** 練習試合を公式戦の前に足す。すでに入っていればそのまま */
export const prependExhibitionSchedule = (schedule: ScheduleDay[], year: number): ScheduleDay[] => {
  if (schedule.some((d) => d.games.some((g) => g.stage === "exhibition"))) return schedule;
  const exhibition = buildExhibitionDays(year);
  return [...exhibition, ...schedule].map((d, i) => ({ ...d, dayIndex: i }));
};

/**
 * 2027年は公式戦の固定日程。翌年以降は同じカードを年だけずらす。
 * 練習試合は呼び出し側で足す。
 */
export const generateSeasonSchedule = (
  _seed = Date.now(),
  year: number = NPB_2027_YEAR,
): ScheduleDay[] => shiftNpbScheduleToYear(year);

/**
 * NPB風プロシージャル生成: 1カード基本3試合、火水木／金土日、月曜休み。
 */
export const generateProceduralSeasonSchedule = (
  seed = Date.now(),
  year = new Date().getFullYear(),
): ScheduleDay[] => {
  const rng = mulberry32(seed >>> 0);
  const centralIntra = buildIntraCards(CENTRAL_TEAM_IDS, rng);
  const pacificIntra = buildIntraCards(PACIFIC_TEAM_IDS, rng);
  const inter = buildInterCards(rng);

  const [c1, c2] = splitCardsBalanced(centralIntra, rng);
  const [p1, p2] = splitCardsBalanced(pacificIntra, rng);

  const earlyCards = shuffle([...c1, ...p1], rng);
  const lateCards = shuffle([...c2, ...p2], rng);

  const days: ScheduleDay[] = [];
  const idleDays = new Map<TeamId, number>(ALL_TEAM_IDS.map((id) => [id, 0]));
  let monday = seasonCalendarStartMonday(year);

  monday = appendCardsToCalendar(days, earlyCards, monday, rng, idleDays);
  monday = appendCardsToCalendar(days, inter, monday, rng, idleDays);
  appendCardsToCalendar(days, lateCards, monday, rng, idleDays);

  return trimToLastSunday(days);
};

/** 旧セーブ（dateなし）へ連番日付を付与 */
export const ensureScheduleDates = (
  days: ScheduleDay[],
  year: number,
): ScheduleDay[] => {
  if (days.length === 0) return days;
  if (days.every((d) => typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date))) {
    return days.map((d, i) => ({ ...d, dayIndex: i }));
  }
  let cursor = seasonCalendarStartMonday(year);
  return days.map((d, i) => {
    const dated = { ...d, dayIndex: i, date: d.date || toDateKey(cursor) };
    cursor = addDays(cursor, 1);
    return dated;
  });
};

/** 各球団の試合数が 143 か検証（開発・テスト用） */
export const countGamesPerTeam = (days: ScheduleDay[]): Record<TeamId, number> => {
  const counts = Object.fromEntries(ALL_TEAM_IDS.map((id) => [id, 0])) as Record<TeamId, number>;
  for (const day of days) {
    for (const g of day.games) {
      counts[g.homeId]++;
      counts[g.awayId]++;
    }
  }
  return counts;
};

export const findTeamGameOnDay = (
  day: ScheduleDay | undefined,
  teamId: TeamId,
): ScheduledGame | undefined =>
  day?.games.find((g) => g.homeId === teamId || g.awayId === teamId);

const isRegularInterleagueGame = (g: ScheduledGame) =>
  !!g.interleague && (!g.stage || g.stage === "regular");

/** 交流戦の開始・終了日（レギュラー交流戦のみ） */
export const findInterleagueSpan = (
  schedule: ScheduleDay[],
): { startIdx: number; endIdx: number; startDate: string; endDate: string } | null => {
  let startIdx = -1;
  let endIdx = -1;
  for (let i = 0; i < schedule.length; i++) {
    if (!schedule[i].games.some(isRegularInterleagueGame)) continue;
    if (startIdx < 0) startIdx = i;
    endIdx = i;
  }
  if (startIdx < 0) return null;
  return {
    startIdx,
    endIdx,
    startDate: schedule[startIdx].date,
    endDate: schedule[endIdx].date,
  };
};

/** 現在日が交流戦期間中か（開幕日〜最終日） */
export const isInterleaguePeriod = (schedule: ScheduleDay[], dayIndex: number): boolean => {
  const span = findInterleagueSpan(schedule);
  if (!span) return false;
  return dayIndex >= span.startIdx && dayIndex <= span.endIdx;
};

/**
 * 交流戦告知。開幕1週間前・前日（および開幕当日）にメッセージを返す。
 * カレンダー日数差で判定する。
 */
export const interleagueNoticesForDay = (
  schedule: ScheduleDay[],
  dayIndex: number,
): string[] => {
  const span = findInterleagueSpan(schedule);
  const day = schedule[dayIndex];
  if (!span || !day?.date || !span.startDate) return [];
  const cur = parseDateKey(normalizeDateKey(day.date));
  const start = parseDateKey(normalizeDateKey(span.startDate));
  const diffDays = Math.round((start.getTime() - cur.getTime()) / 86_400_000);
  const startLabel = formatScheduleDayLabel({ date: span.startDate, dayIndex: span.startIdx });
  const endLabel = formatScheduleDayLabel({ date: span.endDate, dayIndex: span.endIdx });
  const notices: string[] = [];
  if (diffDays === 7) {
    notices.push(
      `【交流戦告知】あと1週間でセ・パ交流戦が開幕します（${startLabel}〜${endLabel}）`,
    );
  }
  if (diffDays === 1) {
    notices.push(
      `【交流戦告知】明日からセ・パ交流戦が開幕します！（${startLabel}〜${endLabel}）`,
    );
  }
  if (diffDays === 0 && day.games.some(isRegularInterleagueGame)) {
    notices.push(`【交流戦開幕】本日よりセ・パ交流戦が始まります（〜${endLabel}）`);
  }
  return notices;
};

export const nextUserGameDayIndex = (
  days: ScheduleDay[],
  fromDayIndex: number,
  userTeamId: TeamId,
): number | null => {
  for (let i = fromDayIndex; i < days.length; i++) {
    if (findTeamGameOnDay(days[i], userTeamId)) return i;
  }
  return null;
};

/** カード表記: 「3戦中2」「2戦中1」など */
export const formatCardProgress = (g: ScheduledGame): string => {
  if (!g.cardGame || !g.cardLength) return "";
  if (g.cardLength <= 1) return "単独";
  return `${g.cardLength}戦中${g.cardGame}`;
};
