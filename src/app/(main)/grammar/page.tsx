"use client";

import dynamic from "next/dynamic";
import { loadCharmGet } from "@/lib/lazy";
import { loadPart } from "@/lib/load-part";
import { useEffect, useRef, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import ChoiceDrill, { type DrillQ } from "@/components/ChoiceDrill";
import Marked from "@/components/Marked";
import { noteGrammar, useDrill } from "@/lib/drill-store";
import { GROUPS, ITEMS, TOPICS, gChoices, gDone, itemsOf, pickGrammar, type GItem, type Topic } from "@/lib/grammar";
import { useSettings } from "@/lib/settings";

const CharmGet = dynamic(() => loadPart(loadCharmGet), { ssr: false });
/** 1回に出す問題の数：おまかせ／種類ごと */
const MIX = 15;
const ONE = 10;
type Run = { id: number; items: GItem[]; qs: DrillQ[] };

export default function GrammarPage() {
  const log = useDrill("grammar");
  /** undefined＝種類を選ぶ画面、null＝おまかせ */
  const [topic, setTopic] = useState<Topic | null | undefined>(undefined);
  const [run, setRun] = useState<Run | null>(null);
  const [missed, setMissed] = useState<GItem[]>([]);
  const miss = useRef<GItem[]>([]);

  const start = (t: Topic | null, list?: GItem[]) => {
    const items = list ?? pickGrammar(log ?? {}, t, t ? ONE : MIX);
    miss.current = [];
    setTopic(t);
    setRun({ id: Date.now(), items, qs: items.map((x) => toDrill(x, !t)) });
    window.scrollTo(0, 0);
  };
  // 百鬼夜行の護符の一覧から来たときは、その種類をすぐ始める
  const [{ hyakki }] = useSettings();
  const jumped = useRef(false);
  useEffect(() => {
    if (!log || jumped.current) return;
    jumped.current = true;
    const t = TOPICS.find((x) => x.id === new URLSearchParams(window.location.search).get("t"));
    if (t) start(t);
    // 記録を読み終わったときに1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log]);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const end = () => {
    if (!run) return;
    setMissed(miss.current);
    setScore({ right: run.items.length - miss.current.length, total: run.items.length });
    setRun(null);
    window.scrollTo(0, 0);
  };
  const home = () => {
    setRun(null);
    setTopic(undefined);
    window.scrollTo(0, 0);
  };
  const count = (t: Topic | null) => itemsOf(t).filter((x) => log && gDone(log, x.id)).length;

  const body = () => {
    if (!log) return <p className="py-16 text-center text-muted">問題を用意しています…</p>;
    if (run)
      return (
        <ChoiceDrill
          key={run.id}
          qs={run.qs}
          onAnswer={(i, ok) => {
            if (!ok) miss.current.push(run.items[i]);
            noteGrammar(run.items[i].id, ok);
          }}
          onEnd={end}
          onQuit={home}
        />
      );
    if (topic !== undefined)
      return (
        <>
          <section className="panel grid gap-1.5 px-4 py-6 text-center">
            <h2 className="text-sm text-muted">{topic?.name ?? "おまかせ"}</h2>
            <p className="font-word text-5xl font-black tabular-nums">
              {score.right}
              <small className="text-xl text-muted"> / {score.total}</small>
            </p>
          </section>
          {missed.length > 0 && (
            <button className="btn btn-primary" onClick={() => start(topic, missed)}>
              まちがえた{missed.length}問をもう一度
            </button>
          )}
          <button className={missed.length > 0 ? "btn" : "btn btn-primary"} onClick={() => start(topic)}>
            つづけて解く
          </button>
          <button className="btn" onClick={home}>
            種類を選び直す
          </button>
          {missed.length > 0 && (
            <section className="grid gap-2">
              <h2 className="section-label">まちがえた問題</h2>
              {missed.map((x) => (
                <div key={x.id} className="panel grid gap-1.5 p-4">
                  <p className="font-word text-[17px] leading-[2]">
                    <Marked text={x.text} />
                  </p>
                  <p className="text-[14px] leading-relaxed">
                    <b className="mr-2 text-take">{x.answer}</b>
                    {x.why}
                  </p>
                  <Yaku x={x} />
                </div>
              ))}
            </section>
          )}
        </>
      );
    return (
      <>
        <section className="panel grid gap-3 p-5">
          <p className="text-sm text-muted">例文の中の助動詞や敬語を見分けます。答えるたびに、見分け方と訳が出ます。前にまちがえた問題と、まだの問題を先に出します。</p>
          <button className="btn btn-primary" onClick={() => start(null)}>
            おまかせで{MIX}問
          </button>
          <p className="text-center text-xs tabular-nums text-muted">
            正解した問題 {count(null)} / {ITEMS.length}
          </p>
        </section>
        {GROUPS.map((g, k) => (
          <section key={g} className="grid gap-1.5">
            <h2 className="section-label">{g}</h2>
            <div className="panel overflow-hidden">
              {TOPICS.filter((t) => t.group === k).map((t) => {
                const n = count(t);
                const all = itemsOf(t).length;
                return (
                  <button key={t.id} onClick={() => start(t)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 border-t border-line px-3.5 py-3 text-left first:border-t-0 hover:bg-surface-2">
                    <span className="grid min-w-0 gap-1.5">
                      <b className="text-[15px]">{t.name}</b>
                      <span className="meter h-[5px]">
                        <i style={{ width: `${(n / all) * 100}%` }} />
                      </span>
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      <b className="text-[15px] text-ink">{n}</b>/{all}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </>
    );
  };

  return (
    <>
      <AppBar title={topic === undefined ? "助動詞・敬語ドリル" : (topic?.name ?? "おまかせ")} back="/" compact />
      <Page>
        {hyakki && log && !run && <CharmGet log={log} />}
        {body()}
      </Page>
    </>
  );
}

function toDrill(x: GItem, showTopic: boolean): DrillQ {
  const choices = gChoices(x);
  return {
    ok: choices.indexOf(x.answer),
    choices: choices.map((c) => ({ label: c, text: c })),
    head: () => (
      <>
        {showTopic && <span className="justify-self-center rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-bold text-muted">{x.topic.name}</span>}
        <p className="text-left font-word text-xl leading-[2]">
          <Marked text={x.text} />
        </p>
        <h2 className="text-[13px] font-bold">{x.topic.ask}</h2>
      </>
    ),
    after: (
      <div className="panel grid gap-2 p-4 text-left">
        <p className="text-[14px] leading-relaxed">{x.why}</p>
        <Yaku x={x} />
      </div>
    ),
  };
}

function Yaku({ x }: { x: GItem }) {
  return (
    <p className="text-[13px] leading-relaxed text-muted">
      <b className="mr-1">訳</b>
      {x.yaku}
      <span className="mt-1 block text-[11px]">{x.src ? `〔${x.src}〕` : "〔このアプリで作った例文〕"}</span>
    </p>
  );
}
