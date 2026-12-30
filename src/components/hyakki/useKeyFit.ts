"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * 戦いの画面を、指で上下に動かせないようにする。iPhone は、キーボードが出ているあいだ、overflow: hidden でも画面ごと動いてしまう。
 * 中でスクロールできる所（カードの裏・上に出る説明など）は、その端まではそのまま動く
 */
export function useStill(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const e = root.current;
    if (!e) return;
    let from = 0;
    const down = (v: TouchEvent) => {
      from = v.touches[0].clientY;
    };
    const move = (v: TouchEvent) => {
      // 2本の指は、拡大に使う人がいるので止めない
      if (!v.cancelable || v.touches.length > 1) return;
      const dy = v.touches[0].clientY - from;
      for (let x = v.target as Element | null; x && x !== e; x = x.parentElement) {
        const room = x.scrollHeight - x.clientHeight;
        if (room > 1 && /auto|scroll/.test(getComputedStyle(x).overflowY) && (dy > 0 ? x.scrollTop > 0 : x.scrollTop < room - 1)) return;
      }
      v.preventDefault();
    };
    e.addEventListener("touchstart", down, { passive: true });
    e.addEventListener("touchmove", move, { passive: false });
    return () => {
      e.removeEventListener("touchstart", down);
      e.removeEventListener("touchmove", move);
    };
  }, [root]);
}

/** タイプで戦うとき（on）に、キーボードを除いた見えている部分へ画面を合わせる。キーボードが出ているあいだは hy-kb が付く */
export function useKeyFit(root: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    const e = root.current;
    if (!on || !vv || !e) return;
    const fit = () => {
      // 文字の大きさの設定は画面全体の拡大（zoom）なので、その分を割りもどす
      const z = Number(getComputedStyle(document.body).zoom) || 1;
      // キーボードが出ていないときは何も指定しない（閉じたあとに、古い高さが残らないように）
      const kb = vv.height < window.innerHeight - 120 && document.activeElement instanceof HTMLInputElement;
      e.style.height = kb ? `${vv.height / z}px` : "";
      e.style.transform = kb ? `translateY(${vv.offsetTop / z}px)` : "";
      e.classList.toggle("hy-kb", kb);
    };
    // 閉じたときの知らせが届かないことがあるので、フォーカスが外れたあとにも合わせ直す
    const ts = new Set<ReturnType<typeof setTimeout>>();
    const later = (waits: number[], back: boolean) => {
      for (const ms of waits)
        ts.add(
          setTimeout(() => {
            if (back || !(document.activeElement instanceof HTMLInputElement)) window.scrollTo(0, 0);
            fit();
          }, ms),
        );
    };
    const refit = () => later([0, 120, 450], false);
    // ほかのタブやアプリから戻ったときは、キーボードが出たり消えたりしても知らせが届かず、前の位置のまま入力欄がずれることがある
    const back = () => {
      if (!document.hidden) later([0, 120, 450, 1000], true);
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", back);
    window.addEventListener("focus", back);
    window.addEventListener("resize", fit);
    e.addEventListener("focusout", refit);
    e.addEventListener("focusin", refit);
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", back);
      window.removeEventListener("focus", back);
      window.removeEventListener("resize", fit);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      e.removeEventListener("focusout", refit);
      e.removeEventListener("focusin", refit);
      ts.forEach(clearTimeout);
    };
  }, [root, on]);
}
