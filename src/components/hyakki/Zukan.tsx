"use client";

import { startTransition, useEffect, useState } from "react";
import {
  BOSSES, BOSS_IDS, GOLD, JUTSU, JUTSU_GEM, JUTSU_IDS, OTAKE, RAIDS, RANKS, TOWER_TOP, TRICK, WEAK, WEAK_MUL, YOKAI, breakers, defeats, foeInfo, itemOf, learnedTotal, ownItem, rankOf, useHyakki, vrOf,
  type FoeId, type ItemId, type JutsuId, type YokaiId,
} from "@/lib/hyakki";
import { useProgress } from "../ProgressProvider";
import { Glyph } from "./Badges";
import { HUE } from "./foes";
import { Panel } from "./Panel";
import { ItemIcon, RankBar, Sheet } from "./parts";
import { Token } from "./Scene";

/** met＝会ったことがある、n＝倒した数（数えない相手は null）、how＝会い方 */
type Entry = { id: FoeId; kind: string; met: boolean; n: number | null; how: string };
const TABS = [["foe", "妖怪"], ["jutsu", "妖術"], ["rank", "官位"]] as const;

/** 図鑑：妖怪の札を並べる。押すと、くわしい説明が下から出てくる */
export default function Zukan({ at, open, onClose }: { at: string; open: (v: string) => void; onClose: () => void }) {
  const { progress } = useProgress();
  const { s } = useHyakki();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("foe");
  // 押してすぐ開くように、下のほうの札は一瞬あとに出す
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setBelow(true)), 60);
    return () => clearTimeout(t);
  }, []);
  const list: Entry[] = [
    ...YOKAI.map((y, k) => ({ id: y.id, kind: "いつもの妖怪", met: s.stage >= k, n: defeats(s.stage, k), how: `${YOKAI[Math.max(0, k - 1)].name}を倒すと現れる` })),
    ...BOSS_IDS.map((b) => ({ id: b, kind: "強敵", met: s.stage >= BOSSES[b].from, n: s.boss[b], how: `妖怪を${BOSSES[b].from}体倒すと現れる` })),
    { id: "otake", kind: "鬼神", met: s.stage >= OTAKE.from, n: s.od.n, how: `妖怪を${OTAKE.from}体倒すと現れる` },
    ...RAIDS.map((x) => ({ id: x.id, kind: "大妖怪", met: true, n: null, how: "" })),
    { id: "andon", kind: "百物語", met: s.tower >= TOWER_TOP - 1, n: s.tower >= TOWER_TOP ? 1 : 0, how: `百物語の第${TOWER_TOP}話に現れる` },
  ];
  const foe = list.find((x) => x.id === at && x.met);
  const jutsu = JUTSU_IDS.find((j) => j === at);
  const count = { foe: `${list.filter((x) => x.met).length}/${list.length}`, jutsu: `${JUTSU_IDS.length}`, rank: "" };
  const known = learnedTotal(progress);
  const rank = rankOf(known);
  return (
    <>
      <Sheet title="図鑑" right={<b>退治 {s.stage}</b>} onClose={onClose} inert={!!(foe || jutsu)}>
        <div className="hy-tabs hy-tabs3">
          {TABS.map(([k, name]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
              {name}
              {count[k] && <small>{count[k]}</small>}
            </button>
          ))}
        </div>
        {tab === "foe" && (
          <ul className="hy-shelf hy-foecards">
            {(below ? list : list.slice(0, 6)).map((x) => (
              <li key={x.id}>
                <button className={`hy-cell ${x.met ? "" : "hy-unmet"}`} style={x.met ? ({ "--r": HUE[x.id][1] } as React.CSSProperties) : undefined} disabled={!x.met} onClick={() => open(`zukan&at=${x.id}`)}>
                  <Token yokai={x.id} dark={!x.met} />
                  {!!x.n && <em className="hy-seal">退治 {x.n}</em>}
                  <span className="hy-brush">{x.met ? foeInfo(x.id).name : "？？？"}</span>
                  <small>{x.met ? x.kind : x.how}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        {tab === "jutsu" && (
          <>
            <ul className="hy-shelf hy-foecards">
              {JUTSU_IDS.map((j) => (
                <li key={j}>
                  <button className="hy-cell hy-jcard" onClick={() => open(`zukan&at=${j}`)}>
                    <Glyph icon={j} />
                    <span className="hy-brush">{JUTSU[j].name}</span>
                    <small>{breakers(j).some((id) => ownItem(s, id)) ? "防ぐ物を持っている" : "\u00a0"}</small>
                  </button>
                </li>
              ))}
            </ul>
            <p className="hy-hint">いつもの妖怪は2周目から、百物語は11話から、強敵と大妖怪は一度倒すと使ってきます。いつもの妖怪は、妖術1つにつき、倒したときの霊玉が{JUTSU_GEM}個増えます。</p>
            <p className="hy-hint">
              いつもの妖怪を倒すと、まれに金色の狐が出ます。{GOLD.turns}枚のうちに{GOLD.hp}回当てれば（会心は2回分）、霊玉{GOLD.gem}個。
            </p>
          </>
        )}
        {tab === "rank" && (
          <>
            <p className="hy-rank-now">
              <b className="hy-brush">{rank.name}</b>
              <span>一度でも正解した単語 {known}語</span>
            </p>
            <RankBar progress={progress} />
            {/* 上の位ほど上に置く、内裏の階段 */}
            <ol className="hy-stairs" reversed>
              {RANKS.map((x, i) => (
                <li key={x} className={i === rank.i ? "hy-now" : i < rank.i ? "hy-past" : ""} style={{ marginInline: `${(i / (RANKS.length - 1)) * 22}%` }} aria-current={i === rank.i || undefined}>
                  {x}
                </li>
              )).reverse()}
            </ol>
          </>
        )}
      </Sheet>
      {foe && (
        <Panel title={foeInfo(foe.id).name} sub={foeInfo(foe.id).yomi} hue={HUE[foe.id][1]} art={<Token yokai={foe.id} />} onShut={onClose}>
          <p className="hy-badges">
            <em>{foe.kind}</em>
            <em>{foe.n === null ? "週がわりで現れる" : foe.n > 0 ? `${foe.n}回 退治` : "まだ倒していない"}</em>
          </p>
          <section className="hy-weaks">
            <h3>
              弱点<b>攻撃{WEAK_MUL}倍</b>
            </h3>
            <Items ids={WEAK[foe.id].ids} s={s} />
            <p className="hy-src">{WEAK[foe.id].why}</p>
          </section>
          {foe.id in TRICK && (
            <section className="hy-weaks hy-trickbox">
              <Glyph icon={foe.id as YokaiId} />
              <h3>しかけ「{TRICK[foe.id as YokaiId].name}」</h3>
              <p>{TRICK[foe.id as YokaiId].text}</p>
            </section>
          )}
          <p className="hy-src">{foeInfo(foe.id).src}</p>
        </Panel>
      )}
      {jutsu && <Jutsu j={jutsu} s={s} onShut={onClose} />}
    </>
  );
}

/** 物の絵を並べる。持っていない物は影にする */
const Items = ({ ids, s }: { ids: readonly ItemId[]; s: ReturnType<typeof useHyakki>["s"] }) => (
  <ul>
    {ids.map((id) => {
      const own = ownItem(s, id);
      return (
        <li key={id} className={own ? "" : "hy-locked"}>
          <ItemIcon id={id} v={vrOf(s, id)} dark={!own} />
          <span>{itemOf(id).name}</span>
          {!own && <small>持っていない</small>}
        </li>
      );
    })}
  </ul>
);

function Jutsu({ j, s, onShut }: { j: JutsuId; s: ReturnType<typeof useHyakki>["s"]; onShut: () => void }) {
  const x = JUTSU[j];
  return (
    <Panel title={x.name} sub="妖術" hue="#d79bff" art={<span className="hy-jart"><Glyph icon={j} /></span>} onShut={onShut}>
      <p>
        <b>
          {x.text}
          {x.calm && "（魔よけで消せる）"}
        </b>
      </p>
      {breakers(j).length > 0 && (
        <section className="hy-weaks">
          <h3>防ぐ物</h3>
          <Items ids={breakers(j)} s={s} />
        </section>
      )}
      {x.src && <p className="hy-src">{x.src}</p>}
    </Panel>
  );
}
