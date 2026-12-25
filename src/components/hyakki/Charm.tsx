import type { Charm } from "@/lib/hyakki-data";

/** 護符の絵：紙に筆の字と朱の印。off＝まだ持っていない */
export const CharmIcon = ({ c, off = false }: { c: Charm; off?: boolean }) => (
  <span className={`hy-fu ${off ? "hy-fu-off" : ""}`} aria-hidden="true">
    <b className="hy-brush">{c.name}</b>
  </span>
);
