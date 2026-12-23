import { FOREIGN_SURNAMES } from "../data/names";
import type { Player } from "../types/baseball";
import { ensurePlayerProfile } from "./playerProfile";
import { autoAssignBenchOut, countBenchOut, getBenchOutTargetCount, toggleBenchOutPlayer } from "./gameDayRoster";
import { isInjured } from "./injuries";
import { getPitchingAbilityScore } from "./pitcherRoles";

/** 外国人の出場選手（一軍）登録の上限 */
export const FOREIGN_FIRST_TEAM_MAX = 5;
/** 外国人のベンチ入り上限（1試合） */
export const FOREIGN_BENCH_MAX = 4;
/** 各球団の外国人選手数 */
export const TEAM_FOREIGN_PITCHERS = 5;
export const TEAM_FOREIGN_FIELDERS = 4;
/** 登録抹消後、再登録できるまでの試合数（1試合＝1日） */
export const REREGISTER_WAIT_GAMES = 10;
/** 一軍選手1人が1試合日に体調不良になる確率 */
export const ILLNESS_CHANCE_PER_GAME = 0.004;

type Rng = () => number;

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");
const statusOf = (p: Player) => p.rosterStatus || "二軍";
const isFirstTeam = (p: Player) => statusOf(p) === "一軍";
const battingScore = (p: Player) => (p.contact || 0) + (p.power || 0) + (p.speed || 0);
const abilityScore = (p: Player) => (isPitcher(p) ? getPitchingAbilityScore(p) : battingScore(p));

/** 外国人枠の対象か（国内FA取得者は日本人扱い） */
export const countsAsForeign = (p: Player) => !!p.isForeign && !p.hasDomesticFA;
export const isIll = (p: Player) => (p.illnessGamesLeft ?? 0) > 0;
export const getReregisterWait = (p: Player) => Math.max(0, p.reregisterWaitGames ?? 0);

export const summarizeForeign = (players: Player[]) => {
  const foreign = players.filter(countsAsForeign);
  const pitchers = foreign.filter(isPitcher).length;
  return { total: foreign.length, pitchers, fielders: foreign.length - pitchers };
};

/** 一軍の外国人登録が規定内か。違反ならその理由 */
export const validateForeignRegistration = (firstTeam: Player[]): string | null => {
  const s = summarizeForeign(firstTeam);
  if (s.total > FOREIGN_FIRST_TEAM_MAX) {
    return `外国人の一軍登録は最大${FOREIGN_FIRST_TEAM_MAX}名です（投手${s.pitchers}・野手${s.fielders}）`;
  }
  if (s.total >= 4 && (s.pitchers === 0 || s.fielders === 0)) {
    return "外国人を4名以上一軍登録するときは、投手と野手の両方を含める必要があります";
  }
  return null;
};

/** 試合当日のベンチ入り外国人が規定内か。違反ならその理由 */
export const validateForeignBench = (benchIn: Player[]): string | null => {
  const s = summarizeForeign(benchIn);
  if (s.total > FOREIGN_BENCH_MAX) {
    return `外国人のベンチ入りは1試合${FOREIGN_BENCH_MAX}名までです（現在${s.total}名）`;
  }
  if (s.total === FOREIGN_BENCH_MAX && (s.pitchers === 0 || s.fielders === 0)) {
    return `外国人${FOREIGN_BENCH_MAX}名を投手だけ・野手だけでベンチ入りさせることはできません`;
  }
  return null;
};

/** 一軍登録できない理由（体調不良・10日ルール・外国人枠）。登録できるなら null */
export const getPromotionBlockReason = (roster: Player[], player: Player): string | null => {
  if (isIll(player)) {
    return `${player.name}は体調不良（感染症特例）で抹消中です（あと${player.illnessGamesLeft}試合）`;
  }
  if (isInjured(player)) {
    return `${player.name}は故障者リスト入り中です（あと${player.injuryGamesLeft}試合）`;
  }
  const wait = getReregisterWait(player);
  if (wait > 0) {
    return `${player.name}は登録抹消から10日間は再登録できません（あと${wait}試合）`;
  }
  const nextFirst = [...roster.filter((p) => isFirstTeam(p) && p.id !== player.id), player];
  return validateForeignRegistration(nextFirst);
};

