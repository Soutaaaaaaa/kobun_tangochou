"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { disablePush, enablePush, isSubscribed, pushSupport, sendTestPush, type PushSupport } from "@/lib/push";
import { useProgress } from "./ProgressProvider";

const GOALS = [0, 10, 20, 30, 50, 100];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function Switch({ id, checked, disabled, onChange }: { id: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <>
      <input type="checkbox" role="switch" id={id} className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:bg-ai peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ai peer-disabled:opacity-50"
      />
    </>
  );
}

/** 設定画面の「目標と通知」（アカウントに保存するので、どの端末でも同じ） */
export default function GoalSettings() {
  const { prefs, savePrefs, todayAnswers } = useProgress();
  const supabase = useMemo(() => createClient(), []);
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [custom, setCustom] = useState("");
  const [customErr, setCustomErr] = useState(false);

  useEffect(() => {
    setSupport(pushSupport());
    isSubscribed().then(setSubscribed);
  }, []);

  if (!prefs) return <div className="h-40 animate-pulse rounded-xl bg-surface-2" aria-label="読み込み中" />;
  const goal = prefs.daily_goal;
  const isCustom = !GOALS.includes(goal);

  const toggleRemind = async (on: boolean) => {
    setMsg(null);
    if (!on) {
      await savePrefs({ remind_enabled: false });
      return;
    }
    setBusy(true);
    const err = await enablePush(supabase);
    setBusy(false);
    if (err) {
      setMsg({ ok: false, text: err });
      return;
    }
    setSubscribed(true);
    await savePrefs({ remind_enabled: true });
    setMsg({ ok: true, text: `毎日 ${hhmm(prefs.remind_min)} にお知らせします。` });
  };

  return (
    <>
      <div id="goal" className="grid scroll-mt-20 gap-2">
        <span className="grid gap-0.5 text-sm">
          <span className="font-bold">1日の目標問題数</span>
          <span className="text-xs leading-relaxed text-muted">
            単語カード・クイズ・今日の復習で答えた数を数えます（カレンダーの数と同じ。タイムアタックは数えません）。達成するとお祝いが出て、トップに表示されます。
          </span>
        </span>
        <div role="group" aria-label="1日の目標問題数" className="grid grid-cols-3 gap-1.5 min-[420px]:grid-cols-6">
          {GOALS.map((g) => (
            <button key={g} aria-pressed={goal === g} className="seg-btn flex min-h-[44px] items-center justify-center px-1" onClick={() => savePrefs({ daily_goal: g })}>
              {g === 0 ? "なし" : `${g}問`}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(custom));
            if (n >= 1 && n <= 1000) {
              savePrefs({ daily_goal: n });
              setCustom("");
              setCustomErr(false);
            } else setCustomErr(true);
          }}
        >
          <label htmlFor="goal-custom" className="shrink-0 text-xs text-muted">
            ほかの数：
          </label>
          <input
            id="goal-custom"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder={isCustom ? String(goal) : "例：40"}
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value.replace(/[^0-9]/g, "").slice(0, 4));
              setCustomErr(false);
            }}
            className={`input w-24 py-1.5 text-sm ${isCustom ? "border-ai" : ""}`}
          />
          <span className="text-xs text-muted">問</span>
          <button className="btn min-h-[36px] px-3 py-1 text-xs" disabled={!custom}>
            決める
          </button>
        </form>
        {customErr && (
          <p role="alert" className="text-xs font-bold text-shu">
            1〜1000問のあいだで入れてください。
          </p>
        )}
        {goal > 0 && (
          <p className="text-xs text-muted">
            今日は <b className="tabular-nums text-ink">{todayAnswers}</b> / {goal}問{todayAnswers >= goal ? "（達成！）" : ""}
          </p>
        )}
      </div>

      <hr className="border-line" />

      <div className="grid gap-3">
        <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
          <span className="grid gap-0.5 text-sm">
            <span className="font-bold">毎日の通知</span>
            <span className="text-xs leading-relaxed text-muted">決まった時刻に、今日の残りの問題数をお知らせします（日本時間）。</span>
          </span>
          <Switch id="remind" checked={prefs.remind_enabled} disabled={busy || (support !== "ok" && !prefs.remind_enabled)} onChange={toggleRemind} />
        </label>

        {support === "ios-needs-install" && (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs leading-relaxed text-muted">
            iPhone・iPad では、Safari の共有ボタンから「ホーム画面に追加」して、ホーム画面のアイコンから開くと通知をオンにできます（iOS 16.4 以降）。
          </p>
        )}
        {support === "unsupported" && <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">このブラウザは通知に対応していません。</p>}
        {support === "no-key" && (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">通知の準備がまだできていません（管理者の設定待ち）。</p>
        )}

        {prefs.remind_enabled && (
          <>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="font-bold">時刻</span>
              <input
                type="time"
                step={300}
                value={hhmm(prefs.remind_min)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  if (Number.isFinite(h) && Number.isFinite(m)) savePrefs({ remind_min: h * 60 + m });
                }}
                className="input w-[8.5em] py-1.5 text-center font-bold tabular-nums"
              />
            </label>
            <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
              <span className="grid gap-0.5 text-sm">
                <span className="font-bold">終わっていない日だけ</span>
                <span className="text-xs leading-relaxed text-muted">
                  {goal > 0 ? `その時刻までに ${goal}問 解いていたら通知しません。` : "その時刻までに1問でも解いていたら通知しません。"}
                </span>
              </span>
              <Switch id="remind-needed" checked={prefs.remind_only_if_needed} onChange={(v) => savePrefs({ remind_only_if_needed: v })} />
            </label>
            {!subscribed && support === "ok" && (
              <button className="btn" disabled={busy} onClick={() => toggleRemind(true)}>
                この端末でも通知を受け取る
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn text-[13px]"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMsg(null);
                  const err = await sendTestPush(supabase);
                  setBusy(false);
                  setMsg(err ? { ok: false, text: err } : { ok: true, text: "テスト通知を送りました。届かないときは、端末の通知の設定を確かめてください。" });
                }}
              >
                テスト通知を送る
              </button>
              <button
                className="btn text-[13px] text-muted"
                disabled={busy || !subscribed}
                onClick={async () => {
                  setBusy(true);
                  await disablePush(supabase);
                  setSubscribed(false);
                  setBusy(false);
                  setMsg({ ok: true, text: "この端末では通知を受け取らないようにしました（ほかの端末には届きます）。" });
                }}
              >
                この端末では受け取らない
              </button>
            </div>
          </>
        )}
        {msg && <p className={`text-xs font-bold ${msg.ok ? "text-take" : "text-shu"}`}>{msg.text}</p>}
      </div>
    </>
  );
}
