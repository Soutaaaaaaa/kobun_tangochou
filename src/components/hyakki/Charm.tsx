import { charmOf } from "@/lib/hyakki";
import type { Charm } from "@/lib/hyakki-data";
import type { HyakkiSave } from "@/lib/hyakki-save";

/** 護符の絵：紙に筆の字と朱の印。off＝まだ持っていない */
export const CharmIcon = ({ c, off = false }: { c: Charm; off?: boolean }) => (
  <span className={`hy-fu ${off ? "hy-fu-off" : ""}`} aria-hidden="true">
    <b className="hy-brush">{c.name}</b>
  </span>
);
const charmName = (c: Charm) => `「${c.name}」の護符`;

/** 今の装備の下に出す、身につけている護符 */
export function CharmBar({ s, on, onPick }: { s: HyakkiSave; on: boolean; onPick: () => void }) {
  const c = charmOf(s.fu);
  return (
    <button className="hy-fu-bar" aria-pressed={on} onClick={onPick}>
      {c ? <CharmIcon c={c} /> : <i aria-hidden="true" />}
      <span>
        {c ? charmName(c) : "護符"}
        <small>{c ? c.when : s.ch.length ? "えらぶ" : "助動詞・敬語ドリルでもらえる"}</small>
      </span>
      {c && (
        <em>
          <b>{c.v}</b>
          {c.n}
        </em>
      )}
    </button>
  );
}
