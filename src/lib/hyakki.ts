"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CLOUD_SYNCED, cloudMirror } from "./cloud-store";
import { judgeAnswer } from "./answer-match";
import { QUESTS, QUEST_ALL, QUEST_GEM, RAIDS, SETS, WEAK, type FoeId, type Power, type Quest, type SetDef } from "./hyakki-data";
import { BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, ITEM_IDS, MAX_LV, STAGE_WEAPONS, TOWER_TOP, TREASURE_IDS, WEAPON_IDS, cleanHyakki, type BossId, type HyakkiSave, type ItemId, type QuestId, type TreasureId, type WeaponId, type YokaiId } from "./hyakki-save";
import { isKnown, type ProgressMap, type WordProgress } from "./progress";
import { addDays, dayKey, parseDayKey } from "./streak";
import { weightedByProgress } from "./weight";
import { headwords, shuffle, splitMean, type BookId, type Word } from "./words";

export * from "./hyakki-data";
export type { QuestId } from "./hyakki-save";
export { TOWER_TOP, BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, ITEM_IDS, MAX_LV, STAGE_WEAPONS, TREASURE_IDS, WEAPON_IDS, type BossId, type HyakkiSave, type ItemId, type TreasureId, type WeaponId, type YokaiId };

/* ---------- 妖怪 ---------- */
export type Yokai = { id: YokaiId; name: string; yomi: string; hp: number; src: string };
/** 出てくる順。5体倒すと、体力が増えてまた最初から */
export const YOKAI: Yokai[] = [
  { id: "kitsune", name: "九尾の狐", yomi: "きゅうびのきつね", hp: 100, src: "美女「玉藻前」に化けて宮中に入りこんだ狐。能『殺生石』で有名" },
  { id: "nekomata", name: "猫又", yomi: "ねこまた", hp: 140, src: "「奥山に、猫またといふものありて」。『徒然草』第八十九段" },
  { id: "oni", name: "羅城門の鬼", yomi: "らじょうもんのおに", hp: 180, src: "盗まれた琵琶「玄象」を門の上で弾いていた鬼。『今昔物語集』" },
  { id: "tsuchigumo", name: "土蜘蛛", yomi: "つちぐも", hp: 230, src: "病の源頼光をおそい、刀で斬られた大蜘蛛。『平家物語』剣巻" },
  { id: "tengu", name: "天狗", yomi: "てんぐ", hp: 280, src: "僧をまどわそうとして失敗する話が多い。『今昔物語集』巻二十" },
];
export const yokaiAt = (stage: number) => {
  const y = YOKAI[stage % YOKAI.length];
  const lap = Math.floor(stage / YOKAI.length);
  return { ...y, lap, max: y.hp + lap * 260 };
};
/** その妖怪を倒した回数 */
export const defeats = (stage: number, k: number) => Math.floor(stage / YOKAI.length) + (stage % YOKAI.length > k ? 1 : 0);

/* ---------- 強敵：1戦で倒しきらないと体力が元に戻る。特別な武器を落とす ---------- */
export type Boss = { id: BossId; name: string; yomi: string; hp: number; heal: number; armor: boolean; from: number; skill: string; src: string };
export const BOSSES: Record<BossId, Boss> = {
  nue: { id: "nue", name: "鵺", yomi: "ぬえ", hp: 240, heal: 15, armor: false, from: 1, skill: "「まだ」のたびに体力を15回復", src: "頭は猿、手足は虎、尾は蛇。源頼政が宮中で射落とした。『平家物語』巻四" },
  shuten: { id: "shuten", name: "酒呑童子", yomi: "しゅてんどうじ", hp: 380, heal: 25, armor: true, from: 3, skill: "「まだ」で25回復。体力が半分を切ると本気を出し、会心以外の攻撃が半分になる", src: "大江山にすみ、都の姫をさらった鬼の頭。源頼光たちに討たれた。『御伽草子』" },
  orochi: { id: "orochi", name: "八岐大蛇", yomi: "やまたのおろち", hp: 540, heal: 40, armor: true, from: 5, skill: "「まだ」で40回復。体力が半分を切ると本気を出し、会心以外の攻撃が半分になる", src: "頭と尾が八つある大蛇。スサノオが酒に酔わせて斬った。『古事記』" },
};
export const BOSS_HAND = 15;
/** 倒すたびに体力が1.5倍になる。霊玉も増える */
export const bossMax = (b: Boss, beaten: number) => Math.round((b.hp * 1.5 ** Math.min(beaten, 20)) / 10) * 10;
export const bossGem = (beaten: number) => GEM.boss + 40 * Math.min(beaten, 5);

