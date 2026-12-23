/** 守備適性のない位置に就いた選手の巧打・長打・走力の倍率 */
export const OUT_OF_POSITION_ABILITY_MULT = 0.5;

/** 適性のない守備者が1人増えるごとに、エラー率は基本値の1倍ぶん上がる（1人で2倍） */
export const outOfPositionErrorChance = (baseChance: number, inaptCount: number): number =>
  baseChance * (1 + Math.max(0, inaptCount));

/** 適性のない守備者1人につき、安打の重みを8%増やす（守備範囲の狭さで凡打が安打になる） */
export const outOfPositionHitWeightMult = (inaptCount: number): number => 1 + 0.08 * Math.max(0, inaptCount);

/** 適性のない守備者がエラーする選ばれやすさ（適性ありの何倍か） */
export const OUT_OF_POSITION_ERROR_WEIGHT = 4;

/** エラーした野手を選ぶ。適性のない選手ほど選ばれやすい */
export const pickErringFielder = <T,>(
  fielders: { item: T; inapt: boolean }[],
  rng: () => number = Math.random,
): T | undefined => {
  if (fielders.length === 0) return undefined;
  const weights = fielders.map((f) => (f.inapt ? OUT_OF_POSITION_ERROR_WEIGHT : 1));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < fielders.length; i++) {
    roll -= weights[i];
    if (roll < 0) return fielders[i].item;
  }
  return fielders[fielders.length - 1].item;
};
