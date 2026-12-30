import { WORDS_RAW } from "./words-raw";
import { WORDS315_RAW } from "./words315-raw";
import { EXTRA315_RAW } from "./extra315-raw";
import { KANBUN_ADD_RAW } from "./kanbun-add-raw";
import { EXAMPLES_RAW } from "./examples-raw";
import { KANBUN_IMI_RAW, KANBUN_KUHOU_RAW, KANBUN_YOMI_RAW } from "./kanbun-raw";
import { TAIKEI_KUHOU_RAW } from "./taikei-kuhou-raw";
import { GOHO_RAW } from "./goho-raw";

export type BookId = "kobun400" | "kobun315" | "kanbun" | "taikei" | "goho" | "mine";
/** 関連語の種類（索引のマーク）：関＝関連語・同＝同義語・反＝反対語・類＝類義語 */
export type RelKind = "関" | "同" | "反" | "類";

export type Word = {
  /** アプリ全体で一意の番号（学習記録のキー）。古文単語400 は 1–400、古文単語315 は 10000 + 番号×10 + 関連語の順（a=1, b=2…） */
  n: number;
  /** 画面に出す番号（"94"、関連語は "94.a"） */
  no: string;
  book: BookId;
  /** 単語帳の中での見出し語番号（関連語は親の番号） */
  head: number;
  /** 関連語のときだけ：種類と親の n */
  rel?: RelKind;
  parent?: number;
  /** おまけ（番号のない慣用句・言い換えなど）のときだけ：種類とグループ */
  extra?: ExtraKind;
  group?: number;
  word: string;
  kanji: string;
  pos: string;
  means: string[];
  /** 漢文：読み（現代仮名遣い）と、送り仮名つきの歴史的仮名遣い */
  yomi?: string;
  kana?: string;
  /** 漢文：補足（同じ読みの字・反対語など） */
  note?: string;
  /** 例文（古文は覚える語を〈 〉で囲む。kudashi は漢文の書き下し） */
  ex?: { text: string; src: string; kudashi: string; yaku: string };
  /** 例文が複数あるとき（語法編：用法ごと）。ex は先頭と同じ */
  exs?: { text: string; src: string; kudashi: string; yaku: string }[];
  /** 漢文：本に載っていない、ほかの読み（送り仮名つき） */
  alt?: string[];
  /** 体系漢文 語法編：カードをめくる以外（クイズ・タイプ・問い）で聞く意味。読みを除いたもの。saysOf で使う */
  says?: string[];
  /** 漢文：クイズで問うもの（読み／意味） */
  ask?: "yomi" | "imi";
};

/** おまけの種類：慣＝慣用句、言＝言い換え、代＝代名詞・指示語、語＝その他の語 */
export type ExtraKind = "慣" | "言" | "代" | "語";
export const EXTRA_LABEL: Record<ExtraKind, string> = { 慣: "慣用句", 言: "言い換え", 代: "代名詞", 語: "関連する語" };

/** base：画面の番号は head - base（漢文ヤマのヤマはカテゴリごとに 1 から数える） */
export type Category = { id: number; name: string; from: number; to: number; color: string; book: BookId; extra?: boolean; base?: number };
export type Section = { id: string; num: number; book: BookId; cat: Category; from: number; to: number; extra?: boolean };

/* ---------- 古文単語400 ---------- */
export const WORDS400: Word[] = WORDS_RAW.trim()
  .split("\n")
  .map((line) => {
    const [n, word, kanji, pos, m] = line.split("|");
    return { n: Number(n), no: n, book: "kobun400", head: Number(n), word, kanji, pos, means: m.split(";") };
  });

