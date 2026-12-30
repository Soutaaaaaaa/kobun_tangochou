import { TIPS, type Tip } from "@/lib/tips";
import { CIRC, groupById, type Word } from "@/lib/words";

/** コツの中身：全体のイメージ → 意味①②…ごとのコツ → 補足 */
function TipBody({ tip }: { tip: Tip }) {
  return (
    <>
      <p className={tip.means.length ? "font-bold" : ""}>{tip.core}</p>
      {tip.means.length > 0 && (
        <ol className="mt-1.5 grid gap-1">
          {tip.means.map((m, k) => (
            <li key={k} className="grid grid-cols-[1.4em_1fr]">
              <span className="font-bold text-shu">{CIRC[k]}</span>
              <span>{m}</span>
            </li>
          ))}
        </ol>
      )}
      {tip.note && <p className="mt-1.5 text-[0.92em] text-muted">＋ {tip.note}</p>}
    </>
  );
}

/** 覚え方のコツ（単語カードの裏・クイズで間違えたとき・単語検索）。おまけの語はグループのコツも添える。note＝漢文ヤマのヤマの補足（同じ読みの字・反対語など）も出す */
export default function TipBox({ w, note = false, className = "" }: { w: Word; note?: boolean; className?: string }) {
  const tip = TIPS.get(w.n);
  // 自分で足した語には、コツの代わりにメモを出す
  if (note && w.book === "mine" && w.note)
    return (
      <aside className={`rounded-xl border-l-4 border-ai bg-ai-soft px-3.5 py-2.5 text-left ${className}`}>
        <p className="mb-1 text-xs font-bold text-ai">メモ</p>
        <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink">{w.note}</p>
      </aside>
    );
  if (!tip) return null;
  return (
    <aside className={`rounded-xl border-l-4 border-ai bg-ai-soft px-3.5 py-2.5 text-left ${className}`}>
      <p className="mb-1 flex items-center gap-1 text-xs font-bold text-ai">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
        </svg>
        覚え方のコツ
      </p>
      <div className="text-[14px] font-normal leading-relaxed text-ink">
        <TipBody tip={tip} />
        {w.extra && <p className="mt-1.5 text-[0.92em] text-muted">{groupById(w.group)?.tip}</p>}
        {note && w.book === "kanbun" && w.note && <p className="mt-1.5 text-[0.92em] text-muted">{w.note}</p>}
      </div>
    </aside>
  );
}

/** 終わりの画面の「まだの単語」「間違えた単語」の一覧に出す小さいコツ */
export function TipSmall({ w }: { w: Word }) {
  const tip = TIPS.get(w.n);
  if (!tip) return null;
  return (
    <div className="mt-1.5 rounded-lg bg-ai-soft px-2.5 py-1.5 text-[13px] leading-relaxed text-ink">
      <TipBody tip={tip} />
    </div>
  );
}
