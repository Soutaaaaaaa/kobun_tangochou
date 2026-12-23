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
    // 記号・空白・「〜」と、意味の中の伏せ字プレースホルダ（○○する＝動詞の代用、○○なさる など）を無視する
    .replace(/[\s〜~ー－―…・、。，．,.!?！？「」『』"'（）()［］\[\]《》〈〉【】:：;；○〇◯◎△▲▽▼□■◇◆]/g, "")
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
// 下の表（読み・漢字の読み・類義語）は大きいので、ファイルを読み込んだときではなく、初めて使うとき
// （または warmAnswerTables で手が空いたとき）に作る。読み込みと同時に作ると、タイムアタックを開いた瞬間に画面が止まる
const YOMI = new Map<string, string[]>();
let yomiReady = false;
function ensureYomi() {
  if (yomiReady) return;
  yomiReady = true;
  for (const line of MEAN_YOMI_RAW.trim().split("\n")) {
    const [k, ...rs] = line.split("|");
    YOMI.set(k, rs.map(normalize));
  }
}
/** 漢字を含む語・意味の、ひらがなの読み（なければ空） */
const readingsOf = (s: string) => (ensureYomi(), YOMI.get(s) ?? []);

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
let kreadReady = false;
function ensureKread() {
  if (kreadReady) return;
  kreadReady = true;
  ensureYomi();
  for (const [k, rs] of YOMI) for (const r of rs) learn(k, r);
}

/** 漢字まじりの文字列 → ひらがなにした形（いくつか読みがあれば数通り。分からない漢字はそのまま） */
function toKana(s: string): string[] {
  if (!KANJI.test(s)) return [];
  ensureKread();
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
type Syn = { stem: string; group: number; word: string };
const GROUPS: string[][] = [];
/** グループの語（語幹にしていない形）。候補全体を言い換えるときに使う */
const GROUP_WORDS: string[][] = [];
const SYNS: Syn[] = [];
let synsReady = false;
function ensureSyns() {
  if (synsReady) return;
  synsReady = true;
  for (const line of SYNONYMS_RAW.trim().split("\n")) {
    const words = [
      ...new Set(
        line
          .split(/\s+/)
          .map(normalize)
          .flatMap((m) => [m, ...readingsOf(m)])
          .filter(Boolean),
      ),
    ];
    // 打ち消し（おもしろくない）は「ない」を落とさない
    const stems = words.map((m) => (NEG.test(m) ? m : stem(m)));
    const members = [...new Set(stems)];
    if (members.length < 2) continue;
    const g = GROUPS.push(members) - 1;
    GROUP_WORDS.push(words);
    words.forEach((w, i) => SYNS.push({ stem: stems[i], group: g, word: w }));
  }
  // 長い語から先に探す
  SYNS.sort((a, b) => b.stem.length - a.stem.length);
}

/** 答えの判定に使う表を先に作っておく（タイムアタックの画面が出たあと、手が空いたときに呼ぶ） */
export function warmAnswerTables() {
  ensureKread();
  ensureSyns();
}

/**
 * 候補の中の語を類義語に 1 つ置き換えたもの。
 * whole: 候補全体（の語幹）がその語のときの置き換え（悲しい → つらい）
 * part: 候補の一部だけの置き換え（大切に育てる → 大事に育てる）。語の切れ目がずれて
 *       意味のない形になることもあるので、これは完全一致・語幹一致だけで使う
 */
function synonymsOf(alt: string): { whole: string[]; part: string[] } {
  const whole = new Set<string>();
  const part = new Set<string>();
  ensureSyns();
  const st = stem(alt);
  for (const { stem: m, group, word } of SYNS) {
    // 語幹が同じでも、かな 2 文字の語幹は 3 文字めも同じときだけ（ようす と ようい は別）
    const isWhole = alt === word || alt === m || (st === m && (m.length >= 3 || KANJI.test(m) || alt[m.length] === word[m.length]));
    // 一部だけの置き換えは、3 文字以上か漢字を含む語だけ（かな 2 文字は別の語の一部のことが多い）
    if (!isWhole && (m.length < 3 && !KANJI.test(m) ? true : !alt.includes(m))) continue;
    const at = alt.indexOf(m);
    if (isWhole) for (const other of GROUP_WORDS[group]) whole.add(other);
    else
      for (const other of GROUPS[group]) {
        if (other !== m) part.add(alt.slice(0, at) + other + alt.slice(at + m.length));
      }
  }
  whole.delete(alt);
  part.delete(alt);
  return { whole: [...whole], part: [...part] };
}

/** 候補の使い方：2 = 単語帳の言い換え（打ち間違いも許す）、1 = 類義語での言い換え、0 = 一部だけの置き換え（完全一致・語幹一致のみ） */
type Level = 0 | 1 | 2;
/** 1 つの意味 → 比べる候補（言い換え・かっこの有無・類義語） */
type Alts = Map<string, Level>;
const CACHE = new Map<string, Alts>();
function alts(mean: string): Alts {
  const hit = CACHE.get(mean);
  if (hit) return hit;
  const res: Alts = new Map();
  const put = (a: string, lv: Level) => {
    if (a && (res.get(a) ?? -1) < lv) res.set(a, lv);
  };
  // 単語帳に書いてある言い換えと、その読み（打ち間違いはこれとだけ比べる）
  const base = [...new Set(literalAlternatives(mean).flatMap((a) => [a, ...readingsOf(a), ...toKana(a)]))];
  for (const a of base) put(a, 2);
  for (const a of base) {
    const { whole, part } = synonymsOf(a);
    // 類義語の漢字の読みの推測はずれやすいので、ひらがなにした形は完全一致・語幹一致だけ
    for (const w of whole) {
      put(w, 1);
      for (const x of toKana(w)) put(x, 0);
    }
    for (const w of part) for (const x of [w, ...toKana(w)]) put(x, 0);
  }
  CACHE.set(mean, res);
  return res;
}
export const alternatives = (mean: string) => [...alts(mean).keys()];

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
/** 語尾の「だ・です・である」（かわいそう＝かわいそうだ） */
const COPULA = /(だ|です|である)$/;
const COPULA_REST = /^(だ|です|である|な|に|)$/;
function score(a: string, alt: string, fuzzy: boolean, typo: boolean): number {
  if (a === alt || a.replace(COPULA, "") === alt.replace(COPULA, "")) return 1;
  if (NEG.test(a) !== NEG.test(alt)) return 0;
  const sa = stem(a);
  const sb = stem(alt);
  // 語幹が同じ（おっしゃる／おっしゃった）。かな 2 文字の語幹は 3 文字めも同じときだけ（ようす／ようい は別）
  if (sa === sb)
    return sa.length >= 3 ||
      /[一-鿿々]/.test(sa) ||
      a[sa.length] === alt[sa.length] ||
      (COPULA_REST.test(a.slice(sa.length)) && COPULA_REST.test(alt.slice(sb.length)))
      ? 0.98
      : 0;
  // 打ち間違い（4 文字以上なら 1 文字、7 文字以上なら 2 文字まで）
  if (typo) {
    const allow = allowedTypos(Math.min(a.length, alt.length));
    if (allow && typos(a, alt, allow) <= allow) return 0.9;
  }
  if (!fuzzy) return 0;
  // 語尾（「しい」「する」など）が同じなだけで似ているとみなさないよう、語幹どうしで比べる
  return ratio(sa, sb);
}
/** 類義語での言い換えとの近さ。文字の並びが少し似ているだけでは認めない */
function synScore(a: string, alt: string): number {
  const v = score(a, alt, true, false);
  if (v >= 0.98) return v;
  // 文字の並びの近さで認めるのは、4 文字以上の語でかなり近いときだけ（まさか ≠ たまさか）
  // 打ち間違い（0.9）より下にする
  return v >= 0.8 && Math.min(stem(a).length, stem(alt).length) >= 4 ? Math.min(v, 0.85) : 0;
}

/** 入力と意味の候補の近さ（0〜1）。level: 候補の使い方（alts を参照） */
export function similarity(input: string, alt: string, level: Level | boolean = 2): number {
  const lv: Level = level === true ? 2 : level === false ? 1 : level;
  const a = normalize(input);
  if (!a || !alt) return 0;
  const base = lv === 2;
  let best = lv === 1 ? synScore(a, alt) : score(a, alt, lv > 0, base);
  // 漢字まじりで答えたときは、ひらがなに直した形でも比べる（気のどく・申しあげる・変換ミスなど）。
  // 読みの推測はずれることがあるので、完全一致・語幹一致・打ち間違いだけにする
  if (best < 1) for (const k of toKana(a)) best = Math.max(best, score(k, alt, false, base));
  return best;
}

/** 入力そのものを類義語に置き換えたもの（悲しい → つらい・切ない…）。意味の候補と完全一致・語幹一致で比べる */
const INPUT_CACHE = new Map<string, string[]>();
export function inputSynonyms(input: string): string[] {
  const a = normalize(input);
  const hit = INPUT_CACHE.get(a);
  if (hit) return hit;
  const out = [a, ...toKana(a)].flatMap((x) => synonymsOf(x).whole);
  if (INPUT_CACHE.size > 500) INPUT_CACHE.clear();
  INPUT_CACHE.set(a, out);
  return out;
}

/** 意味 1 つに対する入力の近さ（言い換えのうち最も近いもの） */
export const meanScore = (input: string, mean: string) => {
  let best = 0;
  for (const [alt, lv] of alts(mean)) {
    // 単語帳の言い換えとの一致を、類義語での一致より上にする（同じ点なら前の意味が選ばれるため）
    const v = similarity(input, alt, lv);
    best = Math.max(best, lv === 2 ? v : Math.min(v, 0.95));
    if (best >= 1) return best;
  }
  if (best >= THRESHOLD) return best;
  // 答えを類義語に言い換えると、意味の候補と同じになる（少し低めの点にする）
  const mine = inputSynonyms(input);
  if (!mine.length) return best;
  // 単語帳の言い換えとだけ比べる（類義語どうしをさらにたどると、意味が離れていく）
  for (const [alt, lv] of alts(mean)) if (lv === 2) for (const x of mine) best = Math.max(best, Math.min(score(x, alt, false, false), 0.85));
  return best;
};

/**
 * まだ答えていない意味のうち、入力に一番近いものの番号（しきい値未満なら -1）。
 * 「、」や空白で区切って複数の意味をまとめて入れた場合は、区切ったそれぞれでも探す。
 */
export function matchMeans(input: string, means: string[], threshold = THRESHOLD, answered: ReadonlySet<number> = new Set()): number[] {
  return judgeAnswer(input, means, answered, threshold).fresh;
}

/* ---------- 反語 ---------- */
/** 反語の意味（《反語》どうして〜か、いや〜ない／どうして…だろうか（いや…ない）） */
const isHango = (mean: string) => /反語/.test(mean) ? !/疑問/.test(mean) : /[、（]いや/.test(mean);
/** 反語の意味から「いや〜ない」と〈反語〉を除いたもの（どうして〜か） */
const HANGO_CORE = new Map<string, string>();
function hangoCore(mean: string): string {
  let c = HANGO_CORE.get(mean);
  if (c === undefined) {
    c = mean.replace(/〈[^〉]*〉/g, "").replace(/[、（]いや[^）]*）?/, "");
    if (c.includes("（") && !c.includes("）")) c += "）";
    HANGO_CORE.set(mean, c);
  }
  return c;
}
/** 答えのかけらを反語として読む。反語の形でなければ null、「反語」とだけ打ったときは "" */
function readHango(piece: string): string | null {
  const c = piece.replace(/[、,，\s]*いや(?!だ).*$/, "").replace(/[のでを（(〈《]*(反語|はんご)[)）〉》]*$/, "");
  return c === piece ? null : normalize(c) ? c : "";
}

/* ---------- 同じ言葉の意味 ---------- */
/** [尊・本][謙・補] のように、本動詞か補助動詞かの印が付いた意味 */
const VERB_TAG = /^\[[^\]]*[本補]\]/;
/** 補助動詞の「〜て」は付いていてもいなくても同じ言葉とみる（いらっしゃる・〜ていらっしゃる） */
const plain = (a: string) => a.replace(/^て(?=.{3})/, "");
/**
 * 意味 a を言い当てた答えが、b も同じ言葉で言い当てているか
 * （本動詞と補助動詞の「申し上げる」など。打つ言葉では区別できないので、1回でまとめて正解にする）
 */
function sameWord(input: string, a: string, b: string): boolean {
  if (!VERB_TAG.test(a) || !VERB_TAG.test(b)) return false;
  const la = literalAlternatives(a);
  const lb = new Set(literalAlternatives(b).map(plain));
  const hit = la.filter((x) => Math.max(similarity(input, x), ...readingsOf(x).map((r) => similarity(input, r))) >= 0.9);
  return hit.length ? hit.some((x) => lb.has(plain(x))) : la.every((x) => lb.has(plain(x)));
}

/**
 * 答えを判定する。answered: もう答えた意味の番号（よく似た意味が 2 つある単語でも、2 つ目に当たるように除いて探す）
 * - fresh: 新しく当たった意味の番号
 * - already: 答え済みの意味にだけ当たったかけらがある
 * - wrong: どの意味にも当たらなかったかけら
 *
 * 疑問と反語の両方がある語では、「どうして」は疑問、「反語」「どうして反語」「どうして〜か、いや〜ない」は反語とする
 */
export function judgeAnswer(
  input: string,
  means: string[],
  answered: ReadonlySet<number> = new Set(),
  threshold = THRESHOLD,
): { fresh: number[]; already: boolean; wrong: string[] } {
  const best = (sc: (m: string) => number, ok: (i: number) => boolean) => {
    let at = -1;
    let top = threshold - 1e-9;
    means.forEach((m, i) => {
      if (!ok(i)) return;
      const v = sc(m);
      if (v > top) {
        at = i;
        top = v;
      }
    });
    return at;
  };
  const hango = means.map(isHango);
  const some = hango.includes(true);
  const both = some && hango.includes(false);
  const free = (taken: ReadonlySet<number>) => (i: number) => !taken.has(i);

  const pick = (s: string, taken: ReadonlySet<number>): number => {
    const open = free(taken);
    if (some) {
      const c = readHango(s);
      const of = (i: number) => hango[i] && open(i);
      if (c === "" && both) return hango.findIndex((_, i) => of(i));
      if (c) {
        const i = best((m) => Math.max(meanScore(c, hangoCore(m)), meanScore(s, m)), of);
        if (i >= 0 || both) return i;
      }
      // 「どうしようもない」「どうして〜ない」のように、打ち消しの側だけを答えたとき
      if (both && /ない$/.test(s)) {
        const d = s.replace(/[〜~…かも]*ない$/, "");
        const i = normalize(d).length >= 3 ? best((m) => (meanScore(d, hangoCore(m)) >= 0.9 ? 1 : 0), of) : -1;
        if (i >= 0) return i;
      }
      if (both) {
        const i = best((m) => meanScore(s, m), (k) => !hango[k] && open(k));
        // もう答えた疑問の意味をもう一度打っただけなら、反語やほかの意味とはみなさない
        const j = best((m) => meanScore(s, m), (k) => !hango[k]);
        if (j >= 0 && (i < 0 || (!open(j) && meanScore(s, means[j]) > meanScore(s, means[i])))) return -1;
        if (i >= 0) return i;
      }
    }
    return best((m) => meanScore(s, m), open);
  };

  const pieces: string[] = [];
  for (const p of input.split(/[、,，\s・／/]+/)) {
    if (!normalize(p)) continue;
    // 「どうして〜か、いや〜ない」は、「いや」の前で切らない（「いや、どうしようもない」も）
    const last = pieces.length - 1;
    if (some && last >= 0 && (/^いや(?!だ)/.test(p) || /いや$/.test(pieces[last]))) pieces[last] += p;
    else pieces.push(p);
  }
  const got = new Set<number>(answered);
  const fresh: number[] = [];
  const wrong: string[] = [];
  let already = false;
  for (const p of pieces.length < 2 && !some ? [input] : pieces) {
    const i = pick(p, got);
    if (i >= 0) {
      const hits = means.map((_, k) => k).filter((k) => k === i || (!got.has(k) && sameWord(p, means[i], means[k])));
      for (const k of hits) {
        got.add(k);
        fresh.push(k);
      }
    } else {
      // もう当てた意味に合う部分は、まちがいにしない。前に答えた意味なら「答え済み」、
      // 同じ答えの中で同じ意味を言い換えただけ（かわいい、いとしい）なら何もしない
      const j = pick(p, new Set());
      if (j < 0) wrong.push(p.trim());
      else if (answered.has(j)) already = true;
    }
  }
  return { fresh, already, wrong };
}

/** まだ答えていない反語の意味が残っているか（「反語」と打てばよいことを知らせるため） */
export const hangoLeft = (means: string[], answered: ReadonlySet<number>) => means.some((m, i) => isHango(m) && !answered.has(i));

/** 調べる用：候補とその使い方 */
export const alternativeLevels = (mean: string) => [...alts(mean)];
