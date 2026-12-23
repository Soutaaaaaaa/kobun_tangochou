"use client";

import { useCallback, useRef, useState } from "react";

/**
 * 意味をタイプする入力欄の、iPhone 向けの扱い（タイムアタックと百鬼夜行で使う）。
 *
 * iPhone では、変換中（下線つき）の文字をプログラムから消しても、キーボードはそれを知らず、
 * 次に打ったときに前の文字ごと入れ直してくる。編集操作で消す・フォーカスを外して戻す・欄を作り直す、
 * のどれでも直らなかった。そこで【変換中は欄に触らない】と決めて、次のようにする。
 * - キーボードの「確定」（または変換候補を選んだとき）で変換が終わったら、合っていればそのまま答えたことにする。
 *   合っていなければ何もしない（文の途中で候補を選んだだけかもしれないので）。Enter か「答える」で答える
 * - 変換中の「答える」ボタンは答えず、「確定」を押すように知らせる
 * - キーボードを閉じるときだけは変換中でも終わらせてよい。欄を新しいもの（key）に替えて、前の文字を残さない
 */
export function useAnswerInput({ test, answer }: { /** 答えとして合っているか */ test: (text: string) => boolean; answer: (text: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [key, setKey] = useState(0);
  const [composing, setComposing] = useState(false);
  const busy = useRef(false);
  const latest = useRef({ test, answer });
  latest.current = { test, answer };
  /** 答えた直後に、確定された同じ文字が遅れて入ってきたら消すため */
  const sent = useRef<{ text: string; until: number } | null>(null);
  const compose = (on: boolean) => {
    busy.current = on;
    setComposing(on);
  };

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
    setValue("");
    sent.current = text ? { text, until: Date.now() + 400 } : null;
    focus();
    latest.current.answer(text);
    return true;
  }, [focus]);

  /** 欄を空にして、キーボードを閉じる */
  const close = useCallback(() => {
    ref.current?.blur();
    compose(false);
    sent.current = null;
    setValue("");
    setKey((k) => k + 1);
  }, []);

  const bind = {
    ref,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      const s = sent.current;
      if (s && v && !busy.current && Date.now() < s.until && s.text.startsWith(v)) {
        e.target.value = "";
        return setValue("");
      }
      if (v) sent.current = null;
      setValue(v);
    },
    onCompositionStart: () => compose(true),
    onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => {
      const el = e.currentTarget;
      compose(false);
      // 確定した文字が欄に入りきってから見る。すぐ次を打ちはじめていたら触らない
      setTimeout(() => {
        if (el === ref.current && !busy.current && el.value && latest.current.test(el.value)) send();
      }, 0);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      send();
    },
  };
  return { ref, key, bind, composing, focus, send, close };
}
