"use client";

import type { WordProgress } from "@/lib/progress";
import { TIPS } from "@/lib/tips";
import { CIRC, type Word } from "@/lib/words";
import { MeanText } from "../Mean";
import Marked from "../Marked";

/** 同じ語を何回まちがえるごとに、ひと休みしてコツを見せるか */
export const REST = 3;
const exOf = (w: Word) => w.exs?.[0] ?? w.ex;
/** この語を今「まだ」にすると、コツと例文をゆっくり見せる番になるか（見せる物がない語では、ならない） */
export const needsRest = (w: Word, p?: WordProgress) => ((p?.wrong_count ?? 0) + 1) % REST === 0 && !!(TIPS.get(w.n) || exOf(w) || (w.book === "mine" && w.note));

/** 語の意味・コツ・例文。設定でコツを消していても、ここでは見せる */
export function WordNote({ w }: { w: Word }) {
  const tip = TIPS.get(w.n);
  const ex = exOf(w);
  return (
    <>
      <h2 className="font-word">
        {w.word}
        {(w.kanji || w.yomi) && <small>{w.kanji || w.yomi}</small>}
      </h2>
      {tip && (
        <div className="hy-pause-tip">
          <small>覚え方</small>
          <p>{tip.core}</p>
          {tip.note && <p>{tip.note}</p>}
        </div>
      )}
      {w.book === "mine" && w.note && (
        <div className="hy-pause-tip">
          <small>メモ</small>
          <p>{w.note}</p>
        </div>
      )}
      <ol>
        {w.means.map((m, k) => (
          <li key={k}>
            {w.means.length > 1 && <span>{CIRC[k]}</span>}
            <div>
              <b>
                <MeanText m={m} />
              </b>
              {tip?.means[k] && <p>{tip.means[k]}</p>}
            </div>
          </li>
        ))}
      </ol>
      {ex && (
        <div className="hy-pause-ex">
          <p className="font-word">
            <Marked text={ex.text} />
          </p>
          {ex.yaku && <p>{ex.yaku}</p>}
        </div>
      )}
    </>
  );
}

/** 何回もまちがえた語を、大きくゆっくり見せる札 */
export function Breather({ w, times, onDone }: { w: Word; times: number; onDone?: () => void }) {
  return (
    <section className="hy-pause" aria-label={`${w.word}のコツ`}>
      <p className="hy-pause-top">{times}回目のまちがい。ゆっくり見よう</p>
      <WordNote w={w} />
      {onDone && (
        <button className="hy-big" autoFocus onClick={onDone}>
          次へ
        </button>
      )}
    </section>
  );
}

/** 戦いのあと：その戦いで「まだ」だった語と意味。back＝取り返した語 */
export function MissWords({ words, back }: { words: Word[]; back: Set<number> }) {
  return (
    <section className="hy-missed">
      <h2>まちがえた語をもう一度</h2>
      <ul>
        {words.map((w) => (
          <li key={w.n}>
            <b className="font-word">{w.word}</b>
            <span>
              {w.means.map((m, k) => (
                <span key={k}>
                  {w.means.length > 1 && CIRC[k]}
                  <MeanText m={m} />
                </span>
              ))}
            </span>
            {back.has(w.n) && <small>取り返した</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}
