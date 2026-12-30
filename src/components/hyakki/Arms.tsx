"use client";

import dynamic from "next/dynamic";
import { loadCharms } from "@/lib/lazy";
import { loadPart } from "@/lib/load-part";
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AWAKE, MAX_AW, VARIANTS, canAwake, hornsOf, otakeNow, JUTSU, TRICK, BOSSES, BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, luckName, nextSecond, DUOS, DUO_AT, DUO_GEM, GOALS, MAX_LV, MAX_TR, SETS, STAGE_WEAPONS, STYLES, TOWER_TOP, TREASURES, TREASURE_IDS, breakers, readyFor, WEAK, WEAK_MUL, WEAPONS, WEAPON_IDS, YOKAI,
  adviseSoon, anyFoe, awake, charmOf, duoOf, duoText, dwellMul, gemsOf, guess, lookAt, isWeakTo, isWeapon, loadout, lvOf, ougiOf, ownItem, powerText, putOn, raidNow, sameGear, setFull, storePct, styleOf, trLv, trText, upCost, useHyakki, vrOf, weaponAtk, weaponName,
  type Advice, type Bent, type FoeKind, type Gear, type Goal, type ItemId, type Look, type TreasureId, type YokaiId, type WeaponId,
} from "@/lib/hyakki";
import { useSettings } from "@/lib/settings";
import { isKnown } from "@/lib/progress";
import { gistOf } from "@/lib/hyakki-gist";
import { TREASURE_RANK, WEAPON_RANK, type RankRow } from "@/lib/hyakki-rank-raw";
import { termsOf, traitsOf, useOf } from "@/lib/hyakki-traits";
import { aimFor, foeFor, foeReady, readyFoe, warmPower } from "@/lib/hyakki-dare";
import { computeStreak, dayKey } from "@/lib/streak";
import { BYNUM, headwords } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import { CharmIcon } from "./Charm";
import { Rules } from "./ChallengeMap";
import { BarKey, Bars, Diff, Mark } from "./Gauge";
import { FusePanel, KitPanel, KitRow, Memory, StorePanel } from "./Extras";
import { Panel } from "./Panel";
import { Portrait } from "./Scene";
import { Badges, type Badge } from "./Badges";
import { Cell, Gain, Hero, Pips } from "./Shelf";
import { calm, Gems, HornMark, ItemIcon, rarity, Sheet, VBadge } from "./parts";

// ドリルの問題を読み込むので、開いたときだけ
const Charms = dynamic(() => loadPart(loadCharms), { ssr: false, loading: () => <p className="hy-none">読み込み中</p> });
const CharmCard = dynamic(() => loadPart(loadCharms).then((m) => m.CharmCard), { ssr: false });
const nameOf = (id: ItemId) => (isWeapon(id) ? WEAPONS[id].name : TREASURES[id].name);

/** 今の設定での戦い方。戦いの始まり（Battle.tsx の Fight）と同じ計り方にする。ちがうと、先に計算した答えが使われない */
function useStyle(kind: FoeKind) {
  const { days } = useProgress();
  const [{ hyakkiType, hyakkiOnce }] = useSettings();
  const streak = days ? computeStreak(days).current : 0;
  // 百物語は「タイプ」だけ。意味総取りは一発勝負にしない
  const typed = kind === "tower" || hyakkiType;
  const once = hyakkiOnce && kind !== "soudori";
  return useMemo(() => styleOf(typed, once, streak), [typed, once, streak]);
}
/** おまかせのとき、続けて次の戦いを始めても止まらないように、装備を選ぶ計算を先に少しずつ済ませておく（結果の画面で使う） */
export function useWarmAuto(kind: FoeKind) {
  const { s } = useHyakki();
  const st = useStyle(kind);
  useEffect(() => (s.auto && foeReady(s, kind, st) ? adviseSoon(s, foeFor(s, kind, dayKey(), st), st, ["max"], () => {}) : undefined), [s, kind, st]);
}
/** 挑戦の相手の強さを、開く前に少しずつ計算しておく（挑戦・妖怪の巣の画面で使う） */
export function useWarmPower() {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const st = useStyle("");
  useEffect(() => (loading ? undefined : warmPower(s, st, dayKey())), [loading, s, st]);
}

/** 今の持ち物・相手・戦い方で、1戦の目安とおすすめの装備を出す。計算は画面を出したあとにする */
function useAdvice(kind: FoeKind, goals: string) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const today = dayKey();
  const st = useStyle(kind);
  const foe = useMemo(() => aimFor(s, kind, today, st), [s, kind, today, st]);
  const now = useMemo(() => lookAt(s, foe, st), [s, foe, st]);
  const [list, setList] = useState<Advice[] | null>(null);
  // 持ち物が多くても画面が止まらないように、少しずつ計算する
  useEffect(() => (loading ? undefined : adviseSoon(s, foe, st, goals.split(",") as Goal[], setList)), [s, foe, st, goals, loading]);
  return { s, foe, st, now, list };
}

const times = (a: number, b: number) => (Math.round((a / Math.max(1, b)) * 10) / 10).toFixed(1);

/** 戦う相手の弱点・しかけ・妖術の印 */
function marksOf(s: ReturnType<typeof useHyakki>["s"], gear: Gear, foe: ReturnType<typeof foeFor>, trick?: YokaiId): Badge[] {
  const on = isWeakTo(gear, foe.id);
  const kit = loadout({ ...s, ...gear });
  const hit = WEAK[foe.id].ids.filter((id) => id === gear.eq || id === gear.eq2);
  return [
    // 弱点は、武器の絵で見せる（持っている物を先に、2つまで）
    ...(on ? hit : [...WEAK[foe.id].ids].sort((a, b) => Number(s.lv[b] > 0) - Number(s.lv[a] > 0))).slice(0, 2).map((id): Badge => ({ icon: { item: id }, name: "弱点", big: on ? `×${WEAK_MUL}` : undefined, text: `${WEAK[foe.id].name}が弱点。${on ? `今の装備で、攻撃が${WEAK_MUL}倍` : `装備すると、攻撃が${WEAK_MUL}倍`}`, tone: on ? "good" : "off" })),
    ...(trick ? [{ icon: trick, name: TRICK[trick].name, text: TRICK[trick].text, tone: "bad" } as Badge] : []),
    ...foe.js.map((j): Badge => (readyFor(kit, foe.js, j) ? { icon: j, name: JUTSU[j].name, big: "防ぐ", text: `今の装備で防げる（${JUTSU[j].text}）`, tone: "good" } : { icon: j, name: JUTSU[j].name, text: JUTSU[j].text, tone: "bad" })),
  ];
}

