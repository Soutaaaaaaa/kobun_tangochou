/**
 * タイムアタックの「チャレンジ」（10語・20語…）。
 * その日（日本時間）は、同じ単語帳・語数・難易度なら全員に同じ単語が同じ順で出る。
 * 結果は 1 日ごとのリーダーボードに載る（日本時間の 0 時に切り替わる）。
 */
import type { BookId, Word } from "./words";

export const CHALLENGE_SIZES = [10, 20, 40, 100] as const;
export type ChallengeSize = (typeof CHALLENGE_SIZES)[number];

/** 日本時間の今日（YYYY-MM-DD） */
export const tokyoDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

/** 日付（YYYY-MM-DD）の前の日 */
export const prevDay = (day: string) => {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
};

/** 次に日付が変わる（日本時間 0 時）までのミリ秒 */
export const msToReset = (now = Date.now()) => {
  const jst = now + 9 * 3600 * 1000;
  const day = 24 * 3600 * 1000;
  return day - (jst % day);
};

/** 文字列 → 32 ビットの種 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/** 種から決まる乱数（mulberry32） */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 同じ読みの単語（きこゆ・よし・まかる など、別の見出しで読みが同じもの）は、1 回のゲームに 1 つだけにする。
 * 先に出てきたものを残す
 */
export function uniqueByWord(words: readonly Word[]): Word[] {
  const seen = new Set<string>();
  return words.filter((w) => {
    if (seen.has(w.word)) return false;
    seen.add(w.word);
    return true;
  });
}

/** その日のチャレンジの単語（全員同じ） */
export function challengeWords(words: readonly Word[], day: string, book: BookId, size: number, level: string): Word[] {
  const r = rng(hash(`${day}:${book}:${size}:${level}`));
  const a = [...words].sort((x, y) => x.n - y.n);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return uniqueByWord(a).slice(0, size);
}

/** 1:23.4 のような時間の表示 */
export const fmtTime = (ms: number) => {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return m ? `${m}:${rest.toFixed(1).padStart(4, "0")}` : `${rest.toFixed(1)}秒`;
};

export type BoardRow = {
  rank: number;
  username: string;
  cleared: number;
  time_ms: number;
  misses: number;
  plays: number;
  is_me: boolean;
};
