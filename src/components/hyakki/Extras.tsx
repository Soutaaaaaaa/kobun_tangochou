"use client";

import { useMemo, useState } from "react";
import {
  CHARMS, FUSE, FUSE_COST, ITEM_IDS, MEMORY, PITY_TOP, VARIANTS, WEAPONS, canFuse, canName, fusable, fuse, gemsOf, guess, isWeapon, itemOf, luckName, loadout, lvOf, memoryPct, nameCost, nameIt, nameable, namePts, ownItem, saveKit, storePct, trLv, useHyakki, vrOf, wearKit, wearingKit, wishFor, wishOf, wishable,
  type Gear, type HyakkiSave, type ItemId, type NameV, type Style, type Target, type Variant, type WeaponId,
} from "@/lib/hyakki";
import { gistOf } from "@/lib/hyakki-gist";
import { traitsOf } from "@/lib/hyakki-traits";
import { KITS } from "@/lib/hyakki-save";
import { buzz } from "@/lib/settings";
import { Panel } from "./Panel";
import { ItemIcon, VBadge, rarity } from "./parts";
import { Hero } from "./Shelf";

/** 装備セットの切り替え。入っているセットは押すだけで替わる。edit＝空きに今の装備を入れる・直すボタンも出す */
export function KitRow({ edit }: { edit?: () => void }) {
  const { s } = useHyakki();
  if (!edit && !s.ks.a.some(Boolean)) return null;
  return (
    <div className="hy-kits" role="group" aria-label="装備セット">
      {KITS.map((name, k) => {
        const x = s.ks.a[k];
        if (!x && !edit) return null;
        return (
          <button key={name} aria-pressed={wearingKit(s, k)} onClick={() => (buzz(15), x ? wearKit(k) : saveKit(k))}>
            {x ? (
              <span aria-hidden="true">
                {[x.eq, x.eq2].map((id, i) => id && <ItemIcon key={i} id={id} v={vrOf(s, id)} />)}
              </span>
            ) : (
              <i aria-hidden="true">＋</i>
            )}
            <b>{name}</b>
          </button>
        );
      })}
      {edit && (
        <button className="hy-kits-edit" onClick={edit}>
          直す
        </button>
      )}
    </div>
  );
}

