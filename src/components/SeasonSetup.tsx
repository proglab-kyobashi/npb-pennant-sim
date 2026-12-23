import { useMemo, useState } from "react";
import {
  franchiseContrastText,
  franchiseOverall,
  getFranchise,
} from "../data/franchises";
import {
  CENTRAL_TEAM_IDS,
  LEAGUE_LABEL,
  PACIFIC_TEAM_IDS,
  type LeagueId,
  type TeamId,
} from "../logic/league";
import {
  createCustomDraft,
  createOfficialDraft,
  randomizeTeamOveralls,
  resetOverallsToCatalog,
  validateSetupDraft,
  type FranchiseMode,
  type SetupDraftTeam,
} from "../logic/season";
import { TEAM_NAME_MAX_LENGTH, TEAM_SHORT_MAX_LENGTH } from "../logic/teamNames";

interface SeasonSetupProps {
  onStart: (draft: SetupDraftTeam[], userTeamId: TeamId, mode: FranchiseMode) => void;
  onOpenHelp?: () => void;
}

export default function SeasonSetup({ onStart, onOpenHelp }: SeasonSetupProps) {
  const [mode, setMode] = useState<FranchiseMode>("official");
  const [draft, setDraft] = useState<SetupDraftTeam[]>(() => createOfficialDraft());
  const [userTeamId, setUserTeamId] = useState<TeamId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<TeamId | null>(null);

  const byId = useMemo(
    () => Object.fromEntries(draft.map((t) => [t.id, t])) as Record<TeamId, SetupDraftTeam>,
    [draft],
  );

  const switchMode = (next: FranchiseMode) => {
    setMode(next);
    setDraft(next === "official" ? createOfficialDraft() : createCustomDraft());
    setUserTeamId(null);
    setDetailId(null);
    setError(null);
  };

  const patch = (id: TeamId, partial: Partial<SetupDraftTeam>) => {
    setDraft((prev) => prev.map((t) => (t.id === id ? { ...t, ...partial } : t)));
    setError(null);
  };

  const handleStart = () => {
    const err = validateSetupDraft(draft, userTeamId, mode);
    if (err || !userTeamId) {
      setError(err || "自球団を選んでください");
      return;
    }
    onStart(draft, userTeamId, mode);
  };

  const renderLeague = (ids: TeamId[], leagueKey: LeagueId) => (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-black text-lime-400 border-b border-lime-900 pb-1">
        {LEAGUE_LABEL[leagueKey]}
      </h3>
      <div className="flex flex-col gap-2">
        {ids.map((id) => {
          const t = byId[id];
          const f = getFranchise(id);
          const selected = userTeamId === id;
          const canEdit = !!userTeamId && selected;
          const color = t?.color ?? f.color;
          const textOnColor = franchiseContrastText(color);
          const catalogOverall = franchiseOverall(f);
          return (
            <div
              key={id}
              className={`rounded border overflow-hidden ${
                selected ? "border-lime-500 ring-1 ring-lime-500/60" : "border-gray-700"
              }`}
            >
              <label
                className="flex flex-col gap-1.5 px-2.5 py-2 bg-black/40 cursor-pointer hover:bg-black/55"
                style={{ borderLeft: `4px solid ${color}` }}
              >
                <div className="flex items-start gap-2">
                  <input
                    type="radio"
                    name="userTeam"
                    checked={selected}
                    onChange={() => {
                      setUserTeamId(id);
                      setDetailId(id);
                      setError(null);
                    }}
                    className="accent-lime-500 mt-1"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-black"
                        style={{ backgroundColor: color, color: textOnColor }}
                      >
                        {t?.shortName ?? f.shortName}
                      </span>
                      <span className="font-bold text-white text-xs truncate">{t?.name ?? f.name}</span>
                      {selected && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-lime-900 border border-lime-600 text-lime-200 font-bold">
                          自球団
                        </span>
                      )}
                    </div>
                    {mode === "official" ? (
                      <div className="text-[10px] text-gray-400 font-sans">
                        {f.prefecture}　／　{f.parkName}　／　方針: {f.philosophy}
                      </div>
                    ) : (
                      <div className="text-[10px] text-gray-400 font-sans">
                        球場: {t?.venue || "未設定"}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-gray-300 font-sans">
                      {mode === "official" && (
                        <>
                          <span>カタログ総合{catalogOverall}</span>
                          <span className="text-cyan-300">投{t?.pitcherOverall}</span>
                          <span className="text-cyan-300">野{t?.fielderOverall}</span>
                        </>
                      )}
                      {mode === "custom" && (
                        <>
                          <span className="text-cyan-300">投{t?.pitcherOverall}</span>
                          <span className="text-cyan-300">野{t?.fielderOverall}</span>
                        </>
                      )}
                      {canEdit ? (
                        <button
                          type="button"
                          className="ml-auto px-2 py-0.5 text-[10px] font-bold rounded border border-gray-600 text-gray-300 hover:bg-gray-800 cursor-pointer"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDetailId((prev) => (prev === id ? null : id));
                          }}
                        >
                          {detailId === id ? "編集を閉じる" : "編集"}
                        </button>
                      ) : (
                        <span className="ml-auto text-[9px] text-gray-500">
                          {!userTeamId ? "タップで自球団に選ぶ" : "編集不可（タップで自球団に変更可）"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </label>

              {canEdit && detailId === id && t && (
                <div className="px-3 py-2 bg-black/60 border-t border-gray-800 text-[11px] font-sans text-gray-200 space-y-2">
                  {mode === "custom" && (
                    <>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-gray-400 text-[10px]">球団名</span>
                        <input
                          type="text"
                          value={t.name}
                          maxLength={TEAM_NAME_MAX_LENGTH}
                          onChange={(e) => patch(id, { name: e.target.value })}
                          className="bg-gray-950 border border-gray-600 rounded px-2 py-1 text-white font-bold"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-0.5">
                          <span className="text-gray-400 text-[10px]">略名</span>
                          <input
                            type="text"
                            value={t.shortName}
                            maxLength={TEAM_SHORT_MAX_LENGTH}
                            onChange={(e) => patch(id, { shortName: e.target.value })}
                            className="bg-gray-950 border border-gray-600 rounded px-2 py-1 text-white font-bold"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="text-gray-400 text-[10px]">カラー</span>
                          <div className="flex gap-1">
                            <input
                              type="color"
                              value={t.color}
                              onChange={(e) => patch(id, { color: e.target.value.toUpperCase() })}
                              className="h-8 w-10 cursor-pointer bg-transparent border-0"
                            />
                            <input
                              type="text"
                              value={t.color}
                              onChange={(e) => patch(id, { color: e.target.value })}
                              className="flex-1 bg-gray-950 border border-gray-600 rounded px-2 py-1 text-white font-mono text-[10px]"
                            />
                          </div>
                        </label>
                      </div>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-gray-400 text-[10px]">球場名</span>
                        <input
                          type="text"
                          value={t.venue}
                          maxLength={TEAM_NAME_MAX_LENGTH}
                          onChange={(e) => patch(id, { venue: e.target.value })}
                          className="bg-gray-950 border border-gray-600 rounded px-2 py-1 text-white"
                        />
                      </label>
                    </>
                  )}

                  {mode === "official" && (
                    <div className="text-[10px] text-amber-200/90">
                      公式球団のため、名前・略名・色は変更できません。選手能力はランダムで決まります（数字の手入力はできません）。
                    </div>
                  )}
                  {mode === "custom" && (
                    <div className="text-[10px] text-cyan-200/90">
                      選手能力はランダムで決まります。数字の手入力はできません。
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-gray-950/80 rounded border border-gray-800 px-2 py-1.5">
                      <div className="text-gray-500 text-[10px]">投手総合（目安）</div>
                      <div className="font-black text-cyan-200 text-sm">{t.pitcherOverall}</div>
                    </div>
                    <div className="bg-gray-950/80 rounded border border-gray-800 px-2 py-1.5">
                      <div className="text-gray-500 text-[10px]">野手総合（目安）</div>
                      <div className="font-black text-cyan-200 text-sm">{t.fielderOverall}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) =>
                        prev.map((x) => (x.id === id ? randomizeTeamOveralls(x) : x)),
                      )
                    }
                    className="px-2 py-1 text-[10px] font-bold rounded border border-cyan-700 text-cyan-200 hover:bg-cyan-950 cursor-pointer"
                  >
                    この球団の選手能力をランダム
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#001a00] text-white font-mono flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#002b00] border-4 border-lime-700 rounded-xl shadow-2xl p-5 flex flex-col gap-4 max-h-[96vh] overflow-y-auto">
        <div className="border-b border-lime-900 pb-3">
          <img
            src={`${import.meta.env.BASE_URL}title-logo.png`}
            alt="プロ野球ペナントシミュレータ"
            className="w-full max-w-[16rem] h-auto mb-2"
            draggable={false}
          />
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-lime-400 tracking-tight">シーズンセットアップ</h1>
            {onOpenHelp ? (
              <button
                type="button"
                onClick={onOpenHelp}
                className="shrink-0 px-2.5 py-1.5 text-[11px] font-bold rounded border border-cyan-700 bg-black/40 text-cyan-200 hover:bg-cyan-950 cursor-pointer"
              >
                使用説明
              </button>
            ) : null}
          </div>
          <p className="text-xs text-gray-300 font-sans mt-1.5 leading-relaxed">
            まず自球団を選んでください。<strong className="text-lime-200">シーズン開始前なら何度でも選び直せます</strong>。
            編集できるのは選んだ自球団だけです。選手能力はランダムです。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchMode("official")}
            className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
              mode === "official" ? "bg-lime-500 text-black" : "bg-gray-700 text-white hover:bg-gray-600"
            }`}
          >
            公式12球団
          </button>
          <button
            type="button"
            onClick={() => switchMode("custom")}
            className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
              mode === "custom" ? "bg-lime-500 text-black" : "bg-gray-700 text-white hover:bg-gray-600"
            }`}
          >
            オリジナル12球団
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!userTeamId}
            onClick={() => {
              if (!userTeamId) return;
              setDraft((prev) =>
                prev.map((x) => (x.id === userTeamId ? randomizeTeamOveralls(x) : x)),
              );
            }}
            className={`px-3 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
              userTeamId
                ? "bg-cyan-800 hover:bg-cyan-700 text-white"
                : "bg-gray-900 text-gray-600 cursor-not-allowed"
            }`}
          >
            自球団の選手能力をランダム
          </button>
          {mode === "official" && (
            <button
              type="button"
              disabled={!userTeamId}
              onClick={() => {
                if (!userTeamId) return;
                setDraft((prev) => {
                  const resetTeam = resetOverallsToCatalog(prev).find((x) => x.id === userTeamId);
                  if (!resetTeam) return prev;
                  return prev.map((x) => (x.id === userTeamId ? resetTeam : x));
                });
              }}
              className={`px-3 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
                userTeamId
                  ? "bg-gray-700 hover:bg-gray-600 text-white"
                  : "bg-gray-900 text-gray-600 cursor-not-allowed"
              }`}
            >
              自球団の能力をカタログ基準に戻す
            </button>
          )}
          {mode === "custom" && !userTeamId && (
            <button
              type="button"
              onClick={() => {
                setDraft(createCustomDraft());
                setUserTeamId(null);
                setDetailId(null);
                setError(null);
              }}
              className="px-3 py-1.5 text-[10px] font-bold rounded bg-gray-700 hover:bg-gray-600 text-white cursor-pointer"
            >
              名前を再抽選（選択前のみ）
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderLeague(CENTRAL_TEAM_IDS, "central")}
          {renderLeague(PACIFIC_TEAM_IDS, "pacific")}
        </div>

        {error && (
          <div className="text-xs text-red-300 bg-red-950/50 border border-red-700 rounded px-3 py-2 font-sans">{error}</div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between border-t border-lime-900 pt-3">
          <div className="text-[11px] text-gray-400 font-sans">
            {userTeamId
              ? `モード: ${mode === "official" ? "公式" : "オリジナル"}　自球団: ${byId[userTeamId]?.name ?? userTeamId}`
              : "自球団を選ぶと開始できます"}
          </div>
          <button
            type="button"
            onClick={handleStart}
            className="px-5 py-2.5 text-sm font-black rounded bg-lime-500 hover:bg-lime-400 text-black cursor-pointer"
          >
            シーズン開始（2027年日程）
          </button>
        </div>
      </div>
    </div>
  );
}
