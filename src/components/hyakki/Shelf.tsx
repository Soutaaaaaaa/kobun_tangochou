"use client";

import type { ReactNode } from "react";
import type { Gist } from "@/lib/hyakki-gist";

/** 棚の1つ分：絵・名前・どれだけ効くか・いつ効くか・今の装備との差。foil＝相手の妖術に効く物 */
export function Cell({ icon, name, e, gain, tag, weak, foil, off, onPick }: { icon: ReactNode; name: string; e?: Gist; gain?: ReactNode; tag?: string; weak?: boolean; foil?: boolean; off?: boolean; onPick: () => void }) {
  return (
    <li>
      <button className={`hy-cell ${tag ? "hy-cell-on" : ""} ${off ? "hy-cell-off" : ""}`} onClick={onPick}>
        <span className="hy-cell-top">
          {icon}
          {tag && <b>{tag}</b>}
          {weak ? <em>弱点</em> : foil && <em className="hy-foil">対策</em>}
        </span>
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
/** 今の装備とくらべて、1戦のダメージが何％変わるか */
export function Gain({ now, then }: { now: number; then: number }) {
  const p = Math.round((then / Math.max(1, now) - 1) * 100);
  return <i className={`hy-gain ${p > 0 ? "hy-gain-up" : p < 0 ? "hy-gain-down" : ""}`}>{p > 0 ? `▲ ${p}%` : p < 0 ? `▼ ${-p}%` : "同じ"}</i>;
}
/** いちばん大事な効果を、大きく見せる */
export const Hero = ({ e }: { e: Gist }) => (
  <p className="hy-hero">
    <span>{e.when}</span>
    <b>{e.v}</b>
    <span>{e.n}</span>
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
