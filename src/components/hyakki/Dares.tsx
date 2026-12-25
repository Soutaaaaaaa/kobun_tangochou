"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { foeInfo, gemsOf, trLv, useHyakki } from "@/lib/hyakki";
import { useFight, clearFight } from "@/lib/hyakki-fight";
import {
  ADA, BOONS, DOOR, KAGUYA, KAGUYA_GEM, KIMO, NEST, PORTS, SOUDORI, TABI_GEM, TABI_NEED, adaOpen, adaWords, canSail, countOf, doorsOf, enterDoor, isLair, kaguyaNow, kimoPot, kimoQuiz, kimoStep, kimoTake, kimoToday,
  loseNest, nestFoe, quitNest, sail, startNest, tabiNow, takeBoon, BOON_IDS, type BoonId, type KimoQ,
} from "@/lib/hyakki-dare";
import { buzz, useSettings } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import type { Word } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import { GearTip } from "./Arms";
import { ItemIcon, Keep, ModeSwitch, Sheet } from "./parts";
import { Portrait } from "./Scene";

/** 最後に開いた挑戦（戦いから戻ったときに、同じ所を開いておく） */
let opened = "";
/** 挑戦の1行。押すと中身が開く。開くのは1つだけ */
export function Folds({ items }: { items: { id: string; name: string; state: string; on?: boolean; body: () => React.ReactNode }[] }) {
  const [id, setId] = useState(opened);
  return (
    <div className="hy-folds">
      {items.map((x) => (
        <section key={x.id} className={id === x.id ? "hy-fold-on" : ""}>
          <h2>
            <button aria-expanded={id === x.id} onClick={() => setId((opened = id === x.id ? "" : x.id))}>
              <b className="hy-brush">{x.name}</b>
              <small className={x.on ? "hy-sharp" : ""}>{x.state}</small>
            </button>
          </h2>
          {id === x.id && <div className="hy-chal">{x.body()}</div>}
        </section>
      ))}
    </div>
  );
}

type Open = (v: string) => void;

export function KaguyaBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const { k, lap, task } = kaguyaNow(s);
  return (
    <>
      <p className="hy-src">かぐや姫が、求婚した5人に出した難題。条件のちがう5つの戦いを、順に越えていきます。『竹取物語』</p>
      <ol className="hy-tasks">
        {KAGUYA.map((t, n) => (
          <li key={t.rule} className={n < k ? "hy-past" : n === k ? "hy-now" : ""}>
            <ItemIcon id={t.tr} dark={n > k && trLv(s, t.tr) === 0} />
            <span>
              <b>{t.text}</b>
              <small>{t.who}の難題</small>
            </span>
            {n < k && <em>済</em>}
          </li>
        ))}
      </ol>
      <p>
        <b>
          {lap > 0 && `${lap + 1}巡目　`}
          {k + 1}つ目「{task.text}」　相手は{foeInfo(task.foe).name}
        </b>
      </p>
      <GearTip kind="kaguya" />
      <p className="hy-src">
        1戦10語。相手の体力は、持ち物の強さに合わせて決まります。越えるたびに霊玉{KAGUYA_GEM.one}個と、その難題の宝物が1段。5つすべて越えると、霊玉{KAGUYA_GEM.all}個と「不死の薬」。何度負けても失うものはありません。
      </p>
      <ModeSwitch />
      <button className="hy-big" disabled={loading} onClick={() => open("kaguya")}>
        難題に挑む
      </button>
    </>
  );
}

export function TabiBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading, todayAnswers } = useProgress();
  const [notes, setNotes] = useState<string[]>([]);
  const today = dayKey();
  const { at, next, lap, storm, port, ahead } = tabiNow(s);
  const went = s.tb.d === today;
  const short = Math.max(0, TABI_NEED - todayAnswers);
  const end = PORTS[PORTS.length - 1].at;
  return (
    <>
      <p className="hy-src">紀貫之が土佐から都まで船で帰った旅をたどります。学習した日だけ、船が1日ぶん進みます。『土佐日記』</p>
      <ol className="hy-tabi" aria-label={`${end}日の旅の${at}日目`}>
        {PORTS.map((p) => (
          <li key={p.name} className={`${at >= p.at ? "hy-past" : ""} ${p.name === port.name ? "hy-now" : ""}`}>
            <i aria-hidden="true" />
            <b>{p.name}</b>
            <small>{p.name === port.name ? p.text : at >= p.at ? "" : `あと${p.at - at}日`}</small>
          </li>
        ))}
      </ol>
      <p>
        <b>
          {at === end ? "都に着いた。次は新しい旅" : `${at}日目　次の港は${ahead.name}`}
          {lap > 0 && at !== end && `（${lap + 1}回目の旅）`}
        </b>
      </p>
      {notes.map((x) => (
        <p key={x} className="hy-promo">{x}</p>
      ))}
      {!went && storm && <GearTip kind="arashi" />}
      {!went && storm && <ModeSwitch />}
      <p className="hy-src">
        港に着くと宝物が1つと霊玉{TABI_GEM.port}個、都に着くとさらに{TABI_GEM.goal}個。途中に3回ある嵐の日は、海の妖怪を倒すと進めます（霊玉{TABI_GEM.storm}個）。休んだ日は船が止まるだけで、戻りません。本当の旅は55日ほどで、ここでは{end}日に縮めています。
      </p>
      <button className="hy-big" disabled={loading || went || short > 0} onClick={() => (storm ? open("arashi") : setNotes(sail(today, todayAnswers)))}>
        {went ? "今日はもう進んだ" : short > 0 ? `あと${short}語答えると進める` : storm ? "嵐に立ち向かう" : `船を出す（${next}日目へ）`}
      </button>
    </>
  );
}

