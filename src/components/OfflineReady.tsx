"use client";

import { useEffect, useState } from "react";
import { offlineReady } from "@/lib/offline";

/** 設定の一番下：圏外で使う用意ができたか（用意は ProgressProvider が、アプリを開いているあいだに裏で進める） */
export default function OfflineReady() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (ok) return;
    let alive = true;
    const look = () => void offlineReady().then((r) => alive && setOk(r));
    look();
    const t = setInterval(look, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ok]);
  return (
    <p role="status" className="min-h-4 px-0.5 text-center text-[11px] text-muted">
      {ok === null ? "" : ok ? "圏外の準備：できています（電波がなくても使えます）" : "圏外の準備：準備中…（電波のあるところで、アプリを開いたままお待ちください）"}
    </p>
  );
}
