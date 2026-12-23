import type { PitcherRolePattern, Player } from "../types/baseball";

export const PITCHER_ROLE_PATTERNS: PitcherRolePattern[] = [
  {
    key: "balance",
    label: "①バランス型",
    icon: "⚖️",
    desc: "先発6 / 中継ぎ6 / セットアッパー2 / 抑え1（投手15）",
    counts: { starter: 6, setup: 2, closer: 1 },
  },
  {
    key: "fortress",
    label: "②勝ちパターン厚め",
    icon: "🛡️",
    desc: "先発6 / 中継ぎ5 / セットアッパー3 / 抑え1（投手15）",
    counts: { starter: 6, setup: 3, closer: 1 },
  },
  {
    key: "long",
    label: "③ロングリリーフ型",
    icon: "🎯",
    desc: "先発6 / 中継ぎ7 / セットアッパー1 / 抑え1（投手15）",
    counts: { starter: 6, setup: 1, closer: 1 },
  },
];

export const getPitchingAbilityScore = (p: Player) =>
  (p.pitchVelo || 0) + (p.pitchControl || 0) + (p.pitchMovement || 0) + (p.pitchStamina || 0);

export const getBullpenSlotRoles = (counts: { starter: number; setup: number; closer: number }): string[] => {
  const relievers = Math.max(0, 9 - counts.closer);
  return [
    ...Array(relievers).fill("中継ぎ"),
    ...Array(counts.closer).fill("抑え"),
  ];
};

// スタミナ表示は condition.ts の getPitcherStaminaInfo（間隔・蓄積疲労込み）を使用

