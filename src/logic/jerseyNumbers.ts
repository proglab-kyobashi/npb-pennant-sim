import type { Player } from "../types/baseball";

/** 背番号は文字列で保持（"00" と "101" を区別するため） */
export type JerseyValue = string;

const COACH_RANGE_START = 70;
const COACH_RANGE_END = 90;

/** 育成選手の背番号は 100〜199 */
export const DEVELOPMENTAL_JERSEY_MIN = 100;
export const DEVELOPMENTAL_JERSEY_MAX = 199;

/** 意味のある背番号（プロ野球の慣習） */
const SPECIAL_JERSEY_MEANINGS: Record<string, string> = {
  "18": "エースナンバー",
  "11": "エース格・本格派投手",
  "27": "頭脳派・正捕手",
  "10": "捕手・主将",
  "0": "俊足・ユーティリティ",
  "00": "俊足・ユーティリティ",
};

/** 背番号の意味。特に意味のない番号は undefined */
export const getJerseyMeaning = (value: JerseyValue): string | undefined => {
  if (SPECIAL_JERSEY_MEANINGS[value]) return SPECIAL_JERSEY_MEANINGS[value];
  if (/^[1-9]$/.test(value)) return "主力・レギュラー";
  return undefined;
};

/** 背番号の選択肢。支配下は 00・0〜99、育成は 100〜199 */
export const getJerseyChoices = (status: "一軍" | "二軍" | "育成"): JerseyValue[] => {
  if (status === "育成") {
    const count = DEVELOPMENTAL_JERSEY_MAX - DEVELOPMENTAL_JERSEY_MIN + 1;
    return Array.from({ length: count }, (_, i) => String(DEVELOPMENTAL_JERSEY_MIN + i));
  }
  return ["00", ...Array.from({ length: 100 }, (_, i) => String(i))];
};

const ACE_STARTER_NUMBERS = ["18", "11", "16", "17", "19", "20", "21", "15", "14", "13", "12"];
const CATCHER_NUMBERS = ["27", "10", "2", "22", "39", "8", "9"];
const STAR_FIELDER_NUMBERS = ["1", "3", "4", "5", "6", "7", "8", "9", "2"];
const SPEED_NUMBERS = ["0", "00"];
const SLUGGER_NUMBERS = ["44", "42", "55", "33", "25"];

const battingScore = (p: Player) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);
const pitchingScore = (p: Player) =>
  (p.pitchVelo || 0) + (p.pitchControl || 0) + (p.pitchMovement || 0) + (p.pitchStamina || 0);

export const normalizeJerseyValue = (value: string | number | undefined | null): JerseyValue | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return undefined;
    return String(Math.trunc(value));
  }
  const trimmed = String(value).trim();
  if (trimmed === "00") return "00";
  if (/^\d+$/.test(trimmed)) {
    // "018" → "18" だが "00" は上で処理済み
    if (trimmed === "0") return "0";
    return String(parseInt(trimmed, 10));
  }
  return undefined;
};

export const formatJerseyDisplay = (value: string | number | undefined | null): string => {
  const n = normalizeJerseyValue(value);
  return n ?? "—";
};

export const jerseySortKey = (value: string | number | undefined | null): number => {
  const n = normalizeJerseyValue(value);
  if (!n) return 9999;
  if (n === "00") return 0.5;
  return Number(n);
};

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const isCatcher = (p: Player) => p.position === "捕";
const isControlled = (p: Player) => (p.rosterStatus || "二軍") !== "育成";

/** 入力検証。育成は100〜199、支配下は0〜99 / 00 */
export const validateJerseyInput = (
  raw: string,
  status: "一軍" | "二軍" | "育成",
): { ok: true; value: JerseyValue } | { ok: false; error: string } => {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: false, error: "背番号を入力してください。" };
  }
  if (trimmed === "00") {
    if (status === "育成") {
      return { ok: false, error: "育成選手の背番号は 100 以上です。" };
    }
    return { ok: true, value: "00" };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "背番号は数字で入力してください。" };
  }
  const num = parseInt(trimmed, 10);
  if (status === "育成") {
    if (num < DEVELOPMENTAL_JERSEY_MIN || num > DEVELOPMENTAL_JERSEY_MAX) {
      return { ok: false, error: `育成選手の背番号は ${DEVELOPMENTAL_JERSEY_MIN}〜${DEVELOPMENTAL_JERSEY_MAX} です。` };
    }
    return { ok: true, value: String(num) };
  }
  if (num < 0 || num > 99) {
    return { ok: false, error: "支配下選手の背番号は 0〜99（または 00）です。" };
  }
  return { ok: true, value: String(num) };
};

