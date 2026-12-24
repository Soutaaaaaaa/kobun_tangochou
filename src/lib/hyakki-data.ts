/**
 * 百鬼夜行の決まりの表（弱点・しかけ・奥義・そろえる組・大妖怪・依頼）。数字の計算は hyakki.ts。
 * 弱点や組の理由は古典に出てくる話にもとづく。話がないものは、ないと書く。
 */
import type { BossId, ItemId, QuestId, WeaponId, YokaiId } from "./hyakki-save";

export type RaidId = "mukade" | "dojoji" | "ushioni";
export type FoeId = YokaiId | BossId | RaidId | "andon";

/** 二つの強さを足し合わせるときの単位。pct＝攻撃を何%上げるか、ward＝強敵の回復を減らす割合、gem＝戦いのあとの霊玉 */
export type Power = { atk?: number; pct?: number; crit?: number; back?: number; guard?: number; first?: number; gem?: number; ward?: number };

/* ---------- 弱点：装備の1本目か2本目がこれなら、攻撃が2倍 ---------- */
export const WEAK_MUL = 2;
const BOWS: WeaponId[] = ["yumi", "kuwa", "yoshitsune", "yoichi", "raijodo"];
export const WEAK: Record<FoeId, { ids: WeaponId[]; name: string; why: string }> = {
  kitsune: { ids: BOWS, name: "弓", why: "玉藻前は、那須野で武士の矢に射られた。能『殺生石』" },
  nekomata: { ids: ["uzuchi", "yumi"], name: "卯槌・桃の弓", why: "退治した話はないので、魔よけの道具が効く" },
  oni: { ids: ["higekiri", "onimaru"], name: "髭切・鬼丸", why: "渡辺綱が、羅生門の鬼の腕を斬った。能『羅生門』" },
  tsuchigumo: { ids: ["hizamaru"], name: "膝丸", why: "源頼光が斬り、刀は「蜘蛛切」とよばれた。『平家物語』剣巻" },
  tengu: { ids: ["juzumaru", "yoshitsune"], name: "数珠丸・義経の弓", why: "仏の力に負ける話が多い。能『鞍馬天狗』では、牛若（義経）に兵法を教えた" },
  nue: { ids: ["shishio", "raijodo"], name: "獅子王・雷上動", why: "射落とした源頼政にゆかりの刀と弓" },
  shuten: { ids: ["dojigiri"], name: "童子切", why: "源頼光が首を斬ったと伝わる刀" },
  orochi: { ids: ["kusanagi", "nukemaru"], name: "草薙剣・抜丸", why: "草薙剣は大蛇の尾から出た。抜丸は、ひとりでに抜けて大蛇を追いはらった" },
  mukade: { ids: BOWS, name: "弓", why: "俵藤太が、三本目の矢で眉間を射ぬいた。『俵藤太物語』" },
  dojoji: { ids: ["juzumaru", "nukemaru"], name: "数珠丸・抜丸", why: "僧が法華経で救った。抜丸は、大蛇を追いはらった刀" },
  ushioni: { ids: ["higekiri", "uzuchi"], name: "髭切・卯槌", why: "鬼を斬った刀と、魔よけの槌が効く" },
  andon: { ids: ["mikazuki", "kuwa"], name: "三日月宗近・桑の弓", why: "退治した話はないので、月の光と魔よけの矢が効く" },
};

/* ---------- しかけ：ふつうの妖怪の、戦い方のちがい ---------- */
export const TRICK: Record<YokaiId, { name: string; text: string }> = {
  kitsune: { name: "化ける", text: "とちゅうで意味を問うてくる。見破ると、攻撃が1.3倍" },
  nekomata: { name: "闇にひそむ", text: "3連より前は攻撃が8割。3連からは1.3倍" },
  oni: { name: "かたい皮", text: "会心は1.4倍きくが、ふつうの攻撃は9割" },
  tsuchigumo: { name: "糸", text: "糸がからんで攻撃が7割。3連で断つと、そのあと1.3倍" },
  tengu: { name: "つむじ風", text: "3語に1語、風がふく。急いで答えると1.5倍" },
};
/** つむじ風のカードを何秒以内にめくればよいか・タイプの持ち時間の割合 */
export const WIND = { sec: 5, rate: 0.6 };

/* ---------- 奥義：正解5回で気がたまり、好きなときに出せる ---------- */
export const KI = 5;
type Kind = "ichi" | "yumi" | "mamori" | "ran";
export type Ougi = { name: string; mul: number; sure: boolean; keep: boolean; left: number; text: string };
const OUGI: Record<WeaponId, [string, Kind]> = {
  yumi: ["追儺の矢", "yumi"], kuwa: ["四方の矢", "yumi"], yoshitsune: ["弓流し", "yumi"], yoichi: ["扇の的", "ichi"], raijodo: ["鵺落とし", "yumi"],
  higekiri: ["鬼の腕", "ichi"], kogitsune: ["狐火", "ran"], onimaru: ["夢斬り", "ichi"], kogarasu: ["烏羽", "ran"], shishio: ["獅子吼", "mamori"],
  hizamaru: ["蜘蛛切", "ichi"], dojigiri: ["大江山", "ichi"], kusanagi: ["草薙ぎ", "ran"], uzuchi: ["魔よけ", "mamori"], iwatoshi: ["薙ぎ払い", "ran"],
  nukemaru: ["ひとり抜き", "mamori"], juzumaru: ["念珠", "mamori"], odenta: ["病ばらい", "mamori"], mikazuki: ["三日月", "ran"], futsu: ["神の目ざめ", "mamori"],
  ohabari: ["火神斬り", "ichi"], nuboko: ["国生み", "yumi"],
};
/** up＝覚醒した武器は、奥義も強くなる */
export function ougiOf(id: WeaponId, up: boolean): Ougi {
  const [name, k] = OUGI[id];
  const u = up ? 1 : 0;
  const base = { name, mul: 1, sure: false, keep: false };
  if (k === "ichi") return { ...base, mul: 3 + u, left: 1, text: `次の一撃が${3 + u}倍` };
  if (k === "yumi") return { ...base, sure: true, left: 3 + u, text: `次の${3 + u}回は必ず会心` };
  if (k === "ran") return { ...base, mul: 2, left: 2 + u, text: `次の${2 + u}回が2倍` };
  return { ...base, mul: 1.5, keep: true, left: 3 + u, text: `次の${3 + u}語は攻撃1.5倍で、連が切れない` };
}

