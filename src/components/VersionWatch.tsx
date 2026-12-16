"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** この画面を読み込んだときのアプリの版（ビルド時に埋め込む。next.config.ts） */
const BUILT = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/**
 * 開きっぱなしの画面が古い版のまま動き続けないようにする。
 * 新しい版が公開されていたら、次に画面を移ったとき（ログイン直後も含む）か、
 * トップ画面に戻ってきたときに読み込み直す。学習の途中では読み込み直さない（中断の記録は毎問保存される）。
 */
export default function VersionWatch() {
  const pathname = usePathname();
  const stale = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    if (BUILT === "dev") return;
    const check = async () => {
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { v } = (await r.json()) as { v?: string };
        if (v && v !== "dev" && v !== BUILT) {
          stale.current = true;
          if (window.location.pathname === "/" && document.visibilityState === "visible") window.location.reload();
        }
      } catch {}
    };
    void check();
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // 画面を移ったとき、古い版なら読み込み直す
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (stale.current) window.location.reload();
  }, [pathname]);

  return null;
}
