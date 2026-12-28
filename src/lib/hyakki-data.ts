/**
 * 百鬼夜行の決まりの表（弱点・しかけ・奥義・そろえる組・大妖怪・依頼）。数字の計算は hyakki.ts。
 * 弱点や組の理由は古典に出てくる話にもとづく。話がないものは、ないと書く。
 */
import type { BossId, ItemId, QuestId, WeaponId, YokaiId } from "./hyakki-save";

export type RaidId = "mukade" | "dojoji" | "ushioni";
export type FoeId = YokaiId | BossId | RaidId | "andon" | "otake";

/** 二つの強さを足し合わせるときの単位。pct＝攻撃を何%上げるか、ward＝強敵の回復を減らす割合、gem＝戦いのあとの霊玉 */
export type Power = { atk?: number; pct?: number; crit?: number; back?: number; guard?: number; first?: number; gem?: number; ward?: number };

/* ---------- 弱点：装備の1本目か2本目がこれなら、攻撃が2倍 ---------- */
export const WEAK_MUL = 2;
const BOWS: WeaponId[] = ["yumi", "kuwa", "yoshitsune", "yoichi", "raijodo", "azusa", "makako", "moroya", "michinaga", "hama", "akuta", "tametomo", "hidesato"];
export const WEAK: Record<FoeId, { ids: WeaponId[]; name: string; why: string }> = {
  kitsune: { ids: BOWS, name: "弓", why: "玉藻前は、那須野で武士の矢に射られた。能『殺生石』" },
  nekomata: { ids: ["uzuchi", "yumi", "ayame", "hama"], name: "卯槌・桃の弓・菖蒲の太刀・破魔弓", why: "退治した話はないので、魔よけの道具が効く" },
  oni: { ids: ["higekiri", "onimaru", "hari"], name: "髭切・鬼丸・針の刀", why: "渡辺綱が、羅生門の鬼の腕を斬った。能『羅生門』。針の刀は、一寸法師が鬼を追いはらった刀" },
  tsuchigumo: { ids: ["hizamaru"], name: "膝丸", why: "源頼光が斬り、刀は「蜘蛛切」とよばれた。『平家物語』剣巻" },
  tengu: { ids: ["juzumaru", "yoshitsune", "sanko"], name: "数珠丸・義経の弓・三鈷杵", why: "仏の力に負ける話が多い。能『鞍馬天狗』では、牛若（義経）に兵法を教えた" },
  nue: { ids: ["shishio", "raijodo", "haya"], name: "獅子王・雷上動・猪早太の刀", why: "射落とした源頼政にゆかりの刀と弓、とどめを刺した家来の刀" },
  shuten: { ids: ["dojigiri", "hari"], name: "童子切・針の刀", why: "源頼光が首を斬ったと伝わる刀と、一寸法師が鬼を追いはらった刀" },
  orochi: { ids: ["totsuka", "kusanagi", "nukemaru"], name: "十拳剣・草薙剣・抜丸", why: "スサノオが十拳剣で斬り、その尾から草薙剣が出た。抜丸は、ひとりでに抜けて大蛇を追いはらった" },
  mukade: { ids: BOWS, name: "弓", why: "俵藤太が、三本目の矢で眉間を射ぬいた。『俵藤太物語』" },
  dojoji: { ids: ["juzumaru", "nukemaru", "sanko"], name: "数珠丸・抜丸・三鈷杵", why: "僧が法華経で救ったので、仏の道具が効く。抜丸は、大蛇を追いはらった刀" },
  ushioni: { ids: ["higekiri", "uzuchi"], name: "髭切・卯槌", why: "鬼を斬った刀と、魔よけの槌が効く" },
  otake: { ids: ["dojigiri", "kotsuren"], name: "童子切・小通連", why: "鈴鹿御前が宝剣を取り上げると、守りがとけて討たれた。小通連は、その宝剣。童子切は、鬼の頭の酒呑童子を斬った刀" },
  andon: { ids: ["mikazuki", "kuwa", "nikkari"], name: "三日月宗近・桑の弓・にっかり青江", why: "退治した話はないので、月の光と魔よけの矢、幽霊を斬った刀が効く" },
};

/* ---------- しかけ：ふつうの妖怪の、戦い方のちがい ---------- */
export const TRICK: Record<YokaiId, { name: string; text: string }> = {
  kitsune: { name: "化ける", text: "とちゅうで、前に覚えた語を4択で問うてくる。見破ると、攻撃が1.5倍" },
  nekomata: { name: "闇にひそむ", text: "3連より前は攻撃が8割。3連からは1.3倍" },
  oni: { name: "かたい皮", text: "会心は1.4倍きくが、ふつうの攻撃は9割" },
  tsuchigumo: { name: "糸", text: "糸がからんで攻撃が7割。3連で断つと、そのあと1.3倍" },
  tengu: { name: "つむじ風", text: "3語に1語、風がふく。急いで答えると1.5倍" },
};
/** つむじ風のカードを何秒以内にめくればよいか・タイプの持ち時間の割合 */
export const WIND = { sec: 5, rate: 0.6 };

