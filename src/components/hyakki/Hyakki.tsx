"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOOKS, booksName } from "@/lib/books";
import {
  LAMPS, OTAKE, PERIL, SWORDS, hornsFor, hornsOf, otakeNow, perilSec, BOSSES, BOSS_HAND, BOSS_IDS, BOSS_WEAPON, GHOST, QUEST_ALL, QUEST_GEMS, RAID, RECALL_BOOST, TOWER, TOWER_TOP, turned, turnInto, yokaiJutsu, autoDwell, WEAK, WEAPONS, YOKAI, awake, bossGem, bossMax, canDraw, foeInfo, freeDraw, gemsOf, ghostToday, ghostsIn, hasEx, questCount, questsOf, raidNow, recallIn, towerAt, typable, useHyakki, vrOf, yokaiAt,
} from "@/lib/hyakki";
import { NEST, adaOpen, adaWords, canSail, kaguyaNow, kimoPot, kimoToday, tabiNow } from "@/lib/hyakki-dare";
import { useFight } from "@/lib/hyakki-fight";
import { isNight, morningWords, nightWords, sawTonight } from "@/lib/hyakki-night";
import { isKnown } from "@/lib/progress";
import { getSettings, useGameBook, useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { GAME_MIN, MINE, booksOf, gameWords, headwords, isKeigo, type BookId } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import Arms, { GearTip, useWarmPower } from "./Arms";
import Battle, { savedFight, type BattleKind, type SavedFight } from "./Battle";
import { AdaBox, KaguyaBox, KimoBox, KimoScreen, NestBox, NestScreen, SoudoriBox, TabiBox } from "./Dares";
import ChallengeMap, { Loot, Rules, type Spot } from "./ChallengeMap";
import Night from "./Night";
import Omikuji from "./Omikuji";
import { Panel } from "./Panel";
import Otake from "./Otake";
import { Onmyoji, type Act } from "./Onmyoji";
import { Gems, ItemIcon, ModeSwitch, OnceSwitch, RankBar, Sheet, VBadge } from "./parts";
import { placeOf } from "./places";
import { KitRow } from "./Extras";
import { Portrait, Scene, Token, type Pose } from "./Scene";
import Zukan from "./Zukan";

/** 戦いの画面の名前（?v=…）と、戦い方 */
const FIGHTS: Record<string, BattleKind | undefined> = { battle: "", weak: "weak", keigo: "keigo", recall: "recall", ghost: "ghost", ex: "ex", tower: "tower", raid: "raid", "boss-nue": "nue", "boss-shuten": "shuten", "boss-orochi": "orochi", kaguya: "kaguya", arashi: "arashi", room: "su", ada: "ada", soudori: "soudori", asa: "asa" };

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
  const [{ oneHand }] = useSettings();
  const currentBook = useGameBook();
  const { s } = useHyakki();
  const fighting = kind !== undefined || view === "otake";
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
    <div className="hy" data-hand={oneHand === "off" ? undefined : oneHand}>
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
      ) : view === "otake" ? (
        <Otake key={key} onAgain={() => setRound((r) => r + 1)} onClose={close} />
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
        <Zukan at={params.get("at") ?? ""} open={open} onClose={close} />
      ) : view === "range" ? (
        <RangePick onClose={close} />
      ) : view === "neru" ? (
        <Night onClose={close} />
      ) : (
        <Home open={open} ways={view === "ways"} onClose={close} />
      )}
    </div>
  );
}

