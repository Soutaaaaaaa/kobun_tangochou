/** word_progress テーブルの1行 */
export type WordProgress = {
  word_no: number;
  is_weak: boolean;
  last_result: boolean | null;
  correct_count: number;
  wrong_count: number;
  streak: number;
  first_studied_at: string | null;
  last_studied_at: string | null;
  last_correct_at: string | null;
  last_wrong_at: string | null;
};

/**
 * 体系漢文 句法編の「3.1」のような語は、番号が小数（40003.1）。表の word_no は整数だけなので、
 * 空いている 40101〜40900 の整数に置きかえて送り（1つの句型に .1〜.8 まで）、読んだら元に戻す。ほかの語はそのまま。
 * 記録のキーになるので、この計算は変えない
 */
export function toNo(n: number): number {
  if (Number.isInteger(n)) return n;
  const head = Math.floor(n) - 40000;
  return 40100 + (head - 1) * 8 + Math.round((n - Math.floor(n)) * 10);
}
export function fromNo(no: number): number {
  if (no <= 40100 || no > 40900) return no;
  const k = no - 40101;
  // words.ts と同じ足し方にして、同じ小数にする
  return 40000 + Number(`${Math.floor(k / 8) + 1}.${(k % 8) + 1}`);
}
/** 表から読んだ行の番号を、語の番号に戻す */
export const fromRow = <T extends { word_no: number }>(r: T): T => ({ ...r, word_no: fromNo(r.word_no) });

export type ProgressMap = Map<number, WordProgress>;
export type StudyMode = "card" | "quiz" | "review";

/** 覚えた＝直近が正解で、苦手リストに入っていない */
export const isKnown = (p?: WordProgress) => !!p && p.last_result === true && !p.is_weak;
export const isWeak = (p?: WordProgress) => !!p && p.is_weak;

const DAY = 24 * 60 * 60 * 1000;
export const daysSince = (iso: string | null | undefined, now = Date.now()) =>
  iso ? Math.max(0, (now - new Date(iso).getTime()) / DAY) : null;

/** 「今日」「昨日」「3日前」「2週間前」 */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "—";
  const then = new Date(iso);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const d0 = new Date(then);
  d0.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - d0.getTime()) / DAY);
  if (days <= 0) return "今日";
  if (days === 1) return "昨日";
  if (days < 14) return `${days}日前`;
  if (days < 60) return `${Math.floor(days / 7)}週間前`;
  return `${then.getMonth() + 1}/${then.getDate()}`;
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