/* ---------- 妖術：進むほど妖怪が身につける。攻撃の数字を上げるだけでは破れない ---------- */
export type JutsuId = "kekkai" | "mikiri" | "saisei" | "bunshin" | "noroi" | "fuin" | "kakushi" | "kyusho" | "teshita" | "henshin" | "hitokuchi" | "narisumashi" | "ikiryo" | "oowaza";
/** hard＝倒すまでの枚数が増えるもの（1体に1つまで）、calm＝魔よけ（卯槌・「ず」の護符）で消せるもの */
export const JUTSU: Record<JutsuId, { name: string; text: string; src?: string; hard?: true; calm?: true }> = {
  kekkai: { name: "結界", text: "攻撃を2回はね返す。会心は2回分。奥義なら1回で破れる", hard: true },
  mikiri: { name: "見切り", text: "1回の攻撃で減る体力は、3分の1まで。奥義は見切れない", hard: true },
  saisei: { name: "再生", text: "倒しきれないと、そのたびに体力が1割（与えたダメージの半分まで）もどる", hard: true },
  bunshin: { name: "分身", text: "1回おきに分身に当たり、攻撃が3割になる。会心なら本体に当たる", calm: true },
  noroi: { name: "呪い", text: "「まだ」のあと、次の2回の攻撃が半分になる", calm: true },
  fuin: { name: "武器封じ", text: "3連するまで、武器の強みが効かない", calm: true },
  kakushi: { name: "弱点かくし", text: "2回当てるまで、弱点が効かない", calm: true },
  kyusho: { name: "急所", text: "意味が3つ以上ある語に正解すると、攻撃が2倍" },
  teshita: { name: "手下", text: "手下2体を倒すまで、本体に当たらない。会心で2体、奥義なら全部倒せる。「まだ」で1体もどる", hard: true },
  henshin: { name: "変身", text: "体力が半分になると必ず踏みとどまり、別の妖怪の姿になる。弱点としかけも変わる", hard: true },
  hitokuchi: { name: "鬼の一口", text: "5枚のうちに倒さないと、連をまるごと食われる", src: "『伊勢物語』の芥川で、女を「一口に食ひてけり」という鬼から" },
  narisumashi: { name: "なりすまし", text: "ときどき、覚えた語の意味が本物か偽物かを問う。見抜くと次の攻撃が2倍、まちがえると半分" },
  ikiryo: { name: "生霊", text: "前にまちがえた語が取り憑き、攻撃が4割になる。その語に正解すると離れて、攻撃が2倍", src: "『源氏物語』で葵の上に取り憑いた、六条御息所から" },
  oowaza: { name: "大技", text: "3枚後に攻撃してくる。くらうと気がなくなり、次の2回の攻撃が半分。会心か奥義で止められる" },
};
export const JUTSU_IDS = Object.keys(JUTSU) as JutsuId[];
/**
 * 持っていると、その妖術が効かなくなる物（魔よけの「calm」は、卯槌と「ず」の護符がまとめて消す）。
 * 得になる「急所」と、問いに答える「なりすまし」は、消す物を作らない
 */
export const BREAK: Partial<Record<ItemId, JutsuId[]>> = {
  sanko: ["kekkai"], heshikiri: ["kekkai"], tametomo: ["mikiri"], raijodo: ["mikiri"], hiuchi: ["saisei"],
  kogitsune: ["bunshin"], shoma: ["bunshin", "kakushi", "henshin"], odenta: ["noroi"], katashiro: ["noroi"], kotsuren: ["fuin"], hidesato: ["kakushi"],
  iwatoshi: ["teshita"], momo: ["teshita"], higekiri: ["henshin"], akuta: ["hitokuchi"], dojigiri: ["hitokuchi"],
  haya: ["oowaza"], fue: ["oowaza"],
  uzuchi: ["bunshin", "noroi", "fuin", "kakushi"],
};
/** 生霊に憑かれても攻撃が下がらない物。憑いた語の2倍は得なので、生霊そのものは消さない */
export const UNHAUNT: ItemId[] = ["nikkari", "keshi"];
/** 護身剣で、攻撃が下がらなくなる妖術 */
const SHIELD: JutsuId[] = ["bunshin", "noroi", "ikiryo", "oowaza", "narisumashi"];
/** その妖術に効く物（消せる物と、下がらなくなる物） */
export const breakers = (j: JutsuId): ItemId[] => [...(Object.keys(BREAK) as ItemId[]).filter((id) => BREAK[id]!.includes(j)), ...(j === "ikiryo" ? UNHAUNT : []), ...(SHIELD.includes(j) ? ["goshin" as const] : [])];
/** 妖術1つにつき、倒したときに増える霊玉 */
export const JUTSU_GEM = 10;

