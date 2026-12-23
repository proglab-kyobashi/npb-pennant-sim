import { CircleHelp } from "lucide-react";
import { GAMES_PER_TEAM } from "../logic/schedule";
import { FIELDER_USAGES, RELIEVER_USAGES, STARTER_USAGES } from "../logic/usage";
import { COACH_PERSONNEL_LIMIT, SCORER_REVEAL_ABILITY } from "../logic/coaches";
import { FIRST_TEAM_MAX_SLOTS, FIRST_TEAM_PITCHER_SLOTS, FIRST_TEAM_TOTAL_SLOTS } from "../logic/roster";

export type HelpMode = "brief" | "detail";

interface GameHelpModalProps {
  mode: HelpMode;
  onModeChange: (mode: HelpMode) => void;
  onClose: () => void;
  /** 開始・リセット直後の短い説明 */
  intro?: boolean;
}

export default function GameHelpModal({ mode, onModeChange, onClose, intro }: GameHelpModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[80] p-4">
      <div className="bg-[#002b00] border-4 border-cyan-600 p-5 flex flex-col gap-4 shadow-2xl rounded max-w-2xl w-full max-h-[85vh] text-white font-mono">
        <div className="flex items-center justify-between border-b border-cyan-800 pb-3 shrink-0">
          <h3 className="text-lg font-black text-cyan-300 flex items-center gap-2">
            <CircleHelp className="w-5 h-5" />
            {intro ? "はじめに" : "使用説明"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white font-bold text-sm cursor-pointer"
          >
            ✕ 閉じる
          </button>
        </div>

        <div className="flex gap-2 shrink-0" role="tablist" aria-label="説明の種類">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "brief"}
            onClick={() => onModeChange("brief")}
            className={`flex-1 py-2 text-xs font-black rounded border cursor-pointer ${
              mode === "brief"
                ? "bg-cyan-600 border-cyan-300 text-black"
                : "bg-black/40 border-gray-600 text-gray-300 hover:border-cyan-700"
            }`}
          >
            端的
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "detail"}
            onClick={() => onModeChange("detail")}
            className={`flex-1 py-2 text-xs font-black rounded border cursor-pointer ${
              mode === "detail"
                ? "bg-cyan-600 border-cyan-300 text-black"
                : "bg-black/40 border-gray-600 text-gray-300 hover:border-cyan-700"
            }`}
          >
            詳細
          </button>
        </div>

        <div className="overflow-y-auto flex flex-col gap-3 pr-1 custom-scrollbar text-[11px] leading-relaxed text-gray-200">
          {mode === "brief" ? <BriefHelp intro={intro} /> : <DetailHelp />}
        </div>

        <div className="flex justify-between gap-2 border-t border-cyan-800 pt-3 shrink-0">
          {mode === "brief" ? (
            <button
              type="button"
              onClick={() => onModeChange("detail")}
              className="px-4 py-1.5 bg-cyan-900 hover:bg-cyan-800 text-cyan-100 font-bold text-xs rounded border border-cyan-600 transition-all cursor-pointer"
            >
              詳細な説明を見る
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onModeChange("brief")}
              className="px-4 py-1.5 bg-cyan-900 hover:bg-cyan-800 text-cyan-100 font-bold text-xs rounded border border-cyan-600 transition-all cursor-pointer"
            >
              端的な説明に戻る
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-800 hover:bg-gray-700 text-white font-bold text-xs rounded border border-gray-600 transition-all cursor-pointer"
          >
            {intro ? "わかった" : "閉じる"}
          </button>
        </div>
      </div>
    </div>
  );
}

