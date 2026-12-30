"use client";

import { useState } from "react";
import type { ItemId } from "@/lib/hyakki";
import { ItemIcon, Keep } from "./parts";

/** 印の絵（24×24）。線だけで描く */
const ICON = {
  // しかけ
  kitsune: "M4 4L8 9H16L20 4 19 14 12 21 5 14ZM8.500 13H10M14 13H15.500",
  nekomata: "M17 15A8 8 0 1 1 10 4 6.500 6.500 0 0 0 17 15ZM16 4V8M14 6H18",
  oni: "M12 3L20 6V12C20 17 16 20 12 21 8 20 4 17 4 12V6ZM9 8L13 12 10 14 13 18",
  tsuchigumo: "M12 2V22M3.300 7L20.700 17M20.700 7L3.300 17M12 7L16.300 9.500V14.500L12 17 7.700 14.500V9.500Z",
  tengu: "M3 8H14A3 3 0 1 0 11 5M3 12H18A3 3 0 1 1 15 15M3 16H9A2.500 2.500 0 1 1 7 19",
  honki: "M12 2C13 7 18 9 18 15A6 6 0 0 1 6 15C6 12 8 11 8 8 10 9 11 11 11 13 13 10 13 6 12 2Z",
  // 妖術
  kekkai: "M12 2A10 10 0 1 0 12 22 10 10 0 1 0 12 2ZM12 5L16 17 6 9.500H18L8 17Z",
  mikiri: "M2 12C6 6 18 6 22 12 18 18 6 18 2 12ZM12 8V16",
  saisei: "M20 12A8 8 0 1 1 17 5.800M17 2V6H13M12 9V15M9 12H15",
  bunshin: "M9 4A3 3 0 1 0 9 10 3 3 0 1 0 9 4ZM3 20C3 15 6 13 9 13S15 15 15 20M15 5A3 3 0 0 1 16 10.500M18 13.500C20 15 21 17 21 20",
  noroi: "M12 3A7 7 0 0 0 8 16V20H16V16A7 7 0 0 0 12 3ZM9.500 10V11M14.500 10V11M11 20V17M13 20V17",
  fuin: "M6 11H18V21H6ZM8.500 11V7.500A3.500 3.500 0 0 1 15.500 7.500V11M12 15V17",
  kakushi: "M6 18A4 4 0 0 1 6 10 6 6 0 0 1 17.500 9 4.500 4.500 0 0 1 18 18ZM9 14H15",
  kyusho: "M12 4A8 8 0 1 0 12 20 8 8 0 1 0 12 4ZM12 1V7M12 17V23M1 12H7M17 12H23",
  teshita: "M6 9L4 3 9 6H15L20 3 18 9V14A6 6 0 0 1 6 14ZM9.500 12V13M14.500 12V13",
  henshin: "M4 9A8 8 0 0 1 19 7M19 3V7H15M20 15A8 8 0 0 1 5 17M5 21V17H9",
  hitokuchi: "M3 9C6 4 18 4 21 9L18 13 15 9 12 13 9 9 6 13ZM4 16C7 21 17 21 20 16",
  narisumashi: "M5 4C9 6 15 6 19 4V12C19 17 16 20 12 21 8 20 5 17 5 12ZM10 10A2 2 0 1 1 12 12V14M12 17V17.500",
  ikiryo: "M6 20V11A6 6 0 0 1 18 11V20L15 18 12 20 9 18ZM10 11V12M14 11V12",
  oowaza: "M12 2L14 8 20 5 17 11 22 14 16 15 17 21 12 17 7 21 8 15 2 14 7 11 4 5 10 8Z",
  // 決まり・そのほか
  notr: "M12 5L18 10 12 19 6 10ZM4 4L20 20",
  three: "M6 6L18 18M18 6L6 18",
  toki: "M7 3H17M7 21H17M8 3C8 9 16 9 16 15V21M16 3C16 9 8 9 8 15V21",
  ren: "M10 14A4 4 0 0 0 16 14L19 11A4 4 0 0 0 13 5L12 6M14 10A4 4 0 0 0 8 10L5 13A4 4 0 0 0 11 19L12 18",
  nigeru: "M3 12H15M11 7L16 12 11 17M20 5V19",
  me: "M2 12C6 6 18 6 22 12 18 18 6 18 2 12ZM12 9.500A2.500 2.500 0 1 0 12 14.500 2.500 2.500 0 1 0 12 9.500Z",
  hatsu: "M4 17A8 8 0 0 1 20 17M2 21H22M12 2V5M4 6L6 8M20 6L18 8",
  onryo: "M12 2C16 7 18 10 18 14A6 6 0 0 1 6 14C6 10 8 7 12 2ZM10 14V15M14 14V15",
  waza: "M4 4L20 20M20 4L4 20M3 17L7 21M21 17L17 21",
  yado: "M12 3L20 12 12 21 4 12ZM12 8L16 12 12 16 8 12Z",
  fuda: "M7 2H17V22H7ZM10 6H14M12 6V17M10 11H14",
} as const;
export type IconId = keyof typeof ICON;

