"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOOKS } from "@/lib/books";
import {
  BOSSES, BOSS_HAND, BOSS_IDS, BOSS_WEAPON, GHOST, QUEST_ALL, QUEST_GEMS, RAID, RAIDS, RANKS, TOWER, TOWER_TOP, TRICK, JUTSU, JUTSU_IDS, JUTSU_GEM, GOLD, breakers, itemOf, turned, turnInto, yokaiJutsu, autoDwell, WEAK, WEAPONS, YOKAI, awake, bossGem, bossMax, canDraw, defeats, foeInfo, freeDraw, gemsOf, ghostToday, ghostsIn, hasEx, learnedTotal, loadout, questCount, questsOf, raidNow, rankOf, recallIn, towerAt, typable, useHyakki, vrOf, yokaiAt,
} from "@/lib/hyakki";
import { NEST, adaOpen, adaWords, canSail, kaguyaNow, kimoPot, kimoToday, tabiNow } from "@/lib/hyakki-dare";
import { useFight } from "@/lib/hyakki-fight";
import { isKnown } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { headwords, type BookId } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import Arms, { GearTip, useWarmPower } from "./Arms";
import Battle, { savedFight, type BattleKind, type SavedFight } from "./Battle";
import { AdaBox, KaguyaBox, KimoBox, KimoScreen, NestBox, NestScreen, SoudoriBox, TabiBox } from "./Dares";
import ChallengeMap, { Loot, Rules, type Spot } from "./ChallengeMap";
import Omikuji from "./Omikuji";
import { ItemIcon, ModeSwitch, OnceSwitch, RankBar, Sheet, VBadge } from "./parts";
import { Portrait, Scene } from "./Scene";

/** 戦いの画面の名前（?v=…）と、戦い方 */
const FIGHTS: Record<string, BattleKind | undefined> = { battle: "", weak: "weak", recall: "recall", ghost: "ghost", ex: "ex", tower: "tower", raid: "raid", "boss-nue": "nue", "boss-shuten": "shuten", "boss-orochi": "orochi", kaguya: "kaguya", arashi: "arashi", room: "su", ada: "ada", soudori: "soudori" };

