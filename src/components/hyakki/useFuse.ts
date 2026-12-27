import { useEffect, useRef, useState } from "react";

/**
 * 1問ごとの持ち時間。on のあいだ sec 秒たつと onOut を呼ぶ。turn が変わると数え直す。
 * 返す数を key にすると、残り時間の線も同じ時に動き直す。アプリを閉じているあいだは止め、戻ったら最初から数える
 */
export function useFuse(on: boolean, sec: number, turn: string, onOut: () => void): number {
  const [k, setK] = useState(0);
  const out = useRef(onOut);
  useEffect(() => {
    out.current = onOut;
  });
  useEffect(() => {
    if (!on) return;
    const again = () => setK((x) => x + 1);
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [on]);
  useEffect(() => {
    if (!on || document.hidden) return;
    const t = setTimeout(() => out.current(), sec * 1000);
    return () => clearTimeout(t);
  }, [on, sec, turn, k]);
  return k;
}