/** 金色の狐：いつもの妖怪を倒したあと、まれに出る。装備の強さに関係なく、3回当てれば（会心は2回分）つかまえられる */
export const GOLD = { rate: 0.05, hp: 3, turns: 4, gem: 150 };

/* ---------- 奥義：正解5回で気がたまり、次の1枚で自動で出る ---------- */
export const KI = 5;
type Kind = "ichi" | "tame" | "yumi" | "mamori" | "ran" | "sue" | "ren" | "tama" | "iyashi";
/**
 * mul＝攻撃の倍率、crit＝会心のときだけの倍率、sure＝必ず会心、keep＝連が切れない、gem＝正解ごとの霊玉、left＝あと何回か。
 * now＝出したその場でも効くもの（連が増える・連を守る回数が増える）
 */
export type Ougi = { name: string; mul: number; crit: number; sure: boolean; keep: boolean; gem: number; left: number; now: { combo?: number; guard?: number } | null; text: string };
/** 「戦いの終わりまで」の奥義の left */
export const TO_END = 999;
const OUGI: Record<WeaponId, [string, Kind]> = {
  yumi: ["追儺の矢", "yumi"], kuwa: ["四方の矢", "yumi"], yoshitsune: ["八艘飛び", "ren"], yoichi: ["扇の的", "ichi"], raijodo: ["鵺落とし", "tame"],
  higekiri: ["鬼の腕", "tame"], kogitsune: ["狐火", "ran"], onimaru: ["夢斬り", "ichi"], kogarasu: ["烏羽", "tama"], shishio: ["獅子吼", "ran"],
  hizamaru: ["蜘蛛切", "mamori"], dojigiri: ["大江山", "ichi"], kusanagi: ["草薙ぎ", "sue"], uzuchi: ["魔よけ", "mamori"], iwatoshi: ["薙ぎ払い", "ran"],
  nukemaru: ["ひとり抜き", "ichi"], juzumaru: ["念珠", "sue"], odenta: ["病ばらい", "iyashi"], mikazuki: ["月の光", "yumi"], futsu: ["神の目ざめ", "ran"],
  ohabari: ["火神斬り", "tame"], nuboko: ["国生み", "sue"],
  azusa: ["弦打ち", "yumi"], ayame: ["菖蒲打ち", "mamori"], yagen: ["薬研通し", "iyashi"], tonbo: ["蜻蛉返り", "ren"], nikkari: ["灯籠斬り", "ichi"],
  shichishi: ["七つの枝", "ran"], heshikiri: ["棚ごと圧し切り", "tame"], ikutachi: ["根の国", "sue"], makako: ["返し矢", "tame"],
  hama: ["正月の的", "yumi"], akuta: ["戸口の番", "mamori"], haya: ["九刀", "ran"], sanko: ["飛行三鈷", "ichi"], kotsuren: ["空飛ぶ剣", "ren"], ima: ["懐の守り", "iyashi"],
  tametomo: ["船沈め", "ichi"], hidesato: ["三の矢", "tame"], tadamori: ["銀箔の光", "ichi"], tomoe: ["最後のいくさ", "ran"], hateki: ["破敵の符", "sue"], goshin: ["護身の符", "mamori"],
  makuragami: ["紙燭の火", "mamori"], noto: ["死出の供", "ran"], nata: ["もと光る竹", "tama"], senbon: ["五条天神", "ren"], moroya: ["ただ一矢", "ichi"],
  totsuka: ["切り散らし", "tame"], michinaga: ["延べの矢", "yumi"], hari: ["目から出る", "ichi"],
};
/** u＝覚醒の段階（0〜2）。奥義も1段階ごとに強くなる */
export function ougiOf(id: WeaponId, u: number): Ougi {
  const [name, k] = OUGI[id];
  const base = { name, mul: 1, crit: 1, sure: false, keep: false, gem: 0, left: 0, now: null };
  switch (k) {
    case "ichi": return { ...base, mul: 3 + u, left: 1, text: `次の一撃が${3 + u}倍` };
    case "tame": return { ...base, crit: 2.5 + u, left: 1, text: `力をため、次の会心がさらに${2.5 + u}倍` };
    case "yumi": return { ...base, sure: true, left: 3 + u, text: `次の${3 + u}回は必ず会心` };
    case "ran": return { ...base, mul: 2, left: 2 + u, text: `次の${2 + u}回が2倍` };
    case "sue": return { ...base, mul: [1.35, 1.5, 1.7][u], left: TO_END, text: `戦いの終わりまで攻撃${[1.35, 1.5, 1.7][u]}倍` };
    case "ren": return { ...base, mul: 2, left: 1, now: { combo: 3 + 2 * u }, text: `その場で${3 + 2 * u}連ふえ、次の一撃が2倍` };
    case "tama": return { ...base, mul: 1.5, gem: 4 + 2 * u, left: 3, text: `次の3回は攻撃1.5倍で、正解ごとに霊玉+${4 + 2 * u}` };
    case "iyashi": return { ...base, mul: 2.5, left: 1, now: { guard: 1 + u }, text: `次の一撃が2.5倍。「まだ」でも連が切れない回数が${1 + u}回ふえる` };
    default: return { ...base, mul: 1.5, keep: true, left: 3 + u, text: `次の${3 + u}語は攻撃1.5倍で、連が切れない` };
  }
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
  { id: "ise", name: "伊勢物語", ids: ["azusa", "karagoromo"], power: { pct: 6 }, src: "二十四段の「梓弓」の歌と、東下りの「唐衣」の歌" },
  { id: "nikki", name: "日記と随筆", ids: ["suzuri", "tosa"], power: { gem: 8 }, src: "『徒然草』の書き出しの硯と、『土佐日記』" },
  { id: "nobunaga", name: "信長の愛刀", ids: ["yagen", "heshikiri"], power: { pct: 8 }, src: "どちらも、織田信長が持っていたと伝わる" },
  { id: "ryugu", name: "竜宮の宝", ids: ["tamate", "nyoi"], power: { pct: 12 }, src: "竜宮のみやげの箱と、龍王が持つとされた玉" },
  { id: "amakuni", name: "神々の授け物", ids: ["ikutachi", "makako"], power: { pct: 15 }, src: "スサノオのもとから持ち帰った太刀と、天の神から授かった弓。『古事記』" },
  { id: "gikeiki", name: "義経記", ids: ["ima", "iwatoshi"], power: { pct: 6 }, src: "義経の守り刀と、弁慶の薙刀" },
  { id: "tadamori", name: "平忠盛", ids: ["tadamori", "nukemaru"], power: { pct: 8 }, src: "宮中の闇討ちを防いだ木太刀と、大蛇を追いはらった刀。『平家物語』『平治物語』" },
  { id: "harae", name: "源氏物語の祓え", ids: ["katashiro", "keshi"], power: { gem: 8 }, src: "須磨の巻で海に流した人形と、葵の巻の芥子の香" },
  { id: "kamiyo", name: "神代のお守り", ids: ["momo", "hiuchi"], power: { pct: 6 }, src: "イザナギを救った桃と、ヤマトタケルを救った火打石。『古事記』" },
  { id: "seimei", name: "宮中の霊剣", ids: ["hateki", "goshin"], power: { pct: 12, guard: 1 }, src: "皇位のしるしに準じて宮中に置かれた、二本の霊剣" },
  { id: "nandai", name: "五つの難題", ids: ["hachi", "eda", "kawagoromo", "tama", "koyasu"], power: { pct: 25, crit: 0.5 }, src: "かぐや姫が五人の求婚者に求めた宝。『竹取物語』" },
  { id: "tenka", name: "天下五剣", ids: ["dojigiri", "mikazuki", "odenta", "juzumaru", "onimaru"], power: { pct: 30, crit: 0.3 }, src: "名刀の中でも、とくにすぐれているとされた五本" },
  { id: "jingi", name: "三種の神器", ids: ["kusanagi", "kagami", "magatama"], power: { pct: 40, guard: 1 }, src: "天皇の位のしるしとして伝わる宝" },
];

