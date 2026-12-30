import { AWAKE, BREAK, JUTSU, TREASURES, WEAPONS, awake, isWeapon, trLv, trPower, type ItemId, type TreasureId, type WeaponId } from "./hyakki";
import type { HyakkiSave } from "./hyakki-save";
import type { Power } from "./hyakki-data";

/**
 * 装備の性能を一目で見せるための、いちばん大事な1つ。
 * when＝いつ効くか、v＝どれだけ（大きな字）、n＝何が。くわしい説明は WEAPONS の power と trText
 */
export type Gist = { when: string; v: string; n: string };
const g = (when: string, v: string, n: string): Gist => ({ when, v, n });
const r1 = (n: number) => Math.round(n * 10) / 10;

/** c＝会心の倍率（覚醒で上がる） */
const WEAPON_GIST: Record<WeaponId, (c: string) => Gist> = {
  yumi: (c) => g("3連ごと", c, "会心"),
  higekiri: (c) => g("2連ごと", c, "会心"),
  kogitsune: () => g("「まだ」を取り返すと", `${WEAPONS.kogitsune.back}倍`, "攻撃"),
  hizamaru: () => g("「まだ」でも", `${WEAPONS.hizamaru.guard}回`, "連を守る"),
  onimaru: (c) => g("苦手の語は必ず", c, "会心"),
  kogarasu: () => g("会心のたび", "+1", "霊玉"),
  shishio: () => g("強敵・大妖怪・百物語", "2倍", "攻撃"),
  dojigiri: () => g("相手の体力が半分より多いと", "1.5倍", "攻撃"),
  kusanagi: () => g("連が続くほど", "2倍", "攻撃（最大）"),
  uzuchi: () => g("妖怪のしかけ", "無効", "攻撃が下がらない"),
  kuwa: (c) => g("最初の4枚は必ず", c, "会心"),
  yoshitsune: () => g("すばやく答えると", "1.4倍", "攻撃"),
  iwatoshi: () => g("会心でないとき", "2倍", "攻撃"),
  yoichi: () => g("相手ごとの1枚目", "3.5倍", "攻撃"),
  nukemaru: () => g("正解3回ごと", "2倍", "攻撃"),
  raijodo: () => g("5連ごと", "6倍", "雷の攻撃"),
  juzumaru: () => g("正解するたび", "+5%", "攻撃（上限なし）"),
  odenta: () => g("連が切れても、次の正解で", "全部", "元に戻る"),
  mikazuki: () => g("正解4回ごと", "3倍", "攻撃（満月）"),
  futsu: () => g("奥義の気が", "2倍", "の速さでたまる"),
  ohabari: () => g("相手の体力が半分以下", "2.4倍", "攻撃"),
  nuboko: () => g("まだ覚えていない語", "2.3倍", "攻撃"),
  azusa: () => g("会心の次の1枚", "1.5倍", "攻撃"),
  ayame: () => g("意味が1つの語", "1.8倍", "攻撃"),
  yagen: () => g("「まだ」が出るまで", "2倍", "攻撃"),
  tonbo: () => g("6枚目から", "1.7倍", "攻撃"),
  nikkari: () => g("前にまちがえた語", "2倍", "攻撃"),
  shichishi: () => g("意味が多い語ほど", "+100%", "攻撃（最大）"),
  heshikiri: () => g("妖怪を倒すたび", "+25%", "攻撃（4体まで）"),
  ikutachi: () => g("覚えている語", "2.5倍", "攻撃"),
  makako: () => g("会心を出すたび", "+0.8倍", "会心（6回まで）"),
  hama: () => g("妖術1つにつき", "+10%", "攻撃"),
  akuta: () => g("5連から", "1.4倍", "攻撃"),
  haya: () => g("相手の体力が3分の1以下", "2.5倍", "攻撃"),
  sanko: () => g("妖術を持つ相手", "1.3倍", "攻撃"),
  kotsuren: () => g("相手ごとの最初の3回", "1.6倍", "攻撃"),
  ima: () => g("意味が3つ以上の語", "2.2倍", "攻撃"),
  tametomo: () => g("余ったダメージが", "2倍", "で次の相手へ"),
  hidesato: () => g("相手ごとの3回目", "6倍", "攻撃"),
  tadamori: () => g("奥義のあとずっと", "2倍", "攻撃"),
  tomoe: () => g("2本目の攻撃が", "+半分", "多く足される"),
  hateki: () => g("妖術1つにつき", "+25%", "攻撃"),
  goshin: () => g("しかけ・妖術・本気", "無効", "攻撃が下がらない"),
  makuragami: () => g("正解するたび", "+12%", "攻撃（10回まで）"),
  noto: () => g("もう1本の倍率が", "2回", "かかる"),
  nata: () => g("霊玉を持つほど", "+130%", "攻撃（最大）"),
  senbon: () => g("1枚ごとに蔵から", "+1本", "飛んでくる"),
  moroya: () => g("これ1本だけで戦うと", "2.5倍", "攻撃"),
  totsuka: () => g("最後の1枚", "25倍", "攻撃（最大）"),
  michinaga: (c) => g("2連からは必ず", c, "会心"),
  hari: () => g("体力の多い相手ほど", "3倍", "攻撃（最大）"),
};