/** 一軍から外せない理由（外国人の投手・野手バランスが崩れる場合）。外せるなら null */
export const getDemotionBlockReason = (roster: Player[], player: Player): string | null => {
  if (!countsAsForeign(player)) return null;
  const nextFirst = roster.filter((p) => isFirstTeam(p) && p.id !== player.id);
  const reason = validateForeignRegistration(nextFirst);
  return reason ? `${player.name}を外すと規定違反になります：${reason}` : null;
};

/** 一軍から外した選手の状態。通常は10日間の再登録待ち（感染症特例・代替選手の復帰は免除） */
export const markDemoted = (p: Player, exempt = false): Player => ({
  ...p,
  isBenchOut: false,
  replacementForId: undefined,
  reregisterWaitGames: exempt ? undefined : REREGISTER_WAIT_GAMES,
});

/** 1試合日経過: 再登録待ちを1つ進める */
export const advanceRegistrationDay = (roster: Player[]): Player[] =>
  roster.map((p) => {
    const wait = getReregisterWait(p);
    if (wait <= 0) return p.reregisterWaitGames == null ? p : { ...p, reregisterWaitGames: undefined };
    return { ...p, reregisterWaitGames: wait - 1 > 0 ? wait - 1 : undefined };
  });

/**
 * 二軍から昇格させる代わりの選手を選ぶ（同じ投手/野手、できれば同じ役割・守備位置、能力順）。
 * 体調不良・再登録待ちの選手や、外国人枠を超える選手は選ばない。
 */
export const findReplacement = (roster: Player[], forPlayer: Player): Player | null => {
  const firstTeam = roster.filter((p) => isFirstTeam(p) && p.id !== forPlayer.id);
  const candidates = roster.filter(
    (p) =>
      statusOf(p) === "二軍" &&
      p.id !== forPlayer.id &&
      !isIll(p) &&
      !isInjured(p) &&
      getReregisterWait(p) === 0 &&
      isPitcher(p) === isPitcher(forPlayer) &&
      (!countsAsForeign(p) || !validateForeignRegistration([...firstTeam, p])),
  );
  const samePos = isPitcher(forPlayer)
    ? candidates.filter((p) => (p.pitcherRole || "中継ぎ") === (forPlayer.pitcherRole || "中継ぎ"))
    : candidates.filter((p) => p.position === forPlayer.position);
  const pool = samePos.length > 0 ? samePos : candidates;
  if (pool.length === 0) return null;
  return pool.reduce((best, p) => (abilityScore(p) > abilityScore(best) ? p : best), pool[0]);
};

/** 一軍の外国人が規定を超えていれば、能力の低い外国人を二軍へ回し、日本人選手で埋める（編成用・10日ルールなし） */
export const enforceForeignFirstTeam = (roster: Player[]): Player[] => {
  let r = [...roster];
  for (let guard = 0; guard < 20; guard++) {
    const first = r.filter(isFirstTeam);
    if (!validateForeignRegistration(first)) break;
    const foreign = first.filter(countsAsForeign);
    const pitchers = foreign.filter(isPitcher);
    const fielders = foreign.filter((p) => !isPitcher(p));
    const pool = pitchers.length >= fielders.length ? pitchers : fielders;
    if (pool.length === 0) break;
    const victim = pool.reduce((w, p) => (abilityScore(p) < abilityScore(w) ? p : w), pool[0]);
    r = r.map((p) => (p.id === victim.id ? { ...p, rosterStatus: "二軍" as const, isBenchOut: false } : p));
    const repl = findReplacement(r, victim);
    if (repl) r = r.map((p) => (p.id === repl.id ? { ...p, rosterStatus: "一軍" as const } : p));
  }
  return r;
};

