"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { BOOKS } from "@/lib/books";
import { ALL_WORDS, CIRC, KANBUN, MINE, REL_LABEL, isKanbunLike, noLabel, onMineChange, type BookId, type Word } from "@/lib/words";
import { MeanText, ShortMean } from "./Mean";
import TipBox from "./TipBox";
import { useProgress } from "./ProgressProvider";
import { useMine } from "@/lib/mine-store";
import { isKnown } from "@/lib/progress";
import { KanbunExample } from "./FlashCards";

const MAX = 30;
/** カタカナ→ひらがな、空白を除く */
const norm = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/\s+/g, "");
const plainMeans = (w: Word) => w.means.map((m) => m.replace(/^\[[^\]]+\]/, "").replace(/《[^》]+》/g, "")).join("／");

/** 探すときに比べる形（読み・意味）。1文字打つたびに全語ぶん作り直すと重いので、最初に探したときに一度だけ作る */
type Entry = { w: Word; keys: string[]; means: string };
let ENTRIES: Entry[] | null = null;
onMineChange(() => (ENTRIES = null));
const entries = () =>
  (ENTRIES ??= [...ALL_WORDS, ...KANBUN, ...MINE].map((w) => ({
    w,
    // 漢文は漢字と読みの両方で探せるようにする
    keys: [...w.word.split("・"), ...(w.yomi ? w.yomi.split(/[・／;]/) : [])].map((k) => norm(k.replace(/〜|…|（[^）]*）/g, ""))),
    means: plainMeans(w),
  })));

/** 読み・漢字・意味のどれかで探す。読みが近いものほど上に出す */
function search(q: string, book: BookId): Word[] {
  const s = norm(q);
  if (!s) return [];
  const scored: [number, Word][] = [];
  for (const { w, keys, means } of entries()) {
    let sc = -1;
    if (keys.some((k) => k === s)) sc = 0;
    else if (keys.some((k) => k.startsWith(s))) sc = 1;
    else if (keys.some((k) => k.includes(s))) sc = 2;
    else if (w.kanji.includes(q.trim())) sc = 2;
    else if (means.includes(s)) sc = 3;
    if (sc >= 0) scored.push([sc + (w.book === book ? 0 : 0.5) + (w.rel || w.extra ? 0.2 : 0), w]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].n - b[1].n).map((x) => x[1]);
}

/** トップ画面の「単語を調べる」 */
export default function WordSearch({ book }: { book: BookId }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  // 打った文字はすぐ欄に出し、結果の一覧はそのあとで出す（打つたびに引っかからないように）
  const dq = useDeferredValue(q);
  const mine = useMine();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mine は、自分の単語が変わった合図
  const hits = useMemo(() => search(dq, book), [dq, book, mine]);
  const { progress, setKnown, setWeak } = useProgress();

  return (
    <section className="grid gap-1.5">
      <div className="flex items-baseline justify-between px-0.5">
        <h2 className="text-[13px] font-bold text-muted">単語を調べる</h2>
        <Link prefetch href="/mine" className="-my-2 py-2 pl-3 text-[13px] font-bold text-ai">
          ＋ 自分で追加
        </Link>
      </div>
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(null);
          }}
          placeholder="読み・漢字・意味（例：あはれ、心、気の毒）"
          aria-label="単語を調べる"
          enterKeyHint="search"
          className="h-12 w-full rounded-xl border-[1.5px] border-line bg-surface pl-10 pr-3 text-[16px] text-ink outline-none placeholder:text-muted focus:border-ai"
        />
      </div>
      {q.trim() && (
        <div className="panel overflow-hidden">
          {hits.length === 0 && (
            <div className="grid gap-2 p-3.5">
              <p className="text-sm text-muted">見つかりませんでした</p>
              <Link href={`/mine?add=${encodeURIComponent(q.trim())}`} className="btn">
                「{q.trim()}」を自分の単語に追加
              </Link>
            </div>
          )}
          {hits.slice(0, MAX).map((w) => {
            const isOpen = open === w.n;
            const p = progress.get(w.n);
            const known = isKnown(p);
            const weak = !!p?.is_weak;
            return (
              <div key={w.n} className="border-t border-line first:border-t-0">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : w.n)}
                  aria-expanded={isOpen}
                  className="grid w-full gap-0.5 px-3.5 py-2.5 text-left hover:bg-surface-2"
                >
                  <span className="flex flex-wrap items-baseline gap-x-1.5">
                    <b className="font-word text-[17px] font-black">{w.word}</b>
                    <small className="text-xs text-muted">
                      {w.kanji && `［${w.kanji}］`}
                      {isKanbunLike(w) && w.yomi && `［${w.yomi}］`}
                      {isKanbunLike(w) ? `${w.pos} ${noLabel(w)}` : noLabel(w)}
                      {w.rel && `（${REL_LABEL[w.rel]}）`}
                    </small>
                    <span className="ml-auto flex items-center gap-1.5">
                      {(known || weak) && (
                        <span className={`rounded px-1.5 text-[11px] font-bold ${weak ? "bg-shu-soft text-shu" : "bg-take-soft text-take"}`}>
                          {weak ? "苦手" : "覚えた"}
                        </span>
                      )}
                      <span className="rounded bg-surface-2 px-1.5 text-[11px] text-muted">{BOOKS.find((b) => b.id === w.book)?.name}</span>
                    </span>
                  </span>
                  {!isOpen && (
                    <span className="truncate text-[13px] text-ink">
                      <ShortMean w={w} />
                    </span>
                  )}
                </button>
                {isOpen && (
                  <div className="grid gap-2 px-3.5 pb-3">
                    <ol className="grid gap-0.5 text-[14px] leading-relaxed text-ink">
                      {w.means.map((m, i) => (
                        <li key={i}>
                          {w.means.length > 1 && <span className="mr-1 text-muted">{CIRC[i]}</span>}
                          <MeanText m={m} />
                        </li>
                      ))}
                    </ol>
                    {(w.exs ?? (w.ex ? [w.ex] : [])).map((e, k) => (
                <KanbunExample key={k} ex={e} label={w.exs ? CIRC[k] : undefined} />
              ))}
                    <TipBox w={w} note />
                    {w.book === "mine" && (
                      <Link href={`/mine?edit=${w.n}`} className="justify-self-start py-1 text-[13px] font-bold text-ai">
                        この語を直す
                      </Link>
                    )}
                    {/* 学習記録をその場で変える */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setKnown(w.n, !known)}
                        aria-pressed={known}
                        className={`btn min-h-[44px] text-sm ${known ? "border-take bg-take-soft text-take" : ""}`}
                      >
                        {known ? "✓ 覚えた（外す）" : "覚えたにする"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeak(w.n, !weak)}
                        aria-pressed={weak}
                        className={`btn min-h-[44px] text-sm ${weak ? "border-shu bg-shu-soft text-shu" : ""}`}
                      >
                        {weak ? "✓ 苦手（外す）" : "苦手リストに追加"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {hits.length > MAX && <p className="border-t border-line px-3.5 py-2 text-xs text-muted">ほか {hits.length - MAX} 件。言葉を足して絞り込んでください</p>}
        </div>
      )}
    </section>
  );
}