/** 弱点と、1戦で与えるダメージの目安。もっと合う装備があれば、その場で変えられる */
export function GearTip(p: { kind?: FoeKind; /** どの相手にも合うおすすめを開く */ onAny?: () => void; /** しかけを見せる、いつもの妖怪 */ trick?: YokaiId }) {
  const { s } = useHyakki();
  const st = useStyle(p.kind ?? "");
  const [, redraw] = useState(0);
  // 自分の強さに合わせる相手は、強さが決まるまで計算が要る。そのあいだ画面を止めない
  const ready = foeReady(s, p.kind ?? "", st);
  useEffect(() => (ready ? undefined : readyFoe(s, p.kind ?? "", st, () => redraw((n) => n + 1))), [ready, s, st, p.kind]);
  return ready ? <Tip {...p} /> : <p className="hy-foenote"><span>相手の強さを計算中</span></p>;
}
function Tip({ kind = "", trick, onAny }: { kind?: FoeKind; trick?: YokaiId; onAny?: () => void }) {
  const { s, foe, st, now, list } = useAdvice(kind, "max");
  const best = list?.[0];
  const [done, setDone] = useState(false);
  // トップにいるあいだに、挑戦の相手の強さも少しずつ計算しておく（挑戦を開いた瞬間に止まらないように）
  useEffect(() => (list && !kind ? warmPower(s, st, dayKey()) : undefined), [list, kind, s, st]);
  const better = !!best && (best.dmg > now.dmg * 1.05 || (!!kind && best.win > now.win + 0.2));
  const gear = s.auto && best ? best.gear : s;
  const dmg = s.auto && best ? best.dmg : now.dmg;
  return (
    <div className="hy-foenote">
      <Badges list={marksOf(s, gear, foe, trick)} up />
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
      {onAny && <button onClick={onAny}>どの相手にも合う装備</button>}
    </div>
  );
}

/** おすすめの理由。強さに効いている物を、短く並べる */
function reasons(gear: Gear, foe?: { id: Parameters<typeof isWeakTo>[1] }) {
  const out: [string, string][] = [];
  for (const id of [gear.eq, gear.eq2]) if (id) out.push([WEAPONS[id].name, `${foe && WEAK[foe.id].ids.includes(id) ? `弱点で${WEAK_MUL}倍。` : ""}${traitsOf(id).join("。")}`]);
  return out;
}

