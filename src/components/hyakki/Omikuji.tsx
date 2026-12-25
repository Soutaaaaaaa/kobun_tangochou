"use client";

import { useEffect, useRef, useState } from "react";
import {
  DRAW_COST, DRAW_WEAPONS, ITEM_IDS, LIMITED, LIMIT_PITY, LIMIT_RATE, LUCK, LUCKS, PITY, PITY_TOP, REFUND, TALE_DAYS, TEN, TREASURES, VARIANTS, WEAPONS, canDraw, canTen, drawOmikuji, drawTen, freeDraw, gemsOf, isLimited, isWeapon, inBox, itemOf, limitedIn, ownItem, taleNow, tenCost, trText, useHyakki, vrOf, weaponAtk,
  type Drawn, type Luck,
} from "@/lib/hyakki";
import { buzz } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { BOX_ART } from "./art2";
import { makeFx, type Fx } from "./fx";
import { calm, ItemIcon, Sheet, VBadge } from "./parts";

/** おみくじ：霊玉か、1日1回の無料で、武器か宝物を引く */
export default function Omikuji({ onClose }: { onClose: () => void }) {
  const { s, wear, equip } = useHyakki();
  const today = dayKey();
  const { tale, left: days, next } = taleNow(today);
  /** 物語のおみくじを引くか、いつものおみくじを引くか */
  const [story, setStory] = useState(true);
  const [shake, setShake] = useState(false);
  /** 今回引いた物（1つか10）と、そのうちくわしく見せている物 */
  const [got, setGot] = useState<Drawn[]>([]);
  const [pick, setPick] = useState(0);
  const res: Drawn | undefined = got[pick];
  const ten = got.length > 1;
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
  const okTen = canTen(s, today);
  const draw = (many: boolean) => {
    if (shake || !(many ? okTen : ok)) return;
    // 先に引いて保存しておく（振っている途中で閉じても、引いた物は残る）
    const from = story ? tale : null;
    const ds = many ? drawTen(today, from) : [drawOmikuji(today, from)].filter((x) => x !== null);
    if (!ds.length) return;
    // 10連では、いちばん良い物を先に見せる
    const top = ds.reduce((a, x, k) => (worth(x) > worth(ds[a]) ? k : a), 0);
    const d = ds[top];
    setGot([]);
    setPick(top);
    setShake(true);
    buzz([20, 80, 20, 80, 20]);
    timer.current = setTimeout(
      () => {
        setShake(false);
        setGot(ds);
        const c = canvas.current;
        if (!c) return;
        // 超大吉・ダイヤほど派手にする
        const n = d.lim ? 14 : Math.max({ 超大吉: 9, 大吉: 5, 吉: 1, 小吉: 1 }[d.luck], [0, 5, 9][d.v]);
        if (n > 1) buzz([40, 60, 160]);
        const cols = d.v ? [VARIANTS[d.v].color, "#fff"] : d.lim ? [WEAPONS[tale.lim].color, "#fff", "#ffd34d", "#ff5d8f"] : { 超大吉: ["#ffd34d", "#fff", "#ff5d8f", "#6fe8ff"], 大吉: ["#ffd34d", "#fff", "#e0263f"], 吉: ["#ff8455", "#fff", "#ffd9a0"], 小吉: ["#cbbfd9", "#fff"] }[d.luck];
        for (let i = 0; i < n; i++) setTimeout(() => fx.current?.burst(c.clientWidth / 2, c.clientHeight * 0.32, n > 1 ? 60 : 26, cols, n > 1 ? 9 : 5), i * 200);
      },
      calm() ? 0 : 1150,
    );
  };
  const t = res && itemOf(res.id);
  const left = Math.max(1, PITY - (s.draws - s.big));
  const leftTop = Math.max(1, PITY_TOP - (s.draws - s.top));
  const leftLim = Math.max(1, LIMIT_PITY - (s.sd - s.sl));
  const have = ITEM_IDS.filter((id) => ownItem(s, id)).length;
  const using = res && (s.eq === res.id || s.tq === res.id || s.tq2 === res.id);

  return (
    <>
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      <Sheet title="おみくじ" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
        <div className="hy-tabs hy-tale-tabs">
          {([[true, "物語のおみくじ"], [false, "いつもの"]] as const).map(([k, name]) => (
            <button key={name} aria-pressed={story === k} disabled={shake} onClick={() => setStory(k)}>
              {name}
            </button>
          ))}
        </div>
        {story && (
          <p className="hy-tale">
            <b className="hy-brush">{tale.name}</b>
            <span>{days === 1 ? "今日まで" : `あと${days}日`}</span>
          </p>
        )}
        {story && !ten && !res?.lim && (
          <div className="hy-lim">
            <ItemIcon id={tale.lim} v={vrOf(s, tale.lim)} />
            <div>
              <em>この期間だけの武器{ownItem(s, tale.lim) && "　持っている"}</em>
              <h2 className="hy-brush">{WEAPONS[tale.lim].name}</h2>
              <p>{WEAPONS[tale.lim].power}</p>
            </div>
          </div>
        )}
        <div className="hy-draw" role="status">
          {ten && (
            <ul key={s.draws} className="hy-ten">
              {got.map((d, k) => (
                <li key={k} style={{ animationDelay: `${k * 60}ms` }}>
                  <button className={`hy-ten-${d.lim ? 5 : luckNo(d.luck)}`} aria-pressed={k === pick} onClick={() => setPick(k)}>
                    <ItemIcon id={d.id} v={d.v} />
                    <b>{d.lim ? "限定" : d.luck}</b>
                    <small>{d.fresh ? "新しい" : d.refund ? `霊玉${REFUND}` : `${d.lv}段`}</small>
                    <span className="sr-only">{itemOf(d.id).name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {res && t ? (
            <div key={`${s.draws}-${pick}`} className={`${ten ? "hy-got-ten" : ""} hy-got hy-luck-${luckNo(res.luck)} ${res.lim ? "hy-got-lim" : ""}`}>
              <p className="hy-brush">{res.lim ? "限定" : res.luck}</p>
              <ItemIcon id={res.id} v={res.v} />
              <h2 className="hy-brush">
                {t.name}
                <VBadge v={res.v} />
                <small>{t.yomi}</small>
              </h2>
              <p>
                {isWeapon(res.id) ? "武器" : "宝物"}　{res.refund ? `もう最高の段なので、霊玉${REFUND}になった` : res.fresh ? "新しく手に入れた" : `${res.lv}段に上がった`}
              </p>
              <p>
                <b>{isWeapon(res.id) ? `攻撃${weaponAtk(s, res.id)}、${WEAPONS[res.id].power}` : trText(s, res.id)}</b>
              </p>
              {s.auto ? (
                <p>合う相手のときに、おまかせで装備します</p>
              ) : !using && (
                <button className="hy-line" onClick={() => (isWeapon(res.id) ? equip(res.id) : wear(res.id))}>
                  {isWeapon(res.id) ? "装備する" : "身につける"}
                </button>
              )}
            </div>
          ) : (
            <svg className={`hy-box ${shake ? "hy-shake" : ""}`} viewBox="20 -60 160 280" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BOX_ART }} />
          )}
        </div>
        <div className="hy-pulls">
          <button className="hy-big" disabled={!ok || shake} onClick={() => draw(false)}>
            1回引く
            <small>{free ? "今日は無料" : `霊玉 ${DRAW_COST}`}</small>
          </button>
          <button className="hy-big hy-pull-ten" disabled={!okTen || shake} onClick={() => draw(true)}>
            {TEN}連
            <small>霊玉 {tenCost(s, today)}{free && "（1回無料）"}</small>
          </button>
        </div>
        <p className="hy-odds">
          {story && <span>{leftLim === 1 ? "次は必ず限定の武器" : `あと${leftLim}回以内に必ず限定の武器`}</span>}
          <span>{left === 1 ? "次は必ず大吉以上" : `あと${left}回以内に必ず大吉以上`}</span>
          <span>{leftTop === 1 ? "次は必ず超大吉" : `あと${leftTop}回以内に必ず超大吉`}</span>
        </p>
        <p className="hy-hint">{free || s.free === today ? "霊玉は単語を覚えるともらえます。お金はかかりません。" : "その日の最初の戦いを終えると、1回無料で引けます。霊玉は単語を覚えるともらえます。お金はかかりません。"}</p>

        {story && (
          <section className="hy-tier">
            <h3>「{tale.name}」ゆかりの物</h3>
            <p className="hy-src">{tale.text}。</p>
            <p className="hy-src">限定の「{WEAPONS[tale.lim].name}」は{LIMIT_RATE}%で出て、{LIMIT_PITY}回以内に必ず1回出ます。この回数は、物語が入れかわっても引きつぎます。ほかは、引いた運の中の半分がゆかりの物になります。大吉などの出やすさと霊玉は、いつものおみくじと同じで、限定の分だけ小吉が減ります。</p>
            <ul>
              {tale.ids.map((id) => {
                const own = ownItem(s, id);
                return (
                  <li key={id}>
                    <ItemIcon id={id} v={vrOf(s, id)} dark={!own} />
                    <span>{itemOf(id).name}</span>
                    <i>{itemOf(id).luck}</i>
                    {!inBox(s, id) && <i>妖怪から</i>}
                  </li>
                );
              })}
            </ul>
            <p className="hy-src">
              {TALE_DAYS}日ごとに入れかわります。次は「{next.name}」で、限定は「{WEAPONS[next.lim].name}」。
            </p>
          </section>
        )}
        <h2 className="hy-sub">
          集めた物<small>{have}/{ITEM_IDS.length}</small>
        </h2>
        <p className="hy-hint">
          どれを引いても、{VARIANTS[1].rate}%で<VBadge v={1} />（攻撃+{VARIANTS[1].atk}）、{VARIANTS[2].rate}%で<VBadge v={2} />（攻撃+{VARIANTS[2].atk}）の特別な版になります。
        </p>
        <section className="hy-tier">
          <h3>
            限定
            <small>物語のおみくじだけ・{LIMIT_RATE}%で出る</small>
          </h3>
          <ul>
            {LIMITED.map((id) => {
              const { tale: t, days: d } = limitedIn(today, id);
              return (
                <li key={id}>
                  <ItemIcon id={id} v={vrOf(s, id)} dark={!ownItem(s, id)} />
                  <span>{WEAPONS[id].name}</span>
                  <i>{t.name}</i>
                  <i>{d ? `${d}日後` : "今だけ"}</i>
                </li>
              );
            })}
          </ul>
        </section>
        {LUCKS.map((k) => (
          <section key={k} className="hy-tier">
            <h3>
              {k}
              <small>{LUCK[k]}%で出る</small>
            </h3>
            <ul>
              {ITEM_IDS.filter((id) => itemOf(id).luck === k && !isLimited(id)).map((id) => {
                const own = ownItem(s, id);
                const name = isWeapon(id) ? WEAPONS[id].name : TREASURES[id].name;
                return (
                  <li key={id} className={own ? "" : "hy-locked"}>
                    <ItemIcon id={id} v={vrOf(s, id)} dark={!own} />
                    <span>{own ? name : isWeapon(id) && !DRAW_WEAPONS.includes(id) ? "妖怪から" : "？？？"}</span>
                    {own && s.vr[id] > 0 && (
                      <i>
                        {(s.vr[id] & 1) > 0 && <VBadge v={1} />}
                        {(s.vr[id] & 2) > 0 && <VBadge v={2} />}
                      </i>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="hy-hint">「妖怪から」の武器は、妖怪や強敵を倒して手に入れると、おみくじからも出るようになります。</p>
      </Sheet>
    </>
  );
}
/** 10連の中で、どれを先に見せるか */
const worth = (d: Drawn) => (d.lim ? 50 : luckNo(d.luck) * 10) + d.v * 2 + (d.fresh ? 1 : 0);
const luckNo = (l: Luck) => ({ 超大吉: 4, 大吉: 3, 吉: 2, 小吉: 1 })[l];