/** 百鬼夜行モードのトップ。戦い・武器・図鑑・出題範囲も、この中で切り替える（端末の「戻る」で一つ前に戻る） */
export default function Hyakki() {
  const params = useSearchParams();
  const view = params.get("v") ?? "";
  const pushed = useRef(0);
  const [round, setRound] = useState(0);
  // 続きから戦うとき（?v=resume）と、戦いのとちゅうで画面が読み込み直されたとき（iPhone でほかのアプリから戻ったときなど）は、残っている続きを使う
  const from = useRef<{ key: string; fight: SavedFight | null }>({ key: "", fight: null });
  const key = `${view}${round}`;
  if (from.current.key !== key) {
    const again = view === "resume" || (from.current.key === "" && view in FIGHTS);
    const fight = again && typeof window !== "undefined" ? savedFight() : null;
    from.current = { key, fight: fight && (view === "resume" || FIGHTS[view] === fight.kind) ? fight : null };
  }
  const kind = view === "resume" ? (from.current.fight?.kind ?? "") : FIGHTS[view];

  const open = useCallback((v: string) => {
    pushed.current++;
    window.history.pushState(null, "", `/?v=${v}`);
  }, []);
  const close = useCallback(() => {
    if (pushed.current > 0) window.history.back();
    else window.history.replaceState(null, "", "/");
  }, []);
  useEffect(() => {
    const onPop = () => {
      pushed.current = Math.max(0, pushed.current - 1);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // 覚えた語を、装備している武器に自動で宿す（戦っているあいだは変えない）
  const { progress, loading } = useProgress();
  const [{ currentBook }] = useSettings();
  const { s } = useHyakki();
  const fighting = kind !== undefined;
  useEffect(() => {
    if (!loading && !fighting) autoDwell(headwords(currentBook), progress);
  }, [loading, fighting, currentBook, progress, s.eq, s.eq2]);

  // この画面のあいだだけ、上端の帯をかくして背景を夕暮れの色にする
  useLayoutEffect(() => {
    document.documentElement.dataset.game = "1";
    return () => {
      delete document.documentElement.dataset.game;
    };
  }, []);

  return (
    <div className="hy">
      {kind !== undefined ? (
        <Battle
          key={key}
          kind={kind}
          from={from.current.fight}
          onAgain={() => {
            // 続きの戦いのあとは、同じ種類の新しい戦いにする
            const v = Object.keys(FIGHTS).find((k) => FIGHTS[k] === kind) ?? "battle";
            if (view === "resume") window.history.replaceState(null, "", `/?v=${v}`);
            setRound((r) => r + 1);
          }}
          onClose={close}
        />
      ) : view === "boss" ? (
        <Challenge at={params.get("at") ?? ""} onClose={close} open={open} />
      ) : view === "nest" ? (
        <NestScreen onClose={close} open={open} />
      ) : view === "kimo" ? (
        <KimoScreen onClose={close} />
      ) : view === "quest" ? (
        <Quests onClose={close} />
      ) : view === "omikuji" ? (
        <Omikuji at={params.get("at") ?? ""} open={open} onClose={close} />
      ) : view === "arms" ? (
        <Arms at={params.get("at") ?? ""} open={open} onClose={close} />
      ) : view === "zukan" ? (
        <Zukan onClose={close} />
      ) : view === "range" ? (
        <RangePick onClose={close} />
      ) : (
        <Home open={open} />
      )}
    </div>
  );
}

function Home({ open }: { open: (v: string) => void }) {
  const { progress, recall, loading, days, prefs, todayAnswers } = useProgress();
  const [{ currentBook, hyakkiType, includeRelated }] = useSettings();
  const { s } = useHyakki();
  const fight = useFight();
  const y0 = yokaiAt(s.stage);
  const left = Math.max(1, y0.max - s.dmg);
  // 変身しているときは、その姿としかけを見せる
  const y = { ...y0, id: turned(yokaiJutsu(s.stage), left, y0.max) ? (turnInto(y0.id) as typeof y0.id) : y0.id };
  const weak = useMemo(() => headwords(currentBook).filter((x) => (hyakkiType ? typable(x) : x.means.length > 0) && progress.get(x.n)?.is_weak).length, [currentBook, hyakkiType, progress]);
  const streak = days ? computeStreak(days).current : 0;
  const goal = prefs?.daily_goal ?? 0;
  const today = dayKey();
  const due = useMemo(() => (loading ? 0 : recallIn(currentBook, includeRelated, progress, recall, today, hyakkiType).length), [currentBook, hyakkiType, includeRelated, loading, progress, recall, today]);
  const free = freeDraw(s, today);
  const foes = BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from);
  const raid = raidNow(s, today);
  const fresh = foes.some((b) => s.boss[b] === 0) || (!raid.dead && raid.day !== today) || canSail(s, today, todayAnswers) || (adaOpen(today) && adaWords(s, progress, today).left.length > 0);
  const quests = questsOf(today);
  const done = quests.reduce((n, q) => n + questCount(s, today, q).step, 0);
  return (
    <>
      <Scene yokai={y.id} />
      <div className="hy-ui">
        <div className="hy-row">
          <span className="hy-chips">
            {streak > 0 && <b>{streak}日連続</b>}
            {goal > 0 && <b>{todayAnswers >= goal ? "今日の目標達成" : `今日 ${todayAnswers}/${goal}`}</b>}
            <button onClick={() => open("quest")}>依頼 {done}/{quests.length * 3}</button>
          </span>
          <Link prefetch href="/settings" className="hy-gear" aria-label="設定">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </Link>
        </div>
        <div className="hy-sp" />
        <div className="hy-foot">
          <h1 className="hy-brush">{y.name}</h1>
          <div className="hy-hpline">
            <div className="hy-meter hy-hp">
              <i style={{ width: `${(left / y.max) * 100}%` }} />
            </div>
            <span>
              体力 {left}/{y.max}
            </span>
          </div>
          <GearTip trick={y.id} />
          <RankBar progress={progress} />
          <ModeSwitch />
          {fight ? (
            <div className="hy-go">
              <button className="hy-big" disabled={loading} onClick={() => open("resume")}>
                続きから
                <small>
                  {fight.foe}　残り{fight.left}枚
                </small>
              </button>
              <button className="hy-new" disabled={loading} onClick={() => open("battle")}>
                新しく<small>10語</small>
              </button>
            </div>
          ) : (
            <button className="hy-big" disabled={loading} onClick={() => open("battle")}>
              退治に行く<small>10語</small>
            </button>
          )}
          <div className="hy-two hy-from">
            <button onClick={() => open("range")}>{BOOKS.find((b) => b.id === currentBook)?.name}</button>
            <button disabled={loading || weak === 0} onClick={() => open("weak")}>
              苦手<small>{loading ? "" : weak > 0 ? `${weak}語` : "なし"}</small>
            </button>
            <button disabled={due === 0} onClick={() => open("recall")}>
              忘れかけ<small>{loading || !recall ? "" : due > 0 ? `${due}語` : "なし"}</small>
            </button>
          </div>
          <nav className="hy-nav">
            <button onClick={() => open("arms")}>
              <ItemIcon id={s.eq} v={vrOf(s, s.eq)} up={awake(s, s.eq)} />
              装備
              <small>{WEAPONS[s.eq].name}</small>
            </button>
            <button onClick={() => open("omikuji")} className={canDraw(s, today) ? "hy-dot" : ""}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 9l4-3h6l4 3v10l-4 2H9l-4-2zM5 9l4 2h6l4-2M9 11v10M15 11v10M12 8V2" fill="none" stroke="#ffd9a0" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              おみくじ
              <small>{free ? "1回無料" : `霊玉${gemsOf(s)}`}</small>
            </button>
            <button onClick={() => open("boss")} className={fresh ? "hy-dot" : ""}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9C3 7 3 4 4 2c1 3 3 4 5 4h6c2 0 4-1 5-4 1 2 1 5-2 7 1 6-2 11-6 13-4-2-7-7-6-13zM8.500 12l2.500 1.500M15.500 12L13 13.500M9 17l1.500-1h3l1.500 1" fill="none" stroke="#ffd9a0" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              挑戦
              <small>百物語{s.tower}話</small>
            </button>
            <button onClick={() => open("zukan")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M9.5 8h6M9.5 12h6" fill="none" stroke="#ffd9a0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              図鑑
              <small>退治{s.stage}</small>
            </button>
            <Link prefetch href="/words">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h11v13H4zM8 7V4h12v13h-5" fill="none" stroke="#ffd9a0" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              単語帳
              <small>クイズ</small>
            </Link>
          </nav>
        </div>
      </div>
    </>
  );
}

function Quests({ onClose }: { onClose: () => void }) {
  const { s } = useHyakki();
  const today = dayKey();
  const qs = questsOf(today);
  return (
    <Sheet title="今日の依頼" right={<b>霊玉 {gemsOf(s)}</b>} onClose={onClose}>
      <ul className="hy-quests">
        {qs.map((q) => {
          const { n, step } = questCount(s, today, q);
          const goal = q.goals[Math.min(step, 2)];
          return (
            <li key={q.id} className={step === 3 ? "hy-on" : ""}>
              <b>{q.text(goal)}</b>
              <span>{step === 3 ? "ぜんぶ果たした" : `${n}/${goal}`}</span>
              <div className="hy-meter">
                <i style={{ width: `${Math.min(100, (n / goal) * 100)}%` }} />
              </div>
              <small>{step === 3 ? "" : `${step + 1}段目　霊玉${QUEST_GEMS[step]}個`}</small>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">
        依頼には3つの段があり、果たすと次の段に進みます。霊玉は1段目{QUEST_GEMS[0]}個、2段目{QUEST_GEMS[1]}個、3段目{QUEST_GEMS[2]}個。ぜんぶの依頼で1段目まで果たすと{QUEST_ALL.first}個、3段目まで果たすと{QUEST_ALL.last}個もらえます。依頼は毎日変わります。例文・百物語・強敵・大妖怪は「挑戦」から行けます。
      </p>
    </Sheet>
  );
}

/** 挑戦：百物語・大妖怪・怨霊・例文・強敵 */
function Challenge({ at, onClose, open }: { at: string; onClose: () => void; open: (v: string) => void }) {
  useWarmPower();
  const { s } = useHyakki();
  const { loading, progress, todayAnswers } = useProgress();
  const [{ currentBook }] = useSettings();
  const today = dayKey();
  const raid = raidNow(s, today);
  const souls = useMemo(() => ghostsIn(s, currentBook, progress), [s, currentBook, progress]);
  const due = souls.filter((x) => !ghostToday(s, x.w.n, today));
  const exs = useMemo(() => headwords(currentBook).some(hasEx), [currentBook]);
  const n = s.tower + 1;
  const next = n <= TOWER_TOP ? towerAt(n) : null;
  const ten = Math.ceil(n / 10) * 10;
  const kimo = kimoToday(s, today);
  const kaguya = kaguyaNow(s);
  const tabi = tabiNow(s);
  const ada = useMemo(() => adaWords(s, progress, today), [s, progress, today]);
  const items: Spot[] = [
    { id: "kimo", name: "道長の肝試し", state: kimo.end === 1 ? `霊玉${kimoPot(kimo.n)}を得た` : kimo.end === 2 ? "また明日" : "今日まだ", on: kimo.end === 0, off: kimo.end > 0, body: () => <KimoBox open={open} /> },
    { id: "kaguya", name: "五つの難題", state: `${kaguya.lap > 0 ? `${kaguya.lap + 1}巡目 ` : ""}${kaguya.k}/5`, body: () => <KaguyaBox open={open} /> },
    { id: "tabi", name: "土佐日記の旅", state: canSail(s, today, todayAnswers) ? (tabi.storm ? "嵐が来た" : "船を出せる") : `${tabi.at}/30日`, on: canSail(s, today, todayAnswers), off: s.tb.d === today, body: () => <TabiBox open={open} /> },
    { id: "nest", name: "妖怪の巣", state: s.su.run && !s.su.run.end ? `${s.su.run.floor}階の途中` : `最高${s.su.best}階`, on: !!s.su.run && !s.su.run.end, body: () => <NestBox open={open} /> },
    { id: "ada", name: "敵討ち", state: ada.left.length === 0 ? "仇はいない" : adaOpen(today) ? `${ada.left.length}語` : `土日に開く`, on: adaOpen(today) && ada.left.length > 0, off: !adaOpen(today) || ada.left.length === 0, body: () => <AdaBox open={open} /> },
    { id: "soudori", name: "意味総取り", state: s.sm === today ? "今日は済み" : "今日まだ", on: s.sm !== today, body: () => <SoudoriBox open={open} /> },
    { id: "tower", name: "百物語", state: `${s.tower}/${TOWER_TOP}話`, body: () => (
      <>
        <p className="hy-lights" role="img" aria-label={`百本の灯のうち、${s.tower}本が消えた`}>
          {Array.from({ length: TOWER_TOP }, (_, k) => (
            <i key={k} className={k < s.tower ? "hy-off" : k === s.tower ? "hy-next" : ""} />
          ))}
        </p>
        {next ? (
          <>
            <p>
              <b>
                第{n}話　{foeInfo(next.id).name}　体力 {next.max}
              </b>
            </p>
            <GearTip kind="tower" />
            <Loot>
              霊玉{TOWER.gem}　第{ten}話で霊玉{TOWER.ten}
            </Loot>
            <Rules>
              <p>1話終えるごとに灯が1つ消えて、妖怪が強くなります。1戦10語のうちに倒しきれば次の話へ。負けても失うものはありません。答え方は「タイプ」だけです。霊玉は、初めて終えた話でもらえます。</p>
            </Rules>
            <OnceSwitch />
            <button className="hy-big" disabled={loading} onClick={() => open("tower")}>
              第{n}話に挑む
            </button>
          </>
        ) : (
          <p>
            <b>百の灯がすべて消えた。百物語を語り終えた。</b>
          </p>
        )}
      </>
    ) },
    { id: "raid", name: "今週の大妖怪", state: raid.dead ? "退治した" : `${raid.foe.name} あと${raid.left}日`, on: !raid.dead && raid.day !== today, off: raid.dead, face: raid.foe.id, body: () => (
      <>
        <p>
          <b>
            {raid.foe.name}（{raid.foe.yomi}）
          </b>
        </p>
        <div className="hy-hpline">
          <div className="hy-meter hy-hp">
            <i style={{ width: `${(1 - raid.dmg / raid.max) * 100}%` }} />
          </div>
          <span>
            体力 {raid.max - raid.dmg}/{raid.max}
          </span>
        </div>
        {raid.dead ? <p>弱点　{WEAK[raid.foe.id].name}</p> : <GearTip kind="raid" />}
        <p className="hy-src">{raid.foe.src}</p>
        {raid.dead ? (
          <p>
            <b>退治した。次の大妖怪は月曜日に現れる。</b>
          </p>
        ) : (
          <>
            <Loot>
              体力4分の1ごとに霊玉{RAID.quarter}　倒すと霊玉{RAID.kill}
            </Loot>
            <Rules>
              <p>減らした体力は1週間そのまま残ります。毎日の1戦目は攻撃{RAID.first}倍です。</p>
            </Rules>
            <ModeSwitch />
            <button className="hy-big" disabled={loading} onClick={() => open("raid")}>
              {raid.day === today ? "もう一度挑む" : `挑む（今日は攻撃${RAID.first}倍）`}
            </button>
          </>
        )}
      </>
    ) },
    { id: "ghost", name: "怨霊", state: souls.length === 0 ? "いない" : due.length === 0 ? "続きは明日" : `${due.length}語`, off: due.length === 0, body: () => (
      <>
        <p>何度もまちがえた語が、怨霊になって出てくる。日をあけて{GHOST.days}回正解すると成仏する。</p>
        {souls.length > 0 && (
          <ul className="hy-soullist">
            {souls.slice(0, 30).map(({ w, done }) => (
              <li key={w.n}>
                <span className="font-word">{w.word}</span>
                <small>{ghostToday(s, w.n, today) ? "今日は済み" : `${done}/${GHOST.days}`}</small>
              </li>
            ))}
          </ul>
        )}
        <Loot>1語の成仏で霊玉{GHOST.gem}</Loot>
        <Rules>
          <p>{GHOST.miss}回以上まちがえて、まだ苦手の語が怨霊になります。ふつうの戦いにも出てきます。</p>
        </Rules>
        <button className="hy-big" disabled={loading || due.length === 0} onClick={() => open("ghost")}>
          {souls.length === 0 ? "怨霊はいない" : due.length === 0 ? "続きは明日" : `怨霊${Math.min(10, due.length)}語と戦う`}
        </button>
      </>
    ) },
    { id: "ex", name: "例文の戦い", state: "いつでも", body: () => (
      <>
        <p>例文の中で、語の意味を考える戦い。攻撃は1.2倍。</p>
        <Rules>
          <p>めくると訳が出ます。相手はいつもの妖怪です。答え方は「カード」だけです。</p>
        </Rules>
        <button className="hy-big" disabled={loading || !exs} onClick={() => open("ex")}>
          例文で戦う
        </button>
      </>
    ) },
    { id: "boss", name: "強敵", state: `${BOSS_IDS.filter((b) => s.boss[b] > 0).length}/${BOSS_IDS.length}体`, body: () => (
      <>
        <p>ここでしか手に入らない武器を持つ、都の大敵たち。</p>
        <Rules>
          <p>1戦{BOSS_HAND}語。その1戦で倒しきれないと体力が元に戻ります。倒すたびに体力が1.5倍になり、霊玉も増えます。</p>
        </Rules>
        <ModeSwitch />
        <ul className="hy-bosses">
          {BOSS_IDS.map((id) => {
            const b = BOSSES[id];
            const n = s.boss[id];
            const yet = s.stage < b.from;
            const w = WEAPONS[BOSS_WEAPON[id]];
            return (
              <li key={id}>
                <Portrait yokai={id} dark={yet} />
                <div>
                  <h2 className="hy-brush">
                    {yet ? "？？？" : b.name}
                    {!yet && <small>{b.yomi}</small>}
                  </h2>
                  {yet ? (
                    <p>{YOKAI[b.from - 1].name}を倒すと現れる</p>
                  ) : (
                    <>
                      <p>
                        <b>体力 {bossMax(b, n)}</b>
                        {n > 0 && `　${n}回 退治`}
                      </p>
                      <GearTip kind={id} />
                      <p>{b.skill}</p>
                      <p className="hy-src">{b.src}</p>
                      <p className="hy-drop">
                        <ItemIcon id={w.id} />
                        {n > 0 ? `${w.name}を手に入れた。倒すと霊玉${bossGem(n)}個` : `倒すと${w.name}と霊玉${bossGem(n)}個`}
                      </p>
                      <button className="hy-big" disabled={loading} onClick={() => open(`boss-${id}`)}>
                        挑む
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </>
    ) },
  ];
  return (
    <ChallengeMap spots={items} at={at} right={<b>霊玉 {gemsOf(s)}</b>} onPick={(id) => open(`boss&at=${id}`)} onShut={onClose} onClose={onClose} />
  );
}

function Zukan({ onClose }: { onClose: () => void }) {
  const { progress } = useProgress();
  const { s } = useHyakki();
  const r = rankOf(learnedTotal(progress));
  return (
    <Sheet title="図鑑" right={<b>退治 {s.stage}</b>} onClose={onClose}>
      <section className="hy-tier">
        <h3>妖術</h3>
        <p className="hy-src">いつもの妖怪は2周目から、百物語は11話から、強敵と大妖怪は一度倒すと使ってきます。いつもの妖怪は、妖術1つにつき、倒したときの霊玉が{JUTSU_GEM}個増えます。いつもの妖怪を倒すと、まれに金色の狐が出ます。{GOLD.turns}枚のうちに{GOLD.hp}回当てれば（会心は2回分）、霊玉{GOLD.gem}個。</p>
        <dl className="hy-spells">
          {JUTSU_IDS.map((j) => (
            <div key={j}>
              <dt>{JUTSU[j].name}</dt>
              <dd>{JUTSU[j].text}{JUTSU[j].calm && "（魔よけで消せる）"}{JUTSU[j].src && <small>{JUTSU[j].src}</small>}{breakers(j).length > 0 && <small>効く物　{breakers(j).map((id) => itemOf(id).name).join("・")}</small>}</dd>
            </div>
          ))}
        </dl>
      </section>
      <ul className="hy-zukan">
        {YOKAI.map((y, k) => {
          const n = defeats(s.stage, k);
          const met = s.stage >= k;
          return (
            <li key={y.id}>
              <Portrait yokai={y.id} dark={!met} />
              <div>
                <h2 className="hy-brush">{met ? y.name : "？？？"}</h2>
                {met ? (
                  <>
                    <p>
                      <b>{n > 0 ? `${n}回 退治` : "まだ倒していない"}</b>
                    </p>
                    <p>弱点　{WEAK[y.id].name}</p>
                    <p>しかけ「{TRICK[y.id].name}」　{TRICK[y.id].text}</p>
                    <p className="hy-src">{y.src}</p>
                    <p className="hy-src">{WEAK[y.id].why}</p>
                  </>
                ) : (
                  <p>{YOKAI[k - 1].name}を倒すと現れる</p>
                )}
              </div>
            </li>
          );
        })}
        {[...BOSS_IDS, ...RAIDS.map((x) => x.id)].map((id) => {
          const b = BOSS_IDS.find((x) => x === id);
          const met = b ? s.stage >= BOSSES[b].from : true;
          return (
            <li key={id}>
              <Portrait yokai={id} dark={!met} />
              <div>
                <h2 className="hy-brush">{met ? foeInfo(id).name : "？？？"}</h2>
                {met && (
                  <>
                    <p>
                      <b>{b ? (s.boss[b] > 0 ? `${s.boss[b]}回 退治` : "まだ倒していない") : "週がわりの大妖怪"}</b>
                    </p>
                    <p>弱点　{WEAK[id].name}</p>
                    <p className="hy-src">{foeInfo(id).src}</p>
                    <p className="hy-src">{WEAK[id].why}</p>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <h2 className="hy-sub">
        官位<small>一度でも正解した単語 {learnedTotal(progress)}語</small>
      </h2>
      <RankBar progress={progress} />
      <p className="hy-ranks">
        {RANKS.map((x, i) => (
          <span key={x} className={i === r.i ? "hy-now" : i < r.i ? "" : "hy-yet"}>
            {x}
          </span>
        ))}
      </p>
    </Sheet>
  );
}

function RangePick({ onClose }: { onClose: () => void }) {
  const { progress } = useProgress();
  const [{ currentBook }, setSettings] = useSettings();
  return (
    <Sheet title="出題範囲" onClose={onClose}>
      <ul className="hy-range">
        {BOOKS.filter((b) => b.ready).map((b) => {
          const ws = headwords(b.id as BookId);
          const k = ws.filter((w) => isKnown(progress.get(w.n))).length;
          return (
            <li key={b.id}>
              <button
                aria-pressed={currentBook === b.id}
                onClick={() => {
                  setSettings({ currentBook: b.id as BookId });
                  onClose();
                }}
              >
                <b>{b.name}</b>
                <span>
                  覚えた {k}/{ws.length}
                </span>
                <div className="hy-meter">
                  <i style={{ width: `${(k / ws.length) * 100}%` }} />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">1戦の10語は、苦手な語・まだの語・しばらく見ていない語から選びます。</p>
    </Sheet>
  );
}
