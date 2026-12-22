"use client";

import { memo } from "react";
import { TYPE_BOOST, VARIANTS, learnedTotal, rankOf, type ItemId, type Variant } from "@/lib/hyakki";
import type { ProgressMap } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { ITEM_ART, variantArt } from "./art3";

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

/** 戦い方の切り替え（カード／タイプ） */
export function ModeSwitch() {
  const [{ hyakkiType }, set] = useSettings();
  return (
    <div className="hy-tabs hy-mode" role="group" aria-label="戦い方">
      <button aria-pressed={!hyakkiType} onClick={() => set({ hyakkiType: false })}>
        カード
      </button>
      <button aria-pressed={hyakkiType} onClick={() => set({ hyakkiType: true })}>
        タイプ<small>攻撃{TYPE_BOOST}倍</small>
      </button>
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

/** 武器・宝物の絵。v＝1は金、2はダイヤの版 */
export const ItemIcon = memo(function ItemIcon({ id, v = 0, dark }: { id: ItemId; v?: Variant; dark?: boolean }) {
  const art = v && !dark ? variantArt(ITEM_ART[id], v) : ITEM_ART[id];
  return <svg className="hy-icon" viewBox="-6 -6 132 132" aria-hidden="true" style={dark ? { filter: "brightness(0) invert(.45)", opacity: 0.6 } : undefined} dangerouslySetInnerHTML={{ __html: art }} />;
});
export const VBadge = ({ v }: { v: Variant }) => (v ? <em className={`hy-v hy-v${v}`}>{VARIANTS[v].name}</em> : null);