/* ---------- 古文単語315 ---------- */
export const ID315 = (head: number, k = 0) => 10000 + head * 10 + k;
/** "94" → 見出し語、"94.a" → 関連語 a の n */
export const id315OfNo = (no: string) => {
  const [h, letter] = no.split(".");
  return ID315(Number(h), letter ? letter.charCodeAt(0) - 96 : 0);
};
const RELS: RelKind[] = ["関", "同", "反", "類"];
export const WORDS315: Word[] = WORDS315_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, mark, word, kanji, pos, m] = line.split("|");
    const head = Number(no.split(".")[0]);
    const rel = RELS.find((r) => r === mark);
    return {
      n: id315OfNo(no),
      // 「分」＝同じ番号のもう一つの見出し語（なやむ・まうづ など）。番号は見出し語と同じに見せる
      no: mark === "分" ? String(head) : no,
      book: "kobun315",
      head,
      ...(rel ? { rel, parent: ID315(head) } : {}),
      word,
      kanji,
      pos,
      means: m.split(";"),
    } as Word;
  });

/* ---------- 古文単語315 おまけ ---------- */
/** おまけの n は 20000 + 通し番号。head はグループ番号 + 1000（セクションの範囲に使う） */
export const EXTRA_BASE = 20000;
export const GROUP_BASE = 1000;
export type ExtraGroup = { id: number; title: string; tip: string; section: number };
export const GROUPS315: ExtraGroup[] = [];
export const EXTRA315: Word[] = [];
{
  let section = 0;
  for (const line of EXTRA315_RAW.trim().split("\n")) {
    if (line === "##") {
      section++;
      continue;
    }
    const f = line.split("|");
    if (f[0] === "#") {
      GROUPS315.push({ id: GROUP_BASE + GROUPS315.length + 1, title: f[1], tip: f[2] ?? "", section });
      continue;
    }
    const [id, kind, word, kanji, pos, m] = f;
    const g = GROUPS315[GROUPS315.length - 1];
    EXTRA315.push({
      n: EXTRA_BASE + Number(id),
      no: EXTRA_LABEL[kind as ExtraKind],
      book: "kobun315",
      head: g.id,
      extra: kind as ExtraKind,
      group: g.id,
      word,
      kanji,
      pos,
      means: m.split(";"),
    });
  }
}
export const groupById = (id: number | undefined) => GROUPS315.find((g) => g.id === id);

/* ---------- 漢文ヤマのヤマ ---------- */
/** n は 30000 + head。head は 読み 1–50、意味 51–100、句法 101– の通し番号 */
export const KANBUN_BASE = 30000;
const semi = (s: string) => (s ? s.split(";") : []);
const KB_YOMI: Word[] = KANBUN_YOMI_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, word, kana, yomi, m, note] = line.split("|");
    const head = Number(no);
    return { n: KANBUN_BASE + head, no, book: "kanbun", head, word, kanji: "", pos: "読み", means: semi(m), yomi, kana, note: note || undefined, ask: "yomi" };
  });
const KB_IMI: Word[] = KANBUN_IMI_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, word, yomi, m, note] = line.split("|");
    const head = 50 + Number(no);
    return { n: KANBUN_BASE + head, no, book: "kanbun", head, word, kanji: "", pos: "意味", means: semi(m), yomi, note: note || undefined, ask: "imi" };
  });
const KB_KUHOU: Word[] = KANBUN_KUHOU_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, pos, word, y, m, text, src, kudashi, yaku] = line.split("|");
    const head = 100 + Number(no);
    return {
      n: KANBUN_BASE + head,
      no,
      book: "kanbun",
      head,
      word,
      kanji: "",
      pos,
      means: semi(m),
      yomi: semi(y).join("／") || undefined,
      ex: { text, src, kudashi, yaku },
      ask: "imi",
    };
  });
/* 本に載っていない例文・意味・読みを補う（意味は [補] を付けて本の意味の後ろに並べる） */
for (const line of KANBUN_ADD_RAW.trim().split("\n")) {
  const [kind, no, text, src, kudashi, yaku, m, alt] = line.split("|");
  const w = (kind === "Y" ? KB_YOMI : KB_IMI)[Number(no) - 1];
  w.ex = { text, src, kudashi, yaku };
  w.means = [...w.means, ...semi(m).map((x) => `[補]${x}`)];
  if (alt) w.alt = semi(alt);
}
export const KANBUN: Word[] = [...KB_YOMI, ...KB_IMI, ...KB_KUHOU];

