import {
  DEALS, HAND, MAX_TR, TREASURES, YOKAI, advise, advised, adviseSoon, canHold, askMean, askMeans, foeInfo, gearOf, jutsuPick, kitFor, targetOf, trial, typable, updateHyakki, weekOf, type Deal, type FoeId, type FoeKind, type Gear, type JutsuId, type Style, type Target,
} from "./hyakki";
import { DARES, JUTSU, type DareKind, type Rule } from "./hyakki-data";
import { WEAPON_IDS, type HyakkiSave, type Nest, type TreasureId } from "./hyakki-save";
import { alike } from "./answer-match";
import { distractors } from "./distractors";
import { isKnown, type ProgressMap } from "./progress";
import { dayKey, parseDayKey } from "./streak";
import { agedByProgress } from "./weight";
import { BYNUM, headwords, shuffle, type BookId, type Word } from "./words";

/** いろいろな挑戦（肝試し・五つの難題・土佐日記の旅・妖怪の巣・敵討ち・意味総取り）の決まりと計算 */
export const isDare = (kind: string): kind is DareKind => DARES.includes(kind as DareKind);

/** 日付や番号から、いつも同じ数を作る */
function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/* ---------- 相手の強さ：今の装備が、1戦で与えるダメージに合わせる ---------- */
/** 弱点もしかけもない、倒れない相手 */
const wallOf = (size: number, rule?: Rule): Target => ({ kind: "", id: "andon", name: "", hp: 1e7, max: 1e7, heal: 0, armor: false, boost: 1, size, js: [], rule, stage: 0, rest: 1, floor: 0 });
/** 巣の5語のうち、2語が「まだ」になる10通り */
const NEST_SLIPS = [0, 1, 2, 3, 4].flatMap((a) => [0, 1, 2, 3, 4].filter((b) => b > a).map((b) => [a, b]));
/** 10語のうち、3語が「まだ」になる20通り（どの札も同じ回数だけ「まだ」になる） */
const HAND_SLIPS = [[0, 3, 6], [0, 1, 5]].flatMap((at) => Array.from({ length: HAND }, (_, k) => at.map((x) => (x + k) % HAND)));
/** 「まだ」が3回で負ける難題では、2語までにする */
const slipsOf = (size: number, rule?: Rule) => (size === NEST.hand ? NEST_SLIPS : rule === "three" ? HAND_SLIPS.map((at) => at.slice(1)) : HAND_SLIPS);
/** 持ち物の中で、いちばん強い装備。今つけている物で答えが変わらないように、いつも同じ装備から探し始める */
const strongest = (s: HyakkiSave, wall: Target, st: Style): Gear =>
  advise({ ...s, eq: WEAPON_IDS.find((id) => s.lv[id] > 0) ?? s.eq, eq2: "", tq: "", tq2: "" }, wall, st, ["max"])[0].gear;
/** 相手の体力の下限 */
const LEAST = 20;
/** DEALS に無い語の出方でも、全問正解なら勝てるようにする余裕 */
const SPARE = 1.1;
/** 合わない装備のとき、相手がどこまで手ごわくなるか */
const EDGE = 1.2;
/**
 * 相手の体力の元：今の装備で、何語かが「まだ」のときに与えるダメージの平均（おまかせなら、いちばん強い装備で計算する）。
 * いちばん強い装備に合わせると、ほかの装備では全問正解しても倒せないことがあった。
 * もっと強い装備を持っていれば EDGE 倍まで増やし、全問正解したときのダメージはこえないようにする。
 * 宿した語はいつも出るとは限らないので、数えない
 */
