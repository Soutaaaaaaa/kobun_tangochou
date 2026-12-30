/** 武器の絵（ukiyoe1〜3）と宝物の絵（ukiyoe4・5）のまとめ役。金・ダイヤの版は、同じ絵の明るさに色を当て直して作る */
import type { ItemId } from "@/lib/hyakki";
import { held } from "./ukiyoe";
import { SCENES1 } from "./ukiyoe1";
import { SCENES2 } from "./ukiyoe2";
import { SCENES3 } from "./ukiyoe3";
import { TREASURE_SCENES1 } from "./ukiyoe4";
import { TREASURE_SCENES2 } from "./ukiyoe5";

/** 武器と宝物の絵。1枚が大きいので、使うときに作る */
const SCENES: Record<ItemId, () => string> = { ...SCENES1, ...SCENES2, ...SCENES3, ...TREASURE_SCENES1, ...TREASURE_SCENES2 };

/** 金（1）・ダイヤ（2）の絵の上でまたたく星 [中心x, 中心y, 半径]。絵の中では動かさず、ItemIcon が1つずつ別の層で重ねる */
export const STAR: Record<1 | 2, [number, number, number]> = { 1: [98, 26, 13], 2: [98, 24, 17] };
/** 明るさ（0・¼・½・¾・1）ごとの色 [赤, 緑, 青]。あいだの明るさは、両どなりを混ぜる */
const RAMP: Record<1 | 2 | 3, number[][]> = {
  1: [[0.36, 0.72, 0.96, 1, 1], [0.16, 0.42, 0.72, 0.88, 0.98], [0.02, 0.06, 0.16, 0.45, 0.82]],
  2: [[0.1, 0.22, 0.45, 0.8, 1], [0.22, 0.58, 0.88, 0.98, 1], [0.58, 0.92, 1, 1, 1]],
  3: [[0.06, 0.13, 0.2, 0.27, 0.34], [0.04, 0.1, 0.16, 0.23, 0.3], [0.1, 0.18, 0.26, 0.34, 0.42]],
};
function tint(hex: string, v: 1 | 2 | 3): string {
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16) / 255);
  const at = (0.34 * r + 0.5 * g + 0.16 * b) * 4;
  const k = Math.min(3, Math.floor(at));
  return RAMP[v].map((t) => Math.round((t[k] + (t[k + 1] - t[k]) * (at - k)) * 255).toString(16).padStart(2, "0")).join("");
}
const MADE = new Map<string, string>();
/**
 * 金（1）・ダイヤ（2）の版と、まだ持っていない物の暗い版（3）。絵の色を1つずつ、明るさに合わせた金・ダイヤの色に置きかえる。
 * SVG の filter は使わない：iPhone では粗い画像にしてから引きのばされ、大きく出すとガビガビになる
 */
function variantArt(art: string, v: 1 | 2 | 3): string {
  const key = v + art;
  let made = MADE.get(key);
  // 色の指定がない所は黒なので、黒を置きかえた色を外側に付けておく
  if (!made) MADE.set(key, (made = `<g fill="#${tint("000", v)}">${art.replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (_, c: string) => `"#${tint(c, v)}"`)}</g>`));
  return made;
}

/** 場面の中では小さい宝物を、背景なしで出すときに寄せる枠（戦いの印は28pxしかない） */
const CLOSE: Partial<Record<ItemId, string>> = { kusuri: "33 24 56 56", koyasu: "26 50 72 72", tama: "0 34 76 76", mari: "18 13 74 74" };
const TILES = new Map<string, string>();
/**
 * 武器・宝物の絵を、<img> の src に入れる文字にする。1枚に線が100本ほどあるので、画面に直に置かず画像として出す
 * （一覧で何十本も並べても、部品の数が増えず軽い）。bare は、背景のない、その物だけの絵（手に持つときと、戦いの印）
 */
export function itemTile(id: ItemId, v: 0 | 1 | 2 | 3, bare = false): string {
  const key = `${v}${bare ? "-" : "+"}${id}`;
  let made = TILES.get(key);
  if (!made) {
    // 金・ダイヤの版は、武器・宝物の所だけ塗りかえて、細いふちを付ける（場面まで塗ると、ぎらついて見える）
    held.tint = (a) => (v === 1 || v === 2 ? variantArt(a, v) : a);
    let art = SCENES[id]();
    if (bare) art = held.art; // 場面を描くと、その物だけの絵がここに残る
    else if (v === 3) art = variantArt(art, 3);
    else if (v) art += `<rect x="-4" y="-4" width="128" height="128" rx="15.5" fill="none" stroke="${v > 1 ? "#a9dcf5" : "#e3b04b"}" stroke-width="4"/><rect x="-1.4" y="-1.4" width="122.8" height="122.8" rx="13" fill="none" stroke="#1d1a26" stroke-width="1.2"/>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='528' height='528' viewBox='${(bare && CLOSE[id]) || "-6 -6 132 132"}'>${art.replace(/"/g, "'")}</svg>`;
    TILES.set(key, (made = `data:image/svg+xml,${svg.replace(/[%#<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`));
  }
  return made;
}