/* ---------- 体系漢文 句法編（句型 1〜100） ---------- */
/** n は 40000 + 句型番号（1〜100）。head も句型番号。 */
export const TAIKEI_BASE = 40000;
export const TAIKEI: Word[] = TAIKEI_KUHOU_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, cat, word, yomi, imi, tsuyo, text, src, kudashi, yaku, memo] = line.split("|");
    const head = Number(no);
    const note = [tsuyo ? `通用：${tsuyo}` : "", memo].filter(Boolean).join("／") || undefined;
    return {
      n: TAIKEI_BASE + head,
      no,
      book: "taikei",
      head,
      word,
      kanji: "",
      pos: cat,
      means: imi ? imi.split(";") : [],
      yomi: yomi || undefined,
      note,
      ex: text ? { text, src, kudashi, yaku } : undefined,
      ask: "imi",
    } as Word;
  });

/* ---------- 体系漢文 語法編（単字編 1〜90・複合語編 91〜109。音読み50音順） ---------- */
/** n は 50000 + 番号（50001〜50109）。1字＝1枚。
 *  原本の行は 親字（整数）＋用法（小数 6.1 など）だが、用法はその字のカードにまとめ、
 *  意味は「読み（意味）」を用法順に、例文も用法ごとに並べる。（意味）は原本の［ ］の中身そのまま。［ ］がない用法は読みだけ。 */
export const GOHO_BASE = 50000;
type GohoRow = { head: number; no: string; ji: string; pos: string; yomi: string; imi: string; memo: string; ex?: NonNullable<Word["ex"]> };
const GOHO_ROWS: GohoRow[] = GOHO_RAW.trim()
  .split("\n")
  .map((line) => {
    const [no, ji, pos, yomi, imi, text, src, kudashi, yaku, memo] = line.split("|");
    return { head: Number(no), no, ji, pos, yomi, imi, memo, ex: text ? { text, src, kudashi, yaku } : undefined };
  });
const GOHO_USES = new Map<number, GohoRow[]>();
for (const r of GOHO_ROWS) {
  if (Number.isInteger(r.head)) continue;
  const at = GOHO_USES.get(Math.floor(r.head));
  if (at) at.push(r);
  else GOHO_USES.set(Math.floor(r.head), [r]);
}
/** 用法1つの、意味だけの形。同じ字の用法を見分ける〈手段〉などは [手段] として付ける。意味のない用法（置き字・「これ〈強調〉」など）は null */
function sayOf(u: GohoRow): string | null {
  // 「あく（悪）・あシ（悪い）」のように、意味を読み欄のかっこに書いたものもある
  const text = u.imi || [...u.yomi.matchAll(/（([^（）]+)）/g)].map((m) => m[1]).join("・");
  const label = u.yomi.match(/〈([^〉]+)〉/)?.[1];
  return text ? `${label ? `[${label}]` : ""}${text}` : null;
}
export const GOHO: Word[] = GOHO_ROWS.filter((r) => Number.isInteger(r.head)).map((p) => {
  const uses = GOHO_USES.get(p.head) ?? [];
  const compound = p.head >= 91; // 複合語は熟語そのものを問う1枚（読みを見出しに出す）
  const exs = uses.length ? uses.map((u) => u.ex).filter((e): e is NonNullable<Word["ex"]> => !!e) : p.ex ? [p.ex] : [];
  const memos = [p.memo, ...uses.map((u) => u.memo)].filter(Boolean);
  return {
    n: GOHO_BASE + p.head,
    no: p.no,
    book: "goho",
    head: p.head,
    word: compound && p.yomi ? `${p.ji}〔${p.yomi}〕` : p.ji,
    kanji: "",
    pos: compound ? p.pos || "熟語" : "重要字",
    means: uses.length ? uses.map((u) => (u.imi ? `${u.yomi}（${u.imi}）` : u.yomi)) : p.imi ? p.imi.split(";") : [],
    says: uses.length ? uses.map(sayOf).filter((m): m is string => !!m) : undefined,
    yomi: compound ? p.yomi || undefined : undefined,
    note: [...new Set(memos)].join("／") || undefined,
    ex: exs[0],
    exs: exs.length > 1 ? exs : undefined,
    ask: "imi",
  } as Word;
});

