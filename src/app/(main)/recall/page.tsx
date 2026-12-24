"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import FlashCards from "@/components/FlashCards";
import { useProgress } from "@/components/ProgressProvider";
import Quiz, { type QuizItem } from "@/components/Quiz";
import { BOOKS } from "@/lib/books";
import { CLOUD_SYNCED } from "@/lib/cloud-store";
import { daysBetween, dueWords, forecast, strengths } from "@/lib/recall";
import { reviewPool } from "@/lib/review";
import { clearSession, loadSession, type Saved } from "@/lib/session-store";
import { getSettings, useSettings } from "@/lib/settings";
import { dayKey, parseDayKey } from "@/lib/streak";
import { isBookId, shuffle, type BookId } from "@/lib/words";

/** 1回に出す語の数。多い日は、続けて次の分を出す */
const SIZE = 20;
const keyOf = (b: BookId) => `recall-${b}`;

type Run = { id: number; kind: "quiz" | "cards"; items: QuizItem[]; resume?: Saved };

export default function RecallPage() {
  const { progress, recall, recallFailed, loading } = useProgress();
  const [{ currentBook: book, includeRelated }, setSettings] = useSettings();
  const [kind, setKind] = useState<Run["kind"]>("quiz");
  const [run, setRun] = useState<Run | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const today = dayKey();

  // トップの「中断中の学習」から ?b=kobun315 で来たら、その単語帳に切り替える
  useEffect(() => {
    const b = new URLSearchParams(window.location.search).get("b");
    if (isBookId(b) && b !== getSettings().currentBook) setSettings({ currentBook: b });
  }, [setSettings]);
  useEffect(() => {
    setRun(null);
    const read = () => {
      const s = loadSession(keyOf(book));
      if (s && getSettings().resumeMode === "fresh") clearSession(keyOf(book));
      else setSaved(s);
      return s;
    };
    const s = read();
    if (s && getSettings().resumeMode === "resume") setRun({ id: Date.now(), kind: s.kind, items: [], resume: s });
    window.addEventListener(CLOUD_SYNCED, read);
    return () => window.removeEventListener(CLOUD_SYNCED, read);
  }, [book]);

  const pool = useMemo(() => reviewPool(book, book === "kobun315" && includeRelated, progress), [book, includeRelated, progress]);
  const due = useMemo(() => (recall ? dueWords(pool, recall, today) : []), [pool, recall, today]);
  const bookName = BOOKS.find((b) => b.id === book)?.name ?? "";
  const title = book === "kobun400" ? "忘れかけ復習" : `忘れかけ復習（${bookName}）`;
  const size = Math.min(SIZE, due.length);

  const start = (k: Run["kind"]) => {
    clearSession(keyOf(book));
    setSaved(null);
    const items = shuffle(due.slice(0, SIZE)).map<QuizItem>((word) => {
      const r = recall!.get(word.n)!;
      const d = daysBetween(r[1], today);
      return { word, reason: r[0] === 0 ? `${d}日前に間違えた` : `${d}日ぶり`, kind: r[0] === 0 ? "priority" : "normal" };
    });
    setRun({ id: Date.now(), kind: k, items });
    window.scrollTo(0, 0);
  };

  if (run) {
    const common = {
      title,
      recordMode: "review" as const,
      saveKey: keyOf(book),
      saveHref: book === "kobun400" ? "/recall" : `/recall?b=${book}`,
      footer: (
        <div className="grid gap-2">
          {due.length > 0 && (
            <button className="btn" onClick={() => start(run.kind)}>
              つづけて次の{size}語
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              setRun(null);
              setSaved(loadSession(keyOf(book)));
              window.scrollTo(0, 0);
            }}
          >
            次に出る日を見る
          </button>
        </div>
      ),
    };
    return (
      <>
        <AppBar title={title} back="/" compact />
        <Page>
          {run.kind === "cards" ? (
            <FlashCards
              key={run.id}
              {...common}
              words={run.items.map((x) => x.word)}
              badges={Object.fromEntries(run.items.map((x) => [x.word.n, { text: x.reason ?? "", priority: x.kind === "priority" }]))}
              resume={run.resume?.kind === "cards" ? run.resume : undefined}
            />
          ) : (
            <Quiz key={run.id} {...common} items={run.items} format="mix" resume={run.resume?.kind === "quiz" ? run.resume : undefined} />
          )}
        </Page>
      </>
    );
  }

  return (
    <>
      <AppBar title={title} back="/" compact />
      <Page>
        {recallFailed ? (
          <section className="panel grid gap-3 p-5">
            <p className="text-sm text-muted">覚え具合を読み込めませんでした。通信状況を確認して、開き直してください。</p>
            <Link prefetch className="btn" href="/review">
              今日の復習をする
            </Link>
          </section>
        ) : !recall || loading ? (
          <p className="py-16 text-center text-muted">覚え具合を読み込んでいます…</p>
        ) : (
          <>
            {saved && (
              <section className="panel grid gap-2 border-ai p-4">
                <p className="text-sm">
                  <b>中断した復習があります</b>
                  <span className="ml-1.5 tabular-nums text-muted">
                    {saved.kind === "cards" ? "単語カード" : "クイズ"}・{saved.i} / {saved.total}
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn btn-primary" onClick={() => setRun({ id: Date.now(), kind: saved.kind, items: [], resume: saved })}>
                    続きから
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      clearSession(keyOf(book));
                      setSaved(null);
                    }}
                  >
                    破棄する
                  </button>
                </div>
              </section>
            )}
            <section className="panel grid gap-4 p-5">
              <div>
                <h2 className="text-[13px] font-bold text-muted">今日、思い出しどきの語</h2>
                <p className="mt-2 font-word text-[34px] font-black leading-none tabular-nums">
                  {due.length}
                  <small className="ml-1 font-body text-sm font-medium text-muted">語</small>
                </p>
                <p className="mt-2 text-sm text-muted">
                  {due.length > 0
                    ? "忘れそうになったころに思い出すと、長く残ります。正解するたびに、次に出る日が1日後 → 3日後 → 1週間後 → 3週間後とのびます。"
                    : pool.some((w) => recall.has(w.n))
                      ? "今日の分はありません。次に出る日を下で確かめられます。"
                      : "この単語帳は、まだ学習していません。一度答えた語が、次の日からここに出ます。"}
                </p>
              </div>
              {due.length > 0 && (
                <>
                  <div className="flex gap-1.5" role="group" aria-label="出題の形式">
                    <button className="seg-btn" aria-pressed={kind === "quiz"} onClick={() => setKind("quiz")}>
                      クイズ
                    </button>
                    <button className="seg-btn" aria-pressed={kind === "cards"} onClick={() => setKind("cards")}>
                      単語カード
                    </button>
                  </div>
                  <button className="btn btn-primary" onClick={() => start(kind)}>
                    {size}語をはじめる
                  </button>
                </>
              )}
            </section>
            <Forecast rows={forecast(pool, recall, today)} />
            <Strength counts={strengths(pool, recall)} />
          </>
        )}
      </Page>
    </>
  );
}

