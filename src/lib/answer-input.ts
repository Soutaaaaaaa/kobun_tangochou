"use client";

import { useCallback, useRef, useState } from "react";

/**
 * 意味をタイプする入力欄の、iPhone 向けの扱い（タイムアタックと百鬼夜行で使う）。
 *
 * 変換中（下線つき）のまま「答える」を押すと、欄を空にしてもキーボード側に文字が残っていて、
 * あとから（次に打ったときにも）前の答えが戻ってくる。次の 2 つで防ぐ。
 * - 空にするときは、全部を選んで「削除」の編集操作で消す（キーを押して消したのと同じ扱いなので、変換も終わる）
 * - それでも戻ってきたら、答えた文字の部分だけを消す。打ち直しは 1 文字ずつ入るので、
 *   答えたあと最初の入力に前の答えが丸ごと入っていたら、残っていた文字とわかる
 *
 * フォーカスをほかの欄へ移して戻す方法・欄を作り直す方法・欄を 2 つ重ねる方法は、カーソルが消えるので使わない。
 */
export function useAnswerInput() {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  /** 最後に答えた文字。until までは、一部だけ戻ってきたときも消す */
  const sent = useRef<{ text: string; until: number } | null>(null);
  const wiping = useRef(false);

  const focus = useCallback(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, []);

  /** 編集操作で消し、rest があればそれだけを入れ直す */
  const wipe = useCallback((el: HTMLInputElement, rest = "") => {
    wiping.current = true;
    if (document.activeElement === el) {
      try {
        el.setSelectionRange(0, el.value.length);
        document.execCommand("delete");
        if (rest) document.execCommand("insertText", false, rest);
      } catch {
        /* 使えないブラウザ */
      }
    }
    if (el.value !== rest) el.value = rest;
    wiping.current = false;
    setValue(rest);
  }, []);

  /** 今の文字（変換中の分も含む）を取り出して、欄を空にする */
  const take = useCallback(() => {
    const el = ref.current;
    if (!el) return "";
    const text = el.value;
    wipe(el);
    sent.current = text ? { text, until: Date.now() + 400 } : null;
    // 入力の知らせなしに戻ってくることもあるので、少しあとにも確かめる
    if (text)
      for (const ms of [0, 60, 250])
        setTimeout(() => {
          if (sent.current?.text === text && el.value.startsWith(text)) wipe(el, el.value.slice(text.length));
        }, ms);
    return text;
  }, [wipe]);

  /** 欄を空にして、キーボードを閉じる */
  const close = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    take();
    el.blur();
    el.value = "";
    setValue("");
  }, [take]);

  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = e.target;
      const v = el.value;
      if (wiping.current) return setValue(v);
      const s = sent.current;
      if (s && v) {
        const soon = Date.now() < s.until;
        if (v.startsWith(s.text) && (soon || s.text.length > 1)) {
          const rest = v.slice(s.text.length);
          if (rest) sent.current = null;
          return wipe(el, rest);
        }
        if (soon && s.text.startsWith(v)) return wipe(el);
      }
      if (v) sent.current = null;
      setValue(v);
    },
    [wipe],
  );

  return { ref, value, onChange, focus, take, close };
}
