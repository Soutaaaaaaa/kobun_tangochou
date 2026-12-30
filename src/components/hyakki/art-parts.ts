/** 妖怪・場所の絵などで使いまわす部品 */
/**
 * 絵の中の色の名前（id と url(#…)）に印を付けて、その絵だけの物にする。
 * iPhone では、色を別の SVG から借りると、絵を入れかえたときに塗りが消える（12-27、妖怪の体が消えて目だけになった）
 */
export const own = (art: string, tag: string | number) => art.replace(/( id="|url\(#)([\w-]+)/g, `$1$2-${tag}`);