/**
 * ベンチ入り外国人を規定内に収める（出場予定の選手は外さない）。
 * 登板予定のない外国人先発 → 外国人中継ぎ → 外国人野手の順にベンチ外へ。
 * ベンチ外の人数が上限を超えたら、日本人投手のベンチ外を1名解除して釣り合わせる。
 */
export const enforceForeignBench = (roster: Player[], protectedIds: Iterable<string> = []): Player[] => {
  const prot = new Set(protectedIds);
  let r = [...roster];
  for (let guard = 0; guard < 10; guard++) {
    const active = r.filter((p) => isFirstTeam(p) && !p.isBenchOut);
    if (!validateForeignBench(active)) break;
    const s = summarizeForeign(active);
    let pool = active.filter((p) => countsAsForeign(p) && !prot.has(p.id));
    if (s.total <= FOREIGN_BENCH_MAX) {
      // 4名が同じ種類に偏っている → その種類を1名外す
      pool = pool.filter((p) => (s.fielders === 0 ? isPitcher(p) : !isPitcher(p)));
    }
    if (pool.length === 0) break;
    const order = (p: Player) => (isPitcher(p) ? (p.pitcherRole === "先発" ? 0 : 1) : 2);
    const victim = [...pool].sort((a, b) => order(a) - order(b) || abilityScore(a) - abilityScore(b))[0];
    r = r.map((p) => (p.id === victim.id ? { ...p, isBenchOut: true } : p));

    const firstCount = r.filter(isFirstTeam).length;
    const target = getBenchOutTargetCount(firstCount);
    if (countBenchOut(r) > target) {
      const releasable = r
        .filter((p) => isFirstTeam(p) && p.isBenchOut && !countsAsForeign(p) && isPitcher(p))
        .sort((a, b) => (b.daysSinceLastPitch ?? 99) - (a.daysSinceLastPitch ?? 99));
      if (releasable[0]) r = r.map((p) => (p.id === releasable[0].id ? { ...p, isBenchOut: false } : p));
    }
  }
  return r;
};

/** 試合当日のベンチ外を自動設定（投手の休み＋外国人ベンチ入り4名ルール） */
export const autoAssignGameDayBench = (roster: Player[], activePlayers: Player[]): Player[] => {
  const protectedIds = activePlayers.map((p) => p.id).filter(Boolean);
  return enforceForeignBench(autoAssignBenchOut(roster, activePlayers), protectedIds);
};

/**
 * ベンチ外の手動切替。投手に加え、外国人枠の調整のため外国人野手も切り替えられる。
 * 外国人のベンチ入りが規定を超える切替はできない。
 */
export const toggleBenchOutWithRules = (
  roster: Player[],
  playerId: string,
  protectedIds: Iterable<string> = [],
): { ok: true; roster: Player[] } | { ok: false; error: string } => {
  const protectedSet = new Set(protectedIds);
  const player = roster.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: "選手が見つかりません。" };

  const benchViolated = !!validateForeignBench(roster.filter((p) => isFirstTeam(p) && !p.isBenchOut));
  let next: Player[];
  if (countsAsForeign(player) && (!isPitcher(player) || (benchViolated && !player.isBenchOut))) {
    if (!isFirstTeam(player)) return { ok: false, error: "ベンチ外は一軍登録選手のみ設定できます。" };
    if (protectedSet.has(playerId) && !player.isBenchOut) {
      return { ok: false, error: "本日のスタメン／登板投手はベンチ外にできません。" };
    }
    if (!player.isBenchOut) {
      const target = getBenchOutTargetCount(roster.filter(isFirstTeam).length);
      if (countBenchOut(roster) >= target && !benchViolated) {
        return { ok: false, error: `ベンチ外は最大${target}名です。先に他の選手のベンチ外を解除してください。` };
      }
    }
    next = roster.map((p) => (p.id === playerId ? { ...p, isBenchOut: !p.isBenchOut } : p));
  } else {
    const result = toggleBenchOutPlayer(roster, playerId, protectedSet);
    if (result.ok === false) return result;
    next = result.roster;
  }

  const benchReason = validateForeignBench(next.filter((p) => isFirstTeam(p) && !p.isBenchOut));
  if (benchReason && player.isBenchOut) return { ok: false, error: benchReason };
  return { ok: true, roster: next };
};

