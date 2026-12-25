import { BOOK_WORDS, BYNUM, catOf, shuffle, type Word } from "./words";

/* 意味の重なり判定（重なる語は選択肢にしない＝正解が2つにならない） */
const plainMean = (m: string) => m.replace(/^\[[^\]]+\]/, "").replace(/《[^》]+》/g, "");
function meanTokens(w: Word): Set<string> {
  const set = new Set<string>();
  for (const m of w.means) {
    for (let t of plainMean(m).replace(/（[^）]*）/g, "").split(/[・、,（）「」]/)) {
      t = t.trim().replace(/^〜/, "");
      if (t.length >= 2) set.add(t);
      // 活用違い（甚だしい／甚だしく）も同じ意味として扱う
      if (t.length >= 3 && /[ぁ-ん]$/.test(t)) set.add(t.slice(0, -1) + "*");
    }
  }
  return set;
}
/*
 * 同じ読みの語（きこゆ＝聞こえる／申し上げる など）は、問題では区別できないので
 * 意味をまとめて扱う。きこゆ（聞こえる）の問題に きこえさす（申し上げる）が
 * 誤答として出ると、どちらも正しく見えてしまうため。
 */
const EVERY = [...BYNUM.values()];
export const OWN = new Map(EVERY.map((w) => [w.n, meanTokens(w)]));
/** 単語帳ごとに、読み → その読みを持つ語。同じ読みの語を探すたびに単語帳全体を見直さずに済むようにする */
const BY_READING = new Map<string, Word[]>();
for (const [book, list] of Object.entries(BOOK_WORDS))
  for (const o of list)
    for (const k of new Set(o.word.split("・"))) {
      const key = book + "\u0000" + k;
      const arr = BY_READING.get(key);
      if (arr) arr.push(o);
      else BY_READING.set(key, [o]);
    }
/** 同じ読みの語の意味をまとめたもの。使うときに語ごとに作って覚えておく（画面を開いたときに全語ぶん作ると重い） */
const TOK = new Map<number, Set<string>>();
function tokOf(w: Word): Set<string> {
  let set = TOK.get(w.n);
  if (set) return set;
  set = new Set<string>();
  for (const k of new Set(w.word.split("・")))
    for (const o of BY_READING.get(w.book + "\u0000" + k) ?? []) OWN.get(o.n)!.forEach((t) => set!.add(t));
  TOK.set(w.n, set);
  return set;
}
export function conflicts(a: Word, b: Word): boolean {
  const A = tokOf(a);
  for (const t of tokOf(b)) if (A.has(t)) return true;
  return false;
}

/* 紛らわしい語のグループ */
const GROUPS: string[][] = [
  ["ありがたし", "かたし", "かたじけなし"], ["めでたし", "めづらし", "めざまし", "めやすし"], ["あはれなり", "をかし", "いみじ", "ゆゆし"],
  ["いとほし", "うつくし", "らうたし", "かなし"], ["おぼつかなし", "こころもとなし", "うしろめたし", "うしろやすし"], ["ゆかし", "なつかし", "こころにくし"],
  ["すさまじ", "さうざうし", "あいなし"], ["あいなし", "あぢきなし", "あやなし", "よしなし"], ["わびし", "わりなし", "つらし", "こころぐるし"],
  ["やさし", "やすし", "こころやすし"], ["はしたなし", "はかなし", "かたはらいたし"], ["ねたし", "にくし", "こころづきなし", "めざまし"],
  ["つれづれなり", "つれなし"], ["いたし", "いみじ", "あさまし"], ["やがて", "やうやう", "やをら"], ["なかなか", "なほ", "なのめなり"],
  ["おぼろけなり", "なのめなり", "なほざりなり"], ["おほす", "おぼす", "おもほす", "おぼしめす"], ["まかる", "まかづ", "まうづ", "まゐる"],
  ["きこゆ", "きこしめす", "きこえさす"], ["たまふ", "たまはる", "たまはす", "たぶ"], ["たてまつる", "まゐらす", "つかうまつる"],
  ["さぶらふ", "はべり", "おはす", "おはします", "います"], ["あやし", "あさまし", "あやにくなり"], ["としごろ", "ひごろ"],
  ["あした", "つとめて", "つごもり"], ["うつつ", "うつろふ", "うつくし"], ["こころう", "うし", "こころあり", "こころなし"],
  ["おどろく", "おどろおどろし"], ["やむごとなし", "ことごとし", "こよなし"], ["ののしる", "なんず"], ["すずろなり", "すさぶ", "すさまじ"],
  ["あからさまなり", "あらはなり"], ["ことわり", "ことわる"], ["ゆゑ", "よし", "やう"], ["かしこ", "かしこし", "かしこまる"],
  ["あながちなり", "せちなり"], ["おとなし", "おとど", "おと"], ["いとま", "ひま"], ["かたち", "かげ", "さま"],
  ["ながむ", "まもる", "みる"], ["おこたる", "なやむ", "いたはる"], ["ふみ", "ことば", "こと"],
  ["いはけなし", "おほけなし", "いとほし"], ["らうたし", "うるはし", "なまめかし"], ["かしづく", "いたはる"], ["ほいなし", "ほだし"],
];
const keysOf = (w: Word) => w.word.split("・");
const GROUPMAP = new Map<string, Set<number>>();
GROUPS.forEach((g, i) =>
  g.forEach((k) => {
    if (!GROUPMAP.has(k)) GROUPMAP.set(k, new Set());
    GROUPMAP.get(k)!.add(i);
  }),
);
const groupsOf = (w: Word) => {
  const s = new Set<number>();
  keysOf(w).forEach((k) => GROUPMAP.get(k)?.forEach((i) => s.add(i)));
  return s;
};
const posBase = (p: string) => p.replace(/[・／].*$/, "").replace(/^(動|形動|形|副|名|連語|連体|接|代名).*$/, "$1");

