"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AWAKE, BOSSES, BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, DUOS, DUO_AT, DUO_GEM, GOALS, MAX_LV, MAX_TR, SETS, STAGE_WEAPONS, STYLES, TOWER_TOP, TREASURES, TREASURE_IDS, WEAK, WEAK_MUL, WEAPONS, WEAPON_IDS, YOKAI,
  advise, awake, duoOf, duoText, dwell, dwellMul, dwelling, gemsOf, guess, lookAt, isWeakTo, isWeapon, loadout, lvOf, ougiOf, ownItem, powerText, putOn, raidNow, sameGear, setFull, styleOf, targetOf, trLv, trText, upCost, useHyakki, vrOf, weaponAtk, weaponName,
  type Advice, type Bent, type FoeKind, type Gear, type Goal, type ItemId, type Look, type TreasureId, type WeaponId,
} from "@/lib/hyakki";
import { useSettings } from "@/lib/settings";
import { isKnown } from "@/lib/progress";
import { DWELL } from "@/lib/hyakki-save";
import { computeStreak, dayKey } from "@/lib/streak";
import { BYNUM, headwords } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import { BarKey, Bars, Diff, Mark, bentOf } from "./Gauge";
import { ItemIcon, Sheet, VBadge } from "./parts";

const nameOf = (id: ItemId) => (isWeapon(id) ? WEAPONS[id].name : TREASURES[id].name);

/** 今の持ち物・相手・戦い方で、1戦の目安とおすすめの装備を出す。計算は画面を出したあとにする */
function useAdvice(kind: FoeKind, goals: string) {
  const { s } = useHyakki();
  const { days, loading } = useProgress();
  const [{ hyakkiType, hyakkiOnce }] = useSettings();
  const today = dayKey();
  const streak = days ? computeStreak(days).current : 0;
  // 百物語は「タイプ」だけ
  const typed = kind === "tower" || hyakkiType;
  const st = useMemo(() => styleOf(typed, hyakkiOnce, streak), [typed, hyakkiOnce, streak]);
  const foe = useMemo(() => targetOf(s, kind, today), [s, kind, today]);
  const now = useMemo(() => lookAt(s, foe, st), [s, foe, st]);
  const [list, setList] = useState<Advice[] | null>(null);
  useEffect(() => {
    if (loading) return;
    // 1つずつ間をあけて計算する（持ち物が多くても、画面が止まらないように）
    let t: ReturnType<typeof setTimeout>;
    const step = (todo: Goal[], got: Advice[]) => {
      if (!todo.length) return setList(got);
      t = setTimeout(() => step(todo.slice(1), [...got, ...advise(s, foe, st, [todo[0]])]), 30);
    };
    step(goals.split(",") as Goal[], []);
    return () => clearTimeout(t);
  }, [s, foe, st, goals, loading]);
  return { s, foe, st, now, list };
}

const times = (a: number, b: number) => (Math.round((a / Math.max(1, b)) * 10) / 10).toFixed(1);

/** 弱点と、1戦で与えるダメージの目安。もっと合う装備があれば、その場で変えられる */
export function GearTip({ kind = "", trick }: { kind?: FoeKind; trick?: string }) {
  const { s, foe, now, list } = useAdvice(kind, "max");
  const best = list?.[0];
  const [done, setDone] = useState(false);
  const better = !!best && (best.dmg > now.dmg * 1.05 || (!!kind && best.slain > 0 && !now.slain));
  const gear = s.auto && best ? best.gear : s;
  const on = isWeakTo(gear, foe.id);
  const dmg = s.auto && best ? best.dmg : now.dmg;
  return (
    <p className="hy-foenote">
      <span className={on ? "hy-sharp" : ""}>
        弱点　{WEAK[foe.id].name}
        {on && `（攻撃${WEAK_MUL}倍）`}
      </span>
      <span>1戦で約{dmg}</span>
      {s.auto ? (
        <span className="hy-sharp">おまかせ中</span>
      ) : better ? (
        <button
          onClick={() => {
            putOn(best.gear);
            setDone(true);
          }}
        >
          おすすめに変える{best.dmg > now.dmg * 1.05 && `（${times(best.dmg, now.dmg)}倍）`}
        </button>
      ) : (
        done && <span className="hy-sharp">おすすめの装備にした</span>
      )}
      {trick && <span className="hy-trick">しかけ　{trick}</span>}
    </p>
  );
}

