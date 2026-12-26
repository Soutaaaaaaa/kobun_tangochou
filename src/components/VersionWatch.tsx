"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { sending } from "@/lib/sending";

/** この画面を読み込んだときのアプリの版（ビルド時に埋め込む。next.config.ts） */
const BUILT = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** 新しい版で読み込み直す。通信が弱いときに出す前の画面（public/sw.js の PAGES）を先に消し、また古い版が開かないようにする */
const reload = async (v: string) => {
  try {
    // 同じ版のために読み込み直すのは一度だけ（公開の途中で古い画面が返ってきても、くり返さないように）
    if (sessionStorage.getItem("kobun-reload") === v) return;
    sessionStorage.setItem("kobun-reload", v);
    await caches.delete("kg-pages-v1");
  } catch {}
  window.location.reload();
};

/** トップ画面か。百鬼夜行の討伐や装備も同じ「/」なので、?v=… が付いているあいだは数えない（討伐の最中に読み込み直さないように） */
const atTop = () => window.location.pathname === "/" && !new URLSearchParams(window.location.search).has("v");

/**
 * 開きっぱなしの画面が古い版のまま動き続けないようにする。
 * 新しい版が公開されていたら、次に画面を移ったとき（ログイン直後も含む）か、
 * トップ画面に戻ってきたときに読み込み直す。学習の途中では読み込み直さない（中断の記録は毎問保存される）。
 */
export default function VersionWatch() {
  const pathname = usePathname();
  /** 公開されている新しい版（今と同じなら空） */
  const stale = useRef("");
  const first = useRef(true);

  useEffect(() => {
    if (BUILT === "dev") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // トップ画面にいるあいだに読み込み直す。答えを送っている途中なら、終わるまで待つ
    const top = () => {
      clearTimeout(timer);
      if (!stale.current || !atTop() || document.visibilityState !== "visible") return;
      if (sending.open > 0) timer = setTimeout(top, 500);
      else void reload(stale.current);
    };
    const check = async () => {
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { v } = (await r.json()) as { v?: string };
        if (v && v !== "dev" && v !== BUILT) {
          stale.current = v;
          top();
        }
      } catch {}
    };
    void check();
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    // 討伐などからトップに戻ったとき（パスは「/」のまま変わらないので、下の pathname では気づけない）
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("popstate", top);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("popstate", top);
      clearTimeout(timer);
    };
  }, []);

  // 画面を移ったとき、古い版なら読み込み直す
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (stale.current && sending.open === 0) void reload(stale.current);
  }, [pathname]);

  return null;
}
