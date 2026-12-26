"use client";

import type { WordProgress } from "./progress";
import type { RecallMap } from "./recall";
import type { DayMap } from "./streak";

/**
 * 前に開いたときの学習記録の写し（この端末だけ）。通信が弱くてアカウントの記録がなかなか届かないときに、届くまでのあいだ出す。
 * 本物はいつもアカウントの記録で、届いたら入れかえる。写しをアカウントへ送ることはない。
 */
const KEY = "kobun-snap";
/** 記録の列（容量を節約するため、列の名前を書かずに並びだけで残す） */
const COLS = ["word_no", "is_weak", "last_result", "correct_count", "wrong_count", "streak", "first_studied_at", "last_studied_at", "last_correct_at", "last_wrong_at"] as const satisfies readonly (keyof WordProgress)[];

export type Snapshot<P> = { progress: Map<number, WordProgress>; days: DayMap; recall: RecallMap | null; prefs: P | null };

export function readSnapshot<P>(userId: string): Snapshot<P> | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!x || x.v !== 1 || x.user !== userId || !x.days) return null;
    const rows = (x.rows as unknown[][]).map((r) => Object.fromEntries(COLS.map((c, i) => [c, r[i]])) as unknown as WordProgress);
    return { progress: new Map(rows.map((r) => [r.word_no, r])), days: new Map(x.days), recall: x.recall && new Map(x.recall), prefs: x.prefs };
  } catch {
    return null;
  }
}

export function writeSnapshot<P>(userId: string, s: Snapshot<P>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, user: userId, rows: [...s.progress.values()].map((r) => COLS.map((c) => r[c])), days: [...s.days], recall: s.recall && [...s.recall], prefs: s.prefs }));
  } catch {
    // 入りきらないときは残さない（古い写しも消す）
    clearSnapshot();
  }
}

export function clearSnapshot() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
