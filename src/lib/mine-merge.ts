import type { Word } from "./words";

/**
 * 自分で足した単語・漢字の保存の形と、端末どうしの合わせ方（kobun-mine:0〜63／アカウントの kg_saves の mine:0〜63）。
 * kg_saves は1行64KBまでなので、番号を64で割った余りごとに分けて置く。中身は「語の番号 → 1語」。
 * 合わせるときは語ごとに、最後に変えた時刻（at）が新しい方を残す。消した語は、ほかの端末からも消えるように印（del）を残す
 */
export type MineRow = {
  /** 単語（w）か、読み・意味をおぼえる漢字（k） */
  k: "w" | "k";
  w: string;
  /** 単語：漢字表記・品詞 */
  j?: string;
  p?: string;
  /** 漢字：読み */
  y?: string;
  /** 漢字：クイズで意味を聞く（なければ読みを聞く） */
  imi?: 1;
  m: string[];
  /** メモ */
  o?: string;
  at: number;
};
type Gone = { del: 1; at: number };
export type MineLog = Record<string, MineRow | Gone>;

export const BUCKETS = 64;
/** 1行に収まるように、数と長さに上限を付ける */
export const MINE_MAX = 1000;
export const LEN = { word: 30, pos: 8, mean: 60, means: 8, note: 200 };

export const isGone = (r: MineRow | Gone): r is Gone => "del" in r;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function cleanRow(v: unknown): MineRow | Gone | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  if (typeof r.at !== "number" || !Number.isFinite(r.at)) return null;
  if (r.del) return { del: 1, at: r.at };
  const w = str(r.w, LEN.word);
  const m = (Array.isArray(r.m) ? r.m : []).map((x) => str(x, LEN.mean)).filter(Boolean).slice(0, LEN.means);
  const y = str(r.y, LEN.word);
  const k = r.k === "k" ? "k" : "w";
  // 聞くことのない語（単語なのに意味がない、漢字なのに読みがない）は読まない
  if (!w || (k === "w" ? !m.length : !y)) return null;
  const [j, p, o] = [str(r.j, LEN.word), str(r.p, LEN.pos), str(r.o, LEN.note)];
  return k === "w"
    ? { k, w, ...(j && { j }), ...(p && { p }), m, ...(o && { o }), at: r.at }
    : { k, w, y, ...(r.imi && m.length ? { imi: 1 as const } : {}), m, ...(o && { o }), at: r.at };
}
export function cleanMine(v: unknown): MineLog {
  const out: MineLog = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const [n, x] of Object.entries(v)) {
      const r = /^\d{9,10}$/.test(n) ? cleanRow(x) : null;
      if (r) out[n] = r;
    }
  return out;
}
export function mergeMine(a: unknown, b: unknown): MineLog {
  const out = cleanMine(a);
  for (const [n, r] of Object.entries(cleanMine(b))) if (!out[n] || r.at > out[n].at) out[n] = r;
  return out;
}
export function sameMine(a: unknown, b: MineLog): boolean {
  const x = cleanMine(a);
  const ns = Object.keys(b);
  return ns.length === Object.keys(x).length && ns.every((n) => x[n]?.at === b[n].at);
}

export const toWord = (n: number, r: MineRow): Omit<Word, "no" | "book" | "head"> => ({
  n,
  word: r.w,
  kanji: r.j ?? "",
  pos: r.k === "k" ? "漢字" : r.p ?? "",
  means: r.m,
  note: r.o,
  ...(r.k === "k" && { yomi: r.y, ask: r.imi ? ("imi" as const) : ("yomi" as const) }),
});
