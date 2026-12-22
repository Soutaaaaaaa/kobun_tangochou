"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CLOUD_SYNCED, cloudMirror } from "./cloud-store";
import { MAX_LV, WEAPON_IDS, cleanHyakki, type HyakkiSave, type WeaponId, type YokaiId } from "./hyakki-save";
import { isKnown, type ProgressMap } from "./progress";
import { weightedByProgress } from "./weight";
import { headwords, shuffle, type BookId, type Word } from "./words";

export { MAX_LV, WEAPON_IDS, type HyakkiSave, type WeaponId, type YokaiId };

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

/* ---------- 武器 ---------- */
export type Weapon = {
  id: WeaponId;
  name: string;
  yomi: string;
  atk: number;
  /** 強み（画面に出す） */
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
};
const base = { every: 3, crit: 2, back: 2, guard: 0, first: 0 };
export const WEAPONS: Record<WeaponId, Weapon> = {
  yumi: { ...base, id: "yumi", name: "桃の弓", yomi: "もものゆみ", atk: 10, power: "3連ごとに会心", src: "大晦日の宮中行事「追儺」で、鬼を追いはらうのに使った弓", color: "#ff8ea6" },
  higekiri: { ...base, id: "higekiri", name: "髭切", yomi: "ひげきり", atk: 12, every: 2, power: "2連ごとに会心", src: "渡辺綱が鬼の腕を斬った源氏の刀。『平家物語』剣巻", color: "#ff2f4e" },
  shishio: { ...base, id: "shishio", name: "獅子王", yomi: "ししおう", atk: 13, back: 3, power: "奪い返すと3倍", src: "鵺を退治した源頼政が、ほうびにもらった刀。『平家物語』", color: "#ffc94d" },
  hizamaru: { ...base, id: "hizamaru", name: "膝丸", yomi: "ひざまる", atk: 15, guard: 1, power: "「まだ」でも1回は連が切れない", src: "土蜘蛛を斬って「蜘蛛切」とよばれた源氏の刀。『平家物語』剣巻", color: "#46d8d0" },
  dojigiri: { ...base, id: "dojigiri", name: "童子切", yomi: "どうじぎり", atk: 16, crit: 3, power: "会心が3倍", src: "源頼光が大江山の酒呑童子を斬ったと伝わる刀", color: "#ff6fae" },
  kusanagi: { ...base, id: "kusanagi", name: "草薙剣", yomi: "くさなぎのつるぎ", atk: 20, first: 3, power: "最初の3枚は必ず会心", src: "ヤマタノオロチの尾から出た剣。三種の神器の一つ。『古事記』", color: "#8fe0b8" },
};
export const atkOf = (id: WeaponId, lv: number) => WEAPONS[id].atk + Math.max(0, lv - 1) * 2;
/** 次の段へ強化するのに要る霊玉 */
export const upCost = (lv: number) => 30 * lv;
const spentOn = (lv: number) => (30 * lv * (lv - 1)) / 2;
export const gemsOf = (s: HyakkiSave) => Math.max(0, s.got - WEAPON_IDS.reduce((a, id) => a + spentOn(s.lv[id]), 0));

/** 1枚ぶんの攻撃。combo＝今回を入れた連、idx＝何枚目か（0から）、back＝奪われた語を取り返したとき */
export function strike(w: Weapon, atk: number, combo: number, idx: number, back: boolean) {
  const crit = combo % w.every === 0 || (!back && idx < w.first);
  const mul = Math.max(crit ? w.crit : 1, back ? w.back : 1);
  return { dmg: atk * mul, big: mul > 1 };
}
/** 霊玉：覚えた・取り返した1語、妖怪を倒したとき、その日の最初の戦い */
export const GEM = { word: 2, kill: 30, day: 20 };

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
/** 1戦の10語。苦手3・番号順でまだの語5・しばらく見ていない覚えた語2 を目安に、足りない分はほかから補う */
export function pickHand(book: BookId, progress: ProgressMap, weakOnly = false): Word[] {
  const all = headwords(book).filter((w) => w.means.length > 0);
  const weak = weightedByProgress(all.filter((w) => progress.get(w.n)?.is_weak), progress);
  if (weakOnly) return weak.slice(0, HAND);
  const fresh = all.filter((w) => !isKnown(progress.get(w.n)) && !progress.get(w.n)?.is_weak);
  const known = weightedByProgress(all.filter((w) => isKnown(progress.get(w.n))), progress);
  const out = [...weak.slice(0, 3), ...fresh.slice(0, 5), ...known.slice(0, 2)];
  for (const w of [...fresh.slice(5), ...weak.slice(3), ...known.slice(2)]) {
    if (out.length >= HAND) break;
    out.push(w);
  }
  return shuffle(out);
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
  const equip = useCallback((id: WeaponId) => updateHyakki(() => ({ eq: id, eqAt: Date.now() })), []);
  const forge = useCallback(
    (id: WeaponId) =>
      updateHyakki((x) => (x.lv[id] > 0 && x.lv[id] < MAX_LV && gemsOf(x) >= upCost(x.lv[id]) ? { lv: { ...x.lv, [id]: x.lv[id] + 1 } } : {})),
    [],
  );
  return { s, equip, forge };
}