/* ---------- 相棒の技：決まった2本を装備して5連すると、1戦に1回だけ出る。組み合わせは自分で見つける ---------- */
export type Duo = { id: string; name: string; ids: [WeaponId, WeaponId]; mul: number; gem?: number; guard?: number; ki?: number; hint: string; src: string };
export const DUO_AT = 5;
/** はじめて見つけたときの霊玉 */
export const DUO_GEM = 30;
export const DUOS: Duo[] = [
  { id: "mayoke", name: "魔よけの弓", ids: ["yumi", "kuwa"], mul: 2.5, guard: 1, hint: "鬼を追う弓と、天地四方を射る弓", src: "桃の弓は大晦日の追儺に、桑の弓は男の子の誕生に使われた" },
  { id: "sekku", name: "節の守り", ids: ["uzuchi", "ayame"], mul: 2, guard: 2, hint: "正月の卯の日と、五月五日", src: "卯槌も菖蒲も、節目の日に悪いものをはらうとされた" },
  { id: "genji", name: "源氏の兄弟", ids: ["higekiri", "hizamaru"], mul: 3, guard: 1, hint: "いっしょに作られた、源氏の二本の刀", src: "源満仲がいっしょに作らせた。『平家物語』剣巻" },
  { id: "shuju", name: "弁慶と牛若", ids: ["yoshitsune", "iwatoshi"], mul: 3, ki: 2, hint: "主君の弓と、家来の薙刀", src: "武蔵坊弁慶は、義経に最後まで付き従った。『義経記』" },
  { id: "yashima", name: "屋島の風", ids: ["yoshitsune", "yoichi"], mul: 3, hint: "海に落とした弓と、扇を射た弓", src: "どちらも屋島の戦いの話。『平家物語』巻十一" },
  { id: "munechika", name: "三条宗近", ids: ["kogitsune", "mikazuki"], mul: 3.5, ki: 2, hint: "同じ刀鍛冶が打った、狐と月", src: "どちらも、平安時代の刀鍛冶、三条宗近の作と伝わる" },
  { id: "heike", name: "平家の宝刀", ids: ["kogarasu", "nukemaru"], mul: 3, gem: 10, hint: "烏が運んだ刀と、ひとりでに抜ける刀", src: "どちらも平家に代々伝わった刀とされる" },
  { id: "nobunaga", name: "天下布武", ids: ["yagen", "heshikiri"], mul: 3.5, hint: "織田信長のもとにあった二本", src: "どちらも、織田信長が持っていたと伝わる" },
  { id: "yorimasa", name: "鵺退治", ids: ["shishio", "raijodo"], mul: 3.5, ki: 2, hint: "鵺を射た弓と、そのほうび", src: "源頼政が鵺を射た弓と、ほうびにもらった刀" },
  { id: "raiko", name: "頼光の二振り", ids: ["hizamaru", "dojigiri"], mul: 4, guard: 1, hint: "土蜘蛛を斬った刀と、大江山の鬼を斬った刀", src: "どちらも、源頼光の化け物退治の刀と伝わる" },
  { id: "onikiri", name: "鬼斬り", ids: ["onimaru", "dojigiri"], mul: 4, hint: "夢の小鬼と、大江山の鬼", src: "どちらも鬼を斬ったと伝わり、天下五剣に数えられる" },
  { id: "isonokami", name: "石上の神宝", ids: ["futsu", "shichishi"], mul: 4, ki: 3, hint: "奈良の、同じ神宮にゆかりのある二本", src: "どちらも石上神宮に伝わる" },
  { id: "kuniumi", name: "国生みと火の神", ids: ["nuboko", "ohabari"], mul: 4.5, hint: "島を生んだ矛と、父神の怒りの剣", src: "どちらもイザナギの話に出てくる。『古事記』" },
  { id: "susanoo", name: "スサノオの試練", ids: ["kusanagi", "ikutachi"], mul: 4.5, guard: 1, hint: "大蛇の尾から出た剣と、根の国から持ち帰った太刀", src: "どちらもスサノオの話に出てくる。『古事記』" },
  { id: "akutagawa", name: "昔、男ありけり", ids: ["azusa", "akuta"], mul: 2.5, guard: 1, hint: "三年待った女の歌の弓と、女を守ろうとした男の弓", src: "どちらも『伊勢物語』の話の弓" },
  { id: "ushiwaka", name: "鞍馬の守り", ids: ["ima", "yoshitsune"], mul: 3, guard: 1, hint: "同じ持ち主の、守り刀と弓", src: "どちらも、源義経の持ち物" },
  { id: "tadamori", name: "忠盛の二振り", ids: ["tadamori", "nukemaru"], mul: 3.5, ki: 2, hint: "抜けない刀と、ひとりでに抜ける刀", src: "どちらも、平清盛の父、忠盛の話に出てくる" },
  { id: "kokonokatana", name: "鵺のとどめ", ids: ["raijodo", "haya"], mul: 3.5, hint: "鵺を射落とした弓と、駆けよって刺した刀", src: "源頼政と、その家来の猪早太。『平家物語』巻四" },
  { id: "gouyumi", name: "二人の弓の名手", ids: ["tametomo", "hidesato"], mul: 4, hint: "船を沈めた弓と、大百足を射た弓", src: "源為朝と、俵藤太" },
  { id: "seimei", name: "二つの霊剣", ids: ["hateki", "goshin"], mul: 4.5, guard: 1, hint: "敵を破る剣と、身を守る剣", src: "宮中に置かれた、一そろいの霊剣" },
];
export const duoText = (d: Duo) => [`${DUO_AT}連で、${d.mul}倍の会心`, d.guard && `連が切れない回数+${d.guard}`, d.ki && `気+${d.ki}`, d.gem && `霊玉+${d.gem}`].filter(Boolean).join("、");