const POWER_GIST: Record<keyof Power, (x: number) => Gist> = {
  atk: (x) => g("いつも", `+${x}`, "攻撃"),
  pct: (x) => g("いつも", `+${x}%`, "攻撃"),
  crit: (x) => g("会心が出ると", `+${r1(x)}倍`, "攻撃"),
  back: (x) => g("「まだ」を取り返すと", `+${r1(x)}倍`, "攻撃"),
  guard: (x) => g("「まだ」でも", `${x}回`, "連を守る"),
  first: (x) => g(x > 1 ? `最初の${x}枚は` : "最初の1枚は", "必ず", "会心"),
  ward: (x) => g("強敵の回復量", `−${Math.round(x * 100)}%`, "になる"),
  gem: (x) => g("戦いのあと", `+${x}`, "霊玉"),
};
/** 力がいくつかある宝物で、先に見せるもの（書いていなければ、1つしかない） */
const MAIN: Partial<Record<TreasureId, keyof Power>> = {
  hagoromo: "guard", hachi: "guard", kawagoromo: "ward", takimono: "atk", mari: "first", saeda: "atk", fusego: "ward", kakuremino: "guard", sessho: "first", seizan: "gem", kagami: "crit", magatama: "atk", kusuri: "guard", koyasu: "first", misu: "ward", kai: "back", fumi: "gem",
};
/** 条件つきの宝物。数字は説明の文（fx）から取るので、強さを変えても食いちがわない */
const FX_GIST: Partial<Record<TreasureId, (x: string) => Gist>> = {
  suzuri: (x) => g("「タイプ」で戦うと", x, "攻撃"),
  yugao: (x) => g("最初の3枚", x, "攻撃"),
  karagoromo: (x) => g("3連から", x, "攻撃"),
  tosa: (x) => g("学習の連続1日ごと", "+2%", `攻撃（${x}まで）`),
  tamate: (x) => g("最後の3枚", x, "攻撃"),
  tobiume: () => g("連が切れても", "半分", "残る"),
  nyoi: () => g("奥義のあとも", "2つ", "気が残る"),
  hiuchi: (x) => g("相手の体力が半分以下", x, "攻撃"),
  emaki: (x) => g("妖術1つにつき", x, "攻撃"),
  sugi: (x) => g("金色の狐が出る割合", x, "に上がる"),
  tokusa: (x) => g("蔵の力が", x, "になる"),
};

export function gistOf(s: HyakkiSave, id: ItemId): Gist {
  if (isWeapon(id)) return WEAPON_GIST[id](`${r1(WEAPONS[id].crit + AWAKE[awake(s, id)].crit)}倍`);
  // 妖術を消す宝物は、それをいちばん大きく見せる
  const off = BREAK[id];
  if (off && id !== "hiuchi") return g(off.map((j) => JUTSU[j].name).join("・"), "無効", "妖術が効かない");
  if (id === "keshi") return g("妖術の「生霊」", "無効", "攻撃が下がらない");
  if (id === "darani") return g("相手の妖術を", "1つ", "消す");
  const fx = FX_GIST[id];
  // 説明の文の最後の数字（「最初の3枚が1.5倍」なら 1.5倍）
  if (fx) return fx(TREASURES[id].fx!(Math.max(1, trLv(s, id))).match(/\+?[\d.]+(?:倍|%)/g)?.at(-1) ?? "");
  // まだ持っていない物は、手に入れたとき（1段）の力で見せる。0段のままだと、力が0の物で落ちる
  const p = trPower(trLv(s, id) ? s : { ...s, tr: { ...s.tr, [id]: 1 } }, id);
  const key = MAIN[id] ?? (Object.keys(p) as (keyof Power)[]).find((k) => p[k])!;
  return POWER_GIST[key](p[key] ?? 0);
}
