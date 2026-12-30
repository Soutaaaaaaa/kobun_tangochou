"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AWAKE, DUO_GEM, artSure, GEM, KI, KOTODAMA, OTAKE, SWORDS, TO_END, WEAK, advise, askMean, askMeans, awake, comboFrom, duoNow, edgeOf, foeMul, freeDraw, gearOf, hitOtake, hornsFor, hornsOf, isWeakTo, kiAfter, kiFrom, kitFor, learnedTotal, makeFake, missCombo, otakeNow, ougiOf, pierce, putOn, rankOf, sameGear, strike, styleOf, swordCap, swordSec, tally, targetOf, typable, updateHyakki, useHyakki,
  type EdgeAt, type Ougi, type QuestId,
} from "@/lib/hyakki";
import { alike } from "@/lib/answer-match";
import { distractors } from "@/lib/distractors";
import { isKnown, isWeak, type ProgressMap } from "@/lib/progress";
import { buzz, useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { agedByProgress } from "@/lib/weight";
import { gameBook, headwords, shuffle, type BookId, type Word } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import { useWarmAuto } from "./Arms";
import { makeFx, type Fx } from "./fx";
import { Onmyoji, type Act } from "./Onmyoji";
import { HornMark, RankBar, calm } from "./parts";
import { BOSS_Y, Scene, sceneScale, type Pose } from "./Scene";
import { GemCount, NextFoe, Ofuda } from "./Spoils";
import TypePanel from "./TypePanel";
import { useFuse } from "./useFuse";
import { useKeyFit } from "./useKeyFit";

/**
 * 大嶽丸との戦い。ほかの戦いとちがって、札はめくらない。
 * 三本の宝剣が順に斬りかかってくるので、剣が届く前に答えて受け返す。間に合わないと、身代わりが1枚斬られる。
 * 三本をしのぐと、折った剣の数だけ強くなる「とどめ」を放てる。輪に合わせて押すか、言霊（語の意味をタイプ）で放つ。傷は倒すまで残る
 */
const TURNS = SWORDS.length * OTAKE.cuts;
type Q = { sword: number; w: Word; head: string; font: boolean; opts: string[]; ok: number; truth: string };
/** 出す語：もう答えたことのある語（まちがえた語が出やすい）から。足りない分だけ、はじめての語 */
function handFor(book: BookId, progress: ProgressMap): Word[] {
  const all = headwords(book).filter((w) => w.means.length > 0);
  const seen = agedByProgress(all.filter((w) => progress.has(w.n)), progress).slice(0, TURNS + 5);
  return [...shuffle(seen), ...shuffle(all.filter((w) => !progress.has(w.n))).slice(0, Math.max(0, TURNS + 5 - seen.length))];
}
/** 剣ごとの問い。作れない語なら null */
function ask(sword: number, w: Word): Q | null {
  const mean = askMean(w);
  if (!mean) return null;
  if (sword === 0) {
    const others = distractors(w, "w2m", 9).flatMap((x) => askMean(x) ?? []).filter((m) => !alike(m, w.means));
    const opts = shuffle([...new Set([mean, ...others])].slice(0, 4));
    return opts.length < 3 ? null : { sword, w, head: w.word, font: true, opts, ok: opts.indexOf(mean), truth: mean };
  }
  const others = distractors(w, "m2w", 7).filter((x) => !alike(mean, x.means)).slice(0, 3);
  if (others.length < 2) return null;
  const words = shuffle([w, ...others]);
  if (sword === 1) return { sword, w, head: `「${mean}」`, font: false, opts: words.map((x) => x.word), ok: words.indexOf(w), truth: mean };
  const f = makeFake({ mean, words, ok: words.indexOf(w) });
  return { sword, w, head: `${w.word}＝「${f.mean}」`, font: false, opts: ["本物", "幻"], ok: f.ok, truth: f.truth };
}

/** call＝次の剣の名乗り、ask＝答えるとき、res＝結果、last＝とどめをえらぶ、type＝言霊のとどめ、end＝終わりの画面 */
type Step = "call" | "ask" | "res" | "last" | "type" | "end";
type G = {
  i: number; step: Step; q: Q | null; pick: number;
  hp: number; lives: number; parry: number[];
  combo: number; best: number; saved: number; guard: number; right: number; crits: number; lastCrit: boolean; ki: number; art: Ougi | null; fired: boolean; duo: boolean;
  gems: number; won: boolean; got: number; miss: { w: Word; mean: string }[]; notes: string[]; quests: string[];
  /** 言霊：出す語・言えた数・言えなかった語 */
  spell: Word[]; said: number; slip: Word | null;
  pose: Pose; k: number; say: string; dmg: { n: number; big: boolean } | null;
};

export default function Otake(p: { onAgain: () => void; onClose: () => void }) {
  const { progress, loading, days } = useProgress();
  const [{ currentBook: picked }] = useSettings();
  const currentBook = gameBook(picked);
  const { s } = useHyakki();
  const hand = useRef<Word[] | null>(null);
  if (!loading && !hand.current) hand.current = handFor(currentBook, progress);
  if (!hand.current) return <p className="hy-wait">読み込み中</p>;
  if (!otakeNow(s).open || hand.current.length === 0)
    return (
      <div className="hy-wait">
        <p>{hand.current.length === 0 ? "戦う単語がありません" : `妖怪を${OTAKE.from}体倒すと現れます`}</p>
        <button className="hy-big" onClick={p.onClose}>
          戻る
        </button>
      </div>
    );
  return <Duel hand={hand.current} streak={days ? computeStreak(days).current : 0} {...p} />;
}

function Duel({ hand, streak, onAgain, onClose }: { hand: Word[]; streak: number; onAgain: () => void; onClose: () => void }) {
  const { progress, record } = useProgress();
  const { s } = useHyakki();
  // 相手と装備は、始めたときのものを最後まで使う
  const [start] = useState(() => {
    const st = styleOf(false, false, streak);
    const aim = targetOf(s, "otake", dayKey());
    const gear = s.auto ? advise(s, aim, st, ["max"])[0].gear : gearOf(s);
    return { ...kitFor(s, gear, aim), gear, foe: otakeNow(s), ougi: ougiOf(gear.eq, awake(s, gear.eq)), sharp: isWeakTo(gear, "otake"), rank: rankOf(learnedTotal(progress)).i };
  });
  const { weapon, foe } = start;
  useEffect(() => {
    if (s.auto && !sameGear(s, start.gear)) putOn(start.gear, 1);
    // 始めたときに1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [g, setG] = useState<G>(() => ({
    i: 0, step: "call", q: null, pick: -1, hp: foe.hp, lives: OTAKE.lives, parry: SWORDS.map(() => 0),
    combo: 0, best: 0, saved: 0, guard: weapon.guard, right: 0, crits: 0, lastCrit: false, ki: kiFrom(start.up), art: null, fired: false, duo: false,
    gems: 0, won: false, got: 0, miss: [], notes: [], quests: [], spell: [], said: 0, slip: null, pose: "", k: 0, say: "", dmg: null,
  }));
  const ref = useRef(g);
  const put = useCallback((p: Partial<G>) => {
    ref.current = { ...ref.current, ...p };
    setG(ref.current);
  }, []);
  const [me, setMe] = useState<{ act: Act; k: number }>({ act: "", k: 0 });
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Fx | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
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

  // 問いを作るのは時間がかかるので、出すより前に1つずつ作っておく
  const qs = useRef<Q[]>([]);
  const from = useRef(0);
  const make = useCallback(() => {
    const sword = Math.floor(qs.current.length / OTAKE.cuts);
    for (let n = 0; n < hand.length; n++) {
      const q = ask(sword, hand[from.current++ % hand.length]);
      if (q) return void qs.current.push(q);
    }
  }, [hand]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      if (qs.current.length >= TURNS) return;
      make();
      t = setTimeout(go, 90);
    };
    t = setTimeout(go, 250);
    return () => clearTimeout(t);
  }, [make]);

  const place = () => {
    const w = root.current?.clientWidth ?? 390;
    const k = sceneScale(w, root.current?.closest(".hy")?.clientHeight ?? 800);
    return { x: w / 2, y: BOSS_Y * k, k };
  };
  const finish = useCallback(() => {
    const day = dayKey();
    let first = 0;
    updateHyakki((x) => {
      first = start.gem + (x.day === day ? 0 : GEM.day);
      return { day, got: x.got + first };
    });
    const c = ref.current;
    put({ step: "end", gems: c.gems + first, say: "", dmg: null, pose: c.won ? "gone" : "", k: c.k + 1 });
    if (c.won) {
      buzz([40, 60, 120]);
      const p = place();
      for (let n = 0; n < 4; n++) later(() => fx.current?.burst(p.x + (Math.random() - 0.5) * 140, p.y + (Math.random() - 0.5) * 120, 50, ["#fff", "#9fb4ff", "#ffcfae", weapon.color], 8), n * 230);
    }
  }, [later, put, start.gem, weapon.color]);

  /** 次の問いか、次の剣か、とどめか */
  const next = useCallback(
    (i: number) => {
      const c = ref.current;
      if (c.won || c.lives <= 0) return finish();
      if (i >= TURNS) {
        // 言霊の語は、この戦いでまだ出ていない語から先に。意味が多すぎる語は出さない
        const used = new Set(qs.current.map((q) => q.w.n));
        const can = hand.filter((w) => typable(w) && w.means.length <= 3);
        const spell = [...can.filter((w) => !used.has(w.n)), ...can.filter((w) => used.has(w.n))].slice(0, KOTODAMA.length - 1);
        return put({ i, step: "last", spell, say: "", dmg: null });
      }
      const open = () => {
        if (!qs.current[i]) make();
        const q = qs.current[i];
        if (!q) return finish();
        put({ i, step: "ask", q, pick: -1, say: "", dmg: null });
      };
      if (i % OTAKE.cuts) return open();
      put({ i, step: "call", q: null, say: "", dmg: null });
      later(open, i ? 1700 : 2300);
    },
    [finish, hand, later, make, put],
  );
  useEffect(() => {
    // 開発中に2回呼ばれても、名乗りは1回だけにする
    const t = setTimeout(() => next(0), 0);
    return () => clearTimeout(t);
  }, [next]);

  /** 1回の攻撃を計算して、記録する。w がなければ、とどめ（mul＝とどめの倍率） */
  const attack = useCallback(
    (w: Word | null, quick: boolean, more: number, typed = false) => {
      const c = ref.current;
      const p = w ? progress.get(w.n) : undefined;
      let { ki, art, fired, guard, combo } = c;
      let name = "";
      // 気が満ちていれば、受け返すときに奥義が出る
      if (ki >= KI && !art) {
        fired = true;
        art = start.ougi;
        name = art.name;
        ki = kiAfter(start);
        combo += art.now?.combo ?? 0;
        guard += art.now?.guard ?? 0;
      }
      combo = comboFrom(start, combo, c.saved) + 1;
      const at: EdgeAt = {
        combo, fast: quick, typed, streak, host: (w && start.em.get(w.n)) ?? 0, duo: c.duo, right: c.right + 1, hits: c.right + 1, hp: c.hp / foe.max, back: false, large: true, weak: isWeak(p), known: isKnown(p),
        slain: 0, crits: c.crits, lastCrit: c.lastCrit, clean: c.miss.length === 0, means: w?.means.length ?? 1, missed: (p?.wrong_count ?? 0) > 0, idx: w ? c.i : 99, rest: Math.max(0, TURNS - 1 - c.i), spells: 0, vital: false, fired,
      };
      const duo = duoNow(start, at);
      const hit = pierce(start, strike(weapon, start.atk, { combo, idx: at.idx, back: false, sure: !w || artSure(start, art), edge: edgeOf(start, at), mul: (big) => more * foeMul(start, { id: "otake", armor: false }, { weak: start.sharp, combo, big, broke: false, fast: quick, angry: false, art }) }), c.hp);
      // 剣が残っているうちは守られている。とどめは、守りを越えて入る
      if (w) hit.dmg = Math.min(hit.dmg, swordCap(foe.max, c.parry.filter((n) => n >= OTAKE.need).length));
      const hp = Math.max(0, c.hp - hit.dmg);
      const won = hp === 0;
      let gain = 0;
      let done: string[] = [];
      let fresh = false;
      updateHyakki((x) => {
        const day = dayKey();
        const r = hitOtake(x, foe.n, hp);
        gain = r.gain + (w ? GEM.word : 0) + (art?.gem ?? 0) + (duo?.gem ?? 0) + (hit.crit && start.ids.includes("kogarasu") ? 1 : 0);
        fresh = !!duo && !x.pl.includes(duo.id);
        if (fresh) gain += DUO_GEM;
        const add: Partial<Record<QuestId, number>> = { combo, ...(w ? { learn: 1, large: 1, ...(!isKnown(p) ? { fresh: 1 } : {}), ...(w.means.length >= 3 ? { many: 1 } : {}), ...(quick ? { fast: 1 } : {}) } : {}), ...(hit.crit ? { crit: 1 } : {}), ...(name ? { ougi: 1 } : {}), ...(start.sharp ? { weak: 1 } : {}), ...(won ? { kill: 1 } : {}) };
        const t = tally(x, day, add);
        done = t.done;
        gain += t.gain;
        return { ...r.patch, ...(fresh && duo ? { pl: [...x.pl, duo.id] } : {}), q: t.q, best: Math.max(x.best, combo), got: x.got + gain };
      });
      const left = !art ? 0 : art.left >= TO_END || (art.crit > 1 && !hit.big) ? art.left : art.left - 1;
      setMe((m) => ({ act: weapon.bow ? "shot" : "atk", k: m.k + 1 }));
      buzz(hit.big ? [20, 30, 40] : 15);
      later(() => {
        const q = place();
        fx.current?.slash(q.x, q.y, Math.max(0.6, q.k), hit.big, weapon.color, null);
        fx.current?.burst(q.x, q.y, hit.big ? 46 : 18, ["#fff", weapon.color, "#9fb4ff"]);
      }, 220);
      put({
        hp, won, combo, best: Math.max(c.best, combo), saved: 0, right: c.right + 1, got: c.got + (w ? 1 : 0), crits: c.crits + (hit.crit ? 1 : 0), lastCrit: hit.crit, guard: guard + (duo?.guard ?? 0), duo: c.duo || !!duo,
        ki: Math.min(KI, ki + (start.ids.includes("futsu") ? 2 : 1) + (duo?.ki ?? 0)), art: art && left > 0 ? { ...art, left } : null, fired,
        gems: c.gems + gain, quests: [...c.quests, ...done], notes: fresh && duo ? [...c.notes, `相棒の技「${duo.name}」を見つけた（霊玉+${DUO_GEM}）`] : c.notes,
        pose: won ? "gone" : "hit", k: c.k + 1, dmg: { n: hit.dmg, big: hit.big },
        say: won ? "討ち取った" : name || (duo && !c.duo ? duo.name : hit.big && w ? "会心" : ""),
      });
      return won;
    },
    [foe, later, progress, put, start, streak, weapon],
  );

  const askAt = useRef(0);
  useEffect(() => {
    if (g.step === "ask") askAt.current = Date.now();
  }, [g.step, g.i]);
  /** k＝選んだ答え（−1は間に合わなかった） */
  const answer = useCallback(
    (k: number) => {
      const c = ref.current;
      if (c.step !== "ask" || !c.q) return;
      const { q, i } = c;
      const good = k === q.ok;
      const sec = swordSec(q.sword, foe.n, c.hp <= foe.max / 2);
      // 語と意味を選ぶ問いだけを、学習の記録に残す（2択と、時間切れは残さない）
      if (k >= 0 && q.sword < 2) record(q.w.n, good, "quiz");
      put({ step: "res", pick: k });
      if (good) {
        const parry = c.parry.map((n, j) => (j === q.sword ? n + 1 : n));
        put({ parry });
        const won = attack(q.w, Date.now() - askAt.current < (sec * 1000) / 2, 1);
        const broke = parry[q.sword] >= OTAKE.need && i % OTAKE.cuts === OTAKE.cuts - 1 && !won;
        if (broke) later(() => put({ say: `${SWORDS[q.sword].name}を折った`, dmg: null }), 850);
        return later(() => next(i + 1), won ? 1500 : broke ? 2000 : 950);
      }
      buzz([60, 40, 60]);
      const kept = c.combo > 0 && !!c.art?.keep;
      const held = !kept && c.combo > 0 && c.guard > 0;
      const combo = kept || held ? c.combo : missCombo(start, c.combo);
      put({
        lives: c.lives - 1, combo, guard: held ? c.guard - 1 : c.guard, saved: kept || held ? c.saved : Math.max(c.combo, c.saved), lastCrit: false,
        art: kept && c.art ? (c.art.left > 1 ? { ...c.art, left: c.art.left - 1 } : null) : c.art,
        miss: [...c.miss, { w: q.w, mean: q.truth }], pose: "eat", k: c.k + 1, dmg: null, say: k < 0 ? "間に合わない" : "斬られた",
      });
      setMe((m) => ({ act: "hurt", k: m.k + 1 }));
      const broke = c.parry[q.sword] >= OTAKE.need && i % OTAKE.cuts === OTAKE.cuts - 1 && c.lives > 1;
      if (broke) later(() => put({ say: `${SWORDS[q.sword].name}を折った` }), 1500);
      // 正しい答えを読む時間をとる
      later(() => next(i + 1), broke ? 2900 : 2300);
    },
    [attack, foe, later, next, put, record, start],
  );
  const angry = g.hp <= foe.max / 2;
  const sword = Math.min(SWORDS.length - 1, Math.floor(g.i / OTAKE.cuts));
  const sec = swordSec(sword, foe.n, angry);
  const fuse = useFuse(g.step === "ask", sec, `${g.i}`, () => answer(-1));

  const broken = g.parry.filter((n) => n >= OTAKE.need).length;
  const ring = useRef<HTMLElement>(null);
  const aim = useRef<HTMLElement>(null);
  const strikeLast = useCallback(() => {
    if (ref.current.step !== "last") return;
    // 縮む輪が的にどれだけ重なっているか。動きを減らす設定では、いつも同じ強さ
    const [a, b] = [ring.current?.getBoundingClientRect().width ?? 1, aim.current?.getBoundingClientRect().width ?? 1];
    const off = calm() ? 0.3 : Math.abs(a / Math.max(1, b) - 1);
    const t = off < 0.16 ? 1.5 : off < 0.5 ? 1 : 0.7;
    put({ step: "res", q: null });
    const won = attack(null, false, (1 + ref.current.parry.filter((n) => n >= OTAKE.need).length) * t);
    if (!won) put({ say: t > 1 ? "間合い、ぴたり" : t < 1 ? "浅い" : "とどめ" });
    later(finish, 1700);
  }, [attack, finish, later, put]);

  /** 言霊を放つ：言えた語の数だけ強い */
  const cast = useCallback(
    (said: number) => {
      const power = KOTODAMA[said];
      put({ step: "res", q: null, slip: null });
      const won = attack(null, false, (1 + ref.current.parry.filter((n) => n >= OTAKE.need).length) * power, true);
      if (!won) put({ say: said ? `言霊${["", "一", "二", "三"][said]}連` : "浅い" });
      later(finish, 1700);
    },
    [attack, finish, later, put],
  );
  const spoke = useCallback(() => {
    const c = ref.current;
    const w = c.spell[c.said];
    if (c.step !== "type" || c.slip || !w) return;
    record(w.n, true, "quiz");
    buzz([15, 30, 25]);
    const said = c.said + 1;
    const q = place();
    fx.current?.burst(q.x, q.y, 26, ["#fff", weapon.color, "#ffd63a"]);
    put({ said, pose: "hit", k: c.k + 1 });
    // 最後の語のあとは、キーボードが閉じてから放つ
    if (said >= c.spell.length) {
      put({ step: "res", q: null });
      later(() => cast(said), 420);
    }
  }, [cast, later, put, record, weapon.color]);
  /** 言えなかった：答えを見せてから、そこまでの分を放つ。時間切れは、学習の記録に残さない */
  const stuck = useCallback(
    (late?: boolean) => {
      const c = ref.current;
      const w = c.spell[c.said];
      if (c.step !== "type" || c.slip || !w) return;
      if (!late) record(w.n, false, "quiz");
      put({ slip: w, miss: [...c.miss, { w, mean: askMeans(w).join("／") }] });
      later(() => cast(c.said), 2400);
    },
    [cast, later, put, record],
  );
  const paper = useRef<HTMLDivElement>(null);
  const typing = g.step === "type" && !g.slip;
  // 閉じたあとの合わせ直しまで届くように、とどめに入ってから終わりまで見ておく
  useKeyFit(root, g.i >= TURNS);

  // キーボードでも答えられるように（1〜4、とどめは Enter かスペース）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const c = ref.current;
      if (c.step === "ask" && c.q && /^[1-4]$/.test(e.key) && +e.key <= c.q.opts.length) answer(+e.key - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [answer]);

  const { q } = g;
  const over = g.step === "res";
  return (
    <div ref={root} className="hy-fight od-fight">
      <Scene place="yama" yokai="otake" pose={g.pose} poseKey={g.k} rage={g.step !== "end" && angry} />
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      {me.act === "hurt" && g.step !== "end" && <i key={me.k} className="hy-ouch" aria-hidden="true" />}
      {g.step === "end" ? (
        <End g={g} n={foe.n} max={foe.max} rank0={start.rank} onAgain={onAgain} onClose={onClose} />
      ) : (
        <>
          <div className="od-swords" aria-hidden="true">
            {SWORDS.map((_, k) => {
              const past = k < sword || (k === sword && g.i >= TURNS);
              const now = k === sword && !past && g.step !== "call";
              const way = past ? (g.parry[k] >= OTAKE.need ? "od-broken" : "od-gone") : now && g.step === "ask" ? "od-fall" : now && over ? (g.pick === q?.ok ? "od-back" : "od-cut") : k === sword && g.step === "call" ? "od-draw" : "";
              return (
                <span key={`${k}${way}${now ? `${g.i}-${fuse}` : ""}`} className={`od-sword od-s${k} ${way}`} style={way === "od-fall" ? { animationDuration: `${sec}s` } : undefined}>
                  <SwordArt k={k} />
                </span>
              );
            })}
          </div>
          {g.dmg && (
            <b key={g.k} className={`hy-dmg ${g.dmg.big ? "hy-dmg-big" : ""}`} aria-hidden="true">
              {g.dmg.n}
            </b>
          )}
          <div className="hy-say hy-brush" role="status" style={g.say.length > 5 ? { fontSize: `${Math.floor(88 / g.say.length)}cqw` } : undefined}>
            {g.say && <span key={`${g.k}${g.say}`}>{g.say}</span>}
          </div>
          <div className="hy-ui">
            <div className="hy-row">
              <button className="hy-x" onClick={onClose} aria-label="やめる（傷は残る）">
                ×
              </button>
              <div className="hy-meter hy-hp" role="img" aria-label={`大嶽丸の体力 ${g.hp}/${foe.max}`}>
                <i className="hy-trail" style={{ transform: `scaleX(${g.hp / foe.max})` }} />
                <i style={{ transform: `scaleX(${g.hp / foe.max})` }} />
              </div>
            </div>
            <div className="hy-row hy-sublin">
              <span>
                大嶽丸　<b className="hy-left">{g.hp}/{foe.max}</b>
              </span>
              <span className="od-lives" role="img" aria-label={`身代わり 残り${g.lives}枚`}>
                {Array.from({ length: OTAKE.lives }, (_, k) => (
                  <svg key={k} className={k < g.lives ? "" : "od-off"} viewBox="0 0 24 28">
                    <path d="M12 1A5 5 0 0 1 15 10H23V17H17L19 27H5L7 17H1V10H9A5 5 0 0 1 12 1Z" />
                  </svg>
                ))}
              </span>
            </div>
            <ol className="od-steps">
              {SWORDS.map((x, k) => (
                <li key={x.name} className={k === sword && g.i < TURNS ? "od-on" : ""}>
                  <b>{x.name}</b>
                  <span role="img" aria-label={`${OTAKE.need}回のうち${Math.min(OTAKE.need, g.parry[k])}回 受け返した`}>
                    {Array.from({ length: OTAKE.need }, (_, n) => (
                      <i key={n} className={n < g.parry[k] ? "hy-lit" : ""} />
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            <div className="hy-slot">
              <Onmyoji s={s} eq={start.gear.eq} act={me.act} k={me.k} glow={Math.min(1, g.combo / 10)} aura={g.art ? weapon.color : ""} />
              {g.combo > 1 && !g.dmg && (
                <span key={g.combo} className="hy-combo hy-brush">
                  <b>{g.combo}</b>連
                </span>
              )}
              {g.step === "call" && (
                <div className="od-call" role="status">
                  <small>{["一", "二", "三"][sword]}の剣</small>
                  <h2 className="hy-brush">{SWORDS[sword].name}</h2>
                  <p>{SWORDS[sword].ask}</p>
                  <small>{g.i === 0 ? "剣が届く前に答えて、受け返せ" : `折った剣 ${broken}本`}　守り：1回に{swordCap(foe.max, broken)}まで</small>
                </div>
              )}
              {q && (g.step === "ask" || over) && (
                <div className="hy-riddle od-ask" role="group" aria-label={SWORDS[sword].ask}>
                  <div className="hy-time od-time">{!over && (calm() ? <b>{Math.round(sec)}秒</b> : <i key={`${g.i}-${fuse}`} style={{ animationDuration: `${sec}s` }} />)}</div>
                  <p>{!over ? SWORDS[sword].ask : g.pick === q.ok ? "受け返した" : q.sword === 2 ? `${q.ok ? "幻だった" : "本物だった"}。「${q.w.word}」は「${q.truth}」` : `「${q.w.word}」は「${q.truth}」`}</p>
                  <h2 className={q.font ? "font-word od-word" : ""}>{q.head}</h2>
                  <div>
                    {q.opts.map((t, k) => (
                      <button key={k} className={`${q.sword === 1 ? "font-word" : ""} ${over && k === q.ok ? "hy-right-one" : over && k === g.pick ? "hy-wrong-one" : ""}`} onClick={() => answer(k)} disabled={over}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {g.step === "last" && (
                <button className="od-last" onClick={strikeLast}>
                  <span aria-hidden="true">
                    <i ref={aim} className="od-aim" />
                    <i ref={ring} className="od-ring" />
                    <b className="hy-brush">討て</b>
                  </span>
                  <p>{broken ? `折った剣${broken}本で、とどめが${1 + broken}倍` : "とどめの一撃"}</p>
                  <small>輪が重なったときに押すと、さらに1.5倍</small>
                </button>
              )}
              {g.slip && (
                <div className="od-call" role="status">
                  <small>答えは</small>
                  <h2 className="font-word">{g.slip.word}</h2>
                  <p>{askMeans(g.slip).join("／")}</p>
                </div>
              )}
              {g.step === "type" && !g.slip && (
                <span className="od-said" role="status" aria-label={`言えた語 ${g.said}`}>
                  {g.spell.map((w, k) => (
                    <i key={w.n} className={`hy-brush ${k < g.said ? "od-lit" : ""}`}>
                      {["一", "二", "三"][k]}
                    </i>
                  ))}
                </span>
              )}
            </div>
            {(g.step === "last" || typing) && g.spell.length > 0 && (
              <TypePanel
                w={g.spell[g.said]}
                turn={`${g.said}`}
                live={typing}
                shown={false}
                once={false}
                rush={0.6}
                hush={false}
                started={g.step === "type"}
                intro={<>言霊で討つ<small>{g.spell.length}語をタイプ　最大{KOTODAMA[g.spell.length]}倍</small></>}
                paperRef={paper}
                nextRef={null}
                more={() => ref.current.said + 1 < g.spell.length}
                onStart={() => put({ step: "type" })}
                onSolve={spoke}
                onFail={stuck}
                onNext={() => false}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** 宝剣の絵（切っ先が下。40×170） */
const TINT = ["#ffd98a", "#86e6d8", "#d3b4ff"];
const SwordArt = ({ k }: { k: number }) => (
  <svg viewBox="0 0 40 170">
    <path d="M20 168L11 148V50H29V148Z" fill="#f4f6ff" stroke={TINT[k]} strokeWidth="3" strokeLinejoin="round" />
    <path d="M20 160V54" stroke={TINT[k]} strokeWidth="3" />
    <path d="M3 40H37L33 51H7Z" fill={TINT[k]} stroke="#12142e" strokeWidth="2" strokeLinejoin="round" />
    <path d="M15 16H25V40H15Z" fill="#12142e" stroke={TINT[k]} strokeWidth="2" />
    <circle cx="20" cy="9" r="6.500" fill="none" stroke={TINT[k]} strokeWidth="3.500" />
  </svg>
);

function End({ g, n, max, rank0, onAgain, onClose }: { g: G; n: number; max: number; rank0: number; onAgain: () => void; onClose: () => void }) {
  useWarmAuto("otake");
  const { s } = useHyakki();
  const { progress } = useProgress();
  const r = rankOf(learnedTotal(progress));
  const horns = hornsFor(n);
  const have = hornsOf(s);
  const broken = g.parry.filter((x) => x >= OTAKE.need).length;
  return (
    <div className={`hy-ui hy-result ${g.won ? "hy-got" : ""}`}>
      <div className="hy-sp" />
      {g.won && (
        <div className="hy-prize hy-r5">
          <i className="hy-rays" aria-hidden="true" />
          <HornMark />
          <p>覚醒の素材を手に入れた</p>
          <h2 className="hy-brush">鬼神の角 ×{horns}</h2>
          <p>
            持っている角は{have}本。最高の段の武器を、{AWAKE[1].horn}本で覚醒、さらに{AWAKE[2].horn}本で極覚醒できる
          </p>
        </div>
      )}
      {g.won && <Ofuda foes={[{ id: "otake", name: "大嶽丸", gold: false }]} />}
      <div className="hy-sp" />
      <div className="hy-foot">
        <h1 className="hy-brush hy-end">{g.won ? "大嶽丸を討ち取った" : g.lives <= 0 ? "鈴鹿山から退いた" : "大嶽丸は去った"}</h1>
        {g.won ? (
          <p>大嶽丸は、次に会うときはもっと強くなっています。</p>
        ) : (
          <>
            <NextFoe id="otake" name="大嶽丸" hp={g.hp} max={max} label={g.lives <= 0 ? "身代わりがなくなった" : `剣を${broken}本折った`} />
            <p>傷は倒すまで残ります。{WEAK.otake.name}が弱点。</p>
          </>
        )}
        {g.notes.map((x) => (
          <p key={x} className="hy-promo">{x}</p>
        ))}
        {g.quests.map((x) => (
          <p key={x} className="hy-hanko">
            依頼「{x}」
            <b className="hy-brush">済</b>
          </p>
        ))}
        {freeDraw(s, dayKey()) && <p className="hy-promo">今日のおみくじが1回無料で引けます</p>}
        <dl className="hy-stats">
          <div>
            <dt>受け返した</dt>
            <dd>{g.got}回</dd>
          </div>
          <div>
            <dt>最大</dt>
            <dd>{g.best}連</dd>
          </div>
          <div>
            <dt>霊玉</dt>
            <GemCount n={g.gems} sealed={g.won ? 1 : 0} />
          </div>
        </dl>
        {g.miss.length > 0 && (
          <ul className="od-miss" aria-label="斬られた語">
            {g.miss.map(({ w, mean }) => (
              <li key={w.n}>
                <b className="font-word">{w.word}</b>
                {mean}
              </li>
            ))}
          </ul>
        )}
        {r.i > rank0 && <p className="hy-promo hy-rankup">{r.name}に昇進した</p>}
        <RankBar progress={progress} />
        <div className="hy-ends">
        <button className="hy-link" onClick={onClose}>
          おわる
        </button>
        <button className="hy-big" onClick={onAgain}>
          もう一度挑む
        </button>
        </div>
      </div>
    </div>
  );
}
