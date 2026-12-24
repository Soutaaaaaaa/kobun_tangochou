"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CLOUD_SYNCED, mergeFromCloud, setCloudPusher, type CloudRow } from "@/lib/cloud-store";
import { createClient } from "@/lib/supabase/client";
import type { ProgressMap, StudyMode, WordProgress } from "@/lib/progress";
import { applyRemoteSettings, buzz, clearSettingsUnsaved, getSettings, settingsUnsavedMark, setSettingsSaver, settingsChangedBeforeSync, type Settings } from "@/lib/settings";
import { stepRecall, type RecallMap } from "@/lib/recall";
import { dayKey, type DayMap } from "@/lib/streak";

/** 1日の目標と毎日の通知（Supabase の kg_prefs。アカウントごと） */
export type KgPrefs = {
  daily_goal: number;
  remind_enabled: boolean;
  /** 日本時間、0時からの分 */
  remind_min: number;
  remind_only_if_needed: boolean;
};
export const KG_DEFAULT: KgPrefs = { daily_goal: 0, remind_enabled: false, remind_min: 21 * 60, remind_only_if_needed: true };

type Ctx = {
  userId: string;
  username: string;
  isAdmin: boolean;
  progress: ProgressMap;
  /** 日ごとの学習数（カレンダー・連続日数）。読み込み前は null */
  days: DayMap | null;
  /** 語ごとの覚え具合（忘れかけ復習）。読み込み前と、読み込めなかったとき（recallFailed）は null */
  recall: RecallMap | null;
  recallFailed: boolean;
  loading: boolean;
  error: string | null;
  record: (wordNo: number, correct: boolean, mode: StudyMode) => void;
  setWeak: (wordNo: number, weak: boolean) => void;
  /** 「覚えた」にする／外す（解答数・カレンダーには数えない） */
  setKnown: (wordNo: number, known: boolean) => void;
  /** 目標と通知の設定。読み込み前は null */
  prefs: KgPrefs | null;
  savePrefs: (patch: Partial<KgPrefs>) => Promise<boolean>;
  /** 今日（端末の日付）の解答数 */
  todayAnswers: number;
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
  const [recall, setRecall] = useState<RecallMap | null>(null);
  const [recallFailed, setRecallFailed] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo";
    supabase.rpc("study_days", { p_tz: tz }).then(({ data, error }) => {
      // 0005 の SQL が未実行でも他の機能は動くよう、失敗時は空のまま
      const rows = error ? [] : ((data ?? []) as { day: string; answers: number; wrong: number }[]);
      setDays(new Map(rows.map((r) => [r.day, { answers: r.answers, wrong: r.wrong }])));
    });
    // 0033 の SQL が未実行なら、忘れかけ復習だけが使えない
    supabase.rpc("kg_recall", { p_tz: tz }).then(({ data, error }) => {
      if (error) {
        console.error("kg_recall", error);
        setRecallFailed(true);
      } else setRecall(new Map(Object.entries((data ?? {}) as Record<string, [number, string]>).map(([n, r]) => [Number(n), r])));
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
      setRecall((prev) => prev && new Map(prev).set(wordNo, stepRecall(prev.get(wordNo), correct, dayKey())));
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

  /* ---------- 目標と通知 ---------- */
  const [prefs, setPrefs] = useState<KgPrefs | null>(null);
  useEffect(() => {
    let alive = true;
    const PREF_COLS = "daily_goal,remind_enabled,remind_min,remind_only_if_needed";
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pending: Settings | null = null;

    const upload = (s: Settings) => {
      const mark = settingsUnsavedMark();
      return supabase
        .from("kg_prefs")
        .upsert({ user_id: userId, settings: s, updated_at: new Date().toISOString() })
        .then(({ error }) => {
          if (error) console.error("settings save", error);
          else clearSettingsUnsaved(mark);
        });
    };
    const flush = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (pending) upload(pending);
      pending = null;
    };
    // 何度も続けて変えたときは、最後の値だけを少し待ってから保存する
    const save = (s: Settings) => {
      pending = s;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, 600);
    };
    // ほかの端末で変えた設定を、この画面に戻ってきたときに反映する
    const pull = async () => {
      if (document.visibilityState !== "visible" || pending) return;
      // まだ保存できていない変更があれば、アカウントの古い設定で上書きせずに保存し直す
      if (settingsUnsavedMark() !== null) return void upload(getSettings());
      const { data } = await supabase.from("kg_prefs").select("settings").eq("user_id", userId).maybeSingle();
      if (alive && !pending && settingsUnsavedMark() === null && data?.settings) applyRemoteSettings(data.settings);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };

    (async () => {
      let { data, error } = await supabase.from("kg_prefs").select(`${PREF_COLS},settings`).eq("user_id", userId).maybeSingle();
      // 0029 の SQL が未実行（settings 列がない）なら、設定はこの端末だけに保存する
      const synced = !(error && error.code === "42703");
      if (!synced) ({ data, error } = await supabase.from("kg_prefs").select(PREF_COLS).eq("user_id", userId).maybeSingle());
      if (!alive) return;
      // 0028 の SQL が未実行でも、ほかの機能は動くよう既定値にする
      const { settings: remote, ...rest } = (data ?? {}) as Partial<KgPrefs> & { settings?: unknown };
      setPrefs(error ? KG_DEFAULT : { ...KG_DEFAULT, ...rest });
      if (error || !synced) return;
      // 読み込み前にこの端末で変えていた／アカウントにまだ無いときは、この端末の設定を保存する
      if (remote && !settingsChangedBeforeSync()) applyRemoteSettings(remote);
      else upload(getSettings());
      setSettingsSaver(save);
      document.addEventListener("visibilitychange", pull);
      document.addEventListener("visibilitychange", onHide);
      window.addEventListener("pagehide", flush);
    })();

    return () => {
      alive = false;
      flush();
      setSettingsSaver(null);
      document.removeEventListener("visibilitychange", pull);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [supabase, userId]);

  // ---------- 中断中の学習・タイムアタックの自己ベストをアカウントに保存する（kg_saves / cloud-store） ----------
  useEffect(() => {
    let alive = true;
    const pending = new Map<string, unknown>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const send = (rows: CloudRow[]) => {
      if (rows.length === 0) return;
      // ゲームとドリルの記録は別に送る（0032・0033 の SQL が未実行だと断られるので、ほかの記録まで巻きこまないように）
      for (const p of ["game:", "drill:"]) {
        const part = rows.filter((r) => r.key.startsWith(p));
        if (part.length === 0 || part.length === rows.length) continue;
        send(part);
        rows = rows.filter((r) => !r.key.startsWith(p));
      }
      const at = new Date().toISOString();
      supabase
        .from("kg_saves")
        .upsert(rows.map((r) => ({ user_id: userId, key: r.key, value: r.value, updated_at: at })))
        .then(({ error }) => {
          if (error) console.error("kg_saves save", error);
        });
    };
    const flush = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
      if (pending.size === 0) return;
      const rows = [...pending].map(([key, value]) => ({ key, value }));
      pending.clear();
      send(rows);
    };
    const push = (row: CloudRow) => {
      pending.set(row.key, row.value);
      if (timer) clearTimeout(timer);
      // 「終えた・やめた」印は待たずに送る（すぐ画面を閉じると、終わった学習が「中断中」に戻ってしまうため）
      if ((row.value as { deleted?: boolean } | null)?.deleted) flush();
      else timer = setTimeout(flush, 1200);
    };

    // 0031 の SQL が未実行（表がない）なら、この端末だけに保存する
    const pull = async () => {
      const { data, error } = await supabase.from("kg_saves").select("key,value").eq("user_id", userId);
      if (!alive) return false;
      if (error) {
        if (error.code !== "42P01" && error.code !== "PGRST205") console.error("kg_saves load", error);
        return false;
      }
      send(mergeFromCloud((data ?? []) as CloudRow[]));
      window.dispatchEvent(new Event(CLOUD_SYNCED));
      return true;
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        flush();
        void pull();
      } else flush();
    };

    void (async () => {
      if (!(await pull()) || !alive) return;
      setCloudPusher(push);
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("pagehide", flush);
    })();

    return () => {
      alive = false;
      flush();
      setCloudPusher(null);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", flush);
    };
  }, [supabase, userId]);

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const savePrefs = useCallback(
    async (patch: Partial<KgPrefs>) => {
      const next = { ...(prefsRef.current ?? KG_DEFAULT), ...patch };
      setPrefs(next);
      const { error } = await supabase.from("kg_prefs").upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() });
      if (error) setError(`目標・通知の設定を保存できませんでした。（詳細: ${error.code ?? ""} ${error.message}）`);
      return !error;
    },
    [supabase, userId],
  );
  const todayAnswers = days?.get(dayKey())?.answers ?? 0;

  // 今日の目標に届いた瞬間にお祝いを出す（読み込み時にすでに届いていたら出さない）
  const goal = prefs?.daily_goal ?? 0;
  const [celebrate, setCelebrate] = useState(false);
  const prevAnswers = useRef<number | null>(null);
  useEffect(() => {
    if (days === null || prefs === null) return;
    const prev = prevAnswers.current;
    prevAnswers.current = todayAnswers;
    if (prev !== null && goal > 0 && prev < goal && todayAnswers >= goal) {
      setCelebrate(true);
      buzz([40, 60, 40, 60, 120]);
    }
  }, [todayAnswers, goal, days, prefs]);
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(false), 3600);
    return () => clearTimeout(t);
  }, [celebrate]);

  const value = useMemo(
    () => ({ userId, username, isAdmin, progress, days, recall, recallFailed, loading, error, record, setWeak, setKnown, prefs, savePrefs, todayAnswers }),
    [userId, username, isAdmin, progress, days, recall, recallFailed, loading, error, record, setWeak, setKnown, prefs, savePrefs, todayAnswers],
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
      {celebrate && <GoalToast goal={goal} onClose={() => setCelebrate(false)} />}
      {children}
    </ProgressContext.Provider>
  );
}

/** 今日の目標を達成したときに画面の上に出るお祝い */
function GoalToast({ goal, onClose }: { goal: number; onClose: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--top)+64px)] z-30 flex justify-center px-4">
      <button
        role="status"
        onClick={onClose}
        className="goal-toast pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-2xl border border-take bg-surface px-4 py-3 text-left shadow-card"
      >
        <span aria-hidden className="goal-burst text-3xl leading-none">
          🎉
        </span>
        <span className="grid leading-tight">
          <b className="text-[15px] text-take">今日の目標達成！</b>
          <span className="text-xs text-muted">{goal}問 クリアしました。この調子！</span>
        </span>
        <span aria-hidden className="goal-confetti" />
      </button>
    </div>
  );
}