/* ---------- 武器 ---------- */
export type Weapon = {
  id: WeaponId;
  name: string;
  yomi: string;
  atk: number;
  /** 得意なこと（ひとことで） */
  kata: string;
  /** 強み（画面に出す）。数字で表せないものは edgeOf で計算する */
  power: string;
  src: string;
  /** 何連ごとに会心か */
  every: number;
  /** 会心の倍率・奪い返したときの倍率 */
  crit: number;
  back: number;
  /** 「まだ」でも連が切れない回数 */
  guard: number;
  /** 最初の何枚が必ず会心か */
  first: number;
  color: string;
  luck: Luck;
  /** 弓は、斬るのではなく矢を射る動きになる */
  bow?: boolean;
};
// 奪い返しの倍率は低めにする（わざと「まだ」にしたほうが強い、とならないように）
const base = { every: 3, crit: 2, back: 1.5, guard: 0, first: 0 };
export const WEAPONS: Record<WeaponId, Weapon> = {
  yumi: { ...base, id: "yumi", luck: "小吉", bow: true, name: "桃の弓", yomi: "もものゆみ", atk: 10, kata: "くせなし", power: "3連ごとに会心", src: "大晦日の宮中行事「追儺」で、鬼を追いはらうのに使った弓", color: "#ff8ea6" },
  higekiri: { ...base, id: "higekiri", luck: "吉", name: "髭切", yomi: "ひげきり", atk: 12, every: 2, kata: "会心", power: "2連ごとに会心", src: "渡辺綱が鬼の腕を斬った源氏の刀。『平家物語』剣巻", color: "#ff2f4e" },
  kogitsune: { ...base, id: "kogitsune", luck: "吉", name: "小狐丸", yomi: "こぎつねまる", atk: 14, back: 2, kata: "奪い返し", power: "「まだ」の語を奪い返すと2倍", src: "刀鍛冶の三条宗近が、稲荷の狐に手伝ってもらって打った刀。能『小鍛冶』", color: "#ff9a5c" },
  onimaru: { ...base, id: "onimaru", luck: "大吉", name: "鬼丸", yomi: "おにまる", atk: 16, crit: 2.5, kata: "苦手つぶし", power: "苦手の語は必ず会心。会心が2.5倍", src: "北条時政の夢に出て苦しめた小鬼を斬った刀。『太平記』", color: "#b79cf0" },
  kogarasu: { ...base, id: "kogarasu", luck: "大吉", name: "小烏丸", yomi: "こがらすまる", atk: 18, every: 2, kata: "霊玉", power: "2連ごとに会心。会心のたびに霊玉を1つ拾う", src: "大きな烏が運んできたと伝わる、平家の宝の刀", color: "#8fa2d8" },
  shishio: { ...base, id: "shishio", luck: "大吉", name: "獅子王", yomi: "ししおう", atk: 17, every: 2, kata: "大物", power: "強敵・大妖怪・百物語の相手に1.5倍。2連ごとに会心", src: "鵺を退治した源頼政が、ほうびにもらった刀。『平家物語』", color: "#ffc94d" },
  hizamaru: { ...base, id: "hizamaru", luck: "吉", name: "膝丸", yomi: "ひざまる", atk: 15, guard: 2, kata: "守り", power: "「まだ」でも2回は連が切れない", src: "土蜘蛛を斬って「蜘蛛切」とよばれた源氏の刀。『平家物語』剣巻", color: "#46d8d0" },
  dojigiri: { ...base, id: "dojigiri", luck: "超大吉", name: "童子切", yomi: "どうじぎり", atk: 20, crit: 3, kata: "一撃", power: "会心が3倍", src: "源頼光が大江山の酒呑童子を斬ったと伝わる刀", color: "#ff6fae" },
  kusanagi: { ...base, id: "kusanagi", luck: "超大吉", name: "草薙剣", yomi: "くさなぎのつるぎ", atk: 24, every: 2, kata: "連", power: "1連ごとに攻撃+6%（10連まで）。2連ごとに会心", src: "ヤマタノオロチの尾から出た剣。三種の神器の一つ。『古事記』", color: "#8fe0b8" },
  // ここから下は、おみくじでしか出ない
  uzuchi: { ...base, id: "uzuchi", luck: "小吉", name: "卯槌", yomi: "うづち", atk: 11, guard: 1, kata: "魔よけ", power: "妖怪のしかけで攻撃が下がらず、強敵も回復できない。「まだ」でも1回は連が切れない", src: "正月の最初の卯の日に、魔よけとして贈った小さな槌。『枕草子』にも出てくる", color: "#ffb86b" },
  kuwa: { ...base, id: "kuwa", luck: "小吉", bow: true, name: "桑の弓", yomi: "くわのゆみ", atk: 10, first: 4, kata: "先手", power: "最初の4枚は必ず会心", src: "男の子が生まれると、蓬の矢で天地四方を射て出世を願った。『平家物語』巻三", color: "#b9d873" },
  yoshitsune: { ...base, id: "yoshitsune", luck: "小吉", bow: true, name: "義経の弓", yomi: "よしつねのゆみ", atk: 13, kata: "すばやさ", power: "すばやく答えると1.4倍（カードは4秒でめくる、タイプは意味1つ10秒まで）", src: "海に落とした弱い弓を、敵に笑われまいと命がけで拾った。『平家物語』巻十一", color: "#7cc4ff" },
  iwatoshi: { ...base, id: "iwatoshi", luck: "吉", name: "岩融", yomi: "いわとおし", atk: 17, kata: "つらぬく", power: "会心でない攻撃が1.5倍。本気の強敵にも、攻撃が半分にならない", src: "武蔵坊弁慶が振るったと伝わる大きな薙刀", color: "#ffd0a8" },
  yoichi: { ...base, id: "yoichi", luck: "吉", bow: true, name: "与一の弓", yomi: "よいちのゆみ", atk: 13, crit: 2.5, kata: "一矢", power: "相手ごとに、最初の一矢が4倍。会心が2.5倍", src: "那須与一が、ゆれる小舟の扇を一矢で射落とした。『平家物語』巻十一", color: "#ff5d5d" },
  nukemaru: { ...base, id: "nukemaru", luck: "吉", name: "抜丸", yomi: "ぬけまる", atk: 14, kata: "追い打ち", power: "正解3回ごとに、ひとりでに抜けてもう一太刀（攻撃が2回分）", src: "ひとりでに鞘から抜けて、平忠盛をねらう大蛇を追いはらった刀。『平治物語』", color: "#9be3a5" },
  raijodo: { ...base, id: "raijodo", luck: "大吉", bow: true, name: "雷上動", yomi: "らいしょうどう", atk: 17, kata: "雷", power: "5連ごとに雷が落ちて6倍", src: "源頼政が鵺を射たと伝わる弓。『源平盛衰記』", color: "#ffe45c" },
  juzumaru: { ...base, id: "juzumaru", luck: "大吉", name: "数珠丸", yomi: "じゅずまる", atk: 18, guard: 1, kata: "積み重ね", power: "正解のたびに珠が増え、1つにつき攻撃+5%。「まだ」でも減らない。1回は連も切れない", src: "日蓮が柄に数珠をかけていたと伝わる刀。天下五剣の一つ", color: "#d6b0ff" },
  odenta: { ...base, id: "odenta", luck: "大吉", name: "大典太", yomi: "おおでんた", atk: 19, every: 2, kata: "立ち直り", power: "「まだ」で切れた連が、次の正解で元に戻る。2連ごとに会心", src: "病をなおす力があると信じられた、前田家の刀。天下五剣の一つ", color: "#ffb0b0" },
  mikazuki: { ...base, id: "mikazuki", luck: "超大吉", name: "三日月宗近", yomi: "みかづきむねちか", atk: 22, kata: "月", power: "正解のたびに月が満ちて、1倍、1.3倍、1.7倍、満月で2.5倍。そのあと新月に戻る", src: "刃に三日月の形の模様が浮かぶ、三条宗近の刀。天下五剣の一つ", color: "#a9c8ff" },
  futsu: { ...base, id: "futsu", luck: "超大吉", name: "布都御魂", yomi: "ふつのみたま", atk: 23, every: 2, guard: 1, kata: "奥義", power: "気が2倍の速さでたまる。2連ごとに会心。「まだ」でも1回は連が切れない", src: "熊野で気を失った神武天皇の軍を、目ざめさせた剣。『古事記』", color: "#fff2b0" },
  ohabari: { ...base, id: "ohabari", luck: "超大吉", name: "天之尾羽張", yomi: "あめのおはばり", atk: 26, crit: 3, kata: "とどめ", power: "体力が半分以下の相手に1.7倍。会心が3倍", src: "イザナギが、火の神カグツチを斬った剣。『古事記』", color: "#ff7a3d" },
  nuboko: { ...base, id: "nuboko", luck: "超大吉", name: "天沼矛", yomi: "あめのぬぼこ", atk: 24, every: 2, kata: "新しい語", power: "まだ覚えていない語に正解すると1.8倍。2連ごとに会心", src: "イザナギとイザナミが海をかき回し、したたるしずくで島を作った矛。『古事記』", color: "#6fe8ff" },
};
export const atkOf = (id: WeaponId, lv: number) => WEAPONS[id].atk + Math.max(0, lv - 1) * 2;
/** 今の段。霊玉で強化した分に、おみくじでまた出た回数を足す（おみくじ限定の武器は、最初の1回で手に入る） */
export const lvOf = (s: HyakkiSave, id: WeaponId) => Math.min(MAX_LV, s.lv[id] + (DRAW_WEAPONS.includes(id) ? Math.max(0, s.wd[id] - 1) : s.wd[id]));

