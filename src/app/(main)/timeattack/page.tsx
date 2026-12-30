"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import { useProgress } from "@/components/ProgressProvider";
import { useAnswerInput } from "@/lib/answer-input";
import { echoes, HALF_NOTE, judgeAnswer, normalize, prepareMeans, saidReading, warmAnswerTables } from "@/lib/answer-match";
import { isKnown, isWeak, type WordProgress } from "@/lib/progress";
import { BOOKS } from "@/lib/books";
import { CLOUD_SYNCED, cloudMirror } from "@/lib/cloud-store";
import { buzz, useSettings } from "@/lib/settings";
import Leaderboard from "@/components/Leaderboard";
import { CHALLENGE_SIZES, challengeWords, fmtTime, tokyoDay, uniqueByWord, type ChallengeSize } from "@/lib/challenge";
import { createClient } from "@/lib/supabase/client";
import { CIRC, askTag, bookCats, catWords, formOf, headwords, homographHint, isBookId, saysOf, shuffle, splitMean, type BookId, type Word } from "@/lib/words";

/* ---------- 難易度 ---------- */
type Level = "easy" | "normal" | "hard" | "insane";
type LevelSpec = {
  label: string;
  /** 1 語の持ち時間（秒）＝ base + 意味の数が 1 つ増えるごとに perMean */
  base: number;
  perMean: number;
  /** 意味を 1 つ言えるたびに延びる秒数 */
  bonus: number;
  /** まちがえたときに減る秒数 */
  penalty: number;
  /** 漢字（ヒント）を見せるか */
  showKanji: boolean;
};
const LEVELS: Record<Level, LevelSpec> = {
  easy: { label: "簡単", base: 45, perMean: 15, bonus: 8, penalty: 2, showKanji: true },
  normal: { label: "普通", base: 30, perMean: 12, bonus: 6, penalty: 3, showKanji: true },
  hard: { label: "むずい", base: 20, perMean: 8, bonus: 4, penalty: 4, showKanji: false },
  insane: { label: "無理ゲー", base: 12, perMean: 5, bonus: 2, penalty: 5, showKanji: false },
};
const LEVEL_KEYS = Object.keys(LEVELS) as Level[];

const bestKey = (b: BookId, l: Level) => `kobun-ta-best:${b}:${l}`;
const readBest = (b: BookId, l: Level) => {
  try {
    return Number(localStorage.getItem(bestKey(b, l)) ?? 0) || 0;
  } catch {
    return 0;
  }
};
const writeBest = (b: BookId, l: Level, v: number) => {
  try {
    localStorage.setItem(bestKey(b, l), String(v));
    cloudMirror(bestKey(b, l), v);
  } catch {
    /* 保存できなくても遊べる */
  }
};

/** フリーの語数（0 = 無制限：爆発するまで） */
const FREE_SIZES = [0, ...CHALLENGE_SIZES] as const;
/** 語数を決めたフリーの自己ベスト（解除数が多い、同じなら速い） */
type SizedBest = { cleared: number; timeMs: number };
const sizedKey = (b: BookId, l: Level, n: number) => `kobun-ta-best:${b}:${l}:${n}`;
const readSized = (b: BookId, l: Level, n: number): SizedBest | null => {
  try {
    const v = JSON.parse(localStorage.getItem(sizedKey(b, l, n)) ?? "null");
    return v && typeof v.cleared === "number" && typeof v.timeMs === "number" ? v : null;
  } catch {
    return null;
  }
};
const writeSized = (b: BookId, l: Level, n: number, v: SizedBest) => {
  try {
    localStorage.setItem(sizedKey(b, l, n), JSON.stringify(v));
    cloudMirror(sizedKey(b, l, n), v);
  } catch {
    /* 保存できなくても遊べる */
  }
};
/**
 * 語数を決めたフリーで最近出した単語（番号）。まだ出していない単語から先に出し、
 * 範囲の単語を全部出し終わるまで同じ単語が出ないようにする（単語帳ごと）
 */
const seenKey = (b: BookId) => `kobun-ta-seen:${b}`;
const readSeen = (b: BookId): Set<number> => {
  try {
    const v = JSON.parse(localStorage.getItem(seenKey(b)) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "number") : []);
  } catch {
    return new Set();
  }
};
const writeSeen = (b: BookId, s: Set<number>) => {
  try {
    localStorage.setItem(seenKey(b), JSON.stringify([...s]));
  } catch {
    /* 保存できなくても遊べる */
  }
};
/** pool から n 語を選ぶ。まだ出していない単語を優先し、同じ読みの単語は 1 つだけ */
function pickFresh(b: BookId, pool: Word[], n: number): Word[] {
  const seen = readSeen(b);
  const fresh = uniqueByWord(shuffle(pool.filter((w) => !seen.has(w.n))));
  let picked = fresh.slice(0, n);
  if (picked.length < n) {
    // 出していない単語が足りない＝一巡した。足りない分は出したことのある単語から選び、記録をやり直す
    const words = new Set(picked.map((w) => w.word));
    const rest = uniqueByWord(shuffle(pool.filter((w) => seen.has(w.n) && !words.has(w.word))));
    picked = [...picked, ...rest.slice(0, n - picked.length)];
    writeSeen(b, new Set(picked.map((w) => w.n)));
  } else {
    picked.forEach((w) => seen.add(w.n));
    writeSeen(b, seen);
  }
  return picked;
}

