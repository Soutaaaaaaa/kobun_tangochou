import { BOOK_WORDS, KANBUN, MINE, WORDS400, catOf, onMineChange, saysOf, shuffle, type Category, type Word } from "./words";

/* 意味の重なり判定（重なる語は選択肢にしない＝正解が2つにならない） */
const plainMean = (m: string) => m.replace(/^\[[^\]]+\]/, "").replace(/《[^》]+》/g, "");
function meanTokens(w: Word): Set<string> {
  const set = new Set<string>();
  for (const m of saysOf(w)) {
    for (let t of plainMean(m).replace(/（[^）]*）/g, "").split(/[・、,（）「」]/)) {
      t = t.trim().replace(/^〜/, "");
      // 体系漢文 語法編は「〜か」「〜を」のような1字の意味が多いので、1字でも比べる
      if (t.length >= 2 || (w.says && t)) set.add(t);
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
const OWN = new Map<number, Set<string>>();
/** 語の訳語。使うときに語ごとに作る（読み込みのときに全語ぶん作ると、画面が開くのが遅れる） */
export function ownOf(w: Word): Set<string> {
  let set = OWN.get(w.n);
  if (!set) OWN.set(w.n, (set = meanTokens(w)));
  return set;
}
/** 単語帳ごとに、読み → その読みを持つ語。同じ読みの語を探すたびに単語帳全体を見直さずに済むようにする */
const BY_READING = new Map<string, Map<string, Word[]>>();
function sameReading(w: Word, k: string): Word[] {
  let map = BY_READING.get(w.book);
  if (!map) {
    BY_READING.set(w.book, (map = new Map()));
    for (const o of BOOK_WORDS[w.book])
      for (const r of new Set(o.word.split("・"))) {
        const arr = map.get(r);
        if (arr) arr.push(o);
        else map.set(r, [o]);
      }
  }
  return map.get(k) ?? [];
}
/** 同じ読みの語の意味をまとめたもの。使うときに語ごとに作って覚えておく（画面を開いたときに全語ぶん作ると重い） */
const TOK = new Map<number, Set<string>>();
function tokOf(w: Word): Set<string> {
  let set = TOK.get(w.n);
  if (set) return set;
  set = new Set<string>();
  for (const k of new Set(w.word.split("・")))
    for (const o of sameReading(w, k)) ownOf(o).forEach((t) => set!.add(t));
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
const posBase = (p: string) => p.replace(/[・／].*$/, "").replace(/^(動|形動|形|副|名|連語|連体|接|代名).*$/, "$1");

/** 語の見た目（読み・まぎらわしい語のまとまり・品詞・分類）。選択肢を作るたびに全語と比べるので、一度求めたら覚えておく */
type Look = { keys: string[]; key: string; end: string; groups: Set<number>; pos: string; cat: Category };
const LOOKS = new Map<number, Look>();
function lookOf(w: Word): Look {
  let l = LOOKS.get(w.n);
  if (!l) {
    const keys = keysOf(w);
    const groups = new Set<number>();
    keys.forEach((k) => GROUPMAP.get(k)?.forEach((i) => groups.add(i)));
    LOOKS.set(w.n, (l = { keys, key: keys[0], end: keys[0].slice(-2), groups, pos: posBase(w.pos), cat: catOf(w.n) }));
  }
  return l;
}

onMineChange(() => [OWN, BY_READING, TOK, LOOKS].forEach((m) => m.clear()));

const ROW: number[] = [];
/** 2つの読みのちがいの数。4つ以上ちがうものは、どれも4とする */
function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 4;
  for (let j = 0; j <= b.length; j++) ROW[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = ROW[0];
    let low = (ROW[0] = i);
    for (let j = 1; j <= b.length; j++) {
      const up = ROW[j];
      ROW[j] = Math.min(up + 1, ROW[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (ROW[j] < low) low = ROW[j];
      prev = up;
    }
    if (low > 3) return 4;
  }
  return ROW[b.length];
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

/** 同じ意味が1つでもあるか（自分で足した語は「舟」のような1字の意味もあるので、訳語の重なりとは別に見る） */
const sameMean = (a: Word, b: Word) => a.means.some((m) => b.means.includes(m));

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
  const mine = t.book === "mine";
  // 自分で足した漢字は数が少ないので、漢文ヤマのヤマの読み・意味からも選ぶ
  for (const c of mine ? [...MINE, ...KANBUN] : BOOK_WORDS.kanbun) {
    if (c.n === t.n || c.ask !== t.ask) continue;
    if (mine ? c.word === t.word || catOf(c.n).id === 9 || sameMean(t, c) : catOf(c.n) !== tc || !c.means.length) continue;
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
  const mine = t.book === "mine";
  if (t.book === "kanbun" || (mine && t.ask)) return kanbunDistractors(t, n);
  const T = lookOf(t);
  const tk = T.key;
  const scored: [number, Word][] = [];
  // 自分の単語は数が少ないので、古文単語400からも選ぶ
  for (const c of mine ? [...MINE, ...WORDS400] : BOOK_WORDS[t.book]) {
    if (mine && (c.ask || sameMean(t, c))) continue;
    // おまけ（慣用句など）は、おまけの中だけで選択肢を作る
    if (!!c.extra !== !!t.extra) continue;
    if (c.n === t.n || !saysOf(c).length) continue;
    const C = lookOf(c);
    // 同じ読みの別の語（おほす＝命じる／おっしゃる など）は、どちらの形式でも選択肢に出さない
    if (C.keys.some((k) => T.keys.includes(k)) || conflicts(t, c)) continue;
    // 同じ番号の見出し語と関連語は意味が近いので選択肢にしない（反対語は除く）
    if (sameFamily(t, c)) continue;
    const ck = C.key;
    // 自分で足した「あはれ」に「あはれなり」のような、形が続く語は、同じ意味かもしれないので出さない
    if (mine && Math.min(ck.length, tk.length) >= 2 && (ck.startsWith(tk) || tk.startsWith(ck))) continue;
    let s = Math.random() * 2;
    for (const g of C.groups) if (T.groups.has(g)) s += 7;
    if (C.pos === T.pos) s += 2;
    const L = lev(tk, ck);
    if (L <= 1) s += 5;
    else if (L <= 2) s += 3;
    else if (L <= 3) s += 1;
    let p = 0;
    while (p < tk.length && p < ck.length && tk[p] === ck[p]) p++;
    if (p >= 2) s += 2 + (p - 2);
    if (T.end === C.end) s += 1;
    if (C.cat === T.cat) s += 0.5;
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
