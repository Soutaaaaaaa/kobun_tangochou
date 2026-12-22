"use client";

import type { TreasureId } from "@/lib/hyakki-save";
import { learnedTotal, rankOf } from "@/lib/hyakki";
import type { ProgressMap } from "@/lib/progress";
import { TREASURE_ART } from "./art2";

/** 動きを減らす設定か */
export const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 官位と、次の位までの長さ */
export function RankBar({ progress }: { progress: ProgressMap }) {
  const r = rankOf(learnedTotal(progress));
  return (
    <div className="hy-rank">
      <b>{r.name}</b>
      <div className="hy-meter">
        <i style={{ width: `${r.pct * 100}%` }} />
      </div>
      <span>{r.next ? `あと${r.left}語で${r.next}` : "最高位"}</span>
    </div>
  );
}

export function Sheet({ title, right, onClose, children }: { title: string; right?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="hy-sheet">
      <header>
        <button onClick={onClose} className="hy-back">
          戻る
        </button>
        <h1 className="hy-brush">{title}</h1>
        <span className="hy-right">{right}</span>
      </header>
      <main>{children}</main>
    </div>
  );
}

export function TreasureIcon({ id, dark, className = "" }: { id: TreasureId; dark?: boolean; className?: string }) {
  return <svg className={className} viewBox="-6 -6 132 132" aria-hidden="true" style={dark ? { filter: "brightness(0) invert(.45)", opacity: 0.6 } : undefined} dangerouslySetInnerHTML={{ __html: TREASURE_ART[id] }} />;
}