function power(s: HyakkiSave, st: Style, size: number, rule?: Rule): number {
  const wall = wallOf(size, rule);
  const slips = slipsOf(size, rule);
  const reach = (gear: Gear) => {
    const kit = { ...kitFor(s, gear, wall), em: new Map<number, number>() };
    const modes = canHold(kit) ? [false, true] : [false];
    const means = modes.map((hold) => slips.reduce((sum, at) => sum + DEALS.reduce((t, d) => t + trial(kit, gear, wall, st, d, { slips: at, hold }).dmg, 0), 0) / slips.length / DEALS.length);
    // 全問正解なら、どんな語が出ても、奥義を出しても出さなくても倒せるように、いちばん少ないときに合わせる
    return { mean: Math.max(...means), full: Math.min(...modes.flatMap((hold) => DEALS.map((d) => trial(kit, gear, wall, st, d, { slips: [], hold }).dmg))) };
  };
  const best = reach(strongest(s, wall, st));
  const now = s.auto ? best : reach(gearOf(s));
  return Math.max(LEAST, Math.min(now.full / SPARE, now.mean * Math.min(EDGE, Math.max(1, best.mean / Math.max(1, now.mean)))));
}
/** 難題と嵐：「まだ」が slipsOf の並びのとき、このくらいの割合で勝てる強さにする */
const FAIR = 0.6;
const fair = new WeakMap<HyakkiSave, Map<string, number>>();
/**
 * 難題と嵐の相手の体力。power に割合をかけたあと、妖術・しかけ・難題の条件も入れて戦わせてみて、
 * 全問正解なら必ず勝て、少しまちがえても FAIR の割合で勝てるまで下げる。同じ持ち物なら、前の答えを使う
 */
function fairHp(s: HyakkiSave, st: Style, foe: Target, ratio: number): number {
  const key = JSON.stringify([foe.kind, st]);
  const old = fair.get(s) ?? new Map<string, number>();
  fair.set(s, old);
  const made = old.get(key);
  if (made) return made;
  const gear = s.auto ? strongest(s, wallOf(foe.size, foe.rule), st) : gearOf(s);
  const kit = { ...kitFor(s, gear, foe), em: new Map<number, number>() };
  const slips = slipsOf(foe.size, foe.rule);
  const modes = canHold(kit) ? [false, true] : [false];
  const won = (hp: number, at: readonly number[], d: Deal, hold: boolean) => trial(kit, gear, { ...foe, hp, max: hp }, st, d, { slips: at, hold }).slain > 0;
  const wins = (hp: number) => Math.max(...modes.map((hold) => slips.filter((at, i) => won(hp, at, DEALS[i % DEALS.length], hold)).length));
  // 「3連から」の難題などで、体力をいくら下げても勝てない並びは、数に入れない
  const need = Math.min(slips.length * FAIR, wins(LEAST));
  const ok = (hp: number) => modes.every((hold) => DEALS.every((d) => won(hp * SPARE, [], d, hold))) && wins(hp) >= need;
  let hp = round(power(s, st, foe.size, foe.rule) * ratio);
  while (hp > LEAST && !ok(hp)) hp = round(hp * 0.92);
  old.set(key, hp);
  return hp;
}
/** 相手の強さを自分の強さに合わせる挑戦（power を使う）で、計算に使う壁。ほかの相手は null */
function wallFor(s: HyakkiSave, kind: FoeKind): Target | null {
  if (kind === "kaguya") return wallOf(HAND, kaguyaNow(s).task.rule);
  if (kind === "arashi") return wallOf(HAND);
  return kind === "su" && s.su.run?.room ? wallOf(NEST.hand) : null;
}
/** foeFor がすぐ答えられるか（まだなら、呼ぶと計算のあいだ画面が止まる） */
export function foeReady(s: HyakkiSave, kind: FoeKind, st: Style): boolean {
  const w = wallFor(s, kind);
  return !w || advised(s, w, st);
}
/** foeFor に要る計算を少しずつして、できたら done を呼ぶ。返すのは、とちゅうでやめる関数 */
export const readyFoe = (s: HyakkiSave, kind: FoeKind, st: Style, done: () => void) => adviseSoon(s, wallFor(s, kind) ?? wallOf(HAND), st, ["max"], done);
/** 今挑める挑戦で power が使う計算を、画面を止めずに先に済ませておく。返すのは、とちゅうでやめる関数 */
export function warmPower(s: HyakkiSave, st: Style, today: string): () => void {
  const walls = [wallOf(HAND, kaguyaNow(s).task.rule), ...(tabiNow(s).storm && s.tb.d !== today ? [wallOf(HAND)] : []), ...(s.su.run && !s.su.run.end ? [wallOf(NEST.hand)] : [])];
  let stop = () => {};
  const go = () => {
    const w = walls.shift();
    if (w) stop = adviseSoon(s, w, st, ["max"], go);
  };
  go();
  return () => stop();
}
const round = (x: number) => (x < 100 ? Math.round(x) : Math.round(x / 10) * 10);