function lev(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/**
 * 古文単語315：同じ番号の見出し語と関連語は意味が近い（きこゆ／きこえ など）ので選択肢にしない。
 * 反対語（うしろめたし／うしろやすし など）だけは、まぎらわしい誤答として使う。
 */
function sameFamily(a: Word, b: Word): boolean {
  // おまけは同じグループ（head が同じ）の語を選択肢にしない
  if (a.book !== "kobun315" || a.head !== b.head) return false;
  return a.rel !== "反" && b.rel !== "反";
}

export type QuizDir = "w2m" | "m2w";

/** 漢文の答え（読みの問題は読み、それ以外は意味） */
const kbAnswer = (w: Word) => (w.ask === "yomi" ? w.yomi ?? "" : w.means.join(";"));
const kana = (s: string) => s.replace(/[（(].*?[）)]/g, "");
/** カタカナの送り仮名をひらがなにして比べる（すでニ → すでに） */
const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/**
 * 漢文ヤマのヤマ：同じカテゴリ（読み／意味／句法）の中から選ぶ。
 * 句法は同じ分類（否定形・疑問形など）を優先、読みは書き出しや長さが近い読みを優先する。
 */
function kanbunDistractors(t: Word, n: number): Word[] {
  const tc = catOf(t.n);
  const ta = kbAnswer(t);
  const scored: [number, Word][] = [];
  for (const c of BOOK_WORDS.kanbun) {
    if (c.n === t.n || catOf(c.n) !== tc || c.ask !== t.ask || !c.means.length) continue;
    const ca = kbAnswer(c);
    if (!ca || ca === ta) continue;
    if (t.ask === "yomi") {
      // 同じ読みの別の字（已・既 など）は正解が2つになるので出さない
      // ほかの読み（已＝のみ と 耳＝のみ など）も含めて、読みが重なる字は出さない
      const ys = (w: Word) => [...kana(w.yomi!).split("・"), ...(w.alt ?? []), ...(w.kana ? [w.kana] : [])].map(hira);
      if (ys(t).some((y) => ys(c).includes(y))) continue;
    } else if (conflicts(t, c)) continue;
    let s = Math.random() * 3;
    if (c.pos === t.pos && tc.id === 9) s += 3;
    const a = t.ask === "yomi" ? t.yomi! : t.means[0];
    const b = t.ask === "yomi" ? c.yomi! : c.means[0];
    if (a[0] === b[0]) s += 1.5;
    s -= Math.min(3, Math.abs(a.length - b.length) / 3);
    scored.push([s, c]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const out: Word[] = [];
  for (const [, c] of scored) {
    if (out.length === n) break;
    if (out.some((o) => kbAnswer(o) === kbAnswer(c) || o.word === c.word)) continue;
    out.push(c);
  }
  return out;
}

/** 正解 t に対する紛らわしい誤答を選ぶ（ふつうは3つ） */
export function distractors(t: Word, dir: QuizDir, n = 3): Word[] {
  if (t.book === "kanbun") return kanbunDistractors(t, n);
  const tg = groupsOf(t);
  const tk = keysOf(t)[0];
  const scored: [number, Word][] = [];
  for (const c of BOOK_WORDS[t.book]) {
    // おまけ（慣用句など）は、おまけの中だけで選択肢を作る
    if (!!c.extra !== !!t.extra) continue;
    if (c.n === t.n || conflicts(t, c)) continue;
    // 同じ番号の見出し語と関連語は意味が近いので選択肢にしない（反対語は除く）
    if (sameFamily(t, c)) continue;
    // 同じ読みの別の語（おほす＝命じる／おっしゃる など）は、どちらの形式でも選択肢に出さない
    if (keysOf(c).some((k) => keysOf(t).includes(k))) continue;
    const ck = keysOf(c)[0];
    let s = Math.random() * 2;
    for (const g of groupsOf(c)) if (tg.has(g)) s += 7;
    if (posBase(c.pos) === posBase(t.pos)) s += 2;
    const L = lev(tk, ck);
    if (L <= 1) s += 5;
    else if (L <= 2) s += 3;
    else if (L <= 3) s += 1;
    let p = 0;
    while (p < tk.length && p < ck.length && tk[p] === ck[p]) p++;
    if (p >= 2) s += 2 + (p - 2);
    if (tk.slice(-2) === ck.slice(-2)) s += 1;
    if (catOf(c.n) === catOf(t.n)) s += 0.5;
    scored.push([s, c]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const out: Word[] = [];
  const sameKey = (a: Word, b: Word) => keysOf(a).some((k) => keysOf(b).includes(k));
  for (const c of shuffle(scored.slice(0, n + 4).map((x) => x[1]))) {
    if (out.every((o) => !conflicts(o, c) && !sameKey(o, c))) out.push(c);
    if (out.length === n) break;
  }
  for (const [, c] of scored) {
    if (out.length === n) break;
    if (keysOf(c).some((k) => out.some((o) => keysOf(o).includes(k)))) continue;
    if (!out.includes(c) && out.every((o) => !conflicts(o, c))) out.push(c);
  }
  return out;
}
