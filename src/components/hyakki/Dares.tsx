"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TREASURES, foeInfo, gemsOf, trLv, useHyakki } from "@/lib/hyakki";
import { useFight, clearFight } from "@/lib/hyakki-fight";
import {
  ADA, BOONS, DOOR, KAGUYA, KAGUYA_GEM, KIMO, NEST, PORTS, SOUDORI, STORMS, TABI_GEM, TABI_NEED, adaOpen, adaWords, canSail, countOf, doorsOf, enterDoor, isLair, kaguyaNow, kimoPot, kimoQuiz, kimoStep, kimoTake, kimoToday,
  loseNest, nestFoe, quitNest, sail, startNest, tabiNow, takeBoon, BOON_IDS, type BoonId, type KimoQ,
} from "@/lib/hyakki-dare";
import { warmAnswerTables } from "@/lib/answer-match";
import { buzz, useSettings } from "@/lib/settings";
import { dayKey } from "@/lib/streak";
import { gameBook, type Word } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import { GearTip, useWarmPower } from "./Arms";
import { Loot, Rules } from "./ChallengeMap";
import { ItemIcon, Keep, ModeSwitch, Sheet } from "./parts";
import { Portrait } from "./Scene";

type Open = (v: string) => void;

export function KaguyaBox({ open }: { open: Open }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const { k, lap, task } = kaguyaNow(s);
  return (
    <>
      <p>かぐや姫が、求婚した5人に出した難題。順に越えていこう。『竹取物語』</p>
      <ol className="hy-tasks">
        {KAGUYA.map((t, n) => (
          <li key={t.rule} className={n < k ? "hy-past" : n === k ? "hy-now" : ""} aria-label={`${t.text}${n < k ? "（越えた）" : ""}`}>
            <ItemIcon id={t.tr} dark={n > k && trLv(s, t.tr) === 0} />
          </li>
        ))}
      </ol>
      <div className="hy-task">
        <small>
          {lap > 0 && `${lap + 1}巡目　`}
          {task.who}の難題　相手は{foeInfo(task.foe).name}
        </small>
        <b>{task.text}</b>
      </div>
      <GearTip kind="kaguya" />
      <Loot>
        霊玉{KAGUYA_GEM.one}と「{TREASURES[task.tr].name}」
      </Loot>
      <Rules>
        <p>1戦10語。相手の体力は、今の装備の強さに合わせて決まり、倒すには4語以上の正解が要ります。5つすべて越えると、さらに霊玉{KAGUYA_GEM.all}個と「不死の薬」がもらえて、次の巡に入ります。何度負けても失うものはありません。</p>
      </Rules>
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
      <p>紀貫之のように、土佐から都まで船で帰る旅。学習した日だけ船が進む。『土佐日記』</p>
      <div className="hy-sea" role="img" aria-label={`${end}日の旅の${at}日目`}>
        <i style={{ width: `${(at / end) * 100}%` }} />
        {PORTS.map((p) => (
          <b key={p.name} className={at >= p.at ? "hy-past" : ""} style={{ left: `${(p.at / end) * 100}%` }} />
        ))}
        {STORMS.map((n) => (
          <em key={n} className={at >= n ? "hy-past" : ""} style={{ left: `${(n / end) * 100}%` }}>
            嵐
          </em>
        ))}
        <svg viewBox="-14 -14 148 114" style={{ left: `${(at / end) * 100}%` }} aria-hidden="true">
          <path d="M0 72Q60 88 122 62Q116 94 96 96H28Q8 94 0 72ZM55 76V0H61V76Z" fill="#c98a5a" />
          <path d="M26 6H92Q84 34 92 58H26Q34 34 26 6Z" fill="#fff" />
        </svg>
        <span>土佐</span>
        <span>都</span>
      </div>
      <div className="hy-task">
        <small>{port.name}</small>
        <b>{port.text}</b>
      </div>
      <p>
        <b>
          {at === end ? "都に着いた。次は新しい旅" : `${at}日目　次の${ahead.name}まであと${ahead.at - at}日`}
          {lap > 0 && at !== end && `（${lap + 1}回目の旅）`}
        </b>
      </p>
      {notes.map((x) => (
        <p key={x} className="hy-promo">{x}</p>
      ))}
      {!went && storm && <GearTip kind="arashi" />}
      {!went && storm && <ModeSwitch />}
      <Loot>
        港で宝物と霊玉{TABI_GEM.port}　都で霊玉{TABI_GEM.goal}
      </Loot>
      <Rules>
        <p>1日に{TABI_NEED}語答えると、船を1日ぶん進められます。途中に3回ある嵐の日は、海の妖怪を倒すと進めます（霊玉{TABI_GEM.storm}個）。休んだ日は船が止まるだけで、戻りません。本当の旅は55日ほどで、ここでは{end}日に縮めています。</p>
      </Rules>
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
      <p>今週まちがえた語だけが集まった「仇」。土曜と日曜に、すべて討ち果たそう。</p>
      <p>
        <b>
          残り{left.length}語{done > 0 && `　討った${done}語`}
        </b>
      </p>
      {left.length > 0 && <WordList words={left} />}
      <Loot>
        1語 霊玉{ADA.word}　すべて討つと霊玉{ADA.gem}
      </Loot>
      <Rules>
        <p>月曜からまちがえた語が集まります。武器の強さは関係なく、1語正解するごとに体力が1減ります。「まだ」の語は残り、次の戦いでまた出ます。何度でも挑めます。すべて討ったごほうびは週に1回、{ADA.min}語以上のときです。</p>
      </Rules>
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
      <p>出るのは、意味が3つ以上ある語だけ。5語の意味を、ひとつ残らず言い当てよう。</p>
      <Loot>
        {done ? "今日は受け取り済み" : `霊玉${SOUDORI.any}　「まだ」なしなら霊玉${SOUDORI.clean}`}
      </Loot>
      <Rules>
        <p>意味を全部言えた語だけが、相手の体力を1減らします。武器の強さは関係ありません。答え方は「タイプ」だけです。「まだ」の語は、最後にもう一度だけ答えられます。霊玉は1日1回です。</p>
      </Rules>
      <button className="hy-big" disabled={loading} onClick={() => open("soudori")}>
        {done ? "もう一度挑む" : "総取りに挑む"}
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
      <p>闇夜の肝試し。兄たちは逃げ帰り、道長だけが大極殿の柱をけずって帰ってきた。『大鏡』</p>
      <Steps k={k} />
      <p>正解するごとに霊玉が2倍。まちがえると、全部なくなる。奥へ行くほど、問いは難しくなる。</p>
      <Rules>
<p>
          4つから意味を選ぶ、6つから選ぶ、意味から語を選ぶ、意味でないものを見つける、意味をすべて選ぶ（6つ・8つから）の順に進みます。2問目からは苦手な語が先に出ます。持ち時間は1問10〜18秒。いつでも持ち帰れますが、まちがえるか時間が切れると全部なくなります。{KIMO.steps}語で最大{kimoPot(KIMO.steps)}個。1日1回です。
        </p>
      </Rules>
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
      <p>入るたびに道が変わる迷宮。札を集めながら、いちばん奥の主をめざそう。</p>
      <ol className="hy-floors" aria-label={`${NEST.floors}階のうち、最高は${s.su.best}階`}>
        {Array.from({ length: NEST.floors }, (_, n) => (
          <li key={n} className={`${n < s.su.best ? "hy-past" : ""} ${on && run.floor === n + 1 ? "hy-now" : ""}`}>
            {isLair(n + 1) ? "主" : n + 1}
          </li>
        ))}
      </ol>
      <Loot>
        1戦 霊玉{NEST.fight}〜{NEST.elite}　主は霊玉{NEST.mid}と{NEST.goal}
      </Loot>
      <Rules>
        <p>分かれ道で「戦う・宝・休む」を選びます。札の力は、その回だけのものです。負けると灯が1つ消え、{NEST.lamps}つとも消えると終わりです。1戦は5語。相手の体力は今の装備の強さに合わせて決まり、倒すには3語以上の正解が要ります。奥ほど、札がないと苦しくなります。途中でやめても、続きから進めます。</p>
      </Rules>
      <button className="hy-big" disabled={loading} onClick={() => open("nest")}>
        {on ? `続きから（${run.floor}階）` : "巣に入る"}
      </button>
    </>
  );
}

