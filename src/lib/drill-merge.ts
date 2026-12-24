/**
 * 見分けドリル・助動詞ドリルの記録の形と、端末どうしの合わせ方（kobun-drill:…／アカウントの kg_saves の drill:…）。
 * 項目ごとに配列1つ。最後の数が記録した時刻で、合わせるときは項目ごとに新しい方を残す。
 *   mix     「番号-番号」 → [まちがえた回数, 全問正解した日の数, 時刻]
 *   grammar 問題の番号   → [正解した回数, まちがえた回数, 最後に正解なら1, 時刻]
 * 単語の学習記録（覚えた・カレンダー・目標）には数えない
 */
export type DrillLog = Record<string, number[]>;
const MIX_MAX = 300;

const clean = (v: unknown): DrillLog => {
  const out: DrillLog = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const [k, a] of Object.entries(v)) if (k.length <= 20 && Array.isArray(a) && a.length >= 3 && a.length <= 5 && a.every((x) => typeof x === "number" && Number.isFinite(x))) out[k] = a;
  return out;
};
const atOf = (a: number[]) => a[a.length - 1];

/** まちがえた組は、新しい300組まで残す */
export function capDrill(log: DrillLog): DrillLog {
  const all = Object.entries(log);
  if (all.length <= MIX_MAX) return log;
  return Object.fromEntries(all.sort((a, b) => atOf(b[1]) - atOf(a[1]) || (a[0] < b[0] ? -1 : 1)).slice(0, MIX_MAX));
}
export function mergeDrill(a: unknown, b: unknown): DrillLog {
  const out = { ...clean(a) };
  for (const [k, v] of Object.entries(clean(b))) if (!out[k] || atOf(v) > atOf(out[k])) out[k] = v;
  return capDrill(out);
}
export function sameDrill(a: unknown, b: DrillLog): boolean {
  const x = clean(a);
  const ks = Object.keys(b);
  return ks.length === Object.keys(x).length && ks.every((k) => x[k] && x[k].join() === b[k].join());
}
