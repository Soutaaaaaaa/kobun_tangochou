"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmtTime, msToReset, prevDay, tokyoDay, type BoardRow } from "@/lib/challenge";

/** 日本時間 0 時までの残り（あと 3時間12分） */
function ResetIn() {
  const [ms, setMs] = useState(() => msToReset());
  useEffect(() => {
    const t = setInterval(() => setMs(msToReset()), 30_000);
    return () => clearInterval(t);
  }, []);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return (
    <span className="tabular-nums">
      リセットまで あと {h ? `${h}時間` : ""}
      {m}分
    </span>
  );
}

const MEDAL = ["🥇", "🥈", "🥉"];

/**
 * 1 日ごとのリーダーボード（解除した語数が多い順、同じなら速い順）。
 * reload を変えると読み直す（結果を送ったあと）
 */
export default function Leaderboard({
  book,
  size,
  level,
  levelLabel,
  reload = 0,
}: {
  book: string;
  size: number;
  level: string;
  levelLabel: string;
  reload?: number;
}) {
  const [which, setWhich] = useState<"today" | "yesterday">("today");
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    const today = tokyoDay();
    createClient()
      .rpc("ta_leaderboard", {
        p_book: book,
        p_size: size,
        p_level: level,
        p_day: which === "today" ? today : prevDay(today),
        p_limit: 50,
      })
      .then(({ data, error: e }) => {
        if (!alive) return;
        if (e) {
          setError(true);
          setRows([]);
        } else setRows((data ?? []) as BoardRow[]);
      });
    return () => {
      alive = false;
    };
  }, [book, size, level, which, reload]);

  return (
    <section className="panel grid gap-2.5 p-4 text-left">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-word text-lg font-black">
          リーダーボード
          <small className="ml-1.5 font-body text-xs font-medium text-muted">
            {size}語・{levelLabel}
          </small>
        </h3>
        <span className="text-xs text-muted">
          毎日0時に更新・
          <ResetIn />
        </span>
      </div>
      <div className="flex gap-1.5">
        {(
          [
            ["today", "今日"],
            ["yesterday", "昨日"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className="seg-btn" aria-pressed={which === k} onClick={() => setWhich(k)}>
            {l}
          </button>
        ))}
      </div>
      {rows === null ? (
        <p className="py-3 text-center text-sm text-muted">読み込み中…</p>
      ) : error ? (
        <p className="py-3 text-center text-sm text-muted">リーダーボードを読み込めませんでした</p>
      ) : rows.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">
          {which === "today" ? "まだ記録がありません。一番乗りを目指そう！" : "昨日の記録はありません"}
        </p>
      ) : (
        <ol className="grid gap-1">
          {rows.map((r, i) => (
            <li
              key={`${r.rank}-${r.username}`}
              className={`grid grid-cols-[2.4em_1fr_auto] items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${
                r.is_me ? "border-[1.5px] border-ai bg-ai-soft" : "bg-surface-2"
              } ${i > 0 && r.rank > rows[i - 1].rank + 1 ? "mt-2" : ""}`}
            >
              <span className="text-center font-word font-black tabular-nums">{MEDAL[r.rank - 1] ?? r.rank}</span>
              <span className="min-w-0 truncate font-bold">
                {r.username}
                {r.is_me && <small className="ml-1 font-normal text-ai">あなた</small>}
              </span>
              <span className="text-right tabular-nums">
                <b className={r.cleared === size ? "text-take" : ""}>
                  {r.cleared}/{size}
                </b>
                <small className="ml-1.5 text-muted">{fmtTime(r.time_ms)}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-[11px] text-muted">順位は解除した語数が多い順、同じなら速い順。その日のいちばん良い記録が載ります。</p>
    </section>
  );
}
