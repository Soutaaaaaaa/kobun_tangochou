/** おみくじの宝物の絵（120×120）と、武器の絵（ukiyoe1〜3）のまとめ役。金・ダイヤの版は、同じ絵の明るさに色を当て直して作る */
import type { TreasureId, WeaponId } from "@/lib/hyakki-save";
import { TREASURE_ART } from "./art2";
import { beads } from "./art-parts";
import { TREASURES4 } from "./art4";
import { TREASURES6 } from "./art6";
import { held } from "./ukiyoe";
import { SCENES1 } from "./ukiyoe1";
import { SCENES2 } from "./ukiyoe2";
import { SCENES3 } from "./ukiyoe3";

const TREASURES3: Partial<Record<TreasureId, string>> = {
  takimono: `<path d="M50 40C40 28 60 22 50 6M70 40C62 30 80 22 72 10" stroke="#e8dcff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/><path d="M34 46H86L92 56H28Z" fill="#ffc94d"/><path d="M42 46V52M52 46V52M62 46V52M72 46V52" stroke="#7a3b2a" stroke-width="4"/><path d="M20 56H100C102 84 86 98 60 98S18 84 20 56Z" fill="#46307c"/><path d="M26 66C40 72 80 72 94 66" stroke="#ffc94d" stroke-width="4" fill="none"/><circle cx="60" cy="80" r="8" fill="#e0476c"/><path d="M34 92L28 112H40L46 96ZM86 92L92 112H80L74 96Z" fill="#ffc94d"/>`,
  sai: `<g transform="rotate(-12 44 72)"><rect x="12" y="42" width="60" height="60" rx="10" fill="#fff4e2"/><path d="M12 52H22V102H22A10 10 0 0 1 12 92Z" fill="#e2c7a4"/><circle cx="44" cy="72" r="11" fill="#e0263f"/></g><g transform="rotate(14 86 40)"><rect x="62" y="16" width="46" height="46" rx="8" fill="#fff4e2"/><path d="M62 24H70V62A8 8 0 0 1 62 54Z" fill="#e2c7a4"/><g fill="#2b1b45"><circle cx="78" cy="29" r="4.5"/><circle cx="96" cy="29" r="4.5"/><circle cx="87" cy="39" r="4.5"/><circle cx="78" cy="49" r="4.5"/><circle cx="96" cy="49" r="4.5"/></g></g>`,
  mari: `<circle cx="60" cy="58" r="46" fill="#fff0dc"/><path d="M60 12C34 30 34 86 60 104 86 86 86 30 60 12Z" fill="#e9c79a"/><path d="M16 46C36 60 84 60 104 46L106 62C84 76 36 76 14 62Z" fill="#8a4a22"/><path d="M22 53H98" stroke="#ffc94d" stroke-width="3" stroke-dasharray="6 5"/><circle cx="60" cy="58" r="10" fill="#e0476c"/><path d="M60 68C54 86 48 98 44 114M62 68C66 88 72 100 78 114" stroke="#c4365a" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  saeda: `<g transform="rotate(-32 60 60)"><rect x="-6" y="50" width="132" height="18" rx="9" fill="#5a2a1c"/><path d="M0 54H120" stroke="#a9623a" stroke-width="3"/><path d="M8 50V68M26 50V68M108 50V68" stroke="#ffc94d" stroke-width="5"/><g fill="#1c0a14"><ellipse cx="36" cy="59" rx="6" ry="4.5"/><circle cx="58" cy="59" r="3.6"/><circle cx="69" cy="59" r="3.6"/><circle cx="80" cy="59" r="3.6"/><circle cx="91" cy="59" r="3.6"/></g></g><path d="M20 82C30 88 36 98 34 112 20 110 12 98 20 82ZM36 84C48 84 58 92 60 104 46 106 36 98 36 84Z" fill="#46b878"/>`,
  fusego: `<path d="M12 104C12 50 32 26 60 26S108 50 108 104Z" fill="#ffd9a0" opacity=".32"/><path d="M12 104C12 50 32 26 60 26S108 50 108 104M36 104C36 60 46 34 60 26 74 34 84 60 84 104M60 26V104M18 74H102M28 48H92" stroke="#c98443" stroke-width="5" fill="none"/><rect x="8" y="98" width="104" height="10" rx="5" fill="#8a4a22"/><circle cx="60" cy="24" r="7" fill="#e0476c"/><path d="M42 98C38 82 48 72 60 74 72 70 82 80 88 76 86 90 78 98 70 98Z" fill="#a8623a"/><path d="M46 92C50 84 60 86 66 92L60 98H48Z" fill="#fff0dc"/><circle cx="52" cy="82" r="3" fill="#1c0a14"/><path d="M42 84L33 88 43 91Z" fill="#ffc94d"/>`,
  kakuremino: `<path d="M60 8C78 8 86 20 88 32L108 84 98 82 100 102 88 94 86 114 74 102 66 116 58 104 46 116 42 100 28 110 28 92 12 96 16 80 6 78 32 32C34 20 42 8 60 8Z" fill="#d9b866"/><path d="M60 14C74 14 80 24 82 34L60 44 38 34C40 24 46 14 60 14Z" fill="#8f6a2a"/><path d="M42 44L22 86M52 48L40 98M62 48L60 102M72 48L80 98M80 44L96 82" stroke="#8f6a2a" stroke-width="3.5" stroke-linecap="round"/><path d="M34 50C50 60 70 60 86 50M28 68C48 80 72 80 92 68" stroke="#e0263f" stroke-width="4" fill="none"/>`,
  sessho: `<ellipse cx="60" cy="104" rx="54" ry="11" fill="#8f7bff" opacity=".5"/><path d="M20 102L12 70 30 34 56 14 84 24 106 60 100 102Z" fill="#5d5474"/><path d="M56 14L84 24 74 54 44 48 30 34Z" fill="#8d83a8"/><path d="M12 70L30 34 44 48 38 102H20Z" fill="#463e5c"/><path d="M74 54L66 74 78 86 70 102" stroke="#c46bff" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M48 66L58 70 50 74ZM88 62L78 68 87 72Z" fill="#ffd34d"/><path d="M14 40C6 30 18 24 10 12M104 36C112 26 100 20 108 8" stroke="#c46bff" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  seizan: `<g transform="rotate(-28 60 60)"><path d="M54 6H66L68 46C88 56 92 84 80 100 72 110 48 110 40 100 28 84 32 56 52 46Z" fill="#1f4d6b"/><path d="M53 50C40 60 36 84 46 96 54 102 66 102 74 96 84 84 80 60 67 50Z" fill="#3f8fa8"/><path d="M38 90C46 72 52 80 58 70S74 72 82 88C78 100 68 104 60 104S42 102 38 90Z" fill="#2f7d5b"/><circle cx="68" cy="62" r="7" fill="#ffe9a8"/><path d="M56 10V94M60 10V94M64 10V94" stroke="#fff" stroke-width="1.3"/><path d="M42 14H78M42 24H78" stroke="#ffc94d" stroke-width="5" stroke-linecap="round"/><rect x="46" y="90" width="28" height="6" rx="3" fill="#ffc94d"/></g>`,
  kagami: `<g stroke="#ffe9a8" stroke-width="4" stroke-linecap="round"><path d="M60 -2V6M60 114V122M-2 60H6M114 60H122M16 16L22 22M98 98L104 104M104 16L98 22M22 98L16 104"/></g><path d="M60 10L74 18 90 16 95 31 108 41 104 57 109 72 97 82 93 97 77 98 65 108 52 101 36 102 29 88 15 80 18 64 11 50 23 39 26 24 42 21Z" fill="#c9962f"/><circle cx="60" cy="59" r="37" fill="#ffd97a"/><circle cx="60" cy="59" r="30" fill="#dff6ff"/><path d="M36 66A26 26 0 0 1 72 36L46 80A26 26 0 0 1 36 66Z" fill="#fff"/><circle cx="60" cy="59" r="30" fill="none" stroke="#8a5a1c" stroke-width="3"/>`,
  magatama: `<path d="M22 28C34 2 86 2 98 28" stroke="#ffd34d" stroke-width="4" fill="none"/>${beads([[24, 28], [36, 16], [84, 16], [96, 28]], 6, "#e0263f")}<path d="M66 18C94 20 106 48 94 74 84 98 54 114 30 104 24 101 26 95 32 95 52 95 62 84 60 74 38 72 30 54 36 38 41 25 53 17 66 18Z" fill="#23a06a"/><path d="M68 25C86 28 96 48 87 70 80 86 64 98 48 101 64 92 72 80 70 66 50 66 40 54 44 41 48 30 57 24 68 25Z" fill="#7ff0b8"/><circle cx="62" cy="42" r="8" fill="#0f4a38"/><path d="M78 36C84 44 85 54 82 62" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  kusuri: `<path d="M4 116L38 72 48 80 60 66 72 80 82 72 116 116Z" fill="#46548f"/><path d="M38 72L48 80 60 66 72 80 82 72 74 62H46Z" fill="#eaf2ff"/><path d="M60 62C44 46 74 36 58 20 50 10 62 4 60 -4" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".6"/><path d="M48 30H72V42C90 48 94 66 88 80 84 90 74 94 60 94S36 90 32 80C26 66 30 48 48 42Z" fill="#fff0cf"/><path d="M33 62C46 70 74 70 87 62 91 76 84 90 60 90S29 76 33 62Z" fill="#c46bff"/><path d="M46 24H74V34H46Z" fill="#e0263f"/><path d="M44 36H76" stroke="#ffc94d" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="76" r="4" fill="#fff" opacity=".8"/><circle cx="68" cy="72" r="3" fill="#fff" opacity=".8"/>`,
};

export const TREASURES = { ...TREASURE_ART, ...TREASURES3, ...TREASURES4, ...TREASURES6 } as Record<TreasureId, string>;
/** 武器の絵。1枚が大きいので、使うときに作る */
const SCENES: Record<WeaponId, () => string> = { ...SCENES1, ...SCENES2, ...SCENES3 };

/** 金（1）・ダイヤ（2）の絵の上でまたたく星 [中心x, 中心y, 半径]。絵の中では動かさず、ItemIcon が1つずつ別の層で重ねる */
export const STARS: Record<1 | 2, [number, number, number][]> = { 1: [[98, 26, 13], [24, 90, 9]], 2: [[98, 24, 17], [22, 88, 12], [82, 96, 9], [26, 26, 8]] };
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
 * 金（1）・ダイヤ（2）の版と、まだ持っていない武器の暗い版（3）。絵の色を1つずつ、明るさに合わせた金・ダイヤの色に置きかえる。
 * SVG の filter は使わない：iPhone では粗い画像にしてから引きのばされ、大きく出すとガビガビになる
 */
export function variantArt(art: string, v: 1 | 2 | 3): string {
  const key = v + art;
  let made = MADE.get(key);
  // 色の指定がない所は黒なので、黒を置きかえた色を外側に付けておく
  if (!made) MADE.set(key, (made = `<g fill="#${tint("000", v)}">${art.replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (_, c: string) => `"#${tint(c, v)}"`)}</g>`));
  return made;
}

const TILES = new Map<string, string>();
/**
 * 武器の絵を、<img> の src に入れる文字にする。1枚に線が100本ほどあるので、画面に直に置かず画像として出す
 * （一覧で何十本も並べても、部品の数が増えず軽い）。bare は、背景のない武器だけの絵（手に持つとき）
 */
export function weaponTile(id: WeaponId, v: 0 | 1 | 2 | 3, bare = false): string {
  const key = `${v}${bare ? "-" : "+"}${id}`;
  let made = TILES.get(key);
  if (!made) {
    // 金・ダイヤの版は、武器の所だけ塗りかえて、細いふちを付ける（場面まで塗ると、ぎらついて見える）
    held.tint = (a) => (v === 1 || v === 2 ? variantArt(a, v) : a);
    let art = SCENES[id]();
    if (bare) art = held.art; // 場面を描くと、その武器だけの絵がここに残る
    else if (v === 3) art = variantArt(art, 3);
    else if (v) art += `<rect x="-4" y="-4" width="128" height="128" rx="15.5" fill="none" stroke="${v > 1 ? "#a9dcf5" : "#e3b04b"}" stroke-width="4"/><rect x="-1.4" y="-1.4" width="122.8" height="122.8" rx="13" fill="none" stroke="#1d1a26" stroke-width="1.2"/>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='528' height='528' viewBox='-6 -6 132 132'>${art.replace(/"/g, "'")}</svg>`;
    TILES.set(key, (made = `data:image/svg+xml,${svg.replace(/[%#<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`));
  }
  return made;
}
