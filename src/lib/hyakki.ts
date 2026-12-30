"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CLOUD_SYNCED, cloudMirror } from "./cloud-store";
import { alike } from "./answer-match";
import { BREAK, UNHAUNT, breakers, CHARMS, DARES, DUOS, DUO_AT, JUTSU, JUTSU_GEM, JUTSU_IDS, GOLD, KI, LIMIT_PITY, LIMIT_RATE, bossCap, dareCap, QUESTS, QUEST_ALL, QUEST_DAY, QUEST_GEMS, RAIDS, SETS, TALES, TALE_RATE, TO_END, WEAK, WEAK_MUL, ougiOf, type Duo, type DareKind, type Rule, type FoeId, type JutsuId, type Ougi, type Power, type Quest, type SetDef, type Charm, type Tale } from "./hyakki-data";
import { BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, DWELL, ITEM_IDS, LIMITED, MAX_LV, STAGE_WEAPONS, TOWER_TOP, TREASURE_IDS, WEAPON_IDS, cleanHyakki, type BossId, type HyakkiSave, type ItemId, type QuestId, type TreasureId, type WeaponId, type YokaiId } from "./hyakki-save";
import { distractors } from "./distractors";
import { quizMeans } from "./quiz-mean";
import { daysSince, isKnown, type ProgressMap, type WordProgress } from "./progress";
import { dueWords, type RecallMap } from "./recall";
import { reviewPool } from "./review";
import { addDays, dayKey, parseDayKey } from "./streak";
import { agedByProgress } from "./weight";
import { booksOf, isKeigo, headwords, saysOf, shuffle, splitMean, evenByBook, type Books, type Word } from "./words";

export * from "./hyakki-data";
export type { QuestId } from "./hyakki-save";
export { TOWER_TOP, BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, ITEM_IDS, LIMITED, MAX_LV, STAGE_WEAPONS, TREASURE_IDS, WEAPON_IDS, type BossId, type HyakkiSave, type ItemId, type TreasureId, type WeaponId, type YokaiId };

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
/** 決まった番号からいつも同じ妖術を選ぶ。1つめは倒すまでの枚数が増えるもの（1つだけのときは、どれか） */
export function jutsuPick(seed: number, n: number): JutsuId[] {
  if (n <= 0) return [];
  const hard = JUTSU_IDS.filter((id) => JUTSU[id].hard);
  const soft = JUTSU_IDS.filter((id) => !JUTSU[id].hard);
  if (n === 1) return [JUTSU_IDS[(seed * 3) % JUTSU_IDS.length]];
  const a = (seed * 2) % soft.length;
  return [hard[seed % hard.length], ...[soft[a], soft[(a + 1 + (seed % (soft.length - 1))) % soft.length]].slice(0, n - 1)];
}
/** いつもの妖怪は、2周目から1つ・5周目から2つ・11周目から3つ */
export const yokaiJutsu = (stage: number) => jutsuPick(stage, stage < 5 ? 0 : stage < 20 ? 1 : stage < 50 ? 2 : 3);
/** 百物語は、11話から1つ・41話から2つ・71話から3つ */
export const towerJutsu = (n: number) => jutsuPick(n + 2, n < 11 ? 0 : n < 41 ? 1 : n < 71 ? 2 : 3);
/** 強敵は、2回目から1つ・4回目から2つ・7回目から3つ */
export const bossJutsu = (id: BossId, beaten: number): JutsuId[] => ({ nue: ["narisumashi", "mikiri", "bunshin"], shuten: ["hitokuchi", "kekkai", "noroi"], orochi: ["oowaza", "saisei", "fuin"] } as const)[id].slice(0, beaten < 1 ? 0 : beaten < 3 ? 1 : beaten < 6 ? 2 : 3);
/** 大妖怪は、倒した週のあとから1つ・3回倒すと2つ（体力が残るので、再生はない） */
export const raidJutsu = (id: FoeId, lv: number): JutsuId[] => (id === "mukade" ? (["teshita", "kakushi"] as const) : id === "dojoji" ? (["ikiryo", "noroi"] as const) : (["oowaza", "mikiri"] as const)).slice(0, lv < 1 ? 0 : lv < 3 ? 1 : 2);
/** 「変身」のあとの姿 */
export const turnInto = (id: FoeId): FoeId => {
  const k = YOKAI.findIndex((y) => y.id === id);
  return k < 0 ? id : YOKAI[(k + 2) % YOKAI.length].id;
};
/** 「変身」で姿を変えているか（体力が半分以下） */
export const turned = (js: readonly JutsuId[], hp: number, max: number) => js.includes("henshin") && hp <= max / 2;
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
  yumi: { ...base, id: "yumi", luck: "小吉", bow: true, name: "桃の弓", yomi: "もものゆみ", atk: 10, kata: "くせなし", src: "大晦日の宮中行事「追儺」で、鬼を追いはらうのに使った弓", color: "#ff8ea6" },
  higekiri: { ...base, id: "higekiri", luck: "吉", name: "髭切", yomi: "ひげきり", atk: 12, every: 2, crit: 2.6, kata: "会心", src: "渡辺綱が、美女に化けた鬼の腕を斬った源氏の刀。『平家物語』剣巻", color: "#ff2f4e" },
  kogitsune: { ...base, id: "kogitsune", luck: "吉", name: "小狐丸", yomi: "こぎつねまる", atk: 15, back: 2, every: 2, crit: 2.8, kata: "奪い返し", src: "刀鍛冶の三条宗近が、稲荷の狐に手伝ってもらって打った刀。能『小鍛冶』", color: "#ff9a5c" },
  onimaru: { ...base, id: "onimaru", luck: "大吉", name: "鬼丸", yomi: "おにまる", atk: 16, crit: 2.5, kata: "苦手つぶし", src: "北条時政の夢に出て苦しめた小鬼を斬った刀。『太平記』", color: "#b79cf0" },
  kogarasu: { ...base, id: "kogarasu", luck: "大吉", name: "小烏丸", yomi: "こがらすまる", atk: 18, every: 2, crit: 3, kata: "霊玉", src: "大きな烏が運んできたと伝わる、平家の宝の刀", color: "#8fa2d8" },
  shishio: { ...base, id: "shishio", luck: "大吉", name: "獅子王", yomi: "ししおう", atk: 17, every: 2, crit: 2.5, kata: "大物", src: "鵺を退治した源頼政が、ほうびにもらった刀。『平家物語』", color: "#ffc94d" },
  hizamaru: { ...base, id: "hizamaru", luck: "吉", name: "膝丸", yomi: "ひざまる", atk: 16, every: 2, guard: 2, crit: 2.5, kata: "守り", src: "土蜘蛛を斬って「蜘蛛切」とよばれた源氏の刀。『平家物語』剣巻", color: "#46d8d0" },
  dojigiri: { ...base, id: "dojigiri", luck: "超大吉", name: "童子切", yomi: "どうじぎり", atk: 40, every: 2, crit: 4, kata: "一撃", src: "源頼光が大江山の酒呑童子を斬ったと伝わる刀", color: "#ff6fae" },
  kusanagi: { ...base, id: "kusanagi", luck: "超大吉", name: "草薙剣", yomi: "くさなぎのつるぎ", atk: 41, every: 2, kata: "連", src: "ヤマタノオロチの尾から出た剣。三種の神器の一つ。『古事記』", color: "#8fe0b8" },
  // ここから下は、おみくじでしか出ない
  uzuchi: { ...base, id: "uzuchi", luck: "小吉", name: "卯槌", yomi: "うづち", atk: 13, guard: 1, kata: "魔よけ", src: "正月の最初の卯の日に、魔よけとして贈った小さな槌。『枕草子』にも出てくる", color: "#ffb86b" },
  kuwa: { ...base, id: "kuwa", luck: "小吉", bow: true, name: "桑の弓", yomi: "くわのゆみ", atk: 10, first: 4, kata: "先手", src: "男の子が生まれると、蓬の矢で天地四方を射て出世を願った。『平家物語』巻三", color: "#b9d873" },
  yoshitsune: { ...base, id: "yoshitsune", luck: "小吉", bow: true, name: "義経の弓", yomi: "よしつねのゆみ", atk: 13, kata: "すばやさ", src: "海に落とした弱い弓を、敵に笑われまいと命がけで拾った。『平家物語』巻十一", color: "#7cc4ff" },
  iwatoshi: { ...base, id: "iwatoshi", luck: "吉", name: "岩融", yomi: "いわとおし", atk: 17, kata: "つらぬく", src: "武蔵坊弁慶が振るったと伝わる大きな薙刀", color: "#ffd0a8" },
  yoichi: { ...base, id: "yoichi", luck: "吉", bow: true, name: "与一の弓", yomi: "よいちのゆみ", atk: 13, crit: 2.5, kata: "一矢", src: "那須与一が、ゆれる小舟の扇を一矢で射落とした。『平家物語』巻十一", color: "#ff5d5d" },
  nukemaru: { ...base, id: "nukemaru", luck: "吉", name: "抜丸", yomi: "ぬけまる", atk: 12, kata: "追い打ち", src: "ひとりでに鞘から抜けて、平忠盛をねらう大蛇を追いはらった刀。『平治物語』", color: "#9be3a5" },
  raijodo: { ...base, id: "raijodo", luck: "大吉", bow: true, name: "雷上動", yomi: "らいしょうどう", atk: 17, kata: "雷", src: "源頼政が鵺を射たと伝わる弓。『源平盛衰記』", color: "#ffe45c" },
  juzumaru: { ...base, id: "juzumaru", luck: "大吉", name: "数珠丸", yomi: "じゅずまる", atk: 18, guard: 1, kata: "積み重ね", src: "日蓮が柄に数珠をかけていたと伝わる刀。天下五剣の一つ", color: "#d6b0ff" },
  odenta: { ...base, id: "odenta", luck: "大吉", name: "大典太", yomi: "おおでんた", atk: 19, every: 2, crit: 3.2, kata: "立ち直り", src: "病をなおす力があると信じられた、前田家の刀。天下五剣の一つ", color: "#ffb0b0" },
  mikazuki: { ...base, id: "mikazuki", luck: "超大吉", name: "三日月宗近", yomi: "みかづきむねちか", atk: 38, kata: "月", src: "刃に三日月の形の模様が浮かぶ、三条宗近の刀。天下五剣の一つ", color: "#a9c8ff" },
  futsu: { ...base, id: "futsu", luck: "超大吉", name: "布都御魂", yomi: "ふつのみたま", atk: 36, every: 2, guard: 1, kata: "奥義", src: "熊野で気を失った神武天皇の軍を、目ざめさせた剣。『古事記』", color: "#fff2b0" },
  ohabari: { ...base, id: "ohabari", luck: "超大吉", name: "天之尾羽張", yomi: "あめのおはばり", atk: 40, crit: 3, kata: "とどめ", src: "イザナギが、火の神カグツチを斬った剣。『古事記』", color: "#ff7a3d" },
  nuboko: { ...base, id: "nuboko", luck: "超大吉", name: "天沼矛", yomi: "あめのぬぼこ", atk: 38, every: 2, kata: "新しい語", src: "イザナギとイザナミが海をかき回し、したたるしずくで島を作った矛。『古事記』", color: "#6fe8ff" },
  azusa: { ...base, id: "azusa", luck: "小吉", bow: true, name: "梓弓", yomi: "あずさゆみ", atk: 11, kata: "二の矢", src: "梓の木で作った弓。「梓弓ま弓つき弓年を経て」とよまれた。『伊勢物語』二十四段", color: "#d9a06a" },
  ayame: { ...base, id: "ayame", luck: "小吉", name: "菖蒲の太刀", yomi: "あやめのたち", atk: 13, kata: "一太刀", src: "菖蒲は悪いものをはらうとされ、端午の節句には、菖蒲で飾った太刀も作られた", color: "#8f9bff" },
  yagen: { ...base, id: "yagen", luck: "吉", name: "薬研藤四郎", yomi: "やげんとうしろう", atk: 14, kata: "無傷", src: "切腹しようとした主人の腹は切らず、投げると鉄の薬研をつらぬいたと伝わる短刀", color: "#7fd6c2" },
  tonbo: { ...base, id: "tonbo", luck: "吉", name: "蜻蛉切", yomi: "とんぼきり", atk: 15, kata: "後半", src: "刃にとまった蜻蛉が二つに切れたと伝わる、本多忠勝の槍", color: "#ff8f5a" },
  nikkari: { ...base, id: "nikkari", luck: "大吉", name: "にっかり青江", yomi: "にっかりあおえ", atk: 17, kata: "苦い思い出", src: "にっかりと笑う女の幽霊を斬ると、翌朝、石灯籠が切れていたと伝わる刀", color: "#9fe0ff" },
  shichishi: { ...base, id: "shichishi", luck: "大吉", name: "七支刀", yomi: "しちしとう", atk: 17, kata: "枝の数", src: "枝が左右に3本ずつ出た剣。石上神宮に伝わり、『日本書紀』の「七枝刀」とされる", color: "#e0c36a" },
  heshikiri: { ...base, id: "heshikiri", luck: "大吉", name: "へし切長谷部", yomi: "へしきりはせべ", atk: 18, every: 2, kata: "勢い", src: "織田信長が、棚の下にかくれた者を、棚ごと圧し切ったと伝わる刀", color: "#ff5f7a" },
  ikutachi: { ...base, id: "ikutachi", luck: "超大吉", name: "生太刀", yomi: "いくたち", atk: 37, every: 2, kata: "忘れない", src: "オオクニヌシが、根の国のスサノオのもとから持ち帰った太刀。『古事記』", color: "#7dffb0" },
  makako: { ...base, id: "makako", luck: "超大吉", bow: true, name: "天之麻迦古弓", yomi: "あめのまかこゆみ", atk: 36, every: 2, kata: "高まり", src: "地上へつかわされたアメノワカヒコが、天の神から授かった弓。『古事記』", color: "#ffe9a0" },
  // ここから下は、妖術や挑戦に合わせて足した物（どの妖術を消すかは hyakki-data.ts の BREAK）
  hama: { ...base, id: "hama", luck: "小吉", bow: true, name: "破魔弓", yomi: "はまゆみ", atk: 13, kata: "魔を射る", src: "正月に、「はま」という丸い的を射る遊びに使った弓。のちに、魔よけの飾りになった", color: "#ffe3a0" },
  akuta: { ...base, id: "akuta", luck: "小吉", bow: true, name: "芥川の弓", yomi: "あくたがわのゆみ", atk: 12, guard: 1, kata: "番をする", src: "「男、弓、胡簶を負ひて、戸口にをり」。だが女は、もう鬼に食われていた。『伊勢物語』六段", color: "#a7c4e8" },
  haya: { ...base, id: "haya", luck: "吉", name: "猪早太の刀", yomi: "いのはやたのかたな", atk: 15, kata: "とどめ", src: "源頼政の家来。矢に当たって落ちた鵺に駆けより、続けて九回刺した。『平家物語』巻四", color: "#ff9470" },
  sanko: { ...base, id: "sanko", luck: "吉", name: "三鈷杵", yomi: "さんこしょ", atk: 15, kata: "法力", src: "密教の仏具。弘法大師が唐から投げると、高野山の木に刺さっていた。『今昔物語集』巻十一", color: "#ffd35c" },
  kotsuren: { ...base, id: "kotsuren", luck: "吉", name: "小通連", yomi: "しょうとうれん", atk: 15, kata: "出ばな", src: "鈴鹿山の鈴鹿御前が持つとされる宝の剣。坂上田村麻呂の鬼退治の物語に出てくる", color: "#86e6d8" },
  ima: { ...base, id: "ima", luck: "吉", name: "今剣", yomi: "いまのつるぎ", atk: 14, kata: "急所", src: "源義経の守り刀。三条宗近が打ち、鞍馬寺にあったという。『義経記』", color: "#ffb3c7" },
  tametomo: { ...base, id: "tametomo", luck: "大吉", bow: true, name: "為朝の弓", yomi: "ためとものゆみ", atk: 19, every: 2, crit: 2.5, kata: "射ぬく", src: "源為朝の矢は、一人の体をつらぬいて、後ろの一人にまで届いた。『保元物語』", color: "#ff7b52" },
  hidesato: { ...base, id: "hidesato", luck: "大吉", bow: true, name: "俵藤太の弓", yomi: "たわらとうだのゆみ", atk: 18, kata: "三の矢", src: "二本はね返されても、三本目の矢で大百足の眉間を射ぬいた。『俵藤太物語』", color: "#c7e26a" },
  tadamori: { ...base, id: "tadamori", luck: "大吉", name: "忠盛の木太刀", yomi: "ただもりのきだち", atk: 19, kata: "抜かない刀", src: "平忠盛は、銀箔をはった木の刀をちらつかせ、一度も斬らずに宮中の闇討ちを防いだ。『平家物語』巻一", color: "#dfe6f2" },
  tomoe: { ...base, id: "tomoe", luck: "大吉", name: "巴の大太刀", yomi: "ともえのおおだち", atk: 18, every: 2, kata: "加勢", src: "巴は木曾義仲といっしょに戦い、「一人当千の兵者」とたたえられた。『平家物語』巻九", color: "#ff86a8" },
  hateki: { ...base, id: "hateki", luck: "超大吉", name: "破敵剣", yomi: "はてきのけん", atk: 38, every: 2, kata: "妖術破り", src: "宮中に置かれた霊剣。火事で焼け、安倍晴明が作り直しにかかわったと伝わる", color: "#ffcf5a" },
  goshin: { ...base, id: "goshin", luck: "超大吉", name: "護身剣", yomi: "ごしんのけん", atk: 42, every: 2, crit: 3.3, guard: 2, kata: "身を守る", src: "破敵剣と一そろいの霊剣。日や月、星の模様がきざまれていたと伝わる", color: "#9fd4ff" },
  // ここから下は、物語のおみくじの限定（期間は hyakki-data.ts の TALES）。計算は bite・haunt・pierce
  makuragami: { ...base, id: "makuragami", luck: "超大吉", name: "枕上の太刀", yomi: "まくらがみのたち", atk: 40, every: 2, kata: "物の怪", src: "夢でおそわれ、灯も消えた夜、源氏が引き抜いてそばに置いた太刀。『源氏物語』夕顔", color: "#c08bff" },
  noto: { ...base, id: "noto", luck: "超大吉", name: "能登殿の大長刀", yomi: "のとどののおおなぎなた", atk: 44, every: 2, kata: "左右の手", src: "壇ノ浦で、能登守教経が大太刀と大長刀を左右の手に持って戦った。『平家物語』巻十一", color: "#ff4b3a" },
  nata: { ...base, id: "nata", luck: "超大吉", name: "竹取の鉈", yomi: "たけとりのなた", atk: 40, every: 2, kata: "黄金の竹", src: "翁は竹を切るたびに、黄金の入った竹を見つけて豊かになった。道具の名は書かれていない。『竹取物語』", color: "#ffe14d" },
  senbon: { ...base, id: "senbon", luck: "超大吉", name: "弁慶の千本太刀", yomi: "べんけいのせんぼんだち", atk: 39, kata: "千本", src: "弁慶は太刀を千本集めようとして、あと1本のところで義経に負けた。『義経記』巻三", color: "#ffb347" },
  moroya: { ...base, id: "moroya", luck: "超大吉", bow: true, name: "もろ矢の弓", yomi: "もろやのゆみ", atk: 40, every: 2, crit: 2.5, kata: "ただ一矢", src: "「初心の人、二つの矢を持つことなかれ」。後の矢をたよって、初めの矢をおろそかにするから。『徒然草』第九十二段", color: "#7df0d0" },
  totsuka: { ...base, id: "totsuka", luck: "超大吉", name: "十拳剣", yomi: "とつかのつるぎ", atk: 39, every: 2, kata: "最後の一太刀", src: "スサノオがヤマタノオロチを切り散らした、長い剣。尾を切ったとき刃が欠け、中から草薙剣が出た。『古事記』", color: "#5fd0ff" },
  michinaga: { ...base, id: "michinaga", luck: "超大吉", bow: true, name: "道長の弓", yomi: "みちながのゆみ", atk: 38, crit: 3.5, kata: "言ったとおり", src: "「道長が家より帝・后が立つはずなら、この矢当たれ」と言って射ると、まん中に当たった。『大鏡』", color: "#ff9de0" },
  hari: { ...base, id: "hari", luck: "超大吉", name: "針の刀", yomi: "はりのかたな", atk: 35, every: 2, kata: "体の中から", src: "一寸法師が、針に麦わらの柄と鞘を付けた刀。鬼に飲まれても、目から飛び出して戦った。『御伽草子』", color: "#e8f1ff" },
};
export const isLimited = (id: ItemId) => LIMITED.includes(id as WeaponId);
/** 画面に出す運（限定の武器は「限定」） */
export const luckName = (id: ItemId) => (isLimited(id) ? "限定" : itemOf(id).luck);
export const atkOf = (id: WeaponId, lv: number) => WEAPONS[id].atk + Math.max(0, lv - 1) * 2;
/** 今の段。霊玉で強化した分に、おみくじでまた出た回数を足す（おみくじ限定の武器は、最初の1回で手に入る） */
export const lvOf = (s: HyakkiSave, id: WeaponId) => Math.min(MAX_LV, s.lv[id] + (DRAW_WEAPONS.includes(id) ? Math.max(0, s.wd[id] - 1) : s.wd[id]));