const takePreferred = (used: Set<string>, candidates: string[]): JerseyValue | null => {
  for (const c of candidates) {
    if (!used.has(c)) {
      used.add(c);
      return c;
    }
  }
  return null;
};

/** 支配下用の空き番号（監督・コーチ帯 70-90 は最後まで温存） */
const takeControlledFallback = (used: Set<string>): JerseyValue => {
  const preferredRanges: Array<[number, number]> = [
    [1, 69],
    [91, 99],
    [0, 0],
    [COACH_RANGE_START, COACH_RANGE_END],
  ];
  for (const [from, to] of preferredRanges) {
    for (let n = from; n <= to; n++) {
      const s = String(n);
      if (!used.has(s)) {
        used.add(s);
        return s;
      }
    }
  }
  // 理論上ここには来ないが保険
  let n = 1000;
  while (used.has(String(n))) n++;
  used.add(String(n));
  return String(n);
};

const takeFarmNumber = (used: Set<string>, start = 100): JerseyValue => {
  let n = start;
  while (used.has(String(n))) n++;
  used.add(String(n));
  return String(n);
};

const rosterStatusOf = (p: Player): "一軍" | "二軍" | "育成" =>
  p.rosterStatus === "一軍" || p.rosterStatus === "育成" ? p.rosterStatus : "二軍";

/** 区分に合う空き背番号を1つ取り、used に登録する */
export const nextFreeJerseyForStatus = (
  status: "一軍" | "二軍" | "育成",
  used: Set<string>,
): JerseyValue => (status === "育成" ? takeFarmNumber(used, DEVELOPMENTAL_JERSEY_MIN) : takeControlledFallback(used));

/** 今の番号が区分に合い重複していなければ残し、だめなら空き番号を付ける */
export const repairPlayerJersey = (player: Player, used: Set<string>): Player => {
  const status = rosterStatusOf(player);
  const current = normalizeJerseyValue(player.jerseyNumber);
  if (current && validateJerseyInput(current, status).ok && !used.has(current)) {
    used.add(current);
    return formatJerseyDisplay(player.jerseyNumber) === current ? player : { ...player, jerseyNumber: current };
  }
  return { ...player, jerseyNumber: nextFreeJerseyForStatus(status, used) };
};

/**
 * 欠け・区分違い・重複の背番号だけ付け直す。問題ない番号はそのまま残す。
 * reserved は監督・コーチなど選手に渡さない番号。
 */
export const repairRosterJerseys = (roster: Player[], reserved: Iterable<string> = []): Player[] => {
  const used = new Set<string>();
  for (const raw of reserved) {
    const n = formatJerseyDisplay(raw);
    if (n !== "—") used.add(n);
  }
  const assigned = new Map<string, JerseyValue>();
  const pending: Player[] = [];
  for (const p of roster) {
    const status = rosterStatusOf(p);
    const current = normalizeJerseyValue(p.jerseyNumber);
    if (current && validateJerseyInput(current, status).ok && !used.has(current)) {
      used.add(current);
      assigned.set(p.id, current);
    } else {
      pending.push(p);
    }
  }
  for (const p of pending) {
    assigned.set(p.id, nextFreeJerseyForStatus(rosterStatusOf(p), used));
  }
  return roster.map((p) => {
    const next = assigned.get(p.id);
    if (!next || formatJerseyDisplay(p.jerseyNumber) === next) return p;
    return { ...p, jerseyNumber: next };
  });
};

/**
 * 球団ごとに背番号を慣習に沿って一括割当する。
 * - 支配下（一軍・二軍）: 0〜99 / 00
 * - 育成: 100番台以上
 */
