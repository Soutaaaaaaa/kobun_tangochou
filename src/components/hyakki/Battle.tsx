"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BOSSES, BOSS_HAND, BOSS_WEAPON, GEM, HAND, STAGE_WEAPONS, TYPE_BOOST, WEAPONS, bossMax, freeDraw, learnedTotal, loadout, pickHand, rankOf, strike, updateHyakki, useHyakki, yokaiAt, type BossId, type WeaponId,
} from "@/lib/hyakki";
import { warmAnswerTables } from "@/lib/answer-match";
import { buzz, useSettings } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { TIPS } from "@/lib/tips";
import { CIRC, homographHint, isKanbunLike, type Word } from "@/lib/words";
import { MeanText } from "../Mean";
import { useProgress } from "../ProgressProvider";
import { BOSS_Y, Scene, sceneScale, type FoeId, type Pose } from "./Scene";
import { makeFx, type Fx } from "./fx";
import TypePanel from "./TypePanel";
import { ItemIcon, RankBar, calm } from "./parts";

/** 戦う相手。boss のときは、倒しきれないと体力が元に戻る。stage はふつうの妖怪の何体目か */
type Foe = { id: FoeId; name: string; max: number; hp: number; heal: number; armor: boolean; boss?: BossId; stage: number; prize: WeaponId | null };
/** stage 番目の妖怪。dmg は、もう入っている傷（1撃で倒れないように、体力は1以上残す） */
function yokaiFoe(stage: number, dmg: number): Foe {
  const b = yokaiAt(stage);
  return { id: b.id, name: b.name, max: b.max, hp: Math.max(1, b.max - dmg), heal: 0, armor: false, stage, prize: STAGE_WEAPONS[stage + 1] ?? null };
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
  got: Word[];
  lost: Word[];
  /** 今の相手と体力・倒したあとに出てくる相手・この戦いで倒した相手 */
  foe: Foe;
  hp: number;
  coming: Foe | null;
  slain: Foe[];
  gems: number;
  ended: boolean;
  pose: Pose;
  poseKey: number;
  say: { text: string; k: number } | null;
  dmg: { text: string; k: number; big: boolean } | null;
};

export default function Battle({ weakOnly, boss, onAgain, onClose }: { weakOnly: boolean; boss?: BossId; onAgain: () => void; onClose: () => void }) {
  const { progress, loading } = useProgress();
  const [{ currentBook, hyakkiType: typed }] = useSettings();
  const ready = !loading;
  // 出す語は、記録を読み終わったときに一度だけ決める（答えるたびに変わらないように）
  const hand = useRef<Word[] | null>(null);
  if (ready && !hand.current) hand.current = pickHand(currentBook, progress, weakOnly, boss ? BOSS_HAND : HAND, typed);
  if (!hand.current) return <p className="hy-wait">読み込み中</p>;
  if (hand.current.length === 0)
    return (
      <div className="hy-wait">
        <p>戦う単語がありません</p>
        <button className="hy-big" onClick={onClose}>
          戻る
        </button>
      </div>
    );
  return <Fight hand={hand.current} boss={boss} typed={typed} onAgain={onAgain} onClose={onClose} />;
}

