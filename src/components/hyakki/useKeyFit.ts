"use client";

import { useLayoutEffect, type RefObject } from "react";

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
    const refit = () => {
      for (const ms of [0, 120, 450])
        ts.add(
          setTimeout(() => {
            if (!(document.activeElement instanceof HTMLInputElement)) window.scrollTo(0, 0);
            fit();
          }, ms),
        );
    };
    e.addEventListener("focusout", refit);
    e.addEventListener("focusin", refit);
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      e.removeEventListener("focusout", refit);
      e.removeEventListener("focusin", refit);
      ts.forEach(clearTimeout);
    };
  }, [root, on]);
}
