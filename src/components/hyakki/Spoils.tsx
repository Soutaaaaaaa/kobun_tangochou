"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { FoeId } from "@/lib/hyakki";
import { GemMark, calm } from "./parts";
import { Token } from "./Scene";

/** 戦いのあとの、ごほうびの見せ方。お札 → 飛び出す霊玉 → 増える数、の順に動く */
type Sealed = { id: FoeId; name: string; gold: boolean };
const SHOW = 10;
/** お札が貼られ始めるまで（妖怪が消えるのを待つ）と、1枚ごとの間（ミリ秒） */
const FIRST = 800;
const STEP = 130;
/** 霊玉が数のところに着くころ */
const landed = (n: number) => FIRST + Math.min(n, SHOW) * STEP + 650;

/** 封じた妖怪のお札を並べる */
export function Ofuda({ foes }: { foes: Sealed[] }) {
  // 妖怪が消える動きと取り合わないように、絵は一瞬あとに作る
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setReady(true)), 250);
    return () => clearTimeout(t);
  }, []);
  const show = foes.slice(0, foes.length > SHOW ? SHOW - 1 : SHOW);
  return (
    <ul className={`hy-sealed ${foes.length > 5 ? "hy-many" : foes.length === 1 ? "hy-lone" : ""}`} aria-label="封じた妖怪">
      {show.map((f, i) => (
        <li key={i} className={f.gold ? "hy-golden" : ""} style={{ animationDelay: `${FIRST + i * STEP}ms`, rotate: `${((i * 5) % 7) - 3}deg` }}>
          <div>{ready && <Token yokai={f.id} />}</div>
          <span>{f.name}</span>
        </li>
      ))}
      {foes.length > show.length && (
        <li className="hy-rest" style={{ animationDelay: `${FIRST + show.length * STEP}ms` }}>
          ほか<b>{foes.length - show.length}体</b>
        </li>
      )}
    </ul>
  );
}

/** もらった霊玉。お札から霊玉が飛んできて、数が増える */
export function GemCount({ n, sealed }: { n: number; sealed: number }) {
  const num = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const e = num.current;
    if (!e || n <= 0 || calm()) return;
    let raf = 0;
    const wait = sealed ? landed(sealed) : 300;
    const from = performance.now() + wait;
    e.textContent = "+0";
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - from) / 700));
      e.textContent = `+${Math.round(n * (1 - (1 - k) ** 3))}`;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => (raf = requestAnimationFrame(step)), wait);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      e.textContent = `+${n}`;
    };
  }, [n, sealed]);
  return (
    <dd>
      <span className="sr-only">{n}個</span>
      <span aria-hidden="true" className="hy-gemnum">
        <GemMark />
        <span ref={num}>{`+${n}`}</span>
        {sealed > 0 &&
          Array.from({ length: 9 }, (_, i) => (
            <i key={i} className="hy-fly" style={{ "--x": `${-250 + ((i * 97) % 270)}px`, "--y": `${-420 + ((i * 53) % 120)}px`, animationDelay: `${landed(sealed) - 600 + i * 70}ms` } as React.CSSProperties}>
              <GemMark />
            </i>
          ))}
      </span>
    </dd>
  );
}

/** 次に戦う相手と、残りの体力 */
export const NextFoe = ({ id, name, hp, max, label }: { id: FoeId; name: string; hp: number; max: number; label: string }) => (
  <div className="hy-nextfoe">
    <Token yokai={id} />
    <p>
      <small>{label}</small>
      <b>{name}</b>
    </p>
    <div className="hy-hpline">
      <div className="hy-meter hy-hp">
        <i style={{ width: `${(hp / max) * 100}%` }} />
      </div>
      <span>
        体力 {hp}/{max}
      </span>
    </div>
  </div>
);
