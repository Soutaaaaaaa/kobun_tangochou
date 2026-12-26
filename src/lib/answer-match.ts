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
let kreadLeft: Iterator<[string, string[]]> | null = null;
/** until（performance.now の時刻）までに終わらなければ、そこで止めて false を返す。次に呼ぶと続きから作る */
function ensureKread(until = Infinity): boolean {
  if (kreadReady) return true;
  ensureYomi();
  kreadLeft ??= YOMI.entries();
  for (let x = kreadLeft.next(); !x.done; x = kreadLeft.next()) {
    for (const r of x.value[1]) learn(x.value[0], r);
    if (performance.now() > until) return false;
  }
  kreadLeft = null;
  return (kreadReady = true);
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
const NEG_RE = /(くな(い|く|かった)|[かさたなはまらわがばや]な(い|く|かった)|(?<!は|必|かなら)ず|ません)(だ|です|である)?$/;
const NEG = { test: (s: string) => NEG_RE.test(s) && (/くな(い|く|かった)|ず|ません/.test(s) || s.length >= 5) };

const kanjiOf = (s: string) => s.replace(/[^一-鿿々]/g, "");
/** 文字は似ていても意味が反対・別になる組（打ち間違い・文字の近さだけで当てるときに使う） */
const OPPOSITES: [RegExp, RegExp][] = [
  [/よい|よく|よか|いい$|良|善/, /悪|わる/],
  [/高|たか/, /低|ひく/],
  [/多|おお[いく]/, /少な|すくな/],
  [/強|つよ/, /弱|よわ/],
  [/上/, /下/],
  [/好/, /嫌/],
  [/早|速/, /遅/],
  [/浅/, /深/],
  [/遠/, /近/],
  [/長/, /短/],
  [/大き/, /小さ/],
  [/男/, /女/],
];
/** どちらか片方だけにあると意味が変わる言葉：打ち消し、不・無・非・未、受け身、使役 */
const TURNS = [/な[いくけ]|なかった|ず$|ぬ$|ません/, /[不無非未]/, /[さらかまばわたがな]れ(る|た|て|$)/, /[さらかまばわたがな]せ(る|た|て|$)/];
const turned = (a: string, b: string) => TURNS.some((re) => re.test(a) !== re.test(b));
function opposite(a: string, b: string): boolean {
  return OPPOSITES.some(([x, y]) => (x.test(a) && !y.test(a) && y.test(b) && !x.test(b)) || (y.test(a) && !x.test(a) && x.test(b) && !y.test(b)));
}

/* ---------- 類義語 ---------- */
type Syn = { stem: string; group: number; word: string };
const GROUPS: string[][] = [];
/** グループの語（語幹にしていない形）。候補全体を言い換えるときに使う */
const GROUP_WORDS: string[][] = [];
const SYNS: Syn[] = [];
/** 語幹 → SYNS の何番目か。答えの中の言葉から引いて、表全体を見ずに済むようにする */
const BY_STEM = new Map<string, number[]>();
let synsReady = false;
/** 類義語の語幹。「ない」は落とさない（心配がない → 心配、はっきりしない → はっきり と取りちがえないように） */
const synStem = (m: string) => (NEG.test(m) || m.endsWith("ない") ? m : stem(m));
/** 語幹のあとの形が同じ種類か。名詞など（連れ・ころ・今すぐ）と、活用する語（連れる・ころす・います）は別の語 */
const NOMINAL = /^(だ|です|である|な|に|の|)$/;
const sameKind = (x: string, y: string) => x === y || NOMINAL.test(x) === NOMINAL.test(y);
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
    const stems = words.map(synStem);
    const members = [...new Set(stems)];
    if (members.length < 2) continue;
    const g = GROUPS.push(members) - 1;
    GROUP_WORDS.push(words);
    words.forEach((w, i) => SYNS.push({ stem: stems[i], group: g, word: w }));
  }
  // 長い語から先に探す
  SYNS.sort((a, b) => b.stem.length - a.stem.length);
  SYNS.forEach(({ stem: m }, i) => {
    const at = BY_STEM.get(m);
    if (at) at.push(i);
    else BY_STEM.set(m, [i]);
  });
}

