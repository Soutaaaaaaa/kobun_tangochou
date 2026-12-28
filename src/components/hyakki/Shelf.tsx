"use client";

import type { ReactNode } from "react";
import type { Gist } from "@/lib/hyakki-gist";

/** 棚の札1枚：絵・名前・どれだけ効くか・いつ効くか・今の装備との差。foil＝相手の妖術に効く物、rare＝運の番号（札の色）、lv＝段 */
export function Cell({ icon, name, e, gain, tag, weak, foil, off, rare, luck, lv, onPick }: { icon: ReactNode; name: string; e?: Gist; gain?: ReactNode; tag?: string; weak?: boolean; foil?: boolean; off?: boolean; rare?: number; luck?: string; lv?: number; onPick: () => void }) {
  return (
    <li>
      <button className={`hy-cell ${tag ? "hy-cell-on" : ""} ${off ? "hy-cell-off" : ""} ${rare ? `hy-r${rare}` : ""}`} onClick={onPick}>
        <span className="hy-cell-top">
          {icon}
          {tag && <b>{tag}</b>}
          {weak ? <em>弱点</em> : foil && <em className="hy-foil">対策</em>}
        </span>
        {luck && (
          <span className="hy-cell-luck">
            <b>{luck}</b>
            {lv ? <span>{lv}段</span> : null}
          </span>
        )}
        <span className="hy-brush">{name}</span>
        {e && (
          <span className="hy-cell-eff">
            <small>{e.when}</small>
            <b>{e.v}</b>
            <small>{e.n}</small>
          </span>
        )}
        {gain}
      </button>
    </li>
  );
}
/** 今の装備とくらべて、1戦のダメージが何％変わるか。2倍からは「何倍」で見せる */
export function Gain({ now, then }: { now: number; then: number }) {
  const p = Math.round((then / Math.max(1, now) - 1) * 100);
  return <i className={`hy-gain ${p > 0 ? "hy-gain-up" : p < 0 ? "hy-gain-down" : ""}`}>{p >= 100 ? `▲ ${(p / 100 + 1).toFixed(1)}倍` : p > 0 ? `▲ ${p}%` : p < 0 ? `▼ ${-p}%` : "同じ"}</i>;
}
/** 「、」のあとと「（」の前で行をかえる（言葉のとちゅうで切れないように） */
const phrases = (x: string) => x.replace(/、/g, "、\n").replace(/（/g, "\n（").split("\n").map((t, i) => <i key={i}>{t}</i>);
/** いちばん大事な効果を、大きく見せる */
export const Hero = ({ e }: { e: Gist }) => (
  <p className="hy-hero">
    <span>{phrases(e.when)}</span>
    <b>{e.v}</b>
    <span>{phrases(e.n)}</span>
  </p>
);
/** 段の数だけ灯がともる */
export const Pips = ({ n, max, label }: { n: number; max: number; label: string }) => (
  <span className="hy-pips" role="img" aria-label={`${label} ${max}段のうち${n}段`}>
    {Array.from({ length: max }, (_, k) => (
      <i key={k} className={k < n ? "hy-past" : ""} />
    ))}
  </span>
);