/** おすすめの装備の4つ */
function Four({ gear, s }: { gear: Gear; s: ReturnType<typeof useHyakki>["s"] }) {
  const cells: [string, ItemId | ""][] = [["1本目", gear.eq], ["2本目", gear.eq2], ["宝物", gear.tq], ["宝物", gear.tq2]];
  return (
    <ul className="hy-four">
      {cells.map(([label, id], k) => {
        const e = id ? gistOf(s, id) : null;
        return (
          <li key={k} className={id ? "" : "hy-empty"}>
            <div>
              <small>{label}</small>
              {id ? <ItemIcon id={id} v={vrOf(s, id)} up={isWeapon(id) ? awake(s, id) : 0} /> : <i aria-hidden="true" />}
              <span>{id ? nameOf(id) : "なし"}</span>
              {e && (
                <em>
                  {e.when}
                  <b>{e.v}</b>
                  {e.n}
                </em>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const TABS = [["w", "武器"], ["t", "宝物"], ["f", "護符"], ["s", "組と技"]] as const;
type Tab = (typeof TABS)[number][0];
/** 仕度の間：丸窓の向こうに戦う相手が見え、手前の刀掛けに1本目を飾る */
const KURA = `<defs><linearGradient id="hy-k-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f0e3a"/><stop offset="1" stop-color="#4a2154"/></linearGradient><radialGradient id="hy-k-lamp"><stop offset="0" stop-color="#ffbe6e" stop-opacity=".5"/><stop offset="1" stop-color="#ffbe6e" stop-opacity="0"/></radialGradient></defs>
<rect width="390" height="372" fill="url(#hy-k-wall)"/><path d="M97 0V310M293 0V310" stroke="#12061f" stroke-width="7"/><path d="M48 0V310M342 0V310" stroke="#1b0a2b" stroke-width="1.500" opacity=".5"/>
<circle cx="195" cy="106" r="150" fill="url(#hy-k-lamp)"/><path d="M0 0H390V10H0Z" fill="#12061f"/>
<path d="M0 306H390V372H0Z" fill="#5b5a3c"/><path d="M0 306H390V313H0Z" fill="#12061f"/><path d="M130 313L96 372M260 313L294 372" stroke="#2b1238" stroke-width="6"/>
<circle cx="195" cy="106" r="92" fill="#12061f"/><ellipse cx="195" cy="356" rx="92" ry="10" fill="#1b0a2b" opacity=".5"/><path d="M112 322H278V333H112ZM126 333H140V354H126ZM250 333H264V354H250Z" fill="#8f1f3c"/><path d="M112 322H278" stroke="#d9a75c" stroke-width="2.500"/>`;

/** 武器蔵：今の装備を飾った蔵と、その下の棚。押すと、性能が下から出てくる */
export default function Arms({ at, open, onClose }: { at: string; open: (v: string) => void; onClose: () => void }) {
  const [kind, setKind] = useState<FoeKind>("");
  const [tab, setTab] = useState<Tab>("w");
  const shelf = useRef<HTMLDivElement>(null);
  // 棚は画面の下にあるので、上の部屋を出したあとに作る。窓の中の絵と印も、一瞬あとに足す（いっしょに作ると、開くのが遅れる）
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setBelow(true)), 60);
    return () => clearTimeout(t);
  }, []);
  // 「おすすめ」の残り2つは、落ち着いてから計算する（鍛えた・替えた直後の操作と取り合わないように）
  const [rest, setRest] = useState(false);
  const { s, foe, st, now, list } = useAdvice(kind, rest || at === "best" ? "max,safe,gem" : "max");
  useEffect(() => {
    setRest(false);
    const t = setTimeout(() => setRest(true), 4000);
    return () => clearTimeout(t);
  }, [s, kind]);
  const gems = gemsOf(s);
  const kit = loadout(s);
  const sets = SETS.filter((x) => setFull(s, x)).length;
  const today = dayKey();
  const kinds: FoeKind[] = ["", ...(s.tower < TOWER_TOP ? ["tower" as const] : []), ...(raidNow(s, today).dead ? [] : ["raid" as const]), ...(otakeNow(s).open ? ["otake" as const] : []), ...BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from)];
  const owned = { f: s.ch.length, w: WEAPON_IDS.filter((id) => s.lv[id] > 0).length, t: TREASURE_IDS.filter((id) => s.tr[id] > 0).length, s: sets + s.pl.length };
  const pick = useCallback((id: string) => open(`arms&at=${id}`), [open]);
  const go = (t: Tab) => {
    setTab(t);
    requestAnimationFrame(() => shelf.current?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" }));
  };
  const best = list?.[0];
  // ダメージは増えなくても、強敵などを倒しきれる見こみが上がることがある
  const safer = !!best && !!foe.kind && best.win > now.win + 0.2;
  const better = best && !sameGear(best.gear, s) && best.dmg > now.dmg ? Math.round((best.dmg / Math.max(1, now.dmg) - 1) * 100) : 0;
  const weapon = WEAPON_IDS.find((id) => id === at && s.lv[id] > 0);
  const mixing = WEAPON_IDS.find((id) => at === `mix-${id}` && s.lv[id] > 0);
  const treasure = TREASURE_IDS.find((id) => id === at && s.tr[id] > 0);
  const charm = charmOf(s.fu);
  const ctx = { s, foe, st, now };
  const seats: [string, Tab, ItemId | ""][] = [["1本目", "w", s.eq], ["2本目", "w", s.eq2], ["宝物", "t", s.tq], ["宝物", "t", s.tq2]];
  // 武器を替えて札を閉じたら、飾った武器が窓の外の相手に飛びかかる
  const [swing, setSwing] = useState(0);
  const arms = `${s.eq},${s.eq2}`;
  const last = useRef(arms);
  useEffect(() => {
    if (at || last.current === arms) return;
    last.current = arms;
    setSwing((k) => k + 1);
  }, [at, arms]);
  return (
    <>
      <Sheet title="武器蔵" right={<Gems n={gems} />} onClose={onClose} inert={!!(weapon || treasure || at === "best" || at === "any" || at === "rank" || at === "look" || at.startsWith("fu-") || at === "kits" || at === "store" || mixing)}>
        <div className="hy-foes" role="group" aria-label="戦う相手">
          {kinds.map((k) => {
            const f = foeFor(s, k, today, st);
            return (
              <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
                <Portrait yokai={f.id} />
                <span>{k === "" ? "いつもの妖怪" : k === "tower" ? "百物語" : k === "raid" ? "大妖怪" : f.name}</span>
              </button>
            );
          })}
        </div>
        <div className="hy-kura">
          <svg viewBox="0 0 390 372" aria-hidden="true" dangerouslySetInnerHTML={{ __html: KURA }} />
          <div className={`hy-window ${swing ? `hy-hit${swing % 2}` : ""}`}>
            {below && <Portrait yokai={foe.id} />}
          </div>
          <button className={`hy-main hy-r${rarity(s.eq)} ${swing ? `hy-lunge${swing % 2}` : ""}`} aria-label={`1本目　${nameOf(s.eq)}`} onClick={() => pick(s.eq)}>
            <ItemIcon id={s.eq} v={vrOf(s, s.eq)} up={awake(s, s.eq)} bare />
          </button>
          {seats.map(([label, t, id], k) => {
            const e = id ? gistOf(s, id) : null;
            return (
              <button key={k} className={`hy-seat ${id ? `hy-r${rarity(id)}` : "hy-seat-no"}`} style={{ gridArea: `${(k % 2) + 1} / ${k < 2 ? 1 : 3}` }} onClick={() => (id ? pick(id) : go(t))}>
                <span>
                  {id ? <ItemIcon id={id} v={vrOf(s, id)} up={isWeapon(id) ? awake(s, id) : 0} /> : <i aria-hidden="true">＋</i>}
                  {e && <em>{e.v}</em>}
                </span>
                <b>{id ? nameOf(id) : `${label}を選ぶ`}</b>
              </button>
            );
          })}
          <button className={`hy-seat ${charm ? "hy-r2" : "hy-seat-no"}`} style={{ gridArea: "3 / 1" }} onClick={() => (charm ? pick(`fu-${charm.id}`) : go("f"))}>
            <span>
              {charm ? <CharmIcon c={charm} /> : <i aria-hidden="true">＋</i>}
              {charm && <em>{charm.v}</em>}
            </span>
            <b>{charm ? `「${charm.name}」の護符` : "護符を選ぶ"}</b>
          </button>
          <button className={`hy-seat ${sets ? "hy-r3" : "hy-seat-no"}`} style={{ gridArea: "3 / 3" }} onClick={() => go("s")}>
            <span>
              <strong>{sets}</strong>
              <em>/{SETS.length}</em>
            </span>
            <b>そろえた組</b>
          </button>
        </div>
        <div className="hy-power">
          <p>
            <span>
              <b>{foe.name}</b>　体力{foe.hp}
            </span>
            {!foe.kind && now.slain > 0 && (
              <span className="hy-fudas" aria-hidden="true">
                {Array.from({ length: Math.min(8, now.slain) }, (_, k) => (
                  <i key={k} />
                ))}
              </span>
            )}
          </p>
          <div className="hy-hp" aria-hidden="true">
            <i style={{ transform: `scaleX(${Math.min(1, now.dmg / Math.max(1, foe.hp))})` }} />
          </div>
          <p>
            <span>
              1戦で約<strong key={now.dmg} className="hy-up">{now.dmg}</strong>
            </span>
            <span>{!foe.kind && now.slain ? `${now.slain}体くらい退治` : foe.kind && now.win > 0.95 ? "倒しきれそう" : foe.kind && now.win > 0 ? `倒せる見こみ${Math.min(9, Math.max(1, Math.round(now.win * 10)))}割` : foe.kind === "raid" ? "傷は1週間残る" : foe.kind === "otake" ? "傷は倒すまで残る" : foe.kind ? "まだ倒しきれない" : "傷は次も残る"}</span>
          </p>
          <div className="hy-marks">{below && <Badges list={marksOf(s, s, foe, kind ? undefined : (foe.id as YokaiId))} />}</div>
          {kit.met && kit.duo && (
            <p>
              <b className="hy-sharp">
                相棒の技「{kit.duo.name}」　{duoText(kit.duo)}
              </b>
            </p>
          )}
          <div className="hy-two">
            <button className={better > 0 || safer ? "hy-better" : ""} disabled={!list} onClick={() => pick("best")}>
              おすすめ
              {safer ? <small>▲ 倒しやすい</small> : better > 0 && <small>▲ {better >= 100 ? `${(better / 100 + 1).toFixed(1)}倍` : `${better}%`}</small>}
            </button>
            <button onClick={() => pick("look")}>1枚ごとのダメージ</button>
          </div>
          <KitRow edit={() => pick("kits")} />
          <button className="hy-once" role="switch" aria-checked={!!s.auto} onClick={() => putOn(!s.auto && list ? list[0].gear : s, s.auto ? 0 : 1)}>
            <i aria-hidden="true" />
            <b>おまかせ</b>
            <span>戦うたびに、相手に合う装備に変える</span>
          </button>
          <button className="hy-krow" onClick={() => pick("store")}>
            <b>蔵の力</b>
            <span>集めるほど、攻撃が上がる</span>
            <em>+{kit.store}%</em>
          </button>
          <button className="hy-krow" onClick={() => pick("rank")}>
            <b>ランキング</b>
            <span>
              武器{WEAPON_IDS.length}本と宝物{TREASURE_IDS.length}種の、強さの順位
            </span>
          </button>
        </div>
        <div ref={shelf} className="hy-tabs hy-tabs4">
          {TABS.map(([k, name]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
              {name}
              <small>{owned[k]}</small>
            </button>
          ))}
        </div>
        {below && tab === "w" && <Weapons key={kind} {...ctx} onPick={pick} />}
        {below && tab === "t" && <Treasures key={kind} {...ctx} onPick={pick} />}
        {below && tab === "f" && <Charms key={kind} {...ctx} onPick={pick} />}
        {tab === "s" && <Sets s={s} />}
      </Sheet>
      {weapon && <WeaponCard key={weapon} id={weapon} gems={gems} open={open} {...ctx} onShut={onClose} />}
      {treasure && <TreasureCard key={treasure} id={treasure} {...ctx} onShut={onClose} />}
      {at.startsWith("fu-") && <CharmCard id={at.slice(3)} {...ctx} onShut={onClose} />}
      {at === "kits" && <KitPanel onShut={onClose} />}
      {at === "rank" && <RankPanel s={s} onPick={pick} onShut={onClose} />}
      {at === "store" && <StorePanel onShut={onClose} />}
      {mixing && <FusePanel id={mixing} foe={foe} st={st} gearFor={mixGear} onShut={onClose} />}
      {(at === "best" || at === "any") && <BestPanel any={at === "any"} list={list} onShut={onClose} {...ctx} />}
      {at === "look" && (
        <Panel title="1枚ごとのダメージ" sub={`${foe.name}と戦うとき`} onShut={onClose}>
          <Bars look={now} />
          <BarKey />
          <p className="hy-src">出る語や「まだ」の位置を変えた8通りの戦いの平均です（10語のうち8語が正解）。戦いによって、合計{now.low}〜{now.high}くらいの幅があります。すき間の右は、「まだ」にした語を取り返したとき。</p>
          <p>
            攻撃 <b>{kit.atk}</b>
          </p>
          <p className="hy-src">
            武器と宝物{kit.fu === "su" ? "と「す」の護符" : ""}で{kit.plain}（2本目の武器の攻撃は3割だけ足す。覚醒で3.5割、極覚醒で4割）。蔵の力で+{kit.store}%{kit.set > 0 && `、そろえた組で+${kit.set}%`}。蔵の力は、武器・宝物・護符を1種類持つごとに1%上がります（金の版はさらに1%、ダイヤの版は2%）。
          </p>
        </Panel>
      )}
    </>
  );
}

type Ctx = Pick<ReturnType<typeof useAdvice>, "s" | "foe" | "st"> & { now: Look };

/** おすすめの装備。選んだ相手に合うものと、どの相手にも合うものを切り替える */
function BestPanel({ any, list, onShut, ...ctx }: { any: boolean; list: Advice[] | null; onShut: () => void } & Ctx) {
  const [all, setAll] = useState(any);
  return (
    <Panel title="おすすめの装備" sub={all ? "相手をえらばない" : `${ctx.foe.name}と戦うとき`} onShut={onShut}>
      <div className="hy-tabs">
        <button aria-pressed={!all} onClick={() => setAll(false)}>
          この相手に
        </button>
        <button aria-pressed={all} onClick={() => setAll(true)}>
          どの相手にも
        </button>
      </div>
      {all ? <AnyPicks {...ctx} /> : list && list.length > 1 ? <Picks list={list} {...ctx} /> : <p className="hy-none">計算中</p>}
    </Panel>
  );
}

const ANY = {
  max: { name: "ダメージが出やすい", text: "弱点や妖術がちがう8体と戦った平均で、ダメージがいちばん大きい" },
  gem: { name: "霊玉が集まりやすい", text: "これから出てくる妖怪8体から始めた平均で、1戦の霊玉がいちばん多い" },
};
/** 相手をしぼらないおすすめ。ダメージと霊玉は、比べる相手がちがうので別々に計算する */
function AnyPicks({ s, st }: Ctx) {
  // 装備を替えたときは、計算し直すあいだも前の答えを出しておく（一瞬消えないように）
  const [got, setGot] = useState<Partial<Record<"max" | "gem", { a: Advice; dmg: number; gem: number }>>>({});
  useEffect(() => {
    let stop = () => {};
    const run = (goals: ("max" | "gem")[]) => {
      const [goal, ...rest] = goals;
      if (!goal) return;
      const foe = anyFoe(s, goal);
      stop = adviseSoon(s, foe, st, [goal], ([a]) => {
        const { dmg, gem } = guess(s, foe, st);
        setGot((old) => ({ ...old, [goal]: { a, dmg, gem } }));
        run(rest);
      });
    };
    run(["max", "gem"]);
    return () => stop();
  }, [s, st]);
  return (
    <>
      <ul className="hy-picks">
        {(["max", "gem"] as const).map((goal) => {
          const x = got[goal];
          const on = !!x && sameGear(x.a.gear, s);
          const [then, now] = !x ? [0, 0] : goal === "gem" ? [Math.round(x.a.gem), Math.round(x.gem)] : [x.a.dmg, x.dmg];
          return (
            <li key={goal} className={on ? "hy-on" : ""}>
              <h2 className="hy-brush">{ANY[goal].name}</h2>
              <p className="hy-src">{ANY[goal].text}</p>
              {!x ? (
                <p className="hy-none">計算中</p>
              ) : (
                <>
                  <Four gear={x.a.gear} s={s} />
                  <p>
                    {goal === "gem" ? "1戦で霊玉 およそ+" : "1戦で約"}
                    <b className="hy-num">{then}</b>
                    {!on && <span className={then > now ? "hy-good" : ""}>今の{times(then, now)}倍</span>}
                  </p>
                  {!on && <Diff label="今の装備と" now={now} then={then} />}
                  <details>
                    <summary>くわしく見る</summary>
                    <Why gear={x.a.gear} s={s} />
                  </details>
                  <button className="hy-big" disabled={on} onClick={() => putOn(x.a.gear)}>
                    {on ? "装備中" : "この装備にする"}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">
        相手を選ばずに使える組み合わせです。1体だけなら「この相手に」のほうが強いことがあります。10語のうち8語を正解したときの平均の目安で、ダメージは、倒れない相手に当て続けたときの合計です。
      </p>
    </>
  );
}

/** 同じ点数なら、同じ順位 */
const placeOf = (list: RankRow[], score: number) => list.findIndex((r) => r[1] === score) + 1;
/** ランキング：全部の武器と宝物を、同じ条件で比べた順位（持ち物では変わらない） */
function RankPanel({ s, onPick, onShut }: { s: Ctx["s"]; onPick: (id: ItemId) => void; onShut: () => void }) {
  const [what, setWhat] = useState<"武器" | "宝物">("武器");
  const [goal, setGoal] = useState<"max" | "gem">("max");
  const list: RankRow[] = (what === "武器" ? WEAPON_RANK : TREASURE_RANK)[goal];
  return (
    <Panel title={`${what}ランキング`} sub="最高まで鍛えたときの強さ" onShut={onShut}>
      <div className="hy-tabs">
        {(["武器", "宝物"] as const).map((k) => (
          <button key={k} aria-pressed={what === k} onClick={() => setWhat(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="hy-tabs">
        <button aria-pressed={goal === "max"} onClick={() => setGoal("max")}>
          ダメージ
        </button>
        <button aria-pressed={goal === "gem"} onClick={() => setGoal("gem")}>
          霊玉
        </button>
      </div>
      <p className="hy-src">その{what}を入れた、いちばん{goal === "max" ? "ダメージが出る" : "霊玉が集まる"}組どうしで比べています。数字は、1位を100としたときの{goal === "max" ? "ダメージ" : "霊玉"}です。</p>
      <ol className="hy-rank">
        {list.map(([id, score, eq, eq2, tq, tq2]) => {
          const n = placeOf(list, score);
          const own = isWeapon(id) ? s.lv[id] > 0 : s.tr[id] > 0;
          const mates = [eq, eq2, tq, tq2].filter((x): x is ItemId => !!x && x !== id).map(nameOf);
          const row = (
            <>
              <strong className="hy-brush">{n}</strong>
              <ItemIcon id={id} />
              <span className="hy-rtx">
                <b>
                  {nameOf(id)}
                  <small>
                    {luckName(id)}
                    {!own && "・まだ持っていない"}
                  </small>
                </b>
                <i aria-hidden="true">
                  <i style={{ width: `${score}%` }} />
                </i>
                <small>
                  {eq === id ? "1本目に。" : eq2 === id ? "2本目に。" : ""}合うのは {mates.join("・")}
                </small>
              </span>
              <em>{Math.round(score)}</em>
            </>
          );
          return (
            <li key={id} className={`hy-r${rarity(id)} ${n <= 3 ? "hy-top" : ""}`}>
              {own ? <button onClick={() => onPick(id)}>{row}</button> : <div>{row}</div>}
            </li>
          );
        })}
      </ol>
      <p className="hy-hint">
        どの武器も10段・極覚醒、宝物は最高の段とし、武器2本と宝物2つの組み合わせを全部試した結果です。弱点や妖術がちがう8体と戦い、10語のうち8語を正解したときの平均で比べました。蔵の力は、全部集めたときの大きさです。金・ダイヤの版、護符、合成は入れていません。今の持ち物でいちばん強い組は「おすすめ」に出ます。
      </p>
    </Panel>
  );
}

/** 武器の強みと、相棒の技・宝物の効果 */
function Why({ gear, s, foe }: { gear: Gear; s: Ctx["s"]; foe?: Ctx["foe"] }) {
  const d = duoOf(gear);
  return (
    <dl>
      {reasons(gear, foe).map(([n, t]) => (
        <div key={n}>
          <dt>{n}</dt>
          <dd>{t}</dd>
        </div>
      ))}
      {d && s.pl.includes(d.id) && (
        <div>
          <dt>相棒の技</dt>
          <dd>「{d.name}」{duoText(d)}</dd>
        </div>
      )}
      {[gear.tq, gear.tq2].map((id) => id && (
        <div key={id}>
          <dt>{TREASURES[id].name}</dt>
          <dd>{trText(s, id)}</dd>
        </div>
      ))}
    </dl>
  );
}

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
                {goals.includes("gem") && a.gem > 0 && <span>霊玉 およそ+{Math.round(a.gem)}</span>}
              </p>
              {!on && <Diff label="今の装備と" now={now.dmg} then={a.dmg} />}
              <details>
                <summary>くわしく見る</summary>
                {!on && (
                  <>
                    <Bars look={lookAt(s, foe, st, a.gear)} now={now} />
                    <BarKey ghost />
                  </>
                )}
                <Why gear={a.gear} s={s} foe={foe} />
              </details>
              <button className="hy-big" disabled={on} onClick={() => putOn(a.gear)}>
                {on ? "装備中" : "この装備にする"}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">
        持っている武器2本と宝物2つの組み合わせから、上で選んだ相手にいちばん合うものを探しています。ダメージと霊玉は、10語のうち8語を正解したときの平均の目安です。霊玉には、倒した分と正解の分も入っています（依頼などの、装備で変わらない分は入れていません）。霊玉を武器の強化に使うと、攻撃が上がります。
      </p>
    </>
  );
}

/** 選んでいる相手の妖術に効く物か（得になる「急所」は数えない） */
const foils = (foe: Ctx["foe"], id: ItemId) => foe.js.some((j) => breakers(j).includes(id));
const Foils = ({ foe, id }: { foe: Ctx["foe"]; id: ItemId }) =>
  foe.js.filter((j) => breakers(j).includes(id)).map((j) => (
    <em key={j} className="hy-foil">
      {foe.name}の「{JUTSU[j].name}」を防ぐ
    </em>
  ));

const BENTS = Object.keys(STYLES) as Bent[];
const bentOf = (id: WeaponId) => BENTS.find((b) => STYLES[b].ids.includes(id));
/** その武器を、1本目か2本目に入れたときの装備 */
const put = (s: Ctx["s"], id: WeaponId, two: boolean): Gear => (two ? { ...s, eq2: id } : { ...s, eq: id, eq2: nextSecond(s, id) });

/** 棚に、はじめに出す数 */
const FIRST = 6;
/** 棚は、はじめに少しだけ出して画面をすぐ開き、残りはそのあとに足す */
function useFirst() {
  const [n, setN] = useState(FIRST);
  useEffect(() => startTransition(() => setN(Infinity)), []);
  return n;
}
/** 足し終わるまでの、棚のだいたいの高さ */
const tall = (n: number) => Math.ceil(n / 3) * 180;
const Weapons = memo(function Weapons({ now, s, foe, st, onPick }: Ctx & { onPick: (id: WeaponId) => void }) {
  const n = useFirst();
  const [only, setOnly] = useState<Bent | "weak" | "">("");
  const good = (id: WeaponId) => WEAK[foe.id].ids.includes(id);
  const onNow = (id: WeaponId) => id === s.eq || id === s.eq2;
  // 1本目と2本目のうち、強くなるほうに入れたときの目安
  const est = useMemo(
    () => new Map(WEAPON_IDS.filter((id) => s.lv[id] > 0).map((id) => [id, id === s.eq || id === s.eq2 ? now.dmg : Math.max(guess(s, foe, st, put(s, id, false)).dmg, guess(s, foe, st, put(s, id, true)).dmg)])),
    [s, foe, st, now],
  );
  // 並びは開いたときに決める（押すたびに動かないように）。装備中の物が先、あとは強い順
  const [ws] = useState(() => [...est.keys()].sort((a, b) => Number(onNow(b)) - Number(onNow(a)) || est.get(b)! - est.get(a)!));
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
      <p className="hy-src">{only === "weak" ? `${foe.name}に攻撃${WEAK_MUL}倍` : only ? STYLES[only].text : "▲▼は、今の装備と替えたときの1戦のダメージの増減"}</p>
      <ul className="hy-shelf" style={n > FIRST ? undefined : { minHeight: tall(show.length + (only ? 0 : yet.length)) }}>
        {show.slice(0, n).map((id) => (
          <Cell key={id} rare={rarity(id)} luck={luckName(id)} lv={lvOf(s, id)} icon={<ItemIcon id={id} v={vrOf(s, id)} up={awake(s, id)} />} name={WEAPONS[id].name} e={gistOf(s, id)} tag={s.eq === id ? "1本目" : s.eq2 === id ? "2本目" : ""} weak={good(id)} foil={foils(foe, id)} gain={!onNow(id) && <Gain now={now.dmg} then={est.get(id) ?? now.dmg} />} onPick={() => onPick(id)} />
        ))}
        {!only &&
          n > FIRST &&
          yet.map((id) => (
            <li key={id}>
              <div className="hy-cell hy-cell-off">
                <span className="hy-cell-top">
                  <ItemIcon id={id} dark />
                </span>
                <span>{dropper(id)}を倒すと手に入る</span>
              </div>
            </li>
          ))}
      </ul>
      {show.length === 0 && <p className="hy-none">まだ持っていません。おみくじや、妖怪を倒して手に入ります。</p>}
      <p className="hy-hint">霊玉は、覚えた1語で2個、妖怪を倒すと30個、その日の最初の戦いで20個もらえます。強敵・百物語・大妖怪・依頼でももらえます。</p>
    </>
  );
});

/** 武器の性能の札 */
function WeaponCard({ id, now, s, foe, st, gems, open, onShut }: Ctx & { id: WeaponId; gems: number; open: (v: string) => void; onShut: () => void }) {
  const { equip, second, forge, awaken } = useHyakki();
  const [done, setDone] = useState(0);
  const [worn, setWorn] = useState(0);
  const swing = () => setWorn((k) => k + 1);
  const w = WEAPONS[id];
  const [lv, up, cost, atk, bent, v] = [lvOf(s, id), awake(s, id), upCost(s.lv[id]), weaponAtk(s, id), bentOf(id), vrOf(s, id)];
  const [horns, nextUp] = [hornsOf(s), up < MAX_AW ? AWAKE[up + 1] : null];
  const o = ougiOf(id, up);
  const traits = traitsOf(id, up);
  const [on, on2, weak] = [s.eq === id, s.eq2 === id, WEAK[foe.id].ids.includes(id)];
  const topAtk = Math.max(...WEAPON_IDS.filter((x) => s.lv[x] > 0).map((x) => weaponAtk(s, x)));
  const as = (two: boolean) => guess(s, foe, st, put(s, id, two)).dmg;
  const [a1, a2] = on || on2 ? [now.dmg, now.dmg] : [as(false), as(true)];
  const view = on || on2 ? now : lookAt(s, foe, st, put(s, id, a2 > a1));
  return (
    <Panel
      title={weaponName(s, id)}
      sub={
        <>
          {w.yomi}　{luckName(id)}
          <VBadge v={vrOf(s, id)} />
        </>
      }
      rare={rarity(id)}
      art={
        <div className="hy-fitting">
          <span className={worn ? `hy-swing${worn % 2}` : ""}>
            <ItemIcon id={id} v={vrOf(s, id)} up={up} />
          </span>
          {done > 0 && (
            <span key={done} className="hy-forged" aria-hidden="true">
              <i />
              <b>攻撃{atk}</b>
            </span>
          )}
        </div>
      }
      onShut={onShut}
    >
      <Hero e={gistOf(s, id)} />
      <ul className="hy-traits">
        {traits.map((t) => (
          <li key={t}>{t}</li>
        ))}
        {up === MAX_AW && <li>気が満ちて始まり、1枚目から奥義が出る</li>}
      </ul>
      <p className="hy-use">
        <b>向く場面</b>
        {useOf(id)}
      </p>
      <p className="hy-badges">
        {weak && <em>{foe.name}の弱点　攻撃{WEAK_MUL}倍</em>}
        <Foils foe={foe} id={id} />
        {bent && (
          <span>
            <Mark bent={bent} />
            {STYLES[bent].name}
          </span>
        )}
      </p>
      <dl className="hy-spec">
        <div>
          <dt>攻撃</dt>
          <dd>
            <span className="hy-stat">
              <i style={{ width: `${(atk / topAtk) * 100}%` }} />
            </span>
            <b key={done} className={done ? "hy-up" : ""}>
              {atk}
            </b>
            {v > 0 && <small>{VARIANTS[v as 1 | 2 | 3].name}で{VARIANTS[v as 1 | 2 | 3].mul}倍</small>}
          </dd>
        </div>
        <div>
          <dt>段</dt>
          <dd>
            <Pips n={lv} max={MAX_LV} label="強化" />
            <b>{lv}</b>
          </dd>
        </div>
        <div>
          <dt>覚醒</dt>
          <dd>
            <Pips n={up} max={MAX_AW} label="覚醒" />
            <b>{up ? AWAKE[up].name : "まだ"}</b>
          </dd>
        </div>
        <Memory s={s} id={id} />
        <div>
          <dt>合成</dt>
          <dd className="hy-mixed">
            {s.fz[id] ? (
              <>
                <ItemIcon id={s.fz[id].id} v={vrOf(s, s.fz[id].id)} />
                <b>{WEAPONS[s.fz[id].id].name}</b>
              </>
            ) : (
              <b>なし</b>
            )}
            <button className="hy-line" onClick={() => open(`arms&at=mix-${id}`)}>
              {s.fz[id] ? "替える" : "合成する"}
            </button>
          </dd>
        </div>
        <div>
          <dt>奥義</dt>
          <dd>
            <p>
              <b>{o.name}</b>　{o.text}。正解5回で気がたまると、自動で出る
            </p>
          </dd>
        </div>
      </dl>
      <Rules title="言葉の意味">
        <dl className="hy-terms">
          {termsOf([...traits, o.text, "気が"]).map(([k, t]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{t}</dd>
            </div>
          ))}
        </dl>
      </Rules>
      <Dwell id={id} s={s} />
      <div className="hy-puts">
        <button aria-pressed={on} disabled={on} onClick={() => (equip(id), swing())}>
          {on ? "1本目に装備中" : "1本目に装備"}
          {!on && !on2 && <Gain now={now.dmg} then={a1} />}
        </button>
        <button aria-pressed={on2} disabled={on} onClick={() => (second(id), !on2 && swing())}>
          {on ? "2本目は別の武器" : on2 ? "2本目から外す" : "2本目に装備"}
          {!on && !on2 && <Gain now={now.dmg} then={a2} />}
        </button>
      </div>
      {lv < MAX_LV ? (
        <>
          <button className="hy-line hy-forge" disabled={gems < cost} onClick={() => (forge(id), setDone((x) => x + 1))}>
            強化する　攻撃 {atk} → {weaponAtk(s, id, up, lv + 1)}
            <small>霊玉 {cost}</small>
          </button>
          <p className="hy-src">おみくじで同じ武器が出ても、段が上がります。{MAX_LV}段になると、2回まで覚醒できます。</p>
        </>
      ) : (
        nextUp && (
          <>
            <button className="hy-line hy-forge od-awaken" disabled={!canAwake(s, id)} onClick={() => (awaken(id), setDone((x) => x + 1))}>
              {nextUp.name}させる　攻撃 {atk} → {weaponAtk(s, id, up + 1)}
              <span>
                <small className={gems < nextUp.cost ? "od-short" : ""}>霊玉 {gems}/{nextUp.cost}</small>
                <small className={horns < nextUp.horn ? "od-short" : ""}>
                  <HornMark />
                  鬼神の角 {horns}/{nextUp.horn}
                </small>
              </span>
            </button>
            {up + 1 === MAX_AW && <p className="hy-src">極覚醒すると、気が満ちた状態で戦いが始まり、1枚目から奥義が出ます。</p>}
            {horns < nextUp.horn && (
              <button className="hy-line hy-forge" onClick={() => open("boss&at=otake")}>
                角を落とす大嶽丸を見る
              </button>
            )}
          </>
        )
      )}
      <Rules title="1枚ごとのダメージ">
        <Bars look={view} now={on || on2 ? undefined : now} />
        <BarKey ghost={!on && !on2} />
        <p>攻撃の数字と奥義は1本目のもの、効果は2本とも効きます。どちらかが弱点の武器なら、攻撃が2倍になります。</p>
      </Rules>
      <p className="hy-src">{w.src}</p>
    </Panel>
  );
}

/** 合成の効きめを見るときの装備。もう1本目に持っていれば今のまま、ほかは1本目に入れかえる */
const mixGear = (s: Ctx["s"], id: WeaponId): Gear => (s.eq === id ? s : put(s, id, false));

/** 武器に宿った語（autoDwell が自動で選ぶ） */
function Dwell({ id, s }: { id: WeaponId } & Pick<Ctx, "s">) {
  const ws = s.yd[id]?.ws ?? [];
  const on = s.eq === id || s.eq2 === id;
  return (
    <div className="hy-dwell">
      {on && ws.length > 0 && (
        <div>
          <span>宿った語</span>
          {ws.map(([n, miss]) => (
            <span key={n} className="hy-in-w">
              <b className="font-word">{BYNUM.get(n)?.word}</b>
              {dwellMul(miss)}倍
            </span>
          ))}
        </div>
      )}
      <p className="hy-src">
        {!on ? "装備すると、覚えた語が自動で宿ります。" : ws.length > 0 ? "この語に正解すると大ダメージ。覚えた語から、よくまちがえた語が自動で宿ります。" : "語を覚えると、自動で宿って大ダメージを出せます。"}
      </p>
    </div>
  );
}

/** その宝物を足したときの装備（2つ身につけているときは、先に選んだほうと替える） */
const wearing = (s: Ctx["s"], id: TreasureId): Gear => ({ ...s, tq: id, tq2: s.tq2 || s.tq });
const worn = (s: Ctx["s"], id: TreasureId) => s.tq === id || s.tq2 === id;

const Treasures = memo(function Treasures({ now, s, foe, st, onPick }: Ctx & { onPick: (id: TreasureId) => void }) {
  const n = useFirst();
  const est = useMemo(() => new Map(TREASURE_IDS.filter((id) => s.tr[id] > 0).map((id) => [id, worn(s, id) ? now.dmg : guess(s, foe, st, wearing(s, id)).dmg])), [s, foe, st, now]);
  const [ts] = useState(() => [...est.keys()].sort((a, b) => Number(worn(s, b)) - Number(worn(s, a)) || est.get(b)! - est.get(a)!));
  return (
    <>
      <p className="hy-src">2つまで身につけられます。▲▼は、今の装備と替えたときの1戦のダメージの増減</p>
      <ul className="hy-shelf" style={n > FIRST ? undefined : { minHeight: tall(ts.length) }}>
        {ts.slice(0, n).map((id) => (
          <Cell key={id} rare={rarity(id)} luck={luckName(id)} lv={trLv(s, id)} icon={<ItemIcon id={id} v={vrOf(s, id)} />} name={nameOf(id)} e={gistOf(s, id)} tag={worn(s, id) ? "装備中" : ""} foil={foils(foe, id)} gain={!worn(s, id) && <Gain now={now.dmg} then={est.get(id) ?? now.dmg} />} onPick={() => onPick(id)} />
        ))}
      </ul>
      {ts.length === 0 && <p className="hy-none">宝物は、おみくじで手に入ります。2つまで身につけられます。</p>}
    </>
  );
});

/** 宝物の性能の札 */
function TreasureCard({ id, now, s, foe, st, onShut }: Ctx & { id: TreasureId; onShut: () => void }) {
  const { wear } = useHyakki();
  const x = TREASURES[id];
  const on = worn(s, id);
  const view = on ? now : lookAt(s, foe, st, wearing(s, id));
  return (
    <Panel
      title={x.name}
      sub={
        <>
          {x.yomi}　{x.luck}
          <VBadge v={vrOf(s, id)} />
        </>
      }
      rare={rarity(id)}
      art={
        <div className="hy-fitting">
          <ItemIcon id={id} v={vrOf(s, id)} />
        </div>
      }
      onShut={onShut}
    >
      <Hero e={gistOf(s, id)} />
      <p>
        <b>{trText(s, id)}</b>
      </p>
      {id === "tokusa" && <p className="hy-src">蔵の力は、武器・宝物・護符を集めた数だけ上がる攻撃です。今は+{storePct(s)}%。</p>}
      <p className="hy-badges">
        <Foils foe={foe} id={id} />
      </p>
      <dl className="hy-spec">
        <div>
          <dt>段</dt>
          <dd>
            <Pips n={trLv(s, id)} max={MAX_TR} label="宝物" />
            <b>{trLv(s, id)}</b>
          </dd>
        </div>
      </dl>
      <div className="hy-puts hy-puts-1">
        <button aria-pressed={on} onClick={() => wear(id)}>
          {on ? "外す" : s.tq && s.tq2 ? `「${nameOf(s.tq)}」と替える` : "身につける"}
          {!on && <Gain now={now.dmg} then={view.dmg} />}
        </button>
      </div>
      <Rules title="1枚ごとのダメージ">
        <Bars look={view} now={on ? undefined : now} />
        <BarKey ghost={!on} />
        <p>おみくじで同じ宝物が出ると、段が上がります。</p>
      </Rules>
      <p className="hy-src">{x.src}</p>
    </Panel>
  );
}

const Sets = memo(function Sets({ s }: Pick<Ctx, "s">) {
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
});

/** その武器を落とす相手の名前 */
function dropper(id: WeaponId) {
  const b = BOSS_IDS.find((x) => BOSS_WEAPON[x] === id);
  return b ? BOSSES[b].name : YOKAI[STAGE_WEAPONS.indexOf(id) - 1].name;
}
