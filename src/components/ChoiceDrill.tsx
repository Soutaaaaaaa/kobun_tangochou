"use client";

import { useEffect, useRef, useState } from "react";
import { buzz } from "@/lib/settings";

/** 選択式のドリル1問分。head は答えたかどうかで中身を変えられる。after は答えたあとに出す説明 */
export type DrillQ = { head: (answered: boolean) => React.ReactNode; choices: { label: React.ReactNode; text: string }[]; ok: number; after: React.ReactNode };

/** 見分けドリル・助動詞ドリルの問題の画面。1問ごとに onAnswer、最後まで解いたら onEnd、途中でやめたら onQuit */
export default function ChoiceDrill({ qs, onAnswer, onEnd, onQuit }: { qs: DrillQ[]; onAnswer: (i: number, ok: boolean) => void; onEnd: () => void; onQuit: () => void }) {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState(-1);
  const [score, setScore] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const q = qs[i];
  const answered = pick >= 0;

  const choose = (k: number) => {
    if (answered) return;
    const ok = k === q.ok;
    setPick(k);
    if (ok) setScore((s) => s + 1);
    buzz(ok ? 25 : [60, 50, 60]);
    onAnswer(i, ok);
  };
  const next = () => {
    if (i + 1 >= qs.length) return onEnd();
    setPick(-1);
    setI(i + 1);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  // キーボード：1〜で選ぶ、Enter・スペースで次へ
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const k = Number(e.key) - 1;
    if (!answered && k >= 0 && k < q.choices.length) {
      e.preventDefault();
      choose(k);
    } else if (answered && (e.key === "Enter" || e.key === " ") && document.activeElement !== nextRef.current) {
      e.preventDefault();
      next();
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-[13px] tabular-nums text-muted">
          <span>
            {i + 1} / {qs.length}
          </span>
          <span className="flex items-center gap-3">
            <span className="font-bold text-take">正解 {score}</span>
            <button onClick={onQuit} className="flex h-9 items-center rounded-lg border border-line bg-surface px-4 text-sm font-bold text-ink">
              終わる
            </button>
          </span>
        </div>
        <div className="meter">
          <i style={{ width: `${(i / qs.length) * 100}%`, background: "var(--ai)" }} />
        </div>
      </div>

      <section key={i} className="panel rise grid gap-1.5 p-5 text-center">
        {q.head(answered)}
      </section>

      <div className="grid gap-2">
        {q.choices.map((c, k) => {
          const right = answered && k === q.ok;
          const wrong = answered && !right && k === pick;
          return (
            <button
              key={`${i}-${k}`}
              onClick={() => choose(k)}
              disabled={answered}
              className={`press grid min-h-[52px] grid-cols-[1.8em_1fr] items-center gap-2 rounded-xl border-[1.5px] border-line bg-surface px-3.5 py-3 text-left text-ink ${
                right ? "border-take bg-take-soft pop" : wrong ? "border-shu bg-shu-soft nudge" : answered ? "opacity-60" : "hover:border-ai"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold tabular-nums ${
                  right ? "bg-take text-surface" : wrong ? "bg-shu text-surface" : "bg-surface-2 text-muted"
                }`}
              >
                {right ? "✓" : wrong ? "✕" : k + 1}
              </span>
              <span className="text-[15px] leading-normal">{c.label}</span>
            </button>
          );
        })}
      </div>

      {answered && (
        <>
          <p role="status" className={`text-center font-bold ${pick === q.ok ? "text-take" : "text-shu"}`}>
            {pick === q.ok ? "正解！" : `不正解　正解は「${q.choices[q.ok].text}」`}
          </p>
          <button ref={nextRef} className="btn btn-primary" onClick={next}>
            {i + 1 < qs.length ? "次の問題" : "結果を見る"}
          </button>
          {q.after}
        </>
      )}
    </div>
  );
}