export const assignTraditionalJerseyNumbers = (roster: Player[], reserved: Iterable<string> = []): Player[] => {
  // reserved: 監督・コーチがつけている番号（選手には割り当てない）
  const used = new Set<string>(reserved);
  const assigned = new Map<string, JerseyValue>();

  const setNum = (p: Player, value: JerseyValue) => {
    assigned.set(p.id, value);
  };

  const controlled = roster.filter(isControlled);
  const developmental = roster.filter((p) => !isControlled(p));

  // --- 育成: 100〜 ---
  const farmSorted = [...developmental].sort((a, b) => {
    if (isPitcher(a) !== isPitcher(b)) return isPitcher(a) ? -1 : 1;
    return pitchingScore(b) + battingScore(b) - (pitchingScore(a) + battingScore(a));
  });
  for (const p of farmSorted) {
    setNum(p, takeFarmNumber(used, 100));
  }

  const remaining = new Set(controlled.map((p) => p.id));

  const claim = (p: Player, candidates: string[]): boolean => {
    if (!remaining.has(p.id)) return false;
    const v = takePreferred(used, candidates);
    if (!v) return false;
    setNum(p, v);
    remaining.delete(p.id);
    return true;
  };

  // 1) エース級先発 → 18, 11, ...
  const starters = controlled
    .filter((p) => isPitcher(p) && p.pitcherRole === "先発")
    .sort((a, b) => pitchingScore(b) - pitchingScore(a));
  for (const p of starters) {
    claim(p, ACE_STARTER_NUMBERS);
  }

  // 2) 名捕手枠 → 27 など
  const catchers = controlled
    .filter((p) => isCatcher(p))
    .sort((a, b) => battingScore(b) - battingScore(a));
  for (const p of catchers) {
    claim(p, CATCHER_NUMBERS);
  }

  // 3) 俊足・守備職人 → 0 / 00
  const speedsters = controlled
    .filter((p) => !isPitcher(p) && remaining.has(p.id))
    .sort((a, b) => (b.speed || 0) - (a.speed || 0));
  for (const p of speedsters.slice(0, 2)) {
    claim(p, SPEED_NUMBERS);
  }

  // 4) スラッガー枠 → 44 / 42
  const sluggers = controlled
    .filter((p) => !isPitcher(p) && remaining.has(p.id))
    .sort((a, b) => (b.power || 0) - (a.power || 0));
  for (const p of sluggers.slice(0, 4)) {
    claim(p, SLUGGER_NUMBERS);
  }

  // 5) 主力野手（一軍優先）→ 1桁
  const starFielders = controlled
    .filter((p) => !isPitcher(p) && remaining.has(p.id))
    .sort((a, b) => {
      const aFirst = a.rosterStatus === "一軍" ? 1 : 0;
      const bFirst = b.rosterStatus === "一軍" ? 1 : 0;
      if (bFirst !== aFirst) return bFirst - aFirst;
      return battingScore(b) - battingScore(a);
    });
  for (const p of starFielders) {
    claim(p, STAR_FIELDER_NUMBERS);
  }

  // 6) 残り投手・野手を支配下番号で埋める（70-90は後回し）
  const leftovers = controlled
    .filter((p) => remaining.has(p.id))
    .sort((a, b) => {
      const aFirst = a.rosterStatus === "一軍" ? 1 : 0;
      const bFirst = b.rosterStatus === "一軍" ? 1 : 0;
      if (bFirst !== aFirst) return bFirst - aFirst;
      if (isPitcher(a) !== isPitcher(b)) return isPitcher(a) ? -1 : 1;
      return isPitcher(a)
        ? pitchingScore(b) - pitchingScore(a)
        : battingScore(b) - battingScore(a);
    });
  for (const p of leftovers) {
    setNum(p, takeControlledFallback(used));
    remaining.delete(p.id);
  }

  return roster.map((p) => ({
    ...p,
    jerseyNumber: assigned.get(p.id) ?? (isControlled(p) ? takeControlledFallback(used) : takeFarmNumber(used)),
  }));
};
