"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useProgress } from "./ProgressProvider";

/**
 * 前に開いたときに目標があったか（"1"／"0"）。読み込み中の仮の枠を、出てくるカードと同じ高さにするのに使う。
 * layout のスクリプトが画面を出す前に html の data-goal に写すので、最初の表示から正しい高さになる（globals.css の .goal-ph）
 */
const GOAL_SEEN = "kobun-goal-seen";

/** トップに出す「今日の目標」。目標がなければ、決めるための小さな案内だけ */
export default function GoalCard() {
  const { prefs, todayAnswers, days } = useProgress();
  const goal = prefs?.daily_goal ?? 0;
  useEffect(() => {
    if (!prefs) return;
    try {
      localStorage.setItem(GOAL_SEEN, goal > 0 ? "1" : "0");
      if (goal > 0) document.documentElement.dataset.goal = "1";
      else delete document.documentElement.dataset.goal;
    } catch {}
  }, [prefs, goal]);
  // 読み込み中も同じ高さの枠を置いておく。あとから出てくると、下のボタンが押す直前にずれるため
  if (!prefs || !days)
    return <div aria-hidden className="goal-ph panel animate-pulse" />;

  if (goal <= 0) {
    return (
      <Link prefetch href="/settings#goal" className="press flex items-center justify-between gap-2 rounded-xl border border-dashed border-line bg-surface px-3.5 py-2.5 text-[13px] text-muted hover:bg-surface-2">
        <span className="flex items-center gap-2">
          <span aria-hidden>🎯</span>1日の目標問題数を決めると、達成したときにお知らせします
        </span>
        <span className="shrink-0 font-bold text-ai">決める →</span>
      </Link>
    );
  }

  const done = todayAnswers >= goal;
  const pct = Math.min(1, todayAnswers / goal);
  return (
    <Link prefetch
      href="/settings#goal"
      className={`panel press relative flex items-center gap-3 overflow-hidden px-4 py-3 hover:bg-surface-2 ${done ? "goal-shine border-take" : ""}`}
      aria-label={`今日の目標 ${goal}問中 ${todayAnswers}問${done ? "、達成" : ""}`}
    >
      <span
        aria-hidden
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl ${done ? "bg-take-soft" : "bg-ai-soft"}`}
      >
        {done ? "🏆" : "🎯"}
      </span>
      <span className="grid min-w-0 flex-1 gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <b className={`text-sm ${done ? "text-take" : ""}`}>{done ? "今日の目標達成！" : "今日の目標"}</b>
          <span className="text-xs tabular-nums text-muted">
            <b className="text-[15px] text-ink">{todayAnswers}</b> / {goal}問
          </span>
        </span>
        <span className="meter h-2">
          <i style={{ width: `${pct * 100}%`, background: done ? "var(--take)" : "var(--ai)" }} />
        </span>
        {!done && <span className="text-[11px] text-muted">あと {goal - todayAnswers}問</span>}
        {done && todayAnswers > goal && <span className="text-[11px] text-muted">目標より {todayAnswers - goal}問 多く解きました</span>}
      </span>
    </Link>
  );
}
