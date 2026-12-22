"use client";

import { useEffect, useRef, useState } from "react";
import { DRAW_COST, LUCK, MAX_TR, PITY, REFUND, TREASURES, TREASURE_IDS, canDraw, drawOmikuji, freeDraw, gemsOf, powerText, trLv, useHyakki, type Drawn, type Luck } from "@/lib/hyakki";
import { buzz } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { BOX_ART } from "./art2";
import { makeFx, type Fx } from "./fx";
import { calm, Sheet, TreasureIcon } from "./parts";

/** おみくじ：霊玉か、1日1回の無料で宝物を引く */
export default function Omikuji({ onClose }: { onClose: () => void }) {
  const { s, wear } = useHyakki();
  const today = dayKey();
  const [shake, setShake] = useState(false);
  const [res, setRes] = useState<Drawn | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Fx | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const f = makeFx(canvas.current!, calm());
    fx.current = f;
    return () => {
      f.stop();
      clearTimeout(timer.current);
    };
  }, []);

  const free = freeDraw(s, today);
  const ok = canDraw(s, today);
  const draw = () => {
    if (shake || !ok) return;
    // 先に引いて保存しておく（振っている途中で閉じても、引いた物は残る）
    const d = drawOmikuji(today);
    if (!d) return;
    setRes(null);
    setShake(true);
    buzz([20, 80, 20, 80, 20]);
    timer.current = setTimeout(
      () => {
        setShake(false);
        setRes(d);
        const c = canvas.current;
        if (!c) return;
        const big = d.luck === "大吉";
        if (big) buzz([40, 60, 160]);
        const cols = { 大吉: ["#ffd34d", "#fff", "#e0263f"], 吉: ["#ff8455", "#fff", "#ffd9a0"], 小吉: ["#cbbfd9", "#fff"] }[d.luck];
        for (let i = 0; i < (big ? 5 : 1); i++) setTimeout(() => fx.current?.burst(c.clientWidth / 2, c.clientHeight * 0.32, big ? 60 : 26, cols, big ? 9 : 5), i * 220);
      },
      calm() ? 0 : 1150,
    );
  };
  const t = res && TREASURES[res.id];
  const left = Math.max(1, PITY - (s.draws - s.big));
  const have = TREASURE_IDS.filter((id) => s.tr[id] > 0).length;

  return (
    <>
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      <Sheet title="おみくじ" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
        <div className="hy-draw" role="status">
          {res && t ? (
            <div key={s.draws} className={`hy-got hy-luck-${luckNo(res.luck)}`}>
              <p className="hy-brush">{res.luck}</p>
              <TreasureIcon id={res.id} />
              <h2 className="hy-brush">
                {t.name}
                <small>{t.yomi}</small>
              </h2>
              <p>{res.refund ? `もう最高の段なので、霊玉${REFUND}になった` : res.fresh ? "新しい宝物" : `${res.lv}段に上がった`}</p>
              <p>
                <b>{powerText(t.at(res.lv))}</b>
              </p>
              {s.tq !== res.id && (
                <button className="hy-line" onClick={() => wear(res.id)}>
                  身につける
                </button>
              )}
            </div>
          ) : (
            <svg className={`hy-box ${shake ? "hy-shake" : ""}`} viewBox="20 -60 160 280" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BOX_ART }} />
          )}
        </div>
        <button className="hy-big" disabled={!ok || shake} onClick={draw}>
          {shake ? "……" : res ? "もう一度引く" : "おみくじを引く"}
          {!shake && <small>{free ? "今日は1回無料" : `霊玉 ${DRAW_COST}`}</small>}
        </button>
        <p className="hy-odds">
          {(Object.keys(LUCK) as Luck[]).map((k) => (
            <span key={k}>
              {k} {LUCK[k]}%
            </span>
          ))}
          <span>{left === 1 ? "次は必ず大吉" : `あと${left}回以内に必ず大吉`}</span>
        </p>
        <p className="hy-hint">{free || s.free === today ? "霊玉は単語を覚えるともらえます。お金はかかりません。" : "その日の最初の戦いを終えると、1回無料で引けます。霊玉は単語を覚えるともらえます。お金はかかりません。"}</p>

        <h2 className="hy-sub">
          宝物<small>{have}/{TREASURE_IDS.length}　身につけられるのは1つ。同じ物が出ると段が上がる</small>
        </h2>
        <ul className="hy-arms hy-trs">
          {[...TREASURE_IDS].reverse().map((id) => {
            const x = TREASURES[id];
            const lv = trLv(s, id);
            if (!lv)
              return (
                <li key={id} className="hy-locked">
                  <TreasureIcon id={id} dark />
                  <div>
                    <h2 className="hy-brush">？？？</h2>
                    <p>{x.luck}で出る</p>
                  </div>
                </li>
              );
            const on = s.tq === id;
            return (
              <li key={id} className={on ? "hy-on" : ""}>
                <TreasureIcon id={id} />
                <div>
                  <h2 className="hy-brush">
                    {x.name}
                    <small>{x.yomi}</small>
                  </h2>
                  <p>
                    {x.luck}　{lv === MAX_TR ? "最高の段" : `${lv}段`}
                  </p>
                  <p>
                    <b>{powerText(x.at(lv))}</b>
                  </p>
                  <p className="hy-src">{x.src}</p>
                  <button className="hy-line" aria-pressed={on} disabled={on} onClick={() => wear(id)}>
                    {on ? "身につけている" : "身につける"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
const luckNo = (l: Luck) => ({ 大吉: 3, 吉: 2, 小吉: 1 })[l];