/* ---------- そろえる組：全部持っているだけで力が付く ---------- */
export type SetDef = { id: string; name: string; ids: ItemId[]; power: Power; src: string };
export const SETS: SetDef[] = [
  { id: "genji", name: "源氏の兄弟刀", ids: ["higekiri", "hizamaru"], power: { pct: 6 }, src: "源満仲がいっしょに作らせた二本の刀。『平家物語』剣巻" },
  { id: "oni", name: "鬼の宝", ids: ["kozuchi", "kakuremino"], power: { pct: 6 }, src: "鬼が持つとされた、ふしぎな宝" },
  { id: "makura", name: "枕草子", ids: ["misu", "uzuchi"], power: { gem: 6 }, src: "どちらも『枕草子』に出てくる" },
  { id: "hikaru", name: "源氏物語", ids: ["mari", "fusego"], power: { pct: 6 }, src: "若菜上の蹴鞠と、若紫の雀の子" },
  { id: "genpei", name: "源平の弓", ids: ["yoshitsune", "yoichi"], power: { pct: 8, first: 1 }, src: "どちらも屋島の戦いの話。『平家物語』巻十一" },
  { id: "yorimasa", name: "頼政の鵺退治", ids: ["shishio", "raijodo"], power: { pct: 10, first: 1 }, src: "源頼政が鵺を射た弓と、ほうびの刀" },
  { id: "heike", name: "平家の楽の音", ids: ["saeda", "seizan"], power: { gem: 12 }, src: "敦盛の笛と、経正の琵琶。『平家物語』" },
  { id: "tsuki", name: "月の都", ids: ["hagoromo", "kusuri"], power: { pct: 12, guard: 1 }, src: "かぐや姫をむかえに来た天人が持っていた。『竹取物語』" },
  { id: "izanagi", name: "イザナギの神代", ids: ["nuboko", "ohabari"], power: { pct: 15 }, src: "国を生んだ矛と、火の神を斬った剣。『古事記』" },
  { id: "nandai", name: "五つの難題", ids: ["hachi", "eda", "kawagoromo", "tama", "koyasu"], power: { pct: 25, crit: 0.5 }, src: "かぐや姫が五人の求婚者に求めた宝。『竹取物語』" },
  { id: "tenka", name: "天下五剣", ids: ["dojigiri", "mikazuki", "odenta", "juzumaru", "onimaru"], power: { pct: 30, crit: 0.3 }, src: "名刀の中でも、とくにすぐれているとされた五本" },
  { id: "jingi", name: "三種の神器", ids: ["kusanagi", "kagami", "magatama"], power: { pct: 40, guard: 1 }, src: "天皇の位のしるしとして伝わる宝" },
];

/* ---------- 週がわりの大妖怪 ---------- */
export type Raid = { id: RaidId; name: string; yomi: string; src: string };
export const RAIDS: Raid[] = [
  { id: "mukade", name: "大百足", yomi: "おおむかで", src: "三上山を七巻き半していた。瀬田の橋で俵藤太がたのまれて退治した。『俵藤太物語』" },
  { id: "dojoji", name: "道成寺の大蛇", yomi: "どうじょうじのだいじゃ", src: "僧を思いつめた女が大蛇になり、鐘にかくれた僧を焼いた。『今昔物語集』巻十四" },
  { id: "ushioni", name: "牛鬼", yomi: "うしおに", src: "「名おそろしきもの」の一つ。『枕草子』" },
];

/* ---------- 今日の依頼 ---------- */
export type Quest = { id: QuestId; text: string; goal: number };
export const QUESTS: Quest[] = [
  { id: "learn", text: "12語に正解する", goal: 12 },
  { id: "redo", text: "前にまちがえた語に3語正解する", goal: 3 },
  { id: "combo", text: "6連をつなぐ", goal: 6 },
  { id: "crit", text: "会心を6回出す", goal: 6 },
  { id: "ougi", text: "奥義を2回出す", goal: 2 },
  { id: "kill", text: "妖怪を1体退治する", goal: 1 },
  { id: "typed", text: "タイプで5語に正解する", goal: 5 },
  { id: "ex", text: "例文の戦いで5語に正解する", goal: 5 },
  { id: "raid", text: "今週の大妖怪に挑む", goal: 1 },
];
export const QUEST_GEM = 10;
export const QUEST_ALL = 20;