/** これから1週間に出る語の数 */
function Forecast({ rows }: { rows: { day: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="panel p-4">
      <h2 className="text-sm font-bold">これから出る語の数</h2>
      <ol className="mt-3 grid grid-cols-8 gap-1.5 text-center tabular-nums">
        {rows.map((r, k) => (
          <li key={r.day} className="grid gap-1">
            <span className="text-xs font-medium">{r.count}</span>
            <span aria-hidden className="flex h-16 items-end border-b border-line">
              <i className={`block w-full rounded-t ${k === 0 ? "bg-ai" : "bg-ai opacity-40"}`} style={{ height: `${(r.count / max) * 100}%` }} />
            </span>
            <span className="text-[11px] text-muted">{k === 0 ? "今日" : "日月火水木金土"[parseDayKey(r.day).getDay()]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 覚え具合 */
function Strength({ counts }: { counts: [number, number, number] }) {
  const total = Math.max(1, counts[0] + counts[1] + counts[2]);
  const rows = [
    ["まだ弱い", "次は1日後", "var(--shu)"],
    ["育ち中", "次は3日〜1週間後", "var(--ai)"],
    ["しっかり", "次は3週間〜2か月後", "var(--take)"],
  ];
  return (
    <section className="panel grid gap-2.5 p-4">
      <h2 className="text-sm font-bold">覚え具合</h2>
      {rows.map(([name, sub, color], k) => (
        <div key={name} className="grid gap-1">
          <p className="flex items-baseline gap-1.5 text-sm">
            <b>{name}</b>
            <span className="text-[11px] text-muted">{sub}</span>
            <span className="ml-auto tabular-nums">{counts[k]}語</span>
          </p>
          <div className="meter">
            <i style={{ width: `${(counts[k] / total) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </section>
  );
}
