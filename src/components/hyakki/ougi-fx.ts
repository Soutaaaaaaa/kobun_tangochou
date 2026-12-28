import type { WeaponId } from "@/lib/hyakki-save";

/** rain＝矢の雨、four＝四方から矢、shot＝大きな一矢、bolt＝落雷、fire＝炎、water＝しぶき、leaf＝葉や羽が舞う、moon＝三日月、ring＝音や祈りの輪、light＝放たれる光、stab＝突き、sweep＝なぎ払い、cuts＝続けて斬る */
type Kind = "rain" | "four" | "shot" | "bolt" | "fire" | "water" | "leaf" | "moon" | "ring" | "light" | "stab" | "sweep" | "cuts";
export type OugiFx = [Kind, number];

/** 奥義の演出。由来の話と奥義の名前に合わせる（数＝矢や斬る回数など） */
export const OUGI_FX: Record<WeaponId, OugiFx> = {
  yumi: ["rain", 14], kuwa: ["four", 4], yoshitsune: ["cuts", 8], yoichi: ["shot", 1], raijodo: ["bolt", 5], azusa: ["ring", 4], makako: ["shot", 2], hama: ["shot", 1], akuta: ["bolt", 3],
  tametomo: ["water", 10], hidesato: ["shot", 3], moroya: ["shot", 1], michinaga: ["shot", 2],
  higekiri: ["cuts", 2], kogitsune: ["fire", 10], onimaru: ["cuts", 3], kogarasu: ["leaf", 14], shishio: ["ring", 5], hizamaru: ["cuts", 4], dojigiri: ["sweep", 3], kusanagi: ["leaf", 16],
  uzuchi: ["ring", 3], iwatoshi: ["sweep", 2], nukemaru: ["stab", 3], juzumaru: ["ring", 5], odenta: ["light", 12], mikazuki: ["moon", 3], futsu: ["bolt", 4], ohabari: ["fire", 14], nuboko: ["water", 12],
  ayame: ["leaf", 14], yagen: ["stab", 5], tonbo: ["stab", 4], nikkari: ["sweep", 1], shichishi: ["cuts", 7], heshikiri: ["sweep", 1], ikutachi: ["light", 14], haya: ["cuts", 9], sanko: ["light", 6],
  kotsuren: ["cuts", 6], ima: ["ring", 3], tadamori: ["light", 16], tomoe: ["leaf", 14], hateki: ["bolt", 3], goshin: ["ring", 4], makuragami: ["fire", 12], noto: ["sweep", 3], nata: ["light", 18],
  senbon: ["cuts", 14], totsuka: ["cuts", 10], hari: ["stab", 8],
};
