"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ProgressMap, StudyMode, WordProgress } from "@/lib/progress";
import { dayKey, type DayMap } from "@/lib/streak";

type Ctx = {
  userId: string;
  username: string;
  isAdmin: boolean;
  progress: ProgressMap;
  /** 日ごとの学習数（カレンダー・連続日数）。読み込み前は null */
  days: DayMap | null;
  loading: boolean;
  error: string | null;
  record: (wordNo: number, correct: boolean, mode: StudyMode) => void;
  setWeak: (wordNo: number, weak: boolean) => void;
  /** 「覚えた」にする／外す（解答数・カレンダーには数えない） */
  setKnown: (wordNo: number, known: boolean) => void;
};

const ProgressContext = createContext<Ctx | null>(null);

export const useProgress = () => {
  const c = useContext(ProgressContext);
  if (!c) throw new Error("useProgress must be used inside ProgressProvider");
  return c;
};

const COLS =
  "word_no,is_weak,last_result,correct_count,wrong_count,streak,first_studied_at,last_studied_at,last_correct_at,last_wrong_at";

const empty = (n: number): WordProgress => ({
  word_no: n, is_weak: false, last_result: null, correct_count: 0, wrong_count: 0, streak: 0,
  first_studied_at: null, last_studied_at: null, last_correct_at: null, last_wrong_at: null,
});

/** サーバーの record_answer と同じ規則で、画面をすぐ更新する */
function applyLocal(p: WordProgress, correct: boolean): WordProgress {
  const now = new Date().toISOString();
  const streak = correct ? p.streak + 1 : 0;
  return {
    ...p,
    is_weak: !correct ? true : streak >= 2 ? false : p.is_weak,
    last_result: correct,
    correct_count: p.correct_count + (correct ? 1 : 0),
    wrong_count: p.wrong_count + (correct ? 0 : 1),
    streak,
    first_studied_at: p.first_studied_at ?? now,
    last_studied_at: now,
    last_correct_at: correct ? now : p.last_correct_at,
    last_wrong_at: correct ? p.last_wrong_at : now,
  };
}

export default function ProgressProvider({
  userId,
  username,
  isAdmin,
  children,
}: {
  userId: string;
  username: string;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [progress, setProgress] = useState<ProgressMap>(new Map());
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<DayMap | null>(null);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo";
    supabase.rpc("study_days", { p_tz: tz }).then(({ data, error }) => {
      // 0005 の SQL が未実行でも他の機能は動くよう、失敗時は空のまま
      const rows = error ? [] : ((data ?? []) as { day: string; answers: number; wrong: number }[]);
      setDays(new Map(rows.map((r) => [r.day, { answers: r.answers, wrong: r.wrong }])));
    });
  }, [supabase]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // Supabase は 1 回に最大 1000 行までしか返さないので、1000 行ずつ分けて全部読む
    (async () => {
      const PAGE = 1000;
      const all: WordProgress[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from("word_progress")
          .select(COLS)
          .eq("user_id", userId)
          .order("word_no")
          .range(from, from + PAGE - 1);
        if (!alive) return;
        if (error) {
          setError(
            `学習記録を読み込めませんでした。通信状況を確認して、ページを再読み込みしてください。（詳細: ${error.code ?? ""} ${error.message}）`,
          );
          setLoading(false);
          return;
        }
        const rows = (data ?? []) as WordProgress[];
        all.push(...rows);
        if (rows.length < PAGE) break;
      }
      setProgress(new Map(all.map((r) => [r.word_no, r])));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [supabase, userId]);

  const put = useCallback((row: WordProgress) => {
    setProgress((prev) => new Map(prev).set(row.word_no, row));
  }, []);

  const record = useCallback(
    (wordNo: number, correct: boolean, mode: StudyMode) => {
      setProgress((prev) => new Map(prev).set(wordNo, applyLocal(prev.get(wordNo) ?? empty(wordNo), correct)));
      setDays((prev) => {
        const next = new Map(prev ?? []);
        const k = dayKey();
        const cur = next.get(k) ?? { answers: 0, wrong: 0 };
        next.set(k, { answers: cur.answers + 1, wrong: cur.wrong + (correct ? 0 : 1) });
        return next;
      });
      supabase
        .rpc("record_answer", { p_word_no: wordNo, p_correct: correct, p_mode: mode })
        .then(({ data, error }) => {
          if (error) setError(`学習記録を保存できませんでした。通信状況を確認してください。（詳細: ${error.code ?? ""} ${error.message}）`);
          else if (data) put(data as WordProgress);
        });
    },
    [supabase, put],
  );

  const setWeak = useCallback(
    (wordNo: number, weak: boolean) => {
      setProgress((prev) => new Map(prev).set(wordNo, { ...(prev.get(wordNo) ?? empty(wordNo)), is_weak: weak, streak: 0 }));
      supabase.rpc("set_weak", { p_word_no: wordNo, p_weak: weak }).then(({ data, error }) => {
        if (error) setError(`苦手リストを保存できませんでした。通信状況を確認してください。（詳細: ${error.code ?? ""} ${error.message}）`);
        else if (data) put(data as WordProgress);
      });
    },
    [supabase, put],
  );

  const setKnown = useCallback(
    (wordNo: number, known: boolean) => {
      setProgress((prev) => {
        const p = prev.get(wordNo) ?? empty(wordNo);
        const now = new Date().toISOString();
        const next: WordProgress = known
          ? { ...p, is_weak: false, last_result: true, first_studied_at: p.first_studied_at ?? now, last_studied_at: now }
          : { ...p, last_result: null };
        return new Map(prev).set(wordNo, next);
      });
      supabase.rpc("set_known", { p_word_no: wordNo, p_known: known }).then(({ data, error }) => {
        if (error) setError(`学習記録を保存できませんでした。通信状況を確認してください。（詳細: ${error.code ?? ""} ${error.message}）`);
        else if (data) put(data as WordProgress);
      });
    },
    [supabase, put],
  );

  const value = useMemo(
    () => ({ userId, username, isAdmin, progress, days, loading, error, record, setWeak, setKnown }),
    [userId, username, isAdmin, progress, days, loading, error, record, setWeak, setKnown],
  );

  return (
    <ProgressContext.Provider value={value}>
      {error && (
        <div role="alert" className="sticky top-0 z-20 bg-shu px-4 py-2 text-center text-sm font-medium text-surface">
          {error}
          <button className="ml-3 underline" onClick={() => setError(null)}>
            閉じる
          </button>
        </div>
      )}
      {children}
    </ProgressContext.Provider>
  );
}
