"use client";

import { useEffect, useState } from "react";
import { isLoadFailure } from "@/lib/load-part";
import { FRESH, PAGES, nextChance } from "@/lib/offline";

/** 残してある前の画面（public/sw.js）ではなく、新しい画面で開き直す。圏外なら、残してある画面が開く */
const reopen = async (to?: string) => {
  try {
    await (await caches.open(PAGES)).put(FRESH, new Response(""));
  } catch {}
  if (to) window.location.assign(to);
  else window.location.reload();
};

/** 自動で開き直した時刻。くり返さないように、続けては3回まで */
const TRIED = "kobun-reopen";
const mayRetry = () => {
  try {
    const at = (JSON.parse(sessionStorage.getItem(TRIED) || "[]") as number[]).filter((t) => Date.now() - t < 120000);
    if (at.length >= 3) return 0;
    sessionStorage.setItem(TRIED, JSON.stringify([...at, Date.now()]));
    return at.length + 1;
  } catch {
    return 0;
  }
};

/**
 * 画面の表示に失敗したとき。何も出さないと真っ白になるので、わけと戻り方を出す（学習記録や討伐の続きは、1枚ごとに保存ずみ）。
 * 通信が切れて画面の部品が届かなかっただけなら、待って自動で開き直す
 */
export default function ErrorPage({ error }: { error: Error }) {
  const net = isLoadFailure(error);
  const [auto, setAuto] = useState(net);
  useEffect(() => {
    if (!net) return;
    let alive = true;
    const n = mayRetry();
    if (!n) {
      setAuto(false);
      return;
    }
    void (async () => {
      if (navigator.onLine) await new Promise((ok) => setTimeout(ok, 2000 * n));
      else await nextChance();
      if (alive) void reopen();
    })();
    return () => {
      alive = false;
    };
  }, [net]);
  return (
    <div className="mx-auto grid min-h-[80vh] max-w-[420px] content-center gap-4 px-5 text-center">
      <h1 className="text-lg font-bold">{net ? "通信が途中で切れました" : "画面を表示できませんでした"}</h1>
      <p role="status">{auto ? "自動で開き直しています…" : "ここまでの記録は残っています。読み込み直すと続けられます。"}</p>
      <button className="btn btn-primary" onClick={() => void reopen()}>
        読み込み直す
      </button>
      <button className="btn" onClick={() => void reopen("/")}>
        トップへ
      </button>
      <p className="break-all text-xs opacity-70">{error.message.slice(0, 200)}</p>
    </div>
  );
}
