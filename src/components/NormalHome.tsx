"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import { useProgress } from "@/components/ProgressProvider";
import GoalCard from "@/components/GoalCard";
import StreakCard from "@/components/StreakCard";
import WordSearch from "@/components/WordSearch";
import { ago, isKnown, type ProgressMap } from "@/lib/progress";
import { BOOKS } from "@/lib/books";
import { dueWords } from "@/lib/recall";
import { useMine } from "@/lib/mine-store";
import { REVIEW_SIZE, reviewPool } from "@/lib/review";
import { CLOUD_SYNCED } from "@/lib/cloud-store";
import { clearSession, listSessions } from "@/lib/session-store";
import { useSettings } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { bookCats, bookSections, catWords, headwords, sectionGroups, sectionWords, type BookId } from "@/lib/words";

/** ふつうの単語帳のトップ。百鬼夜行モードのときは「単語帳」（/words）から開く */
export default function NormalHome() {
  // 0 のあいだ（画面が動き出すまで）は、サーバーが作った画面とそろえるために「まだ無い」とみなす
  const mine = useMine();
  const { username, isAdmin, progress, recall, loading } = useProgress();
  const [paused, setPaused] = useState<ReturnType<typeof listSessions>>([]);
  const [{ resumeMode, currentBook: book, hyakki, includeRelated }, setSettings] = useSettings();
  useEffect(() => {
    // 中断が1つもないままなら、描き直さない
    const on = () => {
      const now = listSessions();
      setPaused((was) => (was.length || now.length ? now : was));
    };
    on();
    // ほかの端末の中断中の学習を読み込んだら（cloud-store）読み直す
    window.addEventListener(CLOUD_SYNCED, on);
    return () => window.removeEventListener(CLOUD_SYNCED, on);
  }, []);
  // 覚えた数・苦手の数は、選んでいる単語帳の見出し語で数える（関連語は数えない）
  // 単語帳ごとの覚えた数。数えるのは学習記録が変わったときだけ（表示のたびに全語を数え直すと重い）
  const knownCounts = useMemo(() => {
    const m = new Map<BookId, number>();
    for (const b of BOOKS) if (b.ready) m.set(b.id as BookId, headwords(b.id as BookId).filter((w) => isKnown(progress.get(w.n))).length);
    return m;
  }, [progress]);
  const knownOf = useCallback((b: BookId) => knownCounts.get(b) ?? 0, [knownCounts]);
  const { known, total, weak, lastStudied } = useMemo(
    () => ({
      known: knownOf(book),
      total: headwords(book).length,
      weak: headwords(book).filter((w) => progress.get(w.n)?.is_weak).length,
      lastStudied: [...progress.values()].reduce<string | null>(
        (acc, p) => (p.last_studied_at && (!acc || p.last_studied_at > acc) ? p.last_studied_at : acc),
        null,
      ),
    }),
    [knownOf, progress, book],
  );
  const due = useMemo(
    () => (recall && !loading ? dueWords(reviewPool(book, book === "kobun315" && includeRelated, progress), recall, dayKey()).length : null),
    [recall, loading, book, includeRelated, progress],
  );
  const bookName = BOOKS.find((b) => b.id === book)?.name ?? "";

  return (
    <>
      <AppBar
        title="古典学習帳"
        back={hyakki ? "/" : undefined}
        right={
          <div className="flex items-center gap-2 text-sm">
            {isAdmin && (
              <Link prefetch href="/admin" className="flex h-10 items-center rounded-lg bg-ai-soft px-3 text-sm font-bold text-ai">
                管理
              </Link>
            )}
            <Link prefetch
              href="/settings"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-muted"
              title="設定"
              aria-label="設定"
            >
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </Link>
            <Link prefetch
              href="/account"
              className="flex h-10 max-w-[10em] items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-bold"
              title="アカウント"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 4-6 8-6s8 2 8 6" strokeLinecap="round" />
              </svg>
              <span className="truncate">{username}</span>
            </Link>
          </div>
        }
      />
      <Page>
        <StreakCard />
        <GoalCard />
        <WordSearch book={book} />
        {paused.length > 0 && resumeMode !== "fresh" && (
          <section className="grid gap-1.5">
            <h2 className="section-label">中断中の学習</h2>
            <div className="panel overflow-hidden">
              {paused.map((s) => (
                <div key={s.key} className="flex items-center gap-2 border-t border-line px-3.5 py-2.5 first:border-t-0">
                  <Link prefetch href={s.href} className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate text-sm font-bold">{s.title}</span>
                    <span className="text-xs tabular-nums text-muted">
                      {s.kind === "cards" ? "単語カード" : "クイズ"}・{s.i} / {s.total}
                      {s.kind === "quiz" && `・正解 ${s.score}`}
                    </span>
                  </Link>
                  <Link prefetch href={s.href} className="btn min-h-[40px] px-3.5 py-2 text-sm">
                    続きから
                  </Link>
                  <button
                    aria-label="破棄"
                    title="破棄する"
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-xl leading-none text-muted"
                    onClick={() => {
                      clearSession(s.key);
                      setPaused(listSessions());
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="panel grid gap-4 p-4">
          <div className="flex items-center gap-4">
            <ProgressRing value={loading || !total ? 0 : known / total} />
            <div className="grid min-w-0 flex-1 gap-1">
              <span className="truncate text-xs font-bold text-muted">{bookName}</span>
              <div className="font-word text-[32px] font-black leading-none tabular-nums">
                {loading ? "–" : known}
                <small className="ml-1 font-body text-sm font-medium text-muted">/ {total} 語</small>
              </div>
              <span className="text-xs text-muted">
                覚えた語<span className="mx-1.5 text-line">|</span>最終学習 {ago(lastStudied)}
              </span>
            </div>
          </div>
          <Link prefetch href="/review" className="btn btn-primary min-h-[54px] justify-between rounded-2xl px-4 text-[15px]">
            <span className="flex items-center gap-2.5">
              <Icon.refresh />
              今日の復習
            </span>
            <span className="flex items-center gap-1 text-[13px] font-medium opacity-85">
              {book === "mine" ? Math.min(REVIEW_SIZE, total) : REVIEW_SIZE}問
              <Icon.chev />
            </span>
          </Link>
          <Link prefetch href="/recall" className="btn min-h-[54px] justify-between rounded-2xl px-4 text-[15px]">
            <span className="flex items-center gap-2.5">
              <Icon.clock />
              忘れかけ復習
            </span>
            <span className="flex items-center gap-1 text-[13px] font-medium text-muted">
              {due === null ? "" : due > 0 ? <b className="tabular-nums text-shu">今日 {due}語</b> : "今日の分はなし"}
              <Icon.chev />
            </span>
          </Link>
          <div className="home-tiles grid grid-cols-2 gap-2">
            <Tile href="/random" icon={<Icon.dice />} label="ランダム出題" sub="範囲を選んで" />
            <Tile href="/weak" icon={<Icon.flag />} label="苦手リスト" sub={loading ? "–" : `${weak}語`} tone="shu" />
            <Tile href="/mix" icon={<Icon.split />} label="見分けドリル" sub="似た語を2択で" />
            <Tile href="/grammar" icon={<Icon.pen />} label="助動詞・敬語" sub="例文で見分ける" />
            <Tile href="/timeattack" icon={<span aria-hidden className="text-lg leading-none">💣</span>} label="タイムアタック" sub="時間内に答える" />
            <Tile href="/calendar" icon={<Icon.cal />} label="カレンダー" sub="学習の記録" />
          </div>
        </section>

        {/* 単語帳（ready: false のものは工事中） */}
        <section className="grid gap-1.5">
          <h2 className="section-label">単語帳</h2>
          <div className="grid grid-cols-2 gap-2">
            {BOOKS.map((b) =>
              b.id === "mine" && (!mine || !headwords("mine").length) ? (
                <Link prefetch key={b.id} href="/mine" className="panel press grid content-between gap-2 border-dashed p-3 hover:bg-surface-2">
                  <span className="grid gap-0.5">
                    <b className="font-word text-[15px] font-black leading-tight">{b.name}</b>
                    <span className="text-[11px] text-muted">{b.sub}</span>
                  </span>
                  <span className="text-[13px] font-bold text-ai">＋ 単語・漢字を追加</span>
                </Link>
              ) : b.ready ? (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSettings({ currentBook: b.id as BookId });
                    document.getElementById("sections")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`panel press relative grid content-between gap-2 p-3 text-left ${
                    book === b.id ? "border-[1.5px] border-ai bg-ai-soft" : "hover:bg-surface-2"
                  }`}
                  aria-pressed={book === b.id}
                >
                  <span className="grid gap-0.5">
                    <b className="font-word text-[15px] font-black leading-tight">{b.name}</b>
                    <span className={`text-[11px] ${book === b.id ? "font-bold text-ai" : "text-muted"}`}>{book === b.id ? "● 学習中" : b.sub}</span>
                  </span>
                  <span className="grid gap-1">
                    <span className="text-[11px] tabular-nums text-muted">
                      <b className="text-sm text-ink">{loading ? "–" : knownOf(b.id as BookId)}</b>/{headwords(b.id as BookId).length} 語
                    </span>
                    <span className="meter h-[5px]">
                      <i style={{ width: `${(knownOf(b.id as BookId) / headwords(b.id as BookId).length) * 100}%` }} />
                    </span>
                  </span>
                </button>
              ) : (
                <div
                  key={b.id}
                  aria-disabled="true"
                  className="panel relative grid min-h-[128px] content-between gap-2 p-3 pb-4"
                >
                  <span className="grid gap-0.5 opacity-55">
                    <b className="font-word text-[15px] font-black leading-tight">{b.name}</b>
                    <span className="text-[11px] text-muted">{b.sub}</span>
                  </span>
                  <span className="kouji -mx-1 justify-self-center">工事中</span>
                  <span className="sr-only">（準備中のため、まだ使えません）</span>
                </div>
              ),
            )}
          </div>
        </section>

        <Sections book={book} name={bookName} progress={progress} />
      </Page>
    </>
  );
}

/** セクションの一覧。長いので、単語帳か学習記録が変わったときだけ描き直す */
const Sections = memo(function Sections({ book, name, progress }: { book: BookId; name: string; progress: ProgressMap }) {
  return (
    <>
      <h2 id="sections" className="scroll-mt-16 px-0.5 pt-2 font-word text-xl font-black">
        {name}
      </h2>
      {book === "mine" && (
        <Link prefetch href="/mine" className="btn">
          ＋ 単語・漢字を追加、直す
        </Link>
      )}
      {bookCats(book).map((c) => {
        const secs = bookSections(book).filter((s) => s.cat === c);
        const cw = catWords(c);
        return (
          <section key={c.id} className="grid gap-2" style={{ ["--cc" as string]: c.color }}>
            <div className="flex items-baseline gap-2.5 px-0.5 pt-1">
              <h2 className="chip-dot text-[17px] font-bold">
                {c.extra ? "おまけ（慣用句・言い換え）" : book === "kobun315" || book === "mine" ? "セクション" : c.name}
              </h2>
              <span className="text-[13px] tabular-nums text-muted">
                {!c.extra && `No.${c.from - (c.base ?? 0)}–${c.to - (c.base ?? 0)}　`}
                {cw.filter((w) => isKnown(progress.get(w.n))).length}/{cw.length}
              </span>
            </div>
            <div className="panel overflow-hidden">
              {secs.map((s) => {
                const ws = sectionWords(s);
                const k = ws.filter((w) => isKnown(progress.get(w.n))).length;
                return (
                  <Link prefetch
                    key={s.id}
                    href={`/section/${s.id}`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-line px-3.5 py-3 first:border-t-0 hover:bg-surface-2"
                  >
                    <span className="w-[2ch] text-center font-word text-xl font-black tabular-nums" style={{ color: c.color }}>
                      {s.num}
                    </span>
                    <span className="grid min-w-0 gap-1">
                      <span className="text-sm font-bold">
                        {s.extra ? "おまけ" : "セクション"} {s.num}
                        <small className="ml-1.5 font-normal tabular-nums text-muted">
                          {!s.extra && `No.${s.from - (c.base ?? 0)}–${s.to - (c.base ?? 0)}・`}
                          {ws.length}語
                        </small>
                      </span>
                      <span className="truncate text-xs text-muted">
                        {s.extra
                          ? sectionGroups(s).map((g) => g.title).join("／")
                          : `${ws.slice(0, 6).map((w) => w.word).join("・")}${ws.length > 6 ? "…" : ""}`}
                      </span>
                      <span className="meter h-[5px]">
                        <i style={{ width: `${(k / ws.length) * 100}%` }} />
                      </span>
                    </span>
                    <span className="text-right text-xs tabular-nums text-muted">
                      <b className="text-[15px] text-ink">{k}</b>/{ws.length}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
});

function ProgressRing({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.round(value * 100);
  return (
    <div className="relative h-[68px] w-[68px] shrink-0" role="img" aria-label={`達成率 ${pct}%`}>
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeOpacity=".6" strokeWidth="7" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="var(--take)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          style={{ transition: "stroke-dashoffset .6s ease" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">
        {pct}
        <small className="text-[9px] text-muted">%</small>
      </span>
    </div>
  );
}

function Tile({ href, icon, label, sub, tone = "ai" }: { href: string; icon: React.ReactNode; label: string; sub: string; tone?: "ai" | "shu" }) {
  return (
    <Link prefetch href={href} className="press flex min-h-[60px] items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2.5 hover:bg-surface-2">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone === "shu" ? "bg-shu-soft text-shu" : "bg-ai-soft text-ai"}`}
      >
        {icon}
      </span>
      <span className="grid min-w-0 leading-tight">
        <b className="whitespace-nowrap text-[13px] tracking-tight">{label}</b>
        <span className="truncate text-[11px] tabular-nums text-muted">{sub}</span>
      </span>
    </Link>
  );
}

const svg = (d: React.ReactNode, cls = "h-5 w-5") => {
  const C = () => (
    <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {d}
    </svg>
  );
  return C;
};
const Icon = {
  clock: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>,
  ),
  split: svg(<path d="M8 4v16M16 4v16M3 9l5-5M21 9l-5-5" />),
  pen: svg(<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />),
  refresh: svg(
    <>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </>,
  ),
  chev: svg(<path d="M9 18l6-6-6-6" />, "h-4 w-4"),
  dice: svg(
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
    </>,
  ),
  flag: svg(
    <>
      <path d="M4 22V4" />
      <path d="M4 4h12l-2 4 2 4H4" />
    </>,
  ),
  cal: svg(
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>,
  ),
};
