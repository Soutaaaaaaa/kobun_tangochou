"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LAMPS, LATE, PERIL, TRICK, bossLimit, dareCap, kiFrom, perilSec, BOSSES, BOSS_HAND, BOSS_WEAPON, FAST, GEM, GHOST, HAND, KI, RAID, RECALL_BOOST, recallIn, STAGE_WEAPONS, TOWER_TOP, TO_END, WEAK, WEAK_MUL, WEAPONS, WIND, advise, awake, bossGem, duoNow, bossMax, calmGhost, comboFrom, edgeNotes, edgeOf, foeInfo, foeMul, freeDraw, gearOf, haunt, ghostOf, ghostToday, ghostsIn, hitRaid,
  ASK, GOLD, killGem, towerGem, carry, goldRate, lensOf, readyFor, makeFake, omen, slipped, turnInto, turned, type Fake, armsFree, bossJutsu, dwellers, jutsuMul, jutsuOn, raidJutsu, regrow, seesWeak, spellOf, spill, through, towerJutsu, unarmed, yokaiJutsu, type JutsuId, type Spell,
  guess, isWeakTo, kiAfter, artSure, kitFor, learnedTotal, makeRiddle, missCombo, ougiOf, pierce, pickHand, putOn, raidNow, rankOf, sameGear, strike, styleOf, tally, towerAt, updateHyakki, useHyakki, yokaiAt,
  type BossId, type EdgeAt, type FoeId, type FoeKind, type Gear, type HandKind, type HyakkiSave, type Ougi, type QuestId, type Riddle, type WeaponId,
} from "@/lib/hyakki";
import { traitsOf } from "@/lib/hyakki-traits";
import { DUO_GEM, type DareKind, type Rule } from "@/lib/hyakki-data";
import { UNIT, adaHit, adaOpen, adaWords, boonMul, countOf, dareHand, dareTag, dareWin, foeFor, isDare, loseNest } from "@/lib/hyakki-dare";
import { noteMix } from "@/lib/drill-store";
import { clearFight, loadFight, saveFight, type FightSave } from "@/lib/hyakki-fight";
import { warmAnswerTables } from "@/lib/answer-match";
import { isKnown, isWeak, type WordProgress } from "@/lib/progress";
import { buzz, useGameBook, useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { TIPS } from "@/lib/tips";
import { BYNUM, CIRC, askTag, homographHint, saysOf, type Word } from "@/lib/words";
import { FormHints, MeanText } from "../Mean";
import { useProgress } from "../ProgressProvider";
import { BOSS_Y, Portrait, Scene, sceneScale, type Pose } from "./Scene";
import { makeFx, type Fx } from "./fx";
import { useWarmAuto } from "./Arms";
import TypePanel from "./TypePanel";
import { ItemIcon, Keep, RankBar, calm, rarity } from "./parts";
import { Badges, edgeBadge, type Badge } from "./Badges";
import { morningWords } from "@/lib/hyakki-night";
import { OUGI_FX } from "./ougi-fx";
import { placeOf } from "./places";
import { Breather, MissWords, needsRest } from "./Breather";
import { Onmyoji, type Act } from "./Onmyoji";
import { useFuse } from "./useFuse";
import { useKeyFit, useStill } from "./useKeyFit";
import { GemCount, NextFoe, Ofuda } from "./Spoils";

/** 戦い方：ふつう・苦手・敬語・怨霊・例文・忘れかけ・百物語・大妖怪・強敵・いろいろな挑戦 */
export type BattleKind = HandKind | "tower" | "raid" | BossId | DareKind;
/**
 * 戦う相手。boss（強敵）と floor（百物語の何話目か）は、倒しきれないと体力が元に戻る。
 * raid（大妖怪）は1週間のあいだ体力が残る。stage はふつうの妖怪の何体目か
 */
type Foe = { id: FoeId; name: string; max: number; hp: number; heal: number; armor: boolean; js: JutsuId[]; boss?: BossId; floor?: number; raid?: boolean; stage: number; prize: WeaponId | null;
  /** いろいろな挑戦の相手（tag＝何回目の挑戦か、rule＝難題の条件、unit＝1語で体力が1ずつ減る） */
  dare?: DareKind; tag?: string; rule?: Rule; unit?: boolean;
  /** 金色の狐のとき、そのあとに出てくる相手 */
  then?: Foe };
/** 体力が半分以下なら、変身したあとの姿にする（まだ変わっていない相手だけに使う） */
const shape = (f: Foe): Foe => (turned(f.js, f.hp, f.max) ? { ...f, id: turnInto(f.id), name: `${f.name}（${foeInfo(turnInto(f.id)).name}の姿）` } : f);
const goldFoe = (then: Foe): Foe => ({ id: "kitsune", name: "金色の狐", max: GOLD.hp, hp: GOLD.hp, heal: 0, armor: false, js: [], stage: -1, prize: null, then });
/** stage 番目の妖怪。dmg は、もう入っている傷、over は前の相手から余ったダメージ（1撃で倒れないように、体力は1以上残す） */
function yokaiFoe(stage: number, dmg: number, over = 0): Foe {
  const b = yokaiAt(stage);
  const js = yokaiJutsu(stage);
  return shape({ id: b.id, name: b.name, max: b.max, hp: Math.max(1, b.max - dmg - spill(js, over, b.max)), heal: 0, armor: false, js, stage, prize: STAGE_WEAPONS[stage + 1] ?? null });
}
/** 百物語の n 話目 */
function towerFoe(n: number, over: number): Foe {
  const t = towerAt(n);
  const js = towerJutsu(n);
  return shape({ id: t.id, name: foeInfo(t.id).name, max: t.max, hp: Math.max(1, t.max - spill(js, over, t.max)), heal: 0, armor: t.armor, js, floor: n, stage: -1, prize: null });
}

type G = {
  /** 今の束・何枚目・2＝取り返す番 */
  deck: Word[];
  i: number;
  phase: 1 | 2;
  flipped: boolean;
  busy: boolean;
  combo: number;
  best: number;
  guard: number;
  /** 正解の数・今の相手に当てた数・「まだ」で切れる前の連（大典太で戻る） */
  right: number;
  hits: number;
  saved: number;
  /** この戦いで出した会心の数・前の1枚が会心だったか */
  crits: number;
  lastCrit: boolean;
  /** 相棒の技がもう出たか・この戦いではじめて見つけた技の名前 */
  duo: boolean;
  found: string;
  got: Word[];
  lost: Word[];
  /** 今の相手と体力・倒したあとに出てくる相手・この戦いで倒した相手 */
  foe: Foe;
  hp: number;
  coming: Foe | null;
  slain: Foe[];
  gems: number;
  /** 気（奥義のたまりぐあい）と、出している奥義 */
  ki: number;
  art: Ougi | null;
  /** この戦いで、奥義をもう出したか */
  fired: boolean;
  /** 今の相手のしかけ：糸を断った・化けるのを見破った、もう問うたか */
  broke: boolean;
  asked: boolean;
  /** 今の相手の妖術の様子（結界・呪い） */
  sp: Spell;
  riddle: (Riddle & { pick: number }) | null;
  fake: (Fake & { pick: number }) | null;
  /** 成仏した怨霊・終わった依頼 */
  freed: Word[];
  quests: string[];
  /** 「まだ」の数・挑戦の決着がついたか・もらった物などの知らせ */
  miss: number;
  over: boolean;
  notes: string[];
  /** 強敵の持ち時間：今の札が時間切れになったか・時間切れの数 */
  late: boolean;
  out: number;
  ended: boolean;
  pose: Pose;
  poseKey: number;
  say: { text: string; k: number } | null;
  dmg: { text: string; k: number; big: boolean; why?: { name: string; x: number }[] } | null;
  /** コツと例文をゆっくり見せている語（カードで、何回もまちがえたとき） */
  rest: Word | null;
};

/** 続きから戦うときに戻すもの（札は単語の番号で残す） */
type Keep0 = Omit<G, "deck" | "got" | "lost" | "freed" | "riddle" | "fake" | "say" | "dmg" | "coming" | "pose" | "poseKey" | "busy" | "flipped" | "ended" | "rest"> & { deck: number[]; got: number[]; lost: number[]; freed: number[]; hand: number[]; gear: Gear; fu?: string; streak: number; rank: number };
export type SavedFight = FightSave<BattleKind, Keep0>;
export const savedFight = () => loadFight<BattleKind, Keep0>();
const wordsOf = (ns: number[]) => ns.flatMap((n) => BYNUM.get(n) ?? []);

/** 妖術の様子を決めるのに要る持ち物。missed＝前にまちがえた語の番号 */
type Hand = Parameters<typeof jutsuOn>[0] & { missed: Set<number> };
/** 次の相手が出てきたときの、妖術の様子 */
const spellFor = (f: Foe, c: G, { missed, ...kit }: Hand): Spell => ({ ...spellOf(jutsuOn(kit, f.js), [...(c.phase === 1 ? c.deck.slice(c.i + 1) : []), ...(c.phase === 1 ? c.lost : c.deck.slice(c.i + 1))].map((w) => w.n).filter((n) => missed.has(n))), ...(f.then ? { bite: GOLD.turns } : {}) });
/** 札を1枚答えたあとの、次の札が出たところの様子（もう札がなければ null）。hp は答えたあとの体力 */
function ahead(c: G, hp: number, hand: Hand): G | null {
  if (c.over) return null;
  const g: G = { ...c, hp, busy: false, flipped: false, late: false, ...(c.coming ? { foe: c.coming, hp: c.coming.hp, coming: null, broke: false, asked: false, sp: spellFor(c.coming, c, hand), hits: 0 } : {}) };
  if (c.i + 1 < c.deck.length) return { ...g, i: c.i + 1 };
  if (c.phase === 1 && c.lost.length > 0 && c.foe.dare !== "ada") return { ...g, phase: 2, deck: c.lost, lost: [], i: 0, combo: 0, saved: 0 };
  return null;
}

/** 続きの相手。やめているあいだに、ほかの戦いで体力や順番が変わっていることがある */
function meet(foe: Foe, hp: number, s: HyakkiSave, today: string): Foe {
  if (foe.then) return { ...foe, hp, then: meet(foe.then, foe.then.hp, s, today) };
  if (foe.dare && foe.tag !== dareTag(s, foe.dare, today)) return yokaiFoe(s.stage, s.dmg);
  if (foe.raid) {
    const r = raidNow(s, today);
    return r.dead || r.foe.id !== foe.id || r.max !== foe.max ? yokaiFoe(s.stage, s.dmg) : { ...foe, hp: Math.max(1, Math.min(hp, r.max - r.dmg)) };
  }
  if (foe.stage >= 0) {
    const left = Math.max(1, Math.min(hp, foe.max - s.dmg));
    // やめているあいだに体力が半分を切っていたら、姿も変わる
    return foe.stage !== s.stage ? yokaiFoe(s.stage, s.dmg) : turned(foe.js, hp, foe.max) ? { ...foe, hp: left } : shape({ ...foe, hp: left });
  }
  return { ...foe, hp, prize: foe.boss && s.boss[foe.boss] > 0 ? null : foe.prize };
}

export default function Battle({ kind: kind0, from, onAgain, onClose }: { kind: BattleKind; from: SavedFight | null; onAgain: () => void; onClose: () => void }) {
  const kind = from?.kind ?? kind0;
  const { progress, recall, recallFailed, loading } = useProgress();
  const [{ hyakkiType, includeRelated }] = useSettings();
  const currentBook = useGameBook();
  const { s } = useHyakki();
  const boss = kind in BOSSES;
  // 百物語は、合っているかをアプリが見る「タイプ」だけ。例文は、意味が文によって変わるので「カード」だけ
  const typed = from ? from.typed : kind === "tower" || kind === "soudori" || (kind !== "ex" && hyakkiType);
  // 忘れかけの語は、覚え具合を読み終わってから決める
  const ready = !loading && (kind !== "recall" || recall !== null || recallFailed);
  // 出す語は、記録を読み終わったときに一度だけ決める（答えるたびに変わらないように）
  const hand = useRef<Word[] | null>(null);
  if (ready && !hand.current && from) hand.current = wordsOf(from.start.hand);
  if (ready && !hand.current) {
    const today = dayKey();
    const souls = ghostsIn(s, currentBook, progress).filter((x) => !ghostToday(s, x.w.n, today)).map((x) => x.w);
    const hosts = [...dwellers(s, 2).keys()].flatMap((n) => {
      const at = progress.get(n)?.last_studied_at;
      return at && dayKey(new Date(at)) === today ? [] : wordsOf([n]);
    });
    const pick = (size: number) => pickHand(currentBook, progress, { kind: kind === "weak" || kind === "ghost" || kind === "ex" || kind === "recall" || kind === "keigo" ? kind : "", size, typed, souls, due: recallIn(currentBook, includeRelated, progress, recall, today, typed), hosts });
    hand.current = kind === "asa" ? morningWords(s, typed) : isDare(kind) ? dareHand(s, kind, currentBook, progress, today, pick) : pick(boss ? BOSS_HAND : HAND);
  }
  if (!hand.current) return <p className="hy-wait">読み込み中</p>;
  if (hand.current.length === 0)
    return (
      <div className="hy-wait">
        <p>{kind === "recall" ? (recallFailed ? "覚え具合を読み込めませんでした" : "今日の忘れかけの語は、もうありません") : kind === "ada" ? (adaOpen(dayKey()) ? "討つ語は、もうありません" : "敵討ちに挑めるのは、土曜と日曜です") : kind === "su" || kind === "arashi" || kind === "asa" ? "この戦いは、もう終わっています" : "戦う単語がありません"}</p>
        <button className="hy-big" onClick={onClose}>
          戻る
        </button>
      </div>
    );
  return <Fight hand={hand.current} kind={kind} typed={typed} from={from} onAgain={onAgain} onClose={onClose} />;
}

function Fight({ hand, kind, typed: typed0, from: from0, onAgain, onClose }: { hand: Word[]; kind: BattleKind; typed: boolean; from: SavedFight | null; onAgain: () => void; onClose: () => void }) {
  const { progress, record, days } = useProgress();
  const [{ hyakkiOnce, hideCount }] = useSettings();
  const currentBook = useGameBook();
  // 戦い方は、始めたときのものを最後まで使う
  const [typed] = useState(typed0);
  const [from] = useState(from0);
  // 意味総取りは「まだ」を出さないことが目標なので、一発勝負にはしない
  const [once] = useState(from ? from.once : typed0 && hyakkiOnce && kind !== "soudori");
  const [started, setStarted] = useState(false);
  const { s, equip } = useHyakki();
  // 武器・位・相手は、始めたときのものを最後まで使う
  const [start] = useState(() => {
    const today = dayKey();
    const streak = from ? from.start.streak : days ? computeStreak(days).current : 0;
    const style = styleOf(typed, once, streak);
    // おまかせなら、相手に合う装備をここで選ぶ
    const aim = foeFor(s, foeKind(kind), today, style);
    const gear = from ? from.start.gear : s.auto ? advise(s, aim, style, ["max"])[0].gear : gearOf(s);
    // 続きのときは、護符も始めたときのもの。宝物なしの難題では、宝物を外して計算する
    const kit = kitFor({ ...s, fu: from?.start.fu ?? s.fu }, gear, from ? from.start.foe : aim);
    let foe = yokaiFoe(s.stage, s.dmg);
    let boost = 1;
    const boss0 = kind in BOSSES ? (kind as BossId) : null;
    if (kind in BOSSES) {
      const boss = kind as BossId;
      const b = BOSSES[boss];
      const max = bossMax(b, s.boss[boss]);
      foe = { id: boss, name: b.name, max, hp: max, heal: Math.round(b.heal * (1 - kit.ward)), armor: b.armor, js: bossJutsu(boss, s.boss[boss]), boss, stage: -1, prize: s.boss[boss] === 0 ? BOSS_WEAPON[boss] : null };
    } else if (kind === "tower" && s.tower < TOWER_TOP) foe = towerFoe(s.tower + 1, 0);
    else if (kind === "raid") {
      const r = raidNow(s, today);
      if (!r.dead) foe = { id: r.foe.id, name: r.foe.name, max: r.max, hp: r.max - r.dmg, heal: 0, armor: false, js: raidJutsu(r.foe.id, r.lv), raid: true, stage: -1, prize: null };
      if (r.day !== today) boost = RAID.first;
    } else if (isDare(kind)) {
      const u = UNIT[kind];
      const hp = kind === "ada" ? adaWords(s, progress, today).left.length : u ? hand.length : aim.hp;
      foe = { id: u?.id ?? aim.id, name: u?.name ?? aim.name, max: hp, hp, heal: 0, armor: false, js: u ? [] : aim.js, stage: -1, prize: null, dare: kind, tag: dareTag(s, kind, today), rule: aim.rule, unit: !!u };
    }
    if (from) {
      // 妖術のない前の版の続きには、妖術を足さない
      foe = meet({ ...from.start.foe, js: from.start.foe.js ?? [] }, from.start.hp, s, today);
      boost = from.boost;
    }
    // 怨霊の数は、戦いのとちゅうで変わらないように覚えておく
    const souls = new Map(hand.flatMap((w) => {
      const d = ghostOf(s, progress.get(w.n));
      return d === null ? [] : [[w.n, d] as const];
    }));
    // 生霊が取り憑くのは、前にまちがえたことのある語
    const missed = new Set(hand.filter((w) => (progress.get(w.n)?.wrong_count ?? 0) > 0).map((w) => w.n));
    return {
      foe, boost, souls, missed, boons: kind === "su" ? (s.su.run?.boons ?? []) : [], gear, streak, ...kit,
      atk: kit.atk * style.power * (kind === "ex" ? EX_BOOST : kind === "recall" ? RECALL_BOOST : 1),
      rank: from ? from.start.rank : rankOf(learnedTotal(progress)).i,
      ougi: ougiOf(gear.eq, awake(s, gear.eq)),
      beaten: boss0 ? s.boss[boss0] : 0,
      sharp: (id: FoeId) => isWeakTo(gear, id),
    };
  });
  const { weapon } = start;
  useEffect(() => {
    if (s.auto && !from && !sameGear(s, start.gear)) putOn(start.gear, 1);
    // 始めたときに1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [g, setG] = useState<G>(() => ({
    deck: hand, i: 0, phase: 1, flipped: false, busy: false, combo: 0, best: 0, guard: weapon.guard + countOf(start.boons, "mamori"), right: 0, hits: 0, saved: 0, crits: 0, lastCrit: false, duo: false, found: "", got: [], lost: [],
    foe: start.foe, hp: start.foe.hp, coming: null, slain: [], gems: 0, ki: Math.min(KI, kiFrom(start.up) + 2 * countOf(start.boons, "ki")), art: null, fired: false, broke: false, asked: false, sp: spellOf(jutsuOn(start, start.foe.js), hand.map((w) => w.n).filter((n) => start.missed.has(n))), riddle: null, fake: null, freed: [], quests: [], miss: 0, over: false, notes: [], late: false, out: 0, ended: false, pose: "", poseKey: 0, say: null, dmg: null, rest: null,
    ...(from ? resumed(from.start, start.foe, jutsuOn(start, start.foe.js)) : {}),
  }));
  // 素早い操作でも古い値を見ないように、判定は ref の値で行う
  const ref = useRef(g);
  const put = useCallback((p: Partial<G>) => {
    ref.current = { ...ref.current, ...p };
    setG(ref.current);
  }, []);

  /** とちゅうでやめても続けられるように残す。c は次の札が出たところの様子（null なら、もう札がないので消す） */
  const keep = useCallback(
    (c: G | null) => {
      if (!c) return clearFight();
      const { coming: _c, riddle: _r, fake: _q, say: _s, dmg: _d, pose: _p, poseKey: _k, busy: _b, flipped: _f, ended: _e, rest: _w, ...rest } = c;
      const nos = (ws: Word[]) => ws.map((w) => w.n);
      const state: Keep0 = { ...rest, deck: nos(c.deck), got: nos(c.got), lost: nos(c.lost), freed: nos(c.freed), hand: nos(hand), gear: start.gear, fu: start.fu, streak: start.streak, rank: start.rank };
      saveFight({ kind, typed, once, boost: start.boost, foe: c.foe.name, left: c.deck.length - c.i, start: state });
    },
    [hand, kind, once, start, typed],
  );

  /** 自分（陰陽師）の動き */
  const [me, setMe] = useState<{ act: Act; k: number }>({ act: "", k: 0 });
  const move = useCallback((act: Act) => setMe((m) => ({ act, k: m.k + 1 })), []);

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const fx = useRef<Fx | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const flipAt = useRef(0);
  /** 今の札が出た時刻（つむじ風に間に合ったかを見る） */
  const cardAt = useRef(0);
  useEffect(() => {
    if (!g.busy) cardAt.current = Date.now();
  }, [g.i, g.phase, g.busy, started]);
  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);
  useEffect(() => {
    const f = makeFx(canvas.current!, calm());
    fx.current = f;
    const ts = timers.current;
    return () => {
      f.stop();
      ts.forEach(clearTimeout);
      ts.clear();
    };
  }, []);

  useStill(root);
  useKeyFit(root, typed);
  // 答えの判定に使う表を、はじめる前に作っておく
  // 狐の問い・なりすましは、作るのに時間がかかる。めくった瞬間に止まらないよう、手の空いたときに1つ先に作っておく
  const spare = useRef<Riddle | null>(null);
  const askNew = useCallback(() => {
    const c = ref.current;
    const q = spare.current ?? makeRiddle(currentBook, progress, c.deck, c.deck.slice(0, c.i));
    spare.current = null;
    later(() => {
      if (asksOf(start, ref.current)) spare.current ??= makeRiddle(currentBook, progress, ref.current.deck, []);
    }, 700);
    return q;
  }, [currentBook, later, progress, start]);
  // 問うてくる相手（九尾の狐・なりすまし）でなければ、カードの戦いでは何も作らない
  const asks = asksOf(start, g);
  useEffect(() => {
    if (!typed && !asks) return;
    let stop = () => {};
    const t = setTimeout(() => {
      stop = warmAnswerTables(() => {
        if (asks) spare.current ??= makeRiddle(currentBook, progress, ref.current.deck, []);
      });
    }, 600);
    return () => {
      clearTimeout(t);
      stop();
    };
    // 始めたときと、問うてくる相手が出てきたときだけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asks, typed]);

  const place = () => {
    const w = root.current?.clientWidth ?? 390;
    const h = root.current?.clientHeight ?? 800;
    // 絵の大きさは、キーボードで縮まない外側（.hy）に合わせてある
    const k = sceneScale(w, root.current?.closest(".hy")?.clientHeight ?? h);
    return { w, h, k, x: w / 2, y: BOSS_Y * k };
  };

  /** 弓を持つ手の位置（文字の大きさの設定の拡大は割りもどす） */
  const grip = () => {
    const r = root.current;
    const b = r?.querySelector(".hy-me-bow > span")?.getBoundingClientRect();
    if (!r || !b) return { x: 100, y: 400 };
    const o = r.getBoundingClientRect();
    const z = o.width / (r.clientWidth || 1);
    return { x: (b.left + b.width / 2 - o.left) / z, y: (b.top + b.height / 2 - o.top) / z };
  };

  const finish = useCallback(() => {
    const day = dayKey();
    // その日の最初の戦いのごほうび
    let first = 0;
    updateHyakki((x) => {
      first = start.gem + (x.day === day ? 0 : GEM.day);
      return { day, got: x.got + first, ...(kind === "asa" ? { nb: { ...x.nb, ok: 1 } } : {}) };
    });
    const c = ref.current;
    const win = c.slain.length > 0;
    if (c.foe.dare === "su" && !win) loseNest();
    // 金色の狐がいるうちに終わったら、逃げたあとの相手を見せる
    const last = c.coming ?? c.foe;
    const foe = last.then ?? last;
    put({ ended: true, busy: false, say: null, dmg: null, riddle: null, fake: null, gems: c.gems + first, pose: win ? "gone" : "", poseKey: c.poseKey + 1, ...(c.coming || c.foe.then ? { foe, hp: foe.hp, coming: null } : {}) });
    if (win) {
      buzz([40, 60, 120]);
      const p = place();
      for (let n = 0; n < 4; n++)
        later(() => fx.current?.burst(p.x + (Math.random() - 0.5) * 140, p.y + (Math.random() - 0.5) * 120, 50, ["#fff", "#d81f45", "#ffcfae", weapon.color], 8), n * 230);
    }
  }, [kind, later, put, start.gem, weapon.color]);

  const next = useCallback(() => {
    const c = ref.current;
    // 文字の知らせは自分で消える。動きを減らす設定では消えないので、ここで消す
    const clear = calm() ? { say: null, dmg: null } : {};
    if (c.over) return finish();
    // 倒したあとは、次のカードと一緒に次の妖怪が出てくる
    const enter: Partial<G> = c.coming ? { foe: c.coming, hp: c.coming.hp, coming: null, broke: false, asked: false, sp: spellFor(c.coming, c, start), hits: 0, pose: "come", poseKey: c.poseKey + 1 } : {};
    // 九尾の狐は、1体につき1回、もう答えた語の意味を問うてくる
    if (c.foe.id === "kitsune" && !c.foe.then && !c.foe.unit && !c.coming && !c.asked && c.phase === 1 && c.i >= 2 && c.i + 1 < c.deck.length) {
      const q = askNew();
      if (q) return put({ asked: true, flipped: false, riddle: { ...q, pick: -1 }, ...clear });
    }
    // なりすまし：何枚かごとに、本物か偽物かを問うてくる
    if (jutsuOn(start, c.foe.js).includes("narisumashi") && !c.coming && c.sp.ask === 0 && c.phase === 1 && c.i + 1 < c.deck.length) {
      const q = askNew();
      if (q) return put({ sp: { ...c.sp, ask: ASK }, flipped: false, fake: { ...makeFake(q), pick: -1 }, ...clear });
    }
    if (c.i + 1 < c.deck.length) return put({ i: c.i + 1, flipped: false, busy: false, late: false, ...enter, ...clear });
    if (c.phase === 1 && c.lost.length > 0 && c.foe.dare !== "ada") {
      put({ say: { text: "取り返せ", k: c.poseKey + 1000 }, combo: 0, saved: 0, dmg: null, phase: 2, deck: c.lost, lost: [], i: -1, ...enter });
      return later(() => put({ i: 0, flipped: false, busy: false, late: false, ...clear }), 1000);
    }
    finish();
  }, [askNew, finish, later, put, start]);
  const solveRiddle = useCallback(
    (k: number) => {
      const c = ref.current;
      if (!c.riddle || c.riddle.pick >= 0) return;
      const ok = k === c.riddle.ok;
      buzz(ok ? [15, 40, 30] : 60);
      if (!ok) noteMix(c.riddle.words[c.riddle.ok].n, c.riddle.words[k].n);
      put({ riddle: { ...c.riddle, pick: k }, broke: ok, ...(ok ? { pose: "hit" as const, poseKey: c.poseKey + 1 } : {}) });
      keep(ahead(ref.current, ref.current.hp, start));
      later(() => {
        put({ riddle: null });
        next();
      }, ok ? 1200 : 2400);
    },
    [keep, later, next, put, start],
  );
  const solveFake = useCallback(
    (k: number) => {
      const c = ref.current;
      if (!c.fake || c.fake.pick >= 0) return;
      const ok = k === c.fake.ok;
      buzz(ok ? [15, 40, 30] : 60);
      put({ fake: { ...c.fake, pick: k }, sp: { ...c.sp, lens: lensOf(start, ok) } });
      keep(ahead(ref.current, ref.current.hp, start));
      later(() => {
        put({ fake: null });
        next();
      }, ok ? 1200 : 2400);
    },
    [keep, later, next, put, start],
  );

  const flip = useCallback(() => {
    const c = ref.current;
    if (c.busy || c.flipped || c.ended || c.i < 0) return;
    flipAt.current = Date.now();
    put({ flipped: true });
  }, [put]);
  /** 強敵の持ち時間が切れた：札が勝手にめくれる。覚えていれば、そのまま「覚えた」にできる */
  const runOut = useCallback(() => {
    const c = ref.current;
    if (c.busy || c.flipped || c.ended || c.i < 0) return;
    flipAt.current = Date.now();
    buzz([60, 40, 60]);
    put({ flipped: true, late: true, out: c.out + 1, say: { text: "時間切れ", k: Date.now() } });
  }, [put]);

  /** 奥義を出す。気がいっぱいになった次の札で、自動で出る（目安の trial と同じ） */
  const unleash = useCallback(() => {
    const c = ref.current;
    if (c.ki < KI || c.art || c.busy || c.flipped || c.ended || c.i < 0 || c.foe.rule === "noart" || c.foe.unit) return;
    buzz([30, 40, 90]);
    const p = place();
    fx.current?.ougi(OUGI_FX[start.gear.eq], p.x, p.y, Math.max(0.6, p.k), weapon.color);
    let done: string[] = [];
    let gain = 0;
    updateHyakki((x) => {
      const t = tally(x, dayKey(), { ougi: 1 });
      done = t.done;
      gain = t.gain;
      return { q: t.q, got: x.got + gain };
    });
    const { now } = start.ougi;
    const combo = c.combo + (now?.combo ?? 0);
    put({ ki: kiAfter(start), art: start.ougi, fired: true, combo, best: Math.max(c.best, combo), guard: c.guard + (now?.guard ?? 0), gems: c.gems + gain, quests: [...c.quests, ...done], dmg: null, say: { text: start.ougi.name, k: Date.now() } });
    // まだ1枚も答えていないうちは、残さない（前の続きを消さないように）
    if (c.i > 0 || c.phase === 2) keep(ref.current);
  }, [keep, put, start, weapon.color]);
  useEffect(() => {
    if (started || !typed) unleash();
  }, [unleash, started, typed, g.i, g.phase, g.busy, g.ki, g.art]);

  /**
   * 今の札に正解したときの一撃。dmg＝実際に入る量、why＝大きくなった・小さくなった理由（効いた順に3つまで）。
   * means を渡すと、意味の数をその数として計算する（答える前に見せる「あと一撃」が、意味の数の手がかりにならないように）
   */
  const blow = useCallback(
    (c: G, w: Word, was: WordProgress | undefined, { combo, broke, quick, fast, means = w.means.length }: { combo: number; broke: boolean; quick: boolean; fast: boolean; means?: number }) => {
      const y = c.foe;
      const { art } = c;
      const back = c.phase === 2;
      const js = jutsuOn(start, y.js);
      const at = { ...edgeAt(c, w, was, combo, quick, typed, start), means };
      const duo = duoNow(start, at);
      const kit = armsFree(js, combo) ? start : unarmed(start);
      const angry = y.armor && c.hp <= y.max / 2;
      const weak = start.sharp(y.id) && seesWeak(js, c.hits);
      const spell = (big: boolean) => jutsuMul(start, js, c.sp, { hits: c.hits, big, means, n: w.n });
      const field = (big: boolean) => foeMul(start, y, { weak, combo, big, broke, fast, angry, art });
      const plain = strike(weapon, start.atk, {
        combo, idx: back ? 99 : c.i, back, sure: artSure(kit, art), edge: edgeOf(kit, at),
        mul: (big) => (y.raid ? start.boost : 1) * (c.late ? LATE : 1) * boonMul(start.boons, { idx: c.i, back, combo, big, missed: (was?.wrong_count ?? 0) > 0 }) * spell(big) * field(big),
      });
      const raw = pierce(start, plain, c.hp);
      // 難題の条件に合わない攻撃は当たらない
      const blocked = (y.rule === "fast" && !quick) || (y.rule === "combo" && combo < 3);
      // 結界・手下・見切り・変身を通った分だけが入る。金色の狐は、強さに関係なく1回（会心は2回分）
      const past = through(js, c.sp, raw, { hp: c.hp, max: y.max }, !!art, w.n);
      const top = y.boss ? bossLimit(start, y.max, !!art) : y.dare ? dareCap(y.max, y.dare) : Infinity;
      const dmg = y.unit ? 1 : y.then ? (raw.big ? 2 : 1) : blocked ? 0 : Math.min(past.dmg, top);
      const ougi = art ? art.mul * (raw.big ? art.crit : 1) : 1;
      const own = field(raw.big) / (weak ? WEAK_MUL : 1) / ougi / (angry && !raw.big ? 0.5 : 1);
      const own1 = edgeNotes(kit, at, c.saved).filter((e) => e.good).map((e): [string, number] => {
        const b = edgeBadge(e);
        const n = Number(b.big?.match(/[\d.]+/)?.[0] ?? 0);
        return [b.name || "武器", !n ? 1 : b.big!.includes("%") ? 1 + n / 100 : n];
      });
      const why = y.unit || y.then ? [] : ([
        ["弱点", weak ? WEAK_MUL : 1],
        // 「最初の一矢 4倍」のように、会心のかわりに決まった倍率になるときは、その名前だけを出す
        [raw.crit ? "会心" : "取り返し", own1.some(([, x]) => x === raw.m && x > weapon.crit) ? 1 : raw.m],
        ["奥義", ougi],
        ...own1,
        ["体の中から", raw.dmg / Math.max(1, plain.dmg)],
        ["初戦", y.raid ? start.boost : 1],
        [y.id in TRICK ? TRICK[y.id as keyof typeof TRICK].name : "本気", angry && !raw.big && own === 1 ? 0.5 : own],
        ["妖術", spell(raw.big)],
        ["時間切れ", c.late ? LATE : 1],
      ] as [string, number][])
        .filter(([, x]) => Math.abs(x - 1) > 0.04)
        .sort((p, q) => Math.abs(Math.log(q[1])) - Math.abs(Math.log(p[1])))
        .slice(0, 3)
        .map(([name, x]) => ({ name, x: Math.round(x * 10) / 10 || 0.1 }))
        .concat(top < past.dmg ? [{ name: "上限", x: 0 }] : []);
      return { at, duo, raw, past, dmg, why };
    },
    [start, typed, weapon],
  );

  const judge = useCallback(
    (ok: boolean) => {
      const c = ref.current;
      // タイプで全部言えたときは、答えを開かずにそのまま攻撃する
      const solved = typed && ok && !c.flipped;
      if (c.busy || c.ended || c.i < 0 || (!solved && (!c.flipped || Date.now() - flipAt.current < 300))) return false;
      const w = c.deck[c.i];
      const back = c.phase === 2;
      const y = c.foe;
      // 学習記録は、いつもの単語カード・クイズと同じように残す
      record(w.n, ok, typed ? "quiz" : "card");
      buzz(ok ? 15 : 30);

      const art = c.art;
      const guarded = !ok && c.combo > 0 && !!art?.keep;
      const kept = !c.late && (guarded || (!ok && c.guard > 0 && c.combo > 0));
      // 大典太を持っていれば、切れた連が次の正解で戻る
      // 時間切れの札は、当たっても連が切れて、1から数え直す
      const combo = c.late ? Number(ok) : ok ? comboFrom(start, c.combo, c.saved) + 1 : kept ? c.combo : missCombo(start, c.combo);
      const best = Math.max(c.best, combo);
      // 本気の強敵には、会心以外は半分しか効かない
      const angry = y.armor && c.hp <= y.max / 2;
      const cut = y.id === "tsuchigumo" && !c.broke && combo >= 3;
      const broke = c.broke || cut;
      const wind = windy(c);
      // カードは、めくるまでの速さを見る。タイプは、持ち時間が短くなっているので、言えれば間に合ったことになる
      const fast = wind && (typed ? solved : flipAt.current - cardAt.current < WIND.sec * 1000);
      const was = progress.get(w.n);
      const secs = ((typed ? Date.now() : flipAt.current) - cardAt.current) / 1000;
      const quick = secs <= (typed ? FAST.type * saysOf(w).length : FAST.card) && (!typed || solved);
      const js = jutsuOn(start, y.js);
      const { at, duo: pair, raw: raw0, past: past0, dmg: dealt, why } = blow(c, w, was, { combo, broke, quick, fast });
      const duo = ok ? pair : null;
      const fresh = !!duo && !s.pl.includes(duo.id);
      const raw = ok ? raw0 : null;
      const past = ok ? past0 : null;
      const blocked = (y.rule === "fast" && !quick) || (y.rule === "combo" && combo < 3);
      const hit = raw ? { ...raw, dmg: dealt } : null;
      // 敵の動き（鬼の一口・大技）を1枚ぶん進める
      const om = omen(js, past ? past.sp : slipped(js, c.sp), !!hit && (hit.big || !!art));
      const sp = om.sp;
      const calmed = ok && c.sp.ghost === w.n;
      const dodged = !!hit && !hit.big && js.includes("bunshin") && c.hits % 2 === 1;
      const heal = !ok && !back ? Math.min(y.heal, y.max - c.hp) : 0;
      // 枕上の太刀を持っていれば、「まだ」でも物の怪が攻撃する
      const ghost = ok || c.sp.ward > 0 || c.sp.imps > 0 || y.then || y.unit || y.rule === "fast" || y.rule === "combo" ? 0 : haunt(start, start.atk, c.right, c.hp + heal);
      const cut0 = hit ? Math.max(0, c.hp - hit.dmg) : c.hp + heal - ghost;
      const grown = hit ? regrow(js, cut0, y.max, hit.dmg) : 0;
      const hp = cut0 + grown;
      const roused = y.armor && !angry && hp > 0 && hp <= y.max / 2;
      const killed = hp === 0;
      // 余ったダメージは次の妖怪に入る。強敵・大妖怪のあとは、いつもの妖怪の続き
      const rest = hit ? carry(start, hit.dmg - c.hp) : 0;
      const fled = !!y.then && !killed && sp.bite <= 0;
      const miss = c.miss + (ok ? 0 : 1);
      const over = y.dare ? killed || (y.rule === "three" && miss >= 3) : !!y.boss && !killed && c.out >= LAMPS;
      const coming = y.dare ? null : y.then ? (killed || fled ? y.then : null) : !killed ? null : y.floor ? (y.floor < TOWER_TOP ? towerFoe(y.floor + 1, rest) : yokaiFoe(s.stage, s.dmg)) : y.boss || y.raid ? yokaiFoe(s.stage, s.dmg, rest) : yokaiFoe(y.stage + 1, 0, rest);
      // いつもの妖怪を倒すと、まれに金色の狐が先に出てくる（残りの札が足りないときは出ない）
      const lucky = !!coming && killed && y.stage >= 0 && c.deck.length - 1 - c.i >= GOLD.hp && Math.random() < goldRate(start);
      const mask: Partial<G> = hp > 0 && turned(js, hp, y.max) && !turned(js, c.hp, y.max) ? { foe: shape({ ...y, hp }), broke: false, asked: false } : {};
      let gain = 0;
      let freed = false;
      let done: string[] = [];
      let notes: string[] = [];
      const day = dayKey();
      // 途中でやめても減らないように、1枚ごとに保存する
      updateHyakki((x) => {
        const patch: Partial<typeof x> = {};
        gain = ok ? GEM.word + (art?.gem ?? 0) + (hit?.crit && start.ids.includes("kogarasu") ? 1 : 0) + (duo?.gem ?? 0) : 0;
        if (duo && !x.pl.includes(duo.id)) {
          patch.pl = [...x.pl, duo.id];
          gain += DUO_GEM;
        }
        if (y.dare) {
          // もう終わった回の続きなら、何も変えない
          const live = y.tag === dareTag(x, y.dare, day);
          const won = !live ? null : y.dare === "ada" ? (ok ? adaHit(x, day, w.n, killed) : null) : killed ? dareWin(x, y.dare, day, miss === 0) : null;
          if (won) {
            Object.assign(patch, won.patch);
            gain += won.gain;
            notes = won.notes;
          } else if (live && y.dare === "su" && x.su.run) patch.su = { ...x.su, at: Date.now(), run: { ...x.su.run, open: 1 } };
        } else if (killed && y.then) gain += GOLD.gem;
        else if (killed && y.boss) gain += bossGem(x.boss[y.boss]);
        else if (killed && y.floor) {
          if (y.floor > x.tower) gain += towerGem(y.floor);
          patch.tower = Math.max(x.tower, y.floor);
        } else if (killed && !y.raid) gain += killGem(y.js);
        if (y.raid) {
          const r = hitRaid(x, day, y.max - hp);
          Object.assign(patch, r.patch);
          gain += r.gain;
        }
        // ほかの端末で先に倒していたら、次の妖怪は傷つけない
        if (y.stage >= 0) {
          if (x.stage === y.stage && (hit || ghost)) Object.assign(patch, coming ? { stage: coming.stage, dmg: coming.max - coming.hp } : { dmg: Math.max(x.dmg, y.max - hp) });
        } else if (coming && coming.stage >= 0 && x.stage === coming.stage) patch.dmg = Math.max(x.dmg, coming.max - coming.hp);
        if (killed && y.boss) patch.boss = { ...x.boss, [y.boss]: x.boss[y.boss] + 1 };
        const soul = ok && was ? calmGhost(x, was, day) : null;
        if (soul) {
          patch.gh = soul.gh;
          freed = soul.freed;
          if (freed) gain += GHOST.gem;
        }
        // 武器の思い出：今日はじめて出た語に正解したときだけ数える（同じ語をくり返しても増えない）
        if (ok && !back && !(was?.last_studied_at && dayKey(new Date(was.last_studied_at)) === day)) patch.mm = { ...x.mm, [start.gear.eq]: x.mm[start.gear.eq] + 1 };
        const add: Partial<Record<QuestId, number>> = { combo };
        if (ok) Object.assign(add, { learn: 1, ...(back || (was?.wrong_count ?? 0) > 0 ? { redo: 1 } : {}), ...(hit?.crit ? { crit: 1 } : {}), ...(killed ? { kill: 1 } : {}), ...(typed ? { typed: 1 } : {}), ...(kind === "ex" ? { ex: 1 } : {}) });
        if (ok) {
          if (!isKnown(was)) add.fresh = 1;
          if (w.means.length >= 3) add.many = 1;
          if (quick) add.fast = 1;
          if (start.sharp(y.id) && !y.then && !y.unit && seesWeak(js, c.hits)) add.weak = 1;
          if (y.boss || y.raid || y.floor) add.large = 1;
          if (typed && c.phase === 1 && c.i === c.deck.length - 1 && c.lost.length === 0) add.clean = 1;
        }
        const t = tally(x, day, add);
        done = t.done;
        gain += t.gain;
        return { ...patch, q: t.q, best: Math.max(x.best, best), got: x.got + gain };
      });
      // 「一撃」の奥義は当たるまで残る。それ以外は、まちがえても1回ぶん減る
      // （「力をため」は会心が出るまで、「終わりまで」はずっと残る）
      const left = !art ? 0 : art.left >= TO_END || (art.crit > 1 && !hit?.big) ? art.left : art.left - (ok || art.keep || art.sure ? 1 : 0);
      put({
        busy: true, combo: om.bit && !killed ? 0 : combo, best, guard: (kept && !guarded ? c.guard - 1 : c.guard) + (duo?.guard ?? 0), ...(duo ? { duo: true, ...(fresh ? { found: duo.name } : {}) } : {}), right: c.right + (ok ? 1 : 0), hits: c.hits + (ok ? 1 : 0), saved: ok || (om.bit && !killed) ? 0 : kept ? c.saved : Math.max(c.combo, c.saved), crits: c.crits + (hit?.crit ? 1 : 0), lastCrit: !!hit?.crit, got: ok ? [...c.got, w] : c.got, lost: ok ? c.lost : [...c.lost, w], gems: c.gems + gain, coming: lucky && coming ? goldFoe(coming) : coming, slain: killed ? [...c.slain, y] : c.slain,
        ki: om.smash && !killed ? 0 : ok ? Math.min(KI, c.ki + (start.ids.includes("futsu") ? 2 : 1) + (duo?.ki ?? 0)) : c.ki, art: art && left > 0 ? { ...art, left } : null, broke, sp, freed: freed ? [...c.freed, w] : c.freed, quests: [...c.quests, ...done], miss, over, notes: [...c.notes, ...notes],
      });
      keep(ahead({ ...ref.current, ...mask }, hp, start));

      if (ok) move(weapon.bow ? "shot" : "atk");
      const p = place();
      const e = card.current;
      if (e) {
        e.style.transition = "transform .38s cubic-bezier(.5,0,.9,.5), opacity .38s";
        e.style.transform = ok ? `translateY(-${p.h * 0.38}px) scale(.12) rotate(-14deg)` : `translate(${p.w * 0.1}px,-${p.h * 0.38}px) scale(.08) rotate(200deg)`;
        e.style.opacity = "0";
      }
      later(() => {
        const key = ref.current.poseKey + 1;
        // 敵の動きの知らせ（倒したときは出さない）
        const act = killed ? "" : om.bit ? "連を食われた" : om.smash ? "大技をくらった" : fled ? "逃げられた" : mask.foe ? "姿を変えた" : om.parry ? "大技を止めた" : calmed ? "生霊が離れた" : "";
        if (hit) {
          fx.current?.slash(p.x, p.y, Math.max(0.6, p.k), hit.big, weapon.color, weapon.bow ? grip() : null);
          fx.current?.burst(p.x, p.y, hit.big ? 46 : 18, ["#fff", weapon.color, "#ffd0a8"]);
          if (killed) {
            buzz([40, 60, 120]);
            for (let n = 0; n < 2; n++) later(() => fx.current?.burst(p.x + (n ? 60 : -60), p.y + 30, 44, ["#fff", "#d81f45", "#ffcfae", weapon.color], 8), 160 + n * 160);
          } else if (hit.big) buzz([20, 30, 40]);
          if (heatOf(combo) > heatOf(combo - 1)) fx.current?.burst(p.w - 44, 90, 30 + 20 * heatOf(combo), ["#fff", "#ffce3a", "#ff7a3d"], 6 + heatOf(combo));
          put({
            hp,
            ...mask,
            pose: killed || fled ? "gone" : om.bit || om.smash ? "eat" : "hit",
            poseKey: key,
            dmg: { text: hit.dmg === 0 ? "0" : `${hit.dmg}${grown ? `　再生+${grown}` : ""}`, k: key, big: hit.big && hit.dmg > 0, why },
            say: duo ? { text: duo.name, k: key } : killed ? { text: "討ち取った", k: key } : act ? { text: act, k: key } : roused ? { text: "本気", k: key } : freed ? { text: "成仏", k: key } : cut && !y.unit ? { text: "糸を断った", k: key } : blocked ? { text: y.rule === "fast" ? "遅い" : "3連から当たる", k: key } : back ? { text: "取り返した", k: key } : past?.stop && !y.then ? { text: past.stop === "結界" ? (sp.ward === 0 ? "結界を破った" : "結界") : past.stop === "手下" ? (sp.imps === 0 ? "手下を片づけた" : "手下を倒した") : past.stop, k: key } : dodged ? { text: "分身", k: key } : y.unit ? { text: y.dare === "ada" ? "討った" : "言い当てた", k: key } : heatOf(combo) > heatOf(combo - 1) ? { text: `${["", "五", "十", "十五"][heatOf(combo)]}連`, k: key } : hit.big ? { text: "会心", k: key } : null,
          });
        } else {
          if (!ghost && !fled) move(kept ? "ward" : "hurt");
          put({ hp, ...mask, pose: fled ? "gone" : ghost ? "hit" : "eat", poseKey: key, dmg: ghost ? { text: String(ghost), k: key, big: false } : heal ? { text: `回復+${heal}`, k: key, big: false } : null, say: { text: act || (ghost ? "物の怪" : kept ? "連を守った" : combo > 0 ? `${combo}連は残った` : "奪われた"), k: key } });
        }
      }, 300);
      later(() => (!ok && !typed && needsRest(w, was) ? put({ rest: w }) : next()), killed || duo ? 1400 : ok && !hit?.big && !roused && !freed && !cut && !om.bit && !om.smash && !om.parry && !fled && !mask.foe && !calmed ? 640 : 1000);
      return true;
    },
    [keep, kind, later, move, next, progress, put, record, s.dmg, s.pl, s.stage, start, typed, weapon],
  );
  const rested = useCallback(() => {
    if (!ref.current.rest) return;
    put({ rest: null });
    next();
  }, [next, put]);
  const solve = useCallback(() => void judge(true), [judge]);
  /** 今の語を ok で終えたあと、まだ次の語があるか（最後の語のあとはキーボードを出さない） */
  const more = (ok: boolean) => g.i + 1 < g.deck.length || (g.phase === 1 && g.foe.dare !== "ada" && (!ok || g.lost.length > 0));
  const typeNext = useRef<(ok: boolean) => void>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ref.current.ended || e.repeat) return;
      if (typed) {
        // 答えを見ているときだけ、Enter で次へ（変換の確定や、答えようとした Enter では進まないように少し待つ）
        if (e.key === "Enter" && !e.isComposing && ref.current.flipped && Date.now() - flipAt.current > 700 && !(e.target as HTMLElement)?.closest?.("button")) {
          e.preventDefault();
          typeNext.current?.(false);
        }
        return;
      }
      if ([" ", "Enter", "ArrowUp", "ArrowDown"].includes(e.key)) {
        if ((e.target as HTMLElement)?.closest?.("button") && !(e.key === "ArrowUp" || e.key === "ArrowDown")) return;
        e.preventDefault();
        flip();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (ref.current.flipped) judge(e.key === "ArrowLeft");
        else flip();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [flip, judge, typed]);

  const w = g.i >= 0 ? g.deck[g.i] : undefined;
  // 今の札に正解すれば倒せるか（意味の数・答える速さでふえる分は数えない）
  const heat = heatOf(g.combo);
  const fatal = !!w && !g.busy && !g.flipped && !g.ended && !g.coming && !g.riddle && !g.fake && !g.foe.unit && !g.foe.then && (() => {
    const combo = comboFrom(start, g.combo, g.saved) + 1;
    return blow(g, w, progress.get(w.n), { combo, broke: g.broke || (g.foe.id === "tsuchigumo" && combo >= 3), quick: false, fast: false, means: 2 }).dmg >= g.hp;
  })();
  const souls = g.phase === 1 ? g.lost : g.deck.slice(Math.max(0, g.i)).filter((x) => x !== w);
  const y = g.foe;
  const wind = windy(g);
  // 強敵には、1枚ごとの持ち時間がある（取り返す番にはない）
  const peril = y.boss && g.phase === 1 && !g.ended && !g.coming ? y.boss : null;
  const sec = peril ? perilSec(peril, start.beaten, Math.max(0, g.i)) : 0;
  const fuse = useFuse(!!peril && !typed && !g.busy && !g.flipped && !g.riddle && !g.fake && g.i >= 0, sec, `${g.phase}-${g.i}`, runOut);
  const noart = y.rule === "noart";
  const trick = trickNote(g, typed);
  const note: Badge | null = trick && trick.tone !== "good" && (start.ids.includes("uzuchi") || start.ids.includes("goshin") || start.fu === "nu") && (y.id === "nekomata" || y.id === "tsuchigumo") ? { icon: trick.icon, name: "防いだ", text: `${start.fu === "nu" ? "「ず」の護符" : "魔よけ"}で、しかけが効かない`, tone: "good" } : trick;
  const js = jutsuOn(start, y.js);
  const sharp = start.sharp(y.id) && !y.then && !y.unit && seesWeak(js, g.hits);
  const spells = jutsuNotes(start, js, { ...g, typed }, w, hideCount);
  const edges = w && !g.busy && !y.unit ? edgeNotes(armsFree(js, g.combo + 1) ? start : unarmed(start), edgeAt(g, w, progress.get(w.n), comboFrom(start, g.combo, g.saved) + 1, false, typed, start), g.saved) : [];
  const soul = w && g.phase === 1 ? start.souls.get(w.n) : undefined;
  const theirs: Badge[] = [
    ...(sharp ? [{ icon: { item: start.ids.find((id) => WEAK[y.id].ids.some((x) => x === id)) ?? start.gear.eq }, name: "弱点", big: `×${WEAK_MUL}`, text: `弱点の武器で、攻撃が${WEAK_MUL}倍`, tone: "good" } as Badge] : []),
    ...(peril ? [{ icon: "toki", name: PERIL[peril].name, dots: [g.out, LAMPS], text: `${PERIL[peril].text}。時間切れになると連が切れ、攻撃は半分。${LAMPS}回で負け（いま${g.out}回）`, tone: "bad" } as Badge] : []),
    ...(note ? [note] : []),
    ...spells,
    ...(soul !== undefined && !g.busy ? [{ icon: "onryo", name: "怨霊", dots: [soul, GHOST.days], text: `怨霊の語。${GHOST.days}日「覚えた」にすると成仏する（いま${soul}日）`, tone: "off" } as Badge] : []),
  ];
  const mine: Badge[] = [...(y.raid && start.boost > 1 ? [{ icon: "hatsu", name: "初戦", big: `×${start.boost}`, text: `今日の初戦なので、攻撃が${start.boost}倍`, tone: "good" } as Badge] : []), ...edges.map(edgeBadge)];
  // 奥義は自動で出るので、ここは気のたまりぐあいと、出している奥義を見せるだけ
  const ougi = y.unit ? null : (
    <div className={`hy-ougi ${!noart && g.art ? "hy-full" : ""}`}>
      {noart ? (
        <>
          <b>奥義</b>
          <small>使えない</small>
        </>
      ) : g.art ? (
        <>
          <b>{g.art.name}</b>
          <small>{artNote(g.art)}</small>
        </>
      ) : (
        <>
          <b>奥義まで</b>
          <span role="img" aria-label={`${KI}のうち${g.ki}`}>
            {Array.from({ length: KI }, (_, k) => (
              <i key={k} className={k < g.ki ? "hy-lit" : ""} />
            ))}
          </span>
        </>
      )}
    </div>
  );

  return (
    <div ref={root} className={`hy-fight ${peril ? `od-${peril}` : ""}`}>
      <Scene place={placeOf((y.then ?? y).id, (y.then ?? y).stage, s.stage)} yokai={y.id} gold={!!y.then && !g.ended} pose={g.pose} poseKey={g.poseKey} rage={!g.ended && (g.phase === 2 || (y.armor && g.hp <= y.max / 2))} />
      {!g.ended && <i className={`hy-heat hy-heat-${heat}`} aria-hidden="true" />}
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      {me.act === "hurt" && !g.ended && <i key={me.k} className="hy-ouch" aria-hidden="true" />}
      {!g.ended && (
        <>
          {!g.coming &&
            Array.from({ length: g.sp.imps }, (_, k) => (
              <Portrait key={k} yokai={y.id === "oni" ? "nekomata" : "oni"} className={`hy-imp ${k ? "hy-imp-r" : ""}`} />
            ))}
          {g.sp.ward > 0 && !g.coming && <i aria-hidden="true" className="hy-kekkai" style={{ top: AT_BOSS }} />}
          <div aria-hidden="true" className="hy-souls" style={{ top: AT_BOSS }}>
            {souls.map((x, n) => (
              <span key={x.n} className="hy-soul" style={{ animationDelay: `${(-n * 9) / souls.length}s` }}>
                <i className="font-word">{x.word}</i>
              </span>
            ))}
          </div>
          {g.dmg && (
            <b key={g.dmg.k} className={`hy-dmg ${g.dmg.big ? "hy-dmg-big" : ""}`} aria-hidden="true">
              {g.dmg.text}
            </b>
          )}
          {g.dmg?.why && g.dmg.why.length > 0 && (
            <span key={`w${g.dmg.k}`} className={`hy-why ${g.dmg.big ? "hy-why-big" : ""}`} aria-hidden="true">
              {g.dmg.why.map(({ name, x }) => (
                <i key={name} className={x < 1 ? "hy-weak" : ""}>
                  {name}
                  {x > 0 && <b>×{x}</b>}
                </i>
              ))}
            </span>
          )}
          <div className={`hy-say hy-brush ${g.say && g.art && g.say.text === g.art.name ? "hy-say-up" : ""}`} role="status" style={g.say && g.say.text.length > 5 ? { fontSize: `${Math.floor(88 / g.say.text.length)}cqw` } : undefined}>
            {g.say && <span key={g.say.k}>{g.say.text}</span>}
          </div>
          <div className="hy-ui">
            <div className="hy-row">
              <button className="hy-x" onClick={onClose} aria-label="中断する（続きはトップから）">
                ×
              </button>
              <div className={`hy-meter hy-hp ${fatal ? "hy-fatal" : ""}`} role="img" aria-label={`${y.name}の体力 ${g.hp}/${y.max}`}>
                <i className="hy-trail" style={{ transform: `scaleX(${g.hp / y.max})` }} />
                <i style={{ transform: `scaleX(${g.hp / y.max})` }} />
              </div>
              <b className="hy-count">{g.phase === 2 ? `残り${g.deck.length - Math.max(0, g.i)}` : `${g.i + 1}/${g.deck.length}`}</b>
            </div>
            <div className="hy-row hy-sublin">
              <span>
                {y.floor && `第${y.floor}話　`}
                {y.name}　<b className="hy-left">{g.hp}/{y.max}</b>
                {fatal && <strong className="hy-fatal-t">あと一撃</strong>}
                {g.slain.length > 0 && !y.dare && (
                  <em role="img" aria-label={`${g.slain.length}体 退治`}>
                    {g.slain.slice(-5).map((_, k) => (
                      <i key={k} />
                    ))}
                    {g.slain.length > 5 && g.slain.length}
                  </em>
                )}
              </span>
              {g.combo > 1 && !g.riddle && !g.fake && (!g.flipped || g.busy) && (
                <span key={g.combo} className={`hy-combo hy-brush hy-combo-${heat}`}>
                  <b>{g.combo}</b>連
                </span>
              )}
            </div>
            {peril && !typed && <div className="hy-time od-time">{!g.busy && !g.flipped && !g.riddle && !g.fake && (calm() ? <b>{Math.round(sec)}秒</b> : <i key={`${g.i}-${fuse}`} style={{ animationDuration: `${sec}s` }} />)}</div>}
            <div className="hy-slot">
              <Onmyoji s={s} eq={start.gear.eq} act={me.act} k={me.k} glow={Math.min(1, g.combo / 10)} heat={heat} aura={g.art ? weapon.color : ""} />
              {!g.flipped && <Badges list={theirs} className="hy-theirs" />}
              {!g.flipped && !g.riddle && !g.fake && <Badges list={mine} className={`hy-mine ${typed ? "hy-mine-t" : ""}`} up />}
              {typed && !g.flipped && started && ougi}
              {g.riddle && <RiddleBox r={g.riddle} onPick={solveRiddle} />}
              {g.fake && <FakeBox r={g.fake} onPick={solveFake} />}
              {w && !g.riddle && !g.fake && (!typed || g.flipped) && !g.rest && (typed && needsRest(w, progress.get(w.n)) && !g.busy ? <Breather w={w} times={(progress.get(w.n)?.wrong_count ?? 0) + 1} /> : <Card key={`${g.phase}-${w.n}`} ex={kind === "ex"} w={w} flipped={g.flipped} cardRef={card} flip={flip} judge={typed ? () => typeNext.current?.(false) : judge} flipAt={flipAt} />)}
              {g.rest && <Breather w={g.rest} times={progress.get(g.rest.n)?.wrong_count ?? 1} onDone={rested} />}
            </div>
            {typed && (
              <TypePanel
                w={w}
                turn={`${g.phase}-${g.i}`}
                live={started && !g.busy && !g.flipped && g.i >= 0}
                shown={g.flipped}
                once={once}
                rush={peril ? sec / 12 : wind ? WIND.rate : 1}
                hush={!!g.riddle || !!g.fake}
                started={started}
                paperRef={card}
                nextRef={typeNext}
                more={more}
                onStart={() => setStarted(true)}
                onSolve={solve}
                onFail={(late) => (late && peril ? runOut() : flip())}
                onNext={judge}
              />
            )}
            {!typed && !g.rest && <div className={`hy-judge ${g.flipped || y.unit ? "" : "hy-front-row"}`}>
              {g.flipped ? (
                <>
                  <button className="hy-ok" onClick={() => judge(true)}>
                    <ItemIcon id={start.gear.eq} bare />← 覚えた
                  </button>
                  <button className="hy-ng" onClick={() => judge(false)}>
                    まだ →
                  </button>
                </>
              ) : (
                <>
                  {ougi}
                  <button className="hy-one" onClick={flip} disabled={!!g.riddle || !!g.fake}>
                    めくる
                  </button>
                </>
              )}
            </div>}
          </div>
        </>
      )}
      {g.ended && (
        <Result
          g={g}
          kind={kind}
          tower={s.tower}
          free={freeDraw(s, dayKey())}
          equipped={s.eq}
          auto={!!s.auto}
          equip={equip}
          rank0={start.rank}
          onAgain={onAgain}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function Result({
  g, kind, tower, free, equipped, auto, equip, rank0, onAgain, onClose,
}: {
  g: G; kind: BattleKind; tower: number; free: boolean; equipped: WeaponId; auto: boolean; equip: (id: WeaponId) => void; rank0: number; onAgain: () => void; onClose: () => void;
}) {
  useWarmAuto(foeKind(kind));
  const { progress, recall } = useProgress();
  const [{ hyakkiType, includeRelated }] = useSettings();
  const currentBook = useGameBook();
  const more = kind === "recall" ? recallIn(currentBook, includeRelated, progress, recall, dayKey(), hyakkiType).length : 0;
  const r = rankOf(learnedTotal(progress));
  const win = g.slain.length > 0;
  // 取り返す番では、deck がこの戦いで「まだ」だった語になっている
  const missed = g.phase === 2 ? g.deck : g.lost;
  const first = g.slain[0];
  const boss = kind in BOSSES;
  const dare = g.foe.dare ? dareEnd(g, g.foe.dare, win, auto) : null;
  // 1戦で武器が2つ以上手に入ったら、最後の1つを大きく出す
  const prizes = g.slain.flatMap((f) => (f.prize ? [WEAPONS[f.prize]] : []));
  const p = prizes.at(-1);
  const sealed = g.slain.map((f) => ({ id: f.id, name: f.name.split("（")[0].split("・").at(-1)!, gold: !!f.then }));
  return (
    <div className={`hy-ui hy-result ${p ? "hy-got" : ""}`}>
      <div className="hy-sp" />
      {p ? (
        <div className={`hy-prize hy-r${rarity(p.id)}`}>
          <i className="hy-rays" aria-hidden="true" />
          <ItemIcon id={p.id} />
          <p>武器を手に入れた</p>
          <h2 className="hy-brush">
            {p.name}
            <small>{p.yomi}</small>
          </h2>
          <p>
            攻撃 {p.atk}　{traitsOf(p.id).slice(0, 2).join("。")}
          </p>
          {prizes.length > 1 && <p>ほかに {prizes.slice(0, -1).map((x) => x.name).join("・")}</p>}
          {auto ? (
            <p>「おまかせ」中は、相手に合うときに自動で装備されます</p>
          ) : (
            <button onClick={() => equip(p.id)} disabled={equipped === p.id}>
              {equipped === p.id ? "装備中" : "装備する"}
            </button>
          )}
        </div>
      ) : (
        win && <p className="hy-stamp hy-brush">{g.foe.dare === "ada" ? "本懐" : "退治"}</p>
      )}
      {win && g.foe.dare !== "ada" && <Ofuda foes={sealed} />}
      <div className="hy-sp" />
      <div className="hy-foot">
        <h1 className="hy-brush hy-end">
          {dare ? dare.title : kind === "tower" ? (win ? (tower >= TOWER_TOP ? "百物語を語り終えた" : `第${tower}話まで終えた`) : `第${g.foe.floor}話は越えられず`) : g.slain.length > 1 ? `${g.slain.length}体 退治した` : win ? `${first.name}を退治した` : `${g.foe.name}は逃げた`}
        </h1>
        {dare ? (
          dare.text && <p>{dare.text}</p>
        ) : (
          <>
            <NextFoe id={g.foe.id} name={g.foe.name} hp={g.hp} max={g.foe.max} label={win ? `次の相手${g.foe.floor ? `　第${g.foe.floor}話` : ""}` : "倒しきれなかった"} />
            {(!win || g.foe.floor || g.foe.boss || g.foe.raid) && (
              <p>
                {g.foe.floor
                  ? `次に挑むときは、第${g.foe.floor}話の最初から。${WEAK[g.foe.id].name}が弱点。`
                  : g.foe.boss
                    ? g.out >= LAMPS ? "時間切れが3回で負け。知らない語は、早めにめくって「まだ」にしよう。" : "武器の強化や宝物で、もっと強くなってから挑もう。"
                    : g.foe.raid
                      ? "今週のあいだは、傷が残ります。毎日の1戦目は攻撃2倍です。"
                      : "傷はそのまま残るので、次は続きから戦えます。"}
              </p>
            )}
          </>
        )}
        {g.notes.map((x) => (
          <p key={x} className="hy-promo">{x}</p>
        ))}
        {g.freed.length > 0 && <p className="hy-promo">{g.freed.map((x) => x.word).join("・")}が成仏した</p>}
        {g.found && <p className="hy-promo">相棒の技「{g.found}」を見つけた（霊玉+{DUO_GEM}）</p>}
        {g.quests.map((q) => (
          <p key={q} className="hy-hanko">
            依頼「{q}」
            <b className="hy-brush">済</b>
          </p>
        ))}
        {free && <p className="hy-promo">今日のおみくじが1回無料で引けます</p>}
        <dl className="hy-stats">
          <div>
            <dt>覚えた</dt>
            <dd>{g.got.length}語</dd>
          </div>
          <div>
            <dt>最大</dt>
            <dd>{g.best}連</dd>
          </div>
          <div>
            <dt>霊玉</dt>
            <GemCount n={g.gems} sealed={sealed.length} />
          </div>
        </dl>
        {missed.length > 0 && <MissWords words={missed} back={new Set(g.phase === 2 ? g.got.map((x) => x.n) : [])} />}
        {r.i > rank0 && <p className="hy-promo hy-rankup">{r.name}に昇進した</p>}
        <RankBar progress={progress} />
        <div className="hy-ends">
        <button className="hy-link" onClick={onClose}>
          おわる
        </button>
        <button className="hy-big" onClick={dare ? (dare.back ? onClose : onAgain) : kind === "ghost" || kind === "asa" || (kind === "recall" && more === 0) || (kind === "tower" && tower >= TOWER_TOP) ? onClose : onAgain}>
          {dare ? dare.go : kind === "ghost" ? "挑戦にもどる" : kind === "asa" ? "朝の5語は終わり" : kind === "recall" ? (more > 0 ? `忘れかけの残り${more}語と戦う` : "今日の忘れかけは終わり") : kind === "tower" ? (tower >= TOWER_TOP ? "百物語を語り終えた" : `第${g.foe.floor ?? TOWER_TOP}話に挑む`) : boss || g.foe.raid ? "もう一度挑む" : win ? "次の戦いへ" : "もう一度追う"}
        </button>
        </div>
      </div>
    </div>
  );
}

/** 挑戦が終わったときの言葉。back＝次へのボタンで、前の画面にもどる */
function dareEnd(g: G, kind: DareKind, win: boolean, auto: boolean): { title: string; text: string; go: string; back: boolean } {
  const left = `相手の体力は残り ${g.hp}/${g.foe.max}。${auto ? "" : "挑む前に「おすすめ」の装備に変えると、戦いやすくなります。"}`;
  // 「巣の主・九尾の狐」は長くて画面からはみ出すので、短くする
  const who = g.foe.name.split("・")[0];
  switch (kind) {
    case "kaguya":
      return win ? { title: "難題を越えた", text: "", go: "次の難題へ", back: false } : { title: "難題は越えられず", text: `${g.foe.rule === "three" && g.miss >= 3 ? "「まだ」が3回出ました。" : ""}${left}何度でも挑めます。`, go: "もう一度挑む", back: false };
    case "arashi":
      return win ? { title: "嵐を越えた", text: "", go: "旅にもどる", back: true } : { title: "嵐に押しもどされた", text: `${left}何度でも挑めます。`, go: "もう一度挑む", back: false };
    case "su":
      return win ? { title: `${who}を退治した`, text: "", go: "巣にもどる", back: true } : { title: `${who}に敗れた`, text: `灯が1つ消えました。${left}`, go: "巣にもどる", back: true };
    case "ada":
      return win ? { title: "仇を討ち果たした", text: "", go: "挑戦にもどる", back: true } : { title: `${g.right}語を討った`, text: `残りは${g.hp}語。討った語は、もう出てきません。`, go: "残りの仇と戦う", back: false };
    default:
      return win ? { title: "意味を総取りした", text: "", go: "次の5語に挑む", back: false } : { title: "総取りならず", text: `言い当てたのは、5語のうち${g.foe.max - g.hp}語。`, go: "もう一度挑む", back: false };
  }
}

/** 残しておいた様子から、続きの G を作る */
function resumed(k: Keep0, foe: Foe, js: JutsuId[]): Partial<G> {
  const { deck, got, lost, freed, hand: _h, gear: _g, fu: _fu, streak: _s, rank: _r, foe: old, hp: _p, ...rest } = k;
  // 相手が変わっていたら、しかけと「今の相手に当てた数」は最初から
  const same = old.id === foe.id && old.max === foe.max;
  return { ...rest, deck: wordsOf(deck), got: wordsOf(got), lost: wordsOf(lost), freed: wordsOf(freed), foe, hp: foe.hp, sp: { ...spellOf(js), ...(foe.then ? { bite: GOLD.turns } : {}), ...(same ? rest.sp : {}) }, ...(same ? {} : { broke: false, asked: false, hits: 0 }) };
}

/** 妖怪の顔のあたりの高さ（都の絵と同じ計り方） */
const AT_BOSS = `calc(${BOSS_Y} * min(100cqw / 390, 100cqh / 800))`;
/** 例文の戦いの攻撃の倍率 */
const EX_BOOST = 1.2;
/** 今の相手か次の相手が、狐の問い・なりすましをしてくるか */
const asksOf = (kit: Parameters<typeof jutsuOn>[0], { foe, coming }: Pick<G, "foe" | "coming">) =>
  [coming ?? foe, foe].some((f) => (f.id === "kitsune" && !f.then && !f.unit) || jutsuOn(kit, f.js).includes("narisumashi"));
/** つむじ風がふく札か（天狗のとき、3語に1語） */
const windy = (c: G) => c.foe.id === "tengu" && !c.foe.unit && c.phase === 1 && c.i % 3 === 2;
/** 装備をえらぶときの、相手の種類（苦手・怨霊・例文の戦いは、いつもの妖怪） */
const foeKind = (kind: BattleKind): FoeKind => (kind === "tower" || kind === "raid" || kind in BOSSES || isDare(kind) ? (kind as FoeKind) : "");
/** 連の勢い：5連・10連・15連で1段ずつ派手になる */
const heatOf = (combo: number) => (combo >= 15 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0);
/** 出している奥義の効き目を、短く */
const artNote = (a: Ougi) => {
  if (a.crit > 1) return `次の会心${a.crit}倍`;
  return a.left >= TO_END ? `ずっと${a.mul}倍` : `${a.sure ? "会心" : `${a.mul}倍`}　あと${a.left}回`;
};
/** 武器と宝物の強みを計算するための、今の様子（今回を入れた数） */
const edgeAt = (c: G, w: Word, p: WordProgress | undefined, combo: number, fast: boolean, typed: boolean, { em, streak }: { em: Map<number, number>; streak: number }): EdgeAt => ({
  combo, fast, typed, streak, host: em.get(w.n) ?? 0, duo: c.duo, right: c.right + 1, hits: c.hits + 1, hp: c.hp / c.foe.max, back: c.phase === 2, large: !!(c.foe.boss || c.foe.raid || c.foe.floor), weak: isWeak(p), known: isKnown(p),
  slain: c.slain.length, crits: c.crits, lastCrit: c.lastCrit, clean: c.phase === 1 && c.lost.length === 0, means: w.means.length, missed: (p?.wrong_count ?? 0) > 0, idx: c.i, rest: c.deck.length - 1 - c.i,
  spells: c.foe.js.length, vital: c.foe.js.includes("kyusho"), fired: c.fired,
});
/** 今のしかけの様子の印 */
function trickNote(g: G, typed: boolean): Badge | null {
  if (g.foe.unit) return null;
  const id = g.foe.id;
  switch (id) {
    case "kitsune":
      return g.broke ? { icon: id, name: "見破った", big: "×1.5", text: "化けているのを見破ったので、攻撃が1.5倍", tone: "good" } : null;
    case "nekomata":
      return g.combo >= 3 ? { icon: id, name: "とらえた", big: "×1.3", text: "3連したので、姿をとらえて攻撃が1.3倍", tone: "good" } : { icon: id, name: "闇", dots: [g.combo, 3], text: `闇にひそんで、攻撃が8割。あと${3 - g.combo}連で1.3倍`, tone: "bad" };
    case "oni":
      return { icon: id, name: "かたい皮", text: "ふつうの攻撃は9割。会心は1.4倍きく", tone: "off" };
    case "tsuchigumo":
      return g.broke ? { icon: id, name: "断った", big: "×1.3", text: "糸を断ったので、攻撃が1.3倍", tone: "good" } : { icon: id, name: "糸", dots: [Math.min(2, g.combo), 3], text: `糸がからんで、攻撃が7割。あと${Math.max(1, 3 - g.combo)}連で断って1.3倍`, tone: "bad" };
    case "tengu":
      return windy(g) ? { icon: id, name: "急げ", big: "×1.5", text: typed ? "つむじ風。時間のうちに答えれば1.5倍" : `つむじ風。${WIND.sec}秒でめくれば1.5倍`, tone: "good" } : null;
    default:
      return g.foe.armor && g.hp <= g.foe.max / 2 ? { icon: "honki", name: "本気", text: "本気になった。会心だけがきく", tone: "bad" } : null;
  }
}

/** 妖術のうち、次の1枚に関わるものの印 */
function jutsuNotes(k: Parameters<typeof readyFor>[0], js: JutsuId[], g: G & { typed: boolean }, w: Word | undefined, hideCount: boolean): Badge[] {
  // 護身剣があれば、攻撃は下がらない
  const shield = k.ids.includes("goshin");
  const out: Badge[] = [];
  const add = (icon: Badge["icon"], name: string, text: string, more: Partial<Badge> = {}) => void out.push({ icon, name, text, tone: "bad", ...more });
  if (g.foe.rule === "notr") add("notr", "宝物なし", "宝物の力は使えない");
  if (g.foe.rule === "three") add("three", "まだ", `「まだ」が3回で負け（いま${g.miss}回）`, { dots: [g.miss, 3] });
  if (g.foe.rule === "fast" && w) {
    const sec = g.typed ? FAST.type * saysOf(w).length : FAST.card;
    add("toki", "急げ", g.typed ? (hideCount ? `意味1つにつき${FAST.type}秒以内に、全部言えば当たる` : `${sec}秒以内に全部言えば当たる`) : `${sec}秒以内にめくれば当たる`, g.typed && hideCount ? {} : { big: `${sec}秒` });
  }
  if (g.foe.rule === "combo") add("ren", g.combo >= 2 ? "当たる" : "連で当たる", g.combo >= 2 ? "3連になるので当たる" : `あと${2 - g.combo}連で当たるようになる`, g.combo >= 2 ? { tone: "good" } : { dots: [g.combo, 2] });
  if (g.foe.then) add("nigeru", "逃げる", `あと${g.sp.bite}枚で逃げる`, { big: `${g.sp.bite}枚` });
  if (g.sp.lens !== 1 && !(g.sp.lens < 1 && shield)) add("me", g.sp.lens > 1 ? "見抜いた" : "化かされた", g.sp.lens > 1 ? `見抜いたので、次の攻撃が${g.sp.lens}倍` : "化かされたので、次の攻撃が半分", { big: g.sp.lens > 1 ? `×${g.sp.lens}` : "半分", tone: g.sp.lens > 1 ? "good" : "bad" });
  if (g.sp.curse > 0 && !shield) add("noroi", "呪い", `攻撃が半分になる。あと${g.sp.curse}回`, { big: "半分", dots: [g.sp.curse, 2] });
  for (const id of js) {
    if (id === "kekkai" && g.sp.ward > 0) add(id, "結界", `攻撃をはね返す。あと${g.sp.ward}回`, { dots: [g.sp.ward, 2] });
    if (id === "mikiri") add(id, "見切り", "1回の攻撃で減るのは、体力の3分の1まで");
    if (id === "saisei") add(id, "再生", "倒しきれないと、少し回復する");
    if (id === "bunshin" && !shield && g.hits % 2 === 1) add(id, "分身", "会心でないと、攻撃が3割になる");
    if (id === "teshita" && g.sp.imps > 0) add(id, "手下", `手下を倒すまで、本体に当たらない。あと${g.sp.imps}体`, { dots: [g.sp.imps, 2] });
    if (id === "henshin" && !turned(js, g.hp, g.foe.max)) add(id, "変身", "体力が半分になると、姿が変わる");
    if (id === "hitokuchi") add(id, "鬼の一口", `あと${g.sp.bite}枚のうちに倒さないと、連を食われる`, { big: `${g.sp.bite}枚` });
    if (id === "oowaza") add(id, "大技", `あと${g.sp.blow}枚で大技がくる。会心か奥義で止められる`, { big: `${g.sp.blow}枚` });
    if (id === "ikiryo" && w && g.sp.ghost > 0) {
      if (g.sp.ghost === w.n) add(id, "生霊の語", "生霊が憑いた語。正解すると離れて、攻撃が2倍", { big: "×2", tone: "good" });
      else if (!readyFor(k, js, "ikiryo")) add(id, "生霊", `「${BYNUM.get(g.sp.ghost)?.word}」に正解するまで、攻撃が4割`);
    }
    if (id === "fuin" && g.combo < 2) add(id, "武器封じ", `武器の強みが効かない。あと${3 - g.combo}連`, { dots: [g.combo, 3] });
    if (id === "kakushi" && g.hits < 2) add(id, "弱点隠し", `弱点が効かない。あと${2 - g.hits}回当てる`, { dots: [g.hits, 2] });
    if (id === "kyusho" && hideCount) add(id, "急所", "意味が3つ以上ある語なら、攻撃が2倍", { tone: "off" });
    else if (id === "kyusho" && w && w.means.length >= 3) add(id, "急所", "意味が3つ以上ある語なので、攻撃が2倍", { big: "×2", tone: "good" });
  }
  return out;
}

/** 九尾の狐の問い。その意味の語を4つから選ぶ */
function RiddleBox({ r, onPick }: { r: Riddle & { pick: number }; onPick: (k: number) => void }) {
  const over = r.pick >= 0;
  return (
    <div className="hy-riddle" role="group" aria-label="狐の問い">
      <p>{over ? (r.pick === r.ok ? "見破った。攻撃が1.5倍" : `化かされた。答えは「${r.words[r.ok].word}」`) : "狐が化けて、問うてきた"}</p>
      <h2>「{r.mean}」はどれ？</h2>
      <div>
        {r.words.map((w, k) => (
          <Keep key={w.n} className={`font-word ${over && k === r.ok ? "hy-right-one" : over && k === r.pick ? "hy-wrong-one" : ""}`} onTap={() => onPick(k)} disabled={over}>
            {w.word}
          </Keep>
        ))}
      </div>
    </div>
  );
}

/** なりすましの問い。覚えた語の意味が、本物か偽物か */
function FakeBox({ r, onPick }: { r: Fake & { pick: number }; onPick: (k: number) => void }) {
  const over = r.pick >= 0;
  return (
    <div className="hy-riddle" role="group" aria-label="なりすましの問い">
      <p>{over ? `${r.pick === r.ok ? "見抜いた。次の攻撃が2倍" : "化かされた。次の攻撃が半分"}。${r.ok ? `「${r.word.word}」は「${r.truth}」` : "意味は本物"}` : "この意味は、本物か、偽物か"}</p>
      <h2>
        <span className="font-word">{r.word.word}</span>＝「{r.mean}」
      </h2>
      <div>
        {["本物", "偽物"].map((t, k) => (
          <Keep key={t} className={over && k === r.ok ? "hy-right-one" : over && k === r.pick ? "hy-wrong-one" : ""} onTap={() => onPick(k)} disabled={over}>
            {t}
          </Keep>
        ))}
      </div>
    </div>
  );
}

function Marked({ text }: { text: string }) {
  return <>{text.split(/〈(.*?)〉/).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;
}

/** お札の形のカード。めくると大きく広がる。左へ払う＝覚えた、右へ払う＝まだ */
function Card({ w, ex, flipped, cardRef, flip, judge, flipAt }: { w: Word; ex: boolean; flipped: boolean; cardRef: React.RefObject<HTMLDivElement | null>; flip: () => void; judge: (ok: boolean) => void; flipAt: React.RefObject<number> }) {
  const [{ showTips }] = useSettings();
  const from = useRef<{ x: number; y: number; axis: "" | "x" | "y" } | null>(null);
  const tip = showTips ? TIPS.get(w.n) : undefined;
  const hint = homographHint(w);
  const exs = useMemo(() => w.exs ?? (w.ex ? [w.ex] : []), [w]);
  const n = [...w.word].length;
  // 例文の戦いでは、表に例文を出す。用法ごとに例文があるときは、開くたびにどれか1つ
  const [pick] = useState(() => (exs.length ? Math.floor(Math.random() * exs.length) : 0));
  const line = ex ? exs[pick] : undefined;
  const rest = () => {
    const e = cardRef.current;
    if (!e) return;
    e.style.transition = "";
    e.style.transform = "";
  };
  return (
    <div
      ref={cardRef}
      className={`hy-card ${flipped ? "hy-f" : ""} ${line ? "hy-exq" : ""}`}
      onPointerDown={(v) => {
        from.current = { x: v.clientX, y: v.clientY, axis: "" };
      }}
      onPointerMove={(v) => {
        const f = from.current;
        const e = cardRef.current;
        if (!f || !e) return;
        const dx = v.clientX - f.x;
        const dy = v.clientY - f.y;
        if (!f.axis && Math.hypot(dx, dy) > 8) {
          f.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
          if (f.axis === "x") e.setPointerCapture(v.pointerId);
        }
        if (f.axis === "x") {
          e.style.transition = "none";
          e.style.transform = `translateX(${dx}px) rotate(${dx / 24}deg)`;
        }
      }}
      onPointerCancel={() => {
        from.current = null;
        rest();
      }}
      onPointerUp={(v) => {
        const f = from.current;
        from.current = null;
        if (!f) return;
        const dx = v.clientX - f.x;
        if (f.axis === "x" && Math.abs(dx) > 70) {
          // めくった直後の、勢いあまった払いは数えない
          if (flipped && Date.now() - flipAt.current > 350) return judge(dx < 0);
          rest();
          return flip();
        }
        rest();
        if (!f.axis && !flipped) flip();
      }}
    >
      <div className="hy-in">
        <div className="hy-face hy-front" aria-hidden={flipped}>
          {line ? (
            <div className="hy-line-q">
              <p className="font-word">
                <Marked text={line.text} />
              </p>
              <h2>
                「<b className="font-word">{w.word}</b>」の意味は？
              </h2>
            </div>
          ) : (
            <b className="font-word" style={{ fontSize: `clamp(24px, min(${(76 / n).toFixed(1)}cqh, 26cqw), 66px)` }}>
              {w.word}
            </b>
          )}
          <small>
            {askTag(w)}
            {hint && `　${hint}`}
            {!line && <FormHints w={w} className="block" />}
          </small>
        </div>
        <div className="hy-face hy-rear" aria-hidden={!flipped}>
          <h2 className="font-word">
            {w.word}
            <small>
              {w.kanji && `${w.kanji}　`}
              {w.pos}
            </small>
          </h2>
          {w.yomi && (
            <p className="hy-yomi">
              読み　<b>{w.yomi}</b>
              {w.kana && w.kana !== w.yomi && `（${w.kana}）`}
              {w.alt && `　ほかに ${w.alt.join("／")}`}
            </p>
          )}
          <ol>
            {w.means.map((m, k) => (
              <li key={k}>
                <span>{w.means.length > 1 ? CIRC[k] : "・"}</span>
                <span>
                  <MeanText m={m} />
                </span>
              </li>
            ))}
          </ol>
          {exs.map((e, k) => (
            <div key={k} className={`hy-ex ${line && k === pick ? "hy-this" : ""}`}>
              <p className="font-word">
                {w.exs && <span className="hy-exno">{CIRC[k]}</span>}
                <Marked text={e.text} />
              </p>
              {e.kudashi && <p>{e.kudashi}</p>}
              {e.yaku && <p className="hy-yaku">{e.yaku}</p>}
            </div>
          ))}
          {tip && (
            <div className="hy-tip">
              <p className={tip.means.length ? "hy-core" : undefined}>{tip.core}</p>
              {tip.means.map((m, k) => (
                <p key={k} className="hy-tipm">
                  <span>{CIRC[k]}</span>
                  {m}
                </p>
              ))}
              {tip.note && <p className="hy-yaku">＋ {tip.note}</p>}
            </div>
          )}
          {w.note && <p className="hy-tip">{w.note}</p>}
        </div>
      </div>
    </div>
  );
}
