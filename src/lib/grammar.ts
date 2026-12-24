import type { DrillLog } from "./drill-merge";
import { GRAMMAR_RAW } from "./grammar-raw";
import { shuffle } from "./words";

/** 助動詞・敬語ドリル。例文の中の〈 〉の所を見分ける */
export type Topic = { id: string; group: number; name: string; ask: string; choices?: string[] };
export const GROUPS = ["助動詞の意味", "見分け", "敬語"];
const MEANING = "色のついた所の意味は？";
const which = (s: string) => `色のついた所の「${s}」は、次のどれ？`;
export const TOPICS: Topic[] = [
  { id: "ru", group: 0, name: "る・らる", ask: MEANING, choices: ["自発", "可能", "受身", "尊敬"] },
  { id: "su", group: 0, name: "す・さす・しむ", ask: MEANING, choices: ["使役", "尊敬"] },
  { id: "mu", group: 0, name: "む・むず", ask: MEANING, choices: ["推量", "意志", "適当・勧誘", "婉曲・仮定"] },
  { id: "beshi", group: 0, name: "べし", ask: MEANING },
  { id: "tsunu", group: 0, name: "つ・ぬ・たり・り", ask: MEANING, choices: ["完了", "存続", "強意", "並列"] },
  { id: "keri", group: 0, name: "き・けり", ask: MEANING },
  { id: "suiryo", group: 0, name: "らむ・けむ・まし・じ・まじ ほか", ask: MEANING },
  { id: "nari", group: 1, name: "「なり」の見分け", ask: which("なり"), choices: ["断定の助動詞", "伝聞推定の助動詞", "形容動詞の一部", "動詞「なる」"] },
  { id: "ni", group: 1, name: "「に」の見分け", ask: which("に"), choices: ["完了の助動詞", "断定の助動詞", "格助詞", "接続助詞", "形容動詞の一部", "副詞の一部"] },
  { id: "nu", group: 1, name: "「ぬ・ね」の見分け", ask: "色のついた所は、次のどれ？", choices: ["打消の助動詞", "完了の助動詞", "動詞の一部"] },
  { id: "namu", group: 1, name: "「なむ」の見分け", ask: which("なむ"), choices: ["係助詞", "願望の終助詞", "助動詞「ぬ」＋「む」", "ナ変動詞＋助動詞「む」"] },
  { id: "ruri", group: 1, name: "「る・れ・り」の見分け", ask: "色のついた所は、次のどれ？", choices: ["受身・尊敬などの「る」", "完了・存続の「り」", "動詞の一部"] },
  { id: "shi", group: 1, name: "「し」の見分け", ask: which("し"), choices: ["過去の助動詞「き」", "強意の副助詞", "サ変動詞「す」", "形容詞の一部"] },
  { id: "shurui", group: 2, name: "敬語の種類", ask: "色のついた所の敬語の種類は？", choices: ["尊敬語", "謙譲語", "丁寧語"] },
  { id: "houkou", group: 2, name: "敬意の方向（誰から誰へ）", ask: "色のついた所は、誰から誰への敬意？" },
];

export type GItem = { id: string; topic: Topic; text: string; src: string; yaku: string; answer: string; why: string; choices: string[] };
export const ITEMS: GItem[] = [];
{
  let topic = TOPICS[0];
  for (const line of GRAMMAR_RAW.trim().split("\n")) {
    if (line.startsWith("# ")) {
      topic = TOPICS.find((t) => t.id === line.slice(2)) ?? topic;
      continue;
    }
    const [id, text, src, yaku, answer, why, own] = line.split("|");
    ITEMS.push({ id, topic, text, src: src === "作例" ? "" : src, yaku, answer, why, choices: own ? own.split(",") : (topic.choices ?? []) });
  }
}
export const itemsOf = (topic: Topic | null) => (topic ? ITEMS.filter((x) => x.topic === topic) : ITEMS);
/** 最後に答えたとき、正解だった問題 */
export const gDone = (log: DrillLog, id: string) => log[id]?.[2] === 1;

/** 全部正解している種類 */
export const doneTopics = (log: DrillLog) => TOPICS.filter((t) => itemsOf(t).every((x) => gDone(log, x.id))).map((t) => t.id);

/** 出す問題を選ぶ：まちがえたままの問題 → まだの問題 → 正解した問題（前に答えたものから）の順 */
export function pickGrammar(log: DrillLog, topic: Topic | null, n: number): GItem[] {
  const rank = (x: GItem) => (!log[x.id] ? 1 : gDone(log, x.id) ? 2 : 0);
  const at = (x: GItem) => (rank(x) === 2 ? log[x.id][3] : 0);
  return shuffle(shuffle(itemsOf(topic)).sort((a, b) => rank(a) - rank(b) || at(a) - at(b)).slice(0, n));
}
/** 選択肢（いつも同じ並び。5つ以上ある種類は、答えと、ほかの3つにする） */
export function gChoices(x: GItem): string[] {
  if (x.choices.length <= 4) return x.choices;
  const keep = new Set([x.answer, ...shuffle(x.choices.filter((c) => c !== x.answer)).slice(0, 3)]);
  return x.choices.filter((c) => keep.has(c));
}