/* ---------- 自分の単語（使う人が足した語） ---------- */
/**
 * n は 100000000 + 足した時刻（秒）。消した番号は使い回さない（mine-store.ts が決める）。
 * 中身は端末とアカウントから読むので、はじめは空。setMine で入れかえる
 */
export const MINE_BASE = 100_000_000;
export const MINE: Word[] = [];

/** カードをめくる以外（クイズ・タイプ・問い）で聞く意味。体系漢文 語法編は、読みを除いた意味だけ（読みはカードだけで覚える） */
export const saysOf = (w: Word) => w.says ?? w.means;
/** クイズに出せる語（返り点・置き字のように意味のない項目はカードだけ） */
export const quizzable = (w: Word) => (w.ask === "yomi" ? !!w.yomi : saysOf(w).length > 0);
/** 漢文系（漢文ヤマのヤマ・体系漢文と、自分で足した漢字）：白文から読み・意味を答える、通用字や例文を出す表示 */
export const isKanbunLike = (w: Word) => !!w.ask;

/* ---------- 古文の例文（2冊・おまけ共通。「見出し@漢字」は同じ見出しで意味が違う語） ---------- */
{
  // アプリを開くたびに動くので、見出しだけ先に分けて、中身は使う行だけ読む
  const EX = new Map<string, string>();
  for (const line of EXAMPLES_RAW.trim().split("\n")) if (!line.startsWith("//")) EX.set(line.slice(0, line.indexOf("|")), line);
  const READ = new Map<string, NonNullable<Word["ex"]>>();
  const read = (line: string) => {
    let ex = READ.get(line);
    if (!ex) {
      const [, text, src, yaku] = line.split("|");
      READ.set(line, (ex = { text, src: src === "作例" ? "" : src, kudashi: "", yaku }));
    }
    return ex;
  };
  for (const w of [...WORDS400, ...WORDS315, ...EXTRA315]) {
    // 単語帳ごとの意味に合わせた例文（#400・#315、敬語は #敬）があればそれを先に使う
    const b = w.book === "kobun400" ? "400" : "315";
    const kg = w.pos.startsWith("敬") || w.means.some((m) => /^\[(尊|謙|丁)/.test(m));
    const find = (k: string) => (kg ? (EX.get(`${k}#${b}敬`) ?? EX.get(`${k}#敬`)) : undefined) ?? EX.get(`${k}#${b}`) ?? EX.get(k);
    const line = (w.kanji ? find(`${w.word}@${w.kanji}`) : undefined) ?? find(w.word);
    if (line) w.ex = read(line);
  }
}

/** 互換用：古文単語400 の単語 */
export const WORDS = WORDS400;
/** 古文の単語（似た意味・誤答の候補に使う。漢文は含めない） */
export const ALL_WORDS: Word[] = [...WORDS400, ...WORDS315, ...EXTRA315];
export const BOOK_WORDS: Record<BookId, Word[]> = { kobun400: WORDS400, kobun315: [...WORDS315, ...EXTRA315], kanbun: KANBUN, taikei: TAIKEI, goho: GOHO, mine: MINE };
export const BYNUM = new Map([...ALL_WORDS, ...KANBUN, ...TAIKEI, ...GOHO].map((w) => [w.n, w]));
export const isBookId = (s: string | null | undefined): s is BookId => s === "kobun400" || s === "kobun315" || s === "kanbun" || s === "taikei" || s === "goho" || s === "mine";
export const BOOK_SIZE: Record<BookId, number> = { kobun400: 400, kobun315: 315, kanbun: KANBUN.length, taikei: TAIKEI.length, goho: GOHO.length, mine: 0 };
/** URL の範囲で使える最大の head（古文単語315 はおまけのグループ番号まで） */
export const rangeMax = (b: BookId) => (b === "kobun315" ? GROUP_BASE + GROUPS315.length : BOOK_SIZE[b]);

export const CATS: Category[] = [
  { id: 1, name: "最頻出語", from: 1, to: 100, color: "var(--c1)", book: "kobun400" },
  { id: 2, name: "頻出語", from: 101, to: 240, color: "var(--c2)", book: "kobun400" },
  { id: 3, name: "敬語", from: 241, to: 275, color: "var(--c3)", book: "kobun400" },
  { id: 4, name: "重要語", from: 276, to: 400, color: "var(--c4)", book: "kobun400" },
  { id: 5, name: "古文単語315", from: 1, to: 315, color: "var(--c5)", book: "kobun315" },
  { id: 6, name: "315 おまけ", from: GROUP_BASE + 1, to: GROUP_BASE + GROUPS315.length, color: "var(--c5)", book: "kobun315", extra: true },
  { id: 7, name: "読みのヤマ", from: 1, to: KB_YOMI.length, color: "var(--c1)", book: "kanbun" },
  { id: 8, name: "意味のヤマ", from: 51, to: 50 + KB_IMI.length, color: "var(--c2)", book: "kanbun", base: 50 },
  { id: 9, name: "句法", from: 101, to: 100 + KB_KUHOU.length, color: "var(--c4)", book: "kanbun", base: 100 },
  { id: 20, name: "否定", from: 1, to: 24, color: "var(--c1)", book: "taikei" },
  { id: 21, name: "使役", from: 25, to: 26, color: "var(--c2)", book: "taikei" },
  { id: 22, name: "受身", from: 27, to: 30, color: "var(--c3)", book: "taikei" },
  { id: 23, name: "疑問", from: 31, to: 49, color: "var(--c4)", book: "taikei" },
  { id: 24, name: "反語", from: 50, to: 63, color: "var(--c1)", book: "taikei" },
  { id: 25, name: "詠嘆", from: 64, to: 68, color: "var(--c2)", book: "taikei" },
  { id: 26, name: "仮定", from: 69, to: 76, color: "var(--c3)", book: "taikei" },
  { id: 27, name: "比較", from: 77, to: 80, color: "var(--c4)", book: "taikei" },
  { id: 28, name: "比況", from: 81, to: 81, color: "var(--c5)", book: "taikei" },
  { id: 29, name: "選択", from: 82, to: 87, color: "var(--c1)", book: "taikei" },
  { id: 30, name: "限定", from: 88, to: 90, color: "var(--c2)", book: "taikei" },
  { id: 31, name: "累加", from: 91, to: 94, color: "var(--c3)", book: "taikei" },
  { id: 32, name: "抑揚", from: 95, to: 96, color: "var(--c4)", book: "taikei" },
  { id: 33, name: "願望", from: 97, to: 100, color: "var(--c5)", book: "taikei" },
  // 体系漢文 語法編（単字編）：音読みの行ごと（番号1〜90）。
  { id: 40, name: "ア行", from: 1, to: 12, color: "var(--c1)", book: "goho" },
  { id: 41, name: "カ行", from: 13, to: 34, color: "var(--c2)", book: "goho" },
  { id: 42, name: "サ行", from: 35, to: 65, color: "var(--c3)", book: "goho" },
  { id: 43, name: "タ行", from: 66, to: 72, color: "var(--c4)", book: "goho" },
  { id: 44, name: "ナ行", from: 73, to: 74, color: "var(--c5)", book: "goho" },
  { id: 45, name: "ハ行", from: 75, to: 79, color: "var(--c1)", book: "goho" },
  { id: 46, name: "マ行", from: 80, to: 80, color: "var(--c2)", book: "goho" },
  { id: 47, name: "ヤ行", from: 81, to: 89, color: "var(--c3)", book: "goho" },
  { id: 48, name: "ワ行", from: 90, to: 90, color: "var(--c4)", book: "goho" },
  // 複合語編（番号91〜109）：接続語・「為」・「所」・その他。
  { id: 49, name: "複合・接続", from: 91, to: 98, color: "var(--c5)", book: "goho" },
  { id: 50, name: "複合・為", from: 99, to: 100, color: "var(--c1)", book: "goho" },
  { id: 51, name: "複合・所", from: 101, to: 102, color: "var(--c2)", book: "goho" },
  { id: 52, name: "複合・その他", from: 103, to: 109, color: "var(--c3)", book: "goho" },
  { id: 60, name: "自分の単語", from: 1, to: 0, color: "var(--c3)", book: "mine" },
];
export const bookCats = (b: BookId) => CATS.filter((c) => c.book === b);

/** 約20語ずつ（関連語は数えない）。端数はカテゴリ最後のセクションに含め、カテゴリをまたがない。 */
export const SECTIONS: Section[] = (() => {
  const out: Section[] = [];
  for (const b of ["kobun400", "kobun315", "kanbun", "taikei", "goho"] as BookId[]) {
    let num = 0;
    for (const c of bookCats(b)) {
      if (c.extra) {
        // おまけ：データの "##" で区切ったまとまりごと（グループは分けない）
        const secs = [...new Set(GROUPS315.map((g) => g.section))];
        secs.forEach((sec, i) => {
          const gs = GROUPS315.filter((g) => g.section === sec);
          out.push({ id: `315x-${i + 1}`, num: i + 1, book: b, cat: c, from: gs[0].id, to: gs[gs.length - 1].id, extra: true });
        });
        continue;
      }
      const total = c.to - c.from + 1;
      const k = Math.floor(total / 20);
      const r = total - k * 20;
      const sizes = Array<number>(k).fill(20);
      if (r >= 10) sizes.push(r);
      else if (r > 0) {
        if (sizes.length) sizes[sizes.length - 1] += r;
        else sizes.push(r); // カテゴリが20語未満（体系漢文の細かい節）でも1セクション作る
      }
      let start = c.from;
      for (const sz of sizes) {
        num++;
        // 古文単語400 は従来どおり "1"〜"20"、古文単語315 は "315-1"〜
        const id = b === "kobun400" ? String(num) : b === "kanbun" ? `kb-${num}` : b === "taikei" ? `tk-${num}` : b === "goho" ? `gh-${num}` : `315-${num}`;
        out.push({ id, num, book: b, cat: c, from: start, to: start + sz - 1 });
        start += sz;
      }
    }
  }
  return out;
})();
export const bookSections = (b: BookId) => SECTIONS.filter((s) => s.book === b);
export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);

