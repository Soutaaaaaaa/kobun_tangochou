import { TIPS_RAW } from "./tips-raw";
import { TIPS315_RAW } from "./tips315-raw";
import { TIPS_EXTRA_RAW } from "./tips-extra-raw";
import { TIPS_GOHO_RAW, TIPS_KANBUN_RAW, TIPS_TAIKEI_RAW } from "./tips-kanbun-raw";
import { EXTRA_BASE, GOHO_BASE, KANBUN_BASE, TAIKEI_BASE, id315OfNo } from "./words";

/** core＝全部の意味に共通するイメージ（意味が1つの語はコツそのもの）、means＝意味①②…ごとのコツ、note＝補足 */
export type Tip = { core: string; means: string[]; note?: string };

const parse = (raw: string, id: (no: string) => number) =>
  raw
    .trim()
    .split("\n")
    .map((l) => {
      const [no, core, ...means] = l.split("|");
      const note = means.at(-1)?.startsWith("＋") ? means.pop()!.slice(1) : undefined;
      return [id(no), { core, means, note }] as const;
    });

/** 単語の n → 覚え方のコツ（5冊とおまけの全部の語） */
export const TIPS = new Map<number, Tip>([
  ...parse(TIPS_RAW, Number),
  ...parse(TIPS315_RAW, id315OfNo),
  ...parse(TIPS_EXTRA_RAW, (no) => EXTRA_BASE + Number(no)),
  ...parse(TIPS_KANBUN_RAW, (no) => KANBUN_BASE + Number(no)),
  ...parse(TIPS_TAIKEI_RAW, (no) => TAIKEI_BASE + Number(no)),
  ...parse(TIPS_GOHO_RAW, (no) => GOHO_BASE + Number(no)),
]);