/** 単語帳の意味（とその読み）か類義語の表に、1つの語として載っている言葉 */
const KNOWN = new Set<string>();
function isKnownWord(a: string): boolean {
  if (!KNOWN.size) {
    ensureYomi();
    ensureSyns();
    for (const [k, rs] of YOMI) for (const x of [k, ...rs]) KNOWN.add(x);
    for (const ws of GROUP_WORDS) for (const x of ws) KNOWN.add(x);
    // 活用した形・「だ」を付けた形も同じ語とみる
    for (const x of [...KNOWN]) KNOWN.add(x.replace(COPULA, "")).add(knownStem(x));
  }
  return KNOWN.has(a) || KNOWN.has(a.replace(COPULA, "")) || KNOWN.has(knownStem(a));
}
/** 語幹（短い語幹は別の語と重なるので、そのまま使わない） */
const knownStem = (x: string) => {
  const s = stem(x);
  return s.length >= 3 || KANJI.test(s) ? `${s}#` : x;
};

/** 答えの判定に使う表を、画面が止まらないよう少しずつ先に作っておく（画面が出たあとに呼ぶ）。全部できたら done を呼ぶ。返すのは、やめる関数 */
export function warmAnswerTables(done?: () => void): () => void {
  let t: ReturnType<typeof setTimeout>;
  const steps = [() => (ensureYomi(), true), () => ensureKread(performance.now() + 6), () => (ensureSyns(), true), () => (isKnownWord(""), true)];
  const step = () => {
    if (steps[0]()) steps.shift();
    if (steps.length) t = setTimeout(step, 12);
    else done?.();
  };
  t = setTimeout(step, 0);
  return () => clearTimeout(t);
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
  const st = synStem(alt);
  // 語幹が入っていない語は、全体も一部も当てはまらない
  const near = new Set<number>();
  for (let i = 0; i < alt.length; i++) for (let j = i + 1; j <= alt.length; j++) BY_STEM.get(alt.slice(i, j))?.forEach((k) => near.add(k));
  for (const k of [...near].sort((a, b) => a - b)) {
    const { stem: m, group, word } = SYNS[k];
    // 語幹が同じでも、かな 2 文字の語幹は 3 文字めも同じときだけ（ようす と ようい は別）
    // 漢字1字の名詞（主）は、語尾の付いた別の語（主に）と同じとみなさない
    const isWhole = alt === word || (st === m && alt.length > 1 && sameKind(alt.slice(st.length), word.slice(m.length)) && (m.length >= 3 || KANJI.test(m) || alt[m.length] === word[m.length]));
    // 一部だけの置き換えは、3 文字以上か漢字を含む語だけ（かな 2 文字は別の語の一部のことが多い）
    if (!isWhole && m.length < 3 && !KANJI.test(m)) continue;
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
  // 読みが表にある語は、漢字からの推測を使わない（天皇＝「てん」と推測して「点・場所」に当たっていた）
  // 単語帳に書いてある言い換えと、その読み（打ち間違いはこれとだけ比べる）
  const base = [...new Set(literalAlternatives(mean).flatMap((a) => (readingsOf(a).length ? [a, ...readingsOf(a)] : [a, ...toKana(a)])))];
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
  // かっこを（中のかっこも）取ってから区切る。先に区切ると「出家する（僧の姿に変える・尼の…）」の「出家する」が残らない
  let open = body;
  for (let prev = ""; prev !== open; ) {
    prev = open;
    open = open.replace(/（[^（）]*）/g, "");
  }
  for (const part of open.split(/[・／]/)) if (normalize(part)) out.add(normalize(part));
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
 * known: 入力が、それだけで別の意味を持つ語として単語帳か類義語の表にあるか（打ち間違いや言い換えのくずれではない）
 */
/** 語尾の「だ・です・である」（かわいそう＝かわいそうだ） */
const COPULA = /(だ|です|である)$/;
/** A・B・C の順が入れかわっているか（「CにBされる」のように省いただけなら、入れかわりとはみなさない） */
function swapped(a: string, b: string): boolean {
  if (!/[a-c]/.test(a) || !/[a-c]/.test(b)) return false;
  const x = a.replace(/[^a-c]/g, "");
  const y = b.replace(/[^a-c]/g, "");
  return x !== y && x.length > 0 && y.length > 0 && lcs(x, y) < Math.min(x.length, y.length);
}
const PARTICLE = /[をがのはも]/g;
const COPULA_REST = /^(だ|です|である|な|に|)$/;
function score(a: string, alt: string, fuzzy: boolean, typo: boolean, known = false): number {
  if (a === alt || a.replace(COPULA, "") === alt.replace(COPULA, "")) return 1;
  if (NEG.test(a) !== NEG.test(alt)) return 0;
  const sa = stem(a);
  const sb = stem(alt);
  // 語幹が同じ（おっしゃる／おっしゃった）。かな 2 文字の語幹は 3 文字めも同じときだけ（ようす／ようい は別）
  // 「心配がない」と「心配だ」、「例」と「例の（さっきの）」は別の意味
  if (sa === sb && (a.endsWith("ない") !== alt.endsWith("ない") || (sa.length === 1 && a.endsWith("の") !== alt.endsWith("の")))) return 0;
  if (sa === sb)
    return (sa.length >= 3 && (KANJI.test(sa) || sameKind(a.slice(sa.length), alt.slice(sb.length)))) ||
      /[一-鿿々]/.test(sa) ||
      a[sa.length] === alt[sa.length] ||
      (COPULA_REST.test(a.slice(sa.length)) && COPULA_REST.test(alt.slice(sb.length)))
      ? 0.98
      : 0;
  // 助詞があるかないかだけのちがい（仏道修行する＝仏道修行をする）
  const pa = sa.replace(PARTICLE, "");
  if (pa.length >= 3 && KANJI.test(pa) && pa === sb.replace(PARTICLE, "")) return 0.95;
  // 漢文の句形は、A・B・C の順が入れかわると別の意味
  if (opposite(a, alt) || swapped(a, alt)) return 0;
  // 打ち間違い（4 文字以上なら 1 文字、7 文字以上なら 2 文字まで）。漢字がちがえば別の語（説明する ≠ 説得する）
  if (typo && !known && kanjiOf(a) === kanjiOf(alt)) {
    const allow = allowedTypos(Math.min(a.length, alt.length));
    if (allow && typos(a, alt, allow) <= allow) return 0.9;
  }
  if (!fuzzy || turned(a, alt)) return 0;
  // 語尾（「しい」「する」など）が同じなだけで似ているとみなさないよう、語幹どうしで比べる
  const v = ratio(sa, sb);
  // 片方がもう片方を丸ごと含む（言葉を足した・省いた）。かな 2 文字は別の語の一部のことが多い
  const [short, long] = sa.length <= sb.length ? [sa, sb] : [sb, sa];
  if (long.includes(short) && (short.length >= 3 || KANJI.test(short))) return v;
  // 漢文の句形のような長い言い回しは、かなり近ければ認める
  if (short.length >= 8 && v >= 0.8 && kanjiOf(a) === kanjiOf(alt)) return v;
  // それ以外は、別の語として知っている言葉（かたい ≠ かわいい）や、漢字がちがうものは認めない
  if (known) return 0;
  const ka = new Set(kanjiOf(a));
  const kb = new Set(kanjiOf(alt));
  if (!ka.size || !kb.size) return v >= 0.8 ? v : 0;
  return [...ka].every((c) => kb.has(c)) || [...kb].every((c) => ka.has(c)) ? v : 0;
}
/** 類義語での言い換えとの近さ。文字の並びが少し似ているだけでは認めない */
function synScore(a: string, alt: string, known: boolean): number {
  const v = score(a, alt, true, false, known);
  if (v >= 0.98) return v;
  // 文字の並びの近さで認めるのは、4 文字以上の語でかなり近いときだけ（まさか ≠ たまさか）
  // 打ち間違い（0.9）より下にする
  return v >= 0.8 && Math.min(stem(a).length, stem(alt).length) >= 4 ? Math.min(v, 0.85) : 0;
}

/** 入力をそろえた形・知っている語か・ひらがなの形。同じ入力を何十もの候補と続けて比べるので、1つ前の分を覚えておく */
let last = { input: "", a: "", known: false, kana: [] as string[] };
function readInput(input: string) {
  if (last.input !== input) {
    const a = normalize(input);
    last = { input, a, known: !!a && isKnownWord(a), kana: a ? toKana(a) : [] };
  }
  return last;
}

/** 入力と意味の候補の近さ（0〜1）。level: 候補の使い方（alts を参照） */
export function similarity(input: string, alt: string, level: Level | boolean = 2): number {
  const lv: Level = level === true ? 2 : level === false ? 1 : level;
  const { a, known, kana } = readInput(input);
  if (!a || !alt) return 0;
  const base = lv === 2;
  let best = lv === 1 ? synScore(a, alt, known) : score(a, alt, lv > 0, base, known);
  // 漢字まじりで答えたときは、ひらがなに直した形でも比べる（気のどく・申しあげる・変換ミスなど）。
  // 読みの推測はずれることがあるので、完全一致・語幹一致・打ち間違いだけにする
  if (best < 1) for (const k of kana) best = Math.max(best, score(k, alt, false, base, known));
  return best;
}

/** 入力そのものを類義語に置き換えたもの（悲しい → つらい・切ない…）。意味の候補と完全一致・語幹一致で比べる */
const INPUT_CACHE = new Map<string, string[]>();
export function inputSynonyms(input: string): string[] {
  const a = normalize(input);
  const hit = INPUT_CACHE.get(a);
  if (hit) return hit;
  // 「命令」だけでも「命令する」と同じにみる
  const forms = /^[一-龠]{2,3}$/.test(a) ? [a, `${a}する`] : [a];
  const out = [...forms, ...toKana(a)].flatMap((x) => synonymsOf(x).whole);
  if (INPUT_CACHE.size > 500) INPUT_CACHE.clear();
  INPUT_CACHE.set(a, out);
  return out;
}

/* ---------- 書き方の揺れ ---------- */
/** 漢字でもかなでも書く言葉（呆れる程＝呆れるほど、女の元へ＝女のもとへ） */
const SPELL: [RegExp, string][] = [
  [/(?<=[るいただなの])(程度|程|くらい|ぐらい|位)(?=.)/g, "ほど"],
  [/(?<=の)(元|許|下)(?=[へにでを]|$)/g, "もと"],
  [/(?<=[のいるたな])所/g, "ところ"],
  [/(?<=[いるたな])事/g, "こと"],
  [/(?<=[いるたな])(物|者)/g, "もの"],
  [/(?<=[いるたなの])様(?=[なにだで]|$)/g, "よう"],
  [/(?<=[いるたなの])時/g, "とき"],
  [/の為/g, "のため"],
  [/余り(?=に|.*ない)/g, "あまり"],
  [/無い/g, "ない"],
  [/出来(?=[るなたて])/g, "でき"],
  [/(?<=[ぁ-ん])ちゃう$/g, "てしまう"],
];
/** 強めの言葉。付いていても意味は同じとみる（とてもひどい＝ひどい） */
const VERY = /^(とても|すごく|凄く|非常に|ひじょうに|大変|たいへん|かなり|本当に|ほんとうに|なんとなく|何となく)(?=.{2})/;
/** 「〜こと」「〜様子」など、意味を名詞の形で言い終えたもの（いやなこと＝いやだ、つらい様子＝つらい） */
const AS_NOUN = /(?<=.[いなるた])(という)?(こと|もの|様子|ようす|さま|感じ|かんじ|状態|じょうたい|気持ち|きもち)(だ|である|です)?$/;
/** くり返しの言葉（細々・こまごま）の「〜と」「〜とした」 */
const REDUP = /^(.*(?:々|(..)\2))(と|とした|として|とする|した|な|に)?$/;
/** 書き方や語尾をそろえた形。もとの形で当たらなかったときだけ使う */
function plainer(input: string): string[] {
  const out = new Set<string>();
  const a = normalize(input);
  let b = a;
  for (const [re, to] of SPELL) b = b.replace(re, to);
  out.add(b);
  b = b.replace(VERY, "");
  out.add(b);
  b = b.replace(AS_NOUN, "").replace(/(?<=.)(?<!よう)な$/, "だ");
  out.add(b);
  // 言いさし・名詞にした形（よくて・よさ → よい、変で → 変だ）
  if (/.くて?$/.test(b)) out.add(b.replace(/くて?$/, "い"));
  if (/.さ$/.test(b)) out.add(b.replace(/さ$/, "い")).add(b.replace(/さ$/, "だ"));
  if (/.[でに]$/.test(b) && !/(ところ|そこ|それ|これ)で$|よう[でに]$/.test(b)) out.add(b.replace(/[でに]$/, "だ"));
  const m = REDUP.exec(b);
  if (m) out.add(`${m[1]}している`).add(`${m[1]}としている`);
  out.delete(a);
  out.delete("");
  return [...out];
}

/** 意味 1 つに対する入力の近さ。そのままで当たらなければ、書き方や語尾をそろえて比べる */
export const meanScore = (input: string, mean: string) => {
  let best = rawScore(input, mean);
  if (best >= THRESHOLD) return best;
  for (const x of plainer(input)) best = Math.max(best, Math.min(rawScore(x, mean), 0.9));
  // 「（下に打消を伴って）まったく」は、「まったく〜ない」と打ってもよい
  if (/打消/.test(mean) && /.ない$/.test(normalize(input))) best = Math.max(best, Math.min(rawScore(normalize(input).replace(/し?ない$/, ""), mean), 0.9));
  return best;
};

/** 意味 1 つに対する入力の近さ（言い換えのうち最も近いもの） */
const rawScore = (input: string, mean: string) => {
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

/* ---------- 疑問の言葉 ---------- */
/**
 * 「どうして」「どのように」「どうにかして」「どうしようか」は字が似ているので、文字の近さで比べると
 * 別の意味に当たってしまう。そこで、疑問の言葉は種類が合うときだけ当たりにする
 */
type Ask = "理由" | "方法" | "様子" | "種類" | "処置" | "程度" | "推量" | "願望" | "強い" | "場所" | "人" | "物" | "選択";
/** 長い言葉から先に探す */
const ASKS: [RegExp, Ask[]][] = [
  [/どうしようもない|どうしようもなく|どうにもならない/g, ["処置"]],
  [/どうしても/g, ["強い"]],
  [/どうにかして|どうにか|(何|なん)とかして|(何|なん)とか|(何|なん)としても|(何|なん)としてでも/g, ["願望"]],
  [/どう(し|やっ)たら(よい|いい)?(だろう)?か?|どうすれば(よい|いい)?(だろう)?か?|どうしよう(か|と)?|どうする(か|の)?/g, ["処置"]],
  [/どうして|なぜ|何故|なにゆえ|(何|なん)で(?!も|き|あ)|どういうわけで/g, ["理由"]],
  [/どんなにか?/g, ["推量"]],
  [/どれほど|どれだけ/g, ["程度", "推量"]],
  [/どれくらい|どれぐらい|どのくらい|どのぐらい|いくら(?!か|で)/g, ["程度"]],
  [/どのようにして|どんな(ふう|風)にして|どうやって|いかにして/g, ["方法"]],
  [/どのように|どんな(ふう|風)に/g, ["方法", "様子"]],
  [/(どのような|どんな)(?=か|$)/g, ["種類", "様子"]],
  [/どのような|どんな(?!ふう|風)|どういう|どういった|(何|なん)という(?!こと|わけ|ほど)/g, ["種類"]],
  [/どのよう|どんな(ふう|風)/g, ["様子"]],
  [/^どうか$/g, ["様子", "願望"]],
  [/(?<!か)どう$/g, ["様子", "方法"]],
  [/(?<!か)どう(である|だ|なの)?(ろう)?か?$/g, ["様子"]],
  [/どこ(に|で|へ|から)?/g, ["場所"]],
  [/^(誰|だれ)(が|を|に|か)?/g, ["人"]],
  [/^(何|なに)(を|が)/g, ["物"]],
  [/どちら|どっち/g, ["選択"]],
];
/** 答えの種類 → 当たってよい意味の種類（同じ種類のほかに） */
const NEAR: Partial<Record<Ask, Ask[]>> = { 強い: ["願望"] };
/** 疑問の言葉のほかに、そろっていないと別の意味になる言葉 */
const KEYS: [RegExp, RegExp][] = [
  [/でき/, /でき|出来|られ|れる|可能/],
  [/必要/, /必要|べき|なければ/],
  [/てよい/, /よい|いい|良い/],
  [/ただ|だけ/, /ただ|だけ|のみ/],
  [/このように/, /このように|こんなに|こう/],
  [/意味/, /意味|いみ/],
];
/** 疑問・反語の文の骨組みだけの言葉 */
const FRAME = /であろう|だろう|でしょう|である|しよう|する|した|いる|ある|なの|です|だ|の|か|は|を/g;
/** 反語を、打ち消しだけで答えたもの（〜ない・〜しない・決して〜ない・〜はずがない） */
const JUST_NO = /^(決して|絶対に?)?(する|できる|である|そんな)?(こと|はず|わけ|もの)?(は|が|など|なんて)?(でき|し|い|では|じゃ)?ない(だろう|です|よ)?$/;
/** 打ち消しの問い（どうして〜しないのか） */
const NEG_ASK = /ない(の|ん|か|だろう|でしょう)|ぬのか/;

type AskInfo = { asks: Ask[]; rest: string };
/** 疑問の言葉の種類と、それを除いた残り */
function readAsks(text: string): AskInfo {
  const asks = new Set<Ask>();
  let rest = normalize(text);
  for (const [re, kinds] of ASKS)
    rest = rest.replace(re, () => {
      kinds.forEach((k) => asks.add(k));
      return "";
    });
  return { asks: [...asks], rest };
}
const bare = (rest: string) => !rest.replace(/ない$/, "").replace(FRAME, "");

type MeanAsk = { asks: Ask[]; kind: "" | "疑問" | "反語" | "両方"; neg: boolean; keys: RegExp[]; core: string; simple: boolean; named: boolean };
const MEAN_ASK = new Map<string, MeanAsk>();
/** 意味が、どんな疑問・反語なのか。simple：疑問の言葉のほかに中身がない、named：「反語」とだけ答えてもよい */
function meanAsk(mean: string): MeanAsk {
  const hit = MEAN_ASK.get(mean);
  if (hit) return hit;
  const h = isHango(mean);
  const core = h ? hangoCore(mean) : mean;
  // 読み方の説明（「いづクンゾ」と読む）や見出しは除いて見る
  const text = core.replace(/「[^」]*」|\[[^\]]*\]|《[^》]*》|〈[^〉]*〉|（[^（）]*(反語|疑問)[^（）]*）/g, "");
  const asks = new Set<Ask>();
  // 「どうしようもない」は、反語でなければただの言い方（しかたがない）
  const parts = (h ? text : text.replace(/どうしようも(ない|なく)|どうにもならない/g, "")).split(/[・／（）、]/).filter((x) => normalize(x));
  const read = parts.map(readAsks);
  read.forEach((r) => r.asks.forEach((k) => asks.add(k)));
  const question = [...asks].some((k) => k !== "願望" && k !== "強い" && k !== "推量");
  const kind = h ? "反語" : /反語/.test(mean) ? "両方" : question || /疑問/.test(mean) || /^[〜…]*(なの)?(だろう)?か$/.test(text) ? "疑問" : "";
  const keys = kind ? KEYS.filter(([a]) => a.test(text)) : [];
  // 疑問の言葉と骨組みのほかに中身がない言い方が、1つでもあるか
  const plainAsk = (r: AskInfo) => bare(keys.reduce((t, [a]) => t.replace(new RegExp(a.source, "g"), ""), r.rest).replace(NEG_ASK, ""));
  const simple = read.some((r) => r.asks.length > 0 && plainAsk(r)) || read.every(plainAsk);
  const neg = !!kind && NEG_ASK.test(text);
  const info: MeanAsk = { asks: [...asks], kind, neg, keys: keys.map(([, b]) => b), core, simple, named: /反語/.test(mean) || (simple && !keys.length && !neg) };
  MEAN_ASK.set(mean, info);
  return info;
}

type Said = AskInfo & { hango: "" | "ことば" | "ない"; gimon: boolean; core: string; full: string; neg: boolean; frame: boolean };
/** 打った答えを、疑問か反語かの印（「反語」「いや〜ない」「疑問」）と、中身に分ける */
function readSaid(piece: string): Said {
  const label = /[のでを（(〈《【\[\s:：]*(反語|はんご|疑問|ぎもん)[)）〉》】\]\s:：]*/g;
  const said = piece.match(label)?.join("") ?? "";
  const cut = piece.replace(/[、,，\s]*いや(?!だ|な|に).*$/, "");
  const core = normalize(cut.replace(label, ""));
  const { asks, rest } = readAsks(core);
  const word = /反語|はんご/.test(said) || (cut !== piece && (/いや.*(ない|ず|ぬ|いけない)/.test(normalize(piece)) || (asks.length > 0 && /いや[〜…]*$/.test(piece))));
  return {
    asks,
    rest,
    core,
    full: normalize(piece),
    hango: word ? "ことば" : asks.length > 0 && /な(い|く)$/.test(core) ? "ない" : "",
    gimon: /疑問|ぎもん/.test(said),
    neg: NEG_ASK.test(core),
    frame: bare(rest),
  };
}

/** 答えのかけらと意味の近さ。疑問・反語の意味は、疑問の言葉の種類と、疑問か反語かが合うときだけ点を付ける */
function askScore(piece: string, mean: string, q: Said, pair: boolean): number {
  const m = meanAsk(mean);
  if (!m.kind && !m.asks.length) return meanScore(piece, mean);
  if (q.gimon && !q.core) return m.kind === "反語" ? 0 : meanScore(piece, mean);
  if (q.hango && !q.gimon) {
    const no = q.hango === "ない" && m.neg;
    if (!no && m.kind !== "反語" && m.kind !== "両方") return 0;
  } else if (m.kind === "反語") {
    if (q.gimon) return 0;
    // 疑問と反語の両方がある語では、反語とわかる形だけを反語とする
    if (pair && (q.asks.length || q.frame)) return 0;
  }
  // 「反語」「いや〜ない」とだけ答えたとき
  if (q.hango === "ことば" && !q.asks.length && q.frame) return m.named ? 0.9 : 0;
  if (!q.asks.length) {
    // 「だろうか」「〜ない」だけでは、どの疑問かわからない
    if (q.frame && m.asks.length) return 0;
    return q.core ? Math.max(meanScore(piece, mean), meanScore(q.core, m.core)) : 0;
  }
  if (!m.asks.length) return q.hango === "ことば" && m.named ? 0.9 : 0;
  const near = (a: Ask) => m.asks.includes(a) || (NEAR[a] ?? []).some((b) => m.asks.includes(b)) || (q.hango === "ことば" && a === "方法" && m.asks.includes("理由"));
  if (!q.asks.some(near)) return 0;
  if (m.keys.some((k) => !k.test(q.full))) return 0;
  if (q.hango !== "ない" && q.neg !== m.neg) return 0;
  const v = Math.max(meanScore(piece, mean), meanScore(q.core, m.core));
  // 疑問の言葉と骨組みだけ（どうして〜か）なら、種類が合えば当たり。「どちらが」「どちらを」は助詞も見る
  const same = m.simple && (q.frame || m.keys.length > 0 || m.neg) && !q.asks.includes("選択");
  return same ? Math.max(v, 0.96) : v;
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
 * その語にだけ認める言い換え：意味の欄の全体 → 意味 → それと同じとみる意味。
 * 類義語の表に入れると、同じ訳語をもつほかの語（嘆く＝かこつ など）まで正解になってしまうときに使う
 */
const ONLY: Record<string, Record<string, string>> = {
  // 古文単語315 わぶ
  "困る|嘆く|〜しかねる": { 嘆く: "つらいと思う" },
  // 古文単語400 いつしか
  "早く|いつの間にか": { 早く: "早く〜したい" },
};

/**
 * 答えを判定する。answered: もう答えた意味の番号（よく似た意味が 2 つある単語でも、2 つ目に当たるように除いて探す）
 * - fresh: 新しく当たった意味の番号
 * - already: 答え済みの意味にだけ当たったかけらがある
 * - wrong: どの意味にも当たらなかったかけら
 *
 * - half: 反語の意味と疑問の言葉は合っているが、打ち消し（〜ない）まで答えていない（まちがいには数えない）
 *
 * 疑問と反語の両方がある語では、「どうして」は疑問。反語は、打ち消しまで答えたら当てる
 * （「どうして〜か、いや〜ない」「どうして〜ない」「いや〜ない」「〜ない」「〜はずがない」。「反語」と書いてもよい）。
 * 「どうして」と「どのように」のように、疑問の言葉の種類がちがうものは当たりにしない（askScore）
 */
export function judgeAnswer(
  input: string,
  means: string[],
  answered: ReadonlySet<number> = new Set(),
  threshold = THRESHOLD,
): { fresh: number[]; already: boolean; wrong: string[]; half: boolean } {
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
  const only = ONLY[means.join("|")];
  const kinds = means.map((m) => meanAsk(m).kind);
  const some = kinds.some((k) => k);
  const pair = kinds.includes("反語") && kinds.includes("疑問");

  const pick = (s: string, taken: ReadonlySet<number>): number => {
    const q = readSaid(s);
    const sc = (m: string) => Math.max(askScore(s, m, q, pair), only?.[m] ? askScore(s, only[m], q, pair) : 0);
    let i = best(sc, (k) => !taken.has(k));
    // 「〜ない」「〜はずがない」だけでも、打ち消しの気持ちがわかっているので、反語とする
    if (i < 0 && pair && !q.asks.length && JUST_NO.test(q.full)) i = kinds.findIndex((x, k) => x === "反語" && !taken.has(k) && meanAsk(means[k]).named);
    if (i < 0 || !some || !taken.size) return i;
    // もう答えた疑問の意味をもう一度打っただけなら、ほかの意味とはみなさない
    const j = best(sc, () => true);
    return taken.has(j) && sc(means[j]) > sc(means[i]) ? -1 : i;
  };

  const pieces: string[] = [];
  // 区切りも残しておく（「反語 どうして」「反語、どうして〜か」のように、印と言葉を分けただけなら1つの答えとみる）
  const label = /^[（(〈《【]?(反語|はんご|疑問|ぎもん)[)）〉》】]?$/;
  const bits = input.split(/([、,，\s・／/]+)/);
  let sep = "";
  bits.forEach((p, k) => {
    if (k % 2) return void (sep = p);
    if (!normalize(p)) return;
    const last = pieces.length - 1;
    // 「どうして〜か、いや〜ない」は、「いや」の前で切らない（「いや、どうしようもない」も）
    const no = /^いや(?!だ|な|に)/.test(p) || /いや$/.test(pieces[last] ?? "");
    const { asks, rest } = readAsks(p);
    const blank = /^\s+$/.test(sep);
    // 「どうして、反語、どうにかして」のように並べたときは、印だけで1つの答え
    const head = label.test(pieces[last] ?? "") && (blank || last === 0) && asks.some((k) => k === "理由" || k === "方法" || k === "処置");
    const tail = blank && (label.test(p) || (!asks.length && bare(rest)));
    if (some && last >= 0 && (no || head || tail)) pieces[last] += (no ? "、" : "") + p;
    else pieces.push(p);
  });
  // 「AでさえBだ、ましてCはなおさらだ」のような漢文の句形は、「、」で切らずに1つの答えとみる
  const whole = pieces.length > 1 && /[a-c]/.test(normalize(input)) && pick(input, new Set()) >= 0;
  const got = new Set<number>(answered);
  const fresh: number[] = [];
  const wrong: string[] = [];
  let already = false;
  let half = false;
  /** 反語の意味に、打ち消しだけが足りない答えか */
  const nearly = (p: string) => {
    const q = readSaid(p);
    return pair && q.asks.length > 0 && !q.gimon && means.some((m, k) => kinds[k] === "反語" && !got.has(k) && askScore(p, m, q, false) >= threshold - 1e-9);
  };
  for (const p of whole || (pieces.length < 2 && !some) ? [input] : pieces) {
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
      if (nearly(p) && (j < 0 || answered.has(j))) half = true;
      else if (j < 0) wrong.push(p.trim());
      else if (answered.has(j)) already = true;
    }
  }
  return { fresh, already, wrong, half };
}

/** 今は使わないか、今とは意味のちがう見出し（形や品詞からわからないもの） */
const OLD_WORDS = new Set(
  "ひねもす よもすがら 夜もすがら 日一日 わざと 態と くどく 口説く すき 好き ときめく ほだし 絆 男手 女手 託言 そこ そなた しかり いかで 如何で れいの こころばへ 心延へ 心ばへ ゆめ ゆめゆめ まうけのきみ まうけの君 海内 寡人 社稷 布衣 丈夫 百姓 潜く".split(" "),
);
/**
 * 見出しの語をそのまま書いただけで、今の言葉としては通じない答えか（「ひねもす」に「ひねもす」）。正解にもまちがいにもしない。
 * 「装束」「契り」「終日」のように今も同じ意味で使う語と、訳がその語と同じとき（「罪」に「つみ」）は、ふつうに判定する
 */
export function echoes(input: string, w: { word: string; kanji: string; pos: string; means: string[] }): boolean {
  // 「くもゐ」は「くもい」と打つので、同じとみる
  const flat = (x: string) => normalize(x).replace(/ゐ/g, "い").replace(/ゑ/g, "え");
  const n = flat(input);
  const forms = [w.word, w.kanji].flatMap((x) => [x, ...x.split(/[・、／]/)]).map(flat);
  if (!n || !forms.includes(n)) return false;
  // 昔だけの形：昔のかなづかい・「〜ふ」、形容詞・形容動詞の終止形、二段・変格の動詞、「さ・さて」のような見出し全体
  const old = /[ゐゑ]|.[はひふへほ]/.test(normalize(input).replace(/[^ぁ-ん]+/g, "字")) || OLD_WORDS.has(input.trim()) || w.word.includes("・") || (/^形/.test(w.pos) && /[しり]$/.test(n)) || (/下二|上二|ナ変|ラ変/.test(w.pos) && !/四/.test(w.pos) && n !== "詠む") || /[〜〔]/.test(w.word);
  if (!old && !(/[ゐゑ]/.test(w.word) && !KANJI.test(n))) return false;
  return !w.means.some((m) => {
    const own = [...alts(m)].filter(([, lv]) => lv === 2).map(([a]) => a);
    // かなだけの訳（だれ・ひま）は、漢字で書いたものと同じことが多い
    return own.some((a) => a.includes(n) || (KANJI.test(n) && !KANJI.test(a) && literalAlternatives(m).includes(a) && a.length <= 4));
  });
}

/** 調べる用：候補とその使い方 */
export const alternativeLevels = (mean: string) => [...alts(mean)];