function BriefHelp({ intro }: { intro?: boolean }) {
  return (
    <>
      {intro ? (
        <p className="text-cyan-100 bg-cyan-950/50 border border-cyan-800 rounded p-3">
          12球団のペナントを進めます。自球団だけ手動で采配し、ほかの球団は自動で試合します。
        </p>
      ) : null}
      <section className="bg-cyan-950/40 p-3 rounded border border-cyan-700">
        <h4 className="text-cyan-300 font-bold text-xs mb-1.5">遊ぶ流れ</h4>
        <ol className="list-decimal pl-4 space-y-1">
          <li>球団を選んでシーズンを始める。</li>
          <li>ホームで「▶ 試合を始める」。オーダーを確認して試合開始。</li>
          <li>「▶ 打つ」／「⚾ 投げる」で1打席ずつ進める。急ぐときは「全自動スキップ」か「チャンス・ピンチで止まる」。</li>
          <li>試合後は「次の試合」で当日の他カードを見てから、次の自軍戦へ進む。</li>
          <li>自軍戦のない日は、他カードの結果を見てから日程を進める。</li>
        </ol>
      </section>
      <section className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">覚えておくこと</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>操作するのは自球団だけ。オーダー・登録・コーチは「チーム」から。トレードはホームの「トレード」から。</li>
          <li>カレンダーと順位表で、他球団の結果と順位を確認できる。</li>
          <li>試合中にまれに選手が負傷して途中交代する。雨や疲労がたまっていると起きやすい。試合後は故障者リストに入り、治るまで一軍に戻れない。</li>
          <li>開幕前の2〜3月に練習試合がある。成績は順位にもタイトルにも入らない。進行中の2027年セーブには後から足さない。</li>
          <li>ホームの「タイトル・記録」で、リーグごとの首位打者などの途中経過、新人王、ベストナイン、歴代記録を見られる。</li>
          <li>レギュラー後はクライマックスシリーズと日本シリーズがあり、そのあとオフシーズンで引退・メジャー挑戦・FA・ドラフト・外国人獲得・契約更改を行う。</li>
          <li>
            自軍がCS・日本シリーズに出られなくても、「ポストシーズン」画面でシリーズを追える。
            日程は1試合日ずつ進み、結果を見てから次へ進める。
          </li>
          <li>詳しい操作・登録ルール・能力は「詳細」にまとめてある。右上の「使用説明」からいつでも開ける。</li>
        </ul>
      </section>
    </>
  );
}

