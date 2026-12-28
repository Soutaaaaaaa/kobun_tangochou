import type { FoeId } from "@/lib/hyakki-data";
import { own } from "./art-parts";
import { CITY, DEFS, SKY } from "./art";

/** 戦う場所。妖怪を5体倒すごとに、都→山→海と移る */
export type Place = "miyako" | "yama" | "umi";
const ORDER: Place[] = ["miyako", "yama", "umi"];
/** 話の舞台が決まっている相手（大江山の酒呑童子・三上山の大百足・鈴鹿山の大嶽丸・海辺の牛鬼） */
const HOME: Partial<Record<FoeId, Place>> = { shuten: "yama", mukade: "yama", otake: "yama", ushioni: "umi" };
export const placeAt = (stage: number): Place => ORDER[Math.floor(Math.max(0, stage) / 5) % ORDER.length];
/** stage＝いつもの妖怪の番号（ほかの相手は -1）、now＝今進んでいるところ */
export const placeOf = (foe: FoeId, stage: number, now: number): Place => HOME[foe] ?? placeAt(stage >= 0 ? stage : now);
export const PLACE_NAME: Record<Place, string> = { miyako: "都", yama: "山", umi: "海" };

const FAR = "#4a1a4f";
const NEAR = "#1d0b2e";
/** 松：根もとが x,y。左右に段々の枝 */
const pine = (x: number, y: number, k: number) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-3 0V-26H-26C-20-34-10-38-3-40H-20C-15-50-8-55-3-57H-14C-9-66-4-74 0-82 4-74 9-66 14-57H3C8-55 15-50 20-40H3C10-38 20-34 26-26H3V0Z"/>`;
const torii = (x: number, y: number, k: number) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-46-74C-20-68 20-68 46-74L44-64C20-60-20-60-44-64ZM-34-52H34V-45H-34ZM-28-64H-20L-22 6H-31ZM20-64H28L31 6H22Z"/>`;
const YAMA = `<path d="M-1200 520C-900 470-700 500-460 440-380 420-300 470-220 478-140 486-96 420-40 396-14 384 10 412 44 446 74 476 104 486 132 470 166 450 196 414 226 420 262 428 280 470 318 466 352 462 372 416 408 392 450 366 500 440 560 470 760 510 980 450 1590 520V1700H-1200Z" fill="${FAR}"/><path d="M-40 396C-58 412-70 434-84 452-66 446-54 448-42 438-30 448-18 440-4 444-14 424-26 408-40 396ZM408 392C392 406 380 426 370 444 384 440 394 444 406 434 418 444 430 438 444 442 434 420 422 404 408 392Z" fill="#7b4a80" opacity=".6"/><path d="M-1200 560H-300C-60 540 60 556 190 548S440 540 700 556 1300 548 1590 560V600H-1200Z" fill="#ffb08a" opacity=".12"/><g fill="${NEAR}">${pine(26, 604, 1.05)}${pine(66, 616, 0.72)}${pine(330, 612, 0.9)}${pine(372, 598, 1.2)}${pine(-40, 600, 1.2)}${pine(440, 602, 1)}${torii(196, 640, 1.05)}</g><path d="M-1200 630C-600 600-200 588 20 596 90 600 130 636 196 640 262 636 300 602 372 592 560 580 1000 606 1590 624V1700H-1200Z" fill="${NEAR}"/><path d="M176 660H216M170 682H222M163 708H229M155 738H237" stroke="#4a2a5c" stroke-width="5" stroke-linecap="round"/>`;
/** 波頭：x を中心に、左から巻く */
const crest = (y: number, w: number, h: number, from = -1200, n = Math.ceil(2800 / w)) => Array.from({ length: n }, (_, k) => `${k ? "" : `M${from} ${y}`}c${w * 0.3} 0 ${w * 0.45} ${-h} ${w * 0.7} ${-h}c${w * 0.02} ${h * 0.5} ${w * 0.12} ${h} ${w * 0.3} ${h}`).join("");
const UMI = `<path d="M-1200 488H1590V1700H-1200Z" fill="#5b2458"/><g fill="#ffb08a"><path d="M130 494H262V498H130ZM150 508H244V511H150ZM112 522H214V526H112ZM176 538H286V541H176ZM140 556H232V560H140Z" opacity=".55"/><path d="M-60 520H20V523H-60ZM330 512H420V515H330ZM300 552H372V555H300ZM18 548H88V551H18Z" opacity=".28"/></g><g fill="${FAR}"><path d="M-60 494C-20 452 24 440 58 460 84 474 104 488 116 494ZM288 494C306 474 340 462 372 468 410 476 436 488 452 494Z"/>${pine(44, 462, 0.62)}${pine(14, 460, 0.5)}${pine(364, 472, 0.56)}</g><g fill="#a3283f">${torii(196, 606, 0.95)}</g><path d="M150 616C176 610 216 610 242 616" stroke="#ffb08a" stroke-width="3" fill="none" opacity=".6"/><path d="${crest(634, 92, 20)}V1700H-1200Z" fill="#3a1548"/><path d="${crest(634, 92, 20)}" fill="none" stroke="#ffc9a8" stroke-width="3" opacity=".6"/><path d="${crest(676, 118, 26, -1240)}V1700H-1240Z" fill="${NEAR}"/><path d="${crest(676, 118, 26, -1240)}" fill="none" stroke="#c98ab0" stroke-width="3" opacity=".55"/>`;

/** 空の色だけを替える（月と光はそのまま）。色の名前は、場所ごとに別にする */
const skyOf = (place: Place, cols: string[]) => own(["#1b0f3d", "#5a1f63", "#c4365a", "#ff8455", "#ffb46b"].reduce((t, c, k) => t.replace(`stop-color="${c}"`, `stop-color="${cols[k]}"`), DEFS + SKY), place);
export const PLACES: Record<Place, { sky: string; land: string }> = {
  miyako: { sky: DEFS + SKY, land: CITY },
  yama: { sky: skyOf("yama", ["#120d33", "#3a2470", "#93376e", "#ee7f5c", "#ffc07c"]), land: YAMA },
  umi: { sky: skyOf("umi", ["#0d1440", "#2f2c78", "#a83f78", "#ff8f6c", "#ffd091"]), land: UMI },
};
