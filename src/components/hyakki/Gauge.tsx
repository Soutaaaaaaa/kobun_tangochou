"use client";

import { STYLES, type Bent, type Blow, type Look, type WeaponId } from "@/lib/hyakki";

/** 武器の得意の印（5種類）。装備を選ぶ画面だけで使う */
const MARKS: Record<Bent, string> = {
  hit: "M13 2 5 13h6l-1 9 9-12h-6z",
  grow: "M4 20v-5M10 20V11M16 20V7M22 20V3",
  word: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14",
  guard: "M12 2 4 5v6c0 5 3 9 8 11 5-2 8-6 8-11V5z",
  foe: "M4 3c0 5 2 7 4 8M20 3c0 5-2 7-4 8M12 8c-4 0-7 3-7 7s3 7 7 7 7-3 7-7-3-7-7-7zM9 14h.01M15 14h.01",
};
export function Mark({ bent }: { bent: Bent }) {
  return (
    <svg className="hy-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={MARKS[bent]} />
    </svg>
  );
}
const BENTS = Object.keys(STYLES) as Bent[];
export const bentOf = (id: WeaponId) => BENTS.find((b) => STYLES[b].ids.includes(id))!;

/** 1戦の1枚ごとのダメージ。now を渡すと、今の装備を後ろにうすく出す */
export function Bars({ look, now }: { look: Look; now?: Look }) {
  const top = Math.max(1, ...look.blows.map((b) => b.dmg), ...(now?.blows ?? []).map((b) => b.dmg));
  const peak = look.blows.reduce((a, b, i, all) => (b.dmg > all[a].dmg ? i : a), 0);
  const n = look.blows.filter((b) => !b.back).length;
  const tall = (b?: Blow) => `${((b?.dmg ?? 0) / top) * 100}%`;
  return (
    <div
      className="hy-bars"
      role="img"
      aria-label={`1枚ごとのダメージ。${look.blows.map((b, i) => `${b.back ? "取り返し" : `${i + 1}枚目`}${b.miss ? "まだ" : `${b.dmg}${b.big ? "会心" : ""}`}`).join("、")}`}
    >
      {look.blows.map((b, i) => (
        <span key={i} className={i === n ? "hy-gap" : ""}>
          {now && <i className="hy-ghost" style={{ height: tall(now.blows[i]) }} />}
          {b.miss ? <em>×</em> : <i className={b.big ? "hy-crit" : ""} style={{ height: tall(b) }} />}
          {i === peak && <b style={{ bottom: tall(b) }}>{b.dmg}</b>}
        </span>
      ))}
    </div>
  );
}

export function BarKey({ ghost }: { ghost?: boolean }) {
  return (
    <p className="hy-key">
      <span><i />ふつう</span>
      <span><i className="hy-crit" />会心など</span>
      <span>× まだ</span>
      {ghost && <span><i className="hy-ghost" />今の装備</span>}
    </p>
  );
}

/** 今の装備との差。同じ所までは紫、増える分は緑、減る分は赤 */
export function Diff({ label, now, then }: { label: string; now: number; then: number }) {
  const d = then - now;
  const top = Math.max(1, now, then);
  return (
    <div className="hy-diff">
      <span>{label}</span>
      <div aria-hidden="true">
        <i style={{ width: `${(Math.max(0, Math.min(now, then)) / top) * 100}%` }} />
        {d !== 0 && <i className={d > 0 ? "hy-plus" : "hy-minus"} style={{ width: `${(Math.abs(d) / top) * 100}%` }} />}
      </div>
      <b>{d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "同じ"}</b>
    </div>
  );
}