/** 戦いの様子の印。絵・短い名前・数字か点で見せ、くわしい説明（text）は押すと出る */
export type Badge = {
  /** 絵。武器や宝物の力なら、その物の絵 */
  icon: IconId | { item: ItemId };
  name: string;
  /** くわしい説明 */
  text: string;
  /** 大きく出す短い数字（×2 など） */
  big?: string;
  /** 点の数 [ついている数, ぜんぶの数] */
  dots?: [number, number];
  /** good＝自分に得、bad＝じゃまをしている、off＝まだ効いていない */
  tone: "good" | "bad" | "off";
};

export const Glyph = ({ icon }: Pick<Badge, "icon">) =>
  typeof icon === "string" ? (
    <svg viewBox="0 0 24 24">
      <path d={ICON[icon]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <ItemIcon id={icon.item} bare />
  );

/** 印の並び。up＝説明を上に出す（下のほうに置くとき） */
export function Badges({ list, className = "", up }: { list: Badge[]; className?: string; up?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  return (
    <div className={`hy-bdgs ${className}`}>
      <Keep className="hy-bdg-row" onTap={() => setOpen(!open)} pressed={open}>
        {list.map((b, k) => (
          <span key={b.name + k} className={`hy-bdg hy-t-${b.tone}`}>
            <span aria-hidden="true">
              <Glyph icon={b.icon} />
              {b.big && <b>{b.big}</b>}
            </span>
            {b.dots && b.dots[1] > 1 && (
              <i aria-hidden="true">
                {Array.from({ length: b.dots[1] }, (_, n) => (
                  <u key={n} className={n < b.dots![0] ? "hy-lit" : ""} />
                ))}
              </i>
            )}
            <small aria-hidden="true">{b.name}</small>
            <span className="sr-only">{b.text}</span>
          </span>
        ))}
      </Keep>
      {open && (
        <Keep className={`hy-legend ${up ? "hy-legend-up" : ""}`} onTap={() => setOpen(false)}>
          {list.map((b, k) => (
            <span key={b.name + k}>
              <Glyph icon={b.icon} />
              <span>
                <b>{b.name}</b>
                {b.text}
              </span>
            </span>
          ))}
        </Keep>
      )}
    </div>
  );
}

/** 武器や宝物の強みの短い文（edgeNotes）を、印にする */
export function edgeBadge({ text, good, id }: { text: string; good: boolean; id?: ItemId | "duo" | "host" | "fu" }): Badge {
  const wait = text.match(/あと(\d+)(枚|連|回)/);
  const x = text.match(/([\d.]+)倍/);
  const plus = text.match(/\+(\d+)%/);
  const big = wait && !good ? `あと${wait[1]}` : x ? `×${x[1]}` : plus ? `+${plus[1]}%` : /会心/.test(text) ? "会心" : undefined;
  const head = text.includes("　") ? text.split("　")[0] : /すばや/.test(text) ? "速く" : "";
  const name = head.length > 5 ? "" : head;
  return { icon: id === "duo" ? "waza" : id === "host" ? "yado" : id === "fu" || !id ? "fuda" : { item: id }, name, text, big, tone: good ? "good" : "off" };
}
