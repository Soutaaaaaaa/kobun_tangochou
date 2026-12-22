"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GEM, WEAPONS, WEAPON_IDS, atkOf, learnedTotal, pickHand, rankOf, strike, updateHyakki, useHyakki, yokaiAt, type WeaponId } from "@/lib/hyakki";
import { buzz, useSettings } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { TIPS } from "@/lib/tips";
import { homographHint, isKanbunLike, type Word } from "@/lib/words";
import { MeanText } from "../Mean";
import { useProgress } from "../ProgressProvider";
import { BOSS_Y, Scene, WeaponIcon, sceneScale, type Pose } from "./Scene";
import { makeFx, type Fx } from "./fx";
import { RankBar } from "./Hyakki";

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
  hp: number;
  gems: number;
  ended: boolean;
  pose: Pose;
  poseKey: number;
  say: { text: string; k: number } | null;
  dmg: { text: string; k: number; big: boolean } | null;
};

const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Battle({ weakOnly, onAgain, onClose }: { weakOnly: boolean; onAgain: () => void; onClose: () => void }) {
  const { progress, loading } = useProgress();
  const [{ currentBook }] = useSettings();
  const ready = !loading;
  // 出す語は、記録を読み終わったときに一度だけ決める（答えるたびに変わらないように）
  const hand = useRef<Word[] | null>(null);
  if (ready && !hand.current) hand.current = pickHand(currentBook, progress, weakOnly);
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
  return <Fight hand={hand.current} onAgain={onAgain} onClose={onClose} />;
}