/* ---------- 金とダイヤ：どの武器・宝物にも、低い割合で出る特別な版 ---------- */
export type Variant = 0 | 1 | 2;
export const VARIANTS = { 1: { name: "金", rate: 4, atk: 3, color: "#ffd34d" }, 2: { name: "ダイヤ", rate: 1, atk: 8, color: "#a5f3ff" } } as const;
/** 持っている中でいちばん上の版 */
export const vrOf = (s: HyakkiSave, id: ItemId): Variant => (s.vr[id] & 2 ? 2 : s.vr[id] & 1 ? 1 : 0);
const vAtk = (v: Variant) => (v ? VARIANTS[v].atk : 0);
/** 覚醒：最高の段の武器を、霊玉でもう一段変える */
export const AWAKE = { cost: 300, atk: 10, crit: 0.5 };
export const awake = (s: HyakkiSave, id: WeaponId) => s.aw[id] > 0;
export const weaponName = (s: HyakkiSave, id: WeaponId) => (awake(s, id) ? `真・${WEAPONS[id].name}` : WEAPONS[id].name);
export const weaponAtk = (s: HyakkiSave, id: WeaponId) => atkOf(id, lvOf(s, id)) + vAtk(vrOf(s, id)) + (awake(s, id) ? AWAKE.atk : 0);
/** 次の段へ強化するのに要る霊玉 */
export const upCost = (lv: number) => 30 * lv;
const spentOn = (lv: number) => (30 * lv * (lv - 1)) / 2;
export const gemsOf = (s: HyakkiSave) => Math.max(0, s.got - WEAPON_IDS.reduce((a, id) => a + spentOn(s.lv[id]) + s.aw[id] * AWAKE.cost, 0) - s.paid * DRAW_COST);