/* ---------- 助動詞の護符：助動詞・敬語ドリルの1種類を全部正解するともらえる。身につけるのは1枚 ---------- */
/** id はドリルの種類（grammar.ts の TOPICS）と同じ。when・v・n は一覧で大きく見せる言葉、mean は元になった意味 */
export type Charm = { id: string; name: string; mean: string; when: string; v: string; n: string; text: string; power?: Power };
export const CHARMS: Charm[] = [
  { id: "ru", name: "る", mean: "自発「ひとりでに〜する」", when: "連が切れても", v: "2連", n: "残る", text: "「まだ」で連が切れても、ひとりでに2連までは残る" },
  { id: "su", name: "す", mean: "使役「〜させる」", when: "2本目の武器に", v: "半分", n: "攻撃を足す", text: "2本目の武器にも戦わせる。その攻撃の半分を足す" },
  { id: "mu", name: "む", mean: "意志「〜しよう」", when: "最初の3枚", v: "必ず", n: "会心", text: "最初の3枚は必ず会心", power: { first: 3 } },
  { id: "beshi", name: "べし", mean: "当然「〜するはずだ」", when: "4枚目ごと", v: "1.5倍", n: "必ず会心", text: "4枚目ごとに必ず会心で、さらに1.5倍" },
  { id: "tsunu", name: "つ", mean: "完了「〜てしまう」", when: "最後の1枚", v: "3倍", n: "攻撃", text: "最後の1枚が3倍" },
  { id: "keri", name: "けり", mean: "過去「〜た」", when: "前にまちがえた語", v: "1.5倍", n: "攻撃", text: "前にまちがえたことのある語に1.5倍" },
  { id: "suiryo", name: "らむ", mean: "推量「〜ているだろう」", when: "まだ覚えていない語", v: "1.5倍", n: "攻撃", text: "まだ覚えていない語に正解すると1.5倍" },
  { id: "nari", name: "なり", mean: "断定「〜である」", when: "すばやく答えると", v: "1.3倍", n: "攻撃", text: "迷わず答えると1.3倍（カードは4秒でめくる、タイプは意味1つ10秒まで）" },
  { id: "ni", name: "に", mean: "接続「〜ので」「〜と」", when: "連が続くほど", v: "+50%", n: "攻撃 最大", text: "1連ごとに攻撃+5%（10連まで）" },
  { id: "nu", name: "ず", mean: "打消「〜ない」", when: "妖怪のしかけ", v: "無効", n: "攻撃が下がらない", text: "妖怪のしかけと、分身・呪い・武器封じ・弱点かくしが効かない" },
  { id: "namu", name: "なむ", mean: "願望「〜てほしい」", when: "戦いのあと", v: "+15", n: "霊玉", text: "戦いのあと霊玉+15", power: { gem: 15 } },
  { id: "ruri", name: "り", mean: "存続「〜ている」", when: "「まだ」でも", v: "2回", n: "連を守る", text: "「まだ」でも2回は連が切れない", power: { guard: 2 } },
  { id: "shi", name: "し", mean: "強意「し」", when: "会心が出ると", v: "+0.6倍", n: "会心", text: "会心の倍率+0.6", power: { crit: 0.6 } },
  { id: "shurui", name: "敬", mean: "敬語の種類", when: "強敵・大妖怪・百物語", v: "1.4倍", n: "攻撃", text: "強敵・大妖怪・百物語の相手に1.4倍" },
  { id: "houkou", name: "奉", mean: "敬意の方向", when: "「まだ」を取り返すと", v: "+1.5倍", n: "攻撃", text: "「まだ」の語を取り返すときの倍率+1.5", power: { back: 1.5 } },
];

