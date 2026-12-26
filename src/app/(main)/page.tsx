"use client";

import { useEffect, useState, type ComponentType } from "react";
import NormalHome from "@/components/NormalHome";
import { loadGame } from "@/lib/lazy";
import { loadPart } from "@/lib/load-part";
import { useSettings } from "@/lib/settings";

// ゲームの絵や動きは、百鬼夜行モードのときだけ読み込む。
// next/dynamic だと、部品がもう手元にあっても「読み込み中」が最低0.3秒は出る（React の決まり）ので、自分で読み込む
let Loaded: ComponentType | null = null;
const load = () => loadGame().then((m) => (Loaded = m.default));
// 百鬼夜行モードなら、画面が動き出す前から読み込んでおく（data-hyakki は app/layout.tsx が付ける。失敗したら下でもう一度読む）
if (typeof document !== "undefined" && document.documentElement.dataset.hyakki) load().catch(() => {});

function Hyakki() {
  const [Game, setGame] = useState<ComponentType | null>(() => Loaded);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (Game) return;
    let alive = true;
    loadPart(load, () => alive && setSlow(true)).then(
      (C) => alive && setGame(() => C),
      // 読み込めなかったときは、エラーの画面に任せる
      (e) => alive && setGame(() => { throw e; }),
    );
    return () => {
      alive = false;
    };
  }, [Game]);
  if (Game) return <Game />;
  return (
    <div className="hy-boot" role="status" aria-label="読み込み中">
      {slow && <p>通信が弱いようです。つながりしだい始まります…</p>}
    </div>
  );
}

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
