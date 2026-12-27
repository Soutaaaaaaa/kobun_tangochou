import { TIPS_RAW } from "./tips-raw";
import { TIPS315_RAW } from "./tips315-raw";
import { TIPS_EXTRA_RAW } from "./tips-extra-raw";
import { TIPS_GOHO_RAW, TIPS_KANBUN_RAW, TIPS_TAIKEI_RAW } from "./tips-kanbun-raw";
import { EXTRA_BASE, GOHO_BASE, KANBUN_BASE, TAIKEI_BASE, id315OfNo } from "./words";

/** core＝全部の意味に共通するイメージ（意味が1つの語はコツそのもの）、means＝意味①②…ごとのコツ、note＝補足 */
export type Tip = { core: string; means: string[]; note?: string };

/** n → コツの行。中身を読むのは、その語を見せるとき */
let LINES: Map<number, string> | null = null;
function lines(): Map<number, string> {
  if (LINES) return LINES;
  LINES = new Map();
  const add = (raw: string, id: (no: string) => number) => {
    for (const l of raw.trim().split("\n")) LINES!.set(id(l.slice(0, l.indexOf("|"))), l);
  };
  add(TIPS_RAW, Number);
  add(TIPS315_RAW, id315OfNo);
  add(TIPS_EXTRA_RAW, (no) => EXTRA_BASE + Number(no));
  add(TIPS_KANBUN_RAW, (no) => KANBUN_BASE + Number(no));
  add(TIPS_TAIKEI_RAW, (no) => TAIKEI_BASE + Number(no));
  add(TIPS_GOHO_RAW, (no) => GOHO_BASE + Number(no));
  return LINES;
}
const READ = new Map<number, Tip>();

/** 単語の n → 覚え方のコツ（5冊とおまけの全部の語） */
export const TIPS = {
  get(n: number): Tip | undefined {
    let tip = READ.get(n);
    const l = tip ? undefined : lines().get(n);
    if (l !== undefined) {
      const [, core, ...means] = l.split("|");
      const note = means.at(-1)?.startsWith("＋") ? means.pop()!.slice(1) : undefined;
      READ.set(n, (tip = { core, means, note }));
    }
    return tip;
  },
};
