import { useState } from "react";
import type { BestNinePick, AwardLeader, RookieAward } from "../logic/awards";
import type { Coach, Player } from "../types/baseball";
import {
  OFFSEASON_STEPS,
  faCandidates,
  retirementCandidates,
  type OffseasonState,
} from "../logic/offseason";
import { CONTROLLED_CAP, canPassDraft, countedControlledPicks, controlledCount, countsTowardCap, draftRoundLabel, teamStagePicks, visibleProspects, type DraftProspect } from "../logic/draft";
import { canSignForeign, visibleForeignCandidates, type ForeignCandidate } from "../logic/foreignMarket";
import { overallOf, scoutNoise, scoutedAbility } from "../logic/scoutEval";
import { getPlayerAge } from "../logic/playerProfile";
import { getServiceYears } from "../logic/careerStats";
import { LEAGUE_SHORT, type TeamId } from "../logic/league";
import { countsAsForeign } from "../logic/registrationRules";
import { getStatusRank, renderColoredRank } from "../utils/rank";

interface OffseasonPanelProps {
  year: number;
  userTeamId: TeamId;
  offseason: OffseasonState;
  leaders: AwardLeader[];
  bestNine: BestNinePick[];
  rookies: RookieAward[];
  roster: Player[];
  coaches: Coach[];
  allRosters: Record<TeamId, Player[]>;
  teamName: (id: TeamId) => string;
  onAdvanceTitles: () => void;
  onToggleRetire: (playerId: string) => void;
  onConfirmRetire: () => void;
  onToggleMlb: (playerId: string) => void;
  onConfirmMlb: () => void;
  onToggleFaDeclare: (playerId: string) => void;
  onToggleFaKeep: (playerId: string) => void;
  onToggleFaWant: (playerId: string) => void;
  faWantIds: string[];
  onConfirmFa: () => void;
  onDraftPick: (prospectId: string) => void;
  onDraftPass: () => void;
  onReleaseForeign: (playerId: string) => void;
  onSignForeign: (candidateId: string) => void;
  onFinishForeign: () => void;
  onToggleRelease: (playerId: string) => void;
  onToggleCoachReplace: (coachId: string) => void;
  onConfirmContract: () => void;
  onAutoContract: () => void;
  onStartNextSeason: () => void;
}

const shown = (value: number, coaches: Coach[], salt: string) =>
  scoutedAbility(value, scoutNoise(coaches), salt);

const isPitcher = (p: { isPitcher?: boolean; position?: string }) => !!(p.isPitcher || p.position === "投");