/* ---------- かぐや姫の五つの難題 ---------- */
export type Task = { rule: Rule; tr: TreasureId; who: string; text: string; foe: FoeId; hard: number };
export const KAGUYA: Task[] = [
  { rule: "noart", tr: "hachi", who: "石作の皇子", text: "奥義が使えない", foe: "oni", hard: 0.9 },
  { rule: "notr", tr: "eda", who: "くらもちの皇子", text: "宝物の力が使えない", foe: "kitsune", hard: 0.9 },
  { rule: "three", tr: "kawagoromo", who: "阿倍の右大臣", text: "「まだ」が3回出たら、その場で負け", foe: "nekomata", hard: 0.9 },
  { rule: "fast", tr: "tama", who: "大伴の大納言", text: "すばやい答えの攻撃だけが当たる（カードは4秒以内にめくる、タイプは意味1つごとに10秒以内）", foe: "tsuchigumo", hard: 0.7 },
  { rule: "combo", tr: "koyasu", who: "石上の中納言", text: "3連からの攻撃だけが当たる", foe: "tengu", hard: 0.6 },
];
export const KAGUYA_GEM = { one: 60, all: 200 };
/** 今の難題と、何巡目か（0から） */
export const kaguyaNow = (s: HyakkiSave) => ({ k: s.kg % KAGUYA.length, lap: Math.floor(s.kg / KAGUYA.length), task: KAGUYA[s.kg % KAGUYA.length] });

/* ---------- 土佐日記の旅 ---------- */
/** 1日に進むのに要る解答数 */
export const TABI_NEED = 10;
export const TABI_GEM = { port: 40, storm: 80, goal: 300 };
export const PORTS: { at: number; name: string; text: string }[] = [
  { at: 0, name: "大津", text: "「男もすなる日記といふものを」。女のふりをして、旅の日記を書き始めた" },
  { at: 2, name: "浦戸", text: "土佐で亡くした娘を思って、歌をよんだ" },
  { at: 4, name: "大湊", text: "風と波がおさまらず、何日も船を出せなかった" },
  { at: 8, name: "奈半", text: "まだ暗いうちに、次の室津をめざして船を出した" },
  { at: 10, name: "室津", text: "天気が悪く、十日ほど足止めされた" },
  { at: 14, name: "土佐の泊", text: "住んでいた国と同じ名前を聞いて、なつかしんだ" },
  { at: 17, name: "和泉の灘", text: "海賊におびえた海をこえて、ほっとした" },
  { at: 21, name: "住吉", text: "荒れる波をしずめるために、大切な鏡を海に投げ入れた" },
  { at: 23, name: "難波", text: "川の入り口に着いて、みんなで喜んだ" },
  { at: 27, name: "山崎", text: "都から来る、迎えの車を待った" },
  { at: 30, name: "京", text: "荒れはてた家の小さな松を見て、帰らない娘を思った" },
];
const GOAL = 30;
export const STORMS = [7, 13, 20];
/** 今の場所（0〜30日目）・何回目の旅か・次に進む日が嵐か。都に着いたら、次は新しい旅 */
export function tabiNow(s: HyakkiSave) {
  const at = s.tb.n === 0 ? 0 : ((s.tb.n - 1) % GOAL) + 1;
  const next = (s.tb.n % GOAL) + 1;
  return { at, next, lap: Math.floor(s.tb.n / GOAL), storm: STORMS.includes(next), port: PORTS.filter((p) => p.at <= (at === GOAL ? GOAL : at)).at(-1)!, ahead: PORTS.find((p) => p.at >= next)! };
}
type Won = { patch: Partial<HyakkiSave>; gain: number; notes: string[] };
/** 宝物の段を上げる。もう最高なら霊玉にかえる */
function give(s: HyakkiSave, id: TreasureId): { patch: Partial<HyakkiSave>; gain: number } {
  return s.tr[id] < MAX_TR ? { patch: { tr: { ...s.tr, [id]: s.tr[id] + 1 } }, gain: 0 } : { patch: {}, gain: 100 };
}
/** 港でもらえる宝物（小さめのもの） */
const PORT_GIFTS: TreasureId[] = ["hiogi", "kai", "misu", "fumi", "takimono", "sai", "mari", "biwa", "kozuchi", "hagoromo", "saeda", "fusego", "kakuremino"];
/** 船を1日進める */
function step(s: HyakkiSave, today: string): Won {
  const { next } = tabiNow(s);
  const port = PORTS.find((p) => p.at === next);
  const patch: Partial<HyakkiSave> = { tb: { n: s.tb.n + 1, d: today } };
  if (!port) return { patch, gain: 0, notes: [`船が進んだ（${next}日目）`] };
  const room = PORT_GIFTS.filter((id) => s.tr[id] < MAX_TR);
  const id = (room.length ? room : PORT_GIFTS)[hash(`${today}${s.tb.n}`) % (room.length || PORT_GIFTS.length)];
  const g = give(s, id);
  return { patch: { ...patch, ...g.patch }, gain: g.gain + TABI_GEM.port + (next === GOAL ? TABI_GEM.goal : 0), notes: [`${port.name}に着いた`, g.gain ? `霊玉${g.gain}個を見つけた` : `宝物「${itemName(id)}」を見つけた`] };
}
export const canSail = (s: HyakkiSave, today: string, answers: number) => s.tb.d !== today && answers >= TABI_NEED;
/** 船を出す（嵐の日は、嵐に勝つと進む） */
export function sail(today: string, answers: number): string[] {
  let notes: string[] = [];
  updateHyakki((s) => {
    if (!canSail(s, today, answers) || tabiNow(s).storm) return {};
    const w = step(s, today);
    notes = [...w.notes, ...(w.gain ? [`霊玉+${w.gain}`] : [])];
    return { ...w.patch, got: s.got + w.gain };
  });
  return notes;
}