/** 妖怪の巣の画面。分かれ道を選び、勝ったら札を1枚もらう */
export function NestScreen({ onClose, open }: { onClose: () => void; open: Open }) {
  useWarmPower();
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

const ASKS = { mean: "この語の意味はどれか", word: "この意味を持つ語はどれか", not: "この語の意味で「ない」ものはどれか", all: "この語の意味をすべて選べ" };
/** 進んだ所と、そこで持ち帰れる霊玉 */
function Steps({ k }: { k: { n: number; end: number } }) {
  return (
    <ol className="hy-steps" aria-label={`${KIMO.steps}語のうち${k.n}語正解`}>
      {Array.from({ length: KIMO.steps }, (_, n) => (
        <li key={n} className={n < k.n ? "hy-past" : n === k.n && !k.end ? "hy-now" : ""}>
          {kimoPot(n + 1)}
        </li>
      ))}
    </ol>
  );
}
/** 道長の肝試しの画面 */
export function KimoScreen({ onClose }: { onClose: () => void }) {
  const { s } = useHyakki();
  const { loading, progress, record } = useProgress();
  const [{ currentBook: picked }] = useSettings();
  const currentBook = gameBook(picked);
  const [today] = useState(dayKey);
  const k = kimoToday(s, today);
  const [q, setQ] = useState<KimoQ | null>(null);
  /** 答えた番号（まだなら null。時間切れは空） */
  const [pick, setPick] = useState<number[] | null>(null);
  /** 「すべて選ぶ」で、今えらんでいる番号 */
  const [marks, setMarks] = useState<number[]>([]);
  const [left, setLeft] = useState(0);
  const used = useRef<number[]>([]);
  // 問題を作るのに使う表を、「はじめる」を押す前に少しずつ用意しておく
  useEffect(() => warmAnswerTables(), []);
  // 答えを見せているあいだ（pick がある）は、前の問題のまま
  const live = !loading && pick === null && k.end === 0;
  const start = () => {
    const next = kimoQuiz(currentBook, progress, today, k.n, used.current);
    if (!next) return;
    used.current.push(next.word.n);
    setLeft(next.sec);
    setMarks([]);
    setQ(next);
  };
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));
  const answer = (n: number[]) => {
    if (!q || pick !== null || k.end) return;
    const ok = same(n, q.ok);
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
    let rest = q!.sec;
    const t = setInterval(() => {
      const now = Date.now();
      // アプリを閉じているあいだは進めない
      rest -= Math.min(0.4, (now - last) / 1000);
      last = now;
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        clearInterval(t);
        late.current([]);
      }
    }, 100);
    return () => clearInterval(t);
  }, [ticking, q]);
  const pot = kimoPot(k.n);
  const right = pick !== null && q && same(pick, q.ok);
  return (
    <Sheet title="道長の肝試し" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
      <section className="hy-chal hy-kimo">
        <Steps k={k} />
        {q && (pick !== null || !k.end) ? (
          <>
            {pick === null && (
              <div className="hy-meter" role="img" aria-label={`残り${Math.ceil(left)}秒`}>
                <i style={{ width: `${(left / q.sec) * 100}%`, transition: "none" }} />
              </div>
            )}
            <p className="hy-asks">{ASKS[q.kind]}</p>
            <h2 className={q.kind === "word" ? "hy-ask-mean" : "font-word"}>{q.ask}</h2>
            <div className={`hy-choices ${q.choices.length > 4 ? "hy-choices-2" : ""}`}>
              {q.choices.map((c, n) => (
                <Keep
                  key={c}
                  className={pick === null ? (marks.includes(n) ? "hy-marked" : "") : q.ok.includes(n) ? "hy-right-one" : pick.includes(n) ? "hy-wrong-one" : ""}
                  onTap={() => (q.kind === "all" ? setMarks((m) => (m.includes(n) ? m.filter((x) => x !== n) : [...m, n])) : answer([n]))}
                  pressed={q.kind === "all" ? (pick ?? marks).includes(n) : undefined}
                  disabled={pick !== null}
                >
                  {c}
                </Keep>
              ))}
            </div>
            {q.kind === "all" && pick === null && (
              <button className="hy-big" disabled={!marks.length} onClick={() => answer(marks)}>
                {marks.length ? `この${marks.length}つに決める` : "意味をすべて選ぶ"}
              </button>
            )}
            {pick !== null && q.kind === "word" && !right && <p className="hy-src">正しいのは「{q.word.word}」</p>}
          </>
        ) : null}
        <div role="status">
          {k.end === 1 ? (
            <h2 className="hy-brush">霊玉{pot}個を持ち帰った</h2>
          ) : k.end === 2 ? (
            <h2 className="hy-brush">{pick && !pick.length ? "時間切れ。" : ""}{pot > 0 ? `霊玉${pot}個を置いて逃げ帰った` : "何も持たずに逃げ帰った"}</h2>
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