function AbilityBits({ player }: { player: Pick<Player, "isPitcher" | "position" | "contact" | "power" | "speed" | "pitchVelo" | "pitchControl" | "pitchMovement" | "pitchStamina"> }) {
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

function LeagueTitles({
  league,
  leaders,
  bestNine,
  rookies,
  teamName,
}: {
  league: "central" | "pacific";
  leaders: AwardLeader[];
  bestNine: BestNinePick[];
  rookies: RookieAward[];
  teamName: (id: TeamId) => string;
}) {
  const rookie = rookies.find((row) => row.league === league);
  return (
    <section className="rounded-lg border border-yellow-800/70 bg-black/30 p-3">
      <h4 className="text-xs font-black text-yellow-200 mb-2">{LEAGUE_SHORT[league]}リーグ</h4>
      <ul className="space-y-1 text-xs">
        {leaders.filter((row) => row.league === league).map((row) => (
          <li key={`${row.league}-${row.key}`} className="flex justify-between gap-2 border-b border-white/10 py-1">
            <span>{row.label}</span>
            <span>{row.playerName}（{teamName(row.teamId)}） {row.value}</span>
          </li>
        ))}
        <li className="flex justify-between gap-2 border-b border-white/10 py-1">
          <span>新人王</span>
          <span>{rookie ? `${rookie.playerName}（${teamName(rookie.teamId)}） ${rookie.value}` : "該当なし"}</span>
        </li>
      </ul>
      <h5 className="text-[11px] font-bold text-yellow-100 mt-2 mb-1">ベストナイン</h5>
      <ul className="space-y-1 text-xs">
        {bestNine.filter((row) => row.league === league).map((row, i) => (
          <li key={`${row.league}-${row.slot}-${i}`} className="flex justify-between gap-2 border-b border-white/10 py-1">
            <span>{row.slot}</span>
            <span>{row.playerName}（{teamName(row.teamId)}） {row.value}</span>
          </li>
        ))}
        {bestNine.filter((row) => row.league === league).length === 0 && <li className="text-gray-400">まだ対象になる成績がありません。</li>}
      </ul>
    </section>
  );
}

export default function OffseasonPanel(props: OffseasonPanelProps) {
  const {
    year, userTeamId, offseason, leaders, bestNine, rookies, roster, coaches, allRosters, teamName,
    onAdvanceTitles, onToggleRetire, onConfirmRetire, onToggleMlb, onConfirmMlb,
    onToggleFaDeclare, onToggleFaKeep, onToggleFaWant, faWantIds, onConfirmFa,
    onDraftPick, onDraftPass, onReleaseForeign, onSignForeign, onFinishForeign,
    onToggleRelease, onToggleCoachReplace, onConfirmContract, onAutoContract, onStartNextSeason,
  } = props;
  const step = offseason.step;
  const retireSet = new Set(offseason.retireIds);
  const mlbAllow = new Set(offseason.mlbIds ?? []);
  const mlbRequests = new Set(offseason.mlbRequestIds ?? []);
  const faDeclare = new Set(offseason.faDeclaredIds);
  const faKeep = new Set(offseason.faKeepIds);
  const faWant = new Set(faWantIds);
  const releaseSet = new Set(offseason.releaseIds ?? []);
  const coachReplace = new Set(offseason.replaceCoachIds ?? []);
  const draft = offseason.draft;
  const market = offseason.market;
  const noiseNote = `スカウト評価のぶれはおよそ±${scoutNoise(coaches)}です。`;
  const [draftSide, setDraftSide] = useState<"投手" | "野手">("投手");

  const findPlayer = (teamId: TeamId, playerId: string) => (allRosters[teamId] ?? []).find((p) => p.id === playerId);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-4 py-4 px-2 text-white font-mono w-full">
      <div className="w-full max-w-5xl flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-black text-amber-200">{year}年 オフシーズン</h2>
          <p className="text-[11px] text-gray-300 mt-1">自軍の去就を決めて、翌年の練習試合へ進みます。年俸や契約金は扱いません。</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {OFFSEASON_STEPS.map((item) => (
            <span
              key={item.id}
              className={`px-2 py-1 rounded text-[10px] font-bold border ${
                item.id === step ? "bg-amber-500 text-black border-amber-200" : "bg-black/40 text-gray-300 border-gray-700"
              }`}
            >
              {item.label}
            </span>
          ))}
        </div>

        {offseason.notices.length > 0 && (
          <ul className="text-[11px] text-amber-100 bg-black/30 border border-amber-900 rounded p-2 space-y-0.5 max-h-28 overflow-y-auto">
            {offseason.notices.slice(-12).map((note, i) => <li key={i}>{note}</li>)}
          </ul>
        )}

        {step === "titles" && (
          <section className="rounded-lg border border-yellow-800 bg-black/30 p-3">
            <h3 className="text-sm font-black text-yellow-200 mb-2">シーズンタイトル</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <LeagueTitles league="central" leaders={leaders} bestNine={bestNine} rookies={rookies} teamName={teamName} />
              <LeagueTitles league="pacific" leaders={leaders} bestNine={bestNine} rookies={rookies} teamName={teamName} />
            </div>
            <button type="button" onClick={onAdvanceTitles} className="mt-3 w-full py-2 rounded bg-amber-500 text-black font-black cursor-pointer">
              引退の確認へ
            </button>
          </section>
        )}

        {step === "retire" && (
          <section className="rounded-lg border border-rose-800 bg-black/30 p-3">
            <h3 className="text-sm font-black text-rose-200 mb-1">引退宣言</h3>
            <p className="text-[11px] text-gray-300 mb-2">候補から外したい選手はチェックを外すと残留します。他球団は自動で決めます。</p>
            {retirementCandidates(roster).length === 0 ? (
              <p className="text-xs text-gray-400">自軍に引退候補はいません。</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {retirementCandidates(roster).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 border-b border-white/10 py-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={retireSet.has(p.id)} onChange={() => onToggleRetire(p.id)} />
                      <span>{p.name}　{getPlayerAge(p)}歳　総合{overallOf(p)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={onConfirmRetire} className="mt-3 w-full py-2 rounded bg-rose-600 text-white font-black cursor-pointer">
              引退を確定する
            </button>
          </section>
        )}

        {step === "mlb" && (
          <section className="rounded-lg border border-sky-800 bg-black/30 p-3">
            <h3 className="text-sm font-black text-sky-200 mb-1">メジャー挑戦</h3>
            <p className="text-[11px] text-gray-300 mb-2">総合80以上の選手が、まれに自分から打診します。打診した選手だけ、メジャーへ行かせるか残すかを決めます。</p>
            {roster.filter((p) => mlbRequests.has(p.id)).length === 0 ? (
              <p className="text-xs text-gray-400">今オフ、自軍からメジャー挑戦を打診した選手はいません。</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {roster.filter((p) => mlbRequests.has(p.id)).map((p) => (
                  <li key={p.id} className="border-b border-white/10 py-2 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{p.name}　{getPlayerAge(p)}歳　在籍{getServiceYears(p)}年　総合{overallOf(p)}</span>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={mlbAllow.has(p.id)} onChange={() => onToggleMlb(p.id)} />
                        メジャーへ行かせる
                      </label>
                    </div>
                    <AbilityBits player={p} />
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={onConfirmMlb} className="mt-3 w-full py-2 rounded bg-sky-600 text-white font-black cursor-pointer">
              去就を確定する
            </button>
          </section>
        )}

        {step === "fa" && (
          <section className="rounded-lg border border-lime-800 bg-black/30 p-3 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-black text-lime-200 mb-1">FA</h3>
              <p className="text-[11px] text-gray-300">在籍8年以上が対象です。宣言した自軍選手は、残留にチェックすれば残します。右の枠は他球団が宣言した選手です。支配下は最大70人です。</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded border border-lime-900/80 bg-black/20 p-2">
                <h4 className="text-xs font-bold text-lime-100 mb-1">自軍のFA資格者</h4>
                {faCandidates(roster).length === 0 ? <p className="text-xs text-gray-400">該当者はいません。</p> : (
                  <ul className="space-y-2 text-xs max-h-80 overflow-y-auto">
                    {faCandidates(roster).map((p) => (
                      <li key={p.id} className="border-b border-white/10 py-1 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="min-w-[8rem]">{p.name}　{getServiceYears(p)}年　総合{overallOf(p)}</span>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={faDeclare.has(p.id)} onChange={() => onToggleFaDeclare(p.id)} />
                            宣言
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={faKeep.has(p.id)} onChange={() => onToggleFaKeep(p.id)} disabled={!faDeclare.has(p.id)} />
                            残留
                          </label>
                        </div>
                        <AbilityBits player={p} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded border border-lime-900/80 bg-black/20 p-2">
                <h4 className="text-xs font-bold text-lime-100 mb-1">他球団が宣言したFA</h4>
                {(offseason.faOtherDeclared ?? []).length === 0 ? (
                  <p className="text-xs text-gray-400">宣言した選手はいません。</p>
                ) : (
                  <ul className="space-y-2 text-xs max-h-80 overflow-y-auto">
                    {(offseason.faOtherDeclared ?? []).map((offer) => {
                      const p = findPlayer(offer.teamId, offer.playerId);
                      if (!p) return null;
                      return (
                        <li key={p.id} className="border-b border-white/10 py-1 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <span>{p.name}（{teamName(offer.teamId)}）　総合{overallOf(p)}</span>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input type="checkbox" checked={faWant.has(p.id)} onChange={() => onToggleFaWant(p.id)} />
                              獲得希望
                            </label>
                          </div>
                          <AbilityBits player={p} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
            <button type="button" onClick={onConfirmFa} className="w-full py-2 rounded bg-lime-600 text-black font-black cursor-pointer">
              FAを確定する
            </button>
          </section>
        )}

        {step === "draft" && draft && (
          <section className="rounded-lg border border-cyan-800 bg-black/30 p-3">
            <h3 className="text-sm font-black text-cyan-200 mb-1">
              {draft.stage === "developmental" ? "育成ドラフト" : "ドラフト"}　{draftRoundLabel(draft)}
            </h3>
            <p className="text-[11px] text-gray-300 mb-2">
              {draft.stage === "developmental"
                ? "育成ドラフトは巡目の上限がありません。ウェーバーと逆ウェーバーを交互に行い、全球団が選択を終えるまで続きます。指名した選手は育成で入団します。"
                : draft.round === 1
                  ? "1巡は全球団が指名し、重なったら抽選します。外れた球団は再指名します。"
                  : "原則1球団10人までです。選択を終了できます。他球団が早く終え、合計120人に空きがあれば11巡目以降も指名できます。独立・ファーム・海外は120人に数えません。"}
              {noiseNote} 支配下 {controlledCount(roster)} / 70人。
              {draft.stage === "controlled" ? `　指名合計 ${countedControlledPicks(draft)} / ${CONTROLLED_CAP}人。自軍 ${teamStagePicks(draft, userTeamId, "controlled")}人。` : `　自軍の育成指名 ${teamStagePicks(draft, userTeamId, "developmental")}人。`}
            </p>
            {(draft.lotteryLog ?? []).length > 0 && draft.stage === "controlled" && (
              <ul className="mb-2 text-[11px] text-cyan-100 bg-black/30 border border-cyan-900 rounded p-2 space-y-0.5 max-h-28 overflow-y-auto">
                {(draft.lotteryLog ?? []).map((row) => (
                  <li key={`${row.prospectId}-${row.winnerId}`}>
                    {row.prospectName}　
                    {row.teamIds.length > 1
                      ? `競合 ${row.teamIds.map((id) => teamName(id)).join("・")} → 抽選で${teamName(row.winnerId)}`
                      : `${teamName(row.winnerId)}が単独指名`}
                  </li>
                ))}
              </ul>
            )}
            {!draft.onClock ? (
              <p className="text-xs text-lime-300">
                {countedControlledPicks(draft) >= CONTROLLED_CAP
                  ? "指名合計が120人に達したので、支配下ドラフトを終了しました。"
                  : "ドラフトは終了しました。"}
              </p>
            ) : draft.onClock !== userTeamId ? (
              <p className="text-xs text-gray-300">{teamName(draft.onClock)}の指名待ちです。</p>
            ) : draft.stage !== "developmental" && controlledCount(roster) >= 70 ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-rose-300">支配下が70人です。チーム画面で選手を育成へ移すか、選択を終了してください。</p>
                {canPassDraft(draft) && (
                  <button type="button" onClick={onDraftPass} className="px-3 py-1 rounded bg-gray-700 text-white text-xs font-bold cursor-pointer self-start">
                    選択終了
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="flex gap-1 mb-2 items-center">
                  {(["投手", "野手"] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setDraftSide(side)}
                      className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${draftSide === side ? "bg-cyan-600 text-white" : "bg-black/40 text-gray-300 border border-gray-700"}`}
                    >
                      {side}
                    </button>
                  ))}
                  {canPassDraft(draft) && (
                    <button type="button" onClick={onDraftPass} className="ml-auto px-3 py-1 rounded bg-gray-700 text-white text-xs font-bold cursor-pointer">
                      選択終了
                    </button>
                  )}
                </div>
                <ul className="space-y-1 text-xs max-h-72 overflow-y-auto">
                  {visibleProspects(draft, coaches)
                    .filter((p: DraftProspect) => (draftSide === "投手" ? p.isPitcher : !p.isPitcher))
                    .map((p: DraftProspect) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 border-b border-white/10 py-1">
                        <span className="flex flex-col gap-1">
                          <span>{p.name}　{p.source}　{p.position}　表示総合{shown(overallOf(p), coaches, p.id)}{draft.stage === "controlled" && !countsTowardCap(p) ? "　120人枠外" : ""}</span>
                          <AbilityBits player={p} />
                        </span>
                        <button type="button" onClick={() => onDraftPick(p.id)} className="px-2 py-1 rounded bg-cyan-700 text-white font-bold cursor-pointer">
                          指名
                        </button>
                      </li>
                    ))}
                </ul>
              </>
            )}
            {draft.picks.length > 0 && (
              <ul className="mt-2 text-[10px] text-gray-300 max-h-28 overflow-y-auto">
                {draft.picks.map((pick, i) => (
                  <li key={`${pick.prospectId}-${i}`}>
                    {pick.stage === "developmental" ? "育成" : ""}{pick.round}巡　{teamName(pick.teamId)}　{pick.prospectName}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {step === "foreign" && market && (
          <section className="rounded-lg border border-orange-800 bg-black/30 p-3 flex flex-col gap-2">
            <h3 className="text-sm font-black text-orange-200">外国人獲得</h3>
            <p className="text-[11px] text-gray-300">{noiseNote} 外国人は最大9名で、投手と野手の両方を残します。</p>
            <div>
              <h4 className="text-xs font-bold mb-1">在籍中の外国人</h4>
              <ul className="text-xs space-y-1">
                {roster.filter(countsAsForeign).map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>{p.name}　{p.position}　総合{overallOf(p)}</span>
                    <button type="button" onClick={() => onReleaseForeign(p.id)} className="px-2 py-0.5 rounded bg-gray-700 text-white cursor-pointer">外す</button>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="space-y-1 text-xs max-h-64 overflow-y-auto">
              {visibleForeignCandidates(market, coaches).map((c: ForeignCandidate) => {
                const block = canSignForeign(roster, c);
                return (
                  <li key={c.id} className="flex items-center justify-between gap-2 border-b border-white/10 py-1">
                    <span className="flex flex-col gap-1">
                      <span>{c.name}　{c.position}　{c.age}歳　表示総合{shown(overallOf(c), coaches, c.id)}</span>
                      <AbilityBits player={c} />
                    </span>
                    <button
                      type="button"
                      disabled={!!block}
                      title={block ?? "獲得"}
                      onClick={() => onSignForeign(c.id)}
                      className="px-2 py-1 rounded bg-orange-600 text-white font-bold cursor-pointer disabled:opacity-40"
                    >
                      {block ?? "獲得"}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={onFinishForeign} className="w-full py-2 rounded bg-orange-500 text-black font-black cursor-pointer">
              契約更改へ
            </button>
          </section>
        )}

        {step === "contract" && (
          <section className="rounded-lg border border-violet-800 bg-black/30 p-3 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-black text-violet-200 mb-1">契約更改</h3>
              <p className="text-[11px] text-gray-300">金額はありません。選手は残留か戦力外、コーチは続投か交代を選びます。全自動でも決められます。</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <h4 className="text-xs font-bold text-violet-100 mb-1">選手</h4>
                <ul className="space-y-1 text-xs max-h-72 overflow-y-auto">
                  {roster.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 border-b border-white/10 py-1">
                      <span>{p.name}　{getPlayerAge(p)}歳　総合{overallOf(p)}</span>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={releaseSet.has(p.id)} onChange={() => onToggleRelease(p.id)} />
                        戦力外
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-bold text-violet-100 mb-1">コーチ陣</h4>
                <ul className="space-y-1 text-xs">
                  {coaches.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 border-b border-white/10 py-1">
                      <span>{c.name}　指導力{c.ability}</span>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={coachReplace.has(c.id)} onChange={() => onToggleCoachReplace(c.id)} />
                        交代
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <button type="button" onClick={onAutoContract} className="w-full py-2 rounded bg-violet-800 text-white font-black cursor-pointer">
              全自動で契約更改する
            </button>
            <button type="button" onClick={onConfirmContract} className="w-full py-2 rounded bg-violet-600 text-white font-black cursor-pointer">
              契約更改を確定する
            </button>
          </section>
        )}

        {step === "done" && (
          <section className="rounded-lg border border-fuchsia-800 bg-black/30 p-3">
            <h3 className="text-sm font-black text-fuchsia-200 mb-2">オフシーズン完了</h3>
            <p className="text-xs text-gray-300 mb-3">年齢と在籍年数を進め、2月から3月の練習試合へ入ります。練習試合の成績は順位にもタイトルにも入りません。</p>
            <button type="button" onClick={onStartNextSeason} className="w-full py-2 rounded bg-fuchsia-600 text-white font-black cursor-pointer">
              翌シーズンの練習試合へ
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
