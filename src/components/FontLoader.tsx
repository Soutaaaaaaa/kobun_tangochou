"use client";

import { useEffect } from "react";

/** はじめて開いたときは、画面が動き出してから書体を使い始める（遅い回線で、画面の部品と取り合わないように）。端末にもうあるときは、layout.tsx のスクリプトが先に付ける */
export default function FontLoader() {
  useEffect(() => {
    document.documentElement.dataset.fonts = "1";
  }, []);
  return null;
}
