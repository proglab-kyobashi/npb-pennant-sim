import type { Coach, Player } from "../types/baseball";
import { generateCoach } from "./coaches";
import { getPlayerAge } from "./playerProfile";
import { overallOf } from "./scoutEval";

const controlled = (roster: Player[]) => roster.filter((p) => (p.rosterStatus || "二軍") !== "育成").length;

/** 全自動の契約更改。能力が落ちたベテランを戦力外にする。金額は扱わない */
export const autoReleaseIds = (roster: Player[]): string[] => {
  const ranked = [...roster].sort((a, b) => overallOf(a) - overallOf(b) || getPlayerAge(b) - getPlayerAge(a));
  const release: string[] = [];
  let left = controlled(roster);
  for (const player of ranked) {
    const age = getPlayerAge(player);
    const overall = overallOf(player);
    const farm = (player.rosterStatus || "二軍") === "育成";
    const cut = (age >= 36 && overall < 52) || overall < 40 || (farm && age >= 27 && overall < 46);
    if (!cut) continue;
    if (!farm && left <= 50) continue;
    release.push(player.id);
    if (!farm) left -= 1;
  }
  return release;
};

/** 指導力が低いコーチを入れ替える */
export const autoReplaceCoachIds = (coaches: Coach[]): string[] =>
  coaches.filter((c) => c.ability < 42).map((c) => c.id);

export const replaceCoaches = (
  coaches: Coach[],
  replaceIds: Set<string>,
  roster: Player[],
  rng: () => number = Math.random,
): Coach[] => {
  const used = new Set<string>([
    ...roster.map((p) => String(p.jerseyNumber ?? "")),
    ...coaches.filter((c) => !replaceIds.has(c.id)).map((c) => c.jerseyNumber),
  ]);
  const names = [...roster.map((p) => p.name), ...coaches.filter((c) => !replaceIds.has(c.id)).map((c) => c.name)];
  return coaches.map((coach) => {
    if (!replaceIds.has(coach.id)) return coach;
    const next = generateCoach(coach.role, used, names, rng);
    names.push(next.name);
    return next;
  });
};
