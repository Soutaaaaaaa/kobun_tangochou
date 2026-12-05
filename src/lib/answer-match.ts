/**
 * タイムアタック：タイプした答えが、単語帳の意味に「だいたい合っているか」を判定する。
 *
 * - 意味は「・」「／」で区切った言い換えのどれかに近ければ正解
 * - [尊・本] [補] のような見出し、《四段》のような小見出しは無視
 * - （時間が）経つ のようなかっこ書きは、あってもなくてもよい
 * - カタカナはひらがなに直し、記号・空白・「〜」は無視
 * - 活用の違い（おっしゃる／おっしゃった、かわいい／かわいく）は語尾を落として比べる
 * - ひらがなで答えてもよい（意味の漢字の読みは mean-yomi-raw.ts）
 * - 類義語辞書（synonyms-raw.ts）の語は言い換えてもよい（すごい＝すばらしい、悲しい＝つらい…）
 * - 漢字まじりで答えても、漢字を読みに直して比べる（気のどく＝気の毒、変換ミスも）
 * - 少しの打ち間違い（4 文字以上で 1 文字、7 文字以上で 2 文字）は許す
 * - 「〜ない」「〜ず」の有無が違うものは、似ていても別の意味とする
 * - 最後は文字の並びの近さ（最長共通部分列の割合）で判定する
 */
import { MEAN_YOMI_RAW } from "./mean-yomi-raw";
import { SYNONYMS_RAW } from "./synonyms-raw";

/** 正解とみなす近さ */
export const THRESHOLD = 0.6;