/* ---------- 金とダイヤ：どの武器・宝物にも、低い割合で出る特別な版。両方そろうと虹（3）になる ---------- */
export type Variant = 0 | 1 | 2 | 3;
/** mul＝武器の攻撃の倍率（段と覚醒の分もふくめて掛ける）、atk＝宝物に足す攻撃。虹はくじから直には出ない（rate 0）。「あまりに強くしすぎないで」「もうちょい強くしてもいいかも」と言われ、ダイヤの2割増しほどにしてある */
export const VARIANTS = { 1: { name: "金", rate: 4, mul: 1.5, atk: 10, color: "#ffd34d" }, 2: { name: "ダイヤ", rate: 1, mul: 2, atk: 25, color: "#a5f3ff" }, 3: { name: "虹", rate: 0, mul: 2.4, atk: 35, color: "#ff9fe5" } } as const;
/** 超大吉と限定で、金・ダイヤが出る割合（%）。同じ物が何十回に1回しか出ないので、ふつうの割合では虹にまず届かない。片方だけ持っていれば、必ずもう片方になる */
export const TOP_VR = { 1: 20, 2: 10 } as const;
/** 持っている版。保存（vr）は金が1・ダイヤが2の足し算なので、両方あればそのまま3＝虹になる */
export const vrOf = (s: HyakkiSave, id: ItemId) => (s.vr[id] & 3) as Variant;
/**
 * 覚醒：最高の段の武器を、霊玉と鬼神の角（大嶽丸が落とす）で2回まで変える。
 * cost・horn＝その段階にするのに要る分、atk・crit＝その段階で足される合計。2段階目は、気が満ちた状態で戦いが始まる
 */
export const AWAKE = [
  { name: "", pre: "", cost: 0, horn: 0, atk: 0, crit: 0 },
  { name: "覚醒", pre: "真・", cost: 300, horn: 1, atk: 10, crit: 0.5 },
  { name: "極覚醒", pre: "極・", cost: 700, horn: 2, atk: 30, crit: 1.5 },
] as const;
export const MAX_AW = AWAKE.length - 1;
/** 覚醒の段階（0〜2） */
export const awake = (s: HyakkiSave, id: WeaponId) => s.aw[id];
/** 戦いを始めるときの気 */
export const kiFrom = (up: number) => (up >= MAX_AW ? KI : 0);
const awSum = (n: number, k: "cost" | "horn") => AWAKE.slice(1, n + 1).reduce((a, x) => a + x[k], 0);
export const weaponName = (s: HyakkiSave, id: WeaponId) => AWAKE[awake(s, id)].pre + WEAPONS[id].name;
export const weaponAtk = (s: HyakkiSave, id: WeaponId, up = awake(s, id), lv = lvOf(s, id)) => {
  const v = vrOf(s, id);
  return Math.round((atkOf(id, lv) + AWAKE[up].atk) * (v ? VARIANTS[v].mul : 1));
};
/* ---------- 武器の思い出：1本目に持って覚えた語の数で、攻撃が少し上がる ---------- */
export const MEMORY = [[10, 2], [30, 4], [70, 6], [150, 8], [300, 10]] as const;
export const memoryPct = (s: HyakkiSave, id: WeaponId) => MEMORY.reduce((a, [n, x]) => (s.mm[id] >= n ? x : a), 0);

/* ---------- 合成：別の武器の効果を、弱めて1本目に移す（2本目の武器とは別に効く） ---------- */
export const FUSE_COST = 600;
/** 移した効果の強さ。2倍の効果なら、1+(2-1)×0.2＝1.2倍。いちばん強い装備で平均+19%（0.12で+12%、0.25で+24%）。「もう少し強く」と言われて0.12から上げた（12-29） */
export const FUSE = 0.2;
/** 移せる武器＝効果が倍率だけの武器で、もう片方と別の、持っている物 */
export const fusable = (s: HyakkiSave, id: WeaponId) => FLY.filter((x) => x !== id && s.lv[x] > 0);
export const canFuse = (s: HyakkiSave, id: WeaponId, x: WeaponId) => s.lv[id] > 0 && fusable(s, id).includes(x) && s.fz[id]?.id !== x && gemsOf(s) >= FUSE_COST;
export const fuse = (id: WeaponId, x: WeaponId) => updateHyakki((s) => (canFuse(s, id, x) ? { fz: { ...s.fz, [id]: { at: Date.now(), id: x } }, fzn: s.fzn + 1 } : {}));