/** 体調不良の発生と回復を1試合日ぶん進める（感染症特例） */
export const processIllnessDay = (
  roster: Player[],
  firstTeamMax: number,
  rng: Rng = Math.random,
): { roster: Player[]; notices: string[] } => {
  let r = [...roster];
  const notices: string[] = [];
  const setPlayer = (id: string, patch: Partial<Player>) => {
    r = r.map((p) => (p.id === id ? { ...p, ...patch } : p));
  };

  // 回復: 代替指名選手は自動で二軍へ（10日ルール免除）、本人は一軍に復帰
  for (const sick of roster.filter(isIll)) {
    const left = (sick.illnessGamesLeft ?? 0) - 1;
    if (left > 0) {
      setPlayer(sick.id, { illnessGamesLeft: left });
      continue;
    }
    setPlayer(sick.id, { illnessGamesLeft: undefined });
    const repl = r.find((p) => p.replacementForId === sick.id && isFirstTeam(p));
    if (repl) setPlayer(repl.id, { rosterStatus: "二軍", isBenchOut: false, replacementForId: undefined });
    r = r.map((p) => (p.replacementForId === sick.id ? { ...p, replacementForId: undefined } : p));

    const me = r.find((p) => p.id === sick.id)!;
    const firstTeam = r.filter(isFirstTeam);
    const block =
      firstTeam.length >= firstTeamMax
        ? "一軍枠に空きがない"
        : validateForeignRegistration([...firstTeam, me]);
    if (!block) {
      setPlayer(sick.id, { rosterStatus: "一軍", isBenchOut: false, reregisterWaitGames: undefined });
      notices.push(`${me.name}が体調不良から回復し一軍に復帰${repl ? `（代替指名の${repl.name}は二軍へ）` : ""}`);
    } else {
      notices.push(`${me.name}が体調不良から回復（${block}ため二軍で待機。すぐ再登録できます）`);
    }
  }

  // 新たな体調不良: 抹消（10日ルール免除）して代替指名選手を昇格
  for (const p of r.filter((x) => isFirstTeam(x) && !isIll(x))) {
    if (rng() >= ILLNESS_CHANCE_PER_GAME) continue;
    const games = 3 + Math.floor(rng() * 5);
    setPlayer(p.id, {
      rosterStatus: "二軍",
      isBenchOut: false,
      illnessGamesLeft: games,
      reregisterWaitGames: undefined,
      replacementForId: undefined,
    });
    const repl = findReplacement(r, p);
    if (repl) {
      setPlayer(repl.id, { rosterStatus: "一軍", isBenchOut: false, replacementForId: p.id });
      notices.push(`【感染症特例】${p.name}が体調不良で登録抹消（約${games}試合）。代替指名選手の${repl.name}が一軍昇格`);
    } else {
      notices.push(`【感染症特例】${p.name}が体調不良で登録抹消（約${games}試合）。代わりの選手はいませんでした`);
    }
  }

  return { roster: r, notices };
};

/**
 * 試合後、負傷した一軍選手を故障者リスト（二軍）へ移し、空きがあれば代わりを昇格する。
 * 10日ルールは付けない。
 */
