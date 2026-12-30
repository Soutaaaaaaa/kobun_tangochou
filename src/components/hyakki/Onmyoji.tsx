"use client";

import { memo } from "react";
import { WEAPONS, awake, vrOf, type HyakkiSave, type WeaponId } from "@/lib/hyakki";
import { ItemIcon } from "./parts";

/** 自分の動き：斬りかかる・射る・反撃をくらう・守りきる */
export type Act = "" | "atk" | "shot" | "hurt" | "ward";

/**
 * 戦う自分（後ろ姿の陰陽師。160×220）。顔は描かない。妖怪が影絵なので、白い狩衣で目立たせる。
 * 体・腕・武器を別々の SVG にして、SVG ごと動かす（中を動かすと iPhone で毎コマ描き直しになる）
 */
const BODY = `<path d="M46 146L38 214H122L114 146Z" fill="#6a3aa8"/><path d="M60 160L54 214M80 158V214M100 160L106 214" stroke="#4c2583" stroke-width="3" fill="none"/>
<path d="M54 84C30 92 12 124 4 160L2 184 42 190 58 146Z" fill="#e6dcf6"/><path d="M54 84C40 94 30 122 26 158" stroke="#c3b2e2" stroke-width="3" fill="none"/><path d="M2 178L43 184" stroke="#e0263f" stroke-width="5"/>
<path d="M52 84C62 75 98 75 108 84L118 128 122 174C96 184 64 184 38 174L42 128Z" fill="#fbf8ff"/><path d="M42 128L38 174C50 179 62 181 72 181L66 140Z" fill="#e6dcf6"/>
<path d="M41 134C64 142 96 142 119 134L120 144C96 152 64 152 40 144Z" fill="#e0263f"/><path d="M74 146L66 178M82 146L88 176" stroke="#e0263f" stroke-width="6" stroke-linecap="round"/>
<path d="M80 93L87 117 67 102H93L73 117Z" fill="none" stroke="#e0263f" stroke-width="3" stroke-linejoin="round"/>
<path d="M71 66H89V82C84 86 76 86 71 82Z" fill="#f2c9a4"/><path d="M60 58C58 46 102 46 100 58 100 72 92 78 80 78S60 72 60 58Z" fill="#22143a"/><path d="M58 58a5 7 0 0 0 5 8M102 58a5 7 0 0 1-5 8" fill="#f2c9a4"/>
<path d="M61 55C56 30 60 6 78 0 95-3 104 24 99 55 86 61 73 61 61 55Z" fill="#2c1c4a" stroke="#8a6cc4" stroke-width="2"/><path d="M78 0C72 18 72 38 77 58" stroke="#8a6cc4" stroke-width="2" fill="none"/><path d="M61 54C74 60 86 60 99 54" stroke="#e0263f" stroke-width="4" fill="none"/>`;
const ARM = `<path d="M100 82C118 80 132 72 142 58L160 82C152 110 130 130 104 126Z" fill="#fbf8ff"/><path d="M160 82C152 110 130 130 104 126L110 114C130 114 146 100 152 72Z" fill="#e6dcf6"/><path d="M142 58L160 82" stroke="#e0263f" stroke-width="5"/><circle cx="148" cy="64" r="8" fill="#f2c9a4"/>`;
const html = (s: string) => ({ __html: s });
const body = html(BODY);
const arm = html(ARM);

export const Onmyoji = memo(function Onmyoji({ s, eq, act, k, glow, aura, heat = 0 }: { s: HyakkiSave; eq: WeaponId; act: Act; k: number; /** 連の勢い（0〜1） */ glow: number; /** 奥義を出しているときの光の色 */ aura: string; /** 5連・10連・15連の段。大きいほど光が広がる */ heat?: number }) {
  return (
    <div className="hy-me" aria-hidden="true">
      <i className="hy-me-glow" style={{ opacity: aura ? 1 : glow * 0.8, scale: 1 + heat * 0.22, "--c": aura || "#ffce3a" } as React.CSSProperties} />
      {/* 動きをやり直すために、奇数回と偶数回で同じ動きの別名を使う（Scene.tsx と同じ） */}
      <div className={`hy-me-in ${act ? `hy-${act}${k % 2}` : ""}`}>
        <svg viewBox="0 0 160 220" dangerouslySetInnerHTML={body} />
        <div className={`hy-me-arm ${WEAPONS[eq].bow ? "hy-me-bow" : ""}`}>
          <span>
            <ItemIcon id={eq} v={vrOf(s, eq)} up={awake(s, eq)} bare />
          </span>
          <svg viewBox="0 0 160 220" dangerouslySetInnerHTML={arm} />
        </div>
      </div>
      {act === "ward" && (
        <svg key={k} className="hy-me-ward" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="rgb(255 206 58 / .22)" stroke="#ffe08a" strokeWidth="3" />
          <path d="M50 8L75 84 10 37H90L25 84Z" fill="none" stroke="#ffe08a" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
});