const betterThan = (a: SizedBest, b: SizedBest | null) => !b || a.cleared > b.cleared || (a.cleared === b.cleared && a.timeMs < b.timeMs);

/** 出題する単語の絞り込み */
type Filter = "all" | "studied" | "known" | "weak";
const FILTERS: [Filter, string][] = [
  ["all", "すべて"],
  ["studied", "学習した単語"],
  ["known", "覚えた単語"],
  ["weak", "苦手な単語"],
];
const studied = (p?: WordProgress) => !!p && (!!p.last_studied_at || p.correct_count + p.wrong_count > 0 || p.is_weak);
const FILTER_FN: Record<Filter, (p?: WordProgress) => boolean> = { all: () => true, studied, known: isKnown, weak: isWeak };

/** タイムアタックに出せる語（意味があるもの。漢文の「読み」を問う語は除く） */
const playable = (w: Word) => saysOf(w).length > 0 && w.ask !== "yomi";

/* ---------- 爆弾 ---------- */
function Bomb({ frac, danger, exploded }: { frac: number; danger: boolean; exploded: boolean }) {
  // 導火線の長さ（残り時間の割合）。火花は導火線の先端に付く
  const L = 100;
  const f = Math.max(0, Math.min(1, frac));
  // 導火線：本体の口 (60,34) から右上へ曲がる
  const path = "M60 34 C 66 18, 80 12, 92 16 S 112 26, 116 10";
  return (
    <div className={`relative h-[104px] w-[118px] shrink-0 ${danger && !exploded ? "ta-shake" : ""}`} aria-hidden>
      <svg viewBox="0 0 130 140" className="h-full w-full overflow-visible">
        {!exploded && (
          <>
            <path d={path} fill="none" stroke="var(--line)" strokeWidth="4" strokeLinecap="round" />
            <path
              id="ta-fuse"
              d={path}
              pathLength={L}
              fill="none"
              stroke="var(--c3)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${f * L} ${L}`}
            />
          </>
        )}
        {/* 本体 */}
        <g className={exploded ? "ta-burst-hide" : ""}>
          <rect x="50" y="30" width="20" height="12" rx="3" fill="var(--ink)" />
          <circle cx="60" cy="86" r="46" fill="var(--ink)" />
          <circle cx="44" cy="70" r="11" fill="var(--surface)" opacity=".18" />
        </g>
      </svg>
      {/* 動き続ける点滅と火花は、爆弾の絵とは別の層にする（SVG の中で動かすと、iPhone では毎コマ描き直しになる） */}
      {danger && !exploded && (
        <div className="ta-pulse absolute inset-0">
          <svg viewBox="0 0 130 140" className="h-full w-full overflow-visible">
            <circle cx="60" cy="86" r="46" fill="var(--shu)" />
          </svg>
        </div>
      )}
      {!exploded && f > 0 && <Spark path={path} frac={f} />}
    </div>
  );
}

/** 爆弾の絵の倍率と、左のあき（130×140 の絵を 118×104 の枠の中央に置いたとき） */
const BOMB_K = 104 / 140;
const BOMB_X = (118 - 130 * BOMB_K) / 2;
/** 導火線の先端の火花。位置は最初に一度だけ測っておく（毎回測ると、時間が減るたびに重い） */
const SPOTS = 60;
function Spark({ path, frac }: { path: string; frac: number }) {
  const ref = useRef<SVGPathElement>(null);
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    const len = p.getTotalLength();
    setSpots(Array.from({ length: SPOTS + 1 }, (_, i) => p.getPointAtLength((len * i) / SPOTS)).map(({ x, y }) => ({ x, y })));
  }, [path]);
  const i = Math.min(SPOTS - 1, Math.floor(frac * SPOTS));
  const [from, to] = [spots[i], spots[i + 1]];
  const k = frac * SPOTS - i;
  const pt = from && to && { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
  return (
    <>
      <svg className="absolute h-0 w-0">
        <path ref={ref} d={path} fill="none" stroke="none" />
      </svg>
      {pt && (
        <div className="absolute left-0 top-0" style={{ transform: `translate(${BOMB_X + pt.x * BOMB_K}px, ${pt.y * BOMB_K}px)` }}>
          <div className="ta-spark absolute" style={{ width: 24 * BOMB_K, height: 24 * BOMB_K, left: -12 * BOMB_K, top: -12 * BOMB_K }}>
            <svg viewBox="-12 -12 24 24" className="block h-full w-full overflow-visible">
          <circle r="7" fill="var(--flame-2)" opacity=".55" />
          <circle r="4" fill="var(--flame-4)" />
          <path d="M0 -11 L1.5 -3 M8 -7 L2.5 -1.5 M-8 -6 L-2.5 -1.5 M10 2 L3 0.5 M-9 3 L-3 0.5" stroke="var(--flame-1)" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      )}
    </>
  );
}

