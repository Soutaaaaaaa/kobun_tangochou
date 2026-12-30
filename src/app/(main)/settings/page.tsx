"use client";

import Link from "next/link";
import { useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import GoalSettings from "@/components/GoalSettings";
import OfflineReady from "@/components/OfflineReady";
import { Portrait } from "@/components/hyakki/Scene";
import { DEFAULTS, buzz, useSettings, type FontSize, type OneHand, type ResumeMode, type Theme } from "@/lib/settings";

/** 見た目の選択肢：見本に使う色（地・面・主色・文字）と説明 */
type ThemeOpt = { v: Theme; name: string; desc: string; bg: string; surface: string; ai: string; ink: string; line: string };
const THEME_OPTS: ThemeOpt[] = [
  { v: "system", name: "端末に合わせる", desc: "端末のライト／ダークの設定に合わせて切り替わります。", bg: "linear-gradient(135deg,#eef1f6 50%,#11141b 50%)", surface: "#ffffff", ai: "#264579", ink: "#1a2132", line: "#d8dde8" },
  { v: "light", name: "ライト", desc: "藍・朱・若竹の、いちばん標準の見た目です。", bg: "#eef1f6", surface: "#ffffff", ai: "#264579", ink: "#1a2132", line: "#d8dde8" },
  { v: "dark", name: "ダーク", desc: "暗い部屋でもまぶしくない、落ち着いた暗い見た目です。", bg: "#11141b", surface: "#1a1f29", ai: "#86a5dc", ink: "#e5e8ef", line: "#2b3240" },
  { v: "washi", name: "和紙", desc: "生成りの紙に墨と紺。あたたかく、長時間でも目が疲れにくい見た目です。", bg: "#f1e9da", surface: "#fbf7ef", ai: "#2f4a6d", ink: "#2b2418", line: "#e0d4bd" },
  { v: "sakura", name: "桜", desc: "うす紅の地に紅梅色。背景に花びらがうっすら散ります。", bg: "#fbeff2", surface: "#ffffff", ai: "#c0437a", ink: "#3a2229", line: "#f0d5dc" },
  { v: "matcha", name: "抹茶", desc: "若草色の地に深い緑。すっきりと落ち着いた見た目です。", bg: "#ecf0e3", surface: "#fbfcf7", ai: "#4a7a2c", ink: "#1f2a1c", line: "#d4ddc5" },
  { v: "sumi", name: "墨", desc: "真っ黒の地に金色。有機ELの画面では電池の持ちがよくなります。", bg: "#000000", surface: "#111113", ai: "#d8b46a", ink: "#efede8", line: "#2a2a2d" },
  { v: "yozakura", name: "夜桜", desc: "月夜に桜の枝が揺れ、花びらがひらひらと舞い落ちます（「動きを減らす」で止まります）。", bg: "radial-gradient(circle at 80% 18%,#fff8ec 0 5px,rgba(255,230,240,.3) 7px,transparent 16px),radial-gradient(2px 2.5px at 20px 40px,#f9b8cc,transparent),radial-gradient(2px 2.5px at 60px 30px,#ffd3e0,transparent),radial-gradient(2px 2.5px at 40px 55px,#f4a3bd,transparent),linear-gradient(#0e0a1a,#24132c)", surface: "#1d1629", ai: "#f3a6c4", ink: "#f1e8f0", line: "#352a44" },
  { v: "yuki", name: "雪", desc: "冬の朝の淡い青に、雪がしんしんと降ります（「動きを減らす」で止まります）。", bg: "radial-gradient(2px 2px at 12px 20px,#fff,transparent),radial-gradient(2.5px 2.5px at 50px 12px,#fff,transparent),radial-gradient(2px 2px at 70px 50px,#fff,transparent),radial-gradient(1.5px 1.5px at 30px 58px,#fff,transparent),linear-gradient(#cfdbe8,#eef3f9)", surface: "#fbfdff", ai: "#2f6494", ink: "#1c2838", line: "#d3dde9" },
  { v: "space", name: "宇宙", desc: "夜空の紺色に、星雲と星がゆっくり動きます（「動きを減らす」で止まります）。", bg: "radial-gradient(1px 1px at 8px 9px,#fff,transparent),radial-gradient(1px 1px at 40px 22px,#cdd8ff,transparent),radial-gradient(1px 1px at 22px 34px,#fff,transparent),radial-gradient(60% 70% at 80% 20%,#3a2a6a,transparent),#0a0e1c", surface: "#131a2e", ai: "#9fb6ff", ink: "#e4e8f6", line: "#253050" },
];

const FONT_OPTS: [FontSize, string, number][] = [
  ["s", "小", 13],
  ["m", "標準", 15],
  ["l", "大", 17],
  ["xl", "特大", 19],
];

/** 背景が動く見た目 */
const MOVING: Theme[] = ["yozakura", "yuki", "space"];

/** 見た目の選択肢の一まとまり（「動かない」「動く」） */
function ThemeGrid({ label, hint, moving, opts, cols, current, onPick }: { label: string; hint: string; moving?: boolean; opts: ThemeOpt[]; cols: string; current: Theme; onPick: (v: Theme) => void }) {
  return (
    <div className="grid gap-2">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
        <span className="flex items-center gap-1.5 font-bold">
          {moving ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-ai" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z" />
              <path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-ai" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="4" y="4" width="16" height="16" rx="3" />
            </svg>
          )}
          {label}
        </span>
        <span className="text-xs text-muted">{hint}</span>
      </p>
      <div role="group" aria-label={label} className={`grid gap-2 ${cols}`}>
        {opts.map((o) => {
          const on = current === o.v;
          return (
            <button
              key={o.v}
              aria-pressed={on}
              onClick={() => onPick(o.v)}
              className={`press grid gap-1.5 rounded-xl border-[1.5px] p-1.5 pb-2 text-center text-[13px] ${
                on ? "border-ai bg-ai-soft font-bold text-ai" : "border-line bg-surface font-medium"
              }`}
            >
              <ThemeSwatch o={o} moving={moving} />
              <span className="flex items-center justify-center gap-1">
                {on && (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12l5 5L20 7" />
                  </svg>
                )}
                {o.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 見た目の見本（小さな画面の絵） */
function ThemeSwatch({ o, moving }: { o: ThemeOpt; moving?: boolean }) {
  return (
    <span aria-hidden className="relative block h-[68px] w-full overflow-hidden rounded-lg border" style={{ background: o.bg, borderColor: o.line }}>
      {moving && (
        <span className="absolute right-1 top-1 z-10 rounded-full bg-black/45 px-1.5 py-px text-[9px] font-bold leading-4 text-white">動く</span>
      )}
      <span className="absolute inset-x-2 top-2 grid gap-1 rounded-md p-1.5" style={{ background: o.surface, boxShadow: "0 1px 3px rgba(0,0,0,.12)" }}>
        <span className="block h-1.5 w-1/2 rounded-full" style={{ background: o.ink, opacity: 0.8 }} />
        <span className="block h-1 w-3/4 rounded-full" style={{ background: o.ink, opacity: 0.3 }} />
      </span>
      <span className="absolute bottom-2 left-2 right-2 h-3 rounded" style={{ background: o.ai }} />
    </span>
  );
}

function Toggle({ id, label, desc, checked, onChange }: { id: string; label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span className="grid gap-0.5 text-sm">
        <span className="font-bold">{label}</span>
        <span className="text-xs leading-relaxed text-muted">{desc}</span>
      </span>
      <input type="checkbox" role="switch" id={id} className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:bg-ai peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ai"
      />
    </label>
  );
}

function Group({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="section-label flex items-center gap-1.5">
        <span className="text-ai">{icon}</span>
        {title}
      </h2>
      <div className="panel grid gap-3 p-4">{children}</div>
    </section>
  );
}

const Divider = () => <hr className="border-line" />;

/** モードの選択肢：ふつうの単語帳／百鬼夜行 */
function ModePick({ on, onPick }: { on: boolean; onPick: (v: boolean) => void }) {
  const opts = [
    { v: false, name: "ふつうの単語帳", sub: "今までどおりの画面" },
    { v: true, name: "百鬼夜行", sub: "単語で妖怪を退治" },
  ];
  return (
    <div role="group" aria-label="モード" className="grid grid-cols-2 gap-2">
      {opts.map((o) => (
        <button
          key={o.name}
          aria-pressed={on === o.v}
          onClick={() => onPick(o.v)}
          className={`press grid gap-2 rounded-xl border-[1.5px] p-1.5 pb-2.5 text-center ${on === o.v ? "border-ai bg-ai-soft text-ai" : "border-line bg-surface"}`}
        >
          {o.v ? (
            <Portrait yokai="kitsune" className="h-[104px] w-full rounded-lg" />
          ) : (
            <span aria-hidden className="flex h-[104px] items-center justify-center rounded-lg border border-line bg-bg">
              <span className="flex h-[68px] w-[92px] items-center justify-center rounded-lg border border-line bg-surface font-word text-xl font-black text-ink shadow-card">あはれ</span>
            </span>
          )}
          <span className="grid leading-snug">
            <b className="text-sm">{o.name}</b>
            <span className="text-xs text-muted">{o.sub}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

const I = {
  mode: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4" />
    </svg>
  ),
  paint: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="6.5" r="1.5" />
      <circle cx="17.5" cy="10.5" r="1.5" />
      <circle cx="8.5" cy="7.5" r="1.5" />
      <circle cx="6.5" cy="12.5" r="1.5" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.1 0 5.6-2.5 5.6-5.6C21.6 6 17.3 2 12 2z" />
    </svg>
  ),
  text: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7V4h16v3M9 20h6M12 4v16" />
    </svg>
  ),
  book: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
  target: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  ),
  quiz: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  ),
};

export default function SettingsPage() {
  const [settings, setSettings] = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const cur = THEME_OPTS.find((o) => o.v === settings.theme) ?? THEME_OPTS[0];

  return (
    <>
      <AppBar title="設定" back="/" />
      <Page>
        <Group title="モード" icon={I.mode}>
          <ModePick on={settings.hyakki} onPick={(v) => setSettings({ hyakki: v })} />
          {settings.hyakki ? (
            <>
              <p className="text-xs leading-relaxed text-muted">
                トップが妖怪退治のゲームになります。単語カードを10語めくって戦い、倒すと武器が手に入ります。学習記録はふつうの単語帳と同じものを使うので、いつ切り替えても消えません。
              </p>
              <div className="grid gap-2">
                <p className="text-sm font-bold">片手モード</p>
                <div className="seg grid grid-cols-3" role="group" aria-label="片手モード">
                  {(
                    [
                      ["off", "オフ"],
                      ["right", "右手"],
                      ["left", "左手"],
                    ] as [OneHand, string][]
                  ).map(([v, l]) => (
                    <button key={v} aria-pressed={settings.oneHand === v} className="seg-btn flex min-h-[44px] items-center justify-center px-2" onClick={() => setSettings({ oneHand: v })}>
                      {l}
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-muted">百鬼夜行の「戻る」「×」「設定」などを、選んだ手の親指が届く下側に集めます。</p>
              </div>
              <Link prefetch href="/" className="btn btn-primary">
                百鬼夜行をはじめる
              </Link>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-muted">百鬼夜行を選ぶと、トップが単語カードで妖怪を退治するゲームになります。学習記録は共通です。</p>
          )}
        </Group>

        <Group title="見た目" icon={I.paint}>
          <ThemeGrid
            label="動かない見た目"
            hint="背景は止まったまま。落ち着いて集中したいときに。"
            opts={THEME_OPTS.filter((o) => !MOVING.includes(o.v))}
            cols="grid-cols-3 min-[420px]:grid-cols-4"
            current={settings.theme}
            onPick={(v) => setSettings({ theme: v })}
          />
          <Divider />
          <ThemeGrid
            label="動く見た目"
            hint="背景がゆっくり動きます。"
            moving
            opts={THEME_OPTS.filter((o) => MOVING.includes(o.v))}
            cols="grid-cols-3"
            current={settings.theme}
            onPick={(v) => setSettings({ theme: v })}
          />
          {MOVING.includes(settings.theme) && settings.reduceMotion && (
            <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ai-soft px-3 py-2 text-xs leading-relaxed">
              <span>「動きを減らす」がオンなので、背景は止まっています。</span>
              <button onClick={() => setSettings({ reduceMotion: false })} className="press shrink-0 rounded-md bg-surface px-2.5 py-1 font-bold text-ai">
                動かす
              </button>
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted">{cur.desc}</p>
        </Group>

        <Group title="表示" icon={I.text}>
          <div className="grid gap-2">
            <span className="grid gap-0.5 text-sm">
              <span className="font-bold">文字の大きさ</span>
              <span className="text-xs leading-relaxed text-muted">画面全体の文字やボタンの大きさを変えます。</span>
            </span>
            <div role="group" aria-label="文字の大きさ" className="grid grid-cols-4 gap-1.5">
              {FONT_OPTS.map(([v, l, px]) => (
                <button
                  key={v}
                  aria-pressed={settings.fontSize === v}
                  className="seg-btn flex min-h-[52px] flex-col items-center justify-center rounded-xl px-1 leading-tight"
                  onClick={() => setSettings({ fontSize: v })}
                >
                  <span className="font-word font-black" style={{ fontSize: px + 3 }}>
                    あ
                  </span>
                  <span className="text-[11px]">{l}</span>
                </button>
              ))}
            </div>
          </div>
          <Divider />
          <Toggle
            id="reduce-motion"
            label="動きを減らす"
            desc="画面の切り替えや背景のアニメーションを止めます。端末の「視差効果を減らす」がオンなら、こちらがオフでも止まります。"
            checked={settings.reduceMotion}
            onChange={(v) => setSettings({ reduceMotion: v })}
          />
          <Divider />
          <Toggle
            id="haptics"
            label="振動"
            desc="クイズやタイムアタックで、正解・不正解のときに端末を短く振動させます（対応している端末だけ。iPhone のブラウザは非対応）。"
            checked={settings.haptics}
            onChange={(v) => {
              setSettings({ haptics: v });
              if (v) setTimeout(() => buzz(30), 0);
            }}
          />
        </Group>

        <Group title="学習" icon={I.book}>
          <Toggle
            id="show-tips"
            label="覚え方のコツを表示"
            desc="単語カードをめくったときと、クイズで間違えたときに、意味ごとの覚え方のコツを表示します。"
            checked={settings.showTips}
            onChange={(v) => setSettings({ showTips: v })}
          />
          <Divider />
          <Toggle
            id="show-forms"
            label="決まった形を先に表示"
            desc="「さま」の「さま（を）変ふ」のように、決まった形のときだけの意味に、答える前からその形を出します。単語カードの表・タイムアタック・百鬼夜行に出ます。"
            checked={settings.showForms}
            onChange={(v) => setSettings({ showForms: v })}
          />
          <Divider />
          <Toggle
            id="hide-count"
            label="意味の数をかくす"
            desc="答える前に、意味がいくつあるかを出しません。1つ言うと「まだある」とだけ出て、全部言えると正解です。タイムアタックと百鬼夜行で使えます。"
            checked={settings.hideCount}
            onChange={(v) => setSettings({ hideCount: v })}
          />
          <Divider />
          <div className="grid gap-2">
            <span className="grid gap-0.5 text-sm">
              <span className="font-bold">中断した学習を開いたとき</span>
              <span className="text-xs leading-relaxed text-muted">中断した単語カード・クイズ・今日の復習を、もう一度開いたときの動きを選びます。</span>
            </span>
            <div role="group" aria-label="中断した学習を開いたとき" className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["ask", "毎回確認"],
                  ["resume", "続きから"],
                  ["fresh", "最初から"],
                ] as [ResumeMode, string][]
              ).map(([v, l]) => (
                <button key={v} aria-pressed={settings.resumeMode === v} className="seg-btn flex min-h-[44px] items-center justify-center px-2" onClick={() => setSettings({ resumeMode: v })}>
                  {l}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted">
              {settings.resumeMode === "ask"
                ? "開くたびに「続きから／最初から」を選ぶ画面を出します。"
                : settings.resumeMode === "resume"
                  ? "確認せずに、自動で続きから再開します。"
                  : "中断した続きは使わず、いつも最初から始めます（トップの「中断中の学習」も表示しません）。"}
            </p>
          </div>
        </Group>

        <Group title="目標と通知" icon={I.target}>
          <GoalSettings />
        </Group>

        <Group title="クイズ" icon={I.quiz}>
          <Toggle
            id="auto-next"
            label="正解したら自動で次へ"
            desc="正解のときは少し待ってから次の問題へ進みます。間違えたときは、解説を読めるように止まります。"
            checked={settings.autoNext}
            onChange={(v) => setSettings({ autoNext: v })}
          />
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs leading-relaxed text-muted">
            キーボードがあるときは、<kbd className="rounded border border-line bg-surface px-1 font-bold">1</kbd>〜<kbd className="rounded border border-line bg-surface px-1 font-bold">4</kbd> で選択肢を選び、
            <kbd className="rounded border border-line bg-surface px-1 font-bold">Enter</kbd> で次の問題へ進めます。
          </p>
        </Group>

        <section className="grid gap-2 pt-2">
          {confirmReset ? (
            <div className="panel grid gap-2 p-4 text-center">
              <p className="text-sm font-bold">見た目・表示・学習・クイズの設定を初期状態に戻しますか？</p>
              <p className="text-xs text-muted">学習記録・モード・選んでいる単語帳はそのままです。</p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn" onClick={() => setConfirmReset(false)}>
                  やめる
                </button>
                <button
                  className="btn border-shu bg-shu-soft text-shu hover:bg-shu-soft"
                  onClick={() => {
                    const { currentBook, includeRelated, hyakki, hyakkiBooks, ...rest } = DEFAULTS;
                    void hyakki;
                    void hyakkiBooks;
                    void currentBook;
                    void includeRelated;
                    setSettings(rest);
                    setConfirmReset(false);
                  }}
                >
                  初期状態に戻す
                </button>
              </div>
            </div>
          ) : (
            <button className="btn text-muted" onClick={() => setConfirmReset(true)}>
              設定を初期状態に戻す
            </button>
          )}
          <p className="px-0.5 text-center text-[11px] text-muted">設定はアカウントに保存され、ログインしたどの端末でも同じになります。</p>
          <OfflineReady />
          <Link prefetch href="/settings/updates" className="mx-auto px-2 py-1 text-[11px] text-muted underline underline-offset-2">
            これまでのアップデート
          </Link>
        </section>
      </Page>
    </>
  );
}
