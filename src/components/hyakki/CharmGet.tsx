"use client";

import { useEffect, useState } from "react";
import type { DrillLog } from "@/lib/drill-merge";
import { doneTopics } from "@/lib/grammar";
import { giveCharms } from "@/lib/hyakki";
import type { Charm } from "@/lib/hyakki-data";

/** ドリルの画面で、全部正解した種類の護符を渡して知らせる（百鬼夜行モードのときだけ） */
export default function CharmGet({ log }: { log: DrillLog }) {
  const [got, setGot] = useState<Charm[]>([]);
  useEffect(() => {
    const now = giveCharms(doneTopics(log));
    if (now.length) setGot((x) => [...x, ...now]);
  }, [log]);
  if (!got.length) return null;
  return (
    <section className="panel grid gap-1 px-4 py-4 text-center" role="status">
      <p className="text-lg font-bold">{got.map((c) => `「${c.name}」`).join("")}の護符を手に入れた</p>
      <p className="text-[14px]">{got.length === 1 ? got[0].text : "百鬼夜行の「装備」で身につけられます"}</p>
      {got.length === 1 && <p className="text-xs text-muted">百鬼夜行の「装備」で身につけられます</p>}
    </section>
  );
}
