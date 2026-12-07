"use client";

import { useEffect } from "react";

/**
 * 横⇄縦に回したときの後始末。
 * 画面の拡大そのものは viewport の maximum-scale=1（layout.tsx）で止めているので、
 * ここでは「回転したあとに横スクロール位置がずれて残る」のだけを 0 に戻す。
 * iOS は向きが確定するまで少し間があるので、回転直後に数回だけ戻す。
 */
export default function ViewportFix() {
  useEffect(() => {
    const onChange = () => {
      let n = 0;
      const id = setInterval(() => {
        if (window.scrollX !== 0) window.scrollTo(0, window.scrollY);
        if (++n >= 6) clearInterval(id);
      }, 120);
    };
    const mq = window.matchMedia("(orientation: portrait)");
    mq.addEventListener?.("change", onChange);
    window.addEventListener("orientationchange", onChange);
    return () => {
      mq.removeEventListener?.("change", onChange);
      window.removeEventListener("orientationchange", onChange);
    };
  }, []);
  return null;
}
