"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import {
  DRAW_COST, DRAW_WEAPONS, ITEM_IDS, LIMITED, LIMIT_PITY, LIMIT_RATE, LUCK, LUCKS, PITY, PITY_TOP, REFUND, TALES, TEN, TOP_VR, TREASURES, VARIANTS, WEAPONS, canDraw, canTen, drawOmikuji, drawTen, freeDraw, gemsOf, isLimited, isWeapon, inBox, itemOf, limitedIn, namePts, ownItem, taleNow, tenCost, trText, useHyakki, vrOf, weaponAtk, wishOf,
  type Drawn, type ItemId, type Luck,
} from "@/lib/hyakki";
import { traitsOf, useOf } from "@/lib/hyakki-traits";
import { buzz } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { BOX_ART } from "./art2";
import { makeFx, type Fx } from "./fx";
import { gistOf } from "@/lib/hyakki-gist";
import { Panel } from "./Panel";
import { Hero } from "./Shelf";
import { NamePanel, WishPanel } from "./Extras";
import Trial from "./Trial";
import { calm, Gems, ItemIcon, rarity, VBadge } from "./parts";

const cedar = (x: number, y: number, k: number) => `<path d="M${x} ${y - 200 * k}L${x + 34 * k} ${y - 120 * k}H${x + 18 * k}L${x + 48 * k} ${y - 50 * k}H${x + 10 * k}V${y}H${x - 10 * k}V${y - 50 * k}H${x - 48 * k}L${x - 18 * k} ${y - 120 * k}H${x - 34 * k}Z"/>`;
const lantern = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="46" fill="#ffbe6e" opacity=".2"/><path d="M${x - 17} ${y - 18}L${x} ${y - 34}L${x + 17} ${y - 18}ZM${x - 5} ${y + 16}H${x + 5}V${y + 74}H${x - 5}ZM${x - 16} ${y + 74}H${x + 16}V${y + 84}H${x - 16}ZM${x - 14} ${y + 12}H${x + 14}V${y + 18}H${x - 14}Z" fill="#1b0a2b"/><path d="M${x - 11} ${y - 18}H${x + 11}V${y + 12}H${x - 11}Z" fill="#ffd27d"/>`;
/** 夜の社：月と杉、朱の鳥居、石段と灯籠 */
const YASHIRO = `<defs><linearGradient id="hy-y-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f3d"/><stop offset=".7" stop-color="#6b2a63"/><stop offset="1" stop-color="#8a2f66"/></linearGradient></defs>
<rect width="390" height="520" fill="url(#hy-y-sky)"/><circle cx="195" cy="150" r="96" fill="#ffb58a" opacity=".14"/><circle cx="195" cy="150" r="66" fill="#ffe6c4"/>
<g fill="#2a1244">${cedar(30, 420, 1.5)}${cedar(362, 420, 1.55)}${cedar(100, 420, 1.05)}${cedar(296, 420, 1.1)}</g>
<path d="M0 400Q195 372 390 400V520H0Z" fill="#2f1a4a"/><path d="M146 392H244L300 520H90Z" fill="#6b4a80"/><path d="M138 412H252M127 436H263M116 462H274M104 490H286" stroke="#2f1a4a" stroke-width="3"/>
<path d="M36 74Q195 104 354 74L350 96Q195 122 40 96Z" fill="#1b0a2b"/><path d="M42 96Q195 122 348 96L345 112Q195 136 45 112Z" fill="#d92b48"/><path d="M58 150H332V168H58Z" fill="#c9304a"/><path d="M184 118H206V152H184Z" fill="#c9304a"/>
<path d="M76 116H100L96 420H68ZM314 116H290L294 420H322Z" fill="#d92b48"/><path d="M66 402H98V420H64ZM292 402H324L326 420H292Z" fill="#1b0a2b"/>
${lantern(38, 366)}${lantern(352, 366)}`;

/** おみくじ：霊玉か、1日1回の無料で、武器か宝物を引く */
export default function Omikuji({ at, open, onClose }: { at: string; open: (v: string) => void; onClose: () => void }) {
  const { s, wear, equip } = useHyakki();
  const today = dayKey();
  const { tale, next } = taleNow(today);
  /** 物語のおみくじを引くか、いつものおみくじを引くか */
  const [story, setStory] = useState(true);
  const [shake, setShake] = useState(false);
  /** 今回引いた物（1つか10）と、そのうちくわしく見せている物 */
  const [got, setGot] = useState<Drawn[]>([]);
  const [pick, setPick] = useState(0);
  /** 箱からもれる光の色（引いた中でいちばん良い物の運） */
  const [omen, setOmen] = useState(0);
  /** 10連のお札を、めくり終えたか */
  const [seen, setSeen] = useState(true);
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

  /** 良い物ほど、花火を派手にする */
  const cheer = (d: Drawn) => {
    const c = canvas.current;
    if (!c) return;
    const n = d.lim ? 14 : Math.max({ 超大吉: 9, 大吉: 5, 吉: 1, 小吉: 1 }[d.luck], [0, 5, 9, 14][d.v]);
    if (n > 1) buzz([40, 60, 160]);
    const cols = d.v === 3 ? ["#ff8fa3", "#ffd34d", "#8ff0a8", "#7fd8ff", "#c3a2ff", "#fff"] : d.v ? [VARIANTS[d.v].color, "#fff"] : d.lim ? [WEAPONS[tale.lim].color, "#fff", "#ffd34d", "#ff5d8f"] : { 超大吉: ["#ffd34d", "#fff", "#ff5d8f", "#6fe8ff"], 大吉: ["#ffd34d", "#fff", "#e0263f"], 吉: ["#ff8455", "#fff", "#ffd9a0"], 小吉: ["#cbbfd9", "#fff"] }[d.luck];
    for (let i = 0; i < n; i++) setTimeout(() => fx.current?.burst(c.clientWidth / 2, c.clientHeight * 0.32, n > 1 ? 60 : 26, cols, n > 1 ? 9 : 5), i * 200);
  };
  /** めくっている途中で押したら、残りをすぐに全部めくる */
  const hurry = () => {
    if (seen || !res) return;
    clearTimeout(timer.current);
    setSeen(true);
    cheer(res);
  };

  const free = freeDraw(s, today);
  const ok = canDraw(s, today);
  const okTen = canTen(s, today);
  const draw = (many: boolean) => {
    if (shake || !(many ? okTen : ok)) return;
    // 先に引いて保存しておく（振っている途中で閉じても、引いた物は残る）
    const from = story ? tale : null;
    const ds = many ? drawTen(today, from) : [drawOmikuji(today, from)].filter((x) => x !== null);
    if (!ds.length) return;
    // 前の10連をめくっている途中なら、そこで止める
    clearTimeout(timer.current);
    // 10連では、いちばん良い物を先に見せる
    const top = ds.reduce((a, x, k) => (worth(x) > worth(ds[a]) ? k : a), 0);
    const d = ds[top];
    setGot([]);
    setPick(top);
    setOmen(rareOf(d));
    setSeen(!many || calm());
    setShake(true);
    buzz([20, 80, 20, 80, 20]);
    timer.current = setTimeout(
      () => {
        setShake(false);
        setGot(ds);
        if (!many || calm()) return cheer(d);
        timer.current = setTimeout(() => {
          setSeen(true);
          cheer(d);
        }, ds.length * FLIP + 450);
      },
      calm() ? 0 : 1400,
    );
  };
  const t = res && itemOf(res.id);
  const trying = at === "try" && !!res && isWeapon(res.id);
  const left = Math.max(1, PITY - (s.draws - s.big));
  const leftTop = Math.max(1, PITY_TOP - (s.draws - s.top));
  const leftLim = Math.max(1, LIMIT_PITY - (s.sd - s.sl));
  const wish = wishOf(s);
  const have = ITEM_IDS.filter((id) => ownItem(s, id)).length;
  const using = res && (s.eq === res.id || s.tq === res.id || s.tq2 === res.id);

  const meters: [string, number, number][] = [...(story ? [["限定", leftLim, LIMIT_PITY] as [string, number, number]] : []), ["大吉以上", left, PITY], ["超大吉", leftTop, PITY_TOP]];
  const Eff = ({ id }: { id: ItemId }) => {
    const e = gistOf(s, id);
    return (
      <small className="hy-eff">
        {e.when} <b>{e.v}</b>
      </small>
    );
  };
  return (
    <>
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      <div className="hy-world hy-yashiro" inert={!!at && (at !== "try" || trying)}>
        <svg className="hy-yashiro-bg" viewBox="0 0 390 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: YASHIRO }} />
        <header>
          <button onClick={onClose} className="hy-back">
            戻る
          </button>
          <h1 className="hy-brush">おみくじ</h1>
          <span className="hy-right">
            <Gems n={gemsOf(s)} />
          </span>
        </header>
        <i className={`hy-dusk ${shake || got.length ? "hy-dusk-on" : ""}`} aria-hidden="true" />
        <div className="hy-tabs hy-tale-tabs">
          {([[true, tale.name, "今日だけ"], [false, "いつもの", ""]] as const).map(([k, name, sub]) => (
            <button
              key={name}
              aria-pressed={story === k}
              disabled={shake}
              onClick={() => {
                setStory(k);
                setGot([]);
              }}
            >
              {name}
              {sub && <small>{sub}</small>}
            </button>
          ))}
        </div>
        <div className="hy-stage" role="status" onClick={hurry}>
          {res && t ? (
            <div className={`hy-drawn ${ten ? "hy-drawn-10" : ""}`}>
              {ten && (
                <ul key={s.draws} className="hy-ten">
                  {got.map((d, k) => (
                    <li key={k} className={`hy-r${rareOf(d)}`}>
                      <button aria-pressed={seen && k === pick} onClick={() => seen && setPick(k)}>
                        <ItemIcon id={d.id} v={d.v} />
                        <b>{d.lim ? "限定" : d.luck}</b>
                        <small>{d.fresh ? "新しい" : d.refund ? `霊玉${REFUND}` : `${d.lv}段`}</small>
                        <span className="sr-only">{itemOf(d.id).name}</span>
                      </button>
                      {!seen && <i className="hy-ura" style={{ animationDelay: `${k * FLIP + 200}ms` }} aria-hidden="true" />}
                    </li>
                  ))}
                </ul>
              )}
              {!ten && (
                <div key={s.draws} className={`hy-reveal hy-r${rareOf(res)}`}>
                  <i className="hy-rays" aria-hidden="true" />
                  <ItemIcon id={res.id} v={res.v} />
                  <p className="hy-brush">{res.lim ? "限定" : res.luck}</p>
                </div>
              )}
              {seen && (
              <div key={`${s.draws}-${pick}`} className={`hy-slip ${ten ? "" : "hy-slip-1"} hy-r${rareOf(res)}`}>
                {ten && <p className="hy-brush">{res.lim ? "限定" : res.luck}</p>}
                <div>
                  {ten && <ItemIcon id={res.id} v={res.v} />}
                  <h2 className="hy-brush">{t.name}</h2>
                  <p className="hy-slip-new">
                    {isWeapon(res.id) ? `武器　攻撃${weaponAtk(s, res.id)}` : "宝物"}
                    <VBadge v={res.v} />
                    <b>{res.v === 3 && "金とダイヤがそろって虹に・"}{res.wish && "天井で選んだ物・"}{res.refund ? `最高の段なので霊玉${REFUND}に` : res.fresh ? "新しく手に入れた" : `${res.lv}段に上がった`}</b>
                  </p>
                </div>
                <Hero e={gistOf(s, res.id)} />
                <div className="hy-slip-btns">
                  {isWeapon(res.id) && (
                    <button className="hy-line" onClick={() => open("omikuji&at=try")}>
                      試し斬り
                    </button>
                  )}
                  {s.auto ? (
                    <p className="hy-slip-note">「おまかせ」中は、相手に合うときに自動で装備されます</p>
                  ) : (
                    !using && (
                      <button className="hy-line" onClick={() => (isWeapon(res.id) ? equip(res.id) : wear(res.id))}>
                        {isWeapon(res.id) ? "装備する" : "身につける"}
                      </button>
                    )
                  )}
                </div>
                <p>{isWeapon(res.id) ? traitsOf(res.id).slice(0, 2).join("。") : trText(s, res.id)}</p>
              </div>
              )}
            </div>
          ) : (
            <div className={`hy-yard ${shake ? "hy-yard-on" : ""} ${omen ? `hy-r${omen}` : ""}`}>
              {story && (
                <button className="hy-enshrined" disabled={shake} onClick={() => open("omikuji&at=lim")}>
                  <ItemIcon id={tale.lim} v={vrOf(s, tale.lim)} />
                  <b className="hy-brush">{WEAPONS[tale.lim].name}</b>
                  <small>{ownItem(s, tale.lim) ? "限定（持っている）" : "今日だけの限定"}</small>
                  <Eff id={tale.lim} />
                </button>
              )}
              {shake && <i className="hy-omen" aria-hidden="true" />}
              <svg className={`hy-box ${shake ? "hy-shake" : ""}`} viewBox="20 -60 160 280" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BOX_ART }} />
            </div>
          )}
        </div>
        <div className="hy-offer">
          <ul className={`hy-odds ${story ? "" : "hy-odds-2"}`}>
            {meters.map(([name, n, all]) => (
              <li key={name} className={`hy-r${{ 限定: 5, 大吉以上: 3, 超大吉: 4 }[name]}`}>
                <span>{name}まで</span>
                <b>{n === 1 ? "次で必ず" : `あと${n}回`}</b>
                <i aria-hidden="true">
                  <i style={{ width: `${((all - n + 1) / all) * 100}%` }} />
                </i>
              </li>
            ))}
          </ul>
          <button className={`hy-krow hy-wish ${got.length ? "hy-wish-low" : ""}`} disabled={shake} onClick={() => open("omikuji&at=wish")}>
            <span>天井の超大吉</span>
            <b>{wish ? itemOf(wish).name : "まだ選んでいない"}</b>
            <em>{wish ? "変える" : "選ぶ"}</em>
          </button>
          <div className="hy-pulls">
            <button className="hy-big" disabled={!ok || shake} onClick={() => draw(false)}>
              1回引く
              <small>{free ? "今日は無料" : `霊玉 ${DRAW_COST}`}</small>
            </button>
            <button className="hy-big hy-pull-ten" disabled={!okTen || shake} onClick={() => draw(true)}>
              {TEN}連
              <small>
                霊玉 {tenCost(s, today)}
                {free && "（1回無料）"}
              </small>
            </button>
          </div>
          <div className="hy-links">
            <button className="hy-link" onClick={() => open("omikuji&at=box")}>
              確率・集めた物 {have}/{ITEM_IDS.length}
            </button>
            <button className="hy-link" onClick={() => open("omikuji&at=name")}>
              好きな武器を指名 {namePts(s)}点
            </button>
          </div>
        </div>
      </div>
      {trying && isWeapon(res.id) && <Trial s={s} id={res.id} onClose={onClose} />}
      {at === "lim" && (
        <Panel title={WEAPONS[tale.lim].name} sub={`${WEAPONS[tale.lim].yomi}　「${tale.name}」の限定`} rare={5} art={<div className="hy-fitting"><ItemIcon id={tale.lim} v={vrOf(s, tale.lim)} /></div>} onShut={onClose}>
          <Hero e={gistOf(s, tale.lim)} />
          <ul className="hy-traits">
            {traitsOf(tale.lim).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="hy-use">
            <b>向く場面</b>
            {useOf(tale.lim)}
          </p>
          <p className="hy-src">{WEAPONS[tale.lim].src}</p>
          <p className="hy-src">
            {LIMIT_RATE}%で出て、{LIMIT_PITY}回以内に必ず1回出ます。出るのは今日だけで、{TALES.length}日ごとにまた回ってきます。
          </p>
        </Panel>
      )}
      {at === "name" && <NamePanel onShut={onClose} />}
      {at === "wish" && <WishPanel onShut={onClose} />}
      {at === "box" && (
        <Panel title="出る物と確率" onShut={onClose}>
          <p className="hy-src">{free || s.free === today ? "霊玉は単語を覚えるともらえます。お金はかかりません。" : "その日の最初の戦いを終えると、1回無料で引けます。霊玉は単語を覚えるともらえます。お金はかかりません。"}</p>
        {story && (
          <section className="hy-tier">
            <h3>「{tale.name}」ゆかりの物</h3>
            <p className="hy-src">{tale.text}。</p>
            <p className="hy-src">限定の「{WEAPONS[tale.lim].name}」は{LIMIT_RATE}%で出て、{LIMIT_PITY}回以内に必ず1回出ます。この回数は、物語が入れかわっても引きつぎます。限定が出ても、大吉以上と超大吉の「あと何回」は戻りません（同じ回に重なったときは、次の1回で出ます）。ほかは、引いた運の中の半分がゆかりの物になります。大吉などの出やすさと霊玉は、いつものおみくじと同じで、限定の分だけ小吉が減ります。</p>
            <ul>
              {tale.ids.map((id) => {
                const own = ownItem(s, id);
                return (
                  <li key={id} className={`hy-r${rarity(id)}`}>
                    <ItemIcon id={id} v={vrOf(s, id)} dark={!own} />
                    <span>{itemOf(id).name}</span>
                    <i>{itemOf(id).luck}</i>
                    {!inBox(s, id) && <i>妖怪から</i>}
                  </li>
                );
              })}
            </ul>
            <p className="hy-src">
              毎日、夜の0時に入れかわります。明日は「{next.name}」で、限定は「{WEAPONS[next.lim].name}」。
            </p>
          </section>
        )}
        <h2 className="hy-sub">
          集めた物<small>{have}/{ITEM_IDS.length}</small>
        </h2>
        <p className="hy-hint">
          どれを引いても、{VARIANTS[1].rate}%で<VBadge v={1} />、{VARIANTS[2].rate}%で<VBadge v={2} />の特別な版になります。<b>超大吉と限定は金{TOP_VR[1]}%・ダイヤ{TOP_VR[2]}%</b>で、同じ版は重ならず、まだ持っていないほうになります。武器の攻撃は金で{VARIANTS[1].mul}倍、ダイヤで{VARIANTS[2].mul}倍。宝物は攻撃+{VARIANTS[1].atk}と+{VARIANTS[2].atk}。同じ物で両方そろうと、最強の<VBadge v={3} />（{VARIANTS[3].mul}倍・+{VARIANTS[3].atk}）に。
        </p>
        <section className="hy-tier hy-r5">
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
                  <Eff id={id} />
                  <i>{t.name}</i>
                  <i>{d ? (d === 1 ? "明日" : `${d}日後`) : "今日だけ"}</i>
                </li>
              );
            })}
          </ul>
        </section>
        <Later>
          {() =>
            LUCKS.map((k) => (
              <section key={k} className={`hy-tier hy-r${luckNo(k)}`}>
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
                        {own && <Eff id={id} />}
                        {own && s.vr[id] > 0 && (
                          <i>
                            <VBadge v={vrOf(s, id)} />
                          </i>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          }
        </Later>
        <p className="hy-hint">「妖怪から」の武器は、妖怪や強敵を倒して手に入れると、おみくじからも出るようになります。</p>
        </Panel>
      )}
    </>
  );
}
/** 下のほうの長い一覧は、札がせり上がりきってから出す（同時に作ると、せり上がる動きが止まる） */
function Later({ children }: { children: () => React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setOn(true)), 320);
    return () => clearTimeout(t);
  }, []);
  return on ? children() : null;
}
/** 10連のお札を、次の1枚をめくるまでの間（ミリ秒） */
const FLIP = 130;
const rareOf = (d: Drawn) => (d.lim ? 5 : luckNo(d.luck));
/** 10連の中で、どれを先に見せるか */
const worth = (d: Drawn) => (d.lim ? 50 : luckNo(d.luck) * 10) + (d.v === 3 ? 45 : d.v * 2) + (d.fresh ? 1 : 0);
const luckNo = (l: Luck) => ({ 超大吉: 4, 大吉: 3, 吉: 2, 小吉: 1 })[l];