function Fight({ hand, boss, typed: typed0, onAgain, onClose }: { hand: Word[]; boss?: BossId; typed: boolean; onAgain: () => void; onClose: () => void }) {
  const { progress, record } = useProgress();
  // 戦い方は、始めたときのものを最後まで使う
  const [typed] = useState(typed0);
  const [started, setStarted] = useState(false);
  const { s, equip } = useHyakki();
  // 武器・位は、始めたときのものを最後まで使う
  const [start] = useState(() => {
    const kit = loadout(s);
    let foe = yokaiFoe(s.stage, s.dmg);
    if (boss) {
      const b = BOSSES[boss];
      const max = bossMax(b, s.boss[boss]);
      foe = { id: boss, name: b.name, max, hp: max, heal: Math.round(b.heal * (1 - kit.ward)), armor: b.armor, boss, stage: -1, prize: s.boss[boss] === 0 ? BOSS_WEAPON[boss] : null };
    }
    return { foe, ...kit, atk: kit.atk * (typed ? TYPE_BOOST : 1), rank: rankOf(learnedTotal(progress)).i };
  });
  const { weapon } = start;
  const [g, setG] = useState<G>(() => ({
    deck: hand, i: 0, phase: 1, flipped: false, busy: false, combo: 0, best: 0, guard: weapon.guard, got: [], lost: [],
    foe: start.foe, hp: start.foe.hp, coming: null, slain: [], gems: 0, ended: false, pose: "", poseKey: 0, say: null, dmg: null,
  }));
  // 素早い操作でも古い値を見ないように、判定は ref の値で行う
  const ref = useRef(g);
  const put = useCallback((p: Partial<G>) => {
    ref.current = { ...ref.current, ...p };
    setG(ref.current);
  }, []);

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const fx = useRef<Fx | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const flipAt = useRef(0);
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

  // タイプのときは、キーボードを除いた見えている部分に画面を合わせる
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    const e = root.current;
    if (!typed || !vv || !e) return;
    const fit = () => {
      // 文字の大きさの設定は画面全体の拡大（zoom）なので、その分を割りもどす
      const z = Number(getComputedStyle(document.body).zoom) || 1;
      // キーボードが出ていないときは何も指定しない（閉じたあとに、古い高さが残らないように）
      const kb = vv.height < window.innerHeight - 120 && document.activeElement instanceof HTMLInputElement;
      e.style.height = kb ? `${vv.height / z}px` : "";
      e.style.transform = kb ? `translateY(${vv.offsetTop / z}px)` : "";
      e.classList.toggle("hy-kb", kb);
    };
    // 閉じたときの知らせが届かないことがあるので、フォーカスが外れたあとにも合わせ直す
    const ts = new Set<ReturnType<typeof setTimeout>>();
    const refit = () => {
      for (const ms of [0, 120, 450])
        ts.add(
          setTimeout(() => {
            if (!(document.activeElement instanceof HTMLInputElement)) window.scrollTo(0, 0);
            fit();
          }, ms),
        );
    };
    e.addEventListener("focusout", refit);
    e.addEventListener("focusin", refit);
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      e.removeEventListener("focusout", refit);
      e.removeEventListener("focusin", refit);
      ts.forEach(clearTimeout);
    };
  }, [typed]);
  // 答えの判定に使う表を、はじめる前に作っておく
  useEffect(() => {
    if (!typed) return;
    const t = setTimeout(warmAnswerTables, 200);
    return () => clearTimeout(t);
  }, [typed]);

  const place = () => {
    const w = root.current?.clientWidth ?? 390;
    const h = root.current?.clientHeight ?? 800;
    const k = sceneScale(w, h);
    return { w, h, k, x: w / 2, y: BOSS_Y * k };
  };

  const finish = useCallback(() => {
    const day = dayKey();
    // その日の最初の戦いのごほうび
    let first = 0;
    updateHyakki((x) => {
      first = start.gem + (x.day === day ? 0 : GEM.day);
      return { day, got: x.got + first };
    });
    const c = ref.current;
    const win = c.slain.length > 0;
    put({ ended: true, busy: false, say: null, dmg: null, gems: c.gems + first, pose: win ? "gone" : "", poseKey: c.poseKey + 1, ...(c.coming ? { foe: c.coming, hp: c.coming.hp, coming: null } : {}) });
    if (win) {
      buzz([40, 60, 120]);
      const p = place();
      for (let n = 0; n < 4; n++)
        later(() => fx.current?.burst(p.x + (Math.random() - 0.5) * 140, p.y + (Math.random() - 0.5) * 120, 50, ["#fff", "#d81f45", "#ffcfae", weapon.color], 8), n * 230);
    }
  }, [later, put, start.gem, weapon.color]);

  const next = useCallback(() => {
    const c = ref.current;
    // 文字の知らせは自分で消える。動きを減らす設定では消えないので、ここで消す
    const clear = calm() ? { say: null, dmg: null } : {};
    // 倒したあとは、次のカードと一緒に次の妖怪が出てくる
    const enter: Partial<G> = c.coming ? { foe: c.coming, hp: c.coming.hp, coming: null, pose: "come", poseKey: c.poseKey + 1 } : {};
    if (c.i + 1 < c.deck.length) return put({ i: c.i + 1, flipped: false, busy: false, ...enter, ...clear });
    if (c.phase === 1 && c.lost.length > 0) {
      put({ say: { text: "取り返せ", k: c.poseKey + 1000 }, combo: 0, dmg: null, phase: 2, deck: c.lost, lost: [], i: -1, ...enter });
      return later(() => put({ i: 0, flipped: false, busy: false, ...clear }), 1000);
    }
    finish();
  }, [finish, later, put]);

  const flip = useCallback(() => {
    const c = ref.current;
    if (c.busy || c.flipped || c.ended || c.i < 0) return;
    flipAt.current = Date.now();
    put({ flipped: true });
  }, [put]);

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

      const kept = !ok && c.guard > 0 && c.combo > 0;
      const combo = ok ? c.combo + 1 : kept ? c.combo : 0;
      const best = Math.max(c.best, combo);
      const hit = ok ? strike(weapon, start.atk, combo, back ? 99 : c.i, back) : null;
      // 本気の強敵には、会心以外は半分しか効かない
      const angry = y.armor && c.hp <= y.max / 2;
      if (hit && angry && !hit.big) hit.dmg = Math.ceil(hit.dmg / 2);
      const heal = !ok && !back ? Math.min(y.heal, y.max - c.hp) : 0;
      const hp = hit ? Math.max(0, c.hp - hit.dmg) : c.hp + heal;
      const roused = y.armor && !angry && hp > 0 && hp <= y.max / 2;
      const killed = hp === 0;
      // 余ったダメージは次の妖怪に入る。強敵のあとは、いつもの妖怪の続き
      const over = hit ? hit.dmg - c.hp : 0;
      const coming = killed ? (y.boss ? yokaiFoe(s.stage, s.dmg + over) : yokaiFoe(y.stage + 1, over)) : null;
      const gain = ok ? GEM.word + (killed ? (y.boss ? GEM.boss : GEM.kill) : 0) : 0;
      // 途中でやめても減らないように、1枚ごとに保存する
      updateHyakki((x) => ({
        best: Math.max(x.best, best),
        got: x.got + gain,
        // ほかの端末で先に倒していたら、次の妖怪は傷つけない
        ...(y.boss
          ? coming
            ? { boss: { ...x.boss, [y.boss]: x.boss[y.boss] + 1 }, ...(x.stage === coming.stage ? { dmg: Math.max(x.dmg, coming.max - coming.hp) } : {}) }
            : {}
          : x.stage === y.stage && hit
            ? coming
              ? { stage: coming.stage, dmg: coming.max - coming.hp }
              : { dmg: Math.max(x.dmg, y.max - hp) }
            : {}),
      }));
      put({ busy: true, combo, best, guard: kept ? c.guard - 1 : c.guard, got: ok ? [...c.got, w] : c.got, lost: ok ? c.lost : [...c.lost, w], gems: c.gems + gain, coming, slain: killed ? [...c.slain, y] : c.slain });

      const p = place();
      const e = card.current;
      if (e) {
        e.style.transition = "transform .38s cubic-bezier(.5,0,.9,.5), opacity .38s";
        e.style.transform = ok ? `translateY(-${p.h * 0.38}px) scale(.12) rotate(-14deg)` : `translate(${p.w * 0.1}px,-${p.h * 0.38}px) scale(.08) rotate(200deg)`;
        e.style.opacity = "0";
      }
      later(() => {
        const key = ref.current.poseKey + 1;
        if (hit) {
          fx.current?.slash(p.x, p.y, Math.max(0.6, p.k), hit.big, weapon.color, !!weapon.bow);
          fx.current?.burst(p.x, p.y, hit.big ? 46 : 18, ["#fff", weapon.color, "#ffd0a8"]);
          if (killed) {
            buzz([40, 60, 120]);
            for (let n = 0; n < 2; n++) later(() => fx.current?.burst(p.x + (n ? 60 : -60), p.y + 30, 44, ["#fff", "#d81f45", "#ffcfae", weapon.color], 8), 160 + n * 160);
          } else if (hit.big) buzz([20, 30, 40]);
          put({
            hp,
            pose: killed ? "gone" : "hit",
            poseKey: key,
            dmg: { text: String(hit.dmg), k: key, big: hit.big },
            say: killed ? { text: "討ち取った", k: key } : roused ? { text: "本気", k: key } : back ? { text: "取り返した", k: key } : hit.big ? { text: "会心", k: key } : null,
          });
        } else put({ hp, pose: "eat", poseKey: key, dmg: heal ? { text: `回復+${heal}`, k: key, big: false } : null, say: { text: kept ? "連を守った" : "奪われた", k: key } });
      }, 300);
      later(next, killed ? 1400 : ok && !hit?.big && !roused ? 640 : 1000);
      return true;
    },
    [later, next, put, record, s.dmg, s.stage, start, typed, weapon],
  );
  const solve = useCallback(() => void judge(true), [judge]);
  /** 今の語を ok で終えたあと、まだ次の語があるか（最後の語のあとはキーボードを出さない） */
  const more = (ok: boolean) => g.i + 1 < g.deck.length || (g.phase === 1 && (!ok || g.lost.length > 0));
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
  const souls = g.phase === 1 ? g.lost : g.deck.slice(Math.max(0, g.i)).filter((x) => x !== w);
  const y = g.foe;

  return (
    <div ref={root} className="hy-fight">
      <Scene yokai={y.id} pose={g.pose} poseKey={g.poseKey} rage={!g.ended && (g.phase === 2 || (y.armor && g.hp <= y.max / 2))} />
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      {!g.ended && (
        <>
          <div aria-hidden="true" className="hy-souls" style={{ top: `calc(${BOSS_Y} * min(100vw / 390, 100% / 800))` }}>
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
          <div className="hy-say hy-brush" role="status">
            {g.say && <span key={g.say.k}>{g.say.text}</span>}
          </div>
          <div className="hy-ui">
            <div className="hy-row">
              <button className="hy-x" onClick={onClose} aria-label="やめる">
                ×
              </button>
              <div className="hy-meter hy-hp" role="img" aria-label={`${y.name}の体力 ${g.hp}/${y.max}`}>
                <i style={{ width: `${(g.hp / y.max) * 100}%` }} />
              </div>
              <b className="hy-count">{g.phase === 2 ? `残り${g.deck.length - Math.max(0, g.i)}` : `${g.i + 1}/${g.deck.length}`}</b>
            </div>
            <div className="hy-row hy-sublin">
              <span>
                {y.name}　<b className="hy-left">{g.hp}/{y.max}</b>
                {g.slain.length > 0 && <em>{g.slain.length}体 退治</em>}
              </span>
              {g.combo > 1 && (!g.flipped || g.busy) && (
                <span key={g.combo} className="hy-combo hy-brush">
                  <b>{g.combo}</b>連
                </span>
              )}
            </div>
            <div className="hy-slot">
              {w && (!typed || g.flipped) && <Card key={`${g.phase}-${w.n}`} w={w} flipped={g.flipped} cardRef={card} flip={flip} judge={typed ? () => typeNext.current?.(false) : judge} flipAt={flipAt} />}
            </div>
            {typed && (
              <TypePanel
                w={w}
                turn={`${g.phase}-${g.i}`}
                live={started && !g.busy && !g.flipped && g.i >= 0}
                shown={g.flipped}
                started={started}
                paperRef={card}
                nextRef={typeNext}
                more={more}
                onStart={() => setStarted(true)}
                onSolve={solve}
                onFail={flip}
                onNext={judge}
              />
            )}
            {!typed && <div className="hy-judge">
              {g.flipped ? (
                <>
                  <button className="hy-ok" onClick={() => judge(true)}>
                    ← 覚えた
                  </button>
                  <button className="hy-ng" onClick={() => judge(false)}>
                    まだ →
                  </button>
                </>
              ) : (
                <button className="hy-one" onClick={flip}>
                  めくる
                </button>
              )}
            </div>}
          </div>
        </>
      )}
      {g.ended && (
        <Result
          g={g}
          boss={!!boss}
          free={freeDraw(s, dayKey())}
          equipped={s.eq}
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
  g, boss, free, equipped, equip, rank0, onAgain, onClose,
}: {
  g: G; boss: boolean; free: boolean; equipped: WeaponId; equip: (id: WeaponId) => void; rank0: number; onAgain: () => void; onClose: () => void;
}) {
  const { progress } = useProgress();
  const r = rankOf(learnedTotal(progress));
  const win = g.slain.length > 0;
  // 1戦で武器が2つ以上手に入ったら、最後の1つを大きく出す
  const prizes = g.slain.flatMap((f) => (f.prize ? [WEAPONS[f.prize]] : []));
  const p = prizes.at(-1);
  return (
    <div className="hy-ui hy-result">
      <div className="hy-sp" />
      {p ? (
        <div className="hy-prize">
          <ItemIcon id={p.id} />
          <p>武器を手に入れた</p>
          <h2 className="hy-brush">
            {p.name}
            <small>{p.yomi}</small>
          </h2>
          <p>
            攻撃 {p.atk}　{p.power}
          </p>
          {prizes.length > 1 && <p>ほかに {prizes.slice(0, -1).map((x) => x.name).join("・")}</p>}
          <button onClick={() => equip(p.id)} disabled={equipped === p.id}>
            {equipped === p.id ? "装備中" : "装備する"}
          </button>
        </div>
      ) : (
        win && <p className="hy-stamp hy-brush">退治</p>
      )}
      <div className="hy-sp" />
      <div className="hy-foot">
        <h1 className="hy-brush hy-end">{g.slain.length > 1 ? `${g.slain.length}体 退治した` : win ? `${g.slain[0].name}を退治した` : `${g.foe.name}は逃げた`}</h1>
        {g.slain.length > 1 && <p>{g.slain.map((f) => f.name).join("・")}</p>}
        <p>
          {win && `次は${g.foe.name}。`}体力は残り {g.hp}/{g.foe.max}。{g.foe.boss ? "武器の強化や宝物で、もっと強くなってから挑もう。" : !win && "傷はそのまま残るので、次は続きから戦えます。"}
        </p>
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
            <dd>+{g.gems}</dd>
          </div>
        </dl>
        {g.lost.length > 0 && <p>まだの語：{g.lost.map((x) => x.word).join("・")}</p>}
        {r.i > rank0 && <p className="hy-promo">{r.name}に昇進した</p>}
        <RankBar progress={progress} />
        <button className="hy-big" onClick={onAgain}>
          {boss ? "もう一度挑む" : win ? "次の戦いへ" : "もう一度追う"}
        </button>
        <button className="hy-link" onClick={onClose}>
          おわる
        </button>
      </div>
    </div>
  );
}

function Marked({ text }: { text: string }) {
  return <>{text.split(/〈(.*?)〉/).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;
}

/** お札の形のカード。めくると大きく広がる。左へ払う＝覚えた、右へ払う＝まだ */
function Card({ w, flipped, cardRef, flip, judge, flipAt }: { w: Word; flipped: boolean; cardRef: React.RefObject<HTMLDivElement | null>; flip: () => void; judge: (ok: boolean) => void; flipAt: React.RefObject<number> }) {
  const [{ showTips }] = useSettings();
  const from = useRef<{ x: number; y: number; axis: "" | "x" | "y" } | null>(null);
  const tip = showTips && !isKanbunLike(w.book) ? TIPS.get(w.n) : undefined;
  const hint = homographHint(w);
  const exs = useMemo(() => w.exs ?? (w.ex ? [w.ex] : []), [w]);
  const n = [...w.word].length;
  const rest = () => {
    const e = cardRef.current;
    if (!e) return;
    e.style.transition = "";
    e.style.transform = "";
  };
  return (
    <div
      ref={cardRef}
      className={`hy-card ${flipped ? "hy-f" : ""}`}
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
          <b className="font-word" style={{ fontSize: `clamp(24px, min(${(76 / n).toFixed(1)}cqh, 26cqw), 66px)` }}>
            {w.word}
          </b>
          <small>
            {w.pos}
            {hint && `　${hint}`}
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
            <div key={k} className="hy-ex">
              <p className="font-word">
                {w.exs && <span className="hy-exno">{CIRC[k]}</span>}
                <Marked text={e.text} />
              </p>
              {e.kudashi && <p>{e.kudashi}</p>}
              {e.yaku && <p className="hy-yaku">{e.yaku}</p>}
            </div>
          ))}
          {(tip || w.note) && <p className="hy-tip">{tip || w.note}</p>}
        </div>
      </div>
    </div>
  );
}
