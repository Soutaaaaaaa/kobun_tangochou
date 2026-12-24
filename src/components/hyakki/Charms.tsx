"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useDrill } from "@/lib/drill-store";
import { TOPICS, doneTopics, gDone, itemsOf } from "@/lib/grammar";
import { giveCharms, guess, wearCharm, type Look, type Style, type Target } from "@/lib/hyakki";
import { CHARMS } from "@/lib/hyakki-data";
import type { HyakkiSave } from "@/lib/hyakki-save";
import { CharmIcon } from "./Charm";
import { Head, Row } from "./Row";

export default function Charms({ s, now, foe, st }: { s: HyakkiSave; now: Look; foe: Target; st: Style }) {
  const log = useDrill("grammar");
  const [open, setOpen] = useState("");
  useEffect(() => {
    if (log) giveCharms(doneTopics(log));
  }, [log]);
  const est = new Map(s.ch.map((id) => [id, s.fu === id ? now.dmg : guess({ ...s, fu: id }, foe, st).dmg]));
  const top = Math.max(now.dmg, ...est.values());
  const mine = CHARMS.filter((c) => s.ch.includes(c.id)).sort((a, b) => est.get(b.id)! - est.get(a.id)!);
  const yet = CHARMS.filter((c) => !s.ch.includes(c.id));
  const count = (id: string) => {
    const items = itemsOf(TOPICS.find((t) => t.id === id)!);
    return { all: items.length, n: log ? items.filter((x) => gDone(log, x.id)).length : 0 };
  };
  return (
    <>
      <p className="hy-src">助動詞・敬語ドリルの1種類を全部正解すると、その護符がもらえます。身につけられるのは1枚です。</p>
      <ul className="hy-its">
        {mine.map((c) => {
          const on = s.fu === c.id;
          return (
            <Row key={c.id} icon={<CharmIcon c={c} />} name={`「${c.name}」`} e={c} now={now.dmg} then={est.get(c.id)!} top={top} note={on ? "身につけている" : ""} open={open === c.id} onOpen={() => setOpen(open === c.id ? "" : c.id)}>
              <p>
                <b>{c.text}</b>
              </p>
              <p className="hy-src">元になった意味　{c.mean}</p>
              <button className="hy-line" aria-pressed={on} onClick={() => wearCharm(c.id)}>
                {on ? "外す" : "身につける"}
              </button>
            </Row>
          );
        })}
      </ul>
      {yet.length > 0 && (
        <>
          <h2 className="hy-sub">まだ持っていない護符</h2>
          <p className="hy-src">押すと、その種類のドリルが開きます</p>
          <ul className="hy-its">
            {yet.map((c) => {
              const { n, all } = count(c.id);
              return (
                <li key={c.id}>
                  <Link className="hy-it" href={`/grammar?t=${c.id}`}>
                    <Head icon={<CharmIcon c={c} off />} name={`「${c.name}」`} e={c} />
                    <span className="hy-it-gain hy-fu-left">
                      <span className="hy-meter">
                        <i style={{ width: `${(n / all) * 100}%` }} />
                      </span>
                      <b>{n === 0 ? `${all}問` : `あと${all - n}問`}</b>
                    </span>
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