const kata2hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export const normalize = (s: string) =>
  kata2hira(s.normalize("NFKC"))
    .replace(/[\s〜~ー－―…・、。，．,.!?！？「」『』"'（）()［］\[\]《》〈〉【】:：;；]/g, "")
    .toLowerCase();

/** 活用語尾・よくある助動詞を落とした「語幹」 */
const ENDING =
  /(なかった|ません|ました|ている|ていた|った|って|んだ|んで|いた|いて|した|して|ます|ない|たい|そう|だった|である|です|だ|な|に|の|た|て|る|う|く|ぐ|す|つ|ぬ|ぶ|む|い|か|け|き)$/;
export function stem(s: string): string {
  const t = s.replace(ENDING, "");
  // 1 文字になるときは、漢字 1 字（泣く／泣いた → 泣）だけ残す
  return t.length >= 2 || /^[一-鿿々]$/.test(t) ? t : s;
}

/* ---------- 読み（ひらがなで答えても正解にする） ---------- */
const YOMI = new Map<string, string[]>();
for (const line of MEAN_YOMI_RAW.trim().split("\n")) {
  const [k, ...rs] = line.split("|");
  YOMI.set(k, rs.map(normalize));
}
/** 漢字を含む語・意味の、ひらがなの読み（なければ空） */
const readingsOf = (s: string) => YOMI.get(s) ?? [];

/* ---------- 漢字まじりの答えを、ひらがなに直して比べる ---------- */
const KANJI = /[一-鿿々〆]/;
const KANJI_RUNS = /[一-鿿々〆]+|[^一-鿿々〆]+/g;
/** 漢字の並び → 読み（意味の読みから、送りがなを手がかりに取り出す。例：大切に育てる＝たいせつにそだてる → 大切＝たいせつ、育＝そだ） */
const KREAD = new Map<string, string[]>();
let KMAX = 1;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function learn(k: string, r: string) {
  const runs = k.match(KANJI_RUNS);
  if (!runs || !runs.some((x) => KANJI.test(x))) return;
  const m = r.match(new RegExp(`^${runs.map((x) => (KANJI.test(x) ? "(.+?)" : escapeRe(x))).join("")}$`));
  if (!m) return;
  let g = 1;
  for (const x of runs) {
    if (!KANJI.test(x)) continue;
    const y = m[g++];
    const list = KREAD.get(x) ?? [];
    if (!list.includes(y) && list.length < 3) list.push(y);
    KREAD.set(x, list);
    KMAX = Math.max(KMAX, x.length);
  }
}
for (const [k, rs] of YOMI) for (const r of rs) learn(k, r);

/** 漢字まじりの文字列 → ひらがなにした形（いくつか読みがあれば数通り。分からない漢字はそのまま） */
function toKana(s: string): string[] {
  if (!KANJI.test(s)) return [];
  let outs = [""];
  for (let i = 0; i < s.length; ) {
    let len = 0;
    let rs: string[] | undefined;
    if (KANJI.test(s[i])) {
      for (let l = Math.min(KMAX, s.length - i); l >= 1; l--) {
        rs = KREAD.get(s.slice(i, i + l));
        if (rs) {
          len = l;
          break;
        }
      }
    }
    if (!rs || !len) {
      outs = outs.map((o) => o + s[i]);
      i++;
      continue;
    }
    outs = outs.flatMap((o) => rs!.map((r) => o + r)).slice(0, 6);
    i += len;
  }
  return outs.filter((o) => o !== s);
}

/**
 * 打ち消し（おもしろくない・知らない・〜ず）で終わるか。打ち消しの有無が違えば、似ていても別の意味。
 * 「切ない」「少ない」「はかない」のように、もともと「ない」で終わる語は打ち消しとみなさない
 */
const NEG_RE = /(くな(い|く|かった)|[かさたなはまらわがばや]な(い|く|かった)|ず|ません)(だ|です|である)?$/;
const NEG = { test: (s: string) => NEG_RE.test(s) && (/くな(い|く|かった)|ず|ません/.test(s) || s.length >= 5) };

/* ---------- 類義語 ---------- */
type Syn = { stem: string; group: number };
const GROUPS: string[][] = [];
const SYNS: Syn[] = [];
for (const line of SYNONYMS_RAW.trim().split("\n")) {
  const members = [
    ...new Set(
      line
        .split(/\s+/)
        .map(normalize)
        .flatMap((m) => [m, ...readingsOf(m)])
        // 打ち消し（おもしろくない）は「ない」を落とさない
        .map((m) => (NEG.test(m) ? m : stem(m)))
        .filter(Boolean),
    ),
  ];
  if (members.length < 2) continue;
  const g = GROUPS.push(members) - 1;
  for (const m of members) SYNS.push({ stem: m, group: g });
}
// 長い語から先に探す
SYNS.sort((a, b) => b.stem.length - a.stem.length);

/** 候補の中の語を類義語に 1 つ置き換えたもの（1 文字の語は候補全体がその語のときだけ） */
function withSynonyms(alt: string): string[] {
  const out = new Set<string>([alt]);
  for (const { stem: m, group } of SYNS) {
    if (m.length === 1 ? stem(alt) !== m : !alt.includes(m)) continue;
    const at = alt.indexOf(m);
    for (const other of GROUPS[group]) {
      if (other === m) continue;
      out.add(alt.slice(0, at) + other + alt.slice(at + m.length));
    }
  }
  return [...out];
}

/** 1 つの意味 → 比べる候補（言い換え・かっこの有無・類義語） */
type Alts = { all: string[]; base: Set<string> };
const CACHE = new Map<string, Alts>();
function alts(mean: string): Alts {
  const hit = CACHE.get(mean);
  if (hit) return hit;
  // 単語帳に書いてある言い換えと、その読み（打ち間違いはこれとだけ比べる）
  const base = new Set(literalAlternatives(mean).flatMap((a) => [a, ...readingsOf(a), ...toKana(a)]));
  const all = [...new Set([...base, ...[...base].flatMap(withSynonyms).flatMap((a) => [a, ...toKana(a)])])];
  const res = { all, base };
  CACHE.set(mean, res);
  return res;
}
export const alternatives = (mean: string) => alts(mean).all;

/** 1 つの意味 → 比べる候補（言い換え・かっこの有無） */
export function literalAlternatives(mean: string): string[] {
  const body = mean.replace(/\[[^\]]*\]/g, "").replace(/《[^》]*》/g, "");
  const out = new Set<string>();
  for (const part of body.split(/[・／]/)) {
    // かっこの中身は取っても残してもよい
    const without = normalize(part.replace(/（[^）]*）|\([^)]*\)/g, ""));
    const withIn = normalize(part);
    if (without) out.add(without);
    if (withIn) out.add(withIn);
  }
  return [...out];
}

