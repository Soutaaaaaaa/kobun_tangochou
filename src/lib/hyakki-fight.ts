"use client";

import { useEffect, useState } from "react";
import { CLOUD_SYNCED } from "./cloud-store";
import { clearGameSession, loadGameSession, saveGameSession } from "./session-store";

/**
 * とちゅうでやめた討伐の続き。1枚答えるごとに「次の札が出たところ」を保存し、最後まで終わったら消す。
 * 保存できるのは1つだけ（新しい戦いで1枚答えると置きかわる）。中断中の学習と同じく、ほかの端末からも続けられる。
 */
const KEY = "game-fight";
const CHANGED = "kobun-fight-changed";
const MAX_AGE = 14 * 864e5;
export type FightSave<K extends string = string, S = unknown> = { at: number; kind: K; typed: boolean; once: boolean; boost: number; foe: string; left: number; start: S };

export function loadFight<K extends string, S>(): FightSave<K, S> | null {
  const v = loadGameSession(KEY) as FightSave<K, S> | null;
  return v && v.start && typeof v.kind === "string" && Date.now() - v.at < MAX_AGE ? v : null;
}
export function saveFight(v: Omit<FightSave, "at">) {
  saveGameSession(KEY, v);
  window.dispatchEvent(new Event(CHANGED));
}
export function clearFight() {
  clearGameSession(KEY);
  window.dispatchEvent(new Event(CHANGED));
}
export function useFight(): FightSave | null {
  const [v, setV] = useState<FightSave | null>(null);
  useEffect(() => {
    const on = () => setV(loadFight());
    on();
    window.addEventListener(CHANGED, on);
    window.addEventListener(CLOUD_SYNCED, on);
    return () => {
      window.removeEventListener(CHANGED, on);
      window.removeEventListener(CLOUD_SYNCED, on);
    };
  }, []);
  return v;
}
