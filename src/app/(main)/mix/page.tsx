"use client";

import { useMemo, useRef, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import ChoiceDrill, { type DrillQ } from "@/components/ChoiceDrill";
import Marked from "@/components/Marked";
import { InlineMeans, QuizMean } from "@/components/Mean";
import { useProgress } from "@/components/ProgressProvider";
import { Answer, askWord, promptOf } from "@/components/Quiz";
import { BOOKS } from "@/lib/books";
import { finishPair, useDrill } from "@/lib/drill-store";
import { SET_PAIRS, graduated, mixQuestions, ownPairs, suggestPairs, type MixQ, type Pair } from "@/lib/mix";
import { reviewPool } from "@/lib/review";
import { useSettings } from "@/lib/settings";
import { TIPS } from "@/lib/tips";
import { homographHint, isKanbunLike, noLabel, type Word } from "@/lib/words";

type Run = { id: number; pairs: Pair[]; qs: MixQ[] };
type Result = { pair: Pair; right: number; total: number };

export default function MixPage() {
  const { progress, loading } = useProgress();
  const [{ currentBook: book, includeRelated }] = useSettings();
  const log = useDrill("mix");
  const [run, setRun] = useState<Run | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const right = useRef<boolean[]>([]);

  const pool = useMemo(() => reviewPool(book, book === "kobun315" && includeRelated, progress), [book, includeRelated, progress]);
  const own = useMemo(() => (log ? ownPairs(book, log) : []), [book, log]);
  const bookName = BOOKS.find((b) => b.id === book)?.name ?? "";
  const title = book === "kobun400" ? "見分けドリル" : `見分けドリル（${bookName}）`;

  const start = (list?: Pair[]) => {
    const mine = list ?? own.slice(0, SET_PAIRS);
    const pairs = list ?? [...mine, ...suggestPairs(pool, progress, log ?? {}, mine, SET_PAIRS - mine.length)];
    if (!pairs.length) return;
    right.current = [];
    setResults(null);
    setRun({ id: Date.now(), pairs, qs: mixQuestions(pairs) });
    window.scrollTo(0, 0);
  };
  const end = () => {
    if (!run) return;
    setResults(
      run.pairs.map((pair) => {
        const mine = run.qs.flatMap((q, k) => (q.pair === pair ? [right.current[k]] : []));
        return { pair, right: mine.filter(Boolean).length, total: mine.length };
      }),
    );
    setRun(null);
    window.scrollTo(0, 0);
  };
  const answer = (k: number, ok: boolean) => {
    if (!run) return;
    right.current[k] = ok;
    // その組の問題を全部答えたら記録する（途中でやめても、終えた組は残る）
    const { pair } = run.qs[k];
    const mine = run.qs.flatMap((q, j) => (q.pair === pair ? [right.current[j]] : []));
    if (mine.every((x) => x !== undefined)) finishPair(pair.id, mine.every(Boolean));
  };

  const body = () => {
    if (loading || !log) return <p className="py-16 text-center text-muted">組を用意しています…</p>;
    if (run) return <ChoiceDrill key={run.id} qs={run.qs.map(toDrill)} onAnswer={answer} onEnd={end} onQuit={() => setRun(null)} />;
    if (results) {
      const ok = results.filter((r) => r.right === r.total).length;
      const missed = results.filter((r) => r.right < r.total);
      return (
        <>
          <section className="panel grid gap-1.5 px-4 py-6 text-center">
            <h2 className="text-sm text-muted">見分けられた組</h2>
            <p className="font-word text-5xl font-black tabular-nums">
              {ok}
              <small className="text-xl text-muted"> / {results.length}</small>
            </p>
            <p className="text-xs text-muted">別の日にもう一度ぜんぶ正解すると、その組は卒業です。</p>
          </section>
          <button className="btn btn-primary" onClick={() => start()}>
            次の{SET_PAIRS}組
          </button>
          {missed.length > 0 && (
            <button className="btn" onClick={() => start(missed.map((r) => r.pair))}>
              まちがえた組をもう一度
            </button>
          )}
          <button className="btn" onClick={() => setResults(null)}>
            組の一覧へ
          </button>
          {[...missed, ...results.filter((r) => r.right === r.total)].map((r) => (
            <section key={r.pair.id} className="grid gap-1.5">
              <h3 className={`px-0.5 text-[13px] font-bold ${r.right === r.total ? "text-take" : "text-shu"}`}>{r.right === r.total ? "ぜんぶ正解" : `${r.total}問中 ${r.right}問正解`}</h3>
              <Compare pair={r.pair} />
            </section>
          ))}
        </>
      );
    }
    const grad = graduated(book, log);
    return (
      <>
        <section className="panel grid gap-4 p-5">
          <div>
            <h2 className="text-[13px] font-bold text-muted">まだ見分けられていない組</h2>
            <p className="mt-2 font-word text-[34px] font-black leading-none tabular-nums">
              {own.length}
              <small className="ml-1 font-body text-sm font-medium text-muted">組</small>
            </p>
            <p className="mt-2 text-sm text-muted">
              {own.length >= SET_PAIRS
                ? "クイズでまちがえて選んだ語と、正解の語を並べて出します。"
                : "クイズでまちがえると、選んだ語と正解の語がここにたまります。足りない分は、まぎらわしい組をこちらで選びます。"}
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => start()}>
            {SET_PAIRS}組をはじめる
          </button>
        </section>
        {(own.length > 0 || grad > 0) && (
          <section className="grid gap-1.5">
            <h2 className="section-label">
              まちがえた組{grad > 0 && <span className="ml-2 font-normal tabular-nums">卒業 {grad}組</span>}
            </h2>
            {own.length > 0 && (
              <ul className="panel overflow-hidden">
                {own.slice(0, 30).map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-3 border-t border-line px-3.5 py-2.5 first:border-t-0">
                    <span className="min-w-0 font-word text-[17px] font-black">
                      {p.a.word}
                      <span className="mx-1.5 font-body text-xs font-normal text-muted">と</span>
                      {p.b.word}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{p.done > 0 ? "あと1回で卒業" : `${p.miss}回まちがえた`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </>
    );
  };

  return (
    <>
      <AppBar title={title} back="/" compact />
      <Page>{body()}</Page>
    </>
  );
}

/** 答えるときに出してよい言葉（漢文の読みの問題は読み） */
const answerText = (w: Word) => (w.ask === "yomi" ? w.yomi ?? "" : "");

function toDrill({ pair, word: w, kind, choices }: MixQ): DrillQ {
  const hint = homographHint(w);
  return {
    ok: choices.indexOf(w),
    choices: choices.map((c) => ({
      label: kind === "w2m" ? <Answer w={c} /> : <b className="font-word text-xl font-black">{c.word}</b>,
      text: kind === "w2m" && answerText(c) ? answerText(c) : c.word,
    })),
    head: (answered) =>
      kind === "ex" && w.ex ? (
        <>
          <span className="text-xs text-muted">空いている所に入る古語は？（形は変わっています）</span>
          <p className="mt-1 text-left font-word text-lg leading-[2]">
            {answered ? <Marked text={w.ex.text} /> : <Blank text={w.ex.text} />}
          </p>
          <p className="text-left text-[13px] leading-relaxed text-muted">{w.ex.yaku}</p>
        </>
      ) : kind === "m2w" ? (
        <>
          <span className="text-xs text-muted">{askWord(w)}</span>
          <div className="text-[17px] font-bold leading-relaxed text-shu">
            <QuizMean w={w} />
          </div>
        </>
      ) : (
        <>
          <span className="text-xs text-muted">{promptOf(w)}</span>
          <div className="font-word text-[clamp(30px,9vw,42px)] font-black leading-tight">{w.word}</div>
          {hint && <span className="justify-self-center rounded bg-surface-2 px-1.5 text-xs font-bold text-muted">{hint}</span>}
        </>
      ),
    after: <Compare pair={pair} ok={w} />,
  };
}

/** 〈 〉の所を空欄にした例文 */
function Blank({ text }: { text: string }) {
  return (
    <>
      {text.split(/〈.*?〉/).map((t, k) => (
        <span key={k}>
          {k > 0 && <span role="img" aria-label="空欄" className="mx-1 inline-block h-[1.3em] w-[3.2em] rounded-sm border-b-2 border-ai bg-ai-soft align-middle" />}
          {t}
        </span>
      ))}
    </>
  );
}

/** 2語を並べて、意味と覚え方の芯を見くらべる。ok は正解の語 */
function Compare({ pair, ok }: { pair: Pair; ok?: Word }) {
  return (
    <div className="panel overflow-hidden text-left">
      {[pair.a, pair.b].map((w) => (
        <div key={w.n} className={`grid gap-1 border-t border-line px-3.5 py-3 first:border-t-0 ${w === ok ? "bg-take-soft" : ""}`}>
          <p className="flex flex-wrap items-baseline gap-x-1.5">
            <b className="font-word text-[19px] font-black">{w.word}</b>
            <span className="text-[13px] text-muted">{isKanbunLike(w) ? w.yomi : w.kanji}</span>
            <span className="text-[11px] text-muted">{noLabel(w)}</span>
          </p>
          <p className="text-[14px] leading-relaxed">
            <InlineMeans w={w} />
          </p>
          <p className="text-[13px] leading-relaxed text-muted">{TIPS.get(w.n)?.core}</p>
        </div>
      ))}
    </div>
  );
}