const CAT_OF = new Map<number, Category>();
/** 自分の単語が変わったときに、覚えておいた計算の結果を捨てる */
const RESETS: (() => void)[] = [];
export const onMineChange = (f: () => void) => void RESETS.push(f);
/** 自分の単語を入れかえる（足した順）。画面の番号は 1 から付け直す */
export function setMine(list: Omit<Word, "no" | "book" | "head">[]) {
  for (const w of MINE) BYNUM.delete(w.n);
  MINE.splice(0, MINE.length, ...list.map<Word>((w, i) => ({ ...w, no: String(i + 1), book: "mine", head: i + 1 })));
  for (const w of MINE) BYNUM.set(w.n, w);
  BOOK_SIZE.mine = MINE.length;
  const cat = CATS.find((c) => c.book === "mine")!;
  cat.to = MINE.length;
  // 20語ずつ。セクションは、いつも SECTIONS のいちばん後ろに置く
  const at = SECTIONS.findIndex((s) => s.book === "mine");
  if (at >= 0) SECTIONS.splice(at);
  for (let from = 1, num = 1; from <= MINE.length; from += 20, num++)
    SECTIONS.push({ id: `my-${num}`, num, book: "mine", cat, from, to: Math.min(from + 19, MINE.length) });
  for (const m of [CAT_OF, HINTS, TAGS]) m.clear();
  for (const f of RESETS) f();
}
/** 百鬼夜行で使う単語帳。自分の単語は、1戦の10語がそろうまで使えない（そのあいだは古文単語400） */
export const GAME_MIN = 10;
export const gameWords = () => MINE.filter((w) => w.means.length > 0 && w.ask !== "yomi").length;
/** 単語帳1冊、または「+」でつないだ数冊（"kobun400+taikei+goho"）。配列だと描き直すたびに別物になるので、文字列で持つ */
export type Books = BookId | `${BookId}+${string}`;
export const booksOf = (b: Books) => b.split("+") as BookId[];
/** picked が今の単語帳をふくむ数冊なら、まとめて使う。今の単語帳をほかの物に替えたら、その1冊だけに戻る */
export function gameBook(b: BookId, picked: readonly BookId[]): Books {
  if (picked.length > 1 && picked.includes(b)) return picked.join("+") as Books;
  return b === "mine" && gameWords() < GAME_MIN ? "kobun400" : b;
}
/**
 * 数冊を混ぜたときに、かたよらないように並べる：今までに選んだ語（had）が少ない単語帳から1語ずつ。同じ単語帳の中の順はそのまま。
 * 1冊だけなら何も変えない
 */
