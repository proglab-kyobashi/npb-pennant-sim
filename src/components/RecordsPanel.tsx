import type { AwardLeader, BestNinePick, RookieAward } from "../logic/awards";
import type { RecordMark, SeasonHonor } from "../logic/records";
import { LEAGUE_SHORT } from "../logic/league";
import type { TeamId } from "../logic/league";

interface RecordsPanelProps {
  year: number;
  leaders: AwardLeader[];
  bestNine: BestNinePick[];
  rookies: RookieAward[];
  marks: RecordMark[];
  seasons: SeasonHonor[];
  teamName: (id: TeamId) => string;
  finalized: boolean;
}

export default function RecordsPanel({ year, leaders, bestNine, rookies, marks, seasons, teamName, finalized }: RecordsPanelProps) {
  const leagues = ["central", "pacific"] as const;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-4 py-4 px-2 text-white font-mono w-full">
      <div className="w-full max-w-4xl flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-black text-yellow-300">{year}年 シーズンタイトル</h2>
          <p className="text-[11px] text-gray-300 mt-1">
            {finalized ? "シーズン終了時点の確定タイトルです。" : "ここまでの途中経過です。打率と防御率は規定に達した選手だけが対象です。"}
            練習試合の成績は入りません。リーグごとに表示します。
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {leagues.map((league) => {
            const rookie = rookies.find((row) => row.league === league);
            return (
              <section key={league} className="rounded-lg border border-yellow-800/70 bg-black/30 p-3">
                <h3 className="text-sm font-black text-yellow-200 mb-2">{LEAGUE_SHORT[league]}リーグ</h3>
                <ul className="space-y-1 text-xs">
                  {leaders.filter((row) => row.league === league).map((row) => (
                    <li key={`${league}-${row.key}`} className="flex justify-between gap-2 border-b border-white/10 py-1">
                      <span className="text-yellow-100 font-bold">{row.label}</span>
                      <span className="text-right">
                        {row.playerName}
                        <span className="text-gray-400">（{teamName(row.teamId)}）</span>
                        <span className="text-lime-300 ml-1">{row.value}</span>
                      </span>
                    </li>
                  ))}
                  <li className="flex justify-between gap-2 border-b border-white/10 py-1">
                    <span className="text-yellow-100 font-bold">新人王</span>
                    <span className="text-right">
                      {rookie ? (
                        <>
                          {rookie.playerName}
                          <span className="text-gray-400">（{teamName(rookie.teamId)}）</span>
                          <span className="text-lime-300 ml-1">{rookie.value}</span>
                        </>
                      ) : "該当なし"}
                    </span>
                  </li>
                  {leaders.filter((row) => row.league === league).length === 0 && (
                    <li className="text-gray-400">まだ対象になる成績がありません。</li>
                  )}
                </ul>
                <h4 className="text-xs font-black text-yellow-100 mt-3 mb-1">ベストナイン</h4>
                <ul className="space-y-1 text-xs">
                  {bestNine.filter((row) => row.league === league).map((row, i) => (
                    <li key={`${league}-${row.slot}-${i}`} className="flex justify-between gap-2 border-b border-white/10 py-1">
                      <span className="text-yellow-100 font-bold">{row.slot}</span>
                      <span className="text-right">
                        {row.playerName}
                        <span className="text-gray-400">（{teamName(row.teamId)}）</span>
                        <span className="text-lime-300 ml-1">{row.value}</span>
                      </span>
                    </li>
                  ))}
                  {bestNine.filter((row) => row.league === league).length === 0 && (
                    <li className="text-gray-400">まだ対象になる成績がありません。</li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>

        <section className="rounded-lg border border-cyan-800/70 bg-black/30 p-3">
          <h3 className="text-sm font-black text-cyan-200 mb-2">歴代記録</h3>
          <ul className="space-y-1 text-xs">
            {marks.map((mark) => (
              <li key={`${mark.scope}-${mark.key}`} className="flex justify-between gap-2 border-b border-white/10 py-1">
                <span className="text-cyan-100 font-bold">{mark.label}</span>
                <span>
                  {mark.playerName}
                  <span className="text-gray-400">（{teamName(mark.teamId)}・{mark.year}）</span>
                  <span className="text-lime-300 ml-1">{mark.display}</span>
                </span>
              </li>
            ))}
            {marks.length === 0 && <li className="text-gray-400">まだ記録がありません。</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-fuchsia-800/70 bg-black/30 p-3">
          <h3 className="text-sm font-black text-fuchsia-200 mb-2">シーズンの記録</h3>
          {seasons.length === 0 ? (
            <p className="text-xs text-gray-400">シーズンが終わると、優勝とタイトルがここに残ります。</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {seasons.map((season) => (
                <li key={season.year} className="border border-white/10 rounded p-2">
                  <div className="font-bold text-fuchsia-100">{season.year}年</div>
                  <div className="text-gray-300 mt-1">
                    交流戦 {season.interleagueChamp ? teamName(season.interleagueChamp) : "—"}
                    ／ ペリ優勝 {season.centralChamp ? teamName(season.centralChamp) : "—"}
                    ／ アト優勝 {season.pacificChamp ? teamName(season.pacificChamp) : "—"}
                    ／ 日本一 {season.japanChamp ? teamName(season.japanChamp) : "—"}
                  </div>
                  <div className="grid gap-2 md:grid-cols-2 mt-2">
                    {leagues.map((league) => {
                      const prefix = league === "central" ? "ペ" : "ア";
                      const titles = season.titles.filter((row) => row.league === league || row.label.startsWith(prefix));
                      const nine = (season.bestNine ?? []).filter((row) => row.league === league);
                      const rookie = (season.rookies ?? []).find((row) => row.league === league);
                      return (
                        <div key={`${season.year}-${league}`} className="text-gray-300">
                          <div className="font-bold text-fuchsia-100">{LEAGUE_SHORT[league]}</div>
                          {titles.map((row) => (
                            <div key={`${row.label}-${row.playerName}`}>{row.label.replace(/^[ペパア]\s/, "")} {row.playerName} {row.value}</div>
                          ))}
                          {rookie && <div>新人王 {rookie.playerName} {rookie.value}</div>}
                          {nine.length > 0 && <div>ベストナイン {nine.map((row) => `${row.slot}${row.playerName}`).join("、")}</div>}
                        </div>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
