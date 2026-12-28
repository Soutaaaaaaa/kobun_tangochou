"use client";

import { useEffect, useRef } from "react";

/** 押した物の中身が、下からせり上がる札。後ろの画面か×を押すと閉じる */
export function Panel({ title, sub, art, off, rare, hue, onShut, children }: { title: string; sub?: React.ReactNode; art?: React.ReactNode; off?: boolean; /** 運の番号（rarity）。その色の光の中に、絵を大きく飾る */ rare?: number; /** 運の色の代わりに使う光の色（妖怪の札） */ hue?: string; onShut: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const f = (e: KeyboardEvent) => e.key === "Escape" && onShut();
    // Tab で後ろの画面に移ったら、札に戻す
    const back = (e: FocusEvent) => !(e.target as Element).closest?.(".hy-scroll") && box.current?.focus({ preventScroll: true });
    document.addEventListener("keydown", f);
    document.addEventListener("focusin", back);
    return () => {
      document.removeEventListener("keydown", f);
      document.removeEventListener("focusin", back);
    };
  }, [onShut]);
  return (
    <div className="hy-veil" onClick={(e) => e.target === e.currentTarget && onShut()}>
      <div ref={box} className="hy-scroll" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className={`hy-scroll-top ${art ? "" : "hy-no-art"} ${off ? "hy-spot-off" : ""} ${rare ? `hy-show hy-r${rare}` : hue ? "hy-show" : ""}`} style={hue ? ({ "--r": hue } as React.CSSProperties) : undefined}>
          {art}
          <h2 className="hy-brush">
            {title}
            {sub && <small>{sub}</small>}
          </h2>
          <button className="hy-x" onClick={onShut} aria-label="閉じる">
            ×
          </button>
        </div>
        <div className="hy-chal">{children}</div>
      </div>
      <button className="hy-low" onClick={onShut}>
        閉じる
      </button>
    </div>
  );
}