export function evenByBook(ws: Word[], had: readonly Word[] = []): Word[] {
  const by = new Map<BookId, Word[]>();
  for (const w of ws) {
    const at = by.get(w.book);
    if (at) at.push(w);
    else by.set(w.book, [w]);
  }
  if (by.size < 2) return ws;
  const lists = shuffle([...by]).map(([b, l]) => ({ l, at: 0, n: had.filter((w) => w.book === b).length }));
  const out: Word[] = [];
  while (out.length < ws.length) {
    const x = lists.filter((o) => o.at < o.l.length).reduce((a, b) => (b.n < a.n ? b : a));
    out.push(x.l[x.at++]);
    x.n++;
  }
  return out;
}

export function catOf(n: number): Category {
  let c = CAT_OF.get(n);
  if (!c) CAT_OF.set(n, (c = findCat(n)));
  return c;
}
const findCat = (n: number): Category => {
  const w = BYNUM.get(n);
  if (w?.extra) return CATS[5];
  if (w?.book === "mine") return CATS[CATS.length - 1];
  if (w?.book === "kanbun") return CATS.find((c) => c.book === "kanbun" && w.head >= c.from && w.head <= c.to)!;
  if (w?.book === "taikei") return CATS.find((c) => c.book === "taikei" && Math.floor(w.head) >= c.from && Math.floor(w.head) <= c.to)!;
  if (w?.book === "goho") return CATS.find((c) => c.book === "goho" && Math.floor(w.head) >= c.from && Math.floor(w.head) <= c.to)!;
  if (w?.book === "kobun315") return CATS[4];
  return CATS.find((c) => c.book === "kobun400" && n >= c.from && n <= c.to) ?? CATS[0];
};
/** 見出し語番号が範囲内の語（関連語は includeRelated のときだけ、親のすぐ後ろに並ぶ） */
export const sectionWords = (s: Pick<Section, "from" | "to"> & { book?: BookId }, includeRelated = false) =>
  BOOK_WORDS[s.book ?? "kobun400"].filter((w) => Math.floor(w.head) >= s.from && Math.floor(w.head) <= s.to && (includeRelated || !w.rel));