/* ---------- おみくじと宝物 ---------- */
export type Luck = "超大吉" | "大吉" | "吉" | "小吉";
export const DRAW_COST = 30;
/** 出る割合（%）。大吉以上は10回以内、超大吉は50回以内に必ず1回出る */
export const LUCK: Record<Luck, number> = { 超大吉: 2, 大吉: 8, 吉: 30, 小吉: 60 };
export const LUCKS = Object.keys(LUCK) as Luck[];
export const PITY = 10;
export const PITY_TOP = 50;
export const MAX_TR = 5;
/** 段が最高の物がまた出たときに返す霊玉 */
export const REFUND = 15;
export type Treasure = { id: TreasureId; name: string; yomi: string; luck: Luck; src: string; at: (lv: number) => Power };
export const TREASURES: Record<TreasureId, Treasure> = {
  hiogi: { id: "hiogi", name: "檜扇", yomi: "ひおうぎ", luck: "小吉", src: "檜のうすい板をつないだ扇。貴族の女性が顔をかくすのにも使った", at: (l) => ({ atk: 1 + l }) },
  kai: { id: "kai", name: "貝合わせの貝", yomi: "かいあわせのかい", luck: "小吉", src: "対になる貝をさがす遊びに使った、絵をかいた蛤", at: (l) => ({ back: 0.1 * l }) },
  misu: { id: "misu", name: "御簾", yomi: "みす", luck: "小吉", src: "「香炉峰の雪いかならむ」と問われた清少納言が、高く上げさせたすだれ。『枕草子』", at: (l) => ({ ward: 0.1 + 0.1 * l }) },
  fumi: { id: "fumi", name: "薄様の文", yomi: "うすようのふみ", luck: "小吉", src: "うすい和紙に書いた手紙。花の枝に結びつけて贈った", at: (l) => ({ gem: 1 + 2 * l }) },
  biwa: { id: "biwa", name: "玄象", yomi: "げんじょう", luck: "吉", src: "宮中の琵琶の名器。盗まれて、羅城門の上で鬼が弾いていた。『今昔物語集』", at: (l) => ({ crit: 0.2 + 0.1 * l }) },
  kozuchi: { id: "kozuchi", name: "打出の小槌", yomi: "うちでのこづち", luck: "吉", src: "一寸法師の背を伸ばした、鬼の宝。『御伽草子』", at: (l) => ({ gem: 6 + 3 * l }) },
  hagoromo: { id: "hagoromo", name: "天の羽衣", yomi: "あまのはごろも", luck: "吉", src: "着ると人の心を忘れてしまう、月の都の衣。『竹取物語』", at: (l) => ({ guard: 1, atk: l }) },
  eda: { id: "eda", name: "蓬莱の玉の枝", yomi: "ほうらいのたまのえだ", luck: "大吉", src: "くらもちの皇子は職人ににせ物を作らせたが、ばれた。『竹取物語』", at: (l) => ({ atk: 6 + 2 * l }) },
  hachi: { id: "hachi", name: "仏の御石の鉢", yomi: "ほとけのみいしのはち", luck: "大吉", src: "石作の皇子は、山寺のすすけた鉢を持っていった。『竹取物語』", at: (l) => ({ guard: 2, atk: 2 * l }) },
  kawagoromo: { id: "kawagoromo", name: "火鼠の皮衣", yomi: "ひねずみのかわごろも", luck: "大吉", src: "阿倍の右大臣が買った物は、火をつけるとめらめら焼けた。『竹取物語』", at: (l) => ({ ward: 0.5, atk: 2 + 2 * l }) },
  tama: { id: "tama", name: "龍の首の珠", yomi: "たつのくびのたま", luck: "大吉", src: "大伴の大納言は船で取りに出て、嵐にあった。『竹取物語』", at: (l) => ({ crit: 0.6 + 0.2 * l }) },
  koyasu: { id: "koyasu", name: "燕の子安貝", yomi: "つばくらめのこやすがい", luck: "大吉", src: "石上の中納言がつかんだのは、燕の古い糞だった。『竹取物語』", at: (l) => ({ first: 2 + l }) },
  takimono: { id: "takimono", name: "薫物", yomi: "たきもの", luck: "小吉", src: "いろいろな香を練り合わせた物。たいて、着物や部屋に香りをつけた", at: (l) => ({ atk: l, gem: l }) },
  sai: { id: "sai", name: "双六の賽", yomi: "すごろくのさい", luck: "小吉", src: "白河院が、思いどおりにならないとなげいた三つの物の一つ。『平家物語』巻一", at: (l) => ({ crit: 0.1 * l }) },
  mari: { id: "mari", name: "蹴鞠の鞠", yomi: "けまりのまり", luck: "小吉", src: "柏木は、蹴鞠の日に女三の宮の姿を見て恋に落ちた。『源氏物語』若菜上", at: (l) => ({ first: 1, atk: l }) },
  saeda: { id: "saeda", name: "小枝の笛", yomi: "さえだのふえ", luck: "吉", src: "若くして討たれた平敦盛が、腰にさしていた笛。『平家物語』巻九", at: (l) => ({ atk: 3 + l, gem: l }) },
  fusego: { id: "fusego", name: "伏籠", yomi: "ふせご", luck: "吉", src: "中に入れておいた雀の子を、犬君が逃がしてしまった。『源氏物語』若紫", at: (l) => ({ ward: 0.3, atk: 2 + l }) },
  kakuremino: { id: "kakuremino", name: "隠れ蓑", yomi: "かくれみの", luck: "吉", src: "着ると姿が見えなくなる蓑。鬼の宝とされた", at: (l) => ({ guard: 1, crit: 0.1 * l }) },
  sessho: { id: "sessho", name: "殺生石", yomi: "せっしょうせき", luck: "大吉", src: "九尾の狐が石になったもの。近づく生き物の命をうばう。能『殺生石』", at: (l) => ({ first: 2, atk: 2 + 2 * l }) },
  seizan: { id: "seizan", name: "青山", yomi: "せいざん", luck: "大吉", src: "平経正が、都落ちのとき仁和寺に返した琵琶の名器。『平家物語』巻七", at: (l) => ({ gem: 12 + 4 * l, atk: 2 + l }) },
  kagami: { id: "kagami", name: "八咫鏡", yomi: "やたのかがみ", luck: "超大吉", src: "天の岩戸にかくれた天照大神を、外へさそい出した鏡。三種の神器の一つ。『古事記』", at: (l) => ({ crit: 0.6 + 0.2 * l, guard: 2, ward: 0.5 }) },
  magatama: { id: "magatama", name: "八尺瓊勾玉", yomi: "やさかにのまがたま", luck: "超大吉", src: "天の岩戸の前で、榊の枝にかけられた玉。三種の神器の一つ。『古事記』", at: (l) => ({ atk: 10 + 3 * l, gem: 10 }) },
  kusuri: { id: "kusuri", name: "不死の薬", yomi: "ふしのくすり", luck: "超大吉", src: "かぐや姫が帝に残したが、いちばん高い山の上で焼かれた。『竹取物語』", at: (l) => ({ guard: 3, first: 2 + l, atk: 2 * l }) },
};
/** 宝物の今の力（段と、金・ダイヤの分） */
export function trPower(s: HyakkiSave, id: TreasureId): Power {
  const p = TREASURES[id].at(trLv(s, id));
  return { ...p, atk: (p.atk ?? 0) + vAtk(vrOf(s, id)) };
}
export const trLv = (s: HyakkiSave, id: TreasureId) => Math.min(MAX_TR, s.tr[id]);
const r1 = (n: number) => Math.round(n * 10) / 10;
export function powerText(p: Power) {
  const out: string[] = [];
  if (p.atk) out.push(`攻撃+${p.atk}`);
  if (p.pct) out.push(`攻撃+${p.pct}%`);
  if (p.crit) out.push(`会心の倍率+${r1(p.crit)}`);
  if (p.back) out.push(`奪い返しの倍率+${r1(p.back)}`);
  if (p.guard) out.push(`「まだ」でも${p.guard}回は連が切れない`);
  if (p.first) out.push(`最初の${p.first}枚は必ず会心`);
  if (p.ward) out.push(`強敵の回復を${Math.round(p.ward * 100)}%減らす`);
  if (p.gem) out.push(`戦いのあと霊玉+${p.gem}`);
  return out.join("、");
}
/** 蔵の力（%）：武器か宝物を1種類持つごとに1、金の版は+1、ダイヤの版は+2 */
export const storePct = (s: HyakkiSave) => ITEM_IDS.reduce((a, id) => a + (ownItem(s, id) ? 1 : 0) + (s.vr[id] & 1 ? 1 : 0) + (s.vr[id] & 2 ? 2 : 0), 0);
export const setFull = (s: HyakkiSave, x: SetDef) => x.ids.every((id) => ownItem(s, id));
/** 今の武器2本・宝物・蔵・組を合わせた強さ。2本目は、強みだけを足す（攻撃の数字は1本目のもの） */
export function loadout(s: HyakkiSave) {
  const w = WEAPONS[s.eq];
  const w2 = s.eq2 ? WEAPONS[s.eq2] : null;
  const ps: Power[] = [...(s.tq ? [trPower(s, s.tq)] : []), ...SETS.filter((x) => setFull(s, x)).map((x) => x.power)];
  const sum = (k: keyof Power) => ps.reduce((a, p) => a + (p[k] ?? 0), 0);
  const v = vrOf(s, s.eq);
  const up = (id: WeaponId | "") => (id && awake(s, id) ? AWAKE.crit : 0);
  const weapon: Weapon = {
    ...w,
    color: v ? VARIANTS[v].color : w.color,
    every: Math.min(w.every, w2?.every ?? 9),
    crit: Math.max(w.crit + up(s.eq), (w2?.crit ?? 0) + up(s.eq2)) + sum("crit"),
    back: Math.max(w.back, w2?.back ?? 0) + sum("back"),
    guard: w.guard + (w2?.guard ?? 0) + sum("guard"),
    first: Math.max(w.first, w2?.first ?? 0) + sum("first"),
  };
  const ids = s.eq2 ? [s.eq, s.eq2] : [s.eq];
  const store = storePct(s);
  const plain = weaponAtk(s, s.eq) + sum("atk");
  const set = sum("pct");
  return { weapon, ids, atk: Math.round(plain * (1 + (store + set) / 100)), plain, store, set, gem: sum("gem"), ward: ids.includes("uzuchi") ? 1 : Math.min(1, sum("ward")) };
}
/** 今の装備が、その相手の弱点か */
export const isWeakTo = (s: HyakkiSave, foe: FoeId) => WEAK[foe].ids.some((id) => id === s.eq || id === s.eq2);