/* ---------- 妖怪の巣 ---------- */
export const NEST = { floors: 10, lamps: 3, hand: 5, fight: 20, elite: 45, treasure: 30, mid: 80, goal: 250 };
export type BoonId = "chikara" | "sente" | "nebari" | "ren" | "kaishin" | "nigate" | "kiyome" | "tomoshibi" | "takara" | "ki" | "mamori";
export const BOONS: Record<BoonId, { name: string; text: string }> = {
  chikara: { name: "力の札", text: "攻撃+30%" },
  sente: { name: "先手の札", text: "最初の2枚の攻撃+80%" },
  nebari: { name: "粘りの札", text: "4枚目からと、取り返す番の攻撃+70%" },
  ren: { name: "連の札", text: "連が1つのびるごとに攻撃+10%" },
  kaishin: { name: "会心の札", text: "会心の攻撃+50%" },
  nigate: { name: "苦手の札", text: "前にまちがえた語の攻撃+60%" },
  kiyome: { name: "清めの札", text: "敵の妖術を1つ消す" },
  tomoshibi: { name: "灯の札", text: "灯が1つ増える" },
  takara: { name: "宝の札", text: "巣でもらう霊玉1.4倍" },
  ki: { name: "気の札", text: "気が2つたまった状態で始まる" },
  mamori: { name: "守りの札", text: "「まだ」でも1回は連が切れない" },
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];
export const countOf = (boons: readonly string[], id: BoonId) => boons.filter((b) => b === id).length;
/** 札による攻撃の倍率。かけ算だと奥で強くなりすぎるので、足し算で重ねる（idx＝何枚目か、0から） */
export function boonMul(boons: readonly string[], c: { idx: number; back: boolean; combo: number; big: boolean; missed: boolean }): number {
  let x = 1;
  for (const b of boons) {
    if (b === "chikara") x += 0.3;
    if (b === "sente" && !c.back && c.idx < 2) x += 0.8;
    if (b === "nebari" && (c.back || c.idx >= 3)) x += 0.7;
    if (b === "ren") x += 0.1 * c.combo;
    if (b === "kaishin" && c.big) x += 0.5;
    if (b === "nigate" && c.missed) x += 0.6;
  }
  return x;
}
export type Door = "fight" | "elite" | "boss" | "treasure" | "rest";
export const DOOR: Record<Door, { name: string; text: string }> = {
  fight: { name: "妖怪の気配", text: `5語で戦う。勝つと札を1枚と霊玉${NEST.fight}個` },
  elite: { name: "強い妖怪の気配", text: `手ごわい相手。勝つと札を1枚と霊玉${NEST.elite}個` },
  boss: { name: "巣の主", text: "いちばん強い相手。よけて通れない" },
  treasure: { name: "かすかな光", text: `戦わずに、札を1枚と霊玉${NEST.treasure}個` },
  rest: { name: "静かな部屋", text: "戦わずに休む。灯が1つ増える" },
};
export const isLair = (floor: number) => floor === 5 || floor === NEST.floors;
/** その階の分かれ道。戦わない部屋は、続けては出ない */
export function doorsOf(run: Nest): Door[] {
  if (isLair(run.floor)) return ["boss"];
  const h = hash(`${run.seed}-${run.floor}`);
  const calm: Door = h % 2 ? "treasure" : "rest";
  return run.calm || (h >> 3) % 4 === 0 ? ["fight", "elite"] : ["fight", "elite", calm];
}
/** 部屋にいる相手 */
export function nestFoe(run: Nest): { id: FoeId; js: JutsuId[]; ratio: number } {
  const h = hash(`${run.seed}/${run.floor}/${run.room}`);
  const n = (run.floor < 3 ? 0 : run.floor < 7 ? 1 : 2) + (run.room === "elite" ? 1 : 0);
  // 5枚の短い戦いなので、倒すまでの枚数が増える妖術（JUTSU の hard）と、3連するまで武器が効かない「武器封じ」は使わない
  const js = jutsuPick(h % 97, Math.min(3, n)).filter((j) => !JUTSU[j].hard && j !== "fuin");
  return { id: YOKAI[h % YOKAI.length].id, js: js.slice(Math.min(js.length, countOf(run.boons, "kiyome"))), ratio: (0.45 + 0.17 * (run.floor - 1)) * (run.room === "elite" ? 1.35 : run.room === "boss" ? 1.2 : 1) };
}
const setNest = (fn: (run: Nest, s: HyakkiSave) => { run: Nest; gain?: number } | null) =>
  updateHyakki((s) => {
    const r = s.su.run && fn(s.su.run, s);
    return r ? { su: { best: Math.max(s.su.best, r.run.end && r.run.floor > NEST.floors ? NEST.floors : r.run.floor - 1), at: Date.now(), run: r.run }, got: s.got + (r.gain ?? 0) } : {};
  });
