"use client";

import AppBar, { Page } from "@/components/AppBar";
import { useSettings, type ResumeMode, type Theme } from "@/lib/settings";

/** 見た目の選択肢（小さな見本の色つき） */
const THEME_OPTS: [Theme, string, string, string][] = [
  ["system", "端末に合わせる", "linear-gradient(135deg,#eef1f6 50%,#11141b 50%)", "#264579"],
  ["light", "ライト", "#eef1f6", "#264579"],
  ["dark", "ダーク", "#11141b", "#86a5dc"],
  ["space", "宇宙", "radial-gradient(1px 1px at 6px 7px,#fff,transparent),radial-gradient(1px 1px at 19px 15px,#cdd8ff,transparent),radial-gradient(1px 1px at 12px 22px,#fff,transparent),#0a0e1c", "#9fb6ff"],
];

function Toggle({
  id,
  label,
  desc,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="grid gap-0.5 text-sm">
        <span className="font-medium">{label}</span>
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

export default function SettingsPage() {
  const [settings, setSettings] = useSettings();
  return (
    <>
      <AppBar title="設定" back="/" />
      <Page>
        <p className="flex items-center gap-2 rounded-lg border border-dashed border-line bg-surface-2 px-3 py-2 text-xs text-muted">
          <span className="rounded bg-shu-soft px-1.5 py-0.5 text-[11px] font-bold text-shu">WIP</span>
          設定画面は作成中です。項目はこれから増えます。
        </p>

        <section className="panel grid gap-3 p-4">
          <h2 className="font-bold">見た目</h2>
          <div role="group" aria-label="見た目" className="grid grid-cols-2 gap-2">
            {THEME_OPTS.map(([v, l, bg, dot]) => (
              <button
                key={v}
                aria-pressed={settings.theme === v}
                onClick={() => setSettings({ theme: v })}
                className="seg-btn flex min-h-[48px] items-center gap-2.5 rounded-xl px-3 text-left"
              >
                <span aria-hidden className="relative h-7 w-7 shrink-0 rounded-full border border-line" style={{ background: bg }}>
                  <span className="absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full" style={{ background: dot }} />
                </span>
                {l}
              </button>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            {settings.theme === "space"
              ? "夜空の紺色に、星雲と星がゆっくり動く見た目です（端末で「視差効果を減らす」をオンにすると止まります）。"
              : settings.theme === "system"
                ? "端末のライト／ダークの設定に合わせて切り替わります。"
                : "端末の設定にかかわらず、いつもこの見た目で表示します。"}
          </p>
        </section>

        <section className="panel grid gap-3 p-4">
          <h2 className="font-bold">学習</h2>
          <Toggle
            id="show-tips"
            label="覚え方のコツを表示"
            desc="単語カードをめくったときと、クイズで間違えたときに、語源や見分け方などのコツを表示します。"
            checked={settings.showTips}
            onChange={(v) => setSettings({ showTips: v })}
          />
          <hr className="border-line" />
          <div className="grid gap-2">
            <span className="grid gap-0.5 text-sm">
              <span className="font-medium">中断した学習を開いたとき</span>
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
                <button
                  key={v}
                  aria-pressed={settings.resumeMode === v}
                  className="seg-btn flex min-h-[44px] items-center justify-center px-2"
                  onClick={() => setSettings({ resumeMode: v })}
                >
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
        </section>

        <p className="px-0.5 text-[11px] text-muted">設定は、この端末のブラウザに保存されます。</p>
      </Page>
    </>
  );
}