/** 見出し語（関連語とおまけは含めない） */
export const headwords = (b: Books) => booksOf(b).flatMap((x) => BOOK_WORDS[x]).filter((w) => !w.rel && !w.extra);
/** カテゴリに入る語（覚えた数を数える単位）。おまけはおまけの語すべて */
export const catWords = (c: Category) =>
  c.extra ? EXTRA315.filter((w) => w.head >= c.from && w.head <= c.to) : headwords(c.book).filter((w) => Math.floor(w.head) >= c.from && Math.floor(w.head) <= c.to);
/** 画面に出す番号（おまけは種類名） */
export const noLabel = (w: Word) => (w.extra ? EXTRA_LABEL[w.extra] : `No.${w.no}`);

/* ---------- 範囲の文字列 "1-20,41-60" ---------- */
export type Range = [number, number];

export function parseRanges(s: string | null | undefined, max = 400): Range[] {
  if (!s) return [];
  const out: Range[] = [];
  for (const part of s.split(",")) {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    let a = Number(m[1]);
    let b = m[2] ? Number(m[2]) : a;
    if (a > b) [a, b] = [b, a];
    a = Math.max(1, a);
    b = Math.min(max, b);
    if (a <= b) out.push([a, b]);
  }
  return out;
}

export const rangesToString = (rs: Range[]) => rs.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(",");

export const wordsInRanges = (rs: Range[], book: BookId = "kobun400", includeRelated = false) =>
  BOOK_WORDS[book].filter((w) => (includeRelated || !w.rel) && rs.some(([a, b]) => Math.floor(w.head) >= a && Math.floor(w.head) <= b));

