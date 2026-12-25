"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useDrill } from "@/lib/drill-store";
import { TOPICS, doneTopics, gDone, itemsOf } from "@/lib/grammar";
import { giveCharms, guess, wearCharm, type Look, type Style, type Target } from "@/lib/hyakki";
import { CHARMS } from "@/lib/hyakki-data";
import type { HyakkiSave } from "@/lib/hyakki-save";
import { CharmIcon } from "./Charm";
import { Panel } from "./Panel";
import { Cell, Gain, Hero } from "./Shelf";

type Ctx = { s: HyakkiSave; now: Look; foe: Target; st: Style };

export default function Charms({ s, now, foe, st, onPick }: Ctx & { onPick: (id: string) => void }) {
  const log = useDrill("grammar");
  useEffect(() => {
    if (log) giveCharms(doneTopics(log));
  }, [log]);
  const est = new Map(s.ch.map((id) => [id, s.fu === id ? now.dmg : guess({ ...s, fu: id }, foe, st).dmg]));
  const mine = CHARMS.filter((c) => s.ch.includes(c.id)).sort((a, b) => est.get(b.id)! - est.get(a.id)!);
  const yet = CHARMS.filter((c) => !s.ch.includes(c.id));
  const count = (id: string) => {
    const items = itemsOf(TOPICS.find((t) => t.id === id)!);
    return { all: items.length, n: log ? items.filter((x) => gDone(log, x.id)).length : 0 };
  };
  return (
    <>
      <p className="hy-src">助動詞・敬語ドリルの1種類を全部正解すると、その護符がもらえます。身につけられるのは1枚です。</p>
      <ul className="hy-shelf">
        {mine.map((c) => (
          <Cell key={c.id} icon={<CharmIcon c={c} />} name={`「${c.name}」`} e={c} tag={s.fu === c.id ? "装備中" : ""} gain={s.fu !== c.id && <Gain now={now.dmg} then={est.get(c.id)!} />} onPick={() => onPick(`fu-${c.id}`)} />
        ))}
      </ul>
      {yet.length > 0 && (
        <>
          <h2 className="hy-sub">まだ持っていない護符</h2>
          <p className="hy-src">押すと、その種類のドリルが開きます</p>
          <ul className="hy-shelf">
            {yet.map((c) => {
              const { n, all } = count(c.id);
              return (
                <li key={c.id}>
                  <Link className="hy-cell" href={`/grammar?t=${c.id}`}>
                    <span className="hy-cell-top">
                      <CharmIcon c={c} off />
                    </span>
                    <span className="hy-brush">「{c.name}」</span>
                    <span className="hy-cell-eff">
                      <small>{c.when}</small>
                      <b>{c.v}</b>
                      <small>{c.n}</small>
                    </span>
                    <i className="hy-gain">{n === 0 ? `${all}問` : `あと${all - n}問`}</i>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="hy-hint">一度もらった護符は、あとでドリルをまちがえてもなくなりません。護符を1枚持つごとに、蔵の力も1%上がります。「おまかせ」にしていても、護符は自分で選んだものを使います。</p>
    </>
  );
}

/** 護符の性能の札 */
export function CharmCard({ id, s, now, foe, st, onShut }: Ctx & { id: string; onShut: () => void }) {
  const c = CHARMS.find((x) => x.id === id && s.ch.includes(id));
  if (!c) return null;
  const on = s.fu === c.id;
  return (
    <Panel title={`「${c.name}」の護符`} sub={`元になった意味　${c.mean}`} art={<CharmIcon c={c} />} onShut={onShut}>
      <Hero e={c} />
      <p>
        <b>{c.text}</b>
      </p>
      <div className="hy-puts hy-puts-1">
        <button aria-pressed={on} onClick={() => wearCharm(c.id)}>
          {on ? "外す" : "身につける"}
          {!on && <Gain now={now.dmg} then={guess({ ...s, fu: c.id }, foe, st).dmg} />}
        </button>
      </div>
    </Panel>
  );
}
