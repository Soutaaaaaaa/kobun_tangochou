"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { judgeAnswer, normalize } from "@/lib/answer-match";
import { buzz } from "@/lib/settings";
import { CIRC, homographHint, splitMean, type Word } from "@/lib/words";

/** 1語の持ち時間（秒）・言えた・まちがえたときの増減。タイムアタックの「普通」と同じ */
const BASE = 30;
const PER_MEAN = 12;
const BONUS = 6;
const PENALTY = 3;
const limitOf = (w?: Word) => BASE + PER_MEAN * Math.max(0, (w?.means.length ?? 1) - 1);

type Turn = { turn: string; found: ReadonlySet<number>; left: number; full: number; missed: boolean };

/**
 * タイプで戦うときの、単語・残り時間・入力欄。
 * iPhone でキーボードが閉じないように、入力欄は戦いのあいだ作り直さず、フォーカスも外さない（タイムアタックと同じ対策）。
 */
export default function TypePanel({
  w, turn, live, shown, started, paperRef, onStart, onSolve, onFail, onNext,
}: {
  w?: Word;
  /** 札が変わるたびに変わる名前 */
  turn: string;
  /** 答えられるとき */
  live: boolean;
  /** 答えを見せているとき */
  shown: boolean;
  started: boolean;
  paperRef: React.RefObject<HTMLDivElement | null>;
  onStart: () => void;
  onSolve: () => void;
  onFail: () => void;
  /** 答えを見たあと。ok＝自分の答えが合っていたとき */
  onNext: (ok: boolean) => void;
}) {
  const fresh = (): Turn => ({ turn, found: new Set(), left: limitOf(w), full: limitOf(w), missed: false });
  const [st, setSt] = useState<Turn>(fresh);
  if (st.turn !== turn) setSt(fresh());
  const [input, setInput] = useState("");
  const [note, setNote] = useState<{ text: string; good: boolean; id: number } | null>(null);
  const el = useRef<HTMLInputElement>(null);
  // 確定された同じ文字が、答えた直後に遅れて入ってくるのを消すため
  const sent = useRef<{ text: string; until: number } | null>(null);

  const focus = () => {
    if (el.current && document.activeElement !== el.current) el.current.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!started) return;
    focus();
    const t = setTimeout(focus, 50);
    return () => clearTimeout(t);
  }, [started, turn, shown]);

  // 残り時間。アプリを閉じているあいだは進めない（1回に進むのは0.4秒まで）
  useEffect(() => {
    if (!live || !started) return;
    let last = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.4, (now - last) / 1000);
      last = now;
      setSt((x) => ({ ...x, left: Math.max(0, x.left - dt) }));
    }, 100);
    return () => clearInterval(t);
  }, [live, started, turn]);
  const out = live && started && st.turn === turn && st.left <= 0;
  useEffect(() => {
    if (out) onFail();
  }, [out, onFail]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1100);
    return () => clearTimeout(t);
  }, [note]);
  const say = (text: string, good: boolean) => setNote({ text, good, id: Date.now() });
  const submit = (text: string) => {
    if (!live || !w || !normalize(text)) return;
    const { fresh: hit, already, wrong } = judgeAnswer(text, w.means, st.found);
    if (!hit.length && already && !wrong.length) return say("もう答えた意味", false);
    const found = new Set([...st.found, ...hit]);
    const lost = wrong.length || !hit.length ? PENALTY : 0;
    if (found.size >= w.means.length) {
      setSt({ ...st, found });
      return onSolve();
    }
    const left = Math.max(0, st.left + BONUS * hit.length - lost);
    setSt({ ...st, found, left, full: Math.max(st.full, left), missed: st.missed || lost > 0 });
    if (hit.length) {
      buzz(15);
      say(`あと${w.means.length - found.size}つ`, true);
    } else {
      buzz(60);
      say(`ちがう　−${PENALTY}秒`, false);
      const e = el.current;
      e?.classList.remove("ta-wrong");
      void e?.offsetWidth;
      e?.classList.add("ta-wrong");
    }
  };
  /** button: 「答える」から。変換中の文字が残っていることがあるので、編集操作で消して変換も終わらせる */
  const answer = (button = false) => {
    const e = el.current;
    if (!e) return;
    const text = e.value;
    if (button) {
      try {
        e.setSelectionRange(0, text.length);
        document.execCommand("delete");
      } catch {}
    }
    e.value = "";
    setInput("");
    focus();
    submit(text);
    sent.current = { text, until: Date.now() + 400 };
    requestAnimationFrame(focus);
  };
  const hint = w && homographHint(w);

  return (
    <div className={`hy-type ${shown ? "hy-shown" : ""}`}>
      {!shown && w && (
        <>
          <div key={turn} ref={paperRef} className="hy-paper">
            <div>
              <b className="font-word">{w.word}</b>
              <small>
                {w.kanji && w.book !== "kanbun" && `${w.kanji}　`}
                {w.book === "kanbun" && w.yomi && `${w.yomi}　`}
                {w.pos}
                {hint && `　${hint}`}
              </small>
              {started && (
                <Keep className="hy-give" onTap={onFail}>
                  わからない
                </Keep>
              )}
            </div>
            <ol aria-label={`意味は${w.means.length}つ`}>
              {w.means.map((m, k) => {
                const ok = st.found.has(k);
                const { tag, text } = splitMean(m);
                return (
                  <li key={k} className={ok ? "hy-hitm" : ""}>
                    {CIRC[k]}
                    {ok ? text : tag ? `［${tag}］` : ""}
                  </li>
                );
              })}
            </ol>
          </div>
          <div className={`hy-time ${st.left <= 5 ? "hy-late" : ""}`} role="img" aria-label={`残り${Math.ceil(st.left)}秒`}>
            <i style={{ transform: `scaleX(${st.left / st.full})` }} />
          </div>
        </>
      )}
      <div className="hy-typein">
        <input
          ref={el}
          value={input}
          onChange={(e) => {
            const v = e.target.value;
            const js = sent.current;
            if (js && Date.now() < js.until && v && js.text.startsWith(v)) {
              e.target.value = "";
              return setInput("");
            }
            sent.current = null;
            setInput(v);
          }}
          onKeyDown={(e) => {
            if (shown || e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            answer();
          }}
          onBlur={(e) => {
            if (!started || e.relatedTarget) return;
            setTimeout(() => (document.activeElement === document.body || !document.activeElement) && focus(), 0);
          }}
          tabIndex={started ? 0 : -1}
          placeholder="意味をタイプ"
          aria-label="意味"
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
        />
        {!shown && (
          <Keep className="hy-ok" onTap={() => answer(true)}>
            答える
          </Keep>
        )}
        {note && !shown && (
          <span key={note.id} className={`hy-note ${note.good ? "hy-good" : ""}`} role="status">
            {note.text}
          </span>
        )}
        {!started && (
          <button
            className="hy-big hy-start"
            onClick={() => {
              // 指で押した流れの中でフォーカスしないと、iPhone ではキーボードが出ない
              focus();
              onStart();
            }}
          >
            はじめる<small>意味をタイプして攻撃</small>
          </button>
        )}
      </div>
      {shown && (
        <div className="hy-judge">
          {st.missed && (
            <Keep className="hy-ng" onTap={() => onNext(true)}>
              合っていた
            </Keep>
          )}
          <Keep className={st.missed ? "hy-ok" : "hy-one"} onTap={() => onNext(false)}>
            次へ
          </Keep>
        </div>
      )}
    </div>
  );
}

/** 押しても入力欄のフォーカスが外れない（キーボードが閉じない）ボタン */
function Keep({ onTap, className, children }: { onTap: () => void; className: string; children: React.ReactNode }) {
  const node = useRef<HTMLButtonElement | null>(null);
  // React の onTouchStart は preventDefault できないので、ここで直接止める
  const ref = useCallback((b: HTMLButtonElement | null) => {
    node.current?.removeEventListener("touchstart", stop);
    node.current = b;
    b?.addEventListener("touchstart", stop, { passive: false });
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      onMouseDown={(e) => e.preventDefault()}
      onTouchEnd={(e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        const r = e.currentTarget.getBoundingClientRect();
        if (t && t.clientX > r.left - 8 && t.clientX < r.right + 8 && t.clientY > r.top - 8 && t.clientY < r.bottom + 8) onTap();
      }}
      onClick={onTap}
    >
      {children}
    </button>
  );
}
const stop = (e: Event) => e.preventDefault();
