"use client";

import { useEffect } from "react";
import { useSettings } from "@/lib/settings";

/** ブラウザのバー（theme-color）の色。端末に合わせるときは layout の既定のまま */
const BAR: Record<string, string> = { light: "#ffffff", dark: "#1a1f29", space: "#0a0e1c" };

/** 設定の見た目を html の data-theme に反映する（最初の表示は layout のスクリプトが先に設定する） */
export default function ThemeSync() {
  const [{ theme }] = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      if (!m.dataset.orig) m.dataset.orig = m.content;
      m.content = BAR[theme] ?? m.dataset.orig;
    });
  }, [theme]);
  return null;
}
