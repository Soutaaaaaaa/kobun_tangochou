"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAnswerInput } from "@/lib/answer-input";
import { echoes, HALF_NOTE, judgeAnswer, normalize, prepareMeans, saidReading } from "@/lib/answer-match";
import { buzz } from "@/lib/settings";
import { useSettings } from "@/lib/settings";
import { CIRC, askTag, formOf, homographHint, saysOf, splitMean, type Word } from "@/lib/words";
import { Keep } from "./parts";

/** 1語の持ち時間（秒）・言えた・まちがえたときの増減。タイムアタックの「普通」と同じ */
const BASE = 30;
const PER_MEAN = 12;
const BONUS = 6;
const PENALTY = 3;
const limitOf = (w: Word | undefined, rush: number) => (BASE + PER_MEAN * Math.max(0, (w ? saysOf(w).length : 1) - 1)) * rush;

type Turn = { turn: string; found: ReadonlySet<number>; left: number; full: number; missed: boolean };

/**
 * タイプで戦うときの、単語・残り時間・入力欄。
 * 答えているあいだは、iPhone でキーボードが閉じないようにフォーカスを外さない。
 * 答えを見せるときはキーボードを閉じ、「次へ」を押したときにまた出す（指で押した流れの中でないと出せない）。
 * 使わないあいだ（はじめる前・答えを見せているとき）は、入力欄を画面に置かない。ボタンの下に重ねておくと、
 * iPhone がタップを文字の入力として横取りして、ボタンが反応しなくなる
 */
export default function TypePanel({
  w, turn, live, shown, once, rush, hush, started, intro, paperRef, nextRef, onStart, onSolve, onFail, onNext, more,
}: {
  w?: Word;
  /** 札が変わるたびに変わる名前 */
  turn: string;
  /** 答えられるとき */
  live: boolean;
  /** 答えを見せているとき */
  shown: boolean;
  /** 一発勝負：1回まちがえたら、そこで終わり */
  once: boolean;
  /** 持ち時間を何倍に縮めるか（天狗のつむじ風・強敵） */
  rush: number;
  /** 狐に問われているあいだ。欄は残したまま、使えなくする */
  hush: boolean;
  started: boolean;
  /** はじめる前は語を見せず、ボタンをこの言葉にする（大嶽丸のとどめ） */
  intro?: React.ReactNode;
  paperRef: React.RefObject<HTMLDivElement | null>;
  /** 札を払ったときなど、外から次へ進めるため */
  nextRef: React.Ref<(ok: boolean) => void>;
  onStart: () => void;
  onSolve: () => void;
  /** late＝時間切れ */
  onFail: (late?: boolean) => void;
  /** 答えを見たあと。ok＝自分の答えが合っていたとき */
  onNext: (ok: boolean) => boolean;
  /** この語を ok で終えたあと、まだ次の語があるか */
  more: (ok: boolean) => boolean;
}) {
  const fresh = (): Turn => ({ turn, found: new Set(), left: limitOf(w, rush), full: limitOf(w, rush), missed: false });
  const [st, setSt] = useState<Turn>(fresh);
  if (st.turn !== turn) setSt(fresh());
  // 答えた瞬間に待たせないように、この語の意味を比べる準備を先にしておく
  useEffect(() => (w ? prepareMeans(saysOf(w)) : undefined), [w]);
  const [{ showForms, hideCount }] = useSettings();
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
  const fail = useCallback((late?: boolean) => {
    // 攻撃しているあいだに触れたときは、何もしない
    if (!live) return;
    // 打ってあった答えが合っていたかもしれないので、「合っていた」を選べるようにする
    if (normalize(el.current?.value ?? "")) setSt((x) => ({ ...x, missed: true }));
    shut();
    onFail(late === true);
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
    if (out) fail(true);
  }, [out, fail]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1100);
    return () => clearTimeout(t);
  }, [note]);
  const say = (text: string, good: boolean) => setNote({ text, good, id: Date.now() });
  const submit = (text: string) => {
    if (!live || !w || !normalize(text)) return;
    if (echoes(text, w)) return say("見出しと同じ。意味で答える", false);
    const { fresh: hit, already, wrong, half } = judgeAnswer(text, saysOf(w), st.found);
    if (!hit.length && !wrong.length && (already || half)) return say(half ? HALF_NOTE[half] : "もう答えた意味", false);
    if (!hit.length && saidReading(text, w)) return say("読みでなく、意味で答える", false);
    const found = new Set([...st.found, ...hit]);
    const lost = wrong.length || !hit.length ? PENALTY : 0;
    if (found.size >= saysOf(w).length) {
      setSt({ ...st, found });
      if (!more(true)) shut();
      return onSolve();
    }
    const left = Math.max(0, st.left + BONUS * hit.length - lost);
    setSt({ ...st, found, left, full: Math.max(st.full, left), missed: st.missed || lost > 0 });
    if (once && lost) {
      buzz(60);
      shut();
      return onFail();
    }
    if (hit.length) {
      buzz(15);
      say(hideCount ? "正解　まだある" : `あと${saysOf(w).length - found.size}つ`, true);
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
  // 残り時間などで描き直しても、欄には届かないようにする（answer-input.ts を参照）
  const box = useMemo(
    () => (
      <input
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
      />
    ),
    [key, bind, focus],
  );

  return (
    <div className={`hy-type ${shown ? "hy-shown" : ""} ${hush ? "hy-hush" : ""}`}>
      {!shown && w && (started || !intro) && (
        <>
          <div key={turn} ref={paperRef} className="hy-paper">
            <div>
              <b className="font-word">{w.word}</b>
              <small>
                {/* 漢字や読みは意味のヒントになるので、全部言えてから出す（カードの表と同じ） */}
                {st.found.size >= saysOf(w).length && (w.kanji || w.yomi) && `${w.kanji || w.yomi}　`}
                {st.found.size >= saysOf(w).length ? w.pos : askTag(w)}
                {hint && `　${hint}`}
              </small>
              {started && (
                <Keep className="hy-give" onTap={() => fail()}>
                  わからない
                </Keep>
              )}
            </div>
            <ol aria-label={hideCount ? "言えた意味" : `意味は${saysOf(w).length}つ`}>
              {saysOf(w).map((m, k) => {
                const ok = st.found.has(k);
                const { tag, text } = splitMean(m);
                // 番号や空きの札でも意味の数がわかるので、言えたもの（と、先に出す形）だけを並べる
                if (hideCount && !ok && !(showForms && formOf(m))) return null;
                return (
                  <li key={k} className={ok ? "hy-hitm" : ""}>
                    {!hideCount && CIRC[k]}
                    {ok ? (tag ? `［${tag}］${text}` : text) : showForms && formOf(m)}
                  </li>
                );
              })}
              {hideCount && st.found.size < saysOf(w).length && <li aria-hidden="true">？</li>}
            </ol>
          </div>
          <div className={`hy-time ${st.left <= 5 ? "hy-late" : ""}`} role="img" aria-label={hideCount && st.left > 10 ? "残り時間" : `残り${Math.ceil(st.left)}秒`}>
            <i style={{ transform: `scaleX(${st.left / st.full})` }} />
          </div>
        </>
      )}
      <div className="hy-typein">
        {!away && box}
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
            {intro ?? <>はじめる<small>意味をタイプして攻撃</small></>}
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
