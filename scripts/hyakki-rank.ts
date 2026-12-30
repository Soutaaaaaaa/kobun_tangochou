/**
 * 武器と宝物のランキング（src/lib/hyakki-rank-raw.ts）を作り直す。武器・宝物・戦いの計算を変えたら流す（約3分）。
 *   npx esbuild scripts/hyakki-rank.ts --bundle --platform=node --outfile=/tmp/rank.cjs
 *   for g in max gem; do for p in 0 1 2 3; do node /tmp/rank.cjs $g $p 4 > /tmp/$g$p.json & done; wait; done
 *   node /tmp/rank.cjs merge /tmp/max?.json /tmp/gem?.json > src/lib/hyakki-rank-raw.ts
 * 全員同じ条件（全部の武器が10段・極覚醒、宝物が最高の段、金・ダイヤの版と護符と合成はなし、10語のうち8語を正解）で、
 * 武器2本と宝物2つの組み合わせを全部試し、その武器・宝物を入れたいちばん良い組の強さで並べる。
 */
import { readFileSync } from "fs";
import * as H from "../src/lib/hyakki";
import { cleanHyakki, type TreasureId, type WeaponId } from "../src/lib/hyakki-save";

type Row = [key: string, value: number, gear: H.Gear];
const all = (ids: readonly string[], v: number) => Object.fromEntries(ids.map((i) => [i, v]));

function measure(goal: "max" | "gem", part: number, parts: number): Row[] {
  const s = cleanHyakki({ stage: 240, got: 1e8, lv: all(H.WEAPON_IDS, 10), aw: all(H.WEAPON_IDS, 2), tr: all(H.TREASURE_IDS, 5), pl: H.DUOS.map((d) => d.id), boss: { nue: 5, shuten: 5, orochi: 5 } });
  const st = H.styleOf(false, false, 0);
  const foe = H.anyFoe(s, goal);
  const foes = foe.many!;
  const treasures = H.TREASURE_IDS.flatMap((a, i) => H.TREASURE_IDS.slice(i + 1).map((b): [TreasureId, TreasureId] => [a, b]));
  const pairs = H.WEAPON_IDS.flatMap((a) => [...H.WEAPON_IDS.filter((b) => b !== a), ...(a === "moroya" ? [""] : [])].map((b) => [a, b] as [WeaponId, WeaponId | ""])).filter((_, i) => i % parts === part);
  const fight = (k: H.Kit, g: H.Gear, f: H.Target, d: H.Deal) => H.trial(k, g, f, st, d, { slips: d.slips })[goal === "gem" ? "gem" : "dmg"];
  // ざっと：ちがう相手3体と1戦ずつ。良かった組だけ、8体×8通りの全部で比べ直す
  const quick = (g: H.Gear) => { const k = H.kitFor(s, g, foe); return [1, 4, 7].reduce((a, i) => a + fight(k, g, foes[i], H.DEALS[i]), 0); };
  const full = (g: H.Gear) => { const k = H.kitFor(s, g, foe); return foes.reduce((a, f) => a + H.DEALS.reduce((b, d) => b + fight(k, g, f, d), 0), 0) / foes.length / H.DEALS.length; };
  const best = (list: [H.Gear, number][], n: number) => list.sort((a, b) => b[1] - a[1]).slice(0, n);
  const top = new Map<string, [H.Gear, number][]>();
  for (const [eq, eq2] of pairs) {
    const every = best(treasures.map(([tq, tq2]): [H.Gear, number] => { const g = { eq, eq2, tq, tq2 }; return [g, quick(g)]; }), treasures.length);
    // 宝物は、武器の組ごとに、その宝物を入れたいちばん良い組を1つずつ残す（弱い宝物は、上位12組には入らないため）
    const seen = new Set<string>();
    for (const x of every) for (const t of [x[0].tq, x[0].tq2]) if (!seen.has(t)) { seen.add(t); top.set(`${t}/t`, best([...(top.get(`${t}/t`) ?? []), x], 60)); }
    const here = every.slice(0, 12);
    for (const key of [`${eq}/1`, ...(eq2 ? [`${eq2}/2`] : [])]) top.set(key, best([...(top.get(key) ?? []), ...here], 40));
  }
  return [...top].map(([key, list]) => { const [g, v] = best(list.map(([g]) => [g, full(g)]), 1)[0]; return [key, v, g]; });
}

function merge(files: string[]) {
  const table = (goal: string, ids: readonly string[]) => {
    const m = new Map<string, Row>();
    for (const f of files.filter((x) => x.includes(goal))) for (const r of JSON.parse(readFileSync(f, "utf8")) as Row[]) if (!m.has(r[0]) || m.get(r[0])![1] < r[1]) m.set(r[0], r);
    const rows = ids.map((id) => { const seats = ["1", "2", "t"].map((k) => m.get(`${id}/${k}`)).filter((x): x is Row => !!x).sort((a, b) => b[1] - a[1]); return { id, v: seats[0][1], sum: seats.reduce((a, r) => a + r[1], 0), g: seats[0][2] }; });
    // 同じ組が1位どうしなら、もう片方の位置でも強いほうを先に
    rows.sort((a, b) => b.v - a.v || b.sum - a.sum);
    return rows.map(({ id, v, g }) => `    ["${id}", ${((v / rows[0].v) * 100).toFixed(1)}, "${g.eq}", "${g.eq2}", "${g.tq}", "${g.tq2}"],`).join("\n");
  };
  const kind = (name: string, type: string, ids: readonly string[]) => `export const ${name}: Record<"max" | "gem", RankRow<${type}>[]> = {
  max: [
${table("max", ids)}
  ],
  gem: [
${table("gem", ids)}
  ],
};
`;
  return `import type { TreasureId, WeaponId } from "./hyakki-save";

/**
 * 武器と宝物のランキング。scripts/hyakki-rank.ts で作った（手で直さない）。武器・宝物・戦いの計算を変えたら作り直す。
 * [武器か宝物, 1位を100としたときの強さ, それを入れたいちばん良い組の 1本目, 2本目, 宝物, 宝物]。max＝ダメージ、gem＝霊玉
 */
export type RankRow<T = WeaponId | TreasureId> = [id: T, score: number, eq: WeaponId, eq2: WeaponId | "", tq: TreasureId, tq2: TreasureId];
${kind("WEAPON_RANK", "WeaponId", H.WEAPON_IDS)}${kind("TREASURE_RANK", "TreasureId", H.TREASURE_IDS)}`;
}

const [mode, ...rest] = process.argv.slice(2);
process.stdout.write(mode === "merge" ? merge(rest) : JSON.stringify(measure(mode as "max" | "gem", +rest[0], +rest[1])));
