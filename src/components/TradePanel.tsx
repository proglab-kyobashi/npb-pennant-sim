import { useMemo, useState } from "react";
import type { Player } from "../types/baseball";
import { ALL_TEAM_IDS, type TeamId } from "../logic/league";
import { overallOf } from "../logic/scoutEval";
import { TRADE_MAX_PLAYERS, cpuAcceptsTrade, validateTrade } from "../logic/trades";
import { getStatusRank, renderColoredRank } from "../utils/rank";

interface TradePanelProps {
  userTeamId: TeamId;
  userRoster: Player[];
  rosters: Record<TeamId, Player[]>;
  teamName: (id: TeamId) => string;
  blockReason: string | null;
  onPropose: (otherId: TeamId, giveIds: string[], getIds: string[]) => string;
}

const isPitcher = (p: Player) => !!(p.isPitcher || p.position === "投");

function AbilityBits({ player }: { player: Player }) {
  const rows = isPitcher(player)
    ? [["球速", player.pitchVelo ?? 0], ["制球", player.pitchControl ?? 0], ["変化球", player.pitchMovement ?? 0], ["スタミナ", player.pitchStamina ?? 0]] as const
    : [["巧打", player.contact], ["長打", player.power], ["走力", player.speed]] as const;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {rows.map(([label, value]) => (
        <span key={label} className="inline-flex items-baseline gap-0.5 rounded border border-white/10 bg-black/35 px-1 py-0.5 text-[10px]">
          <span className="font-bold text-gray-200">{label}</span>
          {renderColoredRank(getStatusRank(value))}
          <span className="font-bold text-white">{value}</span>
        </span>
      ))}
    </span>
  );
}

function PlayerPickList({
  players,
  selected,
  onToggle,
}: {
  players: Player[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const sorted = [...players].sort((a, b) => overallOf(b) - overallOf(a) || a.name.localeCompare(b.name, "ja"));
  return (
    <ul className="space-y-1 text-xs max-h-[28rem] overflow-y-auto">
      {sorted.map((p) => {
        const checked = selected.includes(p.id);
        const full = !checked && selected.length >= TRADE_MAX_PLAYERS;
        return (
          <li key={p.id} className="border-b border-white/10 py-1">
            <label className={`flex flex-col gap-1 ${full ? "opacity-40" : "cursor-pointer"}`}>
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={checked} disabled={full} onChange={() => onToggle(p.id)} />
                <span>{p.name}　{p.position}　{p.rosterStatus || "二軍"}　総合{overallOf(p)}</span>
              </span>
              <AbilityBits player={p} />
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export default function TradePanel({ userTeamId, userRoster, rosters, teamName, blockReason, onPropose }: TradePanelProps) {
  const others = ALL_TEAM_IDS.filter((id) => id !== userTeamId);
  const [otherId, setOtherId] = useState<TeamId>(others[0]);
  const [giveIds, setGiveIds] = useState<string[]>([]);
  const [getIds, setGetIds] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const otherRoster = rosters[otherId] ?? [];

  const preview = useMemo(() => validateTrade(userRoster, otherRoster, giveIds, getIds), [userRoster, otherRoster, giveIds, getIds]);

  const toggle = (list: string[], id: string, setList: (next: string[]) => void) => {
    setMessage(null);
    setList(list.includes(id) ? list.filter((x) => x !== id) : list.length >= TRADE_MAX_PLAYERS ? list : [...list, id]);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-4 py-4 px-2 text-white font-mono w-full">
      <div className="w-full max-w-5xl flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-black text-amber-200">トレード</h2>
          <p className="text-[11px] text-gray-300 mt-1">
            自軍と相手から、それぞれ最大{TRADE_MAX_PLAYERS}人まで選びます。金額はありません。期限は7月31日で、オフシーズン中もできます。迎えた選手は二軍、育成の選手は育成のまま入ります。
          </p>
        </div>
        {blockReason ? (
          <p className="text-sm text-rose-300">{blockReason}</p>
        ) : (
          <>
            <label className="text-xs flex items-center gap-2">
              相手球団
              <select
                value={otherId}
                onChange={(e) => {
                  setOtherId(e.target.value as TeamId);
                  setGetIds([]);
                  setMessage(null);
                }}
                className="bg-black border border-gray-600 rounded px-2 py-1"
              >
                {others.map((id) => (
                  <option key={id} value={id}>{teamName(id)}</option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <section className="rounded-lg border border-lime-800 bg-black/30 p-3">
                <h3 className="text-sm font-black text-lime-200 mb-2">自軍から出す（{giveIds.length}/{TRADE_MAX_PLAYERS}）</h3>
                <PlayerPickList players={userRoster} selected={giveIds} onToggle={(id) => toggle(giveIds, id, setGiveIds)} />
              </section>
              <section className="rounded-lg border border-sky-800 bg-black/30 p-3">
                <h3 className="text-sm font-black text-sky-200 mb-2">{teamName(otherId)}から迎える（{getIds.length}/{TRADE_MAX_PLAYERS}）</h3>
                <PlayerPickList players={otherRoster} selected={getIds} onToggle={(id) => toggle(getIds, id, setGetIds)} />
              </section>
            </div>
            {preview && giveIds.length > 0 && getIds.length > 0 && <p className="text-xs text-rose-300">{preview}</p>}
            {message && <p className="text-xs text-amber-200">{message}</p>}
            <button
              type="button"
              disabled={!!preview}
              onClick={() => {
                const gives = userRoster.filter((p) => giveIds.includes(p.id));
                const gets = otherRoster.filter((p) => getIds.includes(p.id));
                if (!cpuAcceptsTrade(gives, gets)) {
                  setMessage(`${teamName(otherId)}はこのトレードを断りました。出す選手の評価が足りません。`);
                  return;
                }
                const result = onPropose(otherId, giveIds, getIds);
                setMessage(result);
                if (result.includes("成立")) {
                  setGiveIds([]);
                  setGetIds([]);
                }
              }}
              className="w-full py-2 rounded bg-amber-500 text-black font-black cursor-pointer disabled:opacity-40"
            >
              トレードを申し込む
            </button>
          </>
        )}
      </div>
    </div>
  );
}