/** 今日の無料のおみくじ：その日の最初の戦いを終えると1回引ける */
export const freeDraw = (s: HyakkiSave, today: string) => s.day === today && s.free !== today;
export const canDraw = (s: HyakkiSave, today: string) => freeDraw(s, today) || gemsOf(s) >= DRAW_COST;
/** 今おみくじに入っている物。妖怪や強敵からもらう武器は、もう持っているときだけ入る */
export const inBox = (s: HyakkiSave, id: ItemId) => !isWeapon(id) || DRAW_WEAPONS.includes(id) || s.lv[id] > 0;
export const isWeapon = (id: ItemId): id is WeaponId => id in WEAPONS;
export const itemOf = (id: ItemId): Weapon | Treasure => (isWeapon(id) ? WEAPONS[id] : TREASURES[id]);
export const ownItem = (s: HyakkiSave, id: ItemId) => (isWeapon(id) ? s.lv[id] : s.tr[id]) > 0;
/** v＝今回出た版、refund＝もう最高の段で、代わりに返した霊玉 */
export type Drawn = { id: ItemId; luck: Luck; v: Variant; lv: number; fresh: boolean; refund: number };
export function drawOmikuji(today: string): Drawn | null {
  let res: Drawn | null = null;
  updateHyakki((s) => {
    if (!canDraw(s, today)) return {};
    const free = freeDraw(s, today);
    const n = s.draws + 1;
    const r = Math.random() * 100;
    const luck: Luck =
      r < LUCK["超大吉"] || n - s.top >= PITY_TOP ? "超大吉"
      : r < LUCK["超大吉"] + LUCK["大吉"] || n - s.big >= PITY ? "大吉"
      : r < 100 - LUCK["小吉"] ? "吉" : "小吉";
    const pool = ITEM_IDS.filter((id) => itemOf(id).luck === luck && inBox(s, id));
    const id = pool[Math.floor(Math.random() * pool.length)];
    const q = Math.random() * 100;
    const v: Variant = q < VARIANTS[2].rate ? 2 : q < VARIANTS[2].rate + VARIANTS[1].rate ? 1 : 0;
    const w = isWeapon(id);
    const fresh = !ownItem(s, id);
    const had = w ? lvOf(s, id) : trLv(s, id);
    const refund = had >= (w ? MAX_LV : MAX_TR) ? REFUND : 0;
    res = { id, luck, v, lv: refund ? had : had + 1, fresh, refund };
    return {
      // 最高の段になったあとは数えない
      ...(refund ? {} : w ? { wd: { ...s.wd, [id]: s.wd[id] + 1 } } : { tr: { ...s.tr, [id]: s.tr[id] + 1 } }),
      vr: { ...s.vr, [id]: s.vr[id] | v },
      draws: n,
      paid: s.paid + (free ? 0 : 1),
      free: free ? today : s.free,
      big: luck === "大吉" || luck === "超大吉" ? n : s.big,
      top: luck === "超大吉" ? n : s.top,
      got: s.got + refund,
      // 初めての宝物は、そのまま身につける
      ...(w || s.tq ? {} : { tq: id, tqAt: Date.now() }),
    };
  });
  return res;
}