/* ---------- 物語のおみくじ：毎日入れかわる ---------- */
/** ids＝ゆかりの物（いつものおみくじからも出る）、lim＝その日だけ出る限定の武器 */
export type Tale = { id: string; name: string; ids: ItemId[]; lim: WeaponId; text: string };
/** 運（大吉など）が決まったあと、その物語の物になる割合 */
export const TALE_RATE = 0.5;
/** 限定の武器が出る割合（%。小吉から分ける）と、必ず出るまでの回数。回数は、物語が変わっても引きつぐ */
export const LIMIT_RATE = 1;
export const LIMIT_PITY = 60;
export const TALES: Tale[] = [
  { id: "genji", name: "源氏物語", ids: ["yugao", "mari", "takimono", "misu", "fusego", "katashiro", "keshi"], lim: "makuragami", text: "紫式部が書いた、五十四帖の長い物語。平安時代の中ごろにできた" },
  { id: "heike", name: "平家物語", ids: ["kuwa", "yoshitsune", "sai", "yoichi", "saeda", "higekiri", "hizamaru", "seizan", "kogarasu", "shishio", "haya", "tadamori", "tomoe"], lim: "noto", text: "平家が栄えて滅びるまでをえがいた、鎌倉時代の軍記物語。琵琶法師が語って広めた" },
  { id: "taketori", name: "竹取物語", ids: ["hagoromo", "eda", "hachi", "kawagoromo", "tama", "koyasu", "kusuri"], lim: "nata", text: "作者はわからない。『源氏物語』で「物語の出で来はじめの祖」とよばれた" },
  { id: "bushi", name: "武士の物語", ids: ["iwatoshi", "ima", "nukemaru", "raijodo", "onimaru", "tametomo", "dojigiri"], lim: "senbon", text: "『保元物語』『平治物語』『源平盛衰記』『太平記』『義経記』など、武士の戦いや活躍をえがいた物語" },
  { id: "zuihitsu", name: "随筆と日記", ids: ["misu", "uzuchi", "suzuri", "tosa", "biwa", "sugi"], lim: "moroya", text: "清少納言の『枕草子』、兼好法師の『徒然草』、紀貫之の『土佐日記』、菅原孝標女の『更級日記』など" },
  { id: "kojiki", name: "古事記", ids: ["kusanagi", "ohabari", "nuboko", "futsu", "ikutachi", "makako", "kagami", "magatama", "momo", "hiuchi"], lim: "totsuka", text: "712年に太安万侶がまとめた、神々と天皇の物語。ゆかりの物は、超大吉が多い" },
  { id: "uta", name: "歌の物語", ids: ["azusa", "akuta", "karagoromo", "tobiume"], lim: "michinaga", text: "歌を中心に語る『伊勢物語』と、菅原道真の歌ものせる歴史物語『大鏡』" },
  { id: "mukashi", name: "昔話と説話", ids: ["biwa", "kozuchi", "kakuremino", "tamate", "sessho", "nyoi", "sanko", "kotsuren", "fue", "hidesato", "darani"], lim: "hari", text: "平安時代の終わりごろの『今昔物語集』や、室町時代ごろの『御伽草子』など" },
];