export const startNest = () =>
  updateHyakki((s) => (s.su.run && !s.su.run.end ? {} : { su: { ...s.su, at: Date.now(), run: { seed: Math.floor(Math.random() * 1e6), floor: 1, lamp: NEST.lamps, boons: [], room: "", open: 0, pick: [], calm: 0, gems: 0, end: 0 } } }));
const nestGem = (run: Nest, n: number) => Math.round(n * 1.4 ** countOf(run.boons, "takara"));
/** 次の札の候補を3枚。灯の札は多くても1枚 */
const offer = () => shuffle(BOON_IDS).slice(0, 3);
export function enterDoor(door: Door) {
  setNest((run) => {
    if (run.room || run.end || run.pick.length || !doorsOf(run).includes(door)) return null;
    if (door === "rest") return { run: { ...run, lamp: run.lamp + 1, floor: run.floor + 1, calm: 1 } };
    if (door === "treasure") return { run: { ...run, floor: run.floor + 1, calm: 1, pick: offer(), gems: run.gems + nestGem(run, NEST.treasure) }, gain: nestGem(run, NEST.treasure) };
    return { run: { ...run, room: door, open: 0 } };
  });
}
export const takeBoon = (id: string) =>
  setNest((run) => (run.pick.includes(id) ? { run: { ...run, pick: [], boons: [...run.boons, id], lamp: run.lamp + (id === "tomoshibi" ? 1 : 0) } } : null));
/** 部屋で負けた（とちゅうでやめて、続きもないときも同じ） */
export const loseNest = () => setNest((run) => (run.room ? { run: { ...run, room: "", open: 0, lamp: run.lamp - 1, end: run.lamp <= 1 ? 1 : 0 } } : null));
export const quitNest = () => setNest((run) => ({ run: { ...run, room: "", pick: [], end: 1 } }));

/* ---------- 敵討ち ---------- */
export const ADA = { gem: 200, word: 3, min: 5 };
/** 土曜と日曜に挑める */
export const adaOpen = (today: string) => [0, 6].includes(parseDayKey(today).getDay());
/** 今週まちがえた語のうち、まだ討っていないもの（まちがいの多い順） */
export function adaWords(s: HyakkiSave, progress: ProgressMap, today: string): { left: Word[]; done: number; got: boolean } {
  const w = weekOf(today);
  const done = s.ad.w === w ? s.ad.ns : [];
  const old = new Set(done);
  const left = [...progress.values()]
    .filter((p) => p.last_wrong_at && dayKey(new Date(p.last_wrong_at)) >= w && !old.has(p.word_no))
    .sort((a, b) => b.wrong_count - a.wrong_count || a.word_no - b.word_no)
    .flatMap((p) => BYNUM.get(p.word_no) ?? [])
    .filter(typable);
  return { left, done: done.length, got: s.ad.w === w && s.ad.got > 0 };
}

