import { distractors } from "./distractors";
import type { DrillLog } from "./drill-merge";
import { MIX_DONE, pairId } from "./drill-store";
import type { ProgressMap } from "./progress";
import { dayKey } from "./streak";
import { weightedByProgress } from "./weight";
import { BYNUM, isKanbunLike, shuffle, type BookId, type Word } from "./words";

/** 見分けドリル：まちがえやすい2語を並べて、2択で見分ける */
export type Pair = { id: string; a: Word; b: Word; miss: number; done: number };
/** 1回に出す組の数 */
export const SET_PAIRS = 5;

/** まちがえた組のうち、まだ卒業していないもの（今日ぜんぶ正解した組は、別の日まで休み） */
export function ownPairs(book: BookId, log: DrillLog): Pair[] {
  const today = dayKey();
  return Object.entries(log)
    .flatMap(([id, [miss, done, at]]) => {
      const [a, b] = id.split("-").map((n) => BYNUM.get(Number(n)));
      if (!a || !b || a.book !== book || b.book !== book || miss < 1 || done >= MIX_DONE) return [];
      if (done > 0 && dayKey(new Date(at)) === today) return [];
      return [{ p: { id, a, b, miss, done }, at }];
    })
    .sort((x, y) => y.p.miss - x.p.miss || y.at - x.at)
    .map((x) => x.p);
}
export const graduated = (book: BookId, log: DrillLog) =>
  Object.entries(log).filter(([id, v]) => v[1] >= MIX_DONE && BYNUM.get(Number(id.split("-")[0]))?.book === book).length;

/** まちがえた組が足りないとき：学習した語（なければ単語帳の語）から、まぎらわしい組を作る */
export function suggestPairs(pool: Word[], progress: ProgressMap, log: DrillLog, skip: Pair[], n: number): Pair[] {
  if (n <= 0) return [];
  const learned = pool.filter((w) => progress.get(w.n)?.last_studied_at);
  const used = new Set(skip.flatMap((p) => [p.a.n, p.b.n]));
  const out: Pair[] = [];
  for (const list of [weightedByProgress(learned, progress), shuffle(pool)])
    for (const a of list) {
      if (out.length === n) return out;
      if (used.has(a.n)) continue;
      // おまけは選択肢が別（おまけどうし）なので、組にしない
      if (a.extra) continue;
      const b = distractors(a, "w2m").find((o) => !used.has(o.n) && !log[pairId(a.n, o.n)]);
      if (!b) continue;
      used.add(a.n).add(b.n);
      out.push({ id: pairId(a.n, b.n), a, b, miss: 0, done: 0 });
    }
  return out;
}

export type MixKind = "w2m" | "m2w" | "ex";
export type MixQ = { pair: Pair; word: Word; kind: MixKind; choices: Word[] };

/** 1組4問（それぞれの語の意味と、使い方）。漢文は1組2問。同じ組が続かないように、1周ごとに全部の組を回る */
export function mixQuestions(pairs: Pair[]): MixQ[] {
  const rounds: MixQ[][] = [[], [], [], []];
  for (const pair of pairs) {
    const push = (r: number, word: Word, kind: MixKind) => rounds[r].push({ pair, word, kind, choices: shuffle([pair.a, pair.b]) });
    shuffle([pair.a, pair.b]).forEach((w, k) => push(k, w, "w2m"));
    if (!isKanbunLike(pair.a.book)) shuffle([pair.a, pair.b]).forEach((w, k) => push(2 + k, w, w.ex?.text.includes("〈") && w.ex.yaku ? "ex" : "m2w"));
  }
  return rounds.flat();
}