/* ---------- 武器ごとの強み（2本持っていれば、どちらも効く） ---------- */
export const MOON = [["新月", 1], ["三日月", 1.3], ["半月", 1.7], ["満月", 2.5]] as const;
/** すばやい答えとみなす秒数（カードはめくるまで、タイプは意味1つごと） */
export const FAST = { card: 4, type: 10 };
/** combo＝今回を入れた連、right＝この戦いの正解の数（今回も）、hits＝今の相手に当てた数（今回も）、hp＝相手の残り体力の割合 */
export type EdgeAt = { combo: number; right: number; hits: number; hp: number; back: boolean; large: boolean; weak: boolean; known: boolean; fast: boolean };
/** mul＝いつもかかる倍率、plain＝会心でないときの倍率、floor＝この倍率より下にならない、sure＝必ず会心 */
export type Edge = { mul: number; plain: number; floor: number; sure: boolean };
export function edgeOf(ids: WeaponId[], c: EdgeAt): Edge {
  const e: Edge = { mul: 1, plain: 1, floor: 1, sure: false };
  for (const id of ids) {
    if (id === "onimaru" && c.weak && !c.back) e.sure = true;
    if (id === "nuboko" && !c.known && !c.back) e.mul *= 1.8;
    if (id === "shishio" && c.large) e.mul *= 1.5;
    if (id === "kusanagi") e.mul *= 1 + 0.06 * Math.min(10, c.combo);
    if (id === "juzumaru") e.mul *= 1 + 0.05 * c.right;
    if (id === "yoshitsune" && c.fast) e.mul *= 1.4;
    if (id === "nukemaru" && c.right % 3 === 0) e.mul *= 2;
    if (id === "mikazuki") e.mul *= MOON[(c.right - 1) % 4][1];
    if (id === "ohabari" && c.hp <= 0.5) e.mul *= 1.7;
    if (id === "iwatoshi") e.plain = 1.5;
    if (id === "yoichi" && c.hits === 1) e.floor = Math.max(e.floor, 4);
    if (id === "raijodo" && c.combo % 5 === 0) e.floor = Math.max(e.floor, 6);
  }
  return e;
}
/** 次の1枚に、武器の強みがどう効くかを短く知らせる（saved＝大典太で戻る連） */
export function edgeNotes(ids: WeaponId[], c: EdgeAt, saved: number): { text: string; good: boolean }[] {
  return ids.flatMap((id) => {
    const on = (text: string) => [{ text, good: true }];
    const off = (text: string) => [{ text, good: false }];
        switch (id) {
      case "onimaru": return c.weak && !c.back ? on("苦手の語　必ず会心") : [];
      case "nuboko": return !c.known && !c.back ? on("新しい語　1.8倍") : [];
      case "shishio": return c.large ? on("大物　1.5倍") : [];
      case "kusanagi": return c.combo > 1 ? on(`連　攻撃+${6 * Math.min(10, c.combo)}%`) : [];
      case "juzumaru": return on(`珠${c.right}つ　攻撃+${5 * c.right}%`);
      case "yoshitsune": return off("すばやく答えれば1.4倍");
      case "nukemaru": return c.right % 3 === 0 ? on("次は、もう一太刀") : [];
      case "mikazuki": {
        const [name, x] = MOON[(c.right - 1) % 4];
        return x > 1 ? on(`${name}　${x}倍`) : off(name);
      }
      case "ohabari": return c.hp <= 0.5 ? on("とどめ　1.7倍") : [];
      case "yoichi": return c.hits === 1 ? on("最初の一矢　4倍") : [];
      case "raijodo": return c.combo % 5 === 0 ? on("次は雷　6倍") : off(`雷　あと${5 - (c.combo % 5)}連`);
      case "odenta": return saved > 0 ? on(`次の正解で${saved}連が戻る`) : [];
      default: return [];
    }
  });
}

/**
 * 1枚ぶんの攻撃。combo＝今回を入れた連、idx＝何枚目か（0から）、back＝奪われた語を取り返したとき、
 * sure＝必ず会心、edge＝武器ごとの強み、mul＝弱点・しかけ・奥義などの倍率
 */
export function strike(w: Weapon, atk: number, { combo, idx, back, sure, edge, mul }: { combo: number; idx: number; back: boolean; sure: boolean; edge: Edge; mul: (big: boolean) => number }) {
  const crit = sure || edge.sure || edge.floor > 1 || combo % w.every === 0 || (!back && idx < w.first);
  const m = Math.max(crit ? w.crit : 1, back ? w.back : 1, edge.floor);
  return { dmg: Math.round(atk * m * edge.mul * (m > 1 ? 1 : edge.plain) * mul(m > 1)), big: m > 1, crit };
}
/** 霊玉：覚えた・取り返した1語、妖怪を倒したとき、その日の最初の戦い */
export const GEM = { word: 2, kill: 30, boss: 80, day: 20 };

/* ---------- 官位（一度でも正解した単語の数で決まる。今までの記録から計算するだけで、保存はしない） ---------- */
const K = "一二三四五六七八";
export const RANKS: string[] = ["少初位下", "少初位上", "大初位下", "大初位上"];
for (let n = 8; n >= 4; n--) for (const a of ["従", "正"]) for (const b of ["下", "上"]) RANKS.push(`${a}${K[n - 1]}位${b}`);
for (let n = 3; n >= 1; n--) for (const a of ["従", "正"]) RANKS.push(`${a}${K[n - 1]}位`);
const need = (i: number) => Math.round(0.714 * i * i);
export function rankOf(known: number) {
  let i = 0;
  while (i < RANKS.length - 1 && known >= need(i + 1)) i++;
  const top = i === RANKS.length - 1;
  return { i, name: RANKS[i], next: top ? null : RANKS[i + 1], left: top ? 0 : need(i + 1) - known, pct: top ? 1 : (known - need(i)) / (need(i + 1) - need(i)) };
}
/** 「まだ」を正直に押しても位が下がらないように、一度でも正解した語を数える */
export const learnedTotal = (p: ProgressMap) => [...p.values()].filter((x) => x.correct_count > 0 || isKnown(x)).length;