function Explosion() {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center" aria-hidden>
      <div className="ta-flash absolute inset-0" />
      <svg viewBox="-100 -100 200 200" className="ta-boom h-[min(90vw,420px)] w-[min(90vw,420px)]">
        <polygon
          points="0,-95 18,-40 70,-70 40,-18 95,-10 42,12 78,62 20,38 8,92 -12,40 -60,78 -38,18 -92,14 -42,-12 -80,-58 -20,-38"
          fill="var(--flame-2)"
        />
        <polygon points="0,-60 12,-26 46,-44 26,-10 60,0 26,12 46,44 10,26 0,60 -12,26 -40,46 -24,10 -58,4 -26,-10 -48,-40 -12,-26" fill="var(--flame-4)" />
        <text y="10" textAnchor="middle" fontSize="30" fontWeight="900" fill="var(--flame-1)" className="font-word">
          ドカーン
        </text>
      </svg>
    </div>
  );
}

/* ---------- ゲーム ---------- */
type Phase = "setup" | "play" | "over";
/** まちがえた単語と、そのときにタイプした答え */
type Wrong = { word: Word; inputs: string[] };
type Result = {
  cleared: number;
  means: number;
  misses: number;
  lastWord?: Word;
  missed: string[];
  allClear: boolean;
  wrongs: Wrong[];
  /** 始めてから終わるまでの時間（ミリ秒） */
  timeMs: number;
};