export const placeInjuredPlayersOnList = (
  roster: Player[],
  firstTeamMax: number,
): { roster: Player[]; notices: string[] } => {
  let next = [...roster];
  const notices: string[] = [];
  const setPlayer = (id: string, patch: Partial<Player>) => {
    next = next.map((p) => (p.id === id ? { ...p, ...patch } : p));
  };

  for (const injured of roster.filter((p) => isInjured(p) && isFirstTeam(p))) {
    setPlayer(injured.id, {
      rosterStatus: "二軍",
      isBenchOut: false,
      reregisterWaitGames: undefined,
    });
    const firstTeam = next.filter(isFirstTeam);
    const repl = findReplacement(next, injured);
    const canPromote =
      !!repl &&
      firstTeam.length < firstTeamMax &&
      (!countsAsForeign(repl) || !validateForeignRegistration([...firstTeam, repl]));
    if (canPromote && repl) {
      setPlayer(repl.id, { rosterStatus: "一軍", isBenchOut: false });
      notices.push(
        `【故障】${injured.name}が${injured.injuryLabel || "負傷"}で故障者リスト入り（あと${injured.injuryGamesLeft}試合）。${repl.name}が一軍昇格`,
      );
    } else {
      notices.push(
        `【故障】${injured.name}が${injured.injuryLabel || "負傷"}で故障者リスト入り（あと${injured.injuryGamesLeft}試合）`,
      );
    }
  }
  return { roster: next, notices };
};

const randRange = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

/** 外国人選手としての能力・名前に置き換える（助っ人らしく当たり外れの幅が大きい） */
export const toForeignPlayer = (base: Player, usedNames: Set<string>, rng: Rng = Math.random): Player => {
  const available = FOREIGN_SURNAMES.filter((n) => !usedNames.has(n));
  const name = available.length > 0 ? available[Math.floor(rng() * available.length)] : `${FOREIGN_SURNAMES[0]}${usedNames.size}`;
  usedNames.add(name);
  const common = {
    ...base,
    name,
    isForeign: true,
    hasDomesticFA: rng() < 0.1,
    throws: (rng() < 0.75 ? "右" : "左") as "右" | "左",
    bats: (rng() < 0.6 ? "右" : "左") as "右" | "左",
    age: undefined,
    playStyle: undefined,
  };
  if (isPitcher(base)) {
    return ensurePlayerProfile(
      {
        ...common,
        pitchVelo: randRange(rng, 40, 98),
        pitchControl: randRange(rng, 25, 85),
        pitchMovement: randRange(rng, 30, 92),
      },
      rng,
    );
  }
  return ensurePlayerProfile(
    {
      ...common,
      contact: randRange(rng, 25, 85),
      power: randRange(rng, 40, 98),
      speed: randRange(rng, 15, 75),
    },
    rng,
  );
};

/**
 * ロースターの一部を外国人選手にする（投手5・野手4＝9名）。開始時は全員支配下。
 * preferFarm のときは二軍の選手から選ぶ（既存セーブの移行用）。
 */
export const assignForeignPlayers = (roster: Player[], preferFarm: boolean, rng: Rng = Math.random): Player[] => {
  const shuffle = <T,>(list: T[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const farmFirst = (list: Player[]) =>
    preferFarm ? [...list].sort((a, b) => Number(isFirstTeam(a)) - Number(isFirstTeam(b))) : list;

  const pitchers = farmFirst(shuffle(roster.filter(isPitcher)));
  const sluggerPos = ["一", "外", "三"];
  const fielders = farmFirst(
    shuffle(roster.filter((p) => !isPitcher(p))).sort(
      (a, b) => Number(!sluggerPos.includes(a.position || "")) - Number(!sluggerPos.includes(b.position || "")),
    ),
  );
  const pickedPitchers = pitchers.slice(0, TEAM_FOREIGN_PITCHERS);
  const pickedFielders = fielders.slice(0, TEAM_FOREIGN_FIELDERS);

  const usedNames = new Set(roster.filter((p) => p.isForeign).map((p) => p.name));
  const converted = new Map<string, Player>();
  [...pickedPitchers, ...pickedFielders].forEach((p) => converted.set(p.id, toForeignPlayer(p, usedNames, rng)));

  return roster.map((p) => converted.get(p.id) ?? p);
};
