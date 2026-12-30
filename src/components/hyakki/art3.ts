/** 武器の絵（ukiyoe1〜3）と宝物の絵（ukiyoe4・5）のまとめ役。金・ダイヤ・虹の版は、同じ絵の明るさに色を当て直して作る */
import type { ItemId } from "@/lib/hyakki";
import { held } from "./ukiyoe";
import { SCENES1 } from "./ukiyoe1";
import { SCENES2 } from "./ukiyoe2";
import { SCENES3 } from "./ukiyoe3";
import { TREASURE_SCENES1 } from "./ukiyoe4";
import { TREASURE_SCENES2 } from "./ukiyoe5";

/** 武器と宝物の絵。1枚が大きいので、使うときに作る */
const SCENES: Record<ItemId, () => string> = { ...SCENES1, ...SCENES2, ...SCENES3, ...TREASURE_SCENES1, ...TREASURE_SCENES2 };

/** 金（1）・ダイヤ（2）・虹（3）の絵の上でまたたく星 [中心x, 中心y, 半径]。絵の中では動かさず、ItemIcon が1つずつ別の層で重ねる */
export const STAR: Record<1 | 2 | 3, [number, number, number]> = { 1: [98, 26, 13], 2: [98, 24, 17], 3: [98, 24, 19] };
/** 明るさ（0・¼・½・¾・1）ごとの色 [赤, 緑, 青]。あいだの明るさは、両どなりを混ぜる */
const RAMP: Record<1 | 2 | 4, number[][]> = {
  1: [[0.36, 0.72, 0.96, 1, 1], [0.16, 0.42, 0.72, 0.88, 0.98], [0.02, 0.06, 0.16, 0.45, 0.82]],
  2: [[0.1, 0.22, 0.45, 0.8, 1], [0.22, 0.58, 0.88, 0.98, 1], [0.58, 0.92, 1, 1, 1]],
  4: [[0.06, 0.13, 0.2, 0.27, 0.34], [0.04, 0.1, 0.16, 0.23, 0.3], [0.1, 0.18, 0.26, 0.34, 0.42]],
};
/** 虹の色のならび（色相の角度）。左下（柄）から右上（切っ先）へ流れる */
const HUES = [352, 28, 50, 135, 192, 245, 305];
/** 虹の版は、明るさを STEPS 段に分け、段ごとに「同じ明るさの虹」のぼかしで塗る */
const STEPS = 12;
const hsl = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => Math.round(255 * (l - a * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - ((n + h / 30) % 12), 1)))).toString(16).padStart(2, "0")).join("");
};
const rainbow = (id: string, s: number, l: number, line: string) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${line}>${HUES.map((h, k) => `<stop offset="${Math.round((k / (HUES.length - 1)) * 100)}%" stop-color="#${hsl(h, s, l)}"/>`).join("")}</linearGradient>`;
/** 虹の版のふち */
const RIM = `<defs>${rainbow("rf", 0.8, 0.74, 'x1="-6" y1="126" x2="126" y2="-6"')}</defs>`;
type Mat = [number, number, number, number, number, number];
const mul = ([a, b, c, d, e, f]: Mat, [g, h, i, j, k, l]: Mat): Mat => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
/** transform の文字を、行列に直す */
function matOf(text: string): Mat {
  let m: Mat = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [x = 0, y, z] = args.trim().split(/[\s,]+/).map(Number);
    const r = (x * Math.PI) / 180;
    if (name === "matrix") m = mul(m, args.trim().split(/[\s,]+/).map(Number) as Mat);
    else if (name === "translate") m = mul(m, [1, 0, 0, 1, x, y ?? 0]);
    else if (name === "scale") m = mul(m, [x, 0, 0, y ?? x, 0, 0]);
    else if (name === "skewX") m = mul(m, [1, 0, Math.tan(r), 1, 0, 0]);
    else if (name === "rotate") m = mul(mul(mul(m, [1, 0, 0, 1, y ?? 0, z ?? 0]), [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), [1, 0, 0, 1, -(y ?? 0), -(z ?? 0)]);
  }
  return m;
}
let made3 = 0;
/** 虹で塗りかえる。部品ごとの回転や移動を打ち消したぼかしを使い、全体に1本の虹が通るようにする */
function rainbowArt(art: string): string {
  const no = ++made3; // 1枚の絵の中で2回塗りかえることがあるので、ぼかしの名前を重ねない
  const defs = new Map<string, [string, string]>();
  const paint = (hex: string, m: Mat) => {
    const l = Math.round(light(hex) * STEPS);
    const key = `${l} ${m.map((x) => x.toFixed(3))}`;
    let hit = defs.get(key);
    if (!hit) {
      const [a, b, c, d, e, f] = m;
      const t = a * d - b * c || 1e-6;
      const back = [d / t, -b / t, -c / t, a / t, (c * f - d * e) / t, (b * e - a * f) / t].map((x) => Math.round(x * 1e4) / 1e4).join(" ");
      const at = l / STEPS;
      const id = `r${no}-${defs.size}`;
      // 明るい所は白く、暗い所は濃い色にして、刃の光やふちの線を残す
      defs.set(key, (hit = [id, rainbow(id, 0.45 + 0.35 * at, 0.13 + 0.8 * at, `x1="16" y1="104" x2="104" y2="16" gradientTransform="matrix(${back})"`)]));
    }
    return `url(#${hit[0]})`;
  };
  const stack: Mat[] = [[1, 0, 0, 1, 0, 0]];
  const out = art.replace(/<(\/?)(\w+)([^>]*?)(\/?)>/g, (_, end: string, name: string, attrs: string, self: string) => {
    if (end) {
      stack.pop();
      return `</${name}>`;
    }
    if (name === "stop") return _; // 先に塗りかえた部品のぼかしの色は、そのまま残す
    const own = attrs.match(/ transform="([^"]*)"/);
    const m = own ? mul(stack[stack.length - 1], matOf(own[1])) : stack[stack.length - 1];
    if (!self) stack.push(m);
    return `<${name}${attrs.replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (_a, c: string) => `"${paint(c, m)}"`)}${self}>`;
  });
  return `<g fill="${paint("000", stack[0])}">${out}</g><defs>${[...defs.values()].map((x) => x[1]).join("")}</defs>`;
}
/** 色の明るさ（0〜1） */
const light = (hex: string) => {
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16) / 255);
  return 0.34 * r + 0.5 * g + 0.16 * b;
};
function tint(hex: string, v: 1 | 2 | 4): string {
  const at = light(hex) * 4;
  const k = Math.min(3, Math.floor(at));
  return `#${RAMP[v].map((t) => Math.round((t[k] + (t[k + 1] - t[k]) * (at - k)) * 255).toString(16).padStart(2, "0")).join("")}`;
}
const MADE = new Map<string, string>();
/**
 * 金（1）・ダイヤ（2）・虹（3）の版と、まだ持っていない物の暗い版（4）。絵の色を1つずつ、明るさに合わせた色に置きかえる。
 * SVG の filter は使わない：iPhone では粗い画像にしてから引きのばされ、大きく出すとガビガビになる
 */
