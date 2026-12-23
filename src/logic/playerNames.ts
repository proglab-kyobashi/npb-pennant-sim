import { FOREIGN_SURNAMES, JAPANESE_GIVEN_NAMES, JAPANESE_SURNAMES } from "../data/names";

/** 選手名の最大文字数（カードや表で崩れない長さ） */
export const PLAYER_NAME_MAX_LENGTH = 12;

type Rng = () => number;

const pick = (list: string[], rng: Rng) => list[Math.floor(rng() * list.length)];

/**
 * 選手名の検証。前後の空白を除き、全角スペースは半角にそろえる。
 * otherNames には同じチームの他の選手名を渡す（同名は不可）。
 */
export const validatePlayerName = (
  raw: string,
  otherNames: string[],
): { ok: true; value: string } | { ok: false; error: string } => {
  const value = raw.replace(/\u3000/g, " ").replace(/\s+/g, " ").trim();
  if (value === "") return { ok: false, error: "名前を入力してください。" };
  if ([...value].length > PLAYER_NAME_MAX_LENGTH) {
    return { ok: false, error: `名前は${PLAYER_NAME_MAX_LENGTH}文字以内にしてください。` };
  }
  if (otherNames.includes(value)) return { ok: false, error: "同じチームに同じ名前の選手がいます。" };
  return { ok: true, value };
};

/** ランダムな名前。外国人はカタカナの登録名、日本人は「名字 名前」。usedNames と重ならないものを選ぶ */
export const randomPlayerName = (isForeign: boolean, usedNames: string[], rng: Rng = Math.random): string => {
  const used = new Set(usedNames);
  for (let i = 0; i < 50; i++) {
    const name = isForeign
      ? pick(FOREIGN_SURNAMES, rng)
      : `${pick(JAPANESE_SURNAMES, rng)} ${pick(JAPANESE_GIVEN_NAMES, rng)}`;
    if (!used.has(name)) return name;
  }
  return isForeign ? `${pick(FOREIGN_SURNAMES, rng)}${usedNames.length}` : `${pick(JAPANESE_SURNAMES, rng)} ${pick(JAPANESE_GIVEN_NAMES, rng)}`;
};
