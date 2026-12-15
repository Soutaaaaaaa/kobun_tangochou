"use client";

import { useEffect } from "react";
import { useSettings } from "@/lib/settings";

/** ブラウザのバー（theme-color）の色。端末に合わせるときは layout の既定のまま */
const BAR: Record<string, string> = {
  light: "#ffffff",
  dark: "#1a1f29",
  space: "#0a0e1c",
  washi: "#fbf7ef",
  sakura: "#ffffff",
  matcha: "#fbfcf7",
  sumi: "#000000",
  yozakura: "#120d1d",
  yuki: "#d4dfeb",
};

/**
 * 設定の見た目を html に反映する（最初の表示は layout のスクリプトが先に設定する）
 *   data-theme＝見た目、data-fs＝文字の大きさ、data-motion＝動きを減らす
 */
export default function ThemeSync() {
  const [{ theme, fontSize, reduceMotion }] = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      if (!m.dataset.orig) m.dataset.orig = m.content;
      m.content = BAR[theme] ?? m.dataset.orig;
    });
  }, [theme]);
  useEffect(() => {
    const root = document.documentElement;
    if (fontSize === "m") delete root.dataset.fs;
    else root.dataset.fs = fontSize;
  }, [fontSize]);
  useEffect(() => {
    const root = document.documentElement;
    if (reduceMotion) root.dataset.motion = "reduce";
    else delete root.dataset.motion;
  }, [reduceMotion]);
  return null;
}
