"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAnswerInput } from "@/lib/answer-input";
import { hangoLeft, judgeAnswer, normalize } from "@/lib/answer-match";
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
 * 答えているあいだは、iPhone でキーボードが閉じないようにフォーカスを外さない。
 * 答えを見せるときはキーボードを閉じ、「次へ」を押したときにまた出す（指で押した流れの中でないと出せない）。
 * 使わないあいだ（はじめる前・答えを見せているとき）は、入力欄を画面に置かない。ボタンの下に重ねておくと、
 * iPhone がタップを文字の入力として横取りして、ボタンが反応しなくなる
 */
export default function TypePanel({
  w, turn, live, shown, started, paperRef, nextRef, onStart, onSolve, onFail, onNext, more,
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
  /** 札を払ったときなど、外から次へ進めるため */
  nextRef: React.Ref<(ok: boolean) => void>;
  onStart: () => void;
  onSolve: () => void;
  onFail: () => void;
  /** 答えを見たあと。ok＝自分の答えが合っていたとき */
  onNext: (ok: boolean) => boolean;
  /** この語を ok で終えたあと、まだ次の語があるか */
  more: (ok: boolean) => boolean;
}) {
  const fresh = (): Turn => ({ turn, found: new Set(), left: limitOf(w), full: limitOf(w), missed: false });
  const [st, setSt] = useState<Turn>(fresh);
  if (st.turn !== turn) setSt(fresh());
  const [note, setNote] = useState<{ text: string; good: boolean; id: number } | null>(null);
  const { ref: el, key, bind, composing, focus, send, close } = useAnswerInput((text) => submit(text));
  // キーボードを出しておくとき true。閉じている（答えを見せている・終わった）ときは、フォーカスを戻さない
  const open = useRef(false);
  const [away, setAway] = useState(true);
  /** 入力欄を出して、すぐにキーボードも出す。指で押した流れの中で終わらせるため、待たずに描く */
  const show = useCallback(
    (also?: () => void) => {
      open.current = true;
      flushSync(() => {
        setAway(false);
        also?.();
      });
      focus();
    },
    [focus],
  );
  // 入力欄が消える前にキーボードを閉じる（出たまま消すと、iPhone の画面の下半分が描かれなくなることがある）
  useLayoutEffect(
    () => () => {
      open.current = false;
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    },
    [],
  );

  useEffect(() => {
    if (!started || shown || away) return;
    open.current = true;
    focus();
    const t = setTimeout(focus, 50);
    return () => clearTimeout(t);
  }, [started, turn, shown, away, focus]);

  const shut = useCallback(() => {
    open.current = false;
    close();
    setAway(true);
  }, [close]);
  const fail = useCallback(() => {
    // 攻撃しているあいだに触れたときは、何もしない
    if (!live) return;
    // 打ってあった答えが合っていたかもしれないので、「合っていた」を選べるようにする
    if (normalize(el.current?.value ?? "")) setSt((x) => ({ ...x, missed: true }));
    shut();
    onFail();
  }, [live, el, shut, onFail]);
  const go = (ok: boolean) => {
    const again = more(ok);
    if (onNext(ok) && again) show();
  };
  useImperativeHandle(nextRef, () => go);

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
    if (out) fail();
  }, [out, fail]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1100);
    return () => clearTimeout(t);
  }, [note]);
  const say = (text: string, good: boolean) => setNote({ text, good, id: Date.now() });
  const submit = (text: string) => {
    if (!live || !w || !normalize(text)) return;
    const { fresh: hit, already, wrong } = judgeAnswer(text, w.means, st.found);
    if (!hit.length && already && !wrong.length) return say(hangoLeft(w.means, st.found) ? "もう答えた意味。反語は「反語」と打つ" : "もう答えた意味", false);
    const found = new Set([...st.found, ...hit]);
    const lost = wrong.length || !hit.length ? PENALTY : 0;
    if (found.size >= w.means.length) {
      setSt({ ...st, found });
      if (!more(true)) shut();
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
  const answer = () => {
    if (!send()) say("「確定」を押してから答えてください", true);
    requestAnimationFrame(() => open.current && focus());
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
                {/* 漢字や読みは意味のヒントになるので、全部言えてから出す（カードの表と同じ） */}
                {st.found.size >= w.means.length && (w.kanji || w.yomi) && `${w.kanji || w.yomi}　`}
                {w.pos}
                {hint && `　${hint}`}
              </small>
              {started && (
                <Keep className="hy-give" onTap={fail}>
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
                    {ok && (tag ? `［${tag}］${text}` : text)}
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
        {!away && <input
          key={key}
          {...bind}
          onBlur={(e) => {
            if (!open.current || e.relatedTarget) return;
            setTimeout(() => open.current && (document.activeElement === document.body || !document.activeElement) && focus(), 0);
          }}
          placeholder="意味をタイプ"
          aria-label="意味"
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
        />}
        {!shown && !away && (
          <Keep className={`hy-ok ${composing ? "hy-wait-ok" : ""}`} onTap={answer}>
            {composing ? "確定が先" : "答える"}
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
            onClick={() => show(onStart)}
          >
            はじめる<small>意味をタイプして攻撃</small>
          </button>
        )}
      </div>
      {shown && (
        <div className="hy-judge">
          {st.missed && (
            <button className="hy-ng" onClick={() => go(true)}>
              合っていた
            </button>
          )}
          <button className={st.missed ? "hy-ok" : "hy-one"} onClick={() => go(false)}>
            次へ
          </button>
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
