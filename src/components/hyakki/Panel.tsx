"use client";

import { useEffect, useRef } from "react";

/** 押した物の中身が、下からせり上がる札。後ろの画面か×を押すと閉じる */
export function Panel({ title, sub, art, off, onShut, children }: { title: string; sub?: React.ReactNode; art?: React.ReactNode; off?: boolean; onShut: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const f = (e: KeyboardEvent) => e.key === "Escape" && onShut();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [onShut]);
  return (
    <div className="hy-veil" onClick={(e) => e.target === e.currentTarget && onShut()}>
      <div ref={box} className="hy-scroll" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className={`hy-scroll-top ${art ? "" : "hy-no-art"} ${off ? "hy-spot-off" : ""}`}>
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
    </div>
  );
}