function Home({ open, ways, onClose }: { open: (v: string) => void; /** 「ほかの戦い方」の札を出しているか */ ways: boolean; onClose: () => void }) {
  const { progress, recall, loading, days, prefs, todayAnswers } = useProgress();
  const [{ hyakkiType, includeRelated, oneHand }] = useSettings();
  const currentBook = useGameBook();
  const { s } = useHyakki();
  const fight = useFight();
  // 妖怪を押すと、自分が斬りかかる。3回に1回は、おどかし返される（遊び。体力は減らない）
  const [poke, setPoke] = useState<{ pose: Pose; k: number }>({ pose: "", k: 0 });
  const [me, setMe] = useState<{ act: Act; k: number }>({ act: "", k: 0 });
  const wait = useRef(0);
  useEffect(() => () => clearTimeout(wait.current), []);
  const tease = () => {
    const back = me.k % 3 === 2;
    const flinch = () => setPoke((p) => ({ pose: back ? "eat" : "hit", k: p.k + 1 }));
    clearTimeout(wait.current);
    setMe({ act: back ? "hurt" : WEAPONS[s.eq].bow ? "shot" : "atk", k: me.k + 1 });
    if (back) flinch();
    else wait.current = window.setTimeout(flinch, 280);
  };
  const y0 = yokaiAt(s.stage);
  const left = Math.max(1, y0.max - s.dmg);
  // 変身しているときは、その姿としかけを見せる
  const y = { ...y0, id: turned(yokaiJutsu(s.stage), left, y0.max) ? (turnInto(y0.id) as typeof y0.id) : y0.id };
  const weak = useMemo(() => headwords(currentBook).filter((x) => (hyakkiType ? typable(x) : x.means.length > 0) && progress.get(x.n)?.is_weak).length, [currentBook, hyakkiType, progress]);
  const keigo = useMemo(() => headwords(currentBook).filter((x) => isKeigo(x) && (hyakkiType ? typable(x) : x.means.length > 0)).length, [currentBook, hyakkiType]);
  const streak = days ? computeStreak(days).current : 0;
  const goal = prefs?.daily_goal ?? 0;
  const today = dayKey();
  const due = useMemo(() => (loading ? 0 : recallIn(currentBook, includeRelated, progress, recall, today, hyakkiType).length), [currentBook, hyakkiType, includeRelated, loading, progress, recall, today]);
  const free = freeDraw(s, today);
  const foes = BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from);
  const raid = raidNow(s, today);
  const fresh = foes.some((b) => s.boss[b] === 0) || (otakeNow(s).open && s.od.n === 0) || (!raid.dead && raid.day !== today) || canSail(s, today, todayAnswers) || (adaOpen(today) && adaWords(s, progress, today).left.length > 0);
  const quests = questsOf(today);
  const done = quests.reduce((n, q) => n + questCount(s, today, q).step, 0);
  // 今日やること：続き → 朝の5語 → 寝る前の5語 → 忘れかけ → いつもの退治 の順に、1つだけ大きく出す
  const morning = morningWords(s, hyakkiType).length;
  const night = useMemo(() => (loading ? 0 : nightWords(progress).length), [loading, progress]);
  const todo: { v: string; name: string; sub: string } = fight
    ? { v: "resume", name: "続きから", sub: `${fight.foe}　残り${fight.left}枚` }
    : morning
      ? { v: "asa", name: "朝の5語", sub: `ゆうべ見た${morning}語を思い出す` }
      : night > 0 && isNight() && !sawTonight(s)
        ? { v: "neru", name: "寝る前の5語", sub: "今日まちがえた語を見るだけ" }
        : due > 0
          ? { v: "recall", name: "忘れかけ退治", sub: `残り${due}語　攻撃${RECALL_BOOST}倍` }
          : { v: "battle", name: "退治に行く", sub: "10語" };
  const gear = (
    <Link prefetch href="/settings" className="hy-gear" aria-label="設定">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    </Link>
  );
  const ema = (
    <button className="hy-ema" onClick={() => open("quest")}>
      依頼
      <b>
        {done}/{quests.length * 3}
      </b>
    </button>
  );
  const low = oneHand !== "off";
  return (
    <>
      <Scene place={placeOf(y.id, s.stage, s.stage)} yokai={y.id} pose={poke.pose} poseKey={poke.k} />
      <div className="hy-ui">
        <div className="hy-row hy-hud">
          <div>
            <RankBar progress={progress} />
            <span className="hy-chips">
              {streak > 0 && (
                <b role="img" aria-label={`${streak}日連続`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M13 1C14 6 20 9 20 15A8 8 0 0 1 4 15C4 11 7 9 7 5 10 6 11 8 11 10 13 8 13 4 13 1Z" fill="#ff7a3d" />
                    <path d="M12 12C13 14 15.500 15 15.500 18A3.500 3.500 0 0 1 8.500 18C8.500 15.500 11 15 12 12Z" fill="#ffd84a" />
                  </svg>
                  {streak}日
                </b>
              )}
              {goal > 0 && (
                <b role="img" aria-label={todayAnswers >= goal ? "今日の目標達成" : `今日 ${todayAnswers}/${goal}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fill="#fff" />
                    <circle cx="12" cy="12" r="6.500" fill="#e0263f" />
                    <circle cx="12" cy="12" r="2.800" fill="#fff" />
                  </svg>
                  {todayAnswers >= goal ? "達成" : `${todayAnswers}/${goal}`}
                </b>
              )}
              <Gems n={gemsOf(s)} />
            </span>
          </div>
          {!low && gear}
        </div>
        {!low && ema}
        <div className="hy-sp" onClick={tease} />
        <div className="hy-foot">
          <div className="hy-meet" onClick={tease}>
            <h1 className="hy-brush">{y.name}</h1>
            <Onmyoji s={s} eq={s.eq} act={me.act} k={me.k} glow={0} aura="" />
          </div>
          <div className="hy-hpline">
            <div className="hy-meter hy-hp">
              <i style={{ width: `${(left / y.max) * 100}%` }} />
            </div>
            <span>
              体力 {left}/{y.max}
            </span>
          </div>
          <GearTip trick={y.id} onAny={() => open("arms&at=any")} />
          <Parade stage={s.stage} now={y.id} />
          <p className="hy-todo">{goal > 0 && todayAnswers >= goal && todo.v === "battle" ? "今日の目標は達成。もう1戦するなら" : "今日やること"}</p>
          <div className="hy-go">
            <button className="hy-big" disabled={loading} onClick={() => open(todo.v)}>
              <span>
                <ItemIcon id={s.eq} v={vrOf(s, s.eq)} bare />
                {todo.name}
              </span>
              <small>{todo.sub}</small>
            </button>
            <button className="hy-new" disabled={loading} onClick={() => open("ways")}>
              ほかの<br />戦い方
            </button>
          </div>
          <nav className="hy-nav">
            <button onClick={() => open("arms")}>
              <ItemIcon id={s.eq} v={vrOf(s, s.eq)} up={awake(s, s.eq)} />
              装備
              <small>{WEAPONS[s.eq].name}</small>
            </button>
            <button onClick={() => open("omikuji")} className={canDraw(s, today) ? "hy-dot" : ""}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M22 2H28V18H22Z" fill="#ffe9c4" />
                <path d="M22 2H28V7H22Z" fill="#e0263f" />
                <path d="M9 15L18 9H31L40 15 31 21H18Z" fill="#6b2a22" />
                <path d="M9 15L18 21V46L9 40Z" fill="#8f2f28" />
                <path d="M18 21H31V46H18Z" fill="#d04a3c" />
                <path d="M31 21L40 15V40L31 46Z" fill="#7a241f" />
                <path d="M9 18L18 24H31L40 18V21L31 27H18L9 21Z" fill="#ffc94d" />
                <path d="M21 30H28V43H21Z" fill="#fff4e2" />
              </svg>
              おみくじ
              <small>{free ? "1回無料" : canDraw(s, today) ? "引ける" : "霊玉不足"}</small>
            </button>
            <button onClick={() => open("boss")} className={fresh ? "hy-dot" : ""}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M12 18C5 14 4 7 7 2 10 9 15 10 19 12ZM36 18C43 14 44 7 41 2 38 9 33 10 29 12Z" fill="#ffe9c4" />
                <path d="M10 20C10 11 38 11 38 20 41 33 33 43 24 46 15 43 7 33 10 20Z" fill="#d92b48" />
                <path d="M13 22L22 26 14 28ZM35 22L26 26 34 28Z" fill="#ffd84a" />
                <path d="M16 35H32L29 40H19Z" fill="#5a0f22" />
                <path d="M18 35H21L19.500 40ZM27 35H30L28.500 40Z" fill="#fff" />
              </svg>
              挑戦
              <small>百物語{s.tower}話</small>
            </button>
            <button onClick={() => open("zukan")}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M9 4H37A3 3 0 0 1 40 7V41A3 3 0 0 1 37 44H9Z" fill="#4a6be0" />
                <path d="M9 4H15V44H9Z" fill="#2c43a0" />
                <path d="M9 10H15M9 17H15M9 31H15M9 38H15" stroke="#ffd9a0" strokeWidth="2" />
                <circle cx="28" cy="22" r="9" fill="#ffe6c4" />
                <path d="M21 25L22 15 26 19H30L34 15 35 25 28 31Z" fill="#1d0e33" />
                <path d="M23.500 22L27 24ZM32.500 22L29 24Z" stroke="#ffd84a" strokeWidth="1.800" />
              </svg>
              図鑑
              <small>退治{s.stage}</small>
            </button>
            <Link prefetch href="/words">
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M16 4H42V34H16Z" fill="#8a6cc4" transform="rotate(8 29 19)" />
                <path d="M7 11H34V44H7Z" fill="#fffafa" />
                <path d="M10 14H31V41H10Z" fill="none" stroke="#e0263f" strokeWidth="1.500" />
                <path d="M15 22H26M15 28H26M15 34H22" stroke="#2b1238" strokeWidth="2.500" strokeLinecap="round" />
              </svg>
              単語帳
              <small>クイズ</small>
            </Link>
          </nav>
          {low && (
            <div className="hy-lowrow">
              {ema}
              {gear}
            </div>
          )}
        </div>
      </div>
      {ways && (
        <Panel title="ほかの戦い方" onShut={onClose}>
          <ModeSwitch />
          <KitRow />
          <button className="hy-way" onClick={() => open("range")}>
            <b>出題範囲</b>
            <span>{booksName(booksOf(currentBook))}</span>
          </button>
          <ul className="hy-ways">
            {(
              [
                ["battle", "退治に行く", "苦手な語・まだの語から10語", true, ""],
                ["weak", "苦手", "苦手の語だけで戦う", weak > 0, `${weak}語`],
                ["recall", "忘れかけ", `今日見直すとよい語。攻撃${RECALL_BOOST}倍`, due > 0, `${due}語`],
                ["keigo", "敬語", "敬語だけで戦う", keigo > 0, `${keigo}語`],
                ["neru", "寝る前の5語", "今日まちがえた語を見て、翌朝に戦う", night > 0, `${night}語`],
              ] as const
            ).map(([v, name, text, on, n]) => (
              <li key={v}>
                <button className="hy-way" disabled={!on} onClick={() => open(v)}>
                  <b>{name}</b>
                  <span>{on ? n : "なし"}</span>
                  <small>{text}</small>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

/** 妖怪の行列：倒した妖怪にはお札、今の相手には灯り。まだ会っていない妖怪は影で見せる */
function Parade({ stage, now }: { stage: number; now: (typeof YOKAI)[number]["id"] }) {
  const here = stage % YOKAI.length;
  return (
    <ol className="hy-parade" aria-label="妖怪の行列">
      {YOKAI.map((x, k) => {
        const met = stage >= k;
        return (
          <li key={x.id} className={k < here ? "hy-past" : k === here ? "hy-now" : ""}>
            <Token yokai={k === here ? now : x.id} dark={!met} />
            <span className="sr-only">
              {met ? x.name : "まだ会っていない妖怪"}
              {k < here ? "（退治した）" : k === here ? "（今の相手）" : ""}
            </span>
          </li>
        );
      })}
      <li className="hy-lap">
        <b>{Math.floor(stage / YOKAI.length) + 2}周目へ</b>
      </li>
    </ol>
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
  const currentBook = useGameBook();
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
  const od = otakeNow(s);
  const items: Spot[] = [
    { id: "otake", name: "大嶽丸", state: od.open ? (s.od.dmg > 0 ? `体力 残り${Math.ceil((od.hp / od.max) * 100)}%` : s.od.n > 0 ? `${s.od.n}回 退治` : "覚醒の角を落とす") : `妖怪あと${OTAKE.from - s.stage}体`, on: od.open && s.od.n === 0, off: !od.open, face: od.open ? "otake" : undefined, body: () => (
      <>
        <p>
          <b>武器の覚醒に使う「鬼神の角」を落とす、とても強い鬼神。</b>
        </p>
        {od.open ? (
          <>
            <div className="hy-hpline">
              <div className="hy-meter hy-hp">
                <i style={{ width: `${(od.hp / od.max) * 100}%` }} />
              </div>
              <span>
                体力 {od.hp}/{od.max}
              </span>
            </div>
            <ol className="od-how">
              {SWORDS.map((x) => (
                <li key={x.name}>
                  <b className="hy-brush">{x.name}</b>
                  {x.ask}
                </li>
              ))}
            </ol>
            <p>札はめくりません。三本の剣が斬りかかってくるので、届く前に答えて受け返します。</p>
            <GearTip kind="otake" />
            <Loot>
              鬼神の角{hornsFor(od.n)}本と霊玉{OTAKE.gem}（今ある角 {hornsOf(s)}本）
            </Loot>
            <Rules>
              <p>
                剣は1本につき{OTAKE.cuts}回、斬りかかってきます。まちがえるか、間に合わないと、身代わりが1枚斬られ、{OTAKE.lives}枚なくなると終わりです。剣が残っているうちは守られていて、1回の攻撃で減らせる体力に上限があります。{OTAKE.need}回受け返すと剣が折れて守りがゆるみ、最後の「とどめ」も強くなります。とどめは、輪に合わせて押すか（最大1.5倍）、言霊で放ちます（3語の意味をタイプ、最大2.5倍。言えた語の数で決まる）。出るのは、もう答えたことのある語が中心です。与えた傷は、倒すまで残ります。倒すたびに体力がふえ、剣も速くなり、もらえる角もふえます。
              </p>
            </Rules>
            <button className="hy-big" disabled={loading} onClick={() => open("otake")}>
              鈴鹿山へ挑む
            </button>
          </>
        ) : (
          <p>妖怪を{OTAKE.from}体倒すと現れます（いま{s.stage}体）。</p>
        )}
        <p className="hy-src">{foeInfo("otake").src}</p>
      </>
    ) },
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
          <p>1戦{BOSS_HAND}語。1枚ごとに持ち時間があり、時間切れになると札が勝手にめくれて連が切れ、その札の攻撃は半分になります。時間切れが{LAMPS}回で負けです。知らない語は、早めにめくって「まだ」にすれば時間切れになりません。タイプでは、打つ分だけ持ち時間が長くなります。1枚で減らせる体力は6分の1まで、奥義なら3分の1までです。その1戦で倒しきれないと体力が元に戻ります。倒すたびに体力が1.5倍になり、霊玉も増えます。</p>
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
                      <p className="od-peril">
                        <b>{PERIL[id].name}</b>
                        {PERIL[id].text}。持ち時間{perilSec(id, n, 0)}秒
                      </p>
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

/** 出題範囲：1冊でも、何冊か混ぜてもよい。「決定」を押すまでは変えない */
function RangePick({ onClose }: { onClose: () => void }) {
  const { progress } = useProgress();
  const now = useGameBook();
  const [, setSettings] = useSettings();
  const [on, setOn] = useState<BookId[]>(() => booksOf(now));
  // 自分の単語だけで戦うには10語いる。ほかの単語帳と混ぜるなら、少なくてもよい
  const short = on.length === 1 && on[0] === "mine" ? GAME_MIN - gameWords() : 0;
  const total = on.reduce((n, b) => n + headwords(b).length, 0);
  return (
    <Sheet title="出題範囲" onClose={onClose}>
      <p className="hy-hint">いくつか選ぶと、混ぜて出題します。</p>
      <ul className="hy-range">
        {BOOKS.filter((b) => b.ready && (b.id !== "mine" || MINE.length > 0)).map((b) => {
          const id = b.id as BookId;
          const ws = headwords(id);
          const k = ws.filter((w) => isKnown(progress.get(w.n))).length;
          return (
            <li key={id}>
              <button
                role="checkbox"
                aria-checked={on.includes(id)}
                // 並びはいつも単語帳の順にそろえる
                onClick={() => setOn((x) => BOOKS.map((o) => o.id as BookId).filter((o) => (o === id ? !x.includes(o) : x.includes(o))))}
              >
                <i className="hy-tick" aria-hidden="true" />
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
      <p className="hy-hint">1戦の10語は、苦手な語・まだの語・しばらく見ていない語から選びます。最後に学習した日が昔の語ほど出やすくなります。</p>
      <div className="hy-rangego">
        <button
          className="hy-big"
          disabled={!on.length || short > 0}
          onClick={() => {
            // ふつうの単語帳で選んでいる本が入っていれば、そちらは変えない
            const { currentBook } = getSettings();
            setSettings({ hyakkiBooks: on.length > 1 ? on : [], currentBook: on.includes(currentBook) ? currentBook : on[0] });
            onClose();
          }}
        >
          {!on.length ? "1冊は選んでください" : short > 0 ? `意味のある語が、あと${short}語いります` : `${on.length > 1 ? `この${on.length}冊` : "この1冊"}に決める`}
          {on.length > 0 && short <= 0 && <small>{total}語</small>}
        </button>
      </div>
    </Sheet>
  );
}