/* ---------- 週がわりの大妖怪 ---------- */
export type Raid = { id: RaidId; name: string; yomi: string; src: string };
export const RAIDS: Raid[] = [
  { id: "mukade", name: "大百足", yomi: "おおむかで", src: "三上山を七巻き半していた。瀬田の橋で俵藤太がたのまれて退治した。『俵藤太物語』" },
  { id: "dojoji", name: "道成寺の大蛇", yomi: "どうじょうじのだいじゃ", src: "僧を思いつめた女が大蛇になり、鐘にかくれた僧を焼いた。『今昔物語集』巻十四" },
  { id: "ushioni", name: "牛鬼", yomi: "うしおに", src: "「名おそろしきもの」の一つ。『枕草子』" },
];

/* ---------- 強敵の手ごわさ：1枚ごとの持ち時間と、札のしかけ ---------- */
/** 時間切れが LAMPS 回になると負け。時間切れの札は、当たっても攻撃が LATE 倍で、連が切れる */
export const LAMPS = 3;
export const LATE = 0.5;
/** sec＝1枚を何秒でめくるか（タイプは、持ち時間を12秒とくらべた割合に縮める）。step＝1枚進むごとに短くなる秒 */
export const PERIL: Record<BossId, { name: string; text: string; sec: number; step: number }> = {
  nue: { name: "黒雲", text: "札の字が、3秒で黒雲にかくれる", sec: 8, step: 0 },
  shuten: { name: "酔い", text: "酒に酔わされて、札がさかさまに見える", sec: 7, step: 0 },
  orochi: { name: "八つの首", text: "1枚進むごとに、持ち時間が短くなる", sec: 9, step: 0.35 },
};
/** 強敵の守り：1枚で減らせる体力は6分の1まで。奥義なら3分の1まで */
export const bossCap = (max: number, art: boolean) => Math.ceil(max / (art ? 3 : 6));
/** 巣・難題・嵐の守り：1枚で減らせる体力の上限。1語や2語で倒して終わらないように、5語の巣は3語、10語の難題と嵐は4語より前には倒せない */
export const dareCap = (max: number, kind: DareKind) => Math.ceil(max * (kind === "su" ? 0.4 : 0.3));
/** i 枚目（0から）の持ち時間。倒すほど少し短くなる */
export const perilSec = (id: BossId, beaten: number, i: number) => Math.max(4, PERIL[id].sec - PERIL[id].step * i - 0.25 * Math.min(beaten, 6));