function Fight({ hand, onAgain, onClose }: { hand: Word[]; onAgain: () => void; onClose: () => void }) {
  const { progress, record } = useProgress();
  const { s, equip } = useHyakki();
  // 相手・武器・位は、始めたときのものを最後まで使う
  const [start] = useState(() => ({ stage: s.stage, y: yokaiAt(s.stage), eq: s.eq, atk: atkOf(s.eq, s.lv[s.eq]), rank: rankOf(learnedTotal(progress)).i }));
  const { y } = start;
  const weapon = WEAPONS[start.eq];
  const [g, setG] = useState<G>(() => ({
    deck: hand, i: 0, phase: 1, flipped: false, busy: false, combo: 0, best: 0, guard: weapon.guard, got: [], lost: [],
    hp: Math.max(1, y.max - s.dmg), gems: 0, ended: false, pose: "", poseKey: 0, say: null, dmg: null,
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
      if (x.day === day) return {};
      first = GEM.day;
      return { day, got: x.got + GEM.day };
    });
    const c = ref.current;
    const win = c.hp <= 0;
    put({ ended: true, busy: false, say: null, dmg: null, gems: c.gems + first, pose: win ? "gone" : "", poseKey: c.poseKey + 1 });
    if (win) {
      buzz([40, 60, 120]);
      const p = place();
      for (let n = 0; n < 4; n++)
        later(() => fx.current?.burst(p.x + (Math.random() - 0.5) * 140, p.y + (Math.random() - 0.5) * 120, 50, ["#fff", "#d81f45", "#ffcfae", weapon.color], 8), n * 230);
    }
  }, [later, put, weapon.color]);

  const next = useCallback(() => {
    const c = ref.current;
    // 文字の知らせは自分で消える。動きを減らす設定では消えないので、ここで消す
    const clear = calm() ? { say: null, dmg: null } : {};
    if (c.i + 1 < c.deck.length) return put({ i: c.i + 1, flipped: false, busy: false, ...clear });
    if (c.phase === 1 && c.lost.length > 0) {
      put({ say: { text: "取り返せ", k: c.poseKey + 1000 }, combo: 0, dmg: null, phase: 2, deck: c.lost, lost: [], i: -1 });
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
      if (c.busy || !c.flipped || c.ended || Date.now() - flipAt.current < 300) return;
      const w = c.deck[c.i];
      const back = c.phase === 2;
      // 学習記録は、いつもの単語カードと同じように残す
      record(w.n, ok, "card");
      buzz(ok ? 15 : 30);

      const kept = !ok && c.guard > 0 && c.combo > 0;
      const combo = ok ? c.combo + 1 : kept ? c.combo : 0;
      const best = Math.max(c.best, combo);
      const hit = ok ? strike(weapon, start.atk, combo, back ? 99 : c.i, back) : null;
      const alive = c.hp > 0;
      const hp = hit && alive ? Math.max(0, c.hp - hit.dmg) : c.hp;
      const killed = alive && hp === 0;
      const gain = ok ? GEM.word + (killed ? GEM.kill : 0) : 0;
      // 途中でやめても減らないように、1枚ごとに保存する
      updateHyakki((x) => ({
        best: Math.max(x.best, best),
        got: x.got + gain,
        // ほかの端末で先に倒していたら、次の妖怪は傷つけない
        ...(x.stage === start.stage && hit && alive ? (killed ? { stage: x.stage + 1, dmg: 0 } : { dmg: y.max - hp }) : {}),
      }));
      put({ busy: true, combo, best, guard: kept ? c.guard - 1 : c.guard, got: ok ? [...c.got, w] : c.got, lost: ok ? c.lost : [...c.lost, w], gems: c.gems + gain });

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
          fx.current?.slash(p.x, p.y, Math.max(0.6, p.k), hit.big, weapon.color, weapon.id === "yumi");
          fx.current?.burst(p.x, p.y, hit.big ? 46 : 18, ["#fff", weapon.color, "#ffd0a8"]);
          if (hit.big) buzz([20, 30, 40]);
          put({
            hp,
            pose: "hit",
            poseKey: key,
            dmg: alive ? { text: String(hit.dmg), k: key, big: hit.big } : { text: `霊玉+${GEM.word}`, k: key, big: false },
            say: killed ? { text: "討ち取った", k: key } : back ? { text: "取り返した", k: key } : hit.big ? { text: "会心", k: key } : null,
          });
        } else put({ pose: "eat", poseKey: key, dmg: null, say: { text: kept ? "連を守った" : "奪われた", k: key } });
      }, 300);
      later(next, ok && !hit?.big && !killed ? 640 : 1000);
    },
    [later, next, put, record, start, weapon, y.max],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ref.current.ended || e.repeat) return;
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
  }, [flip, judge]);

  const w = g.i >= 0 ? g.deck[g.i] : undefined;
  const souls = g.phase === 1 ? g.lost : g.deck.slice(Math.max(0, g.i)).filter((x) => x !== w);
  const win = g.hp <= 0;

  return (
    <div ref={root} className="hy-fight">
      <Scene yokai={y.id} pose={g.pose} poseKey={g.poseKey} rage={g.phase === 2 && !g.ended} />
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
              <span>{y.name}</span>
              {g.combo > 1 && (!g.flipped || g.busy) && (
                <span key={g.combo} className="hy-combo hy-brush">
                  <b>{g.combo}</b>連
                </span>
              )}
            </div>
            <div className="hy-slot">{w && <Card key={`${g.phase}-${w.n}`} w={w} flipped={g.flipped} cardRef={card} flip={flip} judge={judge} flipAt={flipAt} />}</div>
            <div className="hy-judge">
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
            </div>
          </div>
        </>
      )}
      {g.ended && (
        <Result
          win={win}
          g={g}
          yokai={y.name}
          max={y.max}
          prize={win && start.stage + 1 < WEAPON_IDS.length ? WEAPON_IDS[start.stage + 1] : null}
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
  win, g, yokai, max, prize, equipped, equip, rank0, onAgain, onClose,
}: {
  win: boolean; g: G; yokai: string; max: number; prize: WeaponId | null; equipped: WeaponId; equip: (id: WeaponId) => void; rank0: number; onAgain: () => void; onClose: () => void;
}) {
  const { progress } = useProgress();
  const r = rankOf(learnedTotal(progress));
  const p = prize ? WEAPONS[prize] : null;
  return (
    <div className="hy-ui hy-result">
      <div className="hy-sp" />
      {p ? (
        <div className="hy-prize">
          <WeaponIcon id={p.id} />
          <p>武器を手に入れた</p>
          <h2 className="hy-brush">
            {p.name}
            <small>{p.yomi}</small>
          </h2>
          <p>
            攻撃 {p.atk}　{p.power}
          </p>
          <button onClick={() => equip(p.id)} disabled={equipped === p.id}>
            {equipped === p.id ? "装備中" : "装備する"}
          </button>
        </div>
      ) : (
        win && <p className="hy-stamp hy-brush">退治</p>
      )}
      <div className="hy-sp" />
      <div className="hy-foot">
        <h1 className="hy-brush hy-end">{win ? `${yokai}を退治した` : `${yokai}は逃げた`}</h1>
        {!win && <p>体力は残り {g.hp}/{max}。傷はそのまま残るので、次は続きから戦えます。</p>}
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
          {win ? "次の妖怪へ" : "もう一度追う"}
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
                <MeanText m={m} />
              </li>
            ))}
          </ol>
          {exs.map((e, k) => (
            <div key={k} className="hy-ex">
              <p className="font-word">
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
