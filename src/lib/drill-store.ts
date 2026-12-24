"use client";

import { useEffect, useState } from "react";
import { CLOUD_SYNCED, cloudMirror } from "./cloud-store";
import { capDrill, mergeDrill, type DrillLog } from "./drill-merge";
import { dayKey } from "./streak";

type Name = "mix" | "grammar";
const keyOf = (n: Name) => `kobun-drill:${n}`;
const CHANGED = "kobun-drill-changed";

export function loadDrill(name: Name): DrillLog {
  try {
    return mergeDrill(JSON.parse(localStorage.getItem(keyOf(name)) || "{}"), {});
  } catch {
    return {};
  }
}
function put(name: Name, id: string, row: number[]) {
  const log = capDrill({ ...loadDrill(name), [id]: row });
  try {
    localStorage.setItem(keyOf(name), JSON.stringify(log));
  } catch {}
  cloudMirror(keyOf(name), log);
  window.dispatchEvent(new Event(CHANGED));
}
/** 記録（読み込み前は null） */
export function useDrill(name: Name): DrillLog | null {
  const [log, setLog] = useState<DrillLog | null>(null);
  useEffect(() => {
    const on = () => setLog(loadDrill(name));
    on();
    window.addEventListener(CHANGED, on);
    window.addEventListener(CLOUD_SYNCED, on);
    return () => {
      window.removeEventListener(CHANGED, on);
      window.removeEventListener(CLOUD_SYNCED, on);
    };
  }, [name]);
  return log;
}

/* ---------- 見分けドリル ---------- */
/** 別の日に2回、4問とも正解できたら、その組は卒業 */
export const MIX_DONE = 2;
export const pairId = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** クイズなどで、right が正解のところを picked とまちがえた */
export function noteMix(right: number, picked: number) {
  if (right === picked) return;
  const id = pairId(right, picked);
  put("mix", id, [(loadDrill("mix")[id]?.[0] ?? 0) + 1, 0, Date.now()]);
}
/** ドリルで1組を解き終えた */
export function finishPair(id: string, allRight: boolean) {
  const [miss, done, at] = loadDrill("mix")[id] ?? [0, 0, 0];
  const again = done > 0 && dayKey(new Date(at)) === dayKey();
  put("mix", id, allRight ? [miss, again ? done : done + 1, Date.now()] : [miss + 1, 0, Date.now()]);
}

/* ---------- 助動詞・敬語ドリル ---------- */
export function noteGrammar(id: string, ok: boolean) {
  const [right, wrong] = loadDrill("grammar")[id] ?? [0, 0];
  put("grammar", id, [right + (ok ? 1 : 0), wrong + (ok ? 0 : 1), ok ? 1 : 0, Date.now()]);
}