export function AdaBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading, progress } = useProgress();
  const today = dayKey();
  const { left, done, got } = useMemo(() => adaWords(s, progress, today), [s, progress, today]);
  const can = adaOpen(today);
  return (
    <>
      <p className="hy-src">今週（月曜から）まちがえた語だけが集まった「仇」です。武器の強さは関係なく、1語正解するごとに体力が1減ります。土曜と日曜に、何度でも挑めます。</p>
      <p>
        <b>
          残り{left.length}語{done > 0 && `　討った${done}語`}
        </b>
      </p>
      {left.length > 0 && <WordList words={left} />}
      <p className="hy-src">
        討つたびに霊玉{ADA.word}個、残りをすべて討つと{ADA.gem}個（週に1回、{ADA.min}語以上のとき）。「まだ」の語は残り、次の戦いでまた出ます。
      </p>
      {can && left.length > 0 && <ModeSwitch />}
      <button className="hy-big" disabled={loading || !can || left.length === 0} onClick={() => open("ada")}>
        {left.length === 0 ? (got ? "今週の仇は討ち果たした" : "討つ語はない") : can ? `仇${Math.min(10, left.length)}語と戦う` : "土曜になると挑める"}
      </button>
    </>
  );
}

function WordList({ words }: { words: Word[] }) {
  return (
    <ul className="hy-soullist">
      {words.slice(0, 24).map((w) => (
        <li key={w.n}>
          <span className="font-word">{w.word}</span>
        </li>
      ))}
      {words.length > 24 && <li>ほか{words.length - 24}語</li>}
    </ul>
  );
}

export function SoudoriBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const done = s.sm === dayKey();
  return (
    <>
      <p className="hy-src">意味が3つ以上ある語だけが5つ出ます。意味を全部言えた語だけが、相手の体力を1減らします。武器の強さは関係ありません。答え方は「タイプ」だけです。</p>
      <p className="hy-src">
        「まだ」の語は、最後にもう一度だけ答えられます。5語とも言えれば勝ち。その日の最初の勝ちで霊玉{SOUDORI.any}個、「まだ」を1回も出さなければ{SOUDORI.clean}個です。
      </p>
      <button className="hy-big" disabled={loading} onClick={() => open("soudori")}>
        {done ? "もう一度挑む（今日の霊玉は受け取り済み）" : "総取りに挑む"}
      </button>
    </>
  );
}

export function KimoBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const k = kimoToday(s, dayKey());
  return (
    <>
      <p className="hy-src">
        闇夜の肝試しで、兄たちが逃げ帰る中、道長だけが大極殿まで行き、柱をけずって持ち帰りました。『大鏡』
      </p>
      <p className="hy-src">
        4つから意味を選びます。1語目で霊玉{KIMO.first}個、そのあと正解するごとに2倍。いつでも持ち帰れますが、まちがえるか{KIMO.sec}秒たつと全部なくなります。{KIMO.steps}語で最大{kimoPot(KIMO.steps)}個。1日1回です。
      </p>
      <button className="hy-big" disabled={loading || k.end > 0} onClick={() => open("kimo")}>
        {k.end === 1 ? `今日は霊玉${kimoPot(k.n)}個を持ち帰った` : k.end === 2 ? "今日は逃げ帰った。また明日" : k.n > 0 ? `続きから（今、霊玉${kimoPot(k.n)}個）` : "闇の中へ進む"}
      </button>
    </>
  );
}

