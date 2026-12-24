import { addDays, dayKey, parseDayKey } from "./streak";
import type { Word } from "./words";

/**
 * 忘れかけ復習：忘れそうになったころに思い出すと長く残る、という考え方で、語ごとに次に出す日を決める。
 * 段 0＝まちがえた、1＝はじめて正解。出す日になってからの正解で1段上がり、間があく。まちがえると0段にもどる。
 * 決まりは SQL の kg_recall（0033）と同じにする（片方だけ変えない）
 */
export const GAPS = [1, 1, 3, 7, 21, 60];
/** [段, その段になった日] */
export type Recall = [number, string];
export type RecallMap = Map<number, Recall>;

export const gapOf = (r: Recall) => GAPS[Math.min(r[0], GAPS.length - 1)];
/** a から b まで何日か（日付キーどうし） */
export const daysBetween = (a: string, b: string) => Math.round((parseDayKey(b).getTime() - parseDayKey(a).getTime()) / 864e5);
/** 次に出す日まであと何日か（0以下なら、もう出す日） */
export const dueIn = (r: Recall, today: string) => gapOf(r) - daysBetween(r[1], today);

/** 1問答えたあとの段 */
export function stepRecall(r: Recall | undefined, correct: boolean, today: string): Recall {
  if (!correct) return [0, today];
  if (!r) return [1, today];
  return dueIn(r, today) <= 0 ? [Math.min(r[0] + 1, GAPS.length - 1), today] : r;
}

/** 今日出す語。予定からおくれている割合が大きい（忘れかけている）順 */
export function dueWords(pool: Word[], map: RecallMap, today: string): Word[] {
  return pool
    .flatMap((w) => {
      const r = map.get(w.n);
      return r && dueIn(r, today) <= 0 ? [{ w, late: daysBetween(r[1], today) / gapOf(r) }] : [];
    })
    .sort((a, b) => b.late - a.late || a.w.n - b.w.n)
    .map((x) => x.w);
}

/** 今日から n 日分、日ごとに出る語の数（おくれている分は今日に入れる） */
export function forecast(pool: Word[], map: RecallMap, today: string, n = 8): { day: string; count: number }[] {
  const out = Array.from({ length: n }, (_, k) => ({ day: dayKey(addDays(parseDayKey(today), k)), count: 0 }));
  for (const w of pool) {
    const r = map.get(w.n);
    if (!r) continue;
    const k = Math.max(0, dueIn(r, today));
    if (k < n) out[k].count++;
  }
  return out;
}

/** 覚え具合ごとの語の数：まだ弱い（0・1段）／育ち中（2・3段）／しっかり（4段から） */
export function strengths(pool: Word[], map: RecallMap): [number, number, number] {
  const c: [number, number, number] = [0, 0, 0];
  for (const w of pool) {
    const r = map.get(w.n);
    if (r) c[r[0] < 2 ? 0 : r[0] < 4 ? 1 : 2]++;
  }
  return c;
}