/** 次の段へ強化するのに要る霊玉 */
export const upCost = (lv: number) => 30 * lv;
const spentOn = (lv: number) => (30 * lv * (lv - 1)) / 2;
export const gemsOf = (s: HyakkiSave) => Math.max(0, s.got - WEAPON_IDS.reduce((a, id) => a + spentOn(s.lv[id]) + awSum(s.aw[id], "cost"), 0) - s.paid * DRAW_COST - s.fzn * FUSE_COST);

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
/** at＝数字で足す力、fx＝条件つきの効果の説明（計算は edgeOf など） */
export type Treasure = { id: TreasureId; name: string; yomi: string; luck: Luck; src: string; at: (lv: number) => Power; fx?: (lv: number) => string };
export const TREASURES: Record<TreasureId, Treasure> = {
  hiogi: { id: "hiogi", name: "檜扇", yomi: "ひおうぎ", luck: "小吉", src: "檜のうすい板をつないだ扇。貴族の女性が顔をかくすのにも使った", at: (l) => ({ atk: 1 + l }) },
  kai: { id: "kai", name: "貝合わせの貝", yomi: "かいあわせのかい", luck: "小吉", src: "対になる貝をさがす遊びに使った、絵をかいた蛤", at: (l) => ({ back: 0.1 * l, atk: l }), fx: (l) => `「なりすまし」を見抜くと、次の攻撃が${FX.kai(l)}倍（ふつうは2倍）` },
  misu: { id: "misu", name: "御簾", yomi: "みす", luck: "小吉", src: "「香炉峰の雪いかならむ」と問われた清少納言が、高く上げさせたすだれ。『枕草子』", at: (l) => ({ ward: 0.1 + 0.1 * l, atk: l }) },
  fumi: { id: "fumi", name: "薄様の文", yomi: "うすようのふみ", luck: "小吉", src: "うすい和紙に書いた手紙。花の枝に結びつけて贈った", at: (l) => ({ gem: 2 + 2 * l, atk: l }) },
  biwa: { id: "biwa", name: "玄象", yomi: "げんじょう", luck: "吉", src: "宮中の琵琶の名器。盗まれて、羅城門の上で鬼が弾いていた。『今昔物語集』", at: (l) => ({ crit: 0.4 + 0.1 * l }) },
  kozuchi: { id: "kozuchi", name: "打出の小槌", yomi: "うちでのこづち", luck: "吉", src: "一寸法師の背を伸ばした、鬼の宝。『御伽草子』", at: (l) => ({ gem: 10 + 5 * l }) },
  hagoromo: { id: "hagoromo", name: "天の羽衣", yomi: "あまのはごろも", luck: "吉", src: "着ると人の心を忘れてしまう、月の都の衣。『竹取物語』", at: (l) => ({ guard: 1, atk: 3 + l }) },
  eda: { id: "eda", name: "蓬莱の玉の枝", yomi: "ほうらいのたまのえだ", luck: "大吉", src: "くらもちの皇子は職人ににせ物を作らせたが、ばれた。『竹取物語』", at: (l) => ({ atk: 6 + 2 * l }) },
  hachi: { id: "hachi", name: "仏の御石の鉢", yomi: "ほとけのみいしのはち", luck: "大吉", src: "石作の皇子は、山寺のすすけた鉢を持っていった。『竹取物語』", at: (l) => ({ guard: 2, atk: 5 + 2 * l }) },
  kawagoromo: { id: "kawagoromo", name: "火鼠の皮衣", yomi: "ひねずみのかわごろも", luck: "大吉", src: "阿倍の右大臣が買った物は、火をつけるとめらめら焼けた。『竹取物語』", at: (l) => ({ ward: 0.5, atk: 5 + 2 * l }) },
  tama: { id: "tama", name: "龍の首の珠", yomi: "たつのくびのたま", luck: "大吉", src: "大伴の大納言は船で取りに出て、嵐にあった。『竹取物語』", at: (l) => ({ crit: 0.6 + 0.2 * l }) },
  koyasu: { id: "koyasu", name: "燕の子安貝", yomi: "つばくらめのこやすがい", luck: "大吉", src: "石上の中納言がつかんだのは、燕の古い糞だった。『竹取物語』", at: (l) => ({ first: 2 + l, crit: 0.1 + 0.1 * l }) },
  takimono: { id: "takimono", name: "薫物", yomi: "たきもの", luck: "小吉", src: "いろいろな香を練り合わせた物。たいて、着物や部屋に香りをつけた", at: (l) => ({ atk: l, gem: l }) },
  sai: { id: "sai", name: "双六の賽", yomi: "すごろくのさい", luck: "小吉", src: "白河院が、思いどおりにならないとなげいた三つの物の一つ。『平家物語』巻一", at: (l) => ({ crit: 0.1 * l }) },
  mari: { id: "mari", name: "蹴鞠の鞠", yomi: "けまりのまり", luck: "小吉", src: "柏木は、蹴鞠の日に女三の宮の姿を見て恋に落ちた。『源氏物語』若菜上", at: (l) => ({ first: 1, atk: l }) },
  saeda: { id: "saeda", name: "小枝の笛", yomi: "さえだのふえ", luck: "吉", src: "若くして討たれた平敦盛が、腰にさしていた笛。『平家物語』巻九", at: (l) => ({ atk: 3 + l, gem: l }) },
  fusego: { id: "fusego", name: "伏籠", yomi: "ふせご", luck: "吉", src: "中に入れておいた雀の子を、犬君が逃がしてしまった。『源氏物語』若紫", at: (l) => ({ ward: 0.3, atk: 3 + l }) },
  kakuremino: { id: "kakuremino", name: "隠れ蓑", yomi: "かくれみの", luck: "吉", src: "着ると姿が見えなくなる蓑。鬼の宝とされた", at: (l) => ({ guard: 1, crit: 0.3 + 0.1 * l }) },
  sessho: { id: "sessho", name: "殺生石", yomi: "せっしょうせき", luck: "大吉", src: "九尾の狐が石になったもの。近づく生き物の命をうばう。能『殺生石』", at: (l) => ({ first: 2, atk: 2 + 2 * l }) },
  seizan: { id: "seizan", name: "青山", yomi: "せいざん", luck: "大吉", src: "平経正が、都落ちのとき仁和寺に返した琵琶の名器。『平家物語』巻七", at: (l) => ({ gem: 12 + 4 * l, atk: 4 + 2 * l }) },
  kagami: { id: "kagami", name: "八咫鏡", yomi: "やたのかがみ", luck: "超大吉", src: "天の岩戸にかくれた天照大神を、外へさそい出した鏡。三種の神器の一つ。『古事記』", at: (l) => ({ crit: 0.8 + 0.2 * l, guard: 2, ward: 0.5, atk: 6 + 2 * l }) },
  magatama: { id: "magatama", name: "八尺瓊勾玉", yomi: "やさかにのまがたま", luck: "超大吉", src: "天の岩戸の前で、榊の枝にかけられた玉。三種の神器の一つ。『古事記』", at: (l) => ({ atk: 10 + 3 * l, gem: 10 }), fx: (l) => `攻撃+${FX.magatama(l)}%` },
  kusuri: { id: "kusuri", name: "不死の薬", yomi: "ふしのくすり", luck: "超大吉", src: "かぐや姫が帝に残したが、いちばん高い山の上で焼かれた。『竹取物語』", at: (l) => ({ guard: 3, first: 2 + l, atk: 9 + 2 * l }) },
  suzuri: { id: "suzuri", name: "硯箱", yomi: "すずりばこ", luck: "小吉", src: "「つれづれなるままに、日ぐらし硯にむかひて」。『徒然草』の書き出し", at: () => ({}), fx: (l) => `「タイプ」で戦うと攻撃+${FX.suzuri(l)}%` },
  yugao: { id: "yugao", name: "夕顔の扇", yomi: "ゆうがおのおうぎ", luck: "小吉", src: "香をたきしめた白い扇に、夕顔の花をのせて源氏に差し出した。『源氏物語』夕顔", at: () => ({}), fx: (l) => `最初の3枚が${FX.yugao(l)}倍` },
  karagoromo: { id: "karagoromo", name: "唐衣", yomi: "からころも", luck: "吉", src: "「から衣きつつなれにしつましあれば」。かきつばたの5字をよみこんだ歌。『伊勢物語』東下り", at: () => ({}), fx: (l) => `3連から攻撃+${FX.karagoromo(l)}%` },
  tosa: { id: "tosa", name: "土佐日記", yomi: "とさにっき", luck: "吉", src: "紀貫之が、女のふりをして、土佐から都までの旅を1日も欠かさずつづった日記", at: () => ({}), fx: (l) => `学習の連続日数1日につき攻撃+2%（${FX.tosa(l)}%まで）` },
  tamate: { id: "tamate", name: "玉手箱", yomi: "たまてばこ", luck: "大吉", src: "浦島が竜宮でもらい、最後に開けた箱。『御伽草子』", at: () => ({}), fx: (l) => `最後の3枚が${FX.tamate(l)}倍` },
  tobiume: { id: "tobiume", name: "飛梅の枝", yomi: "とびうめのえだ", luck: "大吉", src: "菅原道真をしたって、都から大宰府まで飛んだと伝わる梅。「東風吹かば」の歌は『大鏡』にもある", at: (l) => ({ atk: 5 + 2 * l }), fx: () => "「まだ」で連が切れても、半分は残る" },
  nyoi: { id: "nyoi", name: "如意宝珠", yomi: "にょいほうじゅ", luck: "超大吉", src: "願いを思いどおりにかなえるという玉。龍王が持つとされた", at: (l) => ({ atk: 8 + 2 * l }), fx: () => "奥義を出しても、気が2つ残る" },
  tokusa: { id: "tokusa", name: "十種神宝", yomi: "とくさのかんだから", luck: "超大吉", src: "ニギハヤヒが天から持って降りたという、十の宝。『先代旧事本紀』", at: (l) => ({ atk: 7 + 2 * l }), fx: (l) => `蔵の力が${FX.tokusa(l)}倍` },
  momo: { id: "momo", name: "桃の実", yomi: "もものみ", luck: "小吉", src: "イザナギは、桃の実を三つ投げて、黄泉の国の追っ手を追いはらった。『古事記』", at: (l) => ({ atk: 1 + l }) },
  katashiro: { id: "katashiro", name: "人形", yomi: "ひとがた", luck: "小吉", src: "けがれを移して流す人形。須磨の浜で、源氏は舟に乗せて海に流した。『源氏物語』須磨", at: (l) => ({ crit: 0.1 * l, gem: l }) },
  hiuchi: { id: "hiuchi", name: "火打石", yomi: "ひうちいし", luck: "吉", src: "野に火をつけられたヤマトタケルは、袋の火打石で向かい火をつけて助かった。『古事記』", at: () => ({}), fx: (l) => `体力が半分以下の相手に攻撃+${FX.hiuchi(l)}%` },
  keshi: { id: "keshi", name: "芥子", yomi: "けし", luck: "吉", src: "祈祷の火にくべた芥子の香りが、六条御息所の着物にしみついて取れなかった。『源氏物語』葵", at: (l) => ({ atk: 3 + l, crit: 0.1 }), fx: () => "「生霊」が憑いても攻撃が下がらない" },
  fue: { id: "fue", name: "保昌の笛", yomi: "やすまさのふえ", luck: "吉", src: "藤原保昌が笛を吹いて歩くと、盗賊の袴垂は、どうしても切りかかれなかった。『今昔物語集』巻二十五", at: (l) => ({ guard: 1, crit: 0.3 + 0.1 * l }) },
  sugi: { id: "sugi", name: "しるしの杉", yomi: "しるしのすぎ", luck: "吉", src: "稲荷の神からたまわる、ご利益のしるしの杉の枝。『更級日記』にも出てくる", at: (l) => ({ gem: 3 + 2 * l }), fx: (l) => `金色の狐が出る割合が${GOLD.rate * 100}%から${FX.sugi(l)}%に` },
  emaki: { id: "emaki", name: "百鬼夜行絵巻", yomi: "ひゃっきやぎょうえまき", luck: "大吉", src: "古い道具の妖怪たちが、夜の都をねり歩くようすをえがいた、室町時代の絵巻", at: (l) => ({ atk: l }), fx: (l) => `相手の妖術1つにつき攻撃+${FX.emaki(l)}%` },
  shoma: { id: "shoma", name: "照魔鏡", yomi: "しょうまきょう", luck: "大吉", src: "化けた妖怪の本当の姿を映し出すという、伝説の鏡", at: (l) => ({ atk: 3 + 2 * l }) },
  darani: { id: "darani", name: "尊勝陀羅尼", yomi: "そんしょうだらに", luck: "超大吉", src: "藤原常行は百鬼夜行に出会ったが、乳母が着物の襟に縫いこんだこのお経のおかげで助かった。『今昔物語集』巻十四", at: (l) => ({ atk: 4 + 3 * l, guard: 1 }), fx: () => "相手の妖術を、いちばん手ごわいもの1つ消す" },
};
/** 条件つきの宝物の効果の大きさ（段ごと） */
const FX = {
  suzuri: (l: number) => 8 + 4 * l,
  yugao: (l: number) => r1(1.4 + 0.1 * l),
  karagoromo: (l: number) => 12 + 4 * l,
  tosa: (l: number) => 10 + 4 * l,
  tamate: (l: number) => r1(1.7 + 0.2 * l),
  tokusa: (l: number) => r1(1.6 + 0.3 * l),
  kai: (l: number) => r1(2.4 + 0.2 * l),
  hiuchi: (l: number) => 15 + 5 * l,
  emaki: (l: number) => 6 + 3 * l,
  magatama: (l: number) => 6 + 3 * l,
  sugi: (l: number) => 8 + 2 * l,
};
/** 宝物の今の力（段と、金・ダイヤ・虹の分） */
export function trPower(s: HyakkiSave, id: TreasureId): Power {
  const p = TREASURES[id].at(trLv(s, id));
  const v = vrOf(s, id);
  return { ...p, atk: (p.atk ?? 0) + (v ? VARIANTS[v].atk : 0) };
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
/** 宝物の今の力の説明 */
export const trText = (s: HyakkiSave, id: TreasureId) => [TREASURES[id].fx?.(Math.max(1, trLv(s, id))), BREAK[id] && `${BREAK[id].map((j) => `「${JUTSU[j].name}」`).join("")}が効かない`, powerText(trPower(s, id))].filter(Boolean).join("、");
/** 蔵の力（%）：武器・宝物・護符を1種類持つごとに1、金の版は+1、ダイヤの版は+2 */
export const storePct = (s: HyakkiSave) => s.ch.length + ITEM_IDS.reduce((a, id) => a + (ownItem(s, id) ? 1 : 0) + (s.vr[id] & 1 ? 1 : 0) + (s.vr[id] & 2 ? 2 : 0), 0);
export const setFull = (s: HyakkiSave, x: SetDef) => x.ids.every((id) => ownItem(s, id));
/** 装備した2本の相棒の技 */
export const duoOf = ({ eq, eq2 }: Pick<Gear, "eq" | "eq2">): Duo | null => DUOS.find(({ ids: [a, b] }) => (a === eq && b === eq2) || (a === eq2 && b === eq)) ?? null;
/** 宿した語の倍率：3倍から、前にまちがえた回数1回ごとに+0.5倍（5倍まで）。宿したときの回数で決まり、あとからまちがえても増えない */
export const dwellMul = (wrong: number) => Math.min(5, 3 + 0.5 * wrong);
/**
 * 覚えた語の中から、前によくまちがえた語を、装備している武器に自動で宿す（1本に3つまで）。忘れた語は抜け、装備を変えれば語もついていく。
 * 倍率は、初めて宿したときのまちがいの回数のまま（わざとまちがえて強くできないように）
 */
export function autoDwell(words: Word[], progress: ProgressMap) {
  // 学習記録がまだ無いとき・読み込めなかったときは、宿した語を外さない
  if (progress.size === 0) return;
  const s = read();
  const old = new Map(Object.values(s.yd).flatMap((d) => d.ws));
  const list = words
    .filter((w) => w.means.length > 0 && isKnown(progress.get(w.n)))
    .map((w): [number, number] => [w.n, old.get(w.n) ?? progress.get(w.n)?.wrong_count ?? 0])
    .sort((a, b) => Math.min(b[1], 4) - Math.min(a[1], 4) || Number(old.has(b[0])) - Number(old.has(a[0])) || a[0] - b[0]);
  const yd: HyakkiSave["yd"] = {};
  let same = true;
  for (const id of WEAPON_IDS) {
    const k = id === s.eq ? 0 : id === s.eq2 ? 1 : -1;
    const ws = k < 0 ? [] : list.slice(k * DWELL, (k + 1) * DWELL);
    const was = s.yd[id];
    if (JSON.stringify(ws) === JSON.stringify(was?.ws ?? [])) {
      if (was) yd[id] = was;
      continue;
    }
    same = false;
    yd[id] = { at: Date.now(), ws };
  }
  if (!same) updateHyakki(() => ({ yd }));
}
/** いま宿っている語（強い順に、武器1本につき3つまで）。語は装備についていくので、どの武器にあるかは見ない */
export const dwellers = (s: HyakkiSave, weapons: number) => new Map(Object.values(s.yd).flatMap((d) => d.ws).sort((a, b) => b[1] - a[1]).slice(0, weapons * DWELL));
/* ---------- 助動詞の護符 ---------- */
export const charmOf = (id: string) => CHARMS.find((x) => x.id === id);
/** ドリルで全部正解した種類の護符を渡す。一度もらえば、あとでまちがえてもなくならない。返すのは、今回もらった分 */
export function giveCharms(ids: string[]): Charm[] {
  let got: Charm[] = [];
  updateHyakki((s) => {
    got = CHARMS.filter((x) => ids.includes(x.id) && !s.ch.includes(x.id));
    // はじめの1枚は、そのまま身につける
    return got.length ? { ch: [...s.ch, ...got.map((x) => x.id)], ...(s.fu || s.ch.length ? {} : { fu: got[0].id, fuAt: Date.now() }) } : {};
  });
  return got;
}
/** 身につける・外す（1枚だけ） */
export const wearCharm = (id: string) => updateHyakki((s) => (s.ch.includes(id) ? { fu: s.fu === id ? "" : id, fuAt: Date.now() } : {}));
/** 装備：武器2本と宝物2つ */
export type Gear = Pick<HyakkiSave, "eq" | "eq2" | "tq" | "tq2">;
export const gearOf = ({ eq, eq2, tq, tq2 }: Gear): Gear => ({ eq, eq2, tq, tq2 });
const POWERS = ["atk", "pct", "crit", "back", "guard", "first", "gem", "ward"] as const;
const addUp = (ps: Power[]): Power => Object.fromEntries(POWERS.map((k) => [k, ps.reduce((a, p) => a + (p[k] ?? 0), 0)]));
/** 装備を変えても変わらない分（蔵と組、霊玉の数、飛んでくる武器）。たくさんの装備を比べるときは、一度だけ計算して使いまわす */
/** 竹取の鉈：いつも上がる攻撃（%）と、霊玉5個ごとの1%を足せる上限 */
const GOLD_MIN = 70;
const GOLD_MORE = 60;
const freshBase = (s: HyakkiSave) => ({ gold: GOLD_MIN + Math.min(GOLD_MORE, Math.floor(gemsOf(s) / 5)), fly: FLY.filter((id) => s.lv[id] > 0), store: storePct(s), sets: addUp(SETS.filter((x) => setFull(s, x)).map((x) => x.power)) });
const BASES = new WeakMap<HyakkiSave, ReturnType<typeof freshBase>>();
function kitBase(s: HyakkiSave) {
  let b = BASES.get(s);
  if (!b) BASES.set(s, (b = freshBase(s)));
  return b;
}
/** 針の刀が刺す、残り体力の割合（ふつう・金・ダイヤ・虹）。攻撃の倍率とちがって体力の多い相手ほど効くので、虹でもダイヤより上げない */
const STAB = [0.2, 0.3, 0.4, 0.4] as const;
/** 2本目の武器の攻撃のうち、足される割合（ふつう・覚醒・極覚醒）。0だと、2本目に持った武器は段も覚醒も効かず、育てていない小吉と同じになる */
export const SECOND = [0.3, 0.35, 0.4] as const;
/** 武器2本・宝物2つ・蔵・組を合わせた強さ。攻撃の数字は1本目のものに、2本目の一部（SECOND）を足す */
export function loadout(s: HyakkiSave, gear: Gear = s, basis = kitBase(s)) {
  const { eq, eq2 } = gear;
  const w = WEAPONS[eq];
  const w2 = eq2 ? WEAPONS[eq2] : null;
  const worn = [gear.tq, gear.tq2].filter((x): x is TreasureId => !!x);
  const fu = s.fu;
  const ps: Power[] = [...worn.map((id) => trPower(s, id)), basis.sets, charmOf(fu)?.power ?? {}];
  const sum = (k: keyof Power) => ps.reduce((a, p) => a + (p[k] ?? 0), 0);
  const v = vrOf(s, eq);
  const up = (id: WeaponId | "") => (id ? AWAKE[awake(s, id)].crit : 0);
  const weapon: Weapon = {
    ...w,
    color: v ? VARIANTS[v].color : w.color,
    every: Math.min(w.every, w2?.every ?? 9),
    crit: Math.max(w.crit + up(eq), (w2?.crit ?? 0) + up(eq2)) + sum("crit"),
    back: Math.max(w.back, w2?.back ?? 0) + sum("back"),
    guard: w.guard + (w2?.guard ?? 0) + sum("guard"),
    first: Math.max(w.first, w2?.first ?? 0) + sum("first"),
  };
  const ids = eq2 ? [eq, eq2] : [eq];
  const tl = Object.fromEntries(worn.map((id) => [id, trLv(s, id)])) as Partial<Record<TreasureId, number>>;
  const store = Math.round(basis.store * (tl.tokusa ? FX.tokusa(tl.tokusa) : 1));
  const mem = memoryPct(s, eq);
  // 移した効果は、同じ武器を2本目に持っているあいだは重ならない
  const mix = s.fz[eq] && s.fz[eq].id !== eq2 ? s.fz[eq].id : "";
  const plain = weaponAtk(s, eq) + sum("atk") + (eq2 ? Math.round(weaponAtk(s, eq2) * (SECOND[awake(s, eq2)] + 0.5 * (Number(fu === "su") + Number(ids.includes("tomoe"))))) : 0);
  const set = sum("pct");
  // 武器に宿した語と、その倍率。相棒の技は、見つけるまで目安に入れない（組み合わせを教えてしまわないように）
  const em = new Map([...dwellers(s, ids.length)].map(([n, wrong]) => [n, dwellMul(wrong)] as const));
  const duo = duoOf(gear);
  return { weapon, ids, mix: mix as WeaponId | "", mem, tl, fu, stab: ids.includes("hari") ? STAB[vrOf(s, "hari")] : 0, gold: basis.gold, hoard: basis.fly.filter((id) => !ids.includes(id)), em, duo, met: !!duo && s.pl.includes(duo.id), up: awake(s, eq), atk: Math.round(plain * (1 + (store + set + mem) / 100)), plain, store, set, gem: sum("gem"), ward: ids.includes("uzuchi") ? 1 : Math.min(1, sum("ward")) };
}
export type Kit = ReturnType<typeof loadout>;
/** 今の装備が、その相手の弱点か */
export const isWeakTo = (s: Gear, foe: FoeId) => WEAK[foe].ids.some((id) => id === s.eq || id === s.eq2);

/** 今日の無料のおみくじ：その日の最初の戦いを終えると1回引ける */
export const freeDraw = (s: HyakkiSave, today: string) => s.day === today && s.free !== today;
export const canDraw = (s: HyakkiSave, today: string) => freeDraw(s, today) || gemsOf(s) >= DRAW_COST;
/** 10連。今日の無料が残っていれば、その1回分だけ安くなる */
export const TEN = 10;
export const tenCost = (s: HyakkiSave, today: string) => DRAW_COST * (freeDraw(s, today) ? TEN - 1 : TEN);
export const canTen = (s: HyakkiSave, today: string) => gemsOf(s) >= tenCost(s, today);
/** 今おみくじに入っている物。妖怪や強敵からもらう武器は、もう持っているときだけ入る。限定の武器は別に決める */
export const inBox = (s: HyakkiSave, id: ItemId) => !isWeapon(id) || (!isLimited(id) && (DRAW_WEAPONS.includes(id) || s.lv[id] > 0));
export const isWeapon = (id: ItemId): id is WeaponId => id in WEAPONS;
export const itemOf = (id: ItemId): Weapon | Treasure => (isWeapon(id) ? WEAPONS[id] : TREASURES[id]);
export const ownItem = (s: HyakkiSave, id: ItemId) => (isWeapon(id) ? s.lv[id] : s.tr[id]) > 0;
/** v＝今回出た版、refund＝もう最高の段で、代わりに返した霊玉 */
/** v＝出た版。これで金とダイヤがそろったときは 3（虹） */
export type Drawn = { id: ItemId; luck: Luck; v: Variant; lv: number; fresh: boolean; refund: number; lim: boolean; /** 天井で、選んでおいた物が出た */ wish: boolean };
/** 天井（超大吉が必ず出る回）でもらう物として選べる物：おみくじに入っている超大吉で、最高の段で虹にもなっている物は除く。限定は入れない */
export const wishable = (s: HyakkiSave) => ITEM_IDS.filter((id) => itemOf(id).luck === "超大吉" && !isLimited(id) && inBox(s, id) && (vrOf(s, id) < 3 || (isWeapon(id) ? lvOf(s, id) < MAX_LV : trLv(s, id) < MAX_TR)));
/** 選んでいる物。選べない物になったあとは、選んでいないのと同じ */
export const wishOf = (s: HyakkiSave) => wishable(s).find((id) => id === s.wt.id) ?? null;
export const wishFor = (id: ItemId | "") => updateHyakki(() => ({ wt: { at: Date.now(), id } }));
/**
 * 今日の物語と、明日の物語。日付だけで決まるので、どの端末でも同じ。
 * +1 は、3日ごとから毎日に変えたとき（12-26）に平家物語がすぐまた来たのを、12-30に1日ずらして直した分。
 * 回し方や TALES の数・順を変えるときは、最近出た物語がまた来ないかを確かめる
 */
export function taleNow(today: string): { tale: Tale; next: Tale } {
  const d = parseDayKey(today);
  const n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 1;
  return { tale: TALES[n % TALES.length], next: TALES[(n + 1) % TALES.length] };
}
/** その限定の武器が次に出るまでの日数（0＝今日出る） */
export function limitedIn(today: string, id: WeaponId): { tale: Tale; days: number } {
  const k = TALES.findIndex((x) => x.lim === id);
  return { tale: TALES[k], days: (k - TALES.indexOf(taleNow(today).tale) + TALES.length) % TALES.length };
}
/** 身につける所が空いていれば、新しい宝物をそのまま身につける */
const wearNew = (s: HyakkiSave, id: ItemId): Partial<HyakkiSave> => (isWeapon(id) || (s.tq && s.tq2) || ownItem(s, id) ? {} : { ...(s.tq ? { tq2: id } : { tq: id }), tqAt: Date.now() });
/**
 * tale＝物語のおみくじ。運の決まり方は同じで、その中の半分が物語の物になる。
 * ほかに、小吉の一部が限定の武器に変わる。LIMIT_PITY 回以内に必ず出る。
 * 限定は別に数えるので、引いても大吉以上・超大吉の「必ず出る」までの回数は戻さない
 */
export function drawOmikuji(today: string, tale: Tale | null = null): Drawn | null {
  let res: Drawn | null = null;
  updateHyakki((s) => {
    if (!canDraw(s, today)) return {};
    const free = freeDraw(s, today);
    const n = s.draws + 1;
    const r = Math.random() * 100;
    const sd = s.sd + (tale ? 1 : 0);
    const lim = !!tale && (r >= 100 - LIMIT_RATE || sd - s.sl >= LIMIT_PITY);
    // 天井：選んでおいた物があれば、それが出る
    const last = !lim && n - s.top >= PITY_TOP;
    const wish = last ? wishOf(s) : null;
    const luck: Luck =
      lim ? "超大吉"
      : r < LUCK["超大吉"] || last ? "超大吉"
      : r < LUCK["超大吉"] + LUCK["大吉"] || n - s.big >= PITY ? "大吉"
      : r < 100 - LUCK["小吉"] ? "吉" : "小吉";
    const pool = ITEM_IDS.filter((id) => itemOf(id).luck === luck && inBox(s, id));
    const mine = tale ? pool.filter((id) => tale.ids.includes(id)) : [];
    const from = mine.length > 0 && Math.random() < TALE_RATE ? mine : pool;
    const id = lim ? tale!.lim : wish ?? from[Math.floor(Math.random() * from.length)];
    const q = Math.random() * 100;
    const [gold, dia] = luck === "超大吉" ? [TOP_VR[1], TOP_VR[2]] : [VARIANTS[1].rate, VARIANTS[2].rate];
    const roll = q < dia ? 2 : q < dia + gold ? 1 : 0;
    const v = luck === "超大吉" && roll && s.vr[id] === roll ? 3 - roll : roll;
    const vr = s.vr[id] | v;
    const w = isWeapon(id);
    const fresh = !ownItem(s, id);
    const had = w ? lvOf(s, id) : trLv(s, id);
    const refund = had >= (w ? MAX_LV : MAX_TR) ? REFUND : 0;
    res = { id, luck, v: vr === 3 && s.vr[id] !== 3 ? 3 : (v as Variant), lv: refund ? had : had + 1, fresh, refund, lim, wish: !!wish };
    return {
      // 最高の段になったあとは数えない
      ...(refund ? {} : w ? { wd: { ...s.wd, [id]: s.wd[id] + 1 } } : { tr: { ...s.tr, [id]: s.tr[id] + 1 } }),
      vr: { ...s.vr, [id]: vr },
      draws: n,
      // 指名の点は、このしくみができてから引いた分だけ数える
      ...(s.nm.b < 0 ? { nm: { b: s.draws, u: 0 } } : {}),
      paid: s.paid + (free ? 0 : 1),
      sd,
      sl: lim ? sd : s.sl,
      free: free ? today : s.free,
      big: !lim && (luck === "大吉" || luck === "超大吉") ? n : s.big,
      top: !lim && luck === "超大吉" ? n : s.top,
      got: s.got + refund,
      ...wearNew(s, id),
    };
  });
  return res;
}

/* ---------- 指名：おみくじを引くたびに1点。たまった点で、好きな武器か宝物を1段もらう。金・ダイヤの版も選べる ---------- */
export type NameV = 0 | 1 | 2;
/**
 * 運ごとの点（ふつう・金・ダイヤ）。版の力は小吉でも同じ倍率なので、掛け算ではなく、小吉でも高めにする。
 * くじでは、どれか1つが金になるのが25回に1回、ダイヤが100回に1回。好きな物を選べる分、それより高い
 */
export const NAME_COST: Record<Luck | "限定", readonly [number, number, number]> = { 小吉: [10, 50, 120], 吉: [20, 70, 150], 大吉: [40, 100, 200], 超大吉: [100, 200, 300], 限定: [150, 250, 400] };
export const nameCost = (id: ItemId, v: NameV = 0) => NAME_COST[luckName(id)][v];
export const namePts = (s: HyakkiSave) => (s.nm.b < 0 ? 0 : Math.max(0, s.draws - s.nm.b - s.nm.u));
/** まだ段が上がるか（持っていない物もふくむ） */
const canGrow = (s: HyakkiSave, id: ItemId) => !ownItem(s, id) || (isWeapon(id) ? lvOf(s, id) < MAX_LV : trLv(s, id) < MAX_TR);
/** 指名できる物。金・ダイヤは、その版をまだ持っていなければ、最高の段の物でも選べる */
export const nameable = (s: HyakkiSave, v: NameV = 0) => ITEM_IDS.filter((id) => (!isWeapon(id) || DRAW_WEAPONS.includes(id) || s.lv[id] > 0) && (v ? !(s.vr[id] & v) : canGrow(s, id)));
export const canName = (s: HyakkiSave, id: ItemId, v: NameV = 0) => nameable(s, v).includes(id) && namePts(s) >= nameCost(id, v);
export const nameIt = (id: ItemId, v: NameV = 0) =>
  updateHyakki((s) =>
    canName(s, id, v)
      ? {
          ...(!canGrow(s, id) ? {} : isWeapon(id) ? { wd: { ...s.wd, [id]: s.wd[id] + 1 } } : { tr: { ...s.tr, [id]: s.tr[id] + 1 } }),
          vr: { ...s.vr, [id]: s.vr[id] | v },
          nm: { ...s.nm, u: s.nm.u + nameCost(id, v) },
          ...wearNew(s, id),
        }
      : {},
  );

/** 10回続けて引く。1回ずつ引くのと、確率も「必ず出る」までの数え方も同じ */
export function drawTen(today: string, tale: Tale | null = null): Drawn[] {
  if (!canTen(read(), today)) return [];
  return Array.from({ length: TEN }, () => drawOmikuji(today, tale)).filter((x): x is Drawn => !!x);
}

/* ---------- 武器ごとの強み（2本持っていれば、どちらも効く） ---------- */
export const MOON = [["新月", 1], ["三日月", 1.5], ["半月", 2], ["満月", 3]] as const;
/** すばやい答えとみなす秒数（カードはめくるまで、タイプは意味1つごと） */
export const FAST = { card: 4, type: 10 };
/**
 * slain＝この戦いで倒した数、crits＝この戦いで出した会心の数、lastCrit＝前の1枚が会心だったか、clean＝まだ「まだ」が出ていないか、
 * means＝語の意味の数、missed＝前にまちがえたことがあるか、idx＝何枚目か（0から）、rest＝このあと何枚あるか、streak＝学習の連続日数。
 * combo＝今回を入れた連、right＝この戦いの正解の数（今回も）、hits＝今の相手に当てた数（今回も）、hp＝相手の残り体力の割合 */
export type EdgeAt = { combo: number; right: number; hits: number; hp: number; back: boolean; large: boolean; weak: boolean; known: boolean; fast: boolean;
  /** 宿した語なら、その倍率（ほかは0） */
  host: number;
  /** 相棒の技が、この戦いでもう出たか */
  duo: boolean;
  slain: number; crits: number; lastCrit: boolean; clean: boolean; means: number; missed: boolean; idx: number; rest: number; streak: number; typed: boolean;
  /** 相手の妖術の数（消した分も数える）・急所があるか・この戦いで奥義をもう出したか */
  spells: number; vital: boolean; fired: boolean };
/** mul＝いつもかかる倍率、plain＝会心でないときの倍率、floor＝この倍率より下にならない、crit＝会心の倍率に足す分、sure＝必ず会心 */
export type Edge = { mul: number; plain: number; floor: number; crit: number; sure: boolean };
type Hold = Pick<Kit, "ids" | "tl" | "fu" | "gold" | "hoard" | "mix">;
/** この1枚で、相棒の技が出るか */
export const duoNow = ({ duo }: Pick<Kit, "duo">, c: Pick<EdgeAt, "combo" | "back" | "duo">) => (duo && !c.duo && !c.back && c.combo >= DUO_AT ? duo : null);
/** 宝物の条件つきの効果。いま効いていれば [説明, 倍率] */
function trEdges({ tl }: Hold, c: EdgeAt): [string, number][] {
  const out: [string, number][] = [];
  const pct = (name: string, n: number) => n > 0 && out.push([`${name}　攻撃+${n}%`, 1 + n / 100]);
  const times = (name: string, x: number) => out.push([`${name}　${x}倍`, x]);
  if (tl.suzuri && c.typed) pct("硯箱", FX.suzuri(tl.suzuri));
  if (tl.yugao && c.idx < 3 && !c.back) times("夕顔の扇", FX.yugao(tl.yugao));
  if (tl.karagoromo && c.combo >= 3) pct("唐衣", FX.karagoromo(tl.karagoromo));
  if (tl.tosa) pct(`連続${c.streak}日`, Math.min(FX.tosa(tl.tosa), 2 * c.streak));
  if (tl.hiuchi && c.hp <= 0.5) pct("火打石", FX.hiuchi(tl.hiuchi));
  if (tl.magatama) pct("勾玉", FX.magatama(tl.magatama));
  if (tl.emaki) pct("絵巻", FX.emaki(tl.emaki) * c.spells);
  if (tl.tamate && c.rest < 3 && !c.back) times("玉手箱", FX.tamate(tl.tamate));
  return out;
}
/** trEdges の説明の頭から、どの宝物かを引く（戦いの印の絵に使う） */
const TR_OF: [string, TreasureId][] = [["硯箱", "suzuri"], ["夕顔", "yugao"], ["唐衣", "karagoromo"], ["連続", "tosa"], ["火打石", "hiuchi"], ["絵巻", "emaki"], ["勾玉", "magatama"], ["玉手箱", "tamate"]];
/** 護符の効果。いま効いていれば [説明, 倍率]（足し算で効くものは loadout、しかけは foeMul、連は missCombo） */
function fuEdges({ fu }: Hold, c: EdgeAt): [string, number][] {
  const on = (ok: boolean, text: string, x: number): [string, number][] => (ok ? [[`「${charmOf(fu)?.name}」の護符　${text}`, x]] : []);
  switch (fu) {
    case "beshi": return on(c.idx % 4 === 3 && !c.back, "必ず会心で1.5倍", 1.5);
    case "tsunu": return on(c.rest === 0 && !c.back, "最後の1枚　3倍", 3);
    case "keri": return on(c.missed && !c.back, "1.5倍", 1.5);
    case "suiryo": return on(!c.known && !c.back, "1.5倍", 1.5);
    case "nari": return on(c.fast, "1.3倍", 1.3);
    case "ni": return on(true, `攻撃+${5 * Math.min(10, c.combo)}%`, 1 + 0.05 * Math.min(10, c.combo));
    case "shurui": return on(c.large, "1.4倍", 1.4);
    default: return [];
  }
}
/** 蔵から飛んでくる武器（弁慶の千本太刀）になれるもの：倍率だけで決まり、答える前に見せても手がかりにならないもの */
const FLY: WeaponId[] = ["shishio", "kusanagi", "juzumaru", "nukemaru", "mikazuki", "ohabari", "nuboko", "azusa", "yagen", "tonbo", "nikkari", "heshikiri", "ikutachi", "hama", "akuta", "haya", "sanko", "kotsuren", "hateki"];
const noEdge = (): Edge => ({ mul: 1, plain: 1, floor: 1, crit: 0, sure: false });
/** 武器ごとの強みを e に足す。装備を選ぶとき何十万回も呼ぶので、全部の武器を順に調べず、その武器の分だけを動かす */
const BITE_OF: Partial<Record<WeaponId, (e: Edge, c: EdgeAt, k: Hold) => void>> = {
  onimaru: (e, c) => { if (c.weak && !c.back) e.sure = true; },
  nuboko: (e, c) => { if (!c.known && !c.back) e.mul *= 2.3; },
  shishio: (e, c) => { if (c.large) e.mul *= 2; },
  kusanagi: (e, c) => { e.mul *= 1 + 0.1 * Math.min(10, c.combo); },
  juzumaru: (e, c) => { e.mul *= 1 + 0.05 * c.right; },
  yoshitsune: (e, c) => { if (c.fast) e.mul *= 1.4; },
  nukemaru: (e, c) => { if (c.right % 3 === 0) e.mul *= 2; },
  mikazuki: (e, c) => { e.mul *= MOON[(c.right - 1) % 4][1]; },
  ohabari: (e, c) => { if (c.hp <= 0.5) e.mul *= 2.4; },
  dojigiri: (e, c) => { if (c.hp > 0.5) e.mul *= 1.5; },
  goshin: (e) => { e.mul *= 1.3; },
  iwatoshi: (e) => { e.plain = 2; },
  yoichi: (e, c) => { if (c.hits === 1) e.floor = Math.max(e.floor, 3.5); },
  raijodo: (e, c) => { if (c.combo % 5 === 0) e.floor = Math.max(e.floor, 6); },
  azusa: (e, c) => { if (c.lastCrit) e.mul *= 1.5; },
  ayame: (e, c) => { if (c.means === 1) e.mul *= 1.8; },
  yagen: (e, c) => { if (c.clean && !c.back) e.mul *= 2; },
  tonbo: (e, c) => { if (c.idx >= 5 && !c.back) e.mul *= 1.7; },
  nikkari: (e, c) => { if (c.missed && !c.back) e.mul *= 2; },
  shichishi: (e, c) => { e.mul *= 1 + 0.2 * Math.min(5, c.means); },
  heshikiri: (e, c) => { e.mul *= 1 + 0.25 * Math.min(4, c.slain); },
  ikutachi: (e, c) => { if (c.known && !c.back) e.mul *= 2.5; },
  makako: (e, c) => { e.crit += 0.8 * Math.min(6, c.crits); },
  hama: (e, c) => { e.mul *= 1 + 0.1 * c.spells; },
  hateki: (e, c) => { e.mul *= 1 + 0.25 * c.spells; },
  sanko: (e, c) => { if (c.spells > 0) e.mul *= 1.3; },
  akuta: (e, c) => { if (c.combo >= 5) e.mul *= 1.4; },
  haya: (e, c) => { if (c.hp <= 1 / 3) e.mul *= 2.5; },
  kotsuren: (e, c) => { if (c.hits <= 3) e.mul *= 1.6; },
  ima: (e, c) => { if (c.means >= 3) e.mul *= c.vital ? 3.3 : 2.2; },
  hidesato: (e, c) => { if (c.hits === 3) e.floor = Math.max(e.floor, 6); },
  tadamori: (e, c) => { if (c.fired && !c.back) e.mul *= SCARE; },
  makuragami: (e, c) => { if (!c.back) e.mul *= 1 + 0.12 * Math.min(10, c.right); },
  nata: (e, c, k) => { e.mul *= 1 + k.gold / 100; },
  senbon: (e, c, k) => { e.mul *= flying(k, c)?.x ?? 1; },
  moroya: (e, c, k) => { if (k.ids.length === 1) e.mul *= 2.5; },
  totsuka: (e, c) => { if (c.rest === 0 && !c.back) e.floor = Math.max(e.floor, lastBlow(c.right)); },
  michinaga: (e, c) => { if (c.combo >= 2) e.sure = true; },
};
function bite(k: Hold, id: WeaponId, c: EdgeAt, e: Edge) {
  BITE_OF[id]?.(e, c, k);
}
/** 十拳剣の最後の一太刀の倍率 */
/** 忠盛の木太刀：奥義を出したあとの倍率 */
const SCARE = 2;
const lastBlow = (right: number) => Math.max(2.5, Math.min(25, 2.5 * right));
/** 飛んでくる武器の倍率の上限。無いと、ほかの武器を強くするたびに千本太刀も強くなる */
const FLY_MAX = 2.3;
/** 弁慶の千本太刀：この1枚でいちばん効く、蔵の武器とその倍率 */
function flying(k: Hold, c: EdgeAt, but?: WeaponId): { id: WeaponId; x: number } | null {
  let best: { id: WeaponId; x: number } | null = null;
  let top = 1;
  for (const id of k.hoard) {
    if (id === but) continue;
    const e = noEdge();
    bite(k, id, c, e);
    if (e.mul > top) {
      top = e.mul;
      best = { id, x: Math.min(FLY_MAX, top) };
    }
  }
  return best;
}
/** 能登殿の大長刀：もう1本の武器の倍率を、もう一度かける。e＝足す分、id＝もう1本の武器（倍率のない武器なら null） */
function twice(k: Hold, c: EdgeAt): { e: Edge; id: WeaponId | null } | null {
  const id = k.ids.includes("noto") && k.ids.find((x) => x !== "noto");
  if (!k.ids.includes("noto")) return null;
  const e = noEdge();
  if (!id || !TIMES.includes(id)) return { e: { ...e, mul: 1.8 }, id: null };
  // 千本太刀は、同じ1本が2回ではなく、2番目に効く1本も飛んでくる（同じだと倍率が2乗になり、強すぎた）
  if (id === "senbon") e.mul = flying(k, c, flying(k, c)?.id)?.x ?? 1;
  else bite(k, id, c, e);
  // 「相手ごとの一矢が4倍」のように決まった倍率のものは、その2倍にする
  if (e.floor > 1) e.floor *= 2;
  return { e, id };
}
/** 強みが倍率の武器。童子切と護身剣は倍率が小さく、2回かけるより「1.8倍」のほうが強いので入れない */
const TIMES: WeaponId[] = [...FLY, "yoshitsune", "iwatoshi", "yoichi", "raijodo", "ayame", "shichishi", "makako", "makuragami", "nata", "senbon", "totsuka", "ima", "hidesato", "tadamori"];
/** 枕上の太刀：「まだ」のときに、物の怪が代わりに与えるダメージ。とどめは刺さない（right＝それまでの正解の数、hp＝相手の残り体力） */
export const haunt = ({ ids }: Pick<Kit, "ids">, atk: number, right: number, hp: number) => (ids.includes("makuragami") ? Math.max(0, Math.min(hp - 1, Math.round(atk * 0.1 * Math.min(10, right)))) : 0);
/** 針の刀：相手の残り体力の一部（stab）を足す。少なくともその一撃の半分、多くても2倍 */
export const pierce = <T extends { dmg: number }>({ stab }: Pick<Kit, "stab">, hit: T, hp: number): T => (stab ? { ...hit, dmg: hit.dmg + Math.round(Math.min(Math.max(hp * stab, hit.dmg / 2), hit.dmg * 2)) } : hit);
/** 強敵に1回で入る上限。針の刀は、体の中から刺すので1.5倍まで入る */
export const bossLimit = ({ stab }: Pick<Kit, "stab">, max: number, art: boolean) => Math.ceil(bossCap(max, art) * (stab ? 1.5 : 1));
export function edgeOf(k: Hold & Pick<Kit, "duo">, c: EdgeAt): Edge {
  const { ids } = k;
  const e = noEdge();
  for (const [, x] of [...trEdges(k, c), ...fuEdges(k, c)]) e.mul *= x;
  if (k.fu === "beshi" && c.idx % 4 === 3 && !c.back) e.sure = true;
  if (c.host > 1 && c.known && !c.back) e.mul *= c.host;
  const duo = duoNow(k, c);
  if (duo) {
    e.mul *= duo.mul;
    e.sure = true;
  }
  for (const id of ids) bite(k, id, c, e);
  e.mul *= mixed(k, c);
  const more = twice(k, c)?.e;
  if (more) {
    e.mul *= more.mul;
    e.plain *= more.plain;
    e.floor = Math.max(e.floor, more.floor);
    e.crit += more.crit;
  }
  return e;
}
/** 合成で移した効果の、今の倍率 */
function mixed(k: Hold, c: EdgeAt): number {
  if (!k.mix) return 1;
  const e = noEdge();
  bite(k, k.mix, c, e);
  return 1 + (Math.max(1, e.mul) - 1) * FUSE;
}
/** 武器封じのあいだの装備（宝物・護符・宿した語・相棒の技は、そのまま効く） */
export const unarmed = <T extends Pick<Kit, "ids" | "mix">>(k: T): T => ({ ...k, ids: [], mix: "" });
/** 次の1枚に、武器の強みがどう効くかを短く知らせる（saved＝大典太で戻る連） */
export function edgeNotes(k: Hold & Pick<Kit, "duo" | "met" | "stab">, c: EdgeAt, saved: number): { text: string; good: boolean; id?: ItemId | "duo" | "host" | "fu" }[] {
  const duo = k.met && duoNow(k, c);
  return [...(duo ? [{ text: `相棒の技　${duo.name}`, good: true, id: "duo" as const }] : []), ...(c.host > 1 && c.known && !c.back ? [{ text: `宿した語　${c.host}倍`, good: true, id: "host" as const }] : []), ...k.ids.flatMap((id) => {
    const on = (text: string) => [{ text, good: true, id }];
    const off = (text: string) => [{ text, good: false, id }];
    switch (id) {
      case "onimaru": return c.weak && !c.back ? on("苦手の語　必ず会心") : [];
      case "nuboko": return !c.known && !c.back ? on("新しい語　2.3倍") : [];
      case "shishio": return c.large ? on("大物　2倍") : [];
      case "kusanagi": return c.combo > 1 ? on(`連　攻撃+${10 * Math.min(10, c.combo)}%`) : [];
      case "juzumaru": return on(`珠${c.right}つ　攻撃+${5 * c.right}%`);
      case "yoshitsune": return off("すばやく答えれば1.4倍");
      case "nukemaru": return c.right % 3 === 0 ? on("次は、もう一太刀") : [];
      case "mikazuki": {
        const [name, x] = MOON[(c.right - 1) % 4];
        return x > 1 ? on(`${name}　${x}倍`) : off(name);
      }
      case "ohabari": return c.hp <= 0.5 ? on("とどめ　2.4倍") : [];
      case "dojigiri": return c.hp > 0.5 ? on("一刀両断　1.5倍") : [];
      case "goshin": return on("霊剣の加護　1.3倍");
      case "yoichi": return c.hits === 1 ? on("最初の一矢　3.5倍") : [];
      case "raijodo": return c.combo % 5 === 0 ? on("次は雷　6倍") : off(`雷　あと${5 - (c.combo % 5)}連`);
      case "odenta": return saved > 0 ? on(`次の正解で${saved}連が戻る`) : [];
      case "azusa": return c.lastCrit ? on("二の矢　1.5倍") : [];
      // 意味の数は、答える前に出すと手がかりになるので、数字は出さない
      case "yagen": return c.clean && !c.back ? on("無傷　2倍") : [];
      case "tonbo": return c.back ? [] : c.idx >= 5 ? on("後半　1.7倍") : off(`あと${5 - c.idx}枚で1.7倍`);
      case "nikkari": return c.missed && !c.back ? on("前にまちがえた語　2倍") : [];
      case "heshikiri": return c.slain > 0 ? on(`勢い　攻撃+${25 * Math.min(4, c.slain)}%`) : [];
      case "ikutachi": return c.known && !c.back ? on("覚えている語　2.5倍") : [];
      case "makuragami": return c.right > 1 && !c.back ? on(`物の怪${Math.min(10, c.right)}　攻撃+${12 * Math.min(10, c.right)}%`) : [];
      case "noto": {
        const t = twice(k, c);
        if (!t) return [];
        if (t.id === "senbon") {
          const f = flying(k, c, flying(k, c)?.id);
          return f ? on(`左右の手　${WEAPONS[f.id].name}も　${Math.round(f.x * 100) / 100}倍`) : [];
        }
        // 意味の数で変わる武器と、すばやさの武器は、答える前には出さない
        if (!t.id) return on("左右の手　1.8倍");
        return !["ayame", "ima", "shichishi", "yoshitsune"].includes(t.id) && (t.e.mul > 1 || t.e.floor > 1 || t.e.plain > 1 || t.e.crit > 0) ? on(`左右の手　${WEAPONS[t.id].name}が2回`) : [];
      }
      case "hama": return c.spells > 0 ? on(`魔を射る　攻撃+${10 * c.spells}%`) : [];
      case "hateki": return c.spells > 0 ? on(`妖術${c.spells}つ　攻撃+${25 * c.spells}%`) : [];
      case "sanko": return c.spells > 0 ? on("法力　1.3倍") : [];
      case "akuta": return c.combo >= 5 ? on("5連から　1.4倍") : [];
      case "haya": return c.hp <= 1 / 3 ? on("とどめ　2.5倍") : [];
      case "kotsuren": return c.hits <= 3 ? on(`出ばな　1.6倍　あと${4 - c.hits}回`) : [];
      case "hidesato": return c.hits === 3 ? on("三の矢　6倍") : c.hits < 3 ? off(`三の矢まで　あと${3 - c.hits}回`) : [];
      case "tadamori": return c.back ? [] : c.fired ? on(`ひるませた　${SCARE}倍`) : off(`奥義のあと　${SCARE}倍`);
      case "nata": return k.gold > 0 ? on(`黄金の竹　攻撃+${k.gold}%`) : [];
      case "senbon": {
        const f = flying(k, c);
        return f ? on(`蔵から　${WEAPONS[f.id].name}　${Math.round(f.x * 100) / 100}倍`) : [];
      }
      case "moroya": return k.ids.length === 1 ? on("ただ一矢　2.5倍") : off("2本目を外せば2.5倍");
      case "totsuka": return c.back ? [] : c.rest === 0 ? on(`最後の一太刀　${lastBlow(c.right)}倍`) : off(`最後の1枚　今なら${lastBlow(c.right)}倍`);
      case "michinaga": return c.combo >= 2 ? on("この矢当たれ　必ず会心") : off("次の連から、必ず会心");
      case "hari": return on(`体の中から　残り体力の${Math.round(k.stab * 10)}割も`);
      case "makako": return c.crits > 0 ? on(`高まり　会心+${r1(0.8 * Math.min(6, c.crits))}`) : [];
      default: return [];
    }
  }), ...(k.mix && mixed(k, c) > 1.005 ? [{ text: `合成　${Math.round(mixed(k, c) * 100) / 100}倍`, good: true, id: k.mix }] : []), ...trEdges(k, c).map(([text]) => ({ text, good: true, id: TR_OF.find(([name]) => text.startsWith(name))?.[1] })), ...fuEdges(k, c).map(([text]) => ({ text, good: true, id: "fu" as const })), ...(k.fu === "nari" ? [{ text: "すばやく答えれば1.3倍", good: false, id: "fu" as const }] : [])];
}

/**
 * 1枚ぶんの攻撃。combo＝今回を入れた連、idx＝何枚目か（0から）、back＝奪われた語を取り返したとき、
 * sure＝必ず会心、edge＝武器ごとの強み、mul＝弱点・しかけ・奥義などの倍率
 */
export function strike(w: Weapon, atk: number, { combo, idx, back, sure, edge, mul }: { combo: number; idx: number; back: boolean; sure: boolean; edge: Edge; mul: (big: boolean) => number }) {
  const crit = sure || edge.sure || edge.floor > 1 || combo % w.every === 0 || (!back && idx < w.first);
  const m = Math.max(crit ? w.crit + edge.crit : 1, back ? w.back : 1, edge.floor);
  return { dmg: Math.round(atk * m * edge.mul * (m > 1 ? 1 : edge.plain) * mul(m > 1)), big: m > 1, crit, m };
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
export const typable = (w: Word) => saysOf(w).length > 0 && w.ask !== "yomi";
/** 例文の戦いで使える語（古文は、例文の中の〈 〉で囲んだ語の意味を答える） */
export const hasEx = (w: Word) => w.means.length > 0 && !!w.ex?.yaku;
export type HandKind = "" | "weak" | "ghost" | "ex" | "recall" | "keigo" | "asa";
/** 忘れかけの語（忘れかけ復習で今日出る語）で戦うときの攻撃の倍率 */
export const RECALL_BOOST = 1.2;
/** 忘れかけの語のうち、戦いに出せるもの（忘れかけている順）。範囲は、ふつうの画面の忘れかけ復習と同じ */
export function recallIn(book: Books, rel: boolean, progress: ProgressMap, recall: RecallMap | null, today: string, typed: boolean): Word[] {
  return recall ? dueWords(booksOf(book).flatMap((b) => reviewPool(b, b === "kobun315" && rel, progress)), recall, today).filter((w) => (typed ? typable(w) : w.means.length > 0)) : [];
}
/**
 * 1戦の語（ふつうは10語、強敵は15語）。苦手3割・番号順でまだの語3割・覚えた語2割 を目安に、残りは3日以上見ていない語、まだの語の順に補う。
 * 苦手も覚えた語も、最後に学習した日が昔の語ほど、ずっと出やすい（`agedWeight`）。
 * 苦手の中に怨霊がいれば、2語まで先に出す（souls＝今日まだ正解していない怨霊）。宿した語（hosts＝今日まだ出ていないもの）があれば1語まぜる。due は「忘れかけ」で戦うときの語。typed は、意味をタイプできる語だけにする
 */
export function pickHand(book: Books, progress: ProgressMap, { kind = "", size = HAND, typed = false, souls = [], due = [], hosts = [] }: { kind?: HandKind; size?: number; typed?: boolean; souls?: Word[]; due?: Word[]; hosts?: Word[] } = {}): Word[] {
  const ok = (w: Word) => (kind === "ex" ? hasEx(w) : typed ? typable(w) : w.means.length > 0);
  const gs = agedByProgress(souls.filter(ok), progress);
  if (kind === "ghost") return gs.slice(0, size);
  if (kind === "recall") return shuffle(due.slice(0, size));
  const all = headwords(book).filter(ok);
  // 敬語だけの戦い：最後に学習した日が昔の語と、まだの語から
  if (kind === "keigo") return agedByProgress(all.filter(isKeigo), progress).slice(0, size);
  const weak = agedByProgress(all.filter((w) => progress.get(w.n)?.is_weak), progress);
  if (kind === "weak") return weak.slice(0, size);
  const top = gs.slice(0, 2);
  const rest = weak.filter((w) => !top.includes(w));
  const fresh = all.filter((w) => !isKnown(progress.get(w.n)) && !progress.get(w.n)?.is_weak);
  const learned = agedByProgress(all.filter((w) => isKnown(progress.get(w.n)) && !top.includes(w)), progress);
  const host = learned.find((w) => hosts.includes(w));
  const others = learned.filter((w) => w !== host);
  const known = [...(host ? [host] : []), ...others];
  const a = Math.round(size * 0.3) - top.length;
  const b = Math.round(size * 0.3);
  const c = Math.round(size * 0.2);
  const gone = (w: Word) => daysSince(progress.get(w.n)?.last_studied_at) ?? 0;
  // 今日もう出た語は、ほかに語がないときだけ出す
  // 数冊を混ぜているときは、どの種類からも、まだ少ない単語帳の語を先に取る
  const out = [...top];
  const take = (ws: Word[], n: number) => out.push(...evenByBook(ws, out).slice(0, Math.max(0, n)));
  take(rest.filter((w) => gone(w) >= 1), a);
  take(known.filter((w) => w === host || gone(w) >= 1), c);
  take(fresh, b);
  const left = agedByProgress([...rest, ...known], progress);
  const long = left.filter((w) => gone(w) >= 3);
  for (const w of evenByBook([...long, ...fresh, ...left].filter((w) => !out.includes(w)), out)) {
    if (out.length >= size) break;
    if (out.includes(w)) continue;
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
export const ghostsIn = (s: HyakkiSave, book: Books, progress: ProgressMap) =>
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
  const hp = 60 + 0.55 * n ** 2.35;
  return { id: n === TOWER_TOP ? "andon" : ten ? TENS[(n / 10 - 1) % TENS.length] : YOKAI[(n - 1 - Math.floor(n / 10)) % YOKAI.length].id, max: Math.round((hp * (ten ? 1.2 : 1)) / 10) * 10, armor: ten };
}
const ANDON = { name: "青行灯", yomi: "あおあんどん", src: "百物語が終わると現れるという。鳥山石燕『今昔百鬼拾遺』" };
export const foeInfo = (id: FoeId): { name: string; yomi: string; src: string } =>
  id === "andon" ? ANDON : id === "otake" ? OTAKE_FOE : ((BOSSES as Partial<Record<FoeId, Boss>>)[id] ?? RAIDS.find((r) => r.id === id) ?? YOKAI.find((y) => y.id === id)!);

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
/** 残り体力が hp のとき、4分の1を何回減らしたか */
const raidQuarter = (max: number, hp: number) => Math.floor((Math.min(max, max - hp) / max) * 4);
/** 大妖怪にダメージを与えたあとの記録と、もらえる霊玉（体力が4分の1減るごと・倒したとき） */
export function hitRaid(s: HyakkiSave, today: string, dmg: number): { patch: Partial<HyakkiSave>; gain: number } {
  const r = raidNow(s, today);
  const d = Math.min(r.max, Math.max(r.dmg, dmg));
  const q = (x: number) => raidQuarter(r.max, r.max - x);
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
  while (out.length < QUEST_DAY) {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}
/** 今日の数と、果たした段の数（0〜3） */
export function questCount(s: HyakkiSave, today: string, q: Quest) {
  const n = s.q.d === today ? s.q.c[q.id] : 0;
  return { n, step: q.goals.filter((g) => n >= g).length };
}
/** 依頼の数を進める。combo は大きい方、ほかは足す。done＝今回終わった依頼、gain＝もらえる霊玉 */
export function tally(s: HyakkiSave, today: string, add: Partial<Record<QuestId, number>>): { q: HyakkiSave["q"]; done: string[]; gain: number } {
  const was = s.q.d === today ? s.q.c : cleanHyakki({}).q.c;
  const c = { ...was };
  for (const [k, v] of Object.entries(add) as [QuestId, number][]) c[k] = k === "combo" ? Math.max(c[k], v) : c[k] + v;
  const qs = questsOf(today);
  const done: string[] = [];
  let gain = 0;
  for (const x of qs)
    x.goals.forEach((g, k) => {
      if (was[x.id] >= g || c[x.id] < g) return;
      done.push(x.text(g));
      gain += QUEST_GEMS[k];
    });
  // ぜんぶそろった、その1回だけ
  const all = (y: Record<QuestId, number>, k: number) => qs.every((x) => y[x.id] >= x.goals[k]);
  if (all(c, 0) && !all(was, 0)) gain += QUEST_ALL.first;
  if (all(c, 2) && !all(was, 2)) gain += QUEST_ALL.last;
  return { q: { d: today, c }, done, gain };
}

/* ---------- 九尾の狐の問い ---------- */
/** 問いに使う意味を1つ選ぶ */
export const askMeans = (w: Word) => quizMeans(w, 99).map((m) => splitMean(m).text.replace(/《[^》]*》|（[^（）]*と読む[^（）]*）/g, "").trim()).filter((m) => m && !m.includes("「〜」"));
export const askMean = (w: Word) => shuffle(askMeans(w))[0];
export type Riddle = { mean: string; words: Word[]; ok: number };
/**
 * 意味を見せて、4つの語から選ばせる。ほかの3つは、クイズと同じ「まぎらわしい語」。
 * 今の戦いの札は答えを見たばかりで簡単なので、前に覚えた語（まちがえたことのある語を先に）から出す。
 * 覚えた語が足りないときだけ、この戦いでもう答えた語を使う
 */
export function makeRiddle(book: Books, progress: ProgressMap, deck: Word[], done: Word[]): Riddle | null {
  const now = new Set(deck.map((w) => w.n));
  const known = shuffle(headwords(book).filter((w) => w.means.length > 0 && !now.has(w.n) && isKnown(progress.get(w.n))));
  const hard = known.filter((w) => (progress.get(w.n)?.wrong_count ?? 0) > 0);
  // まちがえたことのある語ばかりにならないように、3回に1回はほかの覚えた語から
  const first = Math.random() < 0.67 ? hard : known;
  for (const w of [...first.slice(0, 12), ...known.slice(0, 12), ...shuffle(done.filter((x) => x.means.length > 0))]) {
    const mean = askMean(w);
    if (!mean) continue;
    // 意味が当てはまる語は、選択肢にしない
    const others = distractors(w, "m2w").filter((x) => !alike(mean, saysOf(x)));
    if (others.length < 3) continue;
    const words = shuffle([w, ...others]);
    return { mean, words, ok: words.indexOf(w) };
  }
  return null;
}

/** なりすまし：覚えた語の意味が、本物か偽物か。ok は 0＝本物、1＝偽物 */
export type Fake = { word: Word; mean: string; ok: 0 | 1; truth: string };
export function makeFake(q: Riddle): Fake {
  const word = q.words[q.ok];
  if (Math.random() < 0.5) return { word, mean: q.mean, ok: 0, truth: q.mean };
  // まぎらわしい語の意味のうち、この語にも当てはまるものは使わない
  for (const x of q.words) {
    const mean = x === word ? null : askMean(x);
    if (mean && !alike(mean, saysOf(word))) return { word, mean, ok: 1, truth: q.mean };
  }
  return { word, mean: q.mean, ok: 0, truth: q.mean };
}

/* ---------- 戦う相手と、おすすめの装備 ---------- */
/** しかけによる攻撃の倍率 */
export function trickMul(id: FoeId, c: { combo: number; big: boolean; broke: boolean; fast: boolean }) {
  if (id === "kitsune") return c.broke ? 1.5 : 1;
  if (id === "nekomata") return c.combo >= 3 ? 1.3 : 0.8;
  if (id === "oni") return c.big ? 1.4 : 0.9;
  if (id === "tsuchigumo") return c.broke ? 1.3 : 0.7;
  if (id === "tengu") return c.fast ? 1.5 : 1;
  return 1;
}
/** 1枚ごとの、相手と奥義による倍率（武器の強みは strike の edge） */
export function foeMul({ ids, fu }: Hold, foe: { id: FoeId; armor: boolean }, c: { weak: boolean; combo: number; big: boolean; broke: boolean; fast: boolean; angry: boolean; art: Ougi | null }) {
  const trick = Math.max(ids.includes("uzuchi") || ids.includes("goshin") || fu === "nu" ? 1 : 0, trickMul(foe.id, c));
  return (c.weak ? WEAK_MUL : 1) * trick * (c.art ? c.art.mul * (c.big ? c.art.crit : 1) : 1) * (c.angry && !c.big && !ids.includes("iwatoshi") && !ids.includes("goshin") ? 0.5 : 1);
}
/** 装備で消した分を除いた、効いている妖術。尊勝陀羅尼は、残った中のいちばん手ごわいもの（先頭）を消す。急所は、こちらの得なので消さない */
export function jutsuOn({ ids, fu, tl }: Pick<Hold, "ids" | "fu" | "tl">, js: readonly JutsuId[]): JutsuId[] {
  if (!js.length) return [];
  const off = (j: JutsuId) => {
    for (const id of ids) if (BREAK[id]?.includes(j)) return true;
    for (const id in tl) if (BREAK[id as TreasureId]?.includes(j)) return true;
    return fu === "nu" && !!JUTSU[j].calm;
  };
  const left = js.filter((id) => !off(id));
  const top = tl.darani ? left.find((id) => id !== "kyusho") : undefined;
  return top ? left.filter((id) => id !== top) : left;
}
/** 今の装備で、その妖術に備えができているか */
export const readyFor = (k: Pick<Hold, "ids" | "fu" | "tl">, js: readonly JutsuId[], j: JutsuId) =>
  !jutsuOn(k, js).includes(j) || breakers(j).some((id) => (isWeapon(id) ? k.ids.includes(id) : !!k.tl[id]));
/** なりすましを見抜いたとき・化かされたときの、次の攻撃の倍率 */
export const lensOf = ({ tl }: Pick<Hold, "tl">, ok: boolean) => (!ok ? 0.5 : tl.kai ? FX.kai(tl.kai) : 2);
/** 金色の狐が出る割合 */
export const goldRate = ({ tl }: Pick<Hold, "tl">) => (tl.sugi ? FX.sugi(tl.sugi) / 100 : GOLD.rate);
/** 倒したときに余ったダメージのうち、次へ持ちこす分（為朝の弓なら2倍） */
export const carry = ({ ids }: Pick<Hold, "ids">, over: number) => over * (ids.includes("tametomo") ? 2 : 1);
/**
 * 妖術の今の様子：ward＝結界があと何回はね返すか、curse＝攻撃が半分になるのがあと何回か、imps＝手下の数、
 * bite＝鬼の一口まであと何枚（金色の狐は、逃げるまで）、blow＝大技まであと何枚、ask＝なりすましの問いまであと何枚、lens＝その答えで決まる次の攻撃の倍率、ghost＝取り憑いた語の番号（0はなし）
 */
export type Spell = { ward: number; curse: number; imps: number; bite: number; blow: number; ask: number; lens: number; ghost: number };
const BITE = 5;
const BLOW = 3;
const IMPS = 2;
/** missed＝このあと出る語のうち、前にまちがえた語の番号（生霊は、いちばん先に出るものに取り憑く） */
export const spellOf = (js: readonly JutsuId[], missed: number[] = []): Spell => ({
  ward: js.includes("kekkai") ? 2 : 0, curse: 0, imps: js.includes("teshita") ? IMPS : 0, bite: js.includes("hitokuchi") ? BITE : 0, blow: js.includes("oowaza") ? BLOW : 0, ask: 1, lens: 1, ghost: js.includes("ikiryo") ? (missed[0] ?? 0) : 0,
});
/** 弱点・武器の強みが、いま使えるか（hits＝今の相手に、もう当てた数。combo＝今回を入れた連） */
export const seesWeak = (js: readonly JutsuId[], hits: number) => !js.includes("kakushi") || hits >= 2;
export const armsFree = (js: readonly JutsuId[], combo: number) => !js.includes("fuin") || combo >= 3;
/** 妖術による攻撃の倍率（n＝今の語の番号）。護身剣があれば、下がる分はなくなる */
export function jutsuMul({ ids, tl }: Pick<Hold, "ids" | "tl">, js: readonly JutsuId[], sp: Spell, c: { hits: number; big: boolean; means: number; n: number }) {
  const low = ids.includes("goshin") ? 1 : 0;
  const calm = low || UNHAUNT.some((id) => (isWeapon(id) ? ids.includes(id) : !!tl[id])) ? 1 : 0;
  return Math.max(low, js.includes("bunshin") && c.hits % 2 === 1 && !c.big ? 0.3 : 1) * Math.max(low, sp.curse > 0 ? 0.5 : 1) * (js.includes("kyusho") && c.means >= 3 ? 2 : 1) * Math.max(low, sp.lens) * (sp.ghost === 0 ? 1 : sp.ghost === c.n ? 2 : Math.max(calm, 0.4));
}
/** 1回の攻撃が、結界・手下・見切り・変身を通ってどれだけ入るか。art＝奥義を出しているか */
export function through(js: readonly JutsuId[], sp: Spell, hit: { dmg: number; big: boolean }, foe: { hp: number; max: number }, art: boolean, n: number): { dmg: number; sp: Spell; stop: "" | "結界" | "手下" | "見切り" | "変身" } {
  const need = art ? 9 : hit.big ? 2 : 1;
  const left: Spell = { ...sp, ward: Math.max(0, sp.ward - need), imps: Math.max(0, sp.imps - need), curse: Math.max(0, sp.curse - 1), lens: 1, ghost: sp.ghost === n ? 0 : sp.ghost };
  // はね返す回数を使いきった、その次の攻撃から入る（会心は、1回目ではね返されて結界が消える）
  if (!art && sp.ward > 0) return { dmg: 0, sp: left, stop: "結界" };
  if (!art && sp.imps > 0) return { dmg: 0, sp: left, stop: "手下" };
  const cap = Math.ceil(foe.max / 3);
  if (js.includes("mikiri") && !art && hit.dmg > cap) return { dmg: cap, sp: left, stop: "見切り" };
  const half = Math.floor(foe.max / 2);
  if (js.includes("henshin") && foe.hp > foe.max / 2 && hit.dmg > foe.hp - half) return { dmg: foe.hp - half, sp: left, stop: "変身" };
  return { dmg: hit.dmg, sp: left, stop: "" };
}
/** 「まだ」のあとの妖術の様子 */
export const slipped = (js: readonly JutsuId[], sp: Spell): Spell => ({ ...sp, curse: js.includes("noroi") ? 2 : sp.curse, imps: js.includes("teshita") ? Math.min(IMPS, sp.imps + 1) : 0 });
/** 1枚ごとに進む、敵の動き。bit＝連を食われた、smash＝大技をくらった、parry＝大技を寸前で止めた */
export function omen(js: readonly JutsuId[], sp: Spell, strong: boolean): { sp: Spell; bit: boolean; smash: boolean; parry: boolean } {
  const bit = js.includes("hitokuchi") && sp.bite <= 1;
  const can = js.includes("oowaza");
  const smash = can && !strong && sp.blow <= 1;
  return {
    sp: { ...sp, bite: bit ? BITE : Math.max(0, sp.bite - 1), blow: !can ? 0 : strong || smash ? BLOW : sp.blow - 1, curse: smash ? 2 : sp.curse, ask: Math.max(0, sp.ask - 1) },
    bit, smash, parry: can && strong && sp.blow <= 1,
  };
}
/** なりすましの問いのあと、次に問うまでの枚数 */
export const ASK = 3;
/** 倒しきれなかったあとに、再生でもどる体力（与えた傷の半分まで。弱い装備でも、いつかは倒せるように） */
export const regrow = (js: readonly JutsuId[], hp: number, max: number, dmg: number) => (js.includes("saisei") && hp > 0 ? Math.min(max - hp, Math.round(max / 10), Math.floor(dmg / 2)) : 0);
/** 前の相手から余ったダメージのうち、次の相手に入る分 */
export const spill = (js: readonly JutsuId[], over: number, max: number) => (["kekkai", "teshita", "henshin"].some((id) => js.includes(id as JutsuId)) ? 0 : js.includes("mikiri") ? Math.min(over, Math.ceil(max / 3)) : over);

/** 「まだ」で切れたあとの連（飛梅の枝があれば半分、「る」の護符があれば2連まで残る）と、次の正解が数えはじめる連（大典太なら元に戻る） */
export const missCombo = ({ tl, fu }: Hold, combo: number) => Math.max(tl.tobiume ? Math.floor(combo / 2) : 0, fu === "ru" ? Math.min(2, combo) : 0);
/* ---------- 大嶽丸：覚醒に要る「鬼神の角」を落とす。戦い方は Otake.tsx ---------- */
const OTAKE_FOE = { name: "大嶽丸", yomi: "おおたけまる", src: "鈴鹿山にこもり、黒雲と雷で姿をかくした鬼神。三本の宝剣に守られていたが、田村丸と鈴鹿御前に討たれた。『田村の草子』" };
export type Sword = { name: string; yomi: string; ask: string; sec: number };
/** 三本の宝剣（順に、語→意味、意味→語、本物か幻か）。sec＝剣が届くまでの時間 */
export const SWORDS: Sword[] = [
  { name: "大通連", yomi: "だいとうれん", ask: "語の意味を選べ", sec: 9 },
  { name: "小通連", yomi: "しょうとうれん", ask: "意味に合う語を選べ", sec: 8 },
  { name: "顕明連", yomi: "けんみょうれん", ask: "本物か幻か見抜け", sec: 6 },
];
/** from＝現れるまでに倒す妖怪の数、cuts＝剣1本が斬りかかる回数、need＝剣を折るのに受け返す回数、lives＝身代わりの数 */
export const OTAKE = { from: 10, hp: 10000, grow: 1.25, cap: 10, gem: 200, cuts: 5, need: 4, lives: 4 };
export const otakeMax = (n: number) => Math.round((OTAKE.hp * OTAKE.grow ** Math.min(n, OTAKE.cap)) / 100) * 100;
/** 剣の守り：1回の攻撃で減らせる体力の上限。残っている剣が多いほど固い（とどめには効かない） */
export const swordCap = (max: number, broken: number) => Math.round(max * [0.05, 0.08, 0.12, 0.12][broken]);
/** とどめを言霊（タイプ）で放つときの倍率。言えた語の数（0〜3）で決まる。輪に合わせるとどめは、ぴったりで1.5倍 */
export const KOTODAMA = [0.7, 1.3, 1.9, 2.5];
/** 剣が届くまでの秒。倒すほど、また体力が半分を切ると速くなる */
export const swordSec = (k: number, n: number, angry: boolean) => Math.max(3, (SWORDS[k].sec - 0.25 * Math.min(n, OTAKE.cap)) * (angry ? 0.85 : 1));
/** n 回倒したあと、次に倒すともらえる角の数 */
export const hornsFor = (n: number) => 1 + Math.floor(Math.min(n, OTAKE.cap) / 4);
/** 持っている鬼神の角。使った分は、覚醒した武器の数から計算する */
export const hornsOf = (s: HyakkiSave) => Math.max(0, Array.from({ length: s.od.n }, (_, k) => hornsFor(k)).reduce((a, b) => a + b, 0) - Math.max(0, WEAPON_IDS.reduce((a, id) => a + awSum(s.aw[id], "horn"), 0) - s.od.g));
export function otakeNow(s: HyakkiSave) {
  const max = otakeMax(s.od.n);
  return { n: s.od.n, max, hp: Math.max(1, max - s.od.dmg), open: s.stage >= OTAKE.from };
}
/** hp＝攻撃したあとの残り体力。n＝戦いを始めたときの倒した数（ほかの端末で先に倒していたら、何もしない） */
export function hitOtake(s: HyakkiSave, n: number, hp: number): { patch: Partial<HyakkiSave>; gain: number } {
  if (s.od.n !== n) return { patch: {}, gain: 0 };
  return hp <= 0 ? { patch: { od: { ...s.od, n: n + 1, dmg: 0 } }, gain: OTAKE.gem } : { patch: { od: { ...s.od, dmg: Math.max(s.od.dmg, otakeMax(n) - hp) } }, gain: 0 };
}

export const comboFrom = ({ ids }: Hold, combo: number, saved: number) => (ids.includes("odenta") ? Math.max(combo, saved) : combo);
/** 奥義を出したあとに残る気 */
/** 奥義が効いているあいだ、必ず会心か。布都御魂は、どの奥義でも必ず会心にする（会心は2連ごとなので、奥義も2枚ごとに出ると、ずっと会心でない番に重なってしまう） */
export const artSure = ({ ids }: Pick<Kit, "ids">, art: Ougi | null) => !!art && (art.sure || ids.includes("futsu"));
export const kiAfter = ({ tl }: Hold) => (tl.nyoi ? 2 : 0);

/** 相手の選び方：""＝いつもの妖怪、tower＝百物語、raid＝今週の大妖怪、otake＝大嶽丸、ほかは強敵 */
export type FoeKind = "" | "tower" | "raid" | "otake" | BossId | DareKind;
export type Target = { kind: FoeKind; id: FoeId; name: string; hp: number; max: number; heal: number; armor: boolean; boost: number; size: number; js: JutsuId[]; rule?: Rule;
  /** 倒したあとに出てくる、いつもの妖怪の番号と残り体力。百物語は何話目か */
  stage: number; rest: number; floor: number;
  /** 倒したときの霊玉（挑戦の分は、装備で変わらないので0） */
  prize: number;
  /** 特定の相手にしぼらないとき（anyFoe）の、いろいろな相手。DEALS の1通りごとに1体ずつ当てる */
  many?: readonly Target[] };
/** いつもの妖怪を倒したときの霊玉。js＝使ってくる妖術（装備で消していても、もらえる） */
export const killGem = (js: readonly JutsuId[]) => GEM.kill + JUTSU_GEM * js.length;
/** 百物語の1話を終えたときの霊玉 */
export const towerGem = (floor: number) => (floor % 10 === 0 ? TOWER.ten : TOWER.gem);
export function targetOf(s: HyakkiSave, kind: FoeKind, today: string): Target {
  const y = yokaiAt(s.stage);
  const left = Math.max(1, y.max - s.dmg);
  const usual: Target = { kind: "", id: turned(yokaiJutsu(s.stage), left, y.max) ? turnInto(y.id) : y.id, name: y.name, hp: left, max: y.max, heal: 0, armor: false, boost: 1, size: HAND, js: yokaiJutsu(s.stage), stage: s.stage, rest: left, floor: 0, prize: killGem(yokaiJutsu(s.stage)) };
  if (kind === "tower" && s.tower < TOWER_TOP) {
    const t = towerAt(s.tower + 1);
    return { ...usual, kind, id: t.id, name: `第${s.tower + 1}話 ${foeInfo(t.id).name}`, hp: t.max, max: t.max, armor: t.armor, js: towerJutsu(s.tower + 1), floor: s.tower + 1, prize: towerGem(s.tower + 1) };
  }
  if (kind === "raid") {
    const r = raidNow(s, today);
    return r.dead ? usual : { ...usual, kind, id: r.foe.id, name: r.foe.name, hp: r.max - r.dmg, max: r.max, boost: r.day === today ? 1 : RAID.first, js: raidJutsu(r.foe.id, r.lv), prize: RAID.kill };
  }
  if (kind === "otake") {
    const o = otakeNow(s);
    return { ...usual, kind, id: "otake", name: OTAKE_FOE.name, hp: o.hp, max: o.max, size: SWORDS.length * OTAKE.cuts, js: [], prize: OTAKE.gem };
  }
  if (kind && kind in BOSSES) {
    const b = BOSSES[kind as BossId];
    const max = bossMax(b, s.boss[kind as BossId]);
    return { ...usual, kind, id: kind as BossId, name: b.name, hp: max, max, heal: b.heal, armor: b.armor, size: BOSS_HAND, js: bossJutsu(kind as BossId, s.boss[kind as BossId]), prize: bossGem(s.boss[kind as BossId]) };
  }
  return usual;
}

/**
 * どの相手にも合う装備を探すときの相手。DEALS の8通りの戦いに、ちがう相手を1体ずつ当てて平均する。妖術は、今出てくる相手と同じ数。
 * max＝倒れない8体（いつもの妖怪5・強敵3。倒すと残りのダメージがむだになるので、体力でそろえる）、gem＝これから出てくる8体（倒すほど霊玉が入る）
 */
export function anyFoe(s: HyakkiSave, goal: "max" | "gem"): Target {
  const base: Target = { ...targetOf(s, "", ""), id: "andon", name: "いろいろな相手", js: [], many: undefined };
  const many = DEALS.map((_, k): Target => {
    if (goal === "gem") return targetOf({ ...s, stage: s.stage + k, dmg: 0 }, "", "");
    const id: FoeId = k < YOKAI.length ? YOKAI[k].id : BOSS_IDS[k - YOKAI.length];
    return { ...base, id, hp: 1e12, max: 1e12, js: yokaiJutsu(s.stage + k), prize: 0 };
  });
  return { ...base, many };
}

/** その相手を倒したあとに出てくる相手（実際の戦いと同じ順）。おすすめを探すとき何千回も呼ぶので、答えを覚えておく */
const NEXT = Symbol();
const after = (t: Target & { [NEXT]?: Target }): Target => (t[NEXT] ??= nextOf(t));
function nextOf(t: Target): Target {
  if (t.floor && t.floor < TOWER_TOP) {
    const n = towerAt(t.floor + 1);
    return { ...t, id: n.id, hp: n.max, max: n.max, armor: n.armor, js: towerJutsu(t.floor + 1), floor: t.floor + 1, prize: towerGem(t.floor + 1) };
  }
  const stage = t.kind ? t.stage : t.stage + 1;
  const y = yokaiAt(stage);
  const js = yokaiJutsu(stage);
  const hp = t.kind ? t.rest : y.max;
  return { ...t, kind: "", id: turned(js, hp, y.max) ? turnInto(y.id) : y.id, hp, max: y.max, heal: 0, armor: false, boost: 1, js, rule: undefined, stage, floor: 0, prize: killGem(js) };
}

/** 戦い方：power＝タイプ・一発勝負などの倍率、streak＝学習の連続日数 */
export type Style = { typed: boolean; power: number; streak: number };
export const styleOf = (typed: boolean, once: boolean, streak: number): Style => ({ typed, power: typed ? (once ? ONCE_BOOST : TYPE_BOOST) : 1, streak });
/**
 * 目安の計算で使う、10語の例。1文字・1つが1語ぶん（強敵の15語は、はじめに戻ってくり返す）。
 * kinds＝w 苦手・f まだ・k 覚えた・K 覚えたけれど前にまちがえた、means＝意味の数、fast＝すばやく答えた（1）、
 * slips＝「まだ」になる所（ふつうは2語）、often＝まちがえやすいときの「まだ」（5語）、host＝宿した語の出る所
 */
export type Deal = { kinds: string; means: string; fast: string; slips: readonly number[]; often: readonly number[]; host: number };
/**
 * 目安は、この8通りの戦いの平均。1通りだけだと「ちょうど倒しきれた」のような偶然で、半分くらいの装備が2割より大きくずれた。
 * 実際の語の選び方（pickHand）で何百戦もしたときの平均に、いちばん近くなる組み合わせを選んである（先頭の3つだけでも、だいたい近い）
 */
export const DEALS: readonly Deal[] = [
  { kinds: "kkfwwwfwkf", means: "3142132231", fast: "1100101110", slips: [8, 9], often: [1, 2, 5, 6, 9], host: 0 },
  { kinds: "wkfwwfKwfK", means: "1121132221", fast: "0000111111", slips: [2, 3], often: [3, 4, 5, 8, 9], host: 1 },
  { kinds: "kwkwKKkKwk", means: "2211123121", fast: "0010001101", slips: [5, 6], often: [0, 2, 6, 8, 9], host: 5 },
  { kinds: "KKKwwwkkkw", means: "2222323333", fast: "1110110110", slips: [6, 9], often: [2, 3, 4, 6, 7], host: 7 },
  { kinds: "kfkwwfwKwf", means: "4321122322", fast: "0111001100", slips: [2, 5], often: [0, 1, 3, 5, 9], host: 2 },
  { kinds: "kwwKkkKwkk", means: "1221222413", fast: "0011011101", slips: [2, 8], often: [0, 3, 4, 5, 7], host: 4 },
  { kinds: "fKkfwKwkfw", means: "2223111423", fast: "1001001011", slips: [3, 5], often: [1, 2, 7, 8, 9], host: 2 },
  { kinds: "wwwfkkwfkf", means: "2134121211", fast: "0101101111", slips: [5, 7], often: [0, 2, 4, 5, 8], host: 4 },
];
/** おすすめを探すとき、はじめにざっと比べる分 */
const ROUGH = DEALS.slice(0, 3);
/** 目安の1枚ぶん（装備画面の棒グラフ用） */
export type Blow = { dmg: number; big: boolean; miss: boolean; back: boolean };
type Play = { slips: readonly number[]; log?: Blow[] };
/**
 * その装備で、deal の語と1戦したときの結果。dmg＝与えるダメージ、slain＝倒せる数、
 * gem＝もらえる霊玉（正解・武器・宝物・倒した分・金色の狐の見こみ。依頼・成仏・初陣のように、装備で変わらない物は入れない）
 * 実際の戦いと同じ計算をなぞる。くじの要素はないので、いつも同じ数字になる
 */
export function trial(k: Kit, gear: Gear, first: Target, st: Style, deal: Deal, { slips, log }: Play): { dmg: number; gem: number; slain: number } {
  const atk = k.atk * st.power;
  // 挑戦は、相手を倒したところで終わる
  const dare = DARES.includes(first.kind as DareKind);
  let foe = first;
  // 変身しても、次に出てくる相手は同じ
  let seat = first;
  let weak = isWeakTo(gear, foe.id);
  let js = jutsuOn(k, foe.js);
  const turn = deal.kinds.length;
  const missed = (i: number) => "wK".includes(deal.kinds[i % turn]);
  // 生霊は、このあと最初に出る、前にまちがえた語に取り憑く（語の番号のかわりに、何枚目か＋1を使う）。「まだ」だった語も、取り返す番にまた出る
  const lost: number[] = [];
  const wf = (from: number, left: readonly number[] = lost) => (js.includes("ikiryo") ? [...Array.from({ length: Math.max(0, first.size - from) }, (_, k) => from + k), ...left].filter(missed).map((i) => i + 1) : []);
  let sp = spellOf(js, wf(0));
  let [dmg, gem, combo, saved, guard, right, hits, ki, crits, slain, hp] = [0, k.gem, 0, 0, k.weapon.guard, 0, 0, 0, 0, 0, foe.hp];
  ki = kiFrom(k.up);
  // broke＝土蜘蛛の糸を断ったか・九尾の狐の問いを見破ったか。asked＝もう問われたか
  let [lastCrit, broke, asked, fired] = [false, false, false, false];
  // 宿した語は、1戦に1語出るものとする。相棒の技は、もう見つけたものだけ数える
  const hosts = [...k.em.values()];
  const host = hosts.length ? hosts.reduce((a, b) => a + b, 0) / hosts.length : 0;
  let duo = !k.met;
  let art: Ougi | null = null;
  // 大妖怪は、体力を4分の1減らすごとにもらえる（倒しきれなくてももらえる）
  const raidGem = (hp: number) => (raidQuarter(first.max, hp) - raidQuarter(first.max, first.hp)) * RAID.quarter;
  // left＝取り返す番で、このあとに残っている語
  const play = (i: number, idx: number, rest: number, back: boolean, left?: readonly number[]) => {
    const kind = deal.kinds[i % turn];
    if (ki >= KI && !art && foe.rule !== "noart") {
      fired = true;
      art = ougiOf(k.weapon.id, k.up);
      ki = kiAfter(k);
      combo += art.now?.combo ?? 0;
      guard += art.now?.guard ?? 0;
    }
    // なりすましの問いは、見抜けるものとする
    if (js.includes("narisumashi") && sp.ask === 0 && !back) sp = { ...sp, lens: lensOf(k, true), ask: ASK };
    if (!back && slips.includes(i % turn)) {
      lost.push(i);
      const now = art;
      // 回数で切れる奥義のうち、連を守るものと必ず会心になるものは、「まだ」でも1回分減る
      if (art && (art.keep || art.sure) && art.left < TO_END && art.crit <= 1) art = art.left > 1 ? { ...art, left: art.left - 1 } : null;
      if (combo > 0 && now?.keep) {
        // 奥義が連を守る
      } else if (combo > 0 && guard > 0) guard--;
      else {
        saved = Math.max(combo, saved);
        combo = missCombo(k, combo);
      }
      lastCrit = false;
      const heal = Math.min(foe.heal * (1 - k.ward), foe.max - hp);
      const ghost = sp.ward > 0 || sp.imps > 0 ? 0 : haunt(k, atk, right, hp + heal);
      const om = omen(js, slipped(js, sp), false);
      sp = om.sp;
      if (om.bit) combo = saved = 0;
      if (om.smash) ki = 0;
      hp += heal - ghost;
      dmg += ghost - heal;
      log?.push({ dmg: ghost, big: false, miss: true, back });
      return;
    }
    combo = comboFrom(k, combo, saved) + 1;
    saved = 0;
    right++;
    hits++;
    gem += GEM.word;
    if (foe.id === "tsuchigumo" && combo >= 3) broke = true;
    const fast = deal.fast[i % turn] === "1";
    const at: EdgeAt = { host: i === deal.host ? host : 0, duo, combo, right, hits, hp: hp / foe.max, back, large: foe.kind !== "" && !DARES.includes(foe.kind as DareKind), weak: kind === "w", known: kind === "k" || kind === "K", fast, slain, crits, lastCrit, clean: lost.length === 0, means: Number(deal.means[i % turn]), missed: missed(i), idx, rest, streak: st.streak, typed: st.typed, spells: foe.js.length, vital: js.includes("kyusho"), fired };
    const angry = foe.armor && hp <= foe.max / 2;
    const raw = pierce(k, strike(k.weapon, atk, { combo, idx, back, sure: artSure(k, art), edge: edgeOf(armsFree(js, combo) ? k : unarmed(k), at), mul: (big) => foe.boost * jutsuMul(k, js, sp, { hits: hits - 1, big, means: at.means, n: i + 1 }) * foeMul(k, foe, { weak: weak && seesWeak(js, hits - 1), combo, big, broke, fast: fast && idx % 3 === 2 && !back, angry, art }) }), hp);
    const past = through(js, sp, raw, { hp, max: foe.max }, !!art, i + 1);
    if (foe.kind === "otake" && !back) past.dmg = Math.min(past.dmg, swordCap(foe.max, Math.floor(i / OTAKE.cuts)));
    else if (foe.kind in BOSSES) past.dmg = Math.min(past.dmg, bossLimit(k, foe.max, !!art));
    else if (DARES.includes(foe.kind as DareKind)) past.dmg = Math.min(past.dmg, dareCap(foe.max, foe.kind as DareKind));
    const hit = { ...raw, dmg: (foe.rule === "fast" && !fast) || (foe.rule === "combo" && combo < 3) ? 0 : past.dmg };
    const om = omen(js, past.sp, hit.big || !!art);
    sp = om.sp;
    const whole = !turned(js, hp, foe.max);
    const pair = duoNow(k, at);
    if (pair) {
      duo = true;
      guard += pair.guard ?? 0;
      gem += pair.gem ?? 0;
      ki += pair.ki ?? 0;
    }
    dmg += hit.dmg;
    log?.push({ dmg: hit.dmg, big: hit.big, miss: false, back });
    hp -= hit.dmg;
    const grow = regrow(js, hp, foe.max, hit.dmg);
    hp += grow;
    dmg -= grow;
    if (hp <= 0) {
      if (!dare) gem += foe.prize;
      if (foe.kind === "raid") gem += raidGem(0);
      // いつもの妖怪のあとは、まれに金色の狐が出る（残りの札が足りないと出ない。つかまえられるのは7割とみる）
      if (foe.kind === "" && !dare && rest >= GOLD.hp) gem += goldRate(k) * GOLD.gem * 0.7;
      slain++;
      hits = 0;
      const over = -hp;
      foe = seat = after(seat);
      weak = isWeakTo(gear, foe.id);
      broke = asked = false;
      js = jutsuOn(k, foe.js);
      sp = spellOf(js, wf(back ? first.size : i + 1, left));
      // 次の相手に入る分は、実際の戦いと同じく、装備で消す前の妖術で決まる
      hp = Math.max(1, foe.hp - spill(foe.js, carry(k, over), foe.max));
      // 余りのうち、武器の力で増えた分だけを足す（もとの余りは、もう dmg に入っている）
      dmg += Math.max(0, Math.min(carry(k, over) - over, foe.hp - hp - over));
    } else {
      if (whole && turned(js, hp, foe.max)) {
        foe = { ...foe, id: turnInto(foe.id) };
        weak = isWeakTo(gear, foe.id);
        broke = asked = false;
      }
      if (om.bit) combo = saved = 0;
      if (om.smash) ki = -1;
    }
    if (hit.crit && k.ids.includes("kogarasu")) gem++;
    gem += art?.gem ?? 0;
    if (art && art.left < TO_END && !(art.crit > 1 && !hit.big)) art = art.left > 1 ? { ...art, left: art.left - 1 } : null;
    if (hit.crit) crits++;
    lastCrit = hit.crit;
    ki = Math.min(KI, Math.max(0, ki) + (ki < 0 ? 0 : k.ids.includes("futsu") ? 2 : 1));
  };
  for (let i = 0; i < first.size; i++) {
    const n = slain;
    play(i, i, first.size - 1 - i, false);
    // 九尾の狐は、3枚目のあとから1体につき1回だけ問うてくる。見破れるものとする
    if (foe.id === "kitsune" && !asked && n === slain && i >= 2 && i + 1 < first.size) asked = broke = true;
  }
  combo = saved = 0;
  lost.slice().forEach((i, n, all) => play(i, 99, all.length - 1 - n, true, all.slice(n + 1)));
  if (foe.kind === "raid") gem += raidGem(hp);
  return { dmg: Math.round(dmg), gem, slain };
}
/** その相手と戦うときの持ち物。宝物なしの難題では、宝物を外す */
export const kitFor = (s: HyakkiSave, gear: Gear, foe: { rule?: Rule }, basis?: ReturnType<typeof kitBase>) => loadout(s, foe.rule === "notr" ? { ...gear, tq: "", tq2: "" } : gear, basis);
/** 目安：DEALS の平均。win＝倒しきれる割合（0〜1） */
export type Guess = { dmg: number; gem: number; slain: number; win: number };
/** deals の戦いの平均。often＝まちがえやすいとき */
function average(k: Kit, gear: Gear, foe: Target, st: Style, deals: readonly Deal[] = DEALS, often = false): Guess {
  const sum = { dmg: 0, gem: 0, slain: 0, win: 0 };
  for (const d of deals) {
    const r = trial(k, gear, foe.many?.[DEALS.indexOf(d)] ?? foe, st, d, { slips: often ? d.often : d.slips });
    sum.dmg += r.dmg;
    sum.gem += r.gem;
    sum.slain += r.slain;
    sum.win += r.slain > 0 ? 1 : 0;
  }
  const n = deals.length;
  return { dmg: Math.round(sum.dmg / n), gem: sum.gem / n, slain: Math.round(sum.slain / n), win: sum.win / n };
}
/** 今の装備（gear を渡せばその装備）での目安 */
export const guess = (s: HyakkiSave, foe: Target, st: Style, gear: Gear = s) => average(kitFor(s, gear, foe), gear, foe, st);
/** 目安に、1枚ごとのダメージの平均（blows。たすと、だいたい dmg になる）と、いちばん少ない・多い戦いのダメージ（low・high）を付けたもの */
export type Look = Guess & { blows: Blow[]; low: number; high: number };
export function lookAt(s: HyakkiSave, foe: Target, st: Style, gear: Gear = s): Look {
  const k = kitFor(s, gear, foe);
  const g = average(k, gear, foe, st);
  const logs: Blow[][] = [];
  const all = DEALS.map((d) => {
    const log: Blow[] = [];
    logs.push(log);
    return trial(k, gear, foe, st, d, { slips: d.slips, log }).dmg;
  });
  const blows = Array.from({ length: Math.max(...logs.map((l) => l.length)) }, (_, i): Blow => {
    const at = logs.flatMap((l) => l[i] ?? []);
    return { dmg: Math.round(at.reduce((t, b) => t + b.dmg, 0) / DEALS.length), big: at.filter((b) => b.big).length * 2 >= at.filter((b) => !b.miss).length && at.some((b) => b.big), miss: false, back: i >= foe.size };
  });
  return { ...g, blows, low: Math.min(...all), high: Math.max(...all) };
}

export type Goal = "max" | "safe" | "gem";
export const GOALS: Record<Goal, { name: string; text: string }> = {
  max: { name: "いちばん強い", text: "8割くらい正解できるとき" },
  safe: { name: "まちがえても強い", text: "半分くらい「まだ」になりそうなとき" },
  gem: { name: "霊玉を集める", text: "1戦でもらえる霊玉がいちばん多い" },
};
/**
 * おすすめを探すときの、型ごとの決まった宝物。どちらも「最後の数枚」「奥義」に合う武器とだけ、けたちがいに強くなるので、
 * ほかの宝物で武器を選んだあとでは見つからない。はじめから、この宝物を付けた形でも武器を選ぶ
 */
const KEY_TR: readonly TreasureId[] = ["tamate", "nyoi"];
/** 全部の武器の組をざっと比べる戦い。DEALS の先頭は最後の1枚をまちがえるので、十拳剣のような武器がここで消えてしまう */
const QUICK = [DEALS[1], DEALS[7]];
/** ざっと比べて残す武器の組の数と、そのうち全部の戦いで比べ直す数（宝物の型ごと） */
const KEEP_Q = 90;
const FINE_Q = 25;
/** 宝物を選び直す武器の組の数（1周目・2周目から）と、1つの武器を1本目にした組の上限 */
const BEAM = 6;
const BEAM_NEXT = 2;
const SAME = 2;
/** 見つかった宝物で武器を選び直すときの、宝物の組の数・武器の数・全部の戦いで比べ直す数 */
const KEEP_T = 2;
const KEEP_W = 22;
const FINE_W = 20;
/** 組み合わせを試す宝物の数と、全部の戦いで比べ直す宝物の組の数 */
const KEEP = 12;
const FINE = 8;
export type Advice = Guess & { goal: Goal; gear: Gear };
/**
 * 持っている物の中から、その相手にいちばん合う装備を探す。
 * 武器と宝物をいっぺんに全部試すと遅いので、宝物の型（KEY_TR）ごとに全部の武器の組をざっと比べ、上位だけ、宝物と武器をかわるがわる選び直す。
 * 何万通りも試すので、とちゅうで止められるように、少し試すごとに yield する（adviseSoon）
 */
function* search(s: HyakkiSave, foe: Target, st: Style, goal: Goal): Generator<void, Advice> {
  type Scored = [Gear, number];
  const basis = kitBase(s);
  const ws = WEAPON_IDS.filter((id) => s.lv[id] > 0);
  const ts = TREASURE_IDS.filter((id) => s.tr[id] > 0);
  const point = (g: Gear, deals: readonly Deal[]) => {
    const r = average(kitFor(s, g, foe, basis), g, foe, st, deals, goal === "safe");
    // 同じなら強いほう
    if (goal === "gem") return r.gem + r.dmg / 1e9;
    // 強敵などは、まず倒しきれることを大事にする（ダメージは数千万まで伸びるので、それより大きく掛ける）
    return r.dmg + (foe.kind ? r.win * 1e12 : 0);
  };
  let best = gearOf(s);
  let top = point(best, DEALS);
  /** list を deals の戦いで比べて、良かった順に n 個返す。全部の戦いで比べたときは、いちばん良い装備も覚えておく */
  const sift = function* (list: Gear[], deals: readonly Deal[], n = list.length): Generator<void, Scored[]> {
    const out: Scored[] = [];
    for (const [i, g] of list.entries()) {
      const p = point(g, deals);
      out.push([g, p]);
      if (deals === DEALS && p > top) [best, top] = [g, p];
      if (i % 10 === 9) yield;
    }
    return out.sort((a, b) => b[1] - a[1]).slice(0, n);
  };
  const only = (list: Scored[]) => list.map(([g]) => g);
  /** list を少ない戦いでざっと比べて、上位 n 個だけ全部の戦いで比べ直す */
  const rank = function* (list: Gear[], n: number): Generator<void, Scored[]> {
    return yield* sift(only(yield* sift(list, ROUGH, n)), DEALS);
  };
  /** 武器の組。もろ矢の弓は、2本目を持たないほうが強い */
  const pairs = (arms: WeaponId[], { tq, tq2 }: Gear): Gear[] =>
    arms.flatMap((eq) => (ws.length < 2 ? ([""] as const) : eq === "moroya" ? ([...arms, ""] as const) : arms).filter((eq2) => eq !== eq2).map((eq2) => ({ eq, eq2, tq, tq2 })));
  /** 武器はそのままで、宝物を選び直す。1つずつつけてみて良かった順に KEEP 個を残し、その中の組み合わせを試す */
  const tuneT = function* (w: Gear) {
    const cs = only(yield* rank(ts.map((id) => ({ ...w, tq: id, tq2: "" as const })), KEEP)).map((g) => g.tq);
    return yield* rank(cs.flatMap((a, i) => cs.slice(i + 1).map((b) => ({ ...w, tq: a, tq2: b }))), FINE);
  };
  const worn = (g: Gear) => [g.tq, g.tq2].sort().join();
  const arms2 = (g: Gear) => [g.eq, g.eq2].sort().join();

  // 1. 宝物の型：今の武器に合う2つと、KEY_TR を入れた形
  yield* tuneT(best);
  const keys = KEY_TR.filter((id) => ts.includes(id));
  const plain = [best.tq, best.tq2].find((id) => id && !keys.includes(id)) ?? best.tq;
  const types = new Map([[worn(best), best]]);
  for (const [a, b] of [...keys.map((id) => [plain, id] as const), ...keys.flatMap((a, i) => keys.slice(i + 1).map((b) => [a, b] as const))])
    if (a && a !== b) {
      const g: Gear = { ...best, tq: a, tq2: b };
      types.set(worn(g), types.get(worn(g)) ?? g);
    }
  // 2. 型ごとに、全部の武器の組をざっと比べる
  let list: Scored[] = [];
  for (const g of types.values()) list.push(...(yield* rank(only(yield* sift(pairs(ws, g), QUICK, KEEP_Q)), FINE_Q)));
  list.sort((a, b) => b[1] - a[1]);
  const arms = [...new Set(only(list).flatMap(({ eq, eq2 }) => (eq2 ? [eq, eq2] : [eq])))].slice(0, KEEP_W);
  // 3. 上位の武器の組で宝物を選び直し、見つかった宝物で武器を選び直す
  const triedT = new Set(types.keys());
  const triedW = new Set<string>();
  for (let n = 0; n < 3; n++) {
    const tuned: Scored[] = [];
    const heads = new Map<WeaponId, number>();
    for (const g of only(list)) {
      if (tuned.length >= (n ? BEAM_NEXT : BEAM)) break;
      const same = heads.get(g.eq) ?? 0;
      if (triedW.has(arms2(g)) || same >= SAME) continue;
      heads.set(g.eq, same + 1);
      triedW.add(arms2(g));
      tuned.push((yield* tuneT(g))[0] ?? [g, 0]);
    }
    const fresh = new Map([best, ...only(tuned.sort((a, b) => b[1] - a[1]))].filter((g) => !triedT.has(worn(g))).map((g) => [worn(g), g]));
    list = [];
    for (const [key, g] of [...fresh].slice(0, KEEP_T)) {
      triedT.add(key);
      list.push(...(yield* rank(pairs(arms, g), FINE_W)));
    }
    if (!list.length) break;
    list.sort((a, b) => b[1] - a[1]);
  }
  // 4. 仕上げに、1か所ずつ替えて、もっと良くならないかを全部の戦いで確かめる
  for (let n = 0, was: Gear | null = null; n < 3 && was !== best; n++) {
    was = best;
    const g = best;
    const w = ws.filter((id) => id !== g.eq && id !== g.eq2);
    const t = ts.filter((id) => id !== g.tq && id !== g.tq2);
    yield* sift([...w.flatMap((id) => [{ ...g, eq: id }, { ...g, eq2: id }]), ...t.flatMap((id) => [{ ...g, tq: id }, { ...g, tq2: id }])], DEALS);
  }
  return { ...average(kitFor(s, best, foe, basis), best, foe, st), goal, gear: best };
}
const found = new Map<string, Advice>();
const adviceKey = (s: HyakkiSave, foe: Target, st: Style) => JSON.stringify([WEAPON_IDS.map((id) => memoryPct(s, id)), WEAPON_IDS.map((id) => s.fz[id]?.id ?? 0), s.lv, s.wd, s.aw, s.tr, s.vr, s.fu, s.ch.length, s.pl, [...dwellers(s, 2).values()], foe, st, s.lv.nata ? kitBase(s).gold : 0]);
function remember(key: string, a: Advice) {
  if (found.size > 60) found.clear();
  found.set(key, a);
}
/** 今の装備でも同じ強さなら、今のまま */
function orNow(a: Advice, s: HyakkiSave, foe: Target, st: Style): Advice {
  if (a.goal !== "max" || sameGear(a.gear, s)) return a;
  const now = guess(s, foe, st);
  return now.dmg >= a.dmg && now.win >= a.win ? { ...now, goal: a.goal, gear: gearOf(s) } : a;
}
/** おすすめの装備。同じ持ち物・相手・戦い方なら、前の答えを使う。その場で全部計算するので、画面を出すときは adviseSoon を使う */
export function advise(s: HyakkiSave, foe: Target, st: Style, goals: Goal[] = ["max", "safe", "gem"]): Advice[] {
  const base = adviceKey(s, foe, st);
  return goals.map((goal) => {
    let a = found.get(goal + base);
    if (!a) {
      const run = search(s, foe, st, goal);
      let r = run.next();
      while (!r.done) r = run.next();
      a = r.value;
    }
    remember(goal + base, a);
    return orNow(a, s, foe, st);
  });
}
/** 1回に続けて計算する時間（ミリ秒）。画面の1コマ（約16ms）より短くして、動きや押した反応を止めない */
const SLICE = 6;
/** advise の答えを、もう計算してあるか */
export const advised = (s: HyakkiSave, foe: Target, st: Style, goal: Goal = "max") => found.has(goal + adviceKey(s, foe, st));
/** advise と同じ答えを、少しずつ計算して done に渡す。返すのは、とちゅうでやめる関数 */
export function adviseSoon(s: HyakkiSave, foe: Target, st: Style, goals: Goal[], done: (list: Advice[]) => void): () => void {
  const base = adviceKey(s, foe, st);
  const got: Advice[] = [];
  let run: ReturnType<typeof search> | null = null;
  let t: ReturnType<typeof setTimeout>;
  const step = () => {
    const end = performance.now() + SLICE;
    while (got.length < goals.length) {
      const key = goals[got.length] + base;
      let a = found.get(key);
      if (!a) {
        run ??= search(s, foe, st, goals[got.length]);
        let r = run.next();
        while (!r.done && performance.now() < end) r = run.next();
        if (!r.done) return void (t = setTimeout(step, 8));
        a = r.value;
        run = null;
        remember(key, a);
      }
      got.push(orNow(a, s, foe, st));
    }
    done(got);
  };
  // 開いた画面が出てから始める。もう答えがあるときは、すぐに出す
  t = setTimeout(step, goals.every((g) => found.has(g + base)) ? 0 : 250);
  return () => clearTimeout(t);
}
export const sameGear = (a: Gear, b: Gear) => [a.eq, a.eq2].sort().join() === [b.eq, b.eq2].sort().join() && a.eq === b.eq && [a.tq, a.tq2].sort().join() === [b.tq, b.tq2].sort().join();
/** 装備セットに、今の装備を入れる・セットの装備にする（護符もいっしょに変わる） */
export const saveKit = (k: number) => updateHyakki((s) => ({ ks: { at: Date.now(), a: s.ks.a.map((x, i) => (i === k ? { ...gearOf(s), fu: s.fu } : x)) } }));
export const wearKit = (k: number) =>
  updateHyakki((s) => {
    const x = s.ks.a[k];
    return x ? { ...gearOf(x), auto: 0, eqAt: Date.now(), tqAt: Date.now(), fu: x.fu, fuAt: Date.now() } : {};
  });
export const wearingKit = (s: HyakkiSave, k: number) => !!s.ks.a[k] && !s.auto && s.ks.a[k].fu === s.fu && sameGear(s.ks.a[k], s);
/** 装備を変える。自分で選んだときは、おまかせを切る（次の戦いで勝手に変わらないように） */
export const putOn = (g: Gear, auto = 0) => updateHyakki(() => ({ ...gearOf(g), auto, eqAt: Date.now(), tqAt: Date.now() }));

/* ---------- 保存（端末とアカウント） ---------- */
const KEY = "kobun-game:hyakki";
const EMPTY = cleanHyakki({});
let cache: HyakkiSave | null = null;
/** cache を作った、または書いたときの文字列。同じなら読み直さない */
let raw: string | null = null;
const listeners = new Set<() => void>();
function read(): HyakkiSave {
  if (cache) return cache;
  try {
    raw = localStorage.getItem(KEY);
    cache = cleanHyakki(JSON.parse(raw || "{}"));
  } catch {
    cache = EMPTY;
  }
  return cache;
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  // 使っている部品の数だけ呼ばれるので、中身が変わったときだけ読み直す
  const reload = () => {
    try {
      if (cache && localStorage.getItem(KEY) === raw) return fn();
    } catch {}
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
  const change = fn(s);
  // 変わる物がなければ、保存も描き直しもしない
  if (Object.keys(change).length === 0) return;
  cache = cleanHyakki({ ...s, ...change });
  try {
    const text = JSON.stringify(cache);
    localStorage.setItem(KEY, text);
    raw = text;
  } catch {}
  cloudMirror(KEY, cache);
  listeners.forEach((l) => l());
}
/** 次の段階へ覚醒できるか */
export const canAwake = (s: HyakkiSave, id: WeaponId) => awake(s, id) < MAX_AW && lvOf(s, id) >= MAX_LV && gemsOf(s) >= AWAKE[awake(s, id) + 1].cost && hornsOf(s) >= AWAKE[awake(s, id) + 1].horn;
/** 1本目を id にしたときの2本目：入れかえになるときは、今の1本目。もろ矢の弓は1本だけで使うので外す */
export const nextSecond = ({ eq, eq2 }: Pick<Gear, "eq" | "eq2">, id: WeaponId) => (id === "moroya" ? "" : eq2 === id ? eq : eq2);
export function useHyakki() {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const equip = useCallback((id: WeaponId) => updateHyakki((x) => ({ eq: id, eq2: nextSecond(x, id), auto: 0, eqAt: Date.now() })), []);
  const second = useCallback((id: WeaponId) => updateHyakki((x) => ({ eq2: x.eq2 === id ? "" : id, auto: 0, eqAt: Date.now() })), []);
  const awaken = useCallback((id: WeaponId) => updateHyakki((x) => (canAwake(x, id) ? { aw: { ...x.aw, [id]: x.aw[id] + 1 } } : {})), []);
  const forge = useCallback(
    (id: WeaponId) =>
      updateHyakki((x) => (x.lv[id] > 0 && lvOf(x, id) < MAX_LV && gemsOf(x) >= upCost(x.lv[id]) ? { lv: { ...x.lv, [id]: x.lv[id] + 1 } } : {})),
    [],
  );
  // 宝物は2つまで。3つ目を選ぶと、先に選んだほうが外れる。もう一度押すと外す
  const wear = useCallback(
    (id: TreasureId) =>
      updateHyakki((x) => {
        const on = [x.tq, x.tq2].filter((t): t is TreasureId => !!t);
        const [tq = "", tq2 = ""] = on.includes(id) ? on.filter((t) => t !== id) : [...on, id].slice(-2);
        return x.tr[id] > 0 ? { tq, tq2, auto: 0, eqAt: Date.now(), tqAt: Date.now() } : {};
      }),
    [],
  );
  return { s, equip, second, forge, awaken, wear };
}
