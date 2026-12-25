"use client";

import { useCallback, useMemo, useRef, useState } from "react";

/**
 * 意味をタイプする入力欄の、iPhone 向けの扱い（タイムアタックと百鬼夜行で使う）。
 *
 * iPhone では、変換中（下線つき）の文字をプログラムから消しても、キーボードはそれを知らず、
 * 次に打ったときに前の文字ごと入れ直してくる。編集操作で消す・フォーカスを外して戻す・欄を作り直す、
 * のどれでも直らなかった。そこで【変換中は欄に触らない】と決めて、次のようにする。
 * - キーボードの「確定」で変換を終えてから、Enter（送信）か「答える」で答える。確定しただけでは何も判定しない
 *   （合っているときだけ進むようにすると、答える前に、まちがいだとわかってしまう）
 * - 変換中の「答える」ボタンは答えず、「確定」を押すように知らせる
 * - 欄の文字は React に持たせない（value を渡さない）。持たせると、描き直すたびに React が欄へ書き戻すことがあり、
 *   それが「確定」の瞬間に重なると、確定した文字が二重に入る（あなた→あなたあなた）。
 *   使う側も、<input> を useMemo で囲み、残り時間などの描き直しが欄に届かないようにする
 * - キーボードを閉じるときだけは変換中でも終わらせてよい。欄を新しいもの（key）に替えて、前の文字を残さない
 */
export function useAnswerInput(answer: (text: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const [key, setKey] = useState(0);
  const [composing, setComposing] = useState(false);
  const busy = useRef(false);
  const latest = useRef(answer);
  latest.current = answer;
  /** 答えた直後に、確定された同じ文字が遅れて入ってきたら消すため */
  const sent = useRef<{ text: string; until: number } | null>(null);
  const compose = useCallback((on: boolean) => {
    busy.current = on;
    setComposing(on);
  }, []);

  const focus = useCallback(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, []);

  /** 今の文字で答えて、欄を空にする。変換中なら何もせず false */
  const send = useCallback(() => {
    const el = ref.current;
    if (!el || busy.current) return false;
    const text = el.value;
    el.value = "";
    sent.current = text ? { text, until: Date.now() + 400 } : null;
    focus();
    latest.current(text);
    return true;
  }, [focus]);

  /** 欄を空にして、キーボードを閉じる */
  const close = useCallback(() => {
    ref.current?.blur();
    compose(false);
    sent.current = null;
    setKey((k) => k + 1);
  }, [compose]);

  const bind = useMemo(() => ({
    ref,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      const s = sent.current;
      if (s && v && !busy.current && Date.now() < s.until && s.text.startsWith(v)) {
        e.target.value = "";
        return;
      }
      if (v) sent.current = null;
    },
    onCompositionStart: () => compose(true),
    onCompositionEnd: () => compose(false),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      send();
    },
  }), [compose, send]);
  return { ref, key, bind, composing, focus, send, close };
}