function Game({
  words,
  level,
  onEnd,
  ordered = false,
}: {
  words: Word[];
  level: Level;
  onEnd: (r: Result) => void;
  /** true: words の順に出す（チャレンジ）。false: シャッフルする */
  ordered?: boolean;
}) {
  const L = LEVELS[level];
  const [queue] = useState(() => (ordered ? words : uniqueByWord(shuffle(words))));
  const startedAt = useRef(Date.now());
  const [idx, setIdx] = useState(0);
  const w = queue[idx];
  // 答えた瞬間に待たせないように、この語の意味を比べる準備を先にしておく
  useEffect(() => prepareMeans(saysOf(w)), [w]);
  const limitOf = useCallback((x: Word) => L.base + L.perMean * (saysOf(x).length - 1), [L]);

  const [found, setFound] = useState<Set<number>>(new Set());
  const [deadline, setDeadline] = useState(() => Date.now() + limitOf(queue[0]) * 1000);
  const [full, setFull] = useState(() => limitOf(queue[0]));
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<{ text: string; good: boolean; id: number } | null>(null);
  const [shake, setShake] = useState(0);
  const [exploded, setExploded] = useState(false);
  const stats = useRef({ cleared: 0, means: 0, misses: 0 });
  // 終わった（爆発・全部解除）かどうか。onEnd を 2 回呼ばないため
  const ended = useRef(false);
  const endTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(endTimer.current), []);
  const wrongs = useRef(new Map<number, Wrong>());
  // 入力欄（iPhone の変換中の文字の扱いは answer-input.ts）
  const { ref: inputRef, bind, composing, focus: keepFocus, send } = useAnswerInput((text) => submit(text));

  const btnRef = useRef<HTMLButtonElement>(null);
  // iPhone はボタンに指が触れた瞬間に入力欄のフォーカスを外す（キーボードが閉じる）。
  // React の onTouchStart は preventDefault できないので、ここで直接止める
  useEffect(() => {
    const b = btnRef.current;
    if (!b) return;
    const stop = (e: TouchEvent) => e.preventDefault();
    b.addEventListener("touchstart", stop, { passive: false });
    return () => b.removeEventListener("touchstart", stop);
  }, []);
  const answer = () => {
    if (!send()) flash("「確定」を押してから答えてください", true);
    keepFocus();
    // 画面の書き換えのあとにも、念のためもう一度
    requestAnimationFrame(keepFocus);
  };

  // 残り時間などで描き直しても、欄には届かないようにする（answer-input.ts を参照）
  const box = useMemo(
    () => (
      <input
        {...bind}
        className="input"
        onBlur={(e) => {
          // 答えている途中（爆発前）は、ほかの入力・ボタンに移ったのでなければフォーカスを入力欄に戻す
          if (exploded || e.relatedTarget) return;
          keepFocus();
          setTimeout(() => (document.activeElement === document.body || !document.activeElement) && keepFocus(), 0);
        }}
        placeholder="意味をタイプ"
        aria-label="意味"
        autoFocus
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        readOnly={exploded}
      />
    ),
    [bind, exploded, keepFocus],
  );

  // 答えたあと・次の単語に進んだあとも、カーソルを答える欄に置いたままにする
  useEffect(() => {
    if (exploded) return;
    keepFocus();
    // 画面の書き換えが終わったあとにもう一度（次の単語に切り替わったとき）
    const t = setTimeout(keepFocus, 50);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, found, shake, exploded]);

  // まちがえたときは入力欄を揺らす（作り直さずにアニメーションだけやり直す）
  useEffect(() => {
    const el = inputRef.current;
    if (!shake || !el) return;
    el.classList.remove("ta-wrong");
    void el.offsetWidth;
    el.classList.add("ta-wrong");
  }, [shake]);

  const remain = Math.max(0, (deadline - now) / 1000);

  // 時計。出すのは0.1秒きざみなので、描き直しも0.1秒ごとと、時間切れのときだけにする
  useEffect(() => {
    if (exploded) return;
    let raf = 0;
    let shown = Date.now();
    setNow(shown);
    const tick = () => {
      const t = Date.now();
      if (t - shown >= 100 || t >= deadline) setNow((shown = t));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [exploded, deadline]);

  const explode = useCallback(() => {
    if (exploded || ended.current) return;
    ended.current = true;
    setExploded(true);
    buzz([80, 40, 200]);
    const missed = saysOf(w).filter((_, i) => !found.has(i));
    const timeMs = Date.now() - startedAt.current;
    endTimer.current = setTimeout(() => onEnd({ ...stats.current, lastWord: w, missed, allClear: false, wrongs: [...wrongs.current.values()], timeMs }), 1400);
  }, [exploded, w, found, onEnd]);

  useEffect(() => {
    if (!exploded && remain <= 0) explode();
  }, [remain, exploded, explode]);

  const flash = (text: string, good: boolean) => setToast({ text, good, id: Date.now() });

  const next = () => {
    stats.current.cleared++;
    if (idx + 1 >= queue.length) {
      if (ended.current) return;
      ended.current = true;
      setExploded(true);
      onEnd({ ...stats.current, missed: [], allClear: true, wrongs: [...wrongs.current.values()], timeMs: Date.now() - startedAt.current });
      return;
    }
    const nw = queue[idx + 1];
    setIdx(idx + 1);
    setFound(new Set());
    const t = limitOf(nw);
    setFull(t);
    setDeadline(Date.now() + t * 1000);
  };

  const miss = (text: string) => {
    stats.current.misses++;
    const rec = wrongs.current.get(w.n) ?? { word: w, inputs: [] };
    rec.inputs.push(text);
    wrongs.current.set(w.n, rec);
    setDeadline((d) => d - L.penalty * 1000);
    setShake((s) => s + 1);
    buzz(60);
  };

  const submit = (input: string) => {
    // 記号だけ（「、」など）は答えとして数えない
    if (exploded || ended.current || !normalize(input)) return;
    if (echoes(input, w)) return flash("見出しの語と同じです。意味で答えてください", false);
    const { fresh, already, wrong, half } = judgeAnswer(input, saysOf(w), found);
    if (!fresh.length) {
      if ((already || half) && !wrong.length) {
        flash(half ? `${HALF_NOTE[half]}と正解です` : "もう答えた意味です", false);
        return;
      }
      if (saidReading(input, w)) return flash("読みでなく、意味で答えてください", false);
      miss(input.trim());
      flash(`ちがう！ −${L.penalty}秒`, false);
      return;
    }
    // まとめて答えたうち、当たらなかったものがあればミス（当てずっぽうを混ぜられないように）
    if (wrong.length) miss(wrong.join("、"));
    const nf = new Set(found);
    fresh.forEach((i) => nf.add(i));
    stats.current.means += fresh.length;
    setFound(nf);
    if (nf.size >= saysOf(w).length) {
      flash("解除成功！", true);
      next();
      return;
    }
    const add = L.bonus * fresh.length;
    setDeadline((d) => d + add * 1000);
    setFull((f) => Math.max(f, remain + add));
    flash(wrong.length ? `正解！ ＋${add}秒（ちがう答え −${L.penalty}秒）` : hideCount ? `正解！ まだある　＋${add}秒` : `正解！ ＋${add}秒`, true);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1100);
    return () => clearTimeout(t);
  }, [toast]);

  const [{ showForms, hideCount }] = useSettings();
  // 爆発したあとは答えを見せるので、かくさない
  const veil = hideCount && !exploded;
  const hint = homographHint(w);
  const showKanji = L.showKanji && w.kanji && w.book !== "kanbun";

  return (
    <div className={exploded ? "ta-screen-shake" : ""}>
      {exploded && remain <= 0 && <Explosion />}
      <div className="flex items-center justify-between px-0.5 text-[13px] text-muted">
        <span>
          {LEVELS[level].label}・<b className="text-ink tabular-nums">{stats.current.cleared}</b>
          {ordered && <span className="tabular-nums"> / {queue.length}</span>} 語解除
        </span>
        <span className="tabular-nums">ミス {stats.current.misses}</span>
      </div>

      <section className="panel mt-2 grid gap-3 p-4">
        <div className="flex items-center justify-center gap-3">
          <Bomb frac={remain / full} danger={remain <= 5} exploded={exploded && remain <= 0} />
          <div className={`font-word text-[44px] font-black tabular-nums leading-none ${remain <= 5 ? "text-shu" : ""}`} aria-live="off">
            {/* 持ち時間は意味の数で変わるので、かくす設定では残り10秒から出す */}
            {veil && remain > 10 ? "？" : remain.toFixed(1)}
            <small className="ml-1 font-body text-sm font-medium text-muted">秒</small>
          </div>
        </div>

        <div className="grid justify-items-center gap-0.5 text-center">
          <span className="text-xs text-muted">
            {askTag(w)}
            {hint && <span className="ml-1.5 rounded bg-surface-2 px-1.5 font-bold">{hint}</span>}
          </span>
          <b className="font-word text-[34px] font-black leading-tight">{w.word}</b>
          {showKanji && <span className="text-sm text-muted">{w.kanji}</span>}
          {w.book === "kanbun" && L.showKanji && w.yomi && <span className="text-sm text-muted">{w.yomi}</span>}
        </div>
        <div className="relative grid grid-cols-[1fr_auto] gap-2">
          {/*
            form の送信は使わない（iPhone では送信のたびにキーボードが閉じることがある）。
            Enter とボタンで直接答え、入力欄からフォーカスを外さない
          */}
          {box}
          {/* ボタンを押してもキーボード（入力欄のフォーカス）が閉じないようにする */}
          <button
            ref={btnRef}
            type="button"
            className="btn btn-primary px-4"
            disabled={exploded}
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => e.preventDefault()}
            onTouchEnd={(e) => {
              // タップではクリックを起こさずにここで答える（フォーカスが移らない）
              e.preventDefault();
              // 指がボタンの外へずれてから離したときは答えない
              const t = e.changedTouches[0];
              const r = e.currentTarget.getBoundingClientRect();
              if (t && (t.clientX < r.left - 8 || t.clientX > r.right + 8 || t.clientY < r.top - 8 || t.clientY > r.bottom + 8)) return;
              answer();
            }}
            onClick={answer}
          >
            {composing ? "確定が先" : "答える"}
          </button>
          {toast && (
            <span
              key={toast.id}
              className={`ta-toast pointer-events-none absolute -top-8 left-1/2 rounded-full px-3 py-1 text-sm font-bold ${
                toast.good ? "bg-take text-surface" : "bg-shu text-surface"
              }`}
            >
              {toast.text}
            </span>
          )}
        </div>
        <p className="-mt-1 rounded-lg bg-ai-soft px-3 py-1.5 text-center text-xs text-ai">
          「、」や「,」でつなぐと、いくつかの意味を<b>まとめて</b>答えられます（例：<b>かわいい、気の毒</b>）。反語は「<b>いや〜ない</b>」や「<b>〜ない</b>」だけでもOK
        </p>
        <p className="text-center text-[13px] text-muted">
          {veil ? "意味の数はかくしています。" : <>意味は <b className="text-ink">{saysOf(w).length}</b> つ。</>}すべて答えると解除！
        </p>
        <ol className="grid gap-1.5">
          {saysOf(w).map((m, i) => {
            const ok = found.has(i);
            const lost = exploded && !ok;
            const { tag, text } = splitMean(m);
            if (veil && !ok && !(showForms && formOf(m))) return null;
            return (
              <li
                key={i}
                className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                  ok ? "border-take bg-take-soft" : lost ? "border-shu bg-shu-soft" : "border-dashed border-line bg-surface-2"
                }`}
              >
                {!veil && <span className="font-bold text-muted">{CIRC[i] ?? i + 1}</span>}
                {ok || lost ? (
                  <span>
                    {tag && <span className="mr-1 text-xs text-muted">[{tag}]</span>}
                    {text}
                  </span>
                ) : (
                  <span className="text-muted">{(showForms && formOf(m)) || "？？？"}</span>
                )}
              </li>
            );
          })}
        </ol>

        <p className="text-center text-xs text-muted">
          1 つ言えるたびに ＋{L.bonus}秒・まちがえると −{L.penalty}秒
        </p>
        <button type="button" className="justify-self-center text-[13px] font-bold text-muted" onClick={() => setDeadline(Date.now())} disabled={exploded}>
          降参する
        </button>
      </section>
    </div>
  );
}

/* ---------- 画面 ---------- */
export default function TimeAttackPage() {
  const [{ currentBook }] = useSettings();
  const { setWeak, progress } = useProgress();
  const [book, setBook] = useState<BookId>("kobun400");
  const [level, setLevel] = useState<Level>("normal");
  const [cats, setCats] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [phase, setPhase] = useState<Phase>("setup");
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [round, setRound] = useState(0);
  // チャレンジ（その日みんな同じ単語・リーダーボードつき）
  const [mode, setMode] = useState<"free" | "challenge">("free");
  const [size, setSize] = useState<ChallengeSize>(20);
  const [challenge, setChallenge] = useState<Word[]>([]);
  const [freeSize, setFreeSize] = useState<number>(0);
  const [freeWords, setFreeWords] = useState<Word[]>([]);
  const [sizedBest, setSizedBest] = useState<SizedBest | null>(null);
  const [sent, setSent] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [boardReload, setBoardReload] = useState(0);
  /** 結果を送るたびに増やす番号。どの回の返事かを見分ける */
  const sendSeq = useRef(0);

  // 答えの判定に使う表を、設定の画面を見ているあいだに作っておく（開いた瞬間に作ると画面が止まる）
  useEffect(() => {
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
    const cic = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => warmAnswerTables());
    return () => cic(id);
  }, []);

  useEffect(() => {
    if (isBookId(currentBook) && currentBook !== "mine") setBook(currentBook);
  }, [currentBook]);
  // ほかの端末の自己ベストを読み込んだら（cloud-store）読み直す
  const [synced, setSynced] = useState(0);
  useEffect(() => {
    const on = () => setSynced((n) => n + 1);
    window.addEventListener(CLOUD_SYNCED, on);
    return () => window.removeEventListener(CLOUD_SYNCED, on);
  }, []);
  useEffect(() => setBest(readBest(book, level)), [book, level, synced]);
  useEffect(() => setSizedBest(freeSize ? readSized(book, level, freeSize) : null), [book, level, freeSize, synced]);

  const CATS = bookCats(book);
  const pool = useMemo(() => {
    const picked = CATS.filter((c) => cats.has(c.id));
    const ws = picked.length ? picked.flatMap((c) => catWords(c)) : headwords(book);
    return ws.filter((w) => playable(w) && FILTER_FN[filter](progress.get(w.n)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, cats, filter, progress]);

  /** チャレンジに出せる語（範囲・絞り込みは使わない。全員同じにするため） */
  const challengePool = useMemo(() => headwords(book).filter(playable), [book]);
  const challengeSize = Math.min(size, challengePool.length);
  /** 語数を決めたフリーで実際に出る語数（対象が少なければその数） */
  const freeCount = freeSize ? Math.min(freeSize, pool.length) : 0;

  // チャレンジを始めたときにサーバーで発行される記録の id（結果はこれに対して送る）
  const run = useRef<Promise<string | null> | null>(null);

  const start = () => {
    // 出題する語がない（結果画面の「もう一度」で、絞り込みの対象が 0 語になったときなど）は最初の画面に戻す
    if (mode === "free" ? !pool.length : !challengePool.length) {
      setResult(null);
      setPhase("setup");
      return;
    }
    if (mode === "challenge")
      run.current = Promise.resolve(
        createClient().rpc("start_ta_run", { p_book: book, p_size: size, p_level: level }),
      ).then(
        ({ data, error }) => (error ? null : (data as string)),
        () => null,
      );
    setResult(null);
    setNewBest(false);
    sendSeq.current++; // 前の回の記録がまだ送り終わっていなくても、その結果はこの回の表示に使わない
    setSent("idle");
    if (mode === "challenge") setChallenge(challengeWords(challengePool, tokyoDay(), book, size, level));
    else if (freeSize) setFreeWords(pickFresh(book, pool, freeSize));
    setRound((r) => r + 1);
    setPhase("play");
    window.scrollTo({ top: 0 });
  };

  const end = useCallback(
    (r: Result) => {
      setResult(r);
      setPhase("over");
      if (mode === "challenge") {
        // 結果を送る（その日のいちばん良い記録だけがリーダーボードに残る）
        setSent("sending");
        const seq = ++sendSeq.current;
        const sb = createClient();
        const score = { p_cleared: r.cleared, p_time_ms: Math.round(r.timeMs), p_misses: r.misses };
        (run.current ?? Promise.resolve(null))
          .then((id) =>
            id
              ? sb.rpc("finish_ta_run", { p_run: id, ...score })
              : // サーバーがまだ古いとき（始めた記録の仕組みがない）
                sb.rpc("submit_ta_score", { p_book: book, p_size: size, p_level: level, ...score }),
          )
          .then(
            ({ error }) => {
              // 送っているあいだに次の回を始めていたら、記録できたかどうかは出さない（リーダーボードは読み直す）
              if (seq === sendSeq.current) setSent(error ? "error" : "done");
              setBoardReload((x) => x + 1);
            },
            () => {
              if (seq === sendSeq.current) setSent("error");
            },
          );
        run.current = null;
        return;
      }
      if (freeSize) {
        // 対象の語が指定の語数より少ないときは、ほかの記録と比べられないので残さない
        if (freeWords.length < freeSize) return;
        const rec = { cleared: r.cleared, timeMs: Math.round(r.timeMs) };
        if (betterThan(rec, readSized(book, level, freeSize))) {
          writeSized(book, level, freeSize, rec);
          setSizedBest(rec);
          setNewBest(true);
        }
        return;
      }
      const b = readBest(book, level);
      if (r.cleared > b) {
        writeBest(book, level, r.cleared);
        setBest(r.cleared);
        setNewBest(true);
      }
    },
    [book, level, mode, size, freeSize, freeWords],
  );

  return (
    <>
      <AppBar title="タイムアタック" back="/" compact />
      <Page>
        {phase === "play" &&
          (mode === "challenge" ? (
            <Game key={round} words={challenge} level={level} onEnd={end} ordered />
          ) : freeSize ? (
            <Game key={round} words={freeWords} level={level} onEnd={end} ordered />
          ) : (
            <Game key={round} words={pool} level={level} onEnd={end} />
          ))}

        {phase === "over" && result && (
          <section className="panel grid gap-3 p-4 text-center">
            <h2 className="font-word text-2xl font-black">{result.allClear ? "全問解除！" : "爆発…"}</h2>
            <div className="font-word text-[44px] font-black leading-none tabular-nums">
              {result.cleared}
              {mode === "challenge" && <span className="text-2xl text-muted"> / {challenge.length}</span>}
              {mode === "free" && freeSize > 0 && <span className="text-2xl text-muted"> / {freeWords.length}</span>}
              <small className="ml-1 font-body text-sm font-medium text-muted">語 解除</small>
            </div>
            {mode === "challenge" ? (
              <p className="text-[13px] text-muted">
                今日のチャレンジ（{BOOKS.find((b) => b.id === book)?.name}・{challenge.length}語・{LEVELS[level].label}）・タイム{" "}
                <b className="text-ink tabular-nums">{fmtTime(result.timeMs)}</b>
                <br />
                {sent === "sending"
                  ? "記録を送っています…"
                  : sent === "done"
                    ? "リーダーボードに記録しました"
                    : sent === "error"
                      ? "記録を送れませんでした（通信を確かめてください）"
                      : ""}
              </p>
            ) : freeSize ? (
              <p className="text-[13px] text-muted">
                {freeWords.length}語・{LEVELS[level].label}・タイム <b className="text-ink tabular-nums">{fmtTime(result.timeMs)}</b>
                <br />
                {newBest ? (
                  <b className="text-take">自己ベスト更新！</b>
                ) : sizedBest ? (
                  <>
                    自己ベスト {sizedBest.cleared}/{freeSize} 語・{fmtTime(sizedBest.timeMs)}
                  </>
                ) : null}
              </p>
            ) : newBest ? (
              <p className="text-sm font-bold text-take">自己ベスト更新！</p>
            ) : (
              <p className="text-[13px] text-muted">自己ベスト {best} 語（{BOOKS.find((b) => b.id === book)?.name}・{LEVELS[level].label}）</p>
            )}
            <p className="text-[13px] tabular-nums text-muted">
              言えた意味 {result.means}・ミス {result.misses}
            </p>
            {result.lastWord && (
              <div className="grid gap-1.5 rounded-xl bg-surface-2 p-3 text-left">
                <span className="text-xs text-muted">爆発した単語</span>
                <b className="font-word text-xl font-black">
                  {result.lastWord.word}
                  {result.lastWord.kanji && result.lastWord.book !== "kanbun" && (
                    <small className="ml-1.5 font-body text-sm font-medium text-muted">{result.lastWord.kanji}</small>
                  )}
                </b>
                <ol className="grid gap-0.5 text-sm">
                  {result.lastWord.means.map((m, i) => (
                    <li key={i} className={result.missed.includes(m) ? "font-bold text-shu" : ""}>
                      {CIRC[i] ?? i + 1} {m}
                    </li>
                  ))}
                </ol>
                {(() => {
                  const ins = result.wrongs.find((x) => x.word.n === result.lastWord?.n)?.inputs;
                  return ins?.length ? (
                    <p className="text-xs text-muted">
                      あなたの答え：<span className="text-shu line-through decoration-1">{ins.join("、")}</span>
                    </p>
                  ) : null;
                })()}
                {!progress.get(result.lastWord.n)?.is_weak ? (
                  <button className="btn mt-1 min-h-[40px] text-sm" onClick={() => setWeak(result.lastWord!.n, true)}>
                    苦手リストに入れる
                  </button>
                ) : (
                  <p className="mt-1 text-xs text-muted">苦手リストに入っています</p>
                )}
              </div>
            )}
            {(() => {
              const list = result.wrongs.filter((x) => x.word.n !== result.lastWord?.n);
              if (!list.length) return null;
              const notWeak = list.filter((x) => !progress.get(x.word.n)?.is_weak);
              return (
                <div className="grid gap-2 text-left">
                  <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
                    <h3 className="text-sm font-bold">
                      まちがえた単語<small className="ml-1 font-normal tabular-nums text-muted">{list.length}語</small>
                    </h3>
                    {notWeak.length > 0 && (
                      <button className="text-[13px] font-bold text-ai" onClick={() => notWeak.forEach((x) => setWeak(x.word.n, true))}>
                        まとめて苦手リストへ
                      </button>
                    )}
                  </div>
                  <ul className="grid gap-1.5">
                    {list.map(({ word: x, inputs }) => {
                      const weak = !!progress.get(x.n)?.is_weak;
                      return (
                        <li key={x.n} className="grid gap-1 rounded-xl bg-surface-2 p-3">
                          <div className="flex items-baseline gap-2">
                            <b className="font-word text-lg font-black">{x.word}</b>
                            {x.kanji && x.book !== "kanbun" && <small className="text-sm text-muted">{x.kanji}</small>}
                            <button
                              className={`ml-auto shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                                weak ? "border-shu bg-shu-soft text-shu" : "border-line text-muted"
                              }`}
                              aria-pressed={weak}
                              onClick={() => setWeak(x.n, !weak)}
                            >
                              {weak ? "苦手リスト済" : "＋苦手"}
                            </button>
                          </div>
                          <ol className="grid gap-0.5 text-sm">
                            {x.means.map((m, i) => (
                              <li key={i}>
                                {CIRC[i] ?? i + 1} {m}
                              </li>
                            ))}
                          </ol>
                          <p className="text-xs text-muted">
                            あなたの答え：<span className="text-shu line-through decoration-1">{inputs.join("、")}</span>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })()}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => setPhase("setup")}>
                設定を変える
              </button>
              <button className="btn btn-primary" onClick={start}>
                もう一度
              </button>
            </div>
          </section>
        )}
        {phase === "over" && result && mode === "challenge" && (
          <Leaderboard book={book} size={size} level={level} levelLabel={LEVELS[level].label} reload={boardReload} />
        )}

        {phase === "setup" && (
          <>
            <section className="panel grid gap-2 p-4 text-[13px] leading-relaxed text-muted">
              <b className="font-word text-lg font-black text-ink">意味をタイプして爆弾を解除せよ</b>
              <p>
                単語が出たら、制限時間内に意味をタイプ。意味がいくつもある単語は、<b className="text-ink">すべて</b>答えないと解除できません。
                1 つ言えるたびに時間が延び、まちがえると時間が減ります。時間切れで爆発したらゲームオーバー。
              </p>
              <p>
                「、」や「,」（コンマ）でつなぐと、<b className="text-ink">いくつかの意味を一度にまとめて</b>答えられます。例：「かわいい、気の毒」
              </p>
              <p>単語帳の訳と言い方がちがっても、意味が似ていれば正解になります（判定の厳しさはどの難易度も同じ）。</p>
            </section>

            <section className="panel grid gap-4 p-4">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["free", "フリー", "範囲・語数を選んで自由に"],
                    ["challenge", "🏆 チャレンジ", "決まった語数をクリア・毎日ランキング"],
                  ] as const
                ).map(([k, l, d]) => (
                  <button key={k} className="seg-btn grid gap-0.5 rounded-xl px-2 py-2 text-center" aria-pressed={mode === k} onClick={() => setMode(k)}>
                    <span className="text-sm">{l}</span>
                    <small className="text-[11px] font-normal leading-snug text-muted">{d}</small>
                  </button>
                ))}
              </div>
              <div>
                <h3 className="mb-1.5 text-[13px] text-muted">単語帳</h3>
                <div className="flex flex-wrap gap-1.5">
                  {BOOKS.filter((b) => b.ready && isBookId(b.id) && b.id !== "mine").map((b) => (
                    <button
                      key={b.id}
                      className="seg-btn"
                      aria-pressed={book === b.id}
                      onClick={() => {
                        setBook(b.id as BookId);
                        setCats(new Set());
                      }}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              </div>
              {mode === "challenge" && (
                <div>
                  <h3 className="mb-1.5 text-[13px] text-muted">語数</h3>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CHALLENGE_SIZES.map((n) => (
                      <button key={n} className="seg-btn justify-center tabular-nums" aria-pressed={size === n} onClick={() => setSize(n)}>
                        {n}語
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted">
                    今日は全員に同じ単語が同じ順で出ます（日本時間の0時に入れ替わり）。{challengeSize}
                    語すべて解除できるか、解除した数とタイムで競います。
                  </p>
                </div>
              )}
              {mode === "free" && (
                <>
                  <div>
                    <h3 className="mb-1.5 text-[13px] text-muted">範囲（選ばなければ全部）</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {CATS.map((c) => (
                        <button
                          key={c.id}
                          className="seg-btn"
                          aria-pressed={cats.has(c.id)}
                          onClick={() =>
                            setCats((prev) => {
                              const n = new Set(prev);
                              if (n.has(c.id)) n.delete(c.id);
                              else n.add(c.id);
                              return n;
                            })
                          }
                        >
                          {c.extra ? "おまけ" : c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="mb-1.5 text-[13px] text-muted">出題する単語</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {FILTERS.map(([k, l]) => (
                        <button key={k} className="seg-btn" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                          {l}
                        </button>
                      ))}
                    </div>
                    {filter === "studied" && <p className="mt-1.5 text-xs text-muted">単語カード・クイズ・復習で一度でも出てきた単語</p>}
                  </div>
                  <div>
                    <h3 className="mb-1.5 text-[13px] text-muted">語数</h3>
                    <div className="grid grid-cols-5 gap-1.5">
                      {FREE_SIZES.map((n) => (
                        <button key={n} className="seg-btn justify-center whitespace-nowrap px-1 text-[13px] tabular-nums" aria-pressed={freeSize === n} onClick={() => setFreeSize(n)}>
                          {n ? `${n}語` : "無制限"}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {freeSize ? "決めた語数をすべて解除できるか、タイムに挑戦（範囲からランダムに出題）" : "爆発するまで出題し続けます"}
                    </p>
                  </div>
                </>
              )}
              <div>
                <h3 className="mb-1.5 text-[13px] text-muted">難易度</h3>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {LEVEL_KEYS.map((k) => {
                    const s = LEVELS[k];
                    return (
                      <button
                        key={k}
                        className={`seg-btn grid gap-0.5 rounded-xl px-2 py-2 text-center ${k === "insane" ? "ta-insane" : ""}`}
                        aria-pressed={level === k}
                        onClick={() => setLevel(k)}
                      >
                        <span className="text-sm">{s.label}</span>
                        <small className="text-[11px] font-normal leading-snug text-muted">
                          {s.base}秒〜・＋{s.bonus}／−{s.penalty}
                          <br />
                          {s.showKanji ? "漢字ヒントあり" : "漢字ヒントなし"}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
              {mode === "free" && (
                <p className="text-[13px] text-muted">
                  {pool.length ? `対象 ${pool.length} 語` : filter === "all" ? "対象の単語がありません" : "条件に合う単語がまだありません"}
                  {freeSize ? (
                    <>
                      {freeCount < freeSize && pool.length > 0 && `（${freeCount}語で出題）`}・自己ベスト{" "}
                      <b className="text-ink tabular-nums">{sizedBest ? `${sizedBest.cleared}/${freeSize} 語・${fmtTime(sizedBest.timeMs)}` : "—"}</b>
                    </>
                  ) : (
                    <>
                      ・自己ベスト <b className="text-ink tabular-nums">{best}</b> 語
                    </>
                  )}
                </p>
              )}
              <button
                className="btn btn-primary min-h-[52px] text-[15px]"
                disabled={mode === "free" ? !pool.length : !challengePool.length}
                onClick={start}
              >
                {mode === "challenge" ? `今日の${challengeSize}語チャレンジに挑戦` : "スタート"}
              </button>
            </section>
            {mode === "challenge" && <Leaderboard book={book} size={size} level={level} levelLabel={LEVELS[level].label} />}
          </>
        )}
      </Page>
    </>
  );
}
