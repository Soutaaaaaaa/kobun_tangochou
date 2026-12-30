"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CLOUD_SYNCED, mergeFromCloud, setCloudPusher, type CloudRow } from "@/lib/cloud-store";
import { createClient } from "@/lib/supabase/client";
import { applyMine, onMine } from "@/lib/mine-store";
import { fromNo, fromRow, type ProgressMap, type StudyMode, type WordProgress } from "@/lib/progress";
import { applyRemoteSettings, buzz, clearSettingsUnsaved, getSettings, settingsUnsavedMark, setSettingsSaver, settingsChangedBeforeSync, type Settings } from "@/lib/settings";
import { stepRecall, type RecallMap } from "@/lib/recall";
import { readSnapshot, writeSnapshot } from "@/lib/snapshot";
import { PAGES, RSC, nextChance, offlineReady, prepareOffline } from "@/lib/offline";
import { makeOutbox, type JobInput } from "@/lib/outbox";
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

/** アカウントの記録をこれだけ待っても届かなければ、前に開いたときの写しを先に出す（ミリ秒）。ふだんはこれより早く届く */
const PATIENCE = 600;
/** 画面そのものが届くのに時間がかかったなら、記録も遅いはずなので待たない */
const weakNet = () => {
  const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return !!n && n.responseStart - n.fetchStart >= 390;
};
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/**
 * 読み込みに失敗したら、少しあけてもう2回まで試す（通信が一瞬切れただけのときのため）。
 * keep＝写しを出しているあいだは、あきらめずに、つながるまで待って試す（圏外）
 */
async function retry<T extends { error: unknown }>(get: () => PromiseLike<T>, keep: () => boolean): Promise<T> {
  for (const ms of [1500, 4000]) {
    const r = await get();
    // code があるのは、サーバーまで届いて断られたとき。やり直しても同じ
    if (!r.error || (r.error as { code?: string }).code) return r;
    if (keep()) break;
    await sleep(ms);
  }
  for (;;) {
    const r = await get();
    if (!r.error || (r.error as { code?: string }).code || !keep()) return r;
    await nextChance();
  }
}

const COLS =
  "word_no,is_weak,last_result,correct_count,wrong_count,streak,first_studied_at,last_studied_at,last_correct_at,last_wrong_at";

const empty = (n: number): WordProgress => ({
  word_no: n, is_weak: false, last_result: null, correct_count: 0, wrong_count: 0, streak: 0,
  first_studied_at: null, last_studied_at: null, last_correct_at: null, last_wrong_at: null,
});