function variantArt(art: string, v: 1 | 2 | 3 | 4): string {
  const key = v + art;
  let made = MADE.get(key);
  // 色の指定がない所は黒なので、黒を置きかえた色を外側に付けておく
  if (!made) MADE.set(key, (made = v === 3 ? rainbowArt(art) : `<g fill="${tint("000", v)}">${art.replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (_, c: string) => `"${tint(c, v)}"`)}</g>`));
  return made;
}

/** 場面の中では小さい宝物を、背景なしで出すときに寄せる枠（戦いの印は28pxしかない） */
const CLOSE: Partial<Record<ItemId, string>> = { kusuri: "33 24 56 56", koyasu: "26 50 72 72", tama: "0 34 76 76", mari: "18 13 74 74" };
const TILES = new Map<string, string>();
/**
 * 武器・宝物の絵を、<img> の src に入れる文字にする。1枚に線が100本ほどあるので、画面に直に置かず画像として出す
 * （一覧で何十本も並べても、部品の数が増えず軽い）。bare は、背景のない、その物だけの絵（手に持つときと、戦いの印）
 */
export function itemTile(id: ItemId, v: 0 | 1 | 2 | 3 | 4, bare = false): string {
  const key = `${v}${bare ? "-" : "+"}${id}`;
  let made = TILES.get(key);
  if (!made) {
    // 金・ダイヤ・虹の版は、武器・宝物の所だけ塗りかえて、細いふちを付ける（場面まで塗ると、ぎらついて見える）
    held.tint = (a) => (v && v < 4 ? variantArt(a, v) : a);
    let art = SCENES[id]();
    if (bare) art = held.art; // 場面を描くと、その物だけの絵がここに残る
    else if (v === 4) art = variantArt(art, 4);
    else if (v) art += `<rect x="-4" y="-4" width="128" height="128" rx="15.5" fill="none" stroke="${["", "#e3b04b", "#a9dcf5", "url(#rf)"][v]}" stroke-width="4"/><rect x="-1.4" y="-1.4" width="122.8" height="122.8" rx="13" fill="none" stroke="#1d1a26" stroke-width="1.2"/>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='528' height='528' viewBox='${(bare && CLOSE[id]) || "-6 -6 132 132"}'>${((v === 3 ? RIM : "") + art).replace(/"/g, "'")}</svg>`;
    TILES.set(key, (made = `data:image/svg+xml,${svg.replace(/[%#<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`));
  }
  return made;
}
