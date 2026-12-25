"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** この画面を読み込んだときのアプリの版（ビルド時に埋め込む。next.config.ts） */
const BUILT = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** トップ画面か。百鬼夜行の討伐や装備も同じ「/」なので、?v=… が付いているあいだは数えない（討伐の最中に読み込み直さないように） */
const atTop = () => window.location.pathname === "/" && !new URLSearchParams(window.location.search).has("v");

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
          if (atTop() && document.visibilityState === "visible") window.location.reload();
        }
      } catch {}
    };
    void check();
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    // 討伐などからトップに戻ったとき（パスは「/」のまま変わらないので、下の pathname では気づけない）
    const onPop = () => {
      if (stale.current && atTop()) window.location.reload();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("popstate", onPop);
    };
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
