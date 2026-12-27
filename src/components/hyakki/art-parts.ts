/** 武器と宝物の絵で使いまわす部品 */
export const bow = (wood: string, wrap: string, string = "#fff") =>
  `<path d="M22 104C74 100 102 70 104 18" stroke="${wood}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M52 96C58 92 68 84 74 77" stroke="${wrap}" stroke-width="9" fill="none"/><path d="M34 102L42 100M84 62L90 54M97 40L100 32" stroke="${wrap}" stroke-width="7"/><path d="M22 104L104 18" stroke="${string}" stroke-width="1.8"/>`;
export const arrow = (shaft: string, tip: string, feather: string) =>
  `<path d="M20 30L92 94" stroke="${shaft}" stroke-width="4" stroke-linecap="round"/><path d="M99 101L78 94 90 81Z" fill="${tip}"/><path d="M20 30L18 45 30 52 33 41ZM20 30L35 26 43 37 33 41Z" fill="${feather}"/>`;
export const diag = (inner: string) => `<g transform="rotate(-45 60 60)">${inner}</g>`;
export const beads = (pts: number[][], r: number, fill: string) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join("");
/**
 * 絵の中の色の名前（id と url(#…)）に印を付けて、その絵だけの物にする。
 * iPhone では、色を別の SVG から借りると、絵を入れかえたときに塗りが消える（12-27、妖怪の体が消えて目だけになった）
 */
export const own = (art: string, tag: string | number) => art.replace(/( id="|url\(#)([\w-]+)/g, `$1$2-${tag}`);
