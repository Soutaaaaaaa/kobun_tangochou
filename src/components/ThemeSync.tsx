"use client";

import { useEffect } from "react";
import { useSettings } from "@/lib/settings";
import { BAR_CONTENT, BAR_META_ID } from "@/lib/theme-bar";

/**
 * 設定の見た目を html に反映する（最初の表示は layout のスクリプトが先に設定する）
 *   data-theme＝見た目、data-fs＝文字の大きさ、data-motion＝動きを減らす
 */
export default function ThemeSync() {
  const [{ theme, fontSize, reduceMotion, hyakki }] = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    // 色を書き換えるだけだと iPhone が気づかないことがあるので、meta を作り直して先頭に置く。
    // 端末に合わせるときは消して、既定（ライト／ダーク）の meta に任せる
    document.getElementById(BAR_META_ID)?.remove();
    const color = BAR_CONTENT[theme];
    if (color) {
      const m = document.createElement("meta");
      m.name = "theme-color";
      m.id = BAR_META_ID;
      m.content = color;
      document.head.prepend(m);
    }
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
  // 百鬼夜行モード：トップを開いた瞬間に、ふつうのトップが一瞬見えないようにする印（globals.css の .normal-home）
  useEffect(() => {
    const root = document.documentElement;
    if (hyakki) root.dataset.hyakki = "1";
    else delete root.dataset.hyakki;
  }, [hyakki]);
  return null;
}
