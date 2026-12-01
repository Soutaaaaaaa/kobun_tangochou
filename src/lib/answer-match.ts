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
  /(なかった|ません|ました|ている|ていた|った|って|んだ|んで|いた|いて|した|して|ます|ない|たい|そう|だった|である|です|だ|な|に|の|た|て|る|う|く|ぐ|す|つ|ぬ|ぶ|む|い|か|け|さ|き)$/;
export function stem(s: string): string {
  const t = s.replace(ENDING, "");
  return t.length >= 2 ? t : s;
}

/* ---------- 読み（ひらがなで答えても正解にする） ---------- */
const YOMI = new Map<string, string[]>();
for (const line of MEAN_YOMI_RAW.trim().split("\n")) {
  const [k, ...rs] = line.split("|");
  YOMI.set(k, rs.map(normalize));
}
/** 漢字を含む語・意味の、ひらがなの読み（なければ空） */
const readingsOf = (s: string) => YOMI.get(s) ?? [];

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
        .map(stem)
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
    for (const other of GROUPS[group]) if (other !== m) out.add(alt.slice(0, at) + other + alt.slice(at + m.length));
  }
  return [...out];
}

/** 1 つの意味 → 比べる候補（言い換え・かっこの有無・類義語） */
const CACHE = new Map<string, string[]>();
export function alternatives(mean: string): string[] {
  const hit = CACHE.get(mean);
  if (hit) return hit;
  const res = [...new Set(literalAlternatives(mean).flatMap((a) => [a, ...readingsOf(a)]).flatMap(withSynonyms))];
  CACHE.set(mean, res);
  return res;
}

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

/** 入力と意味の候補の近さ（0〜1） */
export function similarity(input: string, alt: string): number {
  const a = normalize(input);
  if (!a || !alt) return 0;
  if (a === alt) return 1;
  const sa = stem(a);
  const sb = stem(alt);
  if (sa === sb) return 0.98;
  // 語尾（「しい」「する」など）が同じなだけで似ているとみなさないよう、語幹どうしで比べる
  return ratio(sa, sb);
}

/** 意味 1 つに対する入力の近さ（言い換えのうち最も近いもの） */
export const meanScore = (input: string, mean: string) => Math.max(0, ...alternatives(mean).map((alt) => similarity(input, alt)));

/**
 * まだ答えていない意味のうち、入力に一番近いものの番号（しきい値未満なら -1）。
 * 「、」や空白で区切って複数の意味をまとめて入れた場合は、区切ったそれぞれでも探す。
 */
export function matchMeans(input: string, means: string[], threshold = THRESHOLD): number[] {
  const pick = (s: string, taken: Set<number>) => {
    let best = -1;
    let bestScore = threshold;
    means.forEach((m, i) => {
      if (taken.has(i)) return;
      const sc = meanScore(s, m);
      if (sc >= bestScore) {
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
