"use client";

import { useEffect } from "react";

/**
 * iPhone（Safari）で横画面 → 縦画面に戻すと、横画面のときの拡大率が残って
 * 画面が少し拡大されたまま・横にずれたままになることがある。
 * 向きが変わった瞬間だけ viewport に maximum-scale=1 を付けて拡大率を 1 に戻し、
 * すぐ元に戻す（ふだんのピンチ拡大はそのまま使える）。横のずれも 0 に戻す。
 */
export default function ViewportFix() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.content;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = window.matchMedia("(orientation: portrait)").matches;

    const reset = () => {
      meta.content = `${original.replace(/,?\s*maximum-scale=[^,]*/g, "")}, maximum-scale=1`;
      clearTimeout(timer);
      timer = setTimeout(() => {
        meta.content = original;
        if (window.scrollX !== 0) window.scrollTo(0, window.scrollY);
      }, 400);
    };
    const onChange = () => {
      const now = window.matchMedia("(orientation: portrait)").matches;
      if (now === last) return;
      last = now;
      reset();
    };
    const mq = window.matchMedia("(orientation: portrait)");
    mq.addEventListener?.("change", onChange);
    window.addEventListener("orientationchange", onChange);
    return () => {
      mq.removeEventListener?.("change", onChange);
      window.removeEventListener("orientationchange", onChange);
      clearTimeout(timer);
      meta.content = original;
    };
  }, []);
  return null;
}
