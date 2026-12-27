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
 * - value を渡さなくても、React は input イベントのたびに欄へ書き込む（react-dom の updateInput が name と type を付けはずしする）。
 *   「確定」の途中にも input が起きるので、イベントは自分で受け取り、React まで届けない（listen）
 * - それでも二重に入ったときのために、変換の前の文字と確定した文字を覚えておき、二重なら1つに戻す（undouble）
 * - キーボードを閉じるときだけは変換中でも終わらせてよい。欄を新しいもの（key）に替えて、前の文字を残さない
 */
type Fixed = { before: string; text: string; after: string };
/** 「確定」した文字 text が続けて2回入っていたら、1回にする。「だんだん」のように、もともとくり返す語はそのまま */
export function undouble(value: string, f: Fixed | null): string {
  return f && f.text && value === f.before + f.text + f.text + f.after ? f.before + f.text + f.after : value;
}
/** 「確定」のあと、同じ文字が遅れて入ってくるのを待つ時間（ミリ秒）。手で同じ語をもう一度打つより短くする */
const LATE = 400;

export function useAnswerInput(answer: (text: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const [key, setKey] = useState(0);
  const [composing, setComposing] = useState(false);
  const busy = useRef(false);
  const latest = useRef(answer);
  latest.current = answer;
  /** 答えた直後に、確定された同じ文字が遅れて入ってきたら消すため */
  const sent = useRef<{ text: string; until: number } | null>(null);
  /** 直前に「確定」した文字と、その前後にあった文字 */
  const fixed = useRef<(Fixed & { until: number }) | null>(null);
  /** 今の文字（二重に入っていたら1つにしたもの） */
  const read = useCallback((el: HTMLInputElement) => undouble(el.value, fixed.current && Date.now() < fixed.current.until ? fixed.current : null), []);

  const focus = useCallback(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, []);

  /** 今の文字で答えて、欄を空にする。変換中なら何もせず false */
  const send = useCallback(() => {
    const el = ref.current;
    if (!el || busy.current) return false;
    const text = read(el);
    fixed.current = null;
    el.value = "";
    sent.current = text ? { text, until: Date.now() + 400 } : null;
    focus();
    latest.current(text);
    return true;
  }, [focus, read]);

  /** 欄を空にして、キーボードを閉じる */
  const close = useCallback(() => {
    ref.current?.blur();
    busy.current = false;
    setComposing(false);
    sent.current = null;
    fixed.current = null;
    setKey((k) => k + 1);
  }, []);

  /** 欄のイベントを直接受け取る。React に届くと、そのたびに欄へ書き込まれるため、ここで止める */
  const listen = useCallback((el: HTMLInputElement | null) => {
    ref.current = el;
    if (!el) return;
    let start = { before: "", after: "" };
    let typed = "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tidy = () => {
      if (busy.current || ref.current !== el) return;
      const v = read(el);
      if (v === el.value) return;
      el.value = v;
      const at = v.length - (fixed.current?.after.length ?? 0);
      el.setSelectionRange(at, at);
    };
    const on = {
      input: (e: Event) => {
        e.stopPropagation();
        if (busy.current) return;
        const v = el.value;
        const s = sent.current;
        if (s && v && Date.now() < s.until && s.text.startsWith(v)) {
          el.value = "";
          return;
        }
        if (v) sent.current = null;
        tidy();
      },
      compositionstart: () => {
        clearTimeout(timer);
        busy.current = true;
        // 「確定」の直後に、同じ文字でもう一度変換が始まったときは、はじめの変換の前の文字と比べる
        if (!fixed.current || Date.now() >= fixed.current.until) {
          fixed.current = null;
          start = { before: el.value.slice(0, el.selectionStart ?? el.value.length), after: el.value.slice(el.selectionEnd ?? el.value.length) };
        }
        typed = "";
        setComposing(true);
      },
      compositionupdate: (e: Event) => {
        typed = (e as CompositionEvent).data || typed;
      },
      compositionend: (e: Event) => {
        busy.current = false;
        const text = (e as CompositionEvent).data || typed;
        const again = fixed.current;
        if (!again || again.text !== text) {
          // 続けて別の語を確定したときは、前に確定した文字も「前の文字」に入れる
          if (again) start = { before: again.before + again.text, after: again.after };
          fixed.current = { ...start, text, until: Date.now() + LATE };
        }
        // 「確定」の処理が終わってから、欄を直し、ボタンを描き直す
        timer = setTimeout(() => {
          tidy();
          setComposing(busy.current);
        }, 0);
      },
    };
    for (const [k, f] of Object.entries(on)) el.addEventListener(k, f);
    return () => {
      clearTimeout(timer);
      for (const [k, f] of Object.entries(on)) el.removeEventListener(k, f);
      if (ref.current === el) ref.current = null;
    };
  }, [read]);

  const bind = useMemo(() => ({
    ref: listen,
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      send();
    },
  }), [listen, send]);
  return { ref, key, bind, composing, focus, send, close };
}