/* ---------- 表示用 ---------- */
export const CIRC = "①②③④⑤⑥⑦⑧⑨⑩";

export type MeanPart = { tag?: string; text: string };
/** "[尊・本]お思いになる" → { tag: "尊・本", text: "お思いになる" } */
export function splitMean(m: string): MeanPart {
  const mm = m.match(/^\[([^\]]+)\](.*)$/);
  return mm ? { tag: mm[1], text: mm[2] } : { text: m };
}

/** 決まった形で使うときだけの意味の、その形。"（「さま（を）変ふ」で）元服する" → "「さま（を）変ふ」で"。なければ null */
export function formOf(m: string): string | null {
  const hit = splitMean(m).text.match(/^（((?:[^（）]|（[^（）]*）)*)）/);
  return hit && hit[1].includes("「") ? hit[1] : null;
}

export function shuffle<T>(a: readonly T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/**
 * 漢字を伏せると同じ見た目になる語（きこゆ・おほす・まかる・よし・しるし）を見分けるための添え書き。
 * 品詞が違えば品詞で見分けられるので null、品詞まで同じなら「敬語」「敬語以外」。
 */
const keyList = (w: Word) => w.word.split("・");
const posHead = (p: string) => p.replace(/^敬/, "").replace(/[・／].*$/, "");
/** 敬語の語（古文単語400の敬語の章・315の敬語動詞） */
export const isKeigo = (x: Word) => catOf(x.n).id === 3 || x.pos.startsWith("敬");
const HINTS = new Map<number, string | null>();
export function homographHint(w: Word): string | null {
  // 描き直すたびに呼ばれるので、一度調べたら覚えておく
  let h = HINTS.get(w.n);
  if (h === undefined) HINTS.set(w.n, (h = findHint(w)));
  return h;
}
function findHint(w: Word): string | null {
  // 漢文は品詞の代わりに分類（読み・意味・否定形など）を出すので、それで見分けられる
  if (w.book === "kanbun") return null;
  const twins = BOOK_WORDS[w.book].filter((o) => o.n !== w.n && keyList(o).some((k) => keyList(w).includes(k)));
  if (!twins.length || twins.every((o) => posHead(o.pos) !== posHead(w.pos))) return null;
  if (twins.some((o) => isKeigo(o) !== isKeigo(w))) return isKeigo(w) ? "敬語" : "敬語以外";
  return w.extra ? EXTRA_LABEL[w.extra] : `No.${w.no}`;
}

/** 漢文の句型・句法（種類の名前が、そのまま意味のヒントになる語） */
const isKuhou = (w: Word) => w.book === "taikei" || (w.book === "kanbun" && catOf(w.n).id === 9);
const bare = (w: Word) => w.word.replace(/\s/g, "");
const TAGS = new Map<number, string>();
/**
 * 答える前に出す、品詞・種類。句型は「不可能」「受身」などと出すと意味がわかってしまうので「句法」とだけ出す。
 * 形がまったく同じで、種類でしか見分けられない句型（不可〜 の不可能と禁止など）だけは、種類を出す
 */
export function askTag(w: Word): string {
  let t = TAGS.get(w.n);
  if (t === undefined) TAGS.set(w.n, (t = !isKuhou(w) || BOOK_WORDS[w.book].some((o) => o.n !== w.n && isKuhou(o) && o.pos !== w.pos && bare(o) === bare(w)) ? w.pos : "句法"));
  return t;
}
/** 答える前に出す、章の名前と色（句法編の章は、句型の種類で分かれているので出さない） */
export const askCat = (w: Word): Pick<Category, "name" | "color"> => (w.book === "taikei" ? { name: "句法編", color: "var(--c1)" } : catOf(w.n));

/** 関連語の種類の表示名 */
/** おまけのセクションに入るグループ */
export const sectionGroups = (s: Pick<Section, "from" | "to">) => GROUPS315.filter((g) => g.id >= s.from && g.id <= s.to);

export const REL_LABEL: Record<RelKind, string> = { 関: "関連語", 同: "同義語", 反: "反対語", 類: "類義語" };