export function NestBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const run = s.su.run;
  const on = run && !run.end;
  return (
    <>
      <p className="hy-src">
        入るたびに道が変わる、{NEST.floors}階の巣です。分かれ道で「戦う・宝・休む」を選び、札を集めながら奥へ進みます。札の力は、その回だけのものです。負けると灯が1つ消え、{NEST.lamps}つとも消えると終わりです。
      </p>
      <p className="hy-src">1戦は5語。相手の体力は、持ち物の強さに合わせて決まり、奥ほど札がないと苦しくなります。途中でやめても、続きから進めます。</p>
      {s.su.best > 0 && (
        <p>
          <b>いちばん奥まで行ったのは{s.su.best}階</b>
        </p>
      )}
      <button className="hy-big" disabled={loading} onClick={() => open("nest")}>
        {on ? `続きから（${run.floor}階）` : "巣に入る"}
      </button>
    </>
  );
}

/** 妖怪の巣の画面。分かれ道を選び、勝ったら札を1枚もらう */
export function NestScreen({ onClose, open }: { onClose: () => void; open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const fight = useFight();
  const [ask, setAsk] = useState(false);
  const run = s.su.run;
  const held = BOON_IDS.filter((id) => run && countOf(run.boons, id) > 0);
  const resume = !!run?.room && fight?.kind === "su";
  return (
    <Sheet title="妖怪の巣" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
      {!run || run.end ? (
        <section className="hy-chal">
          {run && (
            <>
              <h2 className="hy-brush">{run.floor > NEST.floors ? "巣を抜けた" : `${run.floor}階で引き返した`}</h2>
              <p>
                <b>
                  この回の霊玉　{run.gems}個　／　集めた札　{run.boons.length}枚
                </b>
              </p>
            </>
          )}
          <button className="hy-big" disabled={loading} onClick={startNest}>
            {run ? "もう一度、巣に入る" : "巣に入る"}
          </button>
        </section>
      ) : (
        <section className="hy-chal hy-nest">
          <h2 className="hy-brush">
            {run.pick.length ? "札を1枚えらぶ" : `${run.floor}階`}
            <small>
              {isLair(run.floor) && !run.pick.length ? "主がいる階" : `主まであと${(run.floor <= 5 ? 5 : NEST.floors) - run.floor + (run.pick.length ? 1 : 0)}階`}
            </small>
          </h2>
          <p className="hy-lamps" role="img" aria-label={`灯は残り${run.lamp}つ`}>
            灯
            {Array.from({ length: Math.max(NEST.lamps, run.lamp) }, (_, n) => (
              <i key={n} className={n < run.lamp ? "hy-lit" : ""} />
            ))}
            <span>この回の霊玉 {run.gems}</span>
          </p>
          {run.pick.length > 0 ? (
            <div className="hy-doors">
              {run.pick.map((id) => {
                const b = BOONS[id as BoonId];
                return (
                  b && (
                    <button key={id} onClick={() => takeBoon(id)}>
                      <b className="hy-brush">{b.name}</b>
                      <span>{b.text}</span>
                      {countOf(run.boons, id as BoonId) > 0 && <small>今{countOf(run.boons, id as BoonId)}枚。重ねると効き目も重なる</small>}
                    </button>
                  )
                );
              })}
            </div>
          ) : run.room ? (
            <>
              <NestFoe />
              {run.open && !resume ? (
                <>
                  <p>この部屋の戦いは、途中で別の戦いに変わったので、続けられません。</p>
                  <button className="hy-big" onClick={loseNest}>
                    灯を1つ使って、分かれ道にもどる
                  </button>
                </>
              ) : (
                <>
                  <ModeSwitch />
                  <button className="hy-big" disabled={loading} onClick={() => open(resume ? "resume" : "room")}>
                    {resume ? `続きから　残り${fight?.left}枚` : "戦う"}
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="hy-doors">
              {doorsOf(run).map((d) => (
                <button key={d} className={`hy-door-${d}`} onClick={() => enterDoor(d)}>
                  <b className="hy-brush">{DOOR[d].name}</b>
                  <span>{DOOR[d].text}</span>
                </button>
              ))}
            </div>
          )}
          {held.length > 0 && (
            <ul className="hy-held" aria-label="集めた札">
              {held.map((id) => (
                <li key={id}>
                  <b>
                    {BOONS[id].name}
                    {countOf(run.boons, id) > 1 && `×${countOf(run.boons, id)}`}
                  </b>
                  {BOONS[id].text}
                </li>
              ))}
            </ul>
          )}
          {ask ? (
            <div className="hy-two">
              <button
                onClick={() => {
                  if (fight?.kind === "su") clearFight();
                  quitNest();
                  setAsk(false);
                }}
              >
                引き返す
              </button>
              <button onClick={() => setAsk(false)}>やめない</button>
            </div>
          ) : (
            <button className="hy-link" onClick={() => setAsk(true)}>
              この回をやめて引き返す
            </button>
          )}
        </section>
      )}
    </Sheet>
  );
}
function NestFoe() {
  const { s } = useHyakki();
  const f = s.su.run && nestLook(s);
  return f ? (
    <>
      <Portrait yokai={f.id} />
      <p>
        <b>{f.name}</b>
      </p>
      <GearTip kind="su" />
    </>
  ) : null;
}
const nestLook = (s: ReturnType<typeof useHyakki>["s"]) => {
  const f = nestFoe(s.su.run!);
  return { id: f.id, name: `${s.su.run!.room === "boss" ? "巣の主・" : ""}${foeInfo(f.id).name}` };
};

/** 道長の肝試しの画面 */
export function KimoScreen({ onClose }: { onClose: () => void }) {
  const { s } = useHyakki();
  const { loading, progress, record } = useProgress();
  const [{ currentBook }] = useSettings();
  const [today] = useState(dayKey);
  const k = kimoToday(s, today);
  const [q, setQ] = useState<KimoQ | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [left, setLeft] = useState<number>(KIMO.sec);
  const used = useRef<number[]>([]);
  // 答えを見せているあいだ（pick がある）は、前の問題のまま
  const live = !loading && pick === null && k.end === 0;
  const start = () => {
    const next = kimoQuiz(currentBook, progress, today, k.n, used.current);
    if (!next) return;
    used.current.push(next.word.n);
    setLeft(KIMO.sec);
    setQ(next);
  };
  const answer = (n: number) => {
    if (!q || pick !== null || k.end) return;
    const ok = n === q.ok;
    buzz(ok ? 15 : 60);
    setPick(n);
    record(q.word.n, ok, "quiz");
    kimoStep(today, ok);
  };
  const late = useRef(answer);
  late.current = answer;
  const ticking = live && !!q;
  useEffect(() => {
    if (!ticking) return;
    let last = Date.now();
    let rest: number = KIMO.sec;
    const t = setInterval(() => {
      const now = Date.now();
      // アプリを閉じているあいだは進めない
      rest -= Math.min(0.4, (now - last) / 1000);
      last = now;
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        clearInterval(t);
        late.current(-1);
      }
    }, 100);
    return () => clearInterval(t);
  }, [ticking, q]);
  const pot = kimoPot(k.n);
  const right = pick !== null && q && pick === q.ok;
  return (
    <Sheet title="道長の肝試し" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
      <section className="hy-chal hy-kimo">
        <ol className="hy-steps" aria-label={`${KIMO.steps}語のうち${k.n}語正解`}>
          {Array.from({ length: KIMO.steps }, (_, n) => (
            <li key={n} className={n < k.n ? "hy-past" : n === k.n && !k.end ? "hy-now" : ""}>
              {kimoPot(n + 1)}
            </li>
          ))}
        </ol>
        {q && (pick !== null || !k.end) ? (
          <>
            {pick === null && (
              <div className="hy-meter" role="img" aria-label={`残り${Math.ceil(left)}秒`}>
                <i style={{ width: `${(left / KIMO.sec) * 100}%`, transition: "none" }} />
              </div>
            )}
            <h2 className="font-word">{q.word.word}</h2>
            <div className="hy-choices">
              {q.choices.map((c, n) => (
                <Keep key={c} className={pick === null ? "" : n === q.ok ? "hy-right-one" : n === pick ? "hy-wrong-one" : ""} onTap={() => answer(n)} disabled={pick !== null}>
                  {c}
                </Keep>
              ))}
            </div>
          </>
        ) : null}
        <div role="status">
          {k.end === 1 ? (
            <h2 className="hy-brush">霊玉{pot}個を持ち帰った</h2>
          ) : k.end === 2 ? (
            <h2 className="hy-brush">{pick === -1 ? "時間切れ。" : ""}{pot > 0 ? `霊玉${pot}個を置いて逃げ帰った` : "何も持たずに逃げ帰った"}</h2>
          ) : right || !q ? (
            <h2 className="hy-brush">{k.n === 0 ? "闇の中へ、一歩ずつ" : `今、霊玉${pot}個`}</h2>
          ) : null}
        </div>
        {k.end ? (
          <button className="hy-big" onClick={onClose}>
            挑戦にもどる
          </button>
        ) : (
          (right || !q) && (
            <>
              <button
                className="hy-big"
                disabled={loading}
                onClick={() => {
                  setPick(null);
                  start();
                }}
              >
                {k.n === 0 ? "はじめる" : "さらに奥へ"}
                <small>正解で{kimoPot(k.n + 1)}個</small>
              </button>
              {k.n > 0 && (
                <button className="hy-take" onClick={() => kimoTake(today)}>
                  霊玉{pot}個を持ち帰る
                </button>
              )}
            </>
          )
        )}
      </section>
    </Sheet>
  );
}