/** おすすめの理由。強さに効いている物を、短く並べる */
function reasons(gear: Gear, foe: { id: Parameters<typeof isWeakTo>[1] }) {
  const out: [string, string][] = [];
  for (const id of [gear.eq, gear.eq2]) if (id) out.push([WEAPONS[id].name, `${WEAK[foe.id].ids.includes(id) ? `弱点で${WEAK_MUL}倍。` : ""}${WEAPONS[id].power}`]);
  return out;
}

function Four({ gear, s }: { gear: Gear; s: ReturnType<typeof useHyakki>["s"] }) {
  const cells: [string, ItemId | ""][] = [["1本目", gear.eq], ["2本目", gear.eq2], ["宝物", gear.tq], ["宝物", gear.tq2]];
  return (
    <ul className="hy-four">
      {cells.map(([label, id], k) => (
        <li key={k} className={id ? "" : "hy-empty"}>
          <small>{label}</small>
          {id ? <ItemIcon id={id} v={vrOf(s, id)} up={isWeapon(id) && awake(s, id)} /> : <i aria-hidden="true" />}
          <span>{id ? nameOf(id) : "なし"}</span>
          {id && isWeapon(id) && (
            <em>
              <Mark bent={bentOf(id)} />
              {STYLES[bentOf(id)].name}
            </em>
          )}
        </li>
      ))}
    </ul>
  );
}

const TABS = [["r", "おすすめ"], ["w", "武器"], ["t", "宝物"], ["s", "組と技"]] as const;
type Tab = (typeof TABS)[number][0];

/** 装備：相手を選ぶと、1戦の目安とおすすめが出る */
export default function Arms({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<FoeKind>("");
  const [tab, setTab] = useState<Tab>("r");
  const { s, foe, st, now, list } = useAdvice(kind, "max,safe,gem");
  const { equip, second, forge, awaken, wear } = useHyakki();
  const gems = gemsOf(s);
  const kit = loadout(s);
  const sets = SETS.filter((x) => setFull(s, x)).length;
  const foes: [FoeKind, string][] = [
    ["", "妖怪"],
    ...(s.tower < TOWER_TOP ? [["tower", "百物語"] as [FoeKind, string]] : []),
    ...(raidNow(s, dayKey()).dead ? [] : [["raid", "大妖怪"] as [FoeKind, string]]),
    ...BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from).map((b) => [b, BOSSES[b].name] as [FoeKind, string]),
  ];
  const owned = { w: WEAPON_IDS.filter((id) => s.lv[id] > 0).length, t: TREASURE_IDS.filter((id) => s.tr[id] > 0).length };
  return (
    <Sheet title="装備" right={<b>霊玉 {gems}</b>} onClose={onClose}>
      <div className="hy-chipset" role="group" aria-label="戦う相手">
        {foes.map(([k, name]) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {name}
          </button>
        ))}
      </div>
      <div className="hy-now-set">
        <p>
          {foe.name}（体力{foe.hp}）に、1戦で約 <b>{now.dmg}</b>
        </p>
        <p>{!foe.kind && now.slain ? `${now.slain}体くらい退治できそうです` : now.slain ? "倒しきれそうです" : foe.kind === "raid" ? "傷は1週間残るので、何日かに分けて倒せます" : foe.kind ? "今の装備では、倒しきれなさそうです" : "傷は次の戦いにも残ります"}</p>
        <Four gear={s} s={s} />
        {kit.met && kit.duo && (
          <p className="hy-good">
            相棒の技「{kit.duo.name}」　{duoText(kit.duo)}
          </p>
        )}
        <Bars look={now} />
        <BarKey />
        <p className="hy-src">棒は1枚ごとのダメージ。すき間の右は、「まだ」にした語を取り返したとき</p>
        <p>
          攻撃 {kit.atk}（武器と宝物{kit.plain}、蔵の力+{kit.store}%{kit.set > 0 && `、組+${kit.set}%`}）
        </p>
      </div>
      <button className="hy-once" role="switch" aria-checked={!!s.auto} onClick={() => putOn(!s.auto && list ? list[0].gear : s, s.auto ? 0 : 1)}>
        <i aria-hidden="true" />
        <b>おまかせ</b>
        <span>戦うたびに、相手に合う装備に変える</span>
      </button>
      <div className="hy-tabs hy-tabs4">
        {TABS.map(([k, name]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {name}
            {k !== "r" && <small>{k === "s" ? sets + s.pl.length : owned[k]}</small>}
          </button>
        ))}
      </div>
      {tab === "r" && (list ? <Picks list={list} now={now} s={s} foe={foe} st={st} /> : <p className="hy-none">計算中</p>)}
      {tab === "w" && <Weapons key={kind} now={now} s={s} foe={foe} st={st} gems={gems} equip={equip} second={second} forge={forge} awaken={awaken} />}
      {tab === "t" && <Treasures key={kind} now={now} s={s} foe={foe} st={st} wear={wear} />}
      {tab === "s" && <Sets s={s} />}
    </Sheet>
  );
}

