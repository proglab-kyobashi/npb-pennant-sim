import type { Coach, Player } from "../types/baseball";

const scoutAbility = (coaches: Coach[]): number =>
  coaches.find((c) => c.role === "scout")?.ability ?? 50;

/** スカウトが高いほど、表示能力のぶれが小さくなる */
export const scoutNoise = (coaches: Coach[]): number => {
  const ability = scoutAbility(coaches);
  return Math.max(2, Math.round(18 - ability * 0.16));
};

/** スカウトが高いほど、調査で見える候補が増える */
export const scoutVisibleCount = (coaches: Coach[], total: number): number => {
  const ability = scoutAbility(coaches);
  const ratio = 0.45 + (ability / 100) * 0.55;
  return Math.max(8, Math.min(total, Math.round(total * ratio)));
};

export const scoutedAbility = (value: number, noise: number, salt: string): number => {
  let h = 2166136261;
  for (const ch of salt) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const swing = ((h >>> 0) % (noise * 2 + 1)) - noise;
  return Math.max(1, Math.min(99, Math.round(value + swing)));
};

export const overallOf = (p: Pick<Player, "isPitcher" | "position" | "contact" | "power" | "speed" | "pitchVelo" | "pitchControl" | "pitchMovement" | "pitchStamina">): number => {
  if (p.isPitcher || p.position === "投") {
    return Math.round(((p.pitchVelo ?? 0) + (p.pitchControl ?? 0) + (p.pitchMovement ?? 0) + (p.pitchStamina ?? 0)) / 4);
  }
  return Math.round(((p.contact || 0) + (p.power || 0) + (p.speed || 0)) / 3);
};
