/** 架空球団名の生成・検証 */

const PLACES = [
  "蒼海", "焔都", "白嶺", "翠京", "銀波", "暁星",
  "黒潮", "朱雀", "北斗", "南風", "霞丘", "碧湾",
  "紅蓮", "雪原", "陽炎", "霧島", "潮騒", "星川",
  "鳳凰", "龍神", "剣崎", "桜台", "月見", "砂丘",
];

const NICKNAMES = [
  "ファルコンズ", "ウルブズ", "パンサーズ", "シャークス", "レイヴンズ", "コメッツ",
  "タイダルズ", "ブレイズ", "ストームズ", "ナイツ", "オーシャンズ", "スピアーズ",
  "フェニックス", "グリフォンズ", "サンダーズ", "アークス", "バイキングス", "レジェンズ",
  "ホエールズ", "セイバーズ", "クラウンズ", "インパルス", "ミラージュ", "オーラズ",
];

export const TEAM_NAME_MAX_LENGTH = 24;
export const TEAM_SHORT_MAX_LENGTH = 8;

export const validateTeamName = (raw: string, used: string[] = []): { ok: true; value: string } | { ok: false; error: string } => {
  const value = raw.trim().replace(/\s+/g, "");
  if (!value) return { ok: false, error: "球団名を入力してください" };
  if (value.length > TEAM_NAME_MAX_LENGTH) return { ok: false, error: `${TEAM_NAME_MAX_LENGTH}文字以内にしてください` };
  if (used.some((n) => n === value)) return { ok: false, error: "同じ名前の球団があります" };
  return { ok: true, value };
};

export const validateTeamShortName = (raw: string, used: string[] = []): { ok: true; value: string } | { ok: false; error: string } => {
  const value = raw.trim().replace(/\s+/g, "");
  if (!value) return { ok: false, error: "略名を入力してください" };
  if (value.length > TEAM_SHORT_MAX_LENGTH) return { ok: false, error: `略名は${TEAM_SHORT_MAX_LENGTH}文字以内にしてください` };
  if (used.some((n) => n === value)) return { ok: false, error: "同じ略名の球団があります" };
  return { ok: true, value };
};

export const validateTeamColor = (raw: string): { ok: true; value: string } | { ok: false; error: string } => {
  const value = raw.trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(value)) return { ok: false, error: "色は #RRGGBB 形式で指定してください" };
  return { ok: true, value: value.toUpperCase() };
};

/** 地名＋愛称の架空球団名を1つ作る */
export const randomTeamName = (used: string[] = [], rng: () => number = Math.random): string => {
  const usedSet = new Set(used);
  for (let i = 0; i < 80; i++) {
    const place = PLACES[Math.floor(rng() * PLACES.length)];
    const nick = NICKNAMES[Math.floor(rng() * NICKNAMES.length)];
    const name = `${place}${nick}`;
    if (!usedSet.has(name)) return name;
  }
  return `架空球団${Math.floor(rng() * 900) + 100}`;
};

/** 重複しない球団名を count 個作る */
export const randomTeamNames = (count: number, rng: () => number = Math.random): string[] => {
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    names.push(randomTeamName(names, rng));
  }
  return names;
};
