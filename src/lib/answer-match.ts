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
 * - [尊・本][謙・補] などの敬語の意味は、敬語の形で答えたときだけ正解（お仕えする ≠ 仕える）。判定は politeFor
 * - 「〜ない」「〜ず」の有無が違うものは、似ていても別の意味とする
 * - 最後は文字の並びの近さ（最長共通部分列の割合）で判定する
 */
import { MEAN_YOMI_RAW } from "./mean-yomi-raw";
import { SYNONYMS_RAW } from "./synonyms-raw";

/** 正解とみなす近さ */
export const THRESHOLD = 0.6;

const kata2hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** ひらがなと漢字だけなら、そろえても変わらない（表の言葉はほとんどがこれ） */
const PLAIN = /^[ぁ-ゖ一-鿿々]*$/;
export const normalize = (s: string) =>
  PLAIN.test(s)
    ? s
    : kata2hira(s.normalize("NFKC"))
        // 記号・空白・「〜」と、意味の中の伏せ字プレースホルダ（○○する＝動詞の代用、○○なさる など）を無視する
        .replace(/[\s〜~ー－―…・、。，．,.!?！？「」『』"'（）()［］\[\]《》〈〉【】:：;；○〇◯◎△▲▽▼□■◇◆]/g, "")
        .toLowerCase();

/** 活用語尾・よくある助動詞を落とした「語幹」 */
const ENDINGS = new Set("なかった ません ました ている ていた った って んだ んで いた いて した して ます ない たい そう だった である です だ な に の た て る う く ぐ す つ ぬ ぶ む い か け き".split(" "));
/** 語尾のうち、いちばん長く当てはまるものを落とす */
function cutEnding(s: string): string {
  for (let l = Math.min(4, s.length); l > 0; l--) if (ENDINGS.has(s.slice(-l))) return s.slice(0, -l);
  return s;
}
export function stem(s: string): string {
  const t = cutEnding(s);
  // 1 文字になるときは、漢字 1 字（泣く／泣いた → 泣）だけ残す
  return t.length >= 2 || /^[一-鿿々]$/.test(t) ? t : s;
}

/* ---------- 読み（ひらがなで答えても正解にする） ---------- */
// 下の表（読み・漢字の読み・類義語）は大きいので、ファイルを読み込んだときではなく、初めて使うとき
// （または warmAnswerTables で手が空いたとき）に作る。読み込みと同時に作ると、タイムアタックを開いた瞬間に画面が止まる
const YOMI = new Map<string, string[]>();
let yomiReady = false;
let yomiLeft: Iterator<void> | null = null;
/** 途中まで作ったところで止まれる作り方。until（performance.now の時刻）までに終わらなければ false を返し、次に呼ぶと続きから作る */
function drain(it: Iterator<void>, until: number): boolean {
  while (!it.next().done) if (performance.now() > until) return false;
  return true;
}
function ensureYomi(until = Infinity): boolean {
  if (yomiReady) return true;
  if (!drain((yomiLeft ??= buildYomi()), until)) return false;
  yomiLeft = null;
  return (yomiReady = true);
}
function* buildYomi(): Generator<void> {
  let i = 0;
  for (const line of MEAN_YOMI_RAW.trim().split("\n")) {
    const [k, ...rs] = line.split("|");
    YOMI.set(k, rs.map(normalize));
    if (i++ % 100 === 0) yield;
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
/** 送りがなを手がかりに、読み r を runs に分ける（漢字の並びには、できるだけ短い読みから当てる）。返すのは、漢字の並びの読み */
function split(runs: string[], r: string, i = 0, at = 0): string[] | null {
  if (i === runs.length) return at === r.length ? [] : null;
  const x = runs[i];
  if (!KANJI.test(x)) return r.startsWith(x, at) ? split(runs, r, i + 1, at + x.length) : null;
  if (i === runs.length - 1) return at < r.length ? [r.slice(at)] : null;
  for (let e = at + 1; e < r.length; e++) {
    const rest = split(runs, r, i + 1, e);
    if (rest) return [r.slice(at, e), ...rest];
  }
  return null;
}
function learn(runs: string[], r: string) {
  const m = split(runs, r);
  if (!m) return;
  let g = 0;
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
    const runs = KANJI.test(x.value[0]) ? x.value[0].match(KANJI_RUNS) : null;
    if (runs) for (const r of x.value[1]) learn(runs, r);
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
const NEG = { test: (s: string) => (s.includes("な") || s.includes("ず") || s.includes("せん")) && NEG_RE.test(s) && (/くな(い|く|かった)|ず|ません/.test(s) || s.length >= 5) };

/** 語尾の「だ・です・である」を落とす（かわいそう＝かわいそうだ） */
const uncopula = (s: string) => (s.endsWith("である") ? s.slice(0, -3) : s.endsWith("です") ? s.slice(0, -2) : s.endsWith("だ") ? s.slice(0, -1) : s);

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

/** 漢文の句形の、比べる相手（Cほど・Cより・Cがいちばん の C） */
const RIVAL = /([a-c])(?:ほど|より|が(?:一番|いちばん))/;

/**
 * 1つの言葉について、比べるときに使う形（語幹・漢字・打ち消しなど）。同じ言葉を何十回も比べるので、一度求めたら覚えておく。
 * すぐに当たり・はずれが決まることが多いので、後半の物は初めて使うときに求める
 */
class Form {
  /** 語尾の「だ・です・である」を除いた形 */
  readonly cop: string;
  readonly neg: boolean;
  readonly stem: string;
  /** 語幹のあと */
  readonly rest: string;
  private _bare?: string;
  private _kanji?: string;
  private _marks?: [number, number, number, string, string];
  constructor(readonly s: string) {
    this.cop = uncopula(s);
    this.neg = NEG.test(s);
    this.stem = stem(s);
    this.rest = s.slice(this.stem.length);
  }
  /** 語幹から助詞を除いた形 */
  get bare() {
    return (this._bare ??= this.stem.replace(PARTICLE, ""));
  }
  get kanji() {
    return (this._kanji ??= kanjiOf(this.s));
  }
  /** [OPPOSITES の左だけを含む組, 右だけを含む組, TURNS に当てはまる物, A・B・C の並び, 比べる相手（Cほど・Cより・Cがいちばん の C）]。数は2進数の印 */
  get marks() {
    if (this._marks) return this._marks;
    let left = 0;
    let right = 0;
    let turns = 0;
    OPPOSITES.forEach(([x, y], i) => {
      const l = x.test(this.s);
      const r = y.test(this.s);
      if (l && !r) left |= 1 << i;
      if (r && !l) right |= 1 << i;
    });
    TURNS.forEach((re, i) => {
      if (re.test(this.s)) turns |= 1 << i;
    });
    return (this._marks = [left, right, turns, this.s.replace(/[^a-c]/g, ""), RIVAL.exec(this.s)?.[1] ?? ""]);
  }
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
let synsLeft: Iterator<void> | null = null;
/** 類義語の語幹。「ない」は落とさない（心配がない → 心配、はっきりしない → はっきり と取りちがえないように） */
const synStem = (m: string) => (NEG.test(m) || m.endsWith("ない") ? m : stem(m));
/** 語幹のあとの形が同じ種類か。名詞など（連れ・ころ・今すぐ）と、活用する語（連れる・ころす・います）は別の語 */
const NOMINAL = /^(だ|です|である|な|に|の|)$/;
const sameKind = (x: string, y: string) => x === y || NOMINAL.test(x) === NOMINAL.test(y);
function ensureSyns(until = Infinity): boolean {
  if (synsReady) return true;
  ensureYomi();
  if (!drain((synsLeft ??= buildSyns()), until)) return false;
  synsLeft = null;
  return (synsReady = true);
}
function* buildSyns(): Generator<void> {
  // 長い語から先に探すので、語幹の長さごとに分けておく
  const byLen: Syn[][] = [];
  for (const line of SYNONYMS_RAW.trim().split("\n")) {
    const set = new Set<string>();
    for (const x of line.split(/\s+/)) {
      const m = normalize(x);
      if (m) set.add(m);
      for (const y of readingsOf(m)) if (y) set.add(y);
    }
    const words = [...set];
    const stems = words.map(synStem);
    const members = [...new Set(stems)];
    if (members.length < 2) continue;
    const g = GROUPS.push(members) - 1;
    GROUP_WORDS.push(words);
    words.forEach((w, i) => (byLen[stems[i].length] ??= []).push({ stem: stems[i], group: g, word: w }));
    if (g % 8 === 0) yield;
  }
  for (let l = byLen.length - 1; l >= 0; l--)
    for (const x of byLen[l] ?? []) {
      const i = SYNS.push(x) - 1;
      const at = BY_STEM.get(x.stem);
      if (at) at.push(i);
      else BY_STEM.set(x.stem, [i]);
      if (i % 200 === 0) yield;
    }
}

/** 単語帳の意味（とその読み）か類義語の表に、1つの語として載っている言葉 */
const KNOWN = new Set<string>();
let knownReady = false;
let knownLeft: Iterator<void> | null = null;
function ensureKnown(until = Infinity): boolean {
  if (knownReady) return true;
  ensureSyns();
  if (!drain((knownLeft ??= buildKnown()), until)) return false;
  knownLeft = null;
  return (knownReady = true);
}
function* buildKnown(): Generator<void> {
  for (const [k, rs] of YOMI) {
    KNOWN.add(k);
    for (const x of rs) KNOWN.add(x);
  }
  yield;
  for (const ws of GROUP_WORDS) for (const x of ws) KNOWN.add(x);
  yield;
  // 活用した形・「だ」を付けた形も同じ語とみる
  let i = 0;
  for (const x of [...KNOWN]) {
    KNOWN.add(uncopula(x)).add(knownStem(x));
    if (i++ % 200 === 0) yield;
  }
}
function isKnownWord(a: string): boolean {
  ensureKnown();
  return KNOWN.has(a) || KNOWN.has(uncopula(a)) || KNOWN.has(knownStem(a));
}
/** 語幹（短い語幹は別の語と重なるので、そのまま使わない） */
const knownStem = (x: string) => {
  const s = stem(x);
  return s.length >= 3 || KANJI.test(s) ? `${s}#` : x;
};

/** 答えの判定に使う表を、画面が止まらないよう少しずつ先に作っておく（画面が出たあとに呼ぶ）。全部できたら done を呼ぶ。返すのは、やめる関数 */
export function warmAnswerTables(done?: () => void): () => void {
  let t: ReturnType<typeof setTimeout>;
  // 最後に1度だけ判定も動かしておく（はじめての答えだけ、準備で待たせないように）
  const rehearse = () => (judgeAnswer("気の毒だ、どうして", ["[補]かわいい・いとしい", "どうして〜か（疑問）"]), true);
  const steps = [ensureYomi, ensureKread, ensureSyns, ensureKnown, rehearse];
  const step = () => {
    if (steps[0](performance.now() + 6)) steps.shift();
    if (steps.length) t = setTimeout(step, 12);
    else done?.();
  };
  t = setTimeout(step, 0);
  return () => clearTimeout(t);
}

/**
 * その語の意味を、すぐ比べられる形にしておく（語が出たときに呼ぶ。答えた瞬間に作ると、判定が出るまで待たせる）。
 * 表がまだなら、できるまで待つ。返すのは、やめる関数
 */
export function prepareMeans(means: string[], wait = 300): () => void {
  let k = 0;
  const step = () => {
    if (knownReady && k < means.length) for (const [f, lv] of altForms(means[k++])) if (lv) void (f.bare, f.kanji, f.marks);
    if (k < means.length) t = setTimeout(step, knownReady ? 12 : wait);
  };
  let t = setTimeout(step, wait);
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
/** alts を、比べる形にしたもの */
const FORMS = new Map<string, [Form, Level][]>();
function altForms(mean: string): [Form, Level][] {
  let list = FORMS.get(mean);
  if (!list) FORMS.set(mean, (list = [...alts(mean)].map(([a, lv]) => [new Form(a), lv])));
  return list;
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
/** A・B・C の順が入れかわっているか（「CにBされる」のように省いただけなら、入れかわりとはみなさない） */
const swapped = (x: string, y: string) => x !== y && x.length > 0 && y.length > 0 && lcs(x, y) < Math.min(x.length, y.length);
const PARTICLE = /[をがのはも]/g;
const COPULA_REST = /^(だ|です|である|な|に|)$/;
function score(a: Form, alt: Form, fuzzy: boolean, typo: boolean, known = false): number {
  if (a.cop === alt.cop) return 1;
  if (a.neg !== alt.neg) return 0;
  const sa = a.stem;
  const sb = alt.stem;
  // 語幹が同じ（おっしゃる／おっしゃった）。かな 2 文字の語幹は 3 文字めも同じときだけ（ようす／ようい は別）
  // 「心配がない」と「心配だ」、「例」と「例の（さっきの）」は別の意味
  if (sa === sb) {
    if (a.s.endsWith("ない") !== alt.s.endsWith("ない") || (sa.length === 1 && a.s.endsWith("の") !== alt.s.endsWith("の"))) return 0;
    return (sa.length >= 3 && (KANJI.test(sa) || sameKind(a.rest, alt.rest))) ||
      /[一-鿿々]/.test(sa) ||
      a.rest[0] === alt.rest[0] ||
      (COPULA_REST.test(a.rest) && COPULA_REST.test(alt.rest))
      ? 0.98
      : 0;
  }
  // 助詞があるかないかだけのちがい（仏道修行する＝仏道修行をする）
  if (a.bare.length >= 3 && a.bare === alt.bare && KANJI.test(a.bare)) return 0.95;
  // ここから先は、文字の並びや打ち間違いで比べるときだけ
  if (!fuzzy && (!typo || known)) return 0;
  const [la, ra, ta, xa, va] = a.marks;
  const [lb, rb, tb, xb, vb] = alt.marks;
  // 漢文の句形は、A・B・C の順が入れかわると別の意味
  if ((la & rb) | (ra & lb) || swapped(xa, xb)) return 0;
  // 「AほどBな…」と「CほどBな…」は、比べる相手が逆
  if (va && vb && va !== vb) return 0;
  const ka = a.kanji;
  const kb = alt.kanji;
  // 打ち間違い（4 文字以上なら 1 文字、7 文字以上なら 2 文字まで）。漢字がちがえば別の語（説明する ≠ 説得する）
  if (typo && !known && ka === kb) {
    const allow = allowedTypos(Math.min(a.s.length, alt.s.length));
    if (allow && typos(a.s, alt.s, allow) <= allow) return 0.9;
  }
  if (!fuzzy || ta !== tb) return 0;
  // 語尾（「しい」「する」など）が同じなだけで似ているとみなさないよう、語幹どうしで比べる
  const [short, long] = sa.length <= sb.length ? [sa, sb] : [sb, sa];
  // 片方がもう片方を丸ごと含む（言葉を足した・省いた）。かな 2 文字は別の語の一部のことが多い
  if (long.includes(short) && (short.length >= 3 || KANJI.test(short))) return ratio(sa, sb);
  // 漢文の句形のような長い言い回しは、かなり近ければ認める
  const same = short.length >= 8 && ka === kb;
  // それ以外は、別の語として知っている言葉（かたい ≠ かわいい）や、漢字がちがうものは認めない
  if (known && !same) return 0;
  const plain = !ka || !kb;
  if (!same && !plain && ![...ka].every((c) => kb.includes(c)) && ![...kb].every((c) => ka.includes(c))) return 0;
  const v = ratio(sa, sb);
  if (same && v >= 0.8) return v;
  return known || (plain && v < 0.8) ? 0 : v;
}
/** 類義語での言い換えとの近さ。文字の並びが少し似ているだけでは認めない */
function synScore(a: Form, alt: Form, known: boolean): number {
  // 「BよりAのほうがいい」を、文字のない言い換え「〜より〜のほうがいい」で当たりにしない（逆かどうかがわからない）
  if (a.marks[4] && !alt.marks[4] && /より|ほど/.test(alt.s)) return 0;
  const v = score(a, alt, true, false, known);
  if (v >= 0.98) return v;
  // 文字の並びの近さで認めるのは、4 文字以上の語でかなり近いときだけ（まさか ≠ たまさか）
  // 打ち間違い（0.9）より下にする
  return v >= 0.8 && Math.min(a.stem.length, alt.stem.length) >= 4 ? Math.min(v, 0.85) : 0;
}

/** 入力をそろえた形・知っている語か・ひらがなの形。同じ入力を何十もの候補と続けて比べるので、1つ前の分を覚えておく */
type Input = { input: string; a: Form; known: boolean; kana: Form[] };
let last: Input | null = null;
function readInput(input: string): Input {
  if (last?.input !== input) {
    const a = normalize(input);
    last = { input, a: new Form(a), known: !!a && isKnownWord(a), kana: a ? toKana(a).map((x) => new Form(x)) : [] };
  }
  return last;
}

/** 入力と意味の候補の近さ（0〜1）。level: 候補の使い方（alts を参照） */
export const similarity = (input: string, alt: string, level: Level | boolean = 2): number => near(readInput(input), new Form(alt), level === true ? 2 : level === false ? 1 : level);
function near({ a, known, kana }: Input, alt: Form, lv: Level): number {
  if (!a.s || !alt.s) return 0;
  const base = lv === 2;
  let best = lv === 1 ? synScore(a, alt, known) : score(a, alt, lv > 0, base, known);
  // 漢字まじりで答えたときは、ひらがなに直した形でも比べる（気のどく・申しあげる・変換ミスなど）。
  // 読みの推測はずれることがあるので、完全一致・語幹一致・打ち間違いだけにする
  if (best < 1) for (const k of kana) best = Math.max(best, score(k, alt, false, base, known));
  return best;
}

/** 入力そのものを類義語に置き換えたもの（悲しい → つらい・切ない…）。意味の候補と完全一致・語幹一致で比べる */
const INPUT_CACHE = new Map<string, Form[]>();
export const inputSynonyms = (input: string): string[] => inputForms(input).map((x) => x.s);
function inputForms(input: string): Form[] {
  const a = normalize(input);
  const hit = INPUT_CACHE.get(a);
  if (hit) return hit;
  // 「命令」だけでも「命令する」と同じにみる
  const forms = /^[一-龠]{2,3}$/.test(a) ? [a, `${a}する`] : [a];
  const out = [...new Set([...forms, ...toKana(a)].flatMap((x) => synonymsOf(x).whole))].map((x) => new Form(x));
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
export const meanScore = (input: string, mean: string): number => {
  // 1回の判定で、同じ組を何度も比べる（まちがいのときは特に）
  const key = `${input}\n${mean}`;
  let v = SCORES.get(key);
  if (v === undefined) {
    if (SCORES.size > 1000) SCORES.clear();
    SCORES.set(key, (v = freshScore(input, mean)));
  }
  return v;
};
const SCORES = new Map<string, number>();
const freshScore = (input: string, mean: string) => {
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
  const said = readInput(input);
  const list = altForms(mean);
  for (const [alt, lv] of list) {
    // 単語帳の言い換えとの一致を、類義語での一致より上にする（同じ点なら前の意味が選ばれるため）
    const v = near(said, alt, lv);
    best = Math.max(best, lv === 2 ? v : Math.min(v, 0.95));
    if (best >= 1) return best;
  }
  if (best >= THRESHOLD) return best;
  // 答えを類義語に言い換えると、意味の候補と同じになる（少し低めの点にする）
  const mine = inputForms(input);
  if (!mine.length) return best;
  // 単語帳の言い換えとだけ比べる（類義語どうしをさらにたどると、意味が離れていく）
  for (const [alt, lv] of list) if (lv === 2) for (const x of mine) best = Math.max(best, Math.min(score(x, alt, false, false), 0.85));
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
/** 補助動詞の意味か */
const isAid = (m: string) => /^\[[^\]]*・補\]/.test(m);
/** 補助動詞の「〜て」は付いていてもいなくても同じ言葉とみる（いらっしゃる・〜ていらっしゃる） */
const plain = (a: string) => a.replace(/^て(?=.{3})/, "");
/**
 * 意味 a を言い当てた答えが、b も同じ言葉で言い当てているか
 * （「あり」の尊敬語と「行く」の尊敬語の「いらっしゃる」など。打つ言葉では区別できないので、1回でまとめて正解にする）。
 * 本動詞と補助動詞は別の意味なので、まとめない
 */
function sameWord(input: string, a: string, b: string): boolean {
  if (!VERB_TAG.test(a) || !VERB_TAG.test(b) || isAid(a) !== isAid(b)) return false;
  const la = literalAlternatives(a);
  const lb = new Set(literalAlternatives(b).map(plain));
  const hit = la.filter((x) => Math.max(similarity(input, x), ...readingsOf(x).map((r) => similarity(input, r))) >= 0.9);
  return hit.length ? hit.some((x) => lb.has(plain(x))) : la.every((x) => lb.has(plain(x)));
}

/* ---------- 敬語 ---------- */
type Keigo = "尊" | "謙" | "丁";
/** 答え（そろえた形）に、その種類の敬語の言い方が入っているか。もともと敬意を含む語（参上・退出・献上など）も数える */
const POLITE: Record<Keigo, RegExp> = {
  尊: /[おご御].+に(な[らりるれっ]|$)|(?:^|[^か])なさ[いるっれ]|なされ|いらっしゃ|いらして|おいで|おっしゃ|仰|おおせ|くださ|下さ|召|めしあが|めし(に|て)|めされ|賜|たまわ|(ご覧|ごらん|御覧)(?!に(入|い)れ)|[ごお御]?存[知じ]|ごぞん|思し|おぼしめ|(ら|さ|わ|か|ま|が|ば|た|な)れ(る|た|て|ます|$)|おられ|お(見え|みえ|越し|こし|出まし|でまし|休み|やすみ)|おやり|遊ば|あそば|お耳/,
  謙: /申|もうし|もうす|言上|ごんじょう|奏上|伺|うかが|参|まいる|まいり|まいっ|さんじょう|さんけい|いただ|頂|戴|ちょうだい|差し?(上|あ)げ|さしあげ|献上|けんじょう|進呈|しんてい|贈呈|ぞうてい|捧|ささげ|拝|はい(ちょう|じゅ|がん|けん)|奉[らりるれっ]|たてまつ|承|うけたまわ|賜|たまわ|いたす|いたし|致|退出|たいしゅつ|退席|たいせき|下が[らりるっ]|さが[らりるっ]|いとま|暇|辞去|じきょ|失礼|しつれい|伺候|しこう|入内|じゅだい|侍|はべ|控え|ひかえ|お目に|おめに(か|入|い)|(ご覧|ごらん|御覧)に(入|い)れ|[おご御].+(する|します|した|して|し|いたす)$/,
  丁: /ます|まし(た|て)|です|でし(た|て)|ござ|おり(ます)?$/,
};
/** 印のない意味のうち、訳が敬語だけのもの（わたる・ものす の「いらっしゃる」） */
const ONLY_SON = /^いらっしゃる$/;
const KEIGO_OF = new Map<string, { kinds: Keigo[]; forms: string[] } | null>();
/** 敬語の意味なら、認める敬語の種類と、単語帳の言い換え（とその読み） */
function keigoOf(mean: string) {
  let k = KEIGO_OF.get(mean);
  if (k === undefined) {
    const tag = /^\[(尊|謙|丁)/.exec(mean)?.[1] as Keigo | undefined;
    const kind = tag ?? (ONLY_SON.test(mean) ? "尊" : undefined);
    if (!kind) k = null;
    else {
      const forms = literalAlternatives(mean).flatMap((a) => [a, ...readingsOf(a), ...toKana(a)]);
      // 謙譲語の訳でも「〜ます」のように、ほかの種類の言い方をするものがある（下二段の「たまふ」）
      const other = kind !== "丁" && forms.some((a) => /^ます$|おります$/.test(a));
      k = { kinds: other ? [kind, "丁"] : [kind], forms };
    }
    KEIGO_OF.set(mean, k);
  }
  return k;
}
/** 敬語の意味に、敬語の形で答えているか（敬語でない意味なら、いつも true） */
function politeFor(input: string, mean: string): boolean {
  const k = keigoOf(mean);
  if (!k) return true;
  const a = normalize(input);
  if (k.kinds.some((x) => POLITE[x].test(a))) return true;
  // 「お仕え」のような言いさしと、敬語の言い方の打ち間違い（いらしゃる）
  return k.forms.some((x) => (/^[おご御]./.test(a) && a.length >= 3 && x.startsWith(a)) || (kanjiOf(a) === kanjiOf(x) && typos(a, x, 2) <= allowedTypos(Math.min(a.length, x.length))));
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

/** 「いらっしゃる」「おいでになる」（打ち間違いの「いらしゃる」も） */
const IRASSHARU = /いらっ?しゃ|いらして|おいで/;
/** 答えの頭が「〜て」「して」か「〜」で、補助動詞のほうを答えているとわかるもの */
const AS_AID = /^[おご御]?[\s（(]*[〜~～…○〇]|^[\s（(]*し?[てで][）)]?(い|お)/;
/**
 * 本動詞と補助動詞の両方がある語で、その意味のほうの形で答えているか。
 * 「いらっしゃる」は本動詞、「〜ていらっしゃる」は補助動詞。「〜申し上げる」のように「〜」しかちがわないものは、
 * 「〜」を付ければ補助動詞、付けなければ先に本動詞、もう一度打てば補助動詞とする
 */
function aidFor(input: string, mean: string, means: string[]): boolean {
  if (!VERB_TAG.test(mean)) return true;
  if (!isAid(mean)) return !(AS_AID.test(input) && means.some(isAid));
  return !IRASSHARU.test(input) || AS_AID.test(input) || /[てで](いら|おいで)/.test(normalize(input));
}

/** 惜しい答えの種類（judgeAnswer の half）と、そのとき画面に出す文 */
export type Half = "" | "反語" | "敬語" | "補助";
export const HALF_NOTE: Record<Exclude<Half, "">, string> = { 反語: "反語なら「〜ない」まで答える", 敬語: "敬語の形で答える", 補助: "「〜て」まで付けて答える" };

/**
 * 答えを判定する。answered: もう答えた意味の番号（よく似た意味が 2 つある単語でも、2 つ目に当たるように除いて探す）
 * - fresh: 新しく当たった意味の番号
 * - already: 答え済みの意味にだけ当たったかけらがある
 * - wrong: どの意味にも当たらなかったかけら
 *
 * - half: 惜しい答え（まちがいには数えない）。画面では HALF_NOTE の文を出す
 *   - 反語：反語の意味と疑問の言葉は合っているが、打ち消し（〜ない）まで答えていない
 *   - 敬語：敬語の意味に、敬語でない形で答えた（お仕えする に「仕える」）
 *   - 補助：補助動詞の意味に、本動詞の形で答えた（〜ていらっしゃる に「いらっしゃる」）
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
): { fresh: number[]; already: boolean; wrong: string[]; half: Half } {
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

  /** loose：その種類の惜しい答えも当たりとする */
  const pick = (s: string, taken: ReadonlySet<number>, loose: Half = ""): number => {
    const q = readSaid(s);
    const sc = (m: string) => ((loose === "敬語" || politeFor(s, m)) && ((loose === "補助" && isAid(m)) || aidFor(s, m, means)) ? Math.max(askScore(s, m, q, pair), only?.[m] ? askScore(s, only[m], q, pair) : 0) : 0);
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
  let half: Half = "";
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
      if (nearly(p) && (j < 0 || answered.has(j))) half = "反語";
      else if (pick(p, got, "補助") >= 0) half = "補助";
      else if (j < 0 && pick(p, got, "敬語") >= 0) half = "敬語";
      else if (j < 0) wrong.push(p.trim());
      else if (answered.has(j)) already = true;
    }
  }
  return { fresh, already, wrong, half };
}

/** 答えとしてではなく、選択肢を選ぶときに使う：2つの意味が似ているか（敬語か・補助動詞かだけのちがいも、似ているとみなす） */
export function alike(mean: string, means: string[]): boolean {
  const { fresh, half } = judgeAnswer(mean, means);
  return fresh.length > 0 || half === "敬語" || half === "補助";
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

/** 体系漢文 語法編で、意味でなく読みを答えたか（「悪」に「にくむ」）。読みはカードだけで覚えるので、正解にもまちがいにもしない */
export function saidReading(input: string, w: { means: string[]; says?: string[] }): boolean {
  if (!w.says) return false;
  const flat = (x: string) => normalize(x).replace(/ぢ/g, "じ").replace(/づ/g, "ず").replace(/ゐ/g, "い").replace(/ゑ/g, "え").replace(/を/g, "お");
  const n = flat(input);
  return w.means.some((m) => {
    let bare = m.replace(/《[^》]*》|〈[^〉]*〉/g, "");
    for (let prev = ""; prev !== bare; ) [prev, bare] = [bare, bare.replace(/（[^（）]*）/g, "")];
    return bare.split("・").some((r) => flat(r.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))) === n);
  });
}

/** 調べる用：候補とその使い方 */
export const alternativeLevels = (mean: string) => [...alts(mean)];
