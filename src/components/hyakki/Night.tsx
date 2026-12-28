"use client";

import { useState } from "react";
import { updateHyakki } from "@/lib/hyakki";
import { nightWords } from "@/lib/hyakki-night";
import { useProgress } from "../ProgressProvider";
import { WordNote } from "./Breather";
import { Sheet } from "./parts";

/** 寝る前の5語。答えなくてよく、記録も付かない。見終わると、朝の戦いに同じ語が出る */
export default function Night({ onClose }: { onClose: () => void }) {
  const { progress, loading } = useProgress();
  if (loading) return <p className="hy-wait">読み込み中</p>;
  return <Words progress={progress} onClose={onClose} />;
}

function Words({ progress, onClose }: { progress: Parameters<typeof nightWords>[0]; onClose: () => void }) {
  // 見ているあいだに日が変わっても、同じ語のままにする
  const [ws] = useState(() => nightWords(progress));
  const [i, setI] = useState(0);
  const w = ws[i];
  const go = (k: number) => {
    if (k === ws.length) updateHyakki(() => ({ nb: { at: Date.now(), ns: ws.map((x) => x.n), ok: 0 } }));
    setI(k);
  };
  return (
    <Sheet title="寝る前の5語" right={w ? `${i + 1}/${ws.length}` : ""} onClose={onClose}>
      <div className="hy-neru">
        {w ? (
          <>
            <section key={w.n} aria-live="polite">
              <WordNote w={w} />
            </section>
            <div className="hy-neru-foot">
              <button className="hy-line" disabled={i === 0} onClick={() => go(i - 1)}>
                前へ
              </button>
              <button className="hy-big" onClick={() => go(i + 1)}>
                {i + 1 < ws.length ? "次の語" : "おしまい"}
              </button>
            </div>
          </>
        ) : (
          <div className="hy-neru-end">
            <h2 className="hy-brush">{ws.length ? "おやすみなさい" : "今日のまちがいなし"}</h2>
            <p>{ws.length ? `朝になったら、同じ${ws.length}語で戦います。思い出せるか、試してみましょう。` : "今日まちがえた語は、まだありません。"}</p>
            <button className="hy-big" onClick={onClose}>
              トップへ
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