/* ---------- 意味総取り ---------- */
export const SOUDORI = { hand: 5, clean: 150, any: 60 };
/** 意味が3つ以上ある語を5つ（苦手2・まだ2・覚えた1が目安） */
export function soudoriHand(book: BookId, progress: ProgressMap): Word[] {
  const all = headwords(book).filter((w) => typable(w) && w.means.length >= 3);
  const weak = agedByProgress(all.filter((w) => progress.get(w.n)?.is_weak), progress);
  const known = agedByProgress(all.filter((w) => isKnown(progress.get(w.n)) && !weak.includes(w)), progress);
  const fresh = shuffle(all.filter((w) => !weak.includes(w) && !known.includes(w)));
  const first = [...weak.slice(0, 2), ...fresh.slice(0, 2), ...known.slice(0, 1)];
  return shuffle([...first, ...[...weak, ...known, ...fresh].filter((w) => !first.includes(w))].slice(0, SOUDORI.hand));
}

/* ---------- 道長の肝試し ---------- */
/** 問いの種類：意味を選ぶ／意味から語を選ぶ／意味でないものを選ぶ／意味をすべて選ぶ */
export type KimoKind = "mean" | "word" | "not" | "all";
/** 奥へ進むほど、選ぶ数がふえて問い方も難しくなる（n＝選ぶ物の数、sec＝持ち時間、most＝「すべて」で見せる正解の数） */
const KIMO_STEPS: { kind: KimoKind; n: number; sec: number; most?: number }[] = [
  { kind: "mean", n: 4, sec: 10 },
  { kind: "mean", n: 6, sec: 10 },
  { kind: "word", n: 6, sec: 10 },
  { kind: "not", n: 4, sec: 12 },
  { kind: "all", n: 6, sec: 15, most: 3 },
  { kind: "all", n: 8, sec: 18, most: 4 },
];
export const KIMO = { steps: KIMO_STEPS.length, first: 10 };
/** n語正解したときの霊玉 */
export const kimoPot = (n: number) => (n > 0 ? KIMO.first * 2 ** (n - 1) : 0);
/** ask＝大きく見せる言葉（語か意味）、ok＝正解の番号 */
export type KimoQ = { word: Word; kind: KimoKind; ask: string; sec: number; choices: string[]; ok: number[] };
/** 2問目からは苦手な語が先に出る。やめて開き直しても、同じ日の同じ段なら同じ語が出る */
export function kimoQuiz(book: BookId, progress: ProgressMap, today: string, n: number, used: readonly number[]): KimoQ | null {
  const all = headwords(book).filter((w) => typable(w) && !used.includes(w.n));
  const seen = all.filter((w) => progress.has(w.n));
  const hard = seen.filter((w) => progress.get(w.n)?.is_weak || (progress.get(w.n)?.wrong_count ?? 0) >= 2);
  const mild = seen.filter((w) => isKnown(progress.get(w.n)));
  const by = (ws: Word[]) => ws.map((w) => [hash(`${today}${n}-${w.n}`), w] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // 意味を調べるのは重いので、先に並べて、いる数だけ調べる。足りたら次の束は見ない
  const take = (ws: Word[], ok: (w: Word) => boolean, max: number) => {
    const out: Word[] = [];
    for (const w of by(ws)) {
      if (out.length === max) break;
      if (ok(w)) out.push(w);
    }
    return out;
  };
  const step = KIMO_STEPS[Math.min(n, KIMO_STEPS.length - 1)];
  // 意味の少ない語ばかりの単語帳では、ふつうの問いにもどす
  for (const kind of new Set<KimoKind>([step.kind, "mean"])) {
    const fits = (w: Word) => askMeans(w).length >= { mean: 1, word: 1, all: 2, not: 3 }[kind];
    for (const [ws, max] of [[n < 1 ? mild : hard, 10], [seen, 10], [all, 12]] as const)
      for (const word of take(ws, fits, max)) {
        const q = kimoAsk(word, { ...step, kind });
        if (q) return q;
      }
  }
  return null;
}
function kimoAsk(word: Word, { kind, n, sec, most = 3 }: (typeof KIMO_STEPS)[number]): KimoQ | null {
  const mine = [...new Set(askMeans(word))];
  if (!mine.length) return null;
  // いちばん有名な意味（1つ目）は、ほかの意味があるときは聞かない
  const one = shuffle(mine.length > 1 && n > 4 ? mine.slice(1) : mine)[0];
  const right = kind === "word" ? [word.word] : kind === "not" ? shuffle(mine).slice(0, n - 1) : kind === "all" ? shuffle(mine).slice(0, most) : [one];
  const need = n - right.length;
  const wrong: string[] = [];
  for (const x of distractors(word, kind === "word" ? "m2w" : "w2m", need + 6)) {
    if (wrong.length === need) break;
    if (kind === "word") {
      if (!alike(one, x.means) && !wrong.includes(x.word) && x.word !== word.word) wrong.push(x.word);
      continue;
    }
    // どちらから見ても同じ意味にならない物だけを、まちがいの選択肢にする
    const m = askMean(x);
    if (m && !wrong.includes(m) && !alike(m, word.means) && !mine.some((r) => alike(r, [m]))) wrong.push(m);
  }
  if (wrong.length < need) return null;
  const choices = shuffle([...right, ...wrong]);
  const hit = kind === "not" ? wrong : right;
  return { word, kind, sec, ask: kind === "word" ? one : word.word, choices, ok: choices.flatMap((c, k) => (hit.includes(c) ? [k] : [])) };
}
export const kimoToday = (s: HyakkiSave, today: string) => (s.km.d === today ? s.km : { d: today, n: 0, end: 0 });
/** 1問答えた。最後まで行ったら、その場で持ち帰る */
export const kimoStep = (today: string, ok: boolean) =>
  updateHyakki((s) => {
    const k = kimoToday(s, today);
    if (k.end) return {};
    const n = ok ? k.n + 1 : k.n;
    const top = n >= KIMO.steps;
    return { km: { d: today, n, end: ok ? (top ? 1 : 0) : 2 }, got: s.got + (ok && top ? kimoPot(n) : 0) };
  });
export const kimoTake = (today: string) =>
  updateHyakki((s) => {
    const k = kimoToday(s, today);
    return k.end || !k.n ? {} : { km: { ...k, end: 1 }, got: s.got + kimoPot(k.n) };
  });

/* ---------- 戦いの相手と、勝ったとき ---------- */
/** 挑戦も入れた、戦う相手 */
export function foeFor(s: HyakkiSave, kind: FoeKind, today: string, st: Style): Target {
  const usual = targetOf(s, isDare(kind) ? "" : kind, today);
  if (kind === "kaguya") {
    const { k, lap, task } = kaguyaNow(s);
    const foe: Target = { ...usual, kind, id: task.foe, name: foeInfo(task.foe).name, js: jutsuPick(k + lap * 5, Math.min(2, lap)), rule: task.rule };
    const hp = fairHp(s, st, foe, task.hard * Math.min(1.4, 1 + 0.1 * lap));
    return { ...foe, hp, max: hp };
  }
  if (kind === "arashi") {
    const foe: Target = { ...usual, kind, id: "ushioni", name: "嵐の海の牛鬼", js: ["oowaza"] };
    const hp = fairHp(s, st, foe, 0.8);
    return { ...foe, hp, max: hp };
  }
  if (kind === "su" && s.su.run?.room) {
    const f = nestFoe(s.su.run);
    const hp = round(power(s, st, NEST.hand) * f.ratio);
    return { ...usual, kind, id: f.id, name: `${s.su.run.room === "boss" ? "巣の主・" : ""}${foeInfo(f.id).name}`, hp, max: hp, js: f.js, size: NEST.hand };
  }
  return usual;
}
/**
 * おすすめの装備を選ぶときの相手。foeFor の体力は今の装備で変わるので、そのまま使うと、
 * おすすめに変えるたびに相手もおすすめも変わって終わらない。いちばん強い装備のときの体力に決めておく
 */
export const aimFor = (s: HyakkiSave, kind: FoeKind, today: string, st: Style): Target => foeFor(s.auto ? s : { ...s, auto: 1 }, kind, today, st);
const itemName = (id: TreasureId) => TREASURES[id].name;
/** 今の回の番号。続きの戦いが、もう終わった回のものでないかを確かめる */
export function dareTag(s: HyakkiSave, kind: DareKind, today: string): string {
  if (kind === "kaguya") return `${s.kg}`;
  if (kind === "arashi") return `${s.tb.n}`;
  if (kind === "su") return s.su.run?.room ? `${s.su.run.seed}-${s.su.run.floor}` : "";
  return kind === "ada" ? weekOf(today) : "s";
}
/** 1語正解するごとに、体力が1ずつ減る相手（武器の強さは関係ない） */
export const UNIT: Partial<Record<DareKind, { id: FoeId; name: string }>> = { ada: { id: "shuten", name: "仇" }, soudori: { id: "tengu", name: "大天狗" } };
/** 挑戦で出す語。挑めないときは空 */
export function dareHand(s: HyakkiSave, kind: DareKind, book: BookId, progress: ProgressMap, today: string, usual: (size: number) => Word[]): Word[] {
  if (kind === "ada") return adaOpen(today) ? shuffle(adaWords(s, progress, today).left.slice(0, HAND)) : [];
  if (kind === "soudori") return soudoriHand(book, progress);
  if (kind === "su") return s.su.run?.room ? usual(NEST.hand) : [];
  if (kind === "arashi") return tabiNow(s).storm && s.tb.d !== today ? usual(HAND) : [];
  return usual(HAND);
}
/** 倒したときに変わる所。clean＝「まだ」を1回も出さなかった */
export function dareWin(s: HyakkiSave, kind: DareKind, today: string, clean: boolean): Won {
  if (kind === "kaguya") {
    const { k, task } = kaguyaNow(s);
    const g = give(s, task.tr);
    const notes = [g.gain ? `「${itemName(task.tr)}」はもう最高の段なので、霊玉${g.gain}個` : `「${itemName(task.tr)}」を手に入れた`];
    let gain = KAGUYA_GEM.one + g.gain;
    let patch: Partial<HyakkiSave> = { ...g.patch, kg: s.kg + 1 };
    if (k === KAGUYA.length - 1) {
      const e = give({ ...s, ...patch }, "kusuri");
      patch = { ...patch, ...e.patch };
      gain += KAGUYA_GEM.all + e.gain;
      notes.push(`五つの難題をすべて越えた。${e.gain ? `霊玉${e.gain}個` : `「${itemName("kusuri")}」を手に入れた`}`);
    }
    return { patch, gain, notes };
  }
  if (kind === "arashi") {
    if (!tabiNow(s).storm || s.tb.d === today) return { patch: {}, gain: 0, notes: [] };
    const w = step(s, today);
    return { ...w, gain: w.gain + TABI_GEM.storm, notes: w.notes };
  }
  if (kind === "su") {
    const run = s.su.run;
    if (!run?.room) return { patch: {}, gain: 0, notes: [] };
    const last = run.floor >= NEST.floors;
    const gain = nestGem(run, run.room === "elite" ? NEST.elite : run.room === "boss" ? (last ? NEST.goal : NEST.mid) : NEST.fight);
    return {
      patch: { su: { best: Math.max(s.su.best, run.floor), at: Date.now(), run: { ...run, room: "", open: 0, calm: 0, floor: run.floor + 1, pick: last ? [] : offer(), gems: run.gems + gain, end: last ? 1 : 0 } } },
      gain, notes: [last ? "巣のいちばん奥までたどり着いた" : "先へ進む道が開いた"],
    };
  }
  if (kind === "soudori") {
    const first = s.sm !== today;
    return { patch: { sm: today }, gain: first ? (clean ? SOUDORI.clean : SOUDORI.any) : 0, notes: [clean ? "5語の意味を、1回ですべて言い当てた" : "5語の意味をすべて言い当てた"] };
  }
  return { patch: {}, gain: 0, notes: [] };
}
/** 敵討ちで1語正解した。残りがなくなったら、週に1回だけごほうび */
export function adaHit(s: HyakkiSave, today: string, n: number, last: boolean): Won {
  const w = weekOf(today);
  const old = s.ad.w === w ? s.ad : { w, ns: [], got: 0 };
  const fresh = !old.ns.includes(n);
  const ns = fresh ? [...old.ns, n] : old.ns;
  const win = last && !old.got && ns.length >= ADA.min;
  return { patch: { ad: { w, ns, got: win ? 1 : old.got } }, gain: (fresh ? ADA.word : 0) + (win ? ADA.gem : 0), notes: last ? ["今週まちがえた語を、すべて討ち果たした"] : [] };
}
