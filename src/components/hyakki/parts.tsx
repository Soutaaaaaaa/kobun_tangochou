"use client";

import { memo, useCallback, useRef } from "react";
import { ONCE_BOOST, TYPE_BOOST, VARIANTS, isLimited, isWeapon, itemOf, learnedTotal, rankOf, type ItemId, type Variant } from "@/lib/hyakki";
import type { ProgressMap } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { STARS, TREASURES, variantArt, weaponTile } from "./art3";

/** 動きを減らす設定か */
export const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 運ごとの番号（小吉1・吉2・大吉3・超大吉4・限定5）。色は hyakki.css の .hy-r1〜.hy-r5 */
export const rarity = (id: ItemId) => (isLimited(id) ? 5 : { 小吉: 1, 吉: 2, 大吉: 3, 超大吉: 4 }[itemOf(id).luck]);
/** 霊玉の絵 */
export const GemMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 1C14 4 21 8 21 14.500A9 8.500 0 0 1 3 14.500C3 8 10 4 12 1Z" fill="#7a4dff" />
    <path d="M12 6C13 8.500 17.500 11 17.500 15A5.500 5.500 0 0 1 6.500 15C6.500 11 11 8.500 12 6Z" fill="#c9a6ff" />
    <circle cx="10" cy="13.500" r="1.800" fill="#fff" />
  </svg>
);
/** 鬼神の角（覚醒の素材）の絵 */
export const HornMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 21C3 10 9 3 22 2 17 6 15 10 14 21Z" fill="#dfe6ff" stroke="#5a6bd0" strokeWidth="1.400" strokeLinejoin="round" />
    <path d="M14 21C14.500 12 17 6 22 2 14 5 10.500 11 10 21Z" fill="#9fb4ff" />
    <path d="M4 16.500L14 17.500M6 11.500L14.800 13" stroke="#5a6bd0" strokeWidth="1.300" />
  </svg>
);
/** 持っている霊玉 */
export const Gems = ({ n }: { n: number }) => (
  <b className="hy-gems" role="img" aria-label={`霊玉 ${n}`}>
    <GemMark />
    {n}
  </b>
);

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
  const [{ hyakkiType, hyakkiOnce }, set] = useSettings();
  return (
    <div className="hy-modes">
    <div className="hy-tabs hy-mode" role="group" aria-label="戦い方">
      <button aria-pressed={!hyakkiType} onClick={() => set({ hyakkiType: false })}>
        カード
      </button>
      <button aria-pressed={hyakkiType} onClick={() => set({ hyakkiType: true })}>
        タイプ<small>攻撃{hyakkiOnce ? ONCE_BOOST : TYPE_BOOST}倍</small>
      </button>
    </div>
      {hyakkiType && <OnceSwitch />}
    </div>
  );
}

/** 一発勝負の切り替え（タイプのときだけ使う） */
export function OnceSwitch() {
  const [{ hyakkiOnce }, set] = useSettings();
  return (
    <button className="hy-once" role="switch" aria-checked={hyakkiOnce} onClick={() => set({ hyakkiOnce: !hyakkiOnce })}>
      <i aria-hidden="true" />
      <b>一発勝負</b>
      <span>1回まちがえたら「まだ」{!hyakkiOnce && `。攻撃${ONCE_BOOST}倍`}</span>
    </button>
  );
}