export function KitPanel({ onShut }: { onShut: () => void }) {
  const { s } = useHyakki();
  return (
    <Panel title="装備セット" sub="武器・宝物・護符をまとめて替える" onShut={onShut}>
      <ul className="hy-kitlist">
        {KITS.map((name, k) => {
          const x = s.ks.a[k];
          const on = wearingKit(s, k);
          return (
            <li key={name}>
              <h3>{name}</h3>
              <p>
                {x ? [x.eq, x.eq2, x.tq, x.tq2].map((id, i) => id && <ItemIcon key={i} id={id} v={vrOf(s, id)} />) : <small>まだ空き</small>}
              </p>
              <button disabled={!x || on} onClick={() => wearKit(k)}>
                {on ? "装備中" : "装備する"}
              </button>
              <button disabled={on} onClick={() => saveKit(k)}>
                今の装備を入れる
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hy-src">セットを選ぶと「おまかせ」は切れます。</p>
    </Panel>
  );
}

/** 蔵の力：集めた物の数だけ上がる攻撃の、しくみと内訳 */
export function StorePanel({ onShut }: { onShut: () => void }) {
  const { s } = useHyakki();
  const has = (bit: 1 | 2) => ITEM_IDS.filter((id) => s.vr[id] & bit).length;
  const [own, gold, dia, base, now] = [ITEM_IDS.filter((id) => ownItem(s, id)).length, has(1), has(2), storePct(s), loadout(s).store];
  const rows: [string, string, number][] = [
    ["武器・宝物", `1種類ごとに+1%　${own}/${ITEM_IDS.length}種類`, own],
    ["金の版", `1つごとに、さらに+1%　${gold}つ`, gold],
    ["ダイヤの版", `1つごとに、さらに+2%　${dia}つ`, dia * 2],
    ["護符", `1枚ごとに+1%　${s.ch.length}/${CHARMS.length}枚`, s.ch.length],
  ];
  return (
    <Panel title="蔵の力" sub="集めた物の数だけ、攻撃が上がる" onShut={onShut}>
      <Hero e={{ when: "今の蔵の力", v: `+${now}%`, n: "攻撃" }} />
      <p>装備していなくても、持っているだけで効きます。</p>
      <ul className="hy-klist">
        {rows.map(([name, how, n]) => (
          <li key={name}>
            <b>{name}</b>
            <small>{how}</small>
            <em>+{n}%</em>
          </li>
        ))}
        {now !== base && (
          <li>
            <b>十種神宝</b>
            <small>身につけているあいだ、蔵の力が上がる</small>
            <em>{Math.round((now / base) * 10) / 10}倍</em>
          </li>
        )}
      </ul>
      <p className="hy-src">上がるのは、新しい種類か、はじめての金・ダイヤを手に入れたときです。同じ物がまた出て段が上がっても、蔵の力は変わりません。</p>
    </Panel>
  );
}

/** 武器の札の「思い出」の行 */
export function Memory({ s, id }: { s: HyakkiSave; id: WeaponId }) {
  const next = MEMORY.find(([n]) => s.mm[id] < n);
  const from = [...MEMORY].reverse().find(([n]) => s.mm[id] >= n)?.[0] ?? 0;
  return (
    <div>
      <dt>思い出</dt>
      <dd>
        <span className="hy-stat">
          <i style={{ width: next ? `${((s.mm[id] - from) / (next[0] - from)) * 100}%` : "100%" }} />
        </span>
        <b>{s.mm[id]}語</b>
        <small>
          攻撃+{memoryPct(s, id)}%{next && `　あと${next[0] - s.mm[id]}語で+${next[1]}%`}
        </small>
      </dd>
    </div>
  );
}

const rate = (x: number) => Math.round(x * 100);
/** 合成：別の武器の効果を、弱めてこの武器に移す */
export function FusePanel({ id, foe, st, gearFor, onShut }: { id: WeaponId; foe: Target; st: Style; /** その武器を1本目に持ったときの装備 */ gearFor: (s: HyakkiSave, id: WeaponId) => Gear; onShut: () => void }) {
  const { s } = useHyakki();
  const now = s.fz[id]?.id;
  const gear = useMemo(() => gearFor(s, id), [gearFor, s, id]);
  const [pick, setPick] = useState<WeaponId | null>(null);
  // 移したときの1戦のダメージの伸び。効果の大きい順に並べる
  const list = useMemo(() => {
    const d = Math.max(1, guess({ ...s, fz: {} }, foe, st, gear).dmg);
    return fusable(s, id)
      .map((x) => ({ x, up: guess({ ...s, fz: { [id]: { at: 1, id: x } } }, foe, st, gear).dmg / d - 1 }))
      .sort((a, b) => b.up - a.up);
  }, [s, id, foe, st, gear]);
  return (
    <Panel title="合成" sub={`別の武器の効果を、${rate(FUSE)}%の強さで移す`} onShut={onShut}>
      <p className="hy-src">
        「{WEAPONS[id].name}」を1本目に持つと、2本目とは別に効きます。移せるのは1つ。もとの武器はなくなりません。
      </p>
      <ul className="hy-fuse">
        {list.map(({ x, up }) => (
          <li key={x}>
            <button aria-pressed={pick === x} disabled={now === x} onClick={() => setPick(x)}>
              <ItemIcon id={x} v={vrOf(s, x)} />
              <b>{WEAPONS[x].name}</b>
              <em>{now === x ? "合成中" : gear.eq2 === x ? "2本目に装備中" : up > 0.005 ? `▲${rate(up)}%` : "―"}</em>
              <small>{traitsOf(x)[0]}</small>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="hy-none">移せる武器を、まだ持っていません</p>}
      {list.length > 0 && (
        <button className="hy-big hy-paybtn" disabled={!pick || !canFuse(s, id, pick)} onClick={() => pick && (buzz([20, 40, 80]), fuse(id, pick), setPick(null))}>
          {pick ? `${WEAPONS[pick].name}の効果を移す` : now ? "替える武器を選ぶ" : "移す武器を選ぶ"}
          <small>
            霊玉 {gemsOf(s)}/{FUSE_COST}
          </small>
        </button>
      )}
    </Panel>
  );
}

/** 指名：おみくじを引いてたまった点で、好きな武器か宝物をもらう。金・ダイヤの版も選べる */
export function NamePanel({ onShut }: { onShut: () => void }) {
  const { s } = useHyakki();
  const [kind, setKind] = useState<"武器" | "宝物">("武器");
  const [v, setV] = useState<NameV>(0);
  const [got, setGot] = useState("");
  const [pick, setPick] = useState<ItemId | null>(null);
  const pts = namePts(s);
  const list = useMemo(() => nameable(s, v).filter((id) => isWeapon(id) === (kind === "武器")).sort((a, b) => nameCost(a, v) - nameCost(b, v) || Number(ownItem(s, a)) - Number(ownItem(s, b))), [s, v, kind]);
  const short = pick ? nameCost(pick, v) - pts : 0;
  const bonus = (x: 1 | 2 | 3) => (kind === "武器" ? `攻撃${VARIANTS[x].mul}倍` : `攻撃+${VARIANTS[x].atk}`);
  /** もらったあとの版（金とダイヤがそろうと虹） */
  const after = (id: ItemId) => (s.vr[id] | v) as Variant;
  const take = (id: ItemId) => {
    const up = after(id);
    nameIt(id, v);
    buzz([40, 60, 160]);
    setGot(v ? `${itemOf(id).name}が${VARIANTS[up as 1 | 2 | 3].name}になった` : `${itemOf(id).name}をもらった`);
    setPick(null);
  };
  return (
    <Panel title="指名" sub={`いま${pts}点。おみくじを1回引くと1点`} onShut={onShut}>
      <div className="hy-tabs" role="group" aria-label="もらう物">
        {(["武器", "宝物"] as const).map((x) => (
          <button key={x} aria-pressed={kind === x} onClick={() => (setKind(x), setPick(null), setGot(""))}>
            {x}
          </button>
        ))}
      </div>
      <div className="hy-tabs hy-tabs3" role="group" aria-label="もらう版">
        {([0, 1, 2] as const).map((x) => (
          <button key={x} aria-pressed={v === x} onClick={() => (setV(x), setPick(null), setGot(""))}>
            {x ? VARIANTS[x].name : "ふつう"}
          </button>
        ))}
      </div>
      <p className="hy-src">
        {v
          ? `${VARIANTS[v].name}は${bonus(v)}。金とダイヤがそろうと虹（${bonus(3)}）になります。段も1つ上がります。`
          : `好きな${kind}が、おみくじで1回出たときと同じように手に入ります。`}
      </p>
      <ul className="hy-fuse">
        {list.map((id) => (
          <li key={id}>
            <button aria-pressed={pick === id} className={`hy-r${rarity(id)}`} onClick={() => (setPick(id), setGot(""))}>
              <ItemIcon id={id} v={pick === id ? after(id) : vrOf(s, id)} />
              <b>
                {itemOf(id).name} {v > 0 && after(id) === 3 && <VBadge v={3} />}
              </b>
              <em className={pts < nameCost(id, v) ? "hy-far" : ""}>{nameCost(id, v)}点</em>
              <small>
                {luckName(id)}　{ownItem(s, id) ? `${isWeapon(id) ? lvOf(s, id) : trLv(s, id)}段` : "まだ持っていない"}　{gistOf(s, id).when} {gistOf(s, id).v}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="hy-none">もらえる{kind}は、もうありません</p>}
      <button className="hy-big hy-paybtn" disabled={!pick || !canName(s, pick, v)} onClick={() => pick && take(pick)}>
        <span role="status">{got || (pick ? `${v ? `${VARIANTS[v].name}の` : ""}${itemOf(pick).name}をもらう` : `${kind}を選ぶ`)}</span>
        {pick && <small>{short > 0 ? `あと${short}点` : `${nameCost(pick, v)}点を使う`}</small>}
      </button>
    </Panel>
  );
}

/** 天井（超大吉が必ず出る回）でもらう物を選ぶ */
export function WishPanel({ onShut }: { onShut: () => void }) {
  const { s } = useHyakki();
  const now = wishOf(s);
  const left = Math.max(1, PITY_TOP - (s.draws - s.top));
  return (
    <Panel title="天井の超大吉" sub={left === 1 ? "次の1回で必ず出る" : `あと${left}回以内に必ず出る`} onShut={onShut}>
      <p className="hy-src">
        超大吉が{PITY_TOP - 1}回続けて出なかったとき、次の1回で、ここで選んだ物が必ず出ます。いつでも変えられます。その前に運よく出た超大吉は、どれが出るか決まっていません。
      </p>
      <ul className="hy-fuse">
        {wishable(s).map((id) => (
          <li key={id}>
            <button aria-pressed={now === id} className={`hy-r${rarity(id)}`} onClick={() => (buzz(20), wishFor(now === id ? "" : id))}>
              <ItemIcon id={id} v={vrOf(s, id)} />
              <b>{itemOf(id).name}</b>
              <em>{now === id ? "選んでいる" : ""}</em>
              <small>
                {isWeapon(id) ? "武器" : "宝物"}　{ownItem(s, id) ? `${isWeapon(id) ? lvOf(s, id) : trLv(s, id)}段` : "まだ持っていない"}　{gistOf(s, id).when} {gistOf(s, id).v}
              </small>
            </button>
          </li>
        ))}
      </ul>
      <p className="hy-src">もう一度押すと、選ぶのをやめます。選んでいないときは、超大吉の中のどれかが出ます。最高の段でも、虹になるまでは選べます。限定の武器は選べません。童子切と草薙剣は、強敵を倒して手に入れると選べます。</p>
    </Panel>
  );
}