function DetailHelp() {
  return (
    <>
      <section className="bg-cyan-950/40 p-3 rounded border border-cyan-700">
        <h4 className="text-cyan-300 font-bold text-xs mb-1.5">まずはここから（基本の流れ）</h4>
        <ol className="list-decimal pl-4 space-y-1">
          <li>ホームで<span className="text-white font-bold">「▶ 試合を始める」</span>を押します。</li>
          <li>試合前のオーダー確認で、自球団の<span className="text-white font-bold">本日の先発</span>をボタンで選び、スタメンを確かめて<span className="text-white font-bold">「試合開始」</span>。</li>
          <li><span className="text-white font-bold">「▶ 打つ」／「⚾ 投げる」</span>で1打席ずつ進めます。作戦を選んでから押すこともできます。</li>
          <li>試合が終わると<span className="text-white font-bold">本日の試合成績</span>が出ます。「次の試合」で通算を引き継いで次戦へ。</li>
          <li>急ぐときは<span className="text-amber-300 font-bold">「⚡ 全自動スキップ」</span>で試合終了まで進めます。<span className="text-sky-300 font-bold">「チャンス・ピンチで止まる」</span>は自動で進め、得点圏に走者が出たときだけ止まって自分で操作できます。</li>
        </ol>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            ["help-season", "12球団シーズン"],
            ["help-offseason", "オフ・記録"],
            ["help-screens", "画面"],
            ["help-game", "試合の進め方"],
            ["help-subs", "選手交代・守備"],
            ["help-usage", "起用設定"],
            ["help-roster", "登録・背番号・名前"],
            ["help-rules", "登録ルール"],
            ["help-coaches", "コーチ陣"],
            ["help-condition", "調子・疲労"],
            ["help-abilities", "能力の効果"],
            ["help-profile", "年齢・タイプ"],
            ["help-strategy", "作戦"],
            ["help-settings", "設定"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="px-2 py-0.5 rounded border border-cyan-700 bg-black/40 text-cyan-200 hover:bg-cyan-900 cursor-pointer"
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section id="help-season" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">12球団シーズン</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>ペリフェラル・リーグ6＋アトランティック・リーグ6の<strong>計12球団</strong>。日程は<strong>NPB 2027年公式戦</strong>を架空球団に写したものです（各球団およそ{GAMES_PER_TEAM}試合）。</li>
          <li>新しいシーズンと翌年は、2月下旬から3月中旬に各球団およそ8試合の<strong>練習試合</strong>があります。順位・公式成績・タイトルには入りません。すでに始まっている2027年のセーブには、練習試合を後から入れません。2028年以降の公式戦は、2027年と同じ対戦カードの日付を年だけずらします。</li>
          <li>レギュラー終了後は順位に応じて<strong>クライマックスシリーズ</strong>（ファースト→ファイナル）へ進み、両リーグ優勝チームで<strong>日本シリーズ</strong>を行います。終わると<strong>オフシーズン</strong>です。</li>
          <li>オフは、タイトル確定 → 引退 → メジャー挑戦 → FA → ドラフト → 外国人獲得 → 契約更改 → 翌年、の順です。自軍は自分で選び、他球団は自動です。金額の交渉はありません。FAは在籍8年、支配下は最大70人です。</li>
          <li>メジャー挑戦は、総合80以上の選手がまれに自分から打診したときだけです。打診した選手を行かせるか残すかを決めます。移籍した選手の成績は、名鑑の「メジャー」で見られます。</li>
          <li>FAでは、自軍の資格者と、他球団が宣言した選手を左右に並べます。能力も表示します。</li>
          <li>支配下ドラフトは原則1球団10人までで、全球団が選択を終えるか、指名合計が120人になったら終わります。独立リーグ・ファーム・海外の選手は120人に数えません。他球団が10人未満で終え、120人に空きがあれば11巡目以降も指名できます。本会議が120人未満で終わったときだけ、続けて育成ドラフトをします。育成は巡目の上限がなく、ウェーバーと逆ウェーバーを交互に行い、全球団が選択を終えるまで続きます。1巡は重複指名のあと抽選します。候補は投手と野手に分けて見ます。</li>
          <li>契約更改では、選手の残留か戦力外、コーチの続投か交代を選びます。全自動でも決められます。金額はありません。</li>
          <li>新人王は、その年にプロ入りした選手からリーグごとに1人です。ベストナインもリーグごとに選びます。パは指名打者も入ります。</li>
          <li>自軍がCS・日本シリーズに出られなくても、<strong>ポストシーズン</strong>画面で対戦カード・シリーズ成績・各試合の結果を追えます。観戦中は1試合日ずつ進み、シーズン終了まで一気に飛ばしません。</li>
          <li>カレンダーの日付を押すと、その日の全市合カードとスコアを確認できます。</li>
          <li>日程は実際の日本プロ野球に近い<strong>1カード基本3試合</strong>（火水木／金土日）で、<strong>月曜は休み</strong>です。交流戦は中盤に集中し、可能な限り毎週2カード入る密度にしています。</li>
          <li><span className="text-white font-bold">公式12球団</span>は名前・略名・色が固定で、選手能力はランダムです。<span className="text-white font-bold">オリジナル12球団</span>は名前・略名・色を自由に変えられ、選手能力は同様にランダムです（数字の手入力はしません）。</li>
          <li>操作する<strong>自球団は1つだけ手動</strong>、他11球団はCPUです。</li>
          <li>同じ日の他カードは「次の試合」へ進むときに<strong>結果だけ自動消化</strong>され、両リーグの順位表に反映されます。自軍のオフ日もまとめて進みます。</li>
          <li>ホームのメニューから<strong>順位表</strong>（リーグ／交流戦）へ行けます。交流戦は開幕1週間前と前日に告知が出ます。本日のカードでは自軍戦が強調表示されます。</li>
        </ul>
      </section>

      <section id="help-offseason" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">オフシーズン・タイトル・練習試合</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>試合後の試合成績と試合履歴に「見どころ」があり、得点・本塁打・サヨナラ・試合終了を順に見られます。試合中の本塁打やサヨナラは実況の上に短く出ます。</li>
          <li>盗塁の成功と失敗、負傷による途中交代も実況に出ます。盗塁の成功率そのものは変わりません。</li>
          <li>タイトル、新人王、ベストナインはリーグごとに出ます。メジャー挑戦は打診した選手だけが対象で、移籍した選手の成績は名鑑の「メジャー」で見られます。</li>
          <li>FAは自軍の資格者と、他球団が宣言した選手を並べて見ます。支配下ドラフトは原則10人・合計120人までで、選択終了もできます。120人に届かなかったときだけ育成ドラフトが続き、全球団が終えるまでウェーバーと逆ウェーバーを交互に行います。</li>
          <li>翌年の前に契約更改があります。選手は残留か戦力外、コーチは続投か交代です。全自動も選べます。金額はありません。</li>
        </ul>
      </section>

      <section id="help-screens" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">画面の切り替え</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">ホーム</span> … 起点の画面。本日のカード・自軍戦を確認し、メニューボタンから各画面へ移動します。各画面からは左上の「← ホームへ戻る」で戻ります。</li>
          <li><span className="text-white font-bold">各球団</span> … 12球団の選手・監督コーチを閲覧（編集は自球団のみ）。</li>
          <li><span className="text-white font-bold">カレンダー</span> … シーズン全日程。日付を押すとその日のカードと結果を表示。</li>
          <li><span className="text-white font-bold">順位表</span> … セ／パのリーグ順位と交流戦順位。交流戦は開幕1週間前から表示。</li>
          <li><span className="text-white font-bold">ポストシーズン</span> … CSと日本シリーズの対戦カード・シリーズ成績・各試合結果。自軍が出場していなくても閲覧できます。</li>
          <li><span className="text-white font-bold">タイトル・記録</span> … リーグごとの首位打者、本塁打、打点、盗塁、安打、防御率、勝利、奪三振、セーブ、ホールド、新人王、ベストナイン。打率と防御率は規定に達した選手だけです。</li>
          <li><span className="text-white font-bold">オフシーズン</span> … 日本シリーズのあと。名鑑は「今季」と「通算」を切り替えられます。メジャーへ移った選手は名鑑の「メジャー」で成績を見られます。</li>
          <li><span className="text-white font-bold">試合シミュレーター</span> … 試合の進行・実況・作戦・選手交代。</li>
          <li><span className="text-white font-bold">チーム</span> … オーダー設定（野手・投手）、選手能力・成績名鑑、支配下・一軍登録、<span className="text-amber-200 font-bold">コーチ陣</span>。野手は打順の各行で守備位置と選手を一緒に決めます。野手には巧打・長打・走力、投手には球速・制球・変化球・スタミナの数字が出ます。先発は「オーダー設定（投手）」のいちばん上にあるボタンで選びます。</li>
          <li><span className="text-white font-bold">トレード</span> … 他球団と選手を交換します。各球団最大3人、金額なし。7月31日までと、オフシーズン中にできます。相手は出す選手の評価が足りないと断ります。迎えた選手は二軍、育成は育成のままです。支配下70人、外国人9名、投手と野手の人数を守ります。</li>
          <li><span className="text-white font-bold">試合履歴</span> … これまでの試合のスコアと経過。</li>
        </ul>
      </section>

      <section id="help-game" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">試合の進め方</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">手動</span>のチームは自分で作戦・交代を決め、<span className="text-white font-bold">CPU</span>のチームは自動で采配します。</li>
          <li><span className="text-white font-bold">全自動スキップ</span>と<span className="text-white font-bold">チャンス・ピンチで止まる</span>は別のボタンです。どちらも両チームともCPUが采配します（投手交代・代打・代走・盗塁）。全自動スキップはチャンスやピンチでも止まらず、試合終了まで進みます。チャンス・ピンチで止まるほうは、二塁・三塁に走者がいる場面で止まり、作戦・交代・盗塁を自分で選べます。始めた時点ですでにその場面なら、その打席までは自動のまま進みます。</li>
          <li>右側の<span className="text-white font-bold">リアルタイム実況</span>は、先制・追加点・勝ち越し・同点・逆転、連打や連続三振、猛打賞、サイクル王手、ノーヒットノーラン進行中なども伝えます。</li>
          <li>打者カードには<span className="text-white font-bold">今日の打席</span>（例：①右前ヒット ②四球）、投手カードには<span className="text-white font-bold">今日の投球</span>（球数・奪三振・四死球・被安打・失点）が出ます。球数は打席ごとの目安です。</li>
          <li>9回で決着しなければ延長。<strong>12回を終えて同点なら引き分け</strong>です。</li>
          <li>試合終了後の<span className="text-white font-bold">本日の試合成績</span>には、途中出場・登板した選手も全員載ります（途中出場は字下げ、守備欄に「打」＝代打・「走」＝代走）。</li>
          <li>凡打の約3%は野手の<span className="text-rose-300 font-bold">エラー</span>で出塁になります（安打・打点は付きません）。</li>
          <li><span className="text-red-300 font-bold">失点</span>はすべての失点、<span className="text-lime-300 font-bold">自責</span>はエラーが絡まない失点です。防御率は自責点で計算します。</li>
        </ul>
      </section>

      <section id="help-subs" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">選手交代・守備配置</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">代打・代走</span>は、ベンチ入りしている<strong>野手の控え全員</strong>から選べます。今の守備位置を守れない選手には「守備適性なし」の印が付きます。</li>
          <li><span className="text-white font-bold">投手交代</span>は投手カードの「🔁 投手交代」から、いつでもできます。</li>
          <li>一度交代で退いた選手は、その試合には<strong>再出場できません</strong>。</li>
          <li>代打・代走を出したチームが守備に就くときだけ、イニング間に<span className="text-white font-bold">守備配置</span>の画面が出ます（それ以外の回はそのまま次の回へ）。</li>
          <li>守備配置では、選手を押してから入れ替え先を押すと位置が入れ替わります。野手同士（指名打者を含む）は自由に、投手とは投手ができる選手だけ入れ替えられます。<span className="text-cyan-300 font-bold">水色</span>は両方適性あり、<span className="text-amber-300 font-bold">オレンジ</span>は入れ替えできるが適性のない位置になる組み合わせです。</li>
          <li>CPUの采配：投手は疲れ・球数（先発は105球前後）・打ち込まれ方で交代し、終盤のリードはセットアッパー→抑えでつなぎます。代打・代走は終盤の接戦で使います。</li>
        </ul>
      </section>

      <section id="help-usage" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">起用設定（先発・中継ぎ・野手）</h4>
        <p className="text-gray-400 mb-1.5">「オーダー設定（投手）」の各投手の欄と、「オーダー設定（野手）」の下の「野手の起用設定」で選びます。CPUの采配・瞬間スキップ中の采配・手動チームへの<span className="text-amber-200 font-bold">💡おすすめ交代</span>（実況欄の下。押すとそのまま交代）がこの設定に従います。最初は能力と役割から自動で割り振られます。</p>
        <div className="text-amber-300 font-bold mb-0.5">先発</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          {STARTER_USAGES.map((o) => <li key={o.value}><span className="text-white font-bold">{o.label}</span> … {o.desc}</li>)}
          <li>完投5以上・完投率（完投÷先発登板）20%以上の投手には<span className="px-1 rounded bg-amber-800 text-amber-100 font-bold">完投型</span>の印が付きます（誰でも「完投」を選べます）。</li>
        </ul>
        <div className="text-teal-300 font-bold mb-0.5">中継ぎ・抑え</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          {RELIEVER_USAGES.map((o) => <li key={o.value}><span className="text-white font-bold">{o.label}</span> … {o.desc}</li>)}
        </ul>
        <div className="text-sky-300 font-bold mb-0.5">野手</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          {FIELDER_USAGES.map((o) => <li key={o.value}><span className="text-white font-bold">{o.label}</span> … {o.desc}</li>)}
          <li>不調時入れ替え・調子次第・対左／対右専用によるスタメンの入れ替えは、「次の試合」へ進んだときに両チームで自動で行い、試合前のお知らせに【起用】として出ます。代わりは同じ守備位置を守れる一軍の控えから選びます。</li>
        </ul>
        <div className="text-gray-300 font-bold mb-0.5">勝ち・負け・セーブ・ホールド</div>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">勝ち</span> … 最後に勝ち越したときのチームの投手。ただし先発は5回以上投げていないと勝ちが付かず、最も長く投げた救援に付きます。</li>
          <li><span className="text-white font-bold">負け</span> … 最後に勝ち越しを許した投手。</li>
          <li><span className="text-white font-bold">セーブ</span> … 勝ったチームの最後の投手（勝ち投手以外）が、3点差以内のリードで登板して1回以上、または3回以上投げたとき。</li>
          <li><span className="text-white font-bold">ホールド</span> … 3点差以内のリードで登板した救援が、アウトを取ってリードを保ったまま降板したとき。</li>
          <li><span className="text-white font-bold">完投・完封</span> … 先発が1人で最後まで投げれば完投、無失点なら完封。試合成績の投手名の横に「勝・敗・S・H・完投・完封」と出ます。</li>
        </ul>
      </section>

      <section id="help-roster" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">支配下・一軍登録／背番号／名前</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>一軍は最大{FIRST_TEAM_MAX_SLOTS}人（最適は投手{FIRST_TEAM_PITCHER_SLOTS}＋野手15＝計{FIRST_TEAM_TOTAL_SLOTS}人）。支配下（一軍＋二軍）は最大70人。育成に人数上限はありません。</li>
          <li><span className="text-orange-300 font-bold">育成選手は一軍に直接上げられません。</span>先に「支配下登録（二軍へ）」で二軍に上げてから一軍へ登録します。</li>
          <li>「一軍を最適構成に再編成」で、投手{FIRST_TEAM_PITCHER_SLOTS}（先発6＋ブルペン9）／野手15（捕3・内野7・外野4・複1）に揃えます。</li>
          <li>試合当日のベンチ外は<strong>投手のみ</strong>（最大6名）。「先発休みで自動設定」か各選手の「ベンチ外」で変更します。外国人野手だけは、外国人枠の調整のためベンチ外にできます。</li>
          <li><span className="text-white font-bold">背番号</span>は「#」を押すと番号の表が開き、その中から選びます。支配下は 00・0〜99、育成は 100〜199。<span className="text-blue-300 font-bold">青</span>が今の番号です。</li>
          <li>名前入りの番号（他の選手が使用中）を押すと、確認のうえ<strong>その選手と背番号を交換</strong>できます。監督・コーチの番号は選べません。</li>
          <li>表の<span className="text-amber-400">◆</span>は意味のある番号です：18 エースナンバー／11 エース格・本格派投手／27 頭脳派・正捕手／10 捕手・主将／1〜9 主力・レギュラー／0・00 俊足・ユーティリティ。</li>
          <li>一軍と二軍のあいだで移しても背番号はそのままです。育成へ移す、または育成から支配下へ戻すときは、その選手だけ番号の範囲に合わせて付け直します。</li>
          <li>シーズン開始時の選手は全員支配下です。育成は、あとから「育成へ」で登録できます。</li>
          <li><span className="text-white font-bold">名前</span>は選手名（✎）を押すと変更できます（12文字まで・同じチームに同じ名前は不可）。「🎲 ランダムで決める」で名前の一覧から選ぶこともできます。</li>
        </ul>
      </section>

      <section id="help-rules" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">登録ルール（外国人枠・10日ルール・感染症特例・故障者リスト）</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-orange-300 font-bold">外国人枠</span>：各球団に外国人が9名。能力は当たり外れが大きめです。一軍登録は<strong>5名まで</strong>で、4名以上なら投手・野手の両方が必要です。</li>
          <li>試合のベンチ入りは外国人<strong>4名まで</strong>。4名を投手だけ・野手だけにはできません。超える場合は外国人をベンチ外にします（試合開始時に自動調整）。</li>
          <li><span className="text-sky-300 font-bold">外(FA)</span>は国内FA権を取った外国人で、日本人扱い（外国人枠の対象外）です。</li>
          <li><span className="text-gray-300 font-bold">10日ルール</span>：一軍から外した選手は、<strong>10試合</strong>（1試合＝1日）経つまで再登録できません（二軍の欄に「再登録までN試合」と出ます）。「一軍を最適構成に再編成」で外れた選手も同じです。どちらも確認画面が出て、<strong>「決定」を押したときに確定</strong>します（キャンセルすれば何も変わりません）。</li>
          <li><span className="text-rose-300 font-bold">感染症特例</span>：一軍選手がまれに体調不良（🤒）で登録抹消され、<span className="text-teal-300 font-bold">代替</span>指名選手が二軍から自動で昇格します。本人が回復すると一軍に戻り、代替選手は二軍へ戻ります（どちらも10日ルールの対象外）。</li>
          <li>体調不良でスタメンが抜けたときは、同じ守備位置を守れる一軍野手で自動的に埋めます。出来事は試合前の「本日のお知らせ」に出ます。</li>
          <li><span className="text-amber-300 font-bold">故障者リスト</span>：試合中の打席や盗塁で、まれに選手が負傷して途中交代します。晴れより曇り、曇りより雨の日のほうが起きやすく、疲労がたまっている選手ほど起きやすいです。盗塁は雨の日にさらに起きやすくなります。ケガは打撲・張り・違和感・捻挫・肉離れ・突き指・腰痛・脇腹痛・太もも裏の張り・足首の捻挫・膝の違和感・アキレス腱の張りのほか、投手は肩の張り・肘の違和感・腰の張り・前腕の張り、打者は死球による打撲もあります。期間はおおむね3〜16試合です。試合後、その選手は故障者リスト（二軍）に入り、代わりの選手が一軍に上がることがあります。回復すると二軍で待機し、感染症特例と違って一軍へは自分で再登録します（10日ルールは付きません）。故障中は一軍に登録できません。</li>
        </ul>
      </section>

      <section id="help-coaches" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">コーチ陣（指導・調査）</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>各チームに監督・ヘッドコーチ・打撃・投手・守備走塁・バッテリー・二軍育成コーチ・スコアラー・スカウトの9人がいます。「チーム」→「👔 コーチ陣」で確認します。能力は50が標準です。</li>
          <li><span className="text-white font-bold">指導（成長・衰退）</span>：日付が進むたびに、成長期・全盛期の選手は担当コーチの指導で能力が+1ずつ伸び、衰退期の選手は能力が-1ずつ下がります。一軍は各担当コーチ、二軍・育成は二軍・育成コーチが指導します。成長期・全盛期の1年の上昇合計は平均25前後で、成長期はおおむね20〜36、全盛期はおおむね12〜32です。衰退期は1年でおおむね4〜14下がり、能力は1未満になりません。伸びしろが大きい選手ほど伸びやすく、衰退期は下がりにくいです。伸びた選手は「【成長】」、下がった選手は「【衰退】」と出ます。</li>
          <li><span className="text-white font-bold">試合中のボーナス</span>：コーチの能力に応じて巧打・長打・球威・制球・走力が最大±5%ほど、エラー率が最大±30%変わります。今の効果はコーチ陣の画面の上に出ます。</li>
          <li><span className="text-white font-bold">調査</span>：スコアラーは相手を分析して、攻撃では打ちやすく、守備では抑えやすくします（相手のスコアラーと打ち消し合います）。分析力{SCORER_REVEAL_ABILITY}以上なら、自チームで伸びしろの大きい選手がわかります。スカウトが高いほど、ドラフトと外国人候補の能力表示のぶれが小さくなり、一覧に出る候補が増えます。</li>
          <li><span className="text-white font-bold">人事</span>：名前（✎）と背番号（70〜99の表から）を変更できます。「入れ替え」で解任して新しいコーチを迎え、「選手から就任」で選手を引退させて就任させます。就任した人の能力は<strong>全盛期の能力</strong>で決まります（例：エース投手は投手コーチ向き、捕手はバッテリーコーチ向き）。各役職の入れ替え・選手から就任は合わせて<strong>{COACH_PERSONNEL_LIMIT}回まで</strong>です（使い切ると「人事済」になり、データリセットまで再人事できません）。</li>
        </ul>
      </section>

      <section id="help-condition" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">調子・登板間隔・疲労</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>選手には調子（絶不調／不調／普通／好調／絶好調）が付き、色分け表示されます。野手・投手の両方に反映されます。</li>
          <li>調子は<strong>5〜6試合ごと</strong>に再抽選されます（毎試合は変わりません）。</li>
          <li>先発の標準間隔は<strong>中5〜中6</strong>。中3でも登板できますが、疲労が大幅に増えやすくなります。「次の試合」へ進むと、先発はローテ順で自動的に次の投手になります。今日投げる投手を変えたいときは、試合前の確認画面か「オーダー設定（投手）」の「本日の先発を選ぶ」で、投手のボタンを押します。</li>
          <li>試合終了で疲労が加算され、「次の試合」で休養が進みます。蓄積疲労も能力に影響します。</li>
        </ul>
      </section>

      <section id="help-abilities" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">能力の効果（野手・投手）</h4>
        <div className="text-orange-300 font-bold mb-0.5">野手</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          <li><span className="text-lime-300 font-bold">巧打</span> … ヒットの出やすさ。高いほど三振しにくく、バント・スクイズ・エンドランも成功しやすい。</li>
          <li><span className="text-orange-300 font-bold">長打</span> … 二塁打・本塁打の出やすさ。</li>
          <li><span className="text-cyan-300 font-bold">走力</span> … 三塁打の出やすさ、ヒット時に先の塁へ進む確率、盗塁の成功率（守備適性・コーチの補正をかけた後の走力で計算）。</li>
        </ul>
        <div className="text-blue-300 font-bold mb-0.5">投手</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          <li><span className="text-cyan-300 font-bold">球速</span> … 高いほど打たれにくく、三振を奪いやすい。エンドランも決まりにくくなる。</li>
          <li><span className="text-yellow-300 font-bold">制球</span> … 高いほど四球が減る。バント・スクイズも決まりにくくなる。</li>
          <li><span className="text-cyan-300 font-bold">変化球</span> … 高いほど打たれにくく、三振を奪いやすい。バント・エンドランも決まりにくくなる。</li>
          <li><span className="text-pink-300 font-bold">スタミナ</span> … 何イニングで疲れ始めるか。限界を超えると球速・制球・変化球が落ちる（先発は長く、中継ぎ・抑えは短い）。</li>
        </ul>
        <div className="text-red-300 font-bold mb-0.5">守備適性がない位置を守ると</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          <li>その選手の<strong>巧打・長打・走力が半分</strong>になります（打者カードに「⚠️ 守備適性なし（能力半減）」）。代打・代走で入ったその回は、まだ守備に就いていないので半分になりません。</li>
          <li>守備側は、適性のない野手1人ごとにエラー率が基本の1倍ぶん上がり（1人で約2倍）、ヒットも8%ずつ出やすくなります。エラーはその選手が起こしやすくなります。</li>
        </ul>
        <div className="text-gray-300 font-bold mb-0.5">その他の補正</div>
        <ul className="list-disc pl-4 space-y-1">
          <li>左右の相性：左打者 対 左投手 <span className="text-sky-300 font-bold">−12%</span>／右打者 対 右投手 <span className="text-sky-300 font-bold">−6%</span>／左右が逆 <span className="text-red-300 font-bold">+8%</span>（打者の打力に掛かる）。</li>
          <li>調子（絶不調 −18% 〜 絶好調 +16%）と蓄積疲労（最大 −18%）も、野手・投手の能力に掛かります。</li>
          <li>コーチ陣の能力による試合中のボーナスも掛かります（コーチ陣の項目を参照）。</li>
        </ul>
      </section>

      <section id="help-profile" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">年齢・プレースタイル・成長タイプ</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li>選手には<strong>年齢</strong>（18〜42歳）、<strong>プレースタイル</strong>、<strong>成長タイプ</strong>、今の<strong>期</strong>（成長期・全盛期・衰退期）があります。名鑑・登録画面・試合中の選手カードで確認できます。</li>
          <li>プレースタイルは今の能力から決まります。野手は巧打型・長打型・走塁型・万能型、投手は速球派・技巧派・変化球派・万能型です。能力が伸びると型も変わることがあります。</li>
          <li>試合では得意な能力が少しだけ上がります（万能型は補正なし）。走塁型の補正は進塁などに掛かり、盗塁の成功率の計算式は変わりません。</li>
          <li>成長タイプは早熟・標準・晩成・持続で、期の年齢が違います。早熟は成長期18〜20歳、全盛期21〜27歳、衰退期28歳以降。標準は成長期18〜21歳、全盛期22〜30歳、衰退期31歳以降。晩成は成長期18〜25歳、全盛期26〜33歳、衰退期34歳以降。持続は成長期が短く全盛期が長い型で、成長期18〜19歳、全盛期20〜35歳、衰退期36歳以降です。成長期・全盛期は能力が上がり、衰退期は下がります。過去最高の能力は下がったあとも残ります。</li>
        </ul>
      </section>

      <section id="help-strategy" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">作戦の効果（攻撃・投球）</h4>
        <p className="text-gray-400 mb-1.5">手動操作のチームだけ選べます。選んだ作戦は1打席で通常に戻ります。</p>
        <div className="text-orange-300 font-bold mb-0.5">🎯 攻撃作戦（打者）</div>
        <ul className="list-disc pl-4 space-y-1 mb-2">
          <li><span className="text-white font-bold">⚔️ 通常打撃</span> … 能力どおりに打つ。</li>
          <li><span className="text-white font-bold">📐 送りバント</span> … 走者一・二塁で2アウト未満のとき。成功率は約68%（巧打で上下）。成功で打者アウト・走者が進塁。失敗すると小フライ、先の走者アウト、スリーバント失敗のどれか。</li>
          <li><span className="text-white font-bold">🏠 スクイズ</span> … 三塁走者がいて2アウト未満のとき。成功率は約50%。成功で1点。失敗すると<strong>ダブルプレー</strong>になりやすいハイリスク作戦。</li>
          <li><span className="text-white font-bold">⚡ エンドラン</span> … 一塁走者がいるとき。バットに当たる確率は約72%。当たればヒット（一塁走者は三塁へ）か、内野ゴロでも走者は二塁へ進む。空振りやライナーだと<strong>併殺</strong>の危険あり。</li>
          <li><span className="text-white font-bold">🏃 盗塁</span> … 一塁・二塁の走者を押すか「一斉盗塁」で狙います（二盗・三盗のみ。<strong>本盗はできません</strong>）。成功するかは確率で決まり、二盗は走力60で約70%（走力80で約90%、40で約50%）、三盗はそれより8%ほど難しくなります。</li>
        </ul>
        <div className="text-cyan-300 font-bold mb-0.5">⚾ 投球作戦（投手）</div>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">⚾ 通常投球</span> … 能力どおりに投げる。</li>
          <li><span className="text-white font-bold">🔥 力で押す</span> … 球速 <span className="text-red-300">+15%</span>、三振が増える。その代わり制球 −8%・変化球 −3%、四球 +15%、本塁打 <span className="text-sky-300">+25%</span>。</li>
          <li><span className="text-white font-bold">🌀 変化球でかわす</span> … 変化球 <span className="text-red-300">+20%</span>、本塁打 <span className="text-red-300">−20%</span>。その代わり球速 −5%・制球 −3%、四球 +10%。</li>
          <li><span className="text-white font-bold">🚶 敬遠</span> … 必ず四球で歩かせる（満塁なら押し出しで1点）。打者側の作戦より優先されます。</li>
        </ul>
      </section>

      <section id="help-settings" className="bg-black/30 p-3 rounded border border-gray-700">
        <h4 className="text-lime-400 font-bold text-xs mb-1.5">設定メニュー（右上の「設定」）</h4>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="text-white font-bold">試合状況をリセット</span> … 進行中の試合だけやり直します（通算成績は残ります）。リセット後はホームに戻ります。</li>
          <li><span className="text-red-300 font-bold">完全に初期化</span> … 12球団・日程・選手・コーチ・通算をすべて消してシーズンセットアップに戻ります。</li>
          <li>セーブデータはブラウザに自動で保存されます。</li>
        </ul>
      </section>
    </>
  );
}