/* ---------- 出題 ---------- */
export const HAND = 10;
/** 意味をタイプして戦うときの攻撃の倍率（カードより難しい分） */
export const TYPE_BOOST = 1.5;
/** タイプの「一発勝負」（1回まちがえたら「まだ」になる）のときの倍率 */
export const ONCE_BOOST = 2;
/** タイプで答えられる語（読みだけを問う語は意味をタイプできない） */
export const typable = (w: Word) => w.means.length > 0 && w.ask !== "yomi";
/** 例文の戦いで使える語（古文は、例文の中の〈 〉で囲んだ語の意味を答える） */
export const hasEx = (w: Word) => w.means.length > 0 && !!w.ex?.yaku;
export type HandKind = "" | "weak" | "ghost" | "ex";
/**
 * 1戦の語（ふつうは10語、強敵は15語）。苦手3割・番号順でまだの語5割・しばらく見ていない覚えた語2割 を目安に、足りない分はまだの語から先に補う。
 * 苦手の中に怨霊がいれば、2語まで先に出す（souls＝今日まだ正解していない怨霊）。typed は、意味をタイプできる語だけにする
 */
export function pickHand(book: BookId, progress: ProgressMap, { kind = "", size = HAND, typed = false, souls = [] }: { kind?: HandKind; size?: number; typed?: boolean; souls?: Word[] } = {}): Word[] {
  const ok = (w: Word) => (kind === "ex" ? hasEx(w) : typed ? typable(w) : w.means.length > 0);
  const gs = shuffle(souls.filter(ok));
  if (kind === "ghost") return gs.slice(0, size);
  const all = headwords(book).filter(ok);
  const weak = weightedByProgress(all.filter((w) => progress.get(w.n)?.is_weak), progress);
  if (kind === "weak") return weak.slice(0, size);
  const top = gs.slice(0, 2);
  const rest = weak.filter((w) => !top.includes(w));
  const fresh = all.filter((w) => !isKnown(progress.get(w.n)) && !progress.get(w.n)?.is_weak);
  const known = weightedByProgress(all.filter((w) => isKnown(progress.get(w.n)) && !top.includes(w)), progress);
  const a = Math.round(size * 0.3) - top.length;
  const b = Math.round(size * 0.5);
  const c = size - a - b - top.length;
  const out = [...top, ...rest.slice(0, a), ...fresh.slice(0, b), ...known.slice(0, c)];
  for (const w of [...fresh.slice(b), ...rest.slice(a), ...known.slice(c)]) {
    if (out.length >= size) break;
    out.push(w);
  }
  return shuffle(out);
}

/* ---------- 怨霊：3回以上まちがえて、まだ苦手の語。日をあけて3回正解すると成仏する ---------- */
export const GHOST = { miss: 3, days: 3, gem: 20 };
/** 怨霊なら、これまでに正解した日の数（0〜2）。怨霊でなければ null */
export function ghostOf(s: HyakkiSave, p?: WordProgress): number | null {
  if (!p) return null;
  const e = s.gh[p.word_no];
  const done = e ? e[0] % GHOST.days : 0;
  if (done > 0) return done;
  return p.is_weak && p.wrong_count - (e?.[2] ?? 0) >= GHOST.miss ? 0 : null;
}
/** 今日はもう正解したか */
export const ghostToday = (s: HyakkiSave, n: number, today: string) => s.gh[n]?.[1] === today;
export const ghostsIn = (s: HyakkiSave, book: BookId, progress: ProgressMap) =>
  headwords(book).flatMap((w) => {
    const done = w.means.length > 0 ? ghostOf(s, progress.get(w.n)) : null;
    return done === null ? [] : [{ w, done }];
  });
/** 怨霊に正解したときの記録 */
export function calmGhost(s: HyakkiSave, p: WordProgress, today: string): { gh: HyakkiSave["gh"]; freed: boolean } | null {
  if (ghostOf(s, p) === null || ghostToday(s, p.word_no, today)) return null;
  const e = s.gh[p.word_no];
  const n = (e?.[0] ?? 0) + 1;
  const freed = n % GHOST.days === 0;
  return { gh: { ...s.gh, [p.word_no]: [n, today, freed ? p.wrong_count : (e?.[2] ?? 0)] }, freed };
}

/* ---------- 百物語：1話ずつ強くなる。1戦のうちに倒しきれば次の話へ ---------- */
export const TOWER = { gem: 5, ten: 100 };
const TENS: FoeId[] = ["nue", "shuten", "orochi", "mukade", "dojoji", "ushioni"];
export function towerAt(n: number): { id: FoeId; max: number; armor: boolean } {
  const ten = n % 10 === 0;
  const hp = 60 + 0.55 * n ** 2.25;
  return { id: n === TOWER_TOP ? "andon" : ten ? TENS[(n / 10 - 1) % TENS.length] : YOKAI[(n - 1 - Math.floor(n / 10)) % YOKAI.length].id, max: Math.round((hp * (ten ? 1.2 : 1)) / 10) * 10, armor: ten };
}
const ANDON = { name: "青行灯", yomi: "あおあんどん", src: "百物語が終わると現れるという。鳥山石燕『今昔百鬼拾遺』" };
export const foeInfo = (id: FoeId): { name: string; yomi: string; src: string } =>
  id === "andon" ? ANDON : ((BOSSES as Partial<Record<FoeId, Boss>>)[id] ?? RAIDS.find((r) => r.id === id) ?? YOKAI.find((y) => y.id === id)!);

