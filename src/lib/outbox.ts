"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fromRow, toNo, type StudyMode, type WordProgress } from "./progress";

/**
 * アカウントへ送る学習記録の「送り待ち」。答えたらまずこの端末に残し、届いたら消す。
 * 送れなかった分は、間をあけて・電波が戻ったとき・アプリに戻ったとき・次に開いたときに、自動で送り直す。
 * 答えには番号（id）を付けてあり、同じものが2度届いてもサーバーは1回しか数えない（0034 の kg_answer）。
 * 苦手・覚えたの付け外しは、2度届いても結果が同じ。
 */
type Job = { id: string; n: number; at: number } & (
  | { do: "answer"; ok: boolean; mode: StudyMode }
  | { do: "weak"; on: boolean }
  | { do: "known"; on: boolean }
);
export type JobInput = { n: number } & ({ do: "answer"; ok: boolean; mode: StudyMode } | { do: "weak"; on: boolean } | { do: "known"; on: boolean });

/** 送り直すまでの間（ミリ秒）。最後の間をくり返す */
const WAITS = [2000, 5000, 10000, 30000];
/** 返事をこれだけ待っても来なければ、あきらめて送り直す */
const GIVE_UP = 20000;

const newId = () =>
  crypto.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

export type Outbox = ReturnType<typeof makeOutbox>;

export function makeOutbox(supabase: SupabaseClient, userId: string) {
  const KEY = `kobun-outbox:${userId}`;
  const read = (): Job[] => {
    try {
      const x = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(x) ? x : [];
    } catch {
      return [];
    }
  };
  // 2つの画面で開いていても、相手の分を消さないように、書くたびに読み直して自分の1件だけを変える
  const write = (change: (list: Job[]) => Job[]) => {
    try {
      const next = change(read());
      if (next.length) localStorage.setItem(KEY, JSON.stringify(next));
      else localStorage.removeItem(KEY);
    } catch {}
  };

  let jobs: Job[] = [];
  let running = false;
  /** 続けて失敗した回数（1つでも届いたら 0 に戻す） */
  let fails = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** 送っている途中の語。同じ語は、答えた順に1つずつ送る */
  const busy = new Set<number>();
  let on = {
    /** 届いた。last＝その語の送り待ちがもうない */
    saved: (_row: WordProgress, _last: boolean) => {},
    /** 送り直しても通らない（断られた）ので、あきらめた */
    refused: (_message: string) => {},
    /** 送れずに待っている数が変わった（0＝たまっていない） */
    stuck: (_count: number) => {},
  };

  const call = (job: Job, signal: AbortSignal) => {
    if (job.do === "weak") return supabase.rpc("set_weak", { p_word_no: toNo(job.n), p_weak: job.on }).abortSignal(signal);
    if (job.do === "known") return supabase.rpc("set_known", { p_word_no: toNo(job.n), p_known: job.on }).abortSignal(signal);
    return supabase
      .rpc("kg_answer", { p_id: job.id, p_word_no: toNo(job.n), p_correct: job.ok, p_mode: job.mode, p_ago_ms: Math.max(0, Date.now() - job.at) })
      .abortSignal(signal);
  };

  /** 続けて2回失敗したら、待っている数を知らせる（一瞬切れただけなら出さない） */
  let told = 0;
  const tell = () => {
    const n = fails >= 2 || told ? jobs.length : 0;
    if (n !== told) on.stuck((told = n));
  };
  const again = () => {
    // 同時に送ったものがいっしょに失敗しても、1回と数える
    if (timer) return;
    fails++;
    tell();
    timer = setTimeout(() => {
      timer = undefined;
      pump();
    }, WAITS[Math.min(fails, WAITS.length) - 1]);
  };

  const send = async (job: Job) => {
    busy.add(job.n);
    const stop = new AbortController();
    const limit = setTimeout(() => stop.abort(), GIVE_UP);
    let ok = false;
    try {
      // ほかの人でログインし直していたら、その人の記録として送ってしまわないように待つ
      const { data: auth } = await supabase.auth.getSession();
      if (auth.session?.user.id !== userId) return;
      let { data, error, status } = await call(job, stop.signal);
      // 0034 の SQL がまだ実行されていないあいだは、今までの関数で送る（kg_answer がないと断られた＝まだ数えられていない）
      if (error?.code === "PGRST202" && job.do === "answer")
        ({ data, error, status } = await supabase.rpc("record_answer", { p_word_no: toNo(job.n), p_correct: job.ok, p_mode: job.mode }).abortSignal(stop.signal));
      // 400番台は、送り直しても同じ（ログインの期限切れ・混雑は別）。それ以外は通信やサーバーの一時的な失敗
      const refused = !!error && status >= 400 && status < 500 && ![401, 408, 429].includes(status);
      if (error && !refused) return;
      ok = true;
      jobs = jobs.filter((x) => x.id !== job.id);
      write((list) => list.filter((x) => x.id !== job.id));
      if (error) on.refused(`${error.code ?? ""} ${error.message}`);
      else if (data) on.saved(fromRow(data as WordProgress), !jobs.some((x) => x.n === job.n));
    } catch {
      // 送れなかった（下で送り直す）
    } finally {
      clearTimeout(limit);
      busy.delete(job.n);
      if (running) {
        if (ok) {
          fails = 0;
          tell();
          pump();
        } else again();
      }
    }
  };

  /** 送り待ちを送る。違う語どうしは同時に送る（たまっているときは、弱い通信に負担をかけないよう4つまで） */
  function pump() {
    if (!running) return;
    const seen = new Set(busy);
    for (const job of jobs) {
      if (busy.size >= 4) break;
      if (seen.has(job.n)) continue;
      seen.add(job.n);
      void send(job);
    }
  }
  const wake = () => {
    if (document.visibilityState === "visible" && jobs.length) pump();
  };

  return {
    /** 送り待ちの数（送っている途中を含む） */
    size: () => jobs.length,
    words: () => jobs.map((x) => x.n),
    add(input: JobInput) {
      const job = { ...input, id: newId(), at: Date.now() } as Job;
      jobs.push(job);
      write((list) => [...list, job]);
      // うまくいっていないときは、答えるたびには送らず、次の送り直しを待つ
      if (!fails) pump();
      else tell();
    },
    start(handlers: typeof on) {
      on = handlers;
      running = true;
      // 前に開いたときに送れなかった分
      jobs = read();
      window.addEventListener("online", wake);
      document.addEventListener("visibilitychange", wake);
      pump();
      return () => {
        running = false;
        clearTimeout(timer);
        timer = undefined;
        window.removeEventListener("online", wake);
        document.removeEventListener("visibilitychange", wake);
      };
    },
  };
}