/* ---------- いろいろな挑戦（決まりと計算は hyakki-dare.ts） ---------- */
/** kaguya＝五つの難題、arashi＝土佐日記の旅の嵐、su＝妖怪の巣、ada＝敵討ち、soudori＝意味総取り */
export type DareKind = "kaguya" | "arashi" | "su" | "ada" | "soudori";
export const DARES: DareKind[] = ["kaguya", "arashi", "su", "ada", "soudori"];
/** 難題の条件：noart＝奥義なし、notr＝宝物なし、three＝3回「まだ」で負け、fast＝すばやい攻撃だけ、combo＝3連からの攻撃だけ */
export type Rule = "noart" | "notr" | "three" | "fast" | "combo";

/* ---------- 今日の依頼 ---------- */
/** goals＝3つの段。段ごとに霊玉がもらえる。どの日でも、だれでも進められるものだけにする */
export type Quest = { id: QuestId; text: (n: number) => string; goals: [number, number, number] };
export const QUESTS: Quest[] = [
  { id: "learn", text: (n) => `${n}語に正解する`, goals: [30, 80, 150] },
  { id: "redo", text: (n) => `前にまちがえた語に${n}回正解する`, goals: [10, 30, 60] },
  { id: "fresh", text: (n) => `まだ覚えていない語に${n}回正解する`, goals: [10, 25, 50] },
  { id: "many", text: (n) => `意味が3つ以上ある語に${n}回正解する`, goals: [5, 15, 30] },
  { id: "combo", text: (n) => `${n}連をつなぐ`, goals: [7, 10, 13] },
  { id: "crit", text: (n) => `会心を${n}回出す`, goals: [15, 40, 80] },
  { id: "ougi", text: (n) => `奥義を${n}回出す`, goals: [3, 7, 12] },
  { id: "kill", text: (n) => `妖怪を${n}体退治する`, goals: [5, 15, 30] },
  { id: "typed", text: (n) => `タイプで${n}語に正解する`, goals: [20, 60, 120] },
  { id: "clean", text: (n) => `タイプで、1戦の語をぜんぶ1回で正解する（${n}戦）`, goals: [1, 3, 6] },
  { id: "fast", text: (n) => `すばやく${n}回正解する`, goals: [10, 30, 60] },
  { id: "weak", text: (n) => `弱点の武器で${n}回当てる`, goals: [10, 30, 60] },
  { id: "large", text: (n) => `百物語・強敵・大妖怪に${n}回当てる`, goals: [8, 20, 40] },
  { id: "ex", text: (n) => `例文の戦いで${n}語に正解する`, goals: [5, 15, 30] },
];
/** 1日の依頼の数と、段ごとの霊玉。ALL＝ぜんぶの依頼で、1段目まで・3段目まで果たしたとき */
export const QUEST_DAY = 6;
export const QUEST_GEMS = [10, 20, 40];
export const QUEST_ALL = { first: 30, last: 150 };

/* ---------- 武器の種類（装備の画面のしぼりこみ） ---------- */
export type Bent = "spell" | "hit" | "grow" | "word" | "guard" | "foe";
export const STYLES: Record<Bent, { name: string; text: string; ids: WeaponId[] }> = {
  spell: { name: "妖術破り", text: "妖怪の妖術を消したり、妖術を持つ相手に強くなったりする", ids: ["hama", "akuta", "sanko", "kotsuren", "hateki", "goshin"] },
  hit: { name: "一撃", text: "会心や、すばやい答えで大きく当てる", ids: ["yumi", "higekiri", "dojigiri", "kuwa", "yoshitsune", "azusa", "makako", "kogarasu", "noto", "moroya", "michinaga", "tomoe"] },
  grow: { name: "積み重ね", text: "連や正解を重ねるほど強くなる", ids: ["kusanagi", "raijodo", "juzumaru", "mikazuki", "nukemaru", "futsu", "tonbo", "heshikiri", "yagen", "senbon", "makuragami", "totsuka", "nata", "tadamori"] },
  word: { name: "語で変わる", text: "苦手・新しい語・覚えた語など、出る語で強くなる", ids: ["onimaru", "nuboko", "ikutachi", "nikkari", "ayame", "ima", "shichishi"] },
  guard: { name: "まちがえても強い", text: "「まだ」のあとも連を守ったり、取り戻したりする", ids: ["hizamaru", "uzuchi", "odenta", "kogitsune"] },
  foe: { name: "大物・とどめ", text: "強敵や、弱った相手に強い", ids: ["shishio", "ohabari", "yoichi", "iwatoshi", "haya", "tametomo", "hidesato", "hari"] },
};