function lcs(a: string, b: string): number {
  const dp = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}
/** 共通部分が 2 文字未満なら似ていないとみなす（「人」と「恋人」、「すごい」と「よい」） */
const ratio = (a: string, b: string) => {
  const l = lcs(a, b);
  return l >= 2 ? (2 * l) / (a.length + b.length) : 0;
};

/** 打ち間違いの数（1 文字の違い・抜け・余分・となりどうしの入れ替えをそれぞれ 1 とする） */
function typos(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}
/** 長さに応じて許す打ち間違いの数（短い語は許さない） */
const allowedTypos = (len: number) => (len >= 7 ? 2 : len >= 4 ? 1 : 0);

/**
 * 2 つの（正規化した）文字列の近さ。
 * fuzzy: 打ち間違い・文字の並びの近さでの判定もするか（しないときは完全一致・語幹一致だけ）
 * typo: 打ち間違いを許すか
 */
function score(a: string, alt: string, fuzzy: boolean, typo: boolean): number {
  if (a === alt) return 1;
  if (NEG.test(a) !== NEG.test(alt)) return 0;
  const sa = stem(a);
  const sb = stem(alt);
  // 語幹が同じ（おっしゃる／おっしゃった）。かな 2 文字の語幹は 3 文字めも同じときだけ（ようす／ようい は別）
  if (sa === sb) return sa.length >= 3 || /[一-鿿々]/.test(sa) || a[sa.length] === alt[sa.length] ? 0.98 : 0;
  // 打ち間違い（4 文字以上なら 1 文字、7 文字以上なら 2 文字まで）
  if (typo) {
    const allow = allowedTypos(Math.min(a.length, alt.length));
    if (allow && typos(a, alt, allow) <= allow) return 0.9;
  }
  if (!fuzzy) return 0;
  // 語尾（「しい」「する」など）が同じなだけで似ているとみなさないよう、語幹どうしで比べる
  return ratio(sa, sb);
}

/** 入力と意味の候補の近さ（0〜1）。base: 単語帳に書いてある言い換え（類義語での置き換えでない） */
export function similarity(input: string, alt: string, base = true): number {
  const a = normalize(input);
  if (!a || !alt) return 0;
  let best = score(a, alt, true, base);
  // 漢字まじりで答えたときは、ひらがなに直した形でも比べる（気のどく・申しあげる・変換ミスなど）。
  // 読みの推測はずれることがあるので、完全一致・語幹一致・打ち間違いだけにする
  if (best < 1) for (const k of toKana(a)) best = Math.max(best, score(k, alt, false, base));
  return best;
}

/** 意味 1 つに対する入力の近さ（言い換えのうち最も近いもの） */
export const meanScore = (input: string, mean: string) => {
  const { all, base } = alts(mean);
  return Math.max(0, ...all.map((alt) => similarity(input, alt, base.has(alt))));
};

/**
 * まだ答えていない意味のうち、入力に一番近いものの番号（しきい値未満なら -1）。
 * 「、」や空白で区切って複数の意味をまとめて入れた場合は、区切ったそれぞれでも探す。
 */
export function matchMeans(input: string, means: string[], threshold = THRESHOLD): number[] {
  const pick = (s: string, taken: Set<number>) => {
    let best = -1;
    let bestScore = threshold - 1e-9;
    means.forEach((m, i) => {
      if (taken.has(i)) return;
      const sc = meanScore(s, m);
      if (sc > bestScore) {
        best = i;
        bestScore = sc;
      }
    });
    return best;
  };
  const pieces = input.split(/[、,，\s・／/]+/).filter((p) => normalize(p));
  if (pieces.length < 2) {
    const whole = pick(input, new Set());
    return whole >= 0 ? [whole] : [];
  }
  const got = new Set<number>();
  for (const p of pieces) {
    const i = pick(p, got);
    if (i >= 0) got.add(i);
  }
  return [...got];
}
