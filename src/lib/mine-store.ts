"use client";

import { useSyncExternalStore } from "react";
import { cloudMirror } from "./cloud-store";
import { BUCKETS, cleanMine, isGone, toWord, type MineLog, type MineRow } from "./mine-merge";
import { MINE_BASE, setMine } from "./words";

const keyOf = (b: number) => `kobun-mine:${b}`;
const bucketOf = (n: number) => n % BUCKETS;

function read(b: number): MineLog {
  try {
    return cleanMine(JSON.parse(localStorage.getItem(keyOf(b)) || "{}"));
  } catch {
    return {};
  }
}
const readAll = (): [number, MineLog[string]][] =>
  Array.from({ length: BUCKETS }, (_, b) => Object.entries(read(b)))
    .flat()
    .map(([n, r]) => [Number(n), r] as [number, MineLog[string]])
    .sort((a, b) => a[0] - b[0]);

let version = 0;
let sign = "";
const subs = new Set<() => void>();
/** 端末の記録から単語帳を作り直す。前と同じなら何もしない */
export function applyMine() {
  const rows = readAll().filter((x): x is [number, MineRow] => !isGone(x[1]));
  const now = rows.map(([n, r]) => `${n}:${r.at}`).join();
  if (now === sign) return;
  sign = now;
  setMine(rows.map(([n, r]) => toWord(n, r)));
  version++;
  for (const f of subs) f();
}
export const onMine = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
/** 自分の単語が変わったら描き直す（中身は words.ts の MINE） */
export const useMine = () => useSyncExternalStore(onMine, () => version, () => 0);

/** 端末に書いて、アカウントにも送る。端末がいっぱいで書けなかったら false */
function put(n: number, row: MineLog[string]): boolean {
  const key = keyOf(bucketOf(n));
  const log = { ...read(bucketOf(n)), [n]: row };
  try {
    localStorage.setItem(key, JSON.stringify(log));
  } catch {
    return false;
  }
  cloudMirror(key, log);
  applyMine();
  return true;
}
export const mineRow = (n: number): MineRow | null => {
  const r = read(bucketOf(n))[n];
  return r && !isGone(r) ? r : null;
};
/** n がなければ新しい語として足す。番号は「足した時刻の秒」で、消した番号も使い回さない（学習記録のキーなので） */
export function saveMine(row: Omit<MineRow, "at">, n?: number): boolean {
  const at = Date.now();
  const id = n ?? Math.max(MINE_BASE + Math.floor((at - Date.UTC(2026, 0, 1)) / 1000), (readAll().at(-1)?.[0] ?? 0) + 1);
  return put(id, { ...row, at });
}
export const dropMine = (n: number) => put(n, { del: 1, at: Date.now() });
