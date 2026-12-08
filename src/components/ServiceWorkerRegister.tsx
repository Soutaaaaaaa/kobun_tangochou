"use client";

import { useEffect } from "react";

// /sw.js を登録する。これが無いと Android Chrome はインストール可能だと判断しない。
// 失敗しても画面には影響させない（静かに握りつぶす）。
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* 登録失敗は無視（アプリ自体は普通に動く） */
      });
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