type Ctx = Pick<ReturnType<typeof useAdvice>, "s" | "foe" | "st"> & { now: Look };

function Picks({ list, now, s, foe, st }: { list: Advice[] } & Ctx) {
  // 中身が同じおすすめは、1つにまとめる
  const cards: { goals: Goal[]; a: Advice }[] = [];
  for (const a of list) {
    const same = cards.find((c) => sameGear(c.a.gear, a.gear));
    if (same) same.goals.push(a.goal);
    else cards.push({ goals: [a.goal], a });
  }
  return (
    <>
      <ul className="hy-picks">
        {cards.map(({ goals, a }) => {
          const on = sameGear(a.gear, s);
          return (
            <li key={goals[0]} className={on ? "hy-on" : ""}>
              <h2 className="hy-brush">{goals.map((g) => GOALS[g].name).join("・")}</h2>
              <p className="hy-src">{goals.map((g) => GOALS[g].text).join("。")}</p>
              <Four gear={a.gear} s={s} />
              <p>
                1戦で約<b className="hy-num">{a.dmg}</b>
                {!on && <span className={a.dmg > now.dmg ? "hy-good" : ""}>今の{times(a.dmg, now.dmg)}倍</span>}
                {goals.includes("gem") && a.gem > 0 && <span>霊玉 およそ+{a.gem}</span>}
              </p>
              {!on && (
                <>
                  <Diff label="今の装備と" now={now.dmg} then={a.dmg} />
                  <Bars look={lookAt(s, foe, st, a.gear)} now={now} />
                  <BarKey ghost />
                </>
              )}
              <dl>
                {reasons(a.gear, foe).map(([n, t]) => (
                  <div key={n}>
                    <dt>{n}</dt>
                    <dd>{t}</dd>
                  </div>
                ))}
                {(() => {
                  const d = duoOf(a.gear);
                  return d && s.pl.includes(d.id) ? (
                    <div>
                      <dt>相棒の技</dt>
                      <dd>「{d.name}」{duoText(d)}</dd>
                    </div>
                  ) : null;
                })()}
                {[a.gear.tq, a.gear.tq2].map((id) => id && (
                  <div key={id}>
                    <dt>{TREASURES[id].name}</dt>
                    <dd>{trText(s, id)}</dd>
                  </div>
                ))}
              </dl>
              <button className="hy-big" disabled={on} onClick={() => putOn(a.gear)}>
                {on ? "装備中" : "この装備にする"}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">
        持っている武器2本と宝物2つの組み合わせから、上で選んだ相手にいちばん合うものを探しています。ダメージは、10語のうち8語を正解したときの目安です。霊玉は、1本目の武器の強化に使うと攻撃が上がります。
      </p>
    </>
  );
}

const BENTS = Object.keys(STYLES) as Bent[];
function Weapons({ now, s, foe, st, gems, equip, second, forge, awaken }: Ctx & { gems: number } & Pick<ReturnType<typeof useHyakki>, "equip" | "second" | "forge" | "awaken">) {
  const [done, setDone] = useState<WeaponId | null>(null);
  const [only, setOnly] = useState<Bent | "weak" | "">("");
  const good = (id: WeaponId) => WEAK[foe.id].ids.includes(id);
  // その武器を1本目に持ちかえたときの目安。並びは開いたときに決める（押すたびに動かないように）
  const first = (id: WeaponId): Gear => ({ ...s, eq: id, eq2: s.eq2 === id ? s.eq : s.eq2 });
  const est = (id: WeaponId) => guess(s, foe, st, first(id)).dmg;
  const [ws] = useState(() => {
    const top = (id: WeaponId) => (id === s.eq ? 2 : id === s.eq2 ? 1 : 0);
    const e = new Map(WEAPON_IDS.map((id) => [id, s.lv[id] > 0 ? est(id) : 0]));
    return WEAPON_IDS.filter((id) => s.lv[id] > 0).sort((a, b) => top(b) - top(a) || e.get(b)! - e.get(a)!);
  });
  const yet = WEAPON_IDS.filter((id) => s.lv[id] === 0 && !DRAW_WEAPONS.includes(id));
  const show = ws.filter((id) => !only || (only === "weak" ? good(id) : STYLES[only].ids.includes(id)));
  const tags: [Bent | "weak" | "", string][] = [["", "すべて"], ["weak", "弱点"], ...BENTS.map((b) => [b, STYLES[b].name] as [Bent, string])];
  return (
    <>
      <div className="hy-chipset hy-sub-chips" role="group" aria-label="しぼりこみ">
        {tags.map(([k, name]) => (
          <button key={k} aria-pressed={only === k} onClick={() => setOnly(k)}>
            {k && k !== "weak" && <Mark bent={k} />}
            {name}
          </button>
        ))}
      </div>
      {only && <p className="hy-src">{only === "weak" ? `${foe.name}に攻撃${WEAK_MUL}倍` : STYLES[only].text}</p>}
      <ul className="hy-arms">
        {show.map((id) => {
          const w = WEAPONS[id];
          const lv = lvOf(s, id);
          const on = s.eq === id;
          const on2 = s.eq2 === id;
          const cost = upCost(s.lv[id]);
          const v = vrOf(s, id);
          const up = awake(s, id);
          const o = ougiOf(id, up);
          return (
            <li key={id} className={on || on2 ? "hy-on" : ""}>
              <ItemIcon id={id} v={v} up={up} />
              <div>
                <h2 className="hy-brush">
                  {weaponName(s, id)}
                  <VBadge v={v} />
                </h2>
                <p className="hy-atk">
                  攻撃 <b key={`${lv}${up}`} className={done === id ? "hy-up" : ""}>{weaponAtk(s, id)}</b>
                  <span>
                    {w.luck}　{up ? "覚醒" : lv === MAX_LV ? "最高の段" : `${lv}段`}
                  </span>
                </p>
                <p>
                  <b className="hy-kata">
                    <Mark bent={bentOf(id)} />
                    {w.kata}
                  </b>
                  <b>{w.power}{up && `。会心の倍率+${AWAKE.crit}`}</b>
                </p>
                {good(id) && <p className="hy-good">弱点で{WEAK_MUL}倍</p>}
                <details>
                  <summary>奥義と由来</summary>
                  <p>
                    奥義「{o.name}」　{o.text}
                  </p>
                  <p className="hy-src">{w.yomi}。{w.src}</p>
                </details>
              </div>
              <Dwell id={id} s={s} />
              {!on && (
                <div className="hy-gauge">
                  <Diff label="1本目にすると" now={now.dmg} then={est(id)} />
                  {!on2 && <Diff label="2本目にすると" now={now.dmg} then={guess(s, foe, st, { ...s, eq2: id }).dmg} />}
                  <details>
                    <summary>1枚ごとのダメージ（1本目にしたとき）</summary>
                    <Bars look={lookAt(s, foe, st, first(id))} now={now} />
                    <BarKey ghost />
                  </details>
                </div>
              )}
              <div className="hy-two hy-three">
                <button aria-pressed={on} disabled={on} onClick={() => equip(id)}>
                  1本目
                </button>
                <button aria-pressed={on2} disabled={on} onClick={() => second(id)}>
                  2本目
                </button>
                {lv < MAX_LV ? (
                  <button
                    disabled={gems < cost}
                    onClick={() => {
                      forge(id);
                      setDone(id);
                    }}
                  >
                    強化 +2<small>霊玉 {cost}</small>
                  </button>
                ) : (
                  <button
                    disabled={up || gems < AWAKE.cost}
                    onClick={() => {
                      awaken(id);
                      setDone(id);
                    }}
                  >
                    {up ? "覚醒した" : "覚醒"}
                    {!up && <small>霊玉 {AWAKE.cost}</small>}
                  </button>
                )}
              </div>
            </li>
          );
        })}
        {show.length === 0 && <li className="hy-none">まだ持っていません。おみくじや、妖怪を倒して手に入ります。</li>}
        {!only &&
          yet.map((id) => (
            <li key={id} className="hy-locked">
              <ItemIcon id={id} dark />
              <div>
                <h2 className="hy-brush">？？？</h2>
                <p>{dropper(id)}を倒すと手に入る</p>
              </div>
            </li>
          ))}
      </ul>
      <p className="hy-hint">
        攻撃の数字と奥義は1本目のもの、強みは2本とも効きます。どちらかが弱点の武器なら、攻撃が2倍になります。蔵の力は、武器か宝物を1種類持つごとに1%上がります（金の版はさらに1%、ダイヤの版は2%）。
      </p>
      <p className="hy-hint">霊玉は、覚えた1語で2個、妖怪を倒すと30個、その日の最初の戦いで20個もらえます。強敵・百物語・大妖怪・依頼でももらえます。</p>
    </>
  );
}

/** 武器に宿した語と、宿す語をえらぶ一覧 */
const DWELL_LIST = 30;
function Dwell({ id, s }: { id: WeaponId } & Pick<Ctx, "s">) {
  const { progress } = useProgress();
  const [{ currentBook }] = useSettings();
  const [open, setOpen] = useState(false);
  const ws = s.yd[id]?.ws ?? [];
  const full = ws.length >= DWELL;
  const list = useMemo(() => {
    if (!open) return [];
    const used = dwelling(s);
    const miss = (n: number) => progress.get(n)?.wrong_count ?? 0;
    return headwords(currentBook)
      .filter((w) => w.means.length > 0 && isKnown(progress.get(w.n)) && !used.has(w.n))
      .sort((a, b) => miss(b.n) - miss(a.n))
      .slice(0, DWELL_LIST)
      .map((w) => ({ w, miss: miss(w.n) }));
  }, [open, s, currentBook, progress]);
  return (
    <div className="hy-dwell">
      <div>
        <span>宿した語</span>
        {ws.map(([n, miss]) => {
          const awakeWord = isKnown(progress.get(n));
          return (
            <button key={n} className={awakeWord ? "hy-in-w" : "hy-in-w hy-asleep"} onClick={() => dwell(id, n, 0)} aria-label={`${BYNUM.get(n)?.word}を外す`}>
              <b className="font-word">{BYNUM.get(n)?.word}</b>
              {awakeWord ? `${dwellMul(miss)}倍` : "眠っている"}
              <i aria-hidden="true">×</i>
            </button>
          );
        })}
        {(!full || open) && (
          <button className="hy-add-w" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "閉じる" : `語を宿す ${ws.length}/${DWELL}`}
          </button>
        )}
      </div>
      {open && (
        <>
          <p className="hy-src">
            {full ? `${DWELL}つ宿しました。入れかえるときは、上の語を押して外してください。` : list.length ? "この武器を装備して、宿した語に正解すると大ダメージ。前にまちがえた語ほど強くなります。" : "宿せるのは、覚えた語だけです。まずは1語、覚えましょう。"}
          </p>
          {!full && (
            <div>
              {list.map(({ w, miss }) => (
                <button key={w.n} onClick={() => dwell(id, w.n, miss)}>
                  <b className="font-word">{w.word}</b>
                  {dwellMul(miss)}倍
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Treasures({ now, s, foe, st, wear }: Ctx & Pick<ReturnType<typeof useHyakki>, "wear">) {
  const worn = (id: TreasureId) => s.tq === id || s.tq2 === id;
  /** 今の武器で、その宝物を足したときの目安（2つ身につけているときは、先に選んだほうと替える） */
  const est = (id: TreasureId) => guess(s, foe, st, worn(id) ? s : { ...s, tq: id, tq2: s.tq2 || s.tq }).dmg;
  const [ts] = useState(() => {
    const e = new Map(TREASURE_IDS.map((id) => [id, s.tr[id] > 0 ? est(id) : 0]));
    return TREASURE_IDS.filter((id) => s.tr[id] > 0).sort((a, b) => Number(worn(b)) - Number(worn(a)) || e.get(b)! - e.get(a)!);
  });
  return (
    <>
      <ul className="hy-arms hy-trs">
        {ts.map((id) => {
          const x = TREASURES[id];
          const on = worn(id);
          const v = vrOf(s, id);
          return (
            <li key={id} className={on ? "hy-on" : ""}>
              <ItemIcon id={id} v={v} />
              <div>
                <h2 className="hy-brush">
                  {x.name}
                  <VBadge v={v} />
                </h2>
                <p>
                  {x.luck}　{trLv(s, id) === MAX_TR ? "最高の段" : `${trLv(s, id)}段`}
                </p>
                <p>
                  <b>{trText(s, id)}</b>
                </p>
                {!on && <Diff label="つけると" now={now.dmg} then={est(id)} />}
                <details>
                  <summary>由来</summary>
                  <p className="hy-src">{x.yomi}。{x.src}</p>
                </details>
                <button className="hy-line" aria-pressed={on} onClick={() => wear(id)}>
                  {on ? "身につけている（外す）" : "身につける"}
                </button>
              </div>
            </li>
          );
        })}
        {ts.length === 0 && <li className="hy-none">宝物は、おみくじで手に入ります。2つまで身につけられます。</li>}
      </ul>
      <p className="hy-hint">宝物は2つまで身につけられます。3つ目を選ぶと、先に選んだほうが外れます。おみくじで同じ宝物が出ると、段が上がります。</p>
    </>
  );
}

function Sets({ s }: Pick<Ctx, "s">) {
  return (
    <>
      <ul className="hy-sets">
        {[...SETS].sort((a, b) => Number(setFull(s, b)) - Number(setFull(s, a))).map((x) => {
          const n = x.ids.filter((id) => ownItem(s, id)).length;
          const ok = n === x.ids.length;
          return (
            <li key={x.id} className={ok ? "hy-on" : ""}>
              <h2 className="hy-brush">
                {x.name}
                <small>{ok ? "そろった" : `${n}/${x.ids.length}`}</small>
              </h2>
              <p>
                <b>{powerText(x.power)}</b>
              </p>
              <div>
                {x.ids.map((id) => (
                  <figure key={id} className={ownItem(s, id) ? "" : "hy-locked"}>
                    <ItemIcon id={id} v={vrOf(s, id)} dark={!ownItem(s, id)} />
                    <figcaption>{nameOf(id)}</figcaption>
                  </figure>
                ))}
              </div>
              <p className="hy-src">{x.src}</p>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">全部持っていれば、装備していなくても力が付きます。いくつそろえても、全部足されます。</p>
      <h2 className="hy-sub">
        相棒の技
        <small>
          {s.pl.length}/{DUOS.length}
        </small>
      </h2>
      <p className="hy-src">
        決まった2本の武器をいっしょに装備して{DUO_AT}連すると、1戦に1回、合体技が出ます。ヒントから組み合わせを見つけてください。はじめて出すと霊玉+{DUO_GEM}。
      </p>
      <ul className="hy-sets">
        {[...DUOS].sort((a, b) => Number(s.pl.includes(b.id)) - Number(s.pl.includes(a.id))).map((d) => {
          const ok = s.pl.includes(d.id);
          return (
            <li key={d.id} className={ok ? "hy-on" : ""}>
              <h2 className="hy-brush">
                {ok ? d.name : "？？？"}
                {ok && <small>見つけた</small>}
              </h2>
              {ok ? (
                <>
                  <p>
                    <b>{duoText(d)}</b>
                  </p>
                  <div>
                    {d.ids.map((id) => (
                      <figure key={id}>
                        <ItemIcon id={id} v={vrOf(s, id)} />
                        <figcaption>{nameOf(id)}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <p className="hy-src">{d.src}</p>
                </>
              ) : (
                <p>ヒント　{d.hint}</p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** その武器を落とす相手の名前 */
function dropper(id: WeaponId) {
  const b = BOSS_IDS.find((x) => BOSS_WEAPON[x] === id);
  return b ? BOSSES[b].name : YOKAI[STAGE_WEAPONS.indexOf(id) - 1].name;
}