/* ---------- 週がわりの大妖怪：1週間のあいだ、減らした体力がそのまま残る ---------- */
export const RAID = { quarter: 40, kill: 150, first: 2 };
export const raidMax = (lv: number) => Math.round((3000 * 1.4 ** Math.min(lv, 20)) / 100) * 100;
/** その週の月曜日 */
export const weekOf = (today: string) => {
  const d = parseDayKey(today);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
};
export function raidNow(s: HyakkiSave, today: string) {
  const w = weekOf(today);
  const r = s.raid.w === w ? s.raid : { w, lv: s.rk, dmg: 0, day: "" };
  const m = parseDayKey(w);
  const week = Math.round(Date.UTC(m.getFullYear(), m.getMonth(), m.getDate()) / 6048e5);
  const max = raidMax(r.lv);
  return { ...r, foe: RAIDS[week % RAIDS.length], max, dead: r.dmg >= max, left: 7 - ((parseDayKey(today).getDay() + 6) % 7) };
}
/** 大妖怪にダメージを与えたあとの記録と、もらえる霊玉（体力が4分の1減るごと・倒したとき） */
export function hitRaid(s: HyakkiSave, today: string, dmg: number): { patch: Partial<HyakkiSave>; gain: number } {
  const r = raidNow(s, today);
  const d = Math.min(r.max, Math.max(r.dmg, dmg));
  const q = (x: number) => Math.floor((x / r.max) * 4);
  const won = d >= r.max && !r.dead;
  return { patch: { raid: { w: r.w, lv: r.lv, dmg: d, day: today }, ...(won ? { rk: s.rk + 1 } : {}) }, gain: (q(d) - q(r.dmg)) * RAID.quarter + (won ? RAID.kill : 0) };
}

/* ---------- 今日の依頼：日ごとに3つ ---------- */
export function questsOf(today: string): Quest[] {
  // 日付から決めるので、どの端末でも同じ依頼になる
  let h = 2166136261;
  for (const c of today) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = [...QUESTS];
  const out: Quest[] = [];
  while (out.length < 3) {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}
export const questCount = (s: HyakkiSave, today: string, q: Quest) => (s.q.d === today ? Math.min(q.goal, s.q.c[q.id]) : 0);
/** 依頼の数を進める。combo は大きい方、ほかは足す。done＝今回終わった依頼、gain＝もらえる霊玉 */
export function tally(s: HyakkiSave, today: string, add: Partial<Record<QuestId, number>>): { q: HyakkiSave["q"]; done: Quest[]; gain: number } {
  const was = s.q.d === today ? s.q.c : cleanHyakki({}).q.c;
  const c = { ...was };
  for (const [k, v] of Object.entries(add) as [QuestId, number][]) c[k] = k === "combo" ? Math.max(c[k], v) : c[k] + v;
  const qs = questsOf(today);
  const done = qs.filter((x) => was[x.id] < x.goal && c[x.id] >= x.goal);
  const all = done.length > 0 && qs.every((x) => c[x.id] >= x.goal);
  return { q: { d: today, c }, done, gain: done.length * QUEST_GEM + (all ? QUEST_ALL : 0) };
}

/* ---------- 九尾の狐の問い ---------- */
export type Riddle = { mean: string; words: Word[]; ok: number };
/** もう答えた語の意味を見せて、2つの語のどちらかを当てさせる。意味が重なる語は並べない */
export function makeRiddle(book: BookId, done: Word[]): Riddle | null {
  const all = headwords(book).filter((w) => w.means.length > 0);
  for (const w of shuffle(done.filter((x) => x.means.length > 0))) {
    const mean = splitMean(w.means[0]).text.replace(/《[^》]*》/g, "").trim();
    const alike = all.filter((x) => x.word !== w.word && x.pos === w.pos);
    for (const x of shuffle(alike.length > 5 ? alike : all.filter((y) => y.word !== w.word)).slice(0, 8)) {
      if (judgeAnswer(mean, x.means).fresh.length) continue;
      const ok = Math.random() < 0.5 ? 0 : 1;
      return { mean, words: ok ? [x, w] : [w, x], ok };
    }
  }
  return null;
}

/* ---------- 保存（端末とアカウント） ---------- */
const KEY = "kobun-game:hyakki";
const EMPTY = cleanHyakki({});
let cache: HyakkiSave | null = null;
const listeners = new Set<() => void>();
function read(): HyakkiSave {
  if (cache) return cache;
  try {
    cache = cleanHyakki(JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    cache = EMPTY;
  }
  return cache;
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  const reload = () => {
    cache = null;
    fn();
  };
  const onStorage = (e: StorageEvent) => e.key === KEY && reload();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CLOUD_SYNCED, reload);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CLOUD_SYNCED, reload);
  };
}
export function updateHyakki(fn: (s: HyakkiSave) => Partial<HyakkiSave>) {
  const s = read();
  cache = cleanHyakki({ ...s, ...fn(s) });
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  cloudMirror(KEY, cache);
  listeners.forEach((l) => l());
}
export function useHyakki() {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  // 2本目に持っている武器を1本目にしたら、入れかえる
  const equip = useCallback((id: WeaponId) => updateHyakki((x) => ({ eq: id, eq2: x.eq2 === id ? x.eq : x.eq2, eqAt: Date.now() })), []);
  const second = useCallback((id: WeaponId) => updateHyakki((x) => ({ eq2: x.eq2 === id ? "" : id, eqAt: Date.now() })), []);
  const awaken = useCallback((id: WeaponId) => updateHyakki((x) => (!awake(x, id) && lvOf(x, id) >= MAX_LV && gemsOf(x) >= AWAKE.cost ? { aw: { ...x.aw, [id]: 1 } } : {})), []);
  const forge = useCallback(
    (id: WeaponId) =>
      updateHyakki((x) => (x.lv[id] > 0 && lvOf(x, id) < MAX_LV && gemsOf(x) >= upCost(x.lv[id]) ? { lv: { ...x.lv, [id]: x.lv[id] + 1 } } : {})),
    [],
  );
  const wear = useCallback((id: TreasureId) => updateHyakki((x) => (x.tr[id] > 0 ? { tq: id, tqAt: Date.now() } : {})), []);
  return { s, equip, second, forge, awaken, wear };
}
