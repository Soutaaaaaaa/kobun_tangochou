/** 百鬼夜行モードの、都の背景（390×800）と武器の絵（SVG の中身）。妖怪は foes.ts */
import type { WeaponId } from "@/lib/hyakki-save";
import { own } from "./art-parts";

export const DEFS = `<defs>
<linearGradient id="hy-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="800"><stop offset="0" stop-color="#1b0f3d"/><stop offset=".3" stop-color="#5a1f63"/><stop offset=".52" stop-color="#c4365a"/><stop offset=".68" stop-color="#ff8455"/><stop offset="1" stop-color="#ffb46b"/></linearGradient>
<linearGradient id="hy-sky2" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="800"><stop offset="0" stop-color="#0b0316"/><stop offset=".45" stop-color="#5c0b2a"/><stop offset="1" stop-color="#e02336"/></linearGradient>
<radialGradient id="hy-glow"><stop offset=".4" stop-color="#ffb58a" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a6a" stop-opacity="0"/></radialGradient>
</defs>`;

/* ---------- 都の夕暮れ ---------- */
const roof = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-150 0C-112-8-92-30-80-54H80C92-30 112-8 150 0L142 12H-142ZM-104-54C-76-62-60-80-50-98H50C60-80 76-62 104-54L98-46H-98Z"/><path d="M-54-98C-56-108-50-112-44-104H44C50-112 56-108 54-98ZM-112 12h14v170h-14zM98 12h14v170H98zM-44 12h12v170h-12zM32 12h12v170H32zM-112 70h224v9h-224z"/></g>`;
const cloud = (y: number, o: number, f: string) =>
  `<path d="M-20 ${y}C40 ${y - 14} 70 ${y + 2} 110 ${y - 8} 150 ${y - 26} 190 ${y - 20} 214 ${y - 4} 262 ${y - 18} 300 ${y} 350 ${y - 6} 400 ${y - 16} 450 ${y + 2} 510 ${y - 6}V${y + 9}C420 ${y + 18} 380 ${y + 4} 320 ${y + 14} 250 ${y + 22} 220 ${y + 6} 150 ${y + 14} 90 ${y + 20} 40 ${y + 6} -20 ${y + 12}Z" fill="${f}" opacity="${o}"/>`;
/** 後ろ（空・月）と手前（都の屋根）。あいだに妖怪を置く */
const sky = (fill: string, moon: string) => `<rect x="-1200" width="2790" height="1700" fill="url(#${fill})"/><circle cx="195" cy="178" r="230" fill="url(#hy-glow)"/><circle cx="195" cy="178" r="146" fill="${moon}"/><g fill="#f3bd9c" opacity=".5"><circle cx="112" cy="140" r="20"/><circle cx="262" cy="90" r="13"/><circle cx="285" cy="232" r="24"/></g>`;
export const SKY = sky("hy-sky", "#ffe4ca");
/** 取り返す番・本気のときの赤い空。いつもの空の上に重ねる */
export const SKY_RED = own(DEFS + sky("hy-sky2", "#ff5a48"), "red");
/** 雲。横に流れるので、空・屋根とは別の層にする */
export const CLOUDS_BACK = cloud(300, 0.55, "#7b2a63") + cloud(92, 0.5, "#3a1a58");
export const CLOUDS_FRONT = cloud(470, 0.35, "#ffb08a") + cloud(600, 0.4, "#8a2c5c");
export const CITY = `<g fill="#4a1a4f">${roof(40, 470, 0.6)}${roof(356, 462, 0.55)}</g><path d="M-1200 516H-400C-100 500 60 500 170 506S310 494 790 512H1590V1700H-1200Z" fill="#4a1a4f"/><g fill="#1d0b2e">${roof(195, 560, 1.02)}</g><path d="M-1200 650H-400C90 632 180 648 250 640S340 632 790 640H1590V1700H-1200Z" fill="#1d0b2e"/>`;

/* ---------- 武器（120×120 の枠に、右上がりに置く） ---------- */
export const katana = (blade: string, tsuba: string, hilt: string, wrap: string, w = 9) =>
  `<g transform="rotate(-45 60 60)"><path d="M34 ${60 - w / 2}C64 ${57 - w / 2} 92 ${52 - w / 2} 116 ${44 - w / 2} 112 ${54 - w / 4} 96 ${62} 34 ${60 + w / 2}Z" fill="${blade}"/><path d="M36 ${60 + w / 2 - 2}C66 ${62} 92 58 112 48" stroke="#fff" stroke-width="1.6" fill="none" opacity=".9"/><rect x="28" y="49" width="7" height="22" rx="3" fill="${tsuba}"/><rect x="0" y="55" width="29" height="10" rx="4" fill="${hilt}"/><path d="M5 55L12 65M12 55L19 65M19 55L26 65M12 55L5 65M19 55L12 65M26 55L19 65" stroke="${wrap}" stroke-width="2"/></g>`;
export const WEAPON_ART: Partial<Record<WeaponId, string>> = {
  yumi: `<path d="M28 100C70 96 98 66 100 22" stroke="#d2563f" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M52 92C58 88 66 82 72 76" stroke="#ffd9a0" stroke-width="8" fill="none"/><path d="M28 100L100 22" stroke="#fff" stroke-width="1.8"/><path d="M22 34L92 92" stroke="#e8c98f" stroke-width="4" stroke-linecap="round"/><path d="M96 96L78 90 90 78Z" fill="#cfd8e6"/><path d="M22 34L20 48 32 54 34 44ZM22 34L36 30 44 42 34 44Z" fill="#ff8ea6"/>`,
  higekiri: katana("#cfd9ea", "#ffc94d", "#2b1b45", "#e0263f"),
  shishio: katana("#e8d9b0", "#e0263f", "#5a1220", "#ffc94d"),
  hizamaru: katana("#b7e8e4", "#1f6f78", "#10343c", "#7ff3e6"),
  dojigiri: katana("#ffd0d6", "#1c0a2b", "#8f1428", "#fff0cf", 13),
  kusanagi: `<g transform="rotate(-45 60 60)"><path d="M32 51L100 51 118 60 100 69 32 69Z" fill="#8fe0b8"/><path d="M32 60H116" stroke="#e9fff3" stroke-width="2.5"/><path d="M32 51L100 51 118 60H32Z" fill="#fff" opacity=".35"/><path d="M24 42C34 48 34 72 24 78L30 78C40 70 40 50 30 42Z" fill="#ffc94d"/><rect x="2" y="55" width="25" height="10" rx="3" fill="#b9862b"/><circle cx="0" cy="60" r="7" fill="#ffc94d"/></g>`,
};