const sameMarks = (a: WordProgress | undefined, b: WordProgress) =>
  !!a && a.is_weak === b.is_weak && a.last_result === b.last_result && a.correct_count === b.correct_count && a.wrong_count === b.wrong_count && a.streak === b.streak;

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

  const [error, setError] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<KgPrefs | null>(null);

  // 写しを出しているあいだに答えた分を、あとから届いた記録で消さないための控え
  // n＝答えなどを送った回数、words＝その語、shown＝写しを出したか
  const sent = useRef({ n: 0, words: new Set<number>(), shown: false });
  /** アカウントへの送り待ち（送れなかった分は自動で送り直す）と、送れずに待っている数 */
  const outbox = useMemo(() => makeOutbox(supabase, userId), [supabase, userId]);
  const [stuck, setStuck] = useState(0);
  const send = useCallback(
    (job: JobInput) => {
      sent.current.n++;
      sent.current.words.add(job.n);
      outbox.add(job);
    },
    [outbox],
  );
  useEffect(() => {
    const stop = outbox.start({
      // 同じ語の答えがまだ残っていれば、その分を足した画面の記録のほうが新しい
      // 画面で先に足した結果と同じなら（ふつうはそう）、時刻が少しちがうだけなので、そのままにして画面全体を描き直さない
      saved: (row, last) => last && setProgress((prev) => (sameMarks(prev.get(row.word_no), row) ? prev : new Map(prev).set(row.word_no, row))),
      refused: (m) => setError(`学習記録を保存できませんでした。（詳細: ${m}）`),
      stuck: setStuck,
    });
    // 前に開いたときに送れなかった分も、届いてから数を読み直す
    for (const n of outbox.words()) sent.current.words.add(n);
    return stop;
  }, [outbox]);
  /** 届いた記録。もう本物が入っているものに、写しを上書きしない */
  const real = useRef({ progress: false, days: false, recall: false, prefs: false });
  /** 前の回までの「今日の解答数」（目標に届いた瞬間を見つける）。写しから本物に入れかえるときは数え直す */
  const prevAnswers = useRef<number | null>(null);

  // 通信が弱いときに先に出した前の画面（public/sw.js）が、ログインの切れたあとや別の人のものだったら、捨てて開き直す
  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data, error }) => {
      if (error || data.session?.user.id === userId) return;
      try {
        await Promise.all([PAGES, RSC].map((k) => caches.delete(k)));
      } catch {}
      window.location.replace("/");
    });
  }, [supabase, userId]);

  // 通信が弱いとき：しばらく待っても届かないものだけ、前に開いたときの写しを出しておく
  useEffect(() => {
    const t = setTimeout(() => {
      const got = real.current;
      if (got.progress && got.days && got.recall && got.prefs) return;
      const snap = readSnapshot<KgPrefs>(userId);
      if (!snap) return;
      sent.current.shown = true;
      if (!got.progress) {
        setProgress(snap.progress);
        setLoading(false);
      }
      if (!got.days) setDays(snap.days);
      if (!got.recall && snap.recall) setRecall(snap.recall);
      if (!got.prefs && snap.prefs) setPrefs(snap.prefs);
    }, !navigator.onLine || weakNet() ? 0 : PATIENCE);
    return () => clearTimeout(t);
  }, [userId]);

  useEffect(() => {
    let alive = true;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo";
    /**
     * 数えた結果（日ごとの数・覚え具合）は、送っている途中の答えが入ったか見分けられない。
     * 読むあいだに答えたり、送り待ちが残っていたりしたら、送り終わってから読み直す。
     * まだ何も出していなければ、1回目に読めたものを先に出しておく
     */
    const settled = async <T extends { error: unknown }>(get: () => PromiseLike<T>, show: (r: T) => void) => {
      for (let k = 0; alive; k++) {
        const at = sent.current.n;
        const r = await retry(get, () => alive && sent.current.shown);
        if (!alive) return;
        const clean = sent.current.n === at && outbox.size() === 0;
        if (clean || (k === 0 && !sent.current.shown)) show(r);
        if (clean) return;
        do await sleep(3000 * Math.min(k + 1, 5));
        while (alive && outbox.size() > 0);
      }
    };
    void settled(() => supabase.rpc("study_days", { p_tz: tz }), ({ data, error }) => {
      // 読めなかったときは、出しているものをそのまま使う（何もなければ空。0005 の SQL が未実行でも他の機能は動くように）
      if (error && (sent.current.shown || real.current.days)) return;
      real.current.days = !error;
      prevAnswers.current = null;
      const rows = error ? [] : ((data ?? []) as { day: string; answers: number; wrong: number }[]);
      setDays(new Map(rows.map((r) => [r.day, { answers: r.answers, wrong: r.wrong }])));
    });
    // 0033 の SQL が未実行なら、忘れかけ復習だけが使えない
    void settled(() => supabase.rpc("kg_recall", { p_tz: tz }), ({ data, error }) => {
      if (error) {
        console.error("kg_recall", error);
        if (!sent.current.shown && !real.current.recall) setRecallFailed(true);
      } else {
        real.current.recall = true;
        setRecall(new Map(Object.entries((data ?? {}) as Record<string, [number, string]>).map(([n, r]) => [fromNo(Number(n)), r])));
      }
    });
    return () => {
      alive = false;
    };
  }, [supabase, outbox]);

  useEffect(() => {
    let alive = true;
    // Supabase は 1 回に最大 1000 行までしか返さないので、1000 行ずつ分けて全部読む
    (async () => {
      const PAGE = 1000;
      const all: WordProgress[] = [];
      const load = (from: number) =>
        retry(() =>
          supabase
            .from("word_progress")
            .select(COLS)
            .eq("user_id", userId)
            .order("word_no")
            .range(from, from + PAGE - 1),
          () => alive && sent.current.shown,
        );
      // 1000 語をこえる人も1往復で済むように、はじめの2回分は同時に頼む
      const early = [load(0), load(PAGE)];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await (early.shift() ?? load(from));
        if (!alive) return;
        if (error) {
          setError(
            `学習記録を読み込めませんでした。通信状況を確認して、ページを再読み込みしてください。（詳細: ${error.code ?? ""} ${error.message}）`,
          );
          setLoading(false);
          return;
        }
        const rows = (data ?? []) as WordProgress[];
        all.push(...rows.map(fromRow));
        if (rows.length < PAGE) break;
      }
      real.current.progress = true;
      // 読み込みを待つあいだに答えた語は、答えたときの返事（kg_answer）のほうが新しい
      const { words } = sent.current;
      setProgress((prev) => new Map([...all.map((r) => [r.word_no, r] as const), ...[...prev].filter(([n]) => words.has(n))]));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [supabase, userId]);

  // 自分で足した単語を単語帳に入れる。変わったら、数や一覧を数え直すように記録を新しい入れ物にする（どの画面も記録が変わると数え直す）
  useEffect(() => {
    const stop = onMine(() => setProgress((p) => new Map(p)));
    applyMine();
    window.addEventListener(CLOUD_SYNCED, applyMine);
    return () => {
      stop();
      window.removeEventListener(CLOUD_SYNCED, applyMine);
    };
  }, []);

  // 圏外でも開けるように、記録がそろって落ち着いたら、画面を端末に用意しておく（版ごとに1回）
  useEffect(() => {
    if (loading) return;
    let alive = true;
    const t = setTimeout(async () => {
      // 途中で切れたら、つながったときに続きから
      for (let k = 0; k < 10 && alive; k++) {
        if (real.current.progress) await prepareOffline(userId);
        if (await offlineReady()) return;
        await nextChance();
      }
    }, 5000);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [loading, userId]);

  // 写しを残す：全部届いたあとと、画面を離れるとき（答えるたびに書くと重いので、書かない）
  const now = useRef({ progress, days, recall, prefs });
  now.current = { progress, days, recall, prefs };
  const ready = !loading && !!days && !!recall && !!prefs;
  useEffect(() => {
    const keep = () => {
      const { progress, days, recall, prefs } = now.current;
      const got = real.current;
      const { shown } = sent.current;
      // 読めなかったもの（空や既定値）は残さない。圏外で写しの上に答えた分は残す（圏外のまま開き直しても見えるように）
      if ((got.progress || shown) && days && (got.days || shown)) writeSnapshot(userId, { progress, days, recall, prefs: got.prefs || shown ? prefs : null });
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") keep();
    };
    const t = ready ? setTimeout(keep, 3000) : undefined;
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", keep);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", keep);
    };
  }, [ready, userId]);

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
      send({ n: wordNo, do: "answer", ok: correct, mode });
    },
    [send],
  );

  const setWeak = useCallback(
    (wordNo: number, weak: boolean) => {
      setProgress((prev) => new Map(prev).set(wordNo, { ...(prev.get(wordNo) ?? empty(wordNo)), is_weak: weak, streak: 0 }));
      send({ n: wordNo, do: "weak", on: weak });
    },
    [send],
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
      send({ n: wordNo, do: "known", on: known });
    },
    [send],
  );

  /* ---------- 目標と通知 ---------- */
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  /** 変えたけれど、まだアカウントに届いていない項目 */
  const edited = useRef<Partial<KgPrefs>>({});
  const sendEdited = useCallback(async () => {
    const patch = edited.current;
    if (Object.keys(patch).length === 0) return null;
    // 変えた項目だけを送る（古い値で、ほかの端末の変更を上書きしないように）
    const { error } = await supabase.from("kg_prefs").upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() });
    if (!error && edited.current === patch) edited.current = {};
    return error;
  }, [supabase, userId]);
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
      let { data, error } = await retry(() => supabase.from("kg_prefs").select(`${PREF_COLS},settings`).eq("user_id", userId).maybeSingle(), () => alive && sent.current.shown);
      // 0029 の SQL が未実行（settings 列がない）なら、設定はこの端末だけに保存する
      const synced = !(error && error.code === "42703");
      if (!synced) ({ data, error } = await supabase.from("kg_prefs").select(PREF_COLS).eq("user_id", userId).maybeSingle());
      if (!alive) return;
      // 0028 の SQL が未実行でも、ほかの機能は動くよう既定値にする
      const { settings: remote, ...rest } = (data ?? {}) as Partial<KgPrefs> & { settings?: unknown };
      if (!error) {
        real.current.prefs = true;
        prevAnswers.current = null;
      }
      // 待つあいだに変えた分（edited）は、届いた設定より新しい。まだ送れていなければ送る
      if (!error) void sendEdited();
      if (!error || !prefsRef.current) setPrefs(error ? KG_DEFAULT : { ...KG_DEFAULT, ...rest, ...edited.current });
      if (error || !synced) return;
      // 読み込み前にこの端末で変えていた／アカウントにまだ無いときは、この端末の設定を保存する
      if (remote && !settingsChangedBeforeSync()) applyRemoteSettings(remote);
      else upload(getSettings());
      setSettingsSaver(save);
      document.addEventListener("visibilitychange", pull);
      window.addEventListener("online", pull);
      document.addEventListener("visibilitychange", onHide);
      window.addEventListener("pagehide", flush);
    })();
    // 圏外で変えた目標を、つながったときに送る
    const onOnline = () => void sendEdited();
    window.addEventListener("online", onOnline);

    return () => {
      alive = false;
      flush();
      setSettingsSaver(null);
      document.removeEventListener("visibilitychange", pull);
      window.removeEventListener("online", pull);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [supabase, userId, sendEdited]);

  // ---------- 中断中の学習・タイムアタックの自己ベストをアカウントに保存する（kg_saves / cloud-store） ----------
  useEffect(() => {
    let alive = true;
    const pending = new Map<string, unknown>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const send = (rows: CloudRow[]) => {
      if (rows.length === 0) return;
      // ゲーム・ドリル・自分の単語は別に送る（0032・0033・0035 の SQL が未実行だと断られるので、ほかの記録まで巻きこまないように）
      for (const p of ["game:", "drill:", "mine:"]) {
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

    // 0031 の SQL が未実行（表がない）なら、この端末だけに保存する。
    // first＝開いて最初の読み込み。圏外なら、つながるまで待つ
    let first = true;
    const pull = async () => {
      const { data, error } = await retry(() => supabase.from("kg_saves").select("key,value").eq("user_id", userId), () => alive && first);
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
      const ok = await pull();
      first = false;
      if (!ok || !alive) return;
      setCloudPusher(push);
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("online", onVisible);
      window.addEventListener("pagehide", flush);
    })();

    return () => {
      alive = false;
      flush();
      setCloudPusher(null);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      window.removeEventListener("pagehide", flush);
    };
  }, [supabase, userId]);

  const savePrefs = useCallback(
    async (patch: Partial<KgPrefs>) => {
      const next = { ...(prefsRef.current ?? KG_DEFAULT), ...patch };
      setPrefs(next);
      edited.current = { ...edited.current, ...patch };
      const error = await sendEdited();
      if (error) setError(error.code ? `目標・通知の設定を保存できませんでした。（詳細: ${error.code} ${error.message}）` : "目標・通知の設定は、まだ送れていません。このまま開いておくと、つながったときに送ります。");
      return !error;
    },
    [sendEdited],
  );
  const todayAnswers = days?.get(dayKey())?.answers ?? 0;

  // 今日の目標に届いた瞬間にお祝いを出す（読み込み時にすでに届いていたら出さない）
  const goal = prefs?.daily_goal ?? 0;
  const [celebrate, setCelebrate] = useState(false);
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
      {stuck > 0 && (
        <p role="status" className="pointer-events-none fixed inset-x-0 top-[calc(var(--top)+4px)] z-30 mx-auto w-fit rounded-full bg-ink px-3 py-1 text-center text-[11px] font-medium text-surface opacity-90">
          {stuck}件が送信待ち（自動で送ります）
        </p>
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