/** inert＝上に札が出ていて、後ろになっているとき。本物の inert は、切り替えるたびに中の全部を計算し直して重いので、読み上げから外すだけにする（押すのは .hy-veil、キーボードは Panel が止める） */
export function Sheet({ title, right, inert, onClose, children }: { title: string; right?: React.ReactNode; inert?: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="hy-sheet" aria-hidden={inert || undefined}>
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

/** 覚醒した武器の後ろに出す光。2段階目は、青白い光を内側に重ねる */
const AURA = `${Array.from({ length: 12 }, (_, k) => `<path transform="rotate(${k * 30} 60 60)" d="M56 26L60 ${k % 2 ? -4 : 6} 64 26Z" fill="${k % 2 ? "#ffe08a" : "#ff7a4d"}"/>`).join("")}<circle cx="60" cy="60" r="40" fill="#ff7a4d" opacity=".28"/>`;
const AURA2 = `${Array.from({ length: 16 }, (_, k) => `<path transform="rotate(${k * 22.5} 60 60)" d="M${k % 2 ? 57 : 55} 26L60 ${k % 2 ? 4 : -6} ${k % 2 ? 63 : 65} 26Z" fill="${k % 2 ? "#ff8ae0" : "#8fd0ff"}"/>`).join("")}<circle cx="60" cy="60" r="44" fill="#7a8cff" opacity=".4"/><circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 9"/>`;
/** 絵の枠（-6〜126）の中の位置を、％に直す */
const pc = (x: number) => `${(x / 132) * 100}%`;
const FULL = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
/** 武器・宝物の絵。v＝1は金、2はダイヤの版（武器は、武器の所だけを塗りかえる） */
export const ItemIcon = memo(function ItemIcon({ id, v = 0, dark, up = 0, bare }: { id: ItemId; v?: Variant; dark?: boolean; /** 覚醒の段階 */ up?: number; /** 武器だけを、背景なしで出す（手に持つとき） */ bare?: boolean }) {
  const tile = isWeapon(id);
  const art = tile ? "" : v && !dark ? variantArt(TREASURES[id], v) : TREASURES[id];
  if (!tile && (dark || (!v && !up))) return <svg className="hy-icon" viewBox="-6 -6 132 132" aria-hidden="true" style={dark ? { filter: "brightness(0) invert(.45)", opacity: 0.6 } : undefined} dangerouslySetInnerHTML={{ __html: art }} />;
  // 回る光とまたたく星は、1つずつ別の SVG にして、その SVG ごと動かす（1枚の SVG の中で動かすと、毎コマ絵が描き直しになって重い）
  return (
    <span className="hy-icon hy-live" aria-hidden="true">
      {up > 0 && <svg className="hy-aura" viewBox="-6 -6 132 132" style={FULL} dangerouslySetInnerHTML={{ __html: up > 1 ? AURA2 : AURA }} />}
      {tile ? (
        // ふだんは背景つきの1枚絵。まだ持っていない武器は、色をぬいて暗くする
        // eslint-disable-next-line @next/next/no-img-element
        <img className={bare ? "hy-tile hy-bare" : `hy-tile ${up ? "hy-up" : ""}`} src={weaponTile(id, dark ? 3 : v, bare)} alt="" draggable={false} />
      ) : (
        <svg className="hy-art" viewBox="-6 -6 132 132" style={FULL} dangerouslySetInnerHTML={{ __html: art }} />
      )}
      {v > 0 && !dark &&
        STARS[v as 1 | 2].slice(0, tile ? 1 : 4).map(([x, y, r], k) => (
          <svg key={k} className="hy-twinkle" viewBox="-1 -1 2 2" style={{ position: "absolute", left: pc(x - r + 6), top: pc(y - r + 6), width: pc(2 * r), height: pc(2 * r), animationDelay: `${-k * 0.7}s` }}>
            <path d="M0-1Q0 0 1 0Q0 0 0 1Q0 0-1 0Q0 0 0-1Z" fill="#fff" />
          </svg>
        ))}
    </span>
  );
});
export const VBadge = ({ v }: { v: Variant }) => (v ? <em className={`hy-v hy-v${v}`}>{VARIANTS[v].name}</em> : null);

/** 押しても入力欄のフォーカスが外れない（キーボードが閉じない）ボタン。使えないときも、フォーカスを外さないために disabled にはしない */
export function Keep({ onTap, className, disabled, pressed, children }: { onTap: () => void; className: string; disabled?: boolean; pressed?: boolean; children: React.ReactNode }) {
  const node = useRef<HTMLButtonElement | null>(null);
  // React の onTouchStart は preventDefault できないので、ここで直接止める
  const ref = useCallback((b: HTMLButtonElement | null) => {
    node.current?.removeEventListener("touchstart", stop);
    node.current = b;
    b?.addEventListener("touchstart", stop, { passive: false });
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      aria-disabled={disabled}
      aria-pressed={pressed}
      onMouseDown={(e) => e.preventDefault()}
      onTouchEnd={(e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        const r = e.currentTarget.getBoundingClientRect();
        if (t && t.clientX > r.left - 8 && t.clientX < r.right + 8 && t.clientY > r.top - 8 && t.clientY < r.bottom + 8 && !disabled) onTap();
      }}
      onClick={() => !disabled && onTap()}
    >
      {children}
    </button>
  );
}
const stop = (e: Event) => e.preventDefault();
