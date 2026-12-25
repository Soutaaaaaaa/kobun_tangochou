"use client";

import dynamic from "next/dynamic";
import NormalHome from "@/components/NormalHome";
import { useSettings } from "@/lib/settings";

// ゲームの絵や動きは、百鬼夜行モードのときだけ読み込む
const Hyakki = dynamic(() => import("@/components/hyakki/Hyakki"), { ssr: false, loading: () => <div className="hy-boot" role="status" aria-label="読み込み中" /> });

/** トップ：設定の「モード」で、ふつうの単語帳か百鬼夜行を出す */
export default function Top() {
  const [{ hyakki }] = useSettings();
  if (hyakki) return <Hyakki />;
  return (
    <div className="normal-home">
      <NormalHome />
    </div>
  );
}
