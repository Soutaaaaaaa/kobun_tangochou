"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOOKS } from "@/lib/books";
import {
  AWAKE, BOSSES, BOSS_HAND, BOSS_IDS, BOSS_WEAPON, DRAW_WEAPONS, GHOST, MAX_LV, MAX_TR, QUEST_ALL, QUEST_GEM, RAID, RAIDS, RANKS, SETS, STAGE_WEAPONS, TOWER, TOWER_TOP, TREASURES, TREASURE_IDS, TRICK, WEAK, WEAK_MUL, WEAPONS, WEAPON_IDS, YOKAI,
  awake, bossGem, bossMax, canDraw, defeats, foeInfo, freeDraw, gemsOf, ghostToday, ghostsIn, hasEx, isWeakTo, learnedTotal, loadout, lvOf, ougiOf, ownItem, powerText, questCount, questsOf, raidNow, rankOf, setFull, towerAt, trLv, trPower,
  typable, upCost, useHyakki, vrOf, weaponAtk, weaponName, yokaiAt, type FoeId, type WeaponId,
} from "@/lib/hyakki";
import { isKnown } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { headwords, type BookId } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import Battle, { type BattleKind } from "./Battle";
import Omikuji from "./Omikuji";
import { ItemIcon, ModeSwitch, OnceSwitch, RankBar, Sheet, VBadge } from "./parts";
import { Portrait, Scene } from "./Scene";

const FONT_ID = "hy-font";
const FONT = "https://fonts.googleapis.com/css2?family=Yuji+Boku&display=swap";

/** 戦いの画面の名前（?v=…）と、戦い方 */
const FIGHTS: Record<string, BattleKind | undefined> = { battle: "", weak: "weak", ghost: "ghost", ex: "ex", tower: "tower", raid: "raid", "boss-nue": "nue", "boss-shuten": "shuten", "boss-orochi": "orochi" };

/** 百鬼夜行モードのトップ。戦い・武器・図鑑・出題範囲も、この中で切り替える（端末の「戻る」で一つ前に戻る） */
export default function Hyakki() {
  const view = useSearchParams().get("v") ?? "";
  const kind = FIGHTS[view];
  const pushed = useRef(0);
  const [round, setRound] = useState(0);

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

  // この画面のあいだだけ、上端の帯をかくして背景を夕暮れの色にする。題字の筆文字もここで読み込む
  useLayoutEffect(() => {
    document.documentElement.dataset.game = "1";
    if (!document.getElementById(FONT_ID)) {
      const l = document.createElement("link");
      l.id = FONT_ID;
      l.rel = "stylesheet";
      l.href = FONT;
      document.head.append(l);
    }
    return () => {
      delete document.documentElement.dataset.game;
    };
  }, []);

  return (
    <div className="hy">
      {kind !== undefined ? (
        <Battle key={`${view}${round}`} kind={kind} onAgain={() => setRound((r) => r + 1)} onClose={close} />
      ) : view === "boss" ? (
        <Challenge onClose={close} open={open} />
      ) : view === "quest" ? (
        <Quests onClose={close} />
      ) : view === "omikuji" ? (
        <Omikuji onClose={close} />
      ) : view === "arms" ? (
        <Arms onClose={close} />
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
  const { progress, loading, days, prefs, todayAnswers } = useProgress();
  const [{ currentBook, hyakkiType }] = useSettings();
  const { s } = useHyakki();
  const y = yokaiAt(s.stage);
  const left = Math.max(1, y.max - s.dmg);
  const weak = useMemo(() => headwords(currentBook).filter((x) => (hyakkiType ? typable(x) : x.means.length > 0) && progress.get(x.n)?.is_weak).length, [currentBook, hyakkiType, progress]);
  const streak = days ? computeStreak(days).current : 0;
  const goal = prefs?.daily_goal ?? 0;
  const today = dayKey();
  const free = freeDraw(s, today);
  const foes = BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from);
  const raid = raidNow(s, today);
  const fresh = foes.some((b) => s.boss[b] === 0) || (!raid.dead && raid.day !== today);
  const quests = questsOf(today);
  const done = quests.filter((q) => questCount(s, today, q) >= q.goal).length;
  return (
    <>
      <Scene yokai={y.id} />
      <div className="hy-ui">
        <div className="hy-row">
          <span className="hy-chips">
            {streak > 0 && <b>{streak}日連続</b>}
            {goal > 0 && <b>{todayAnswers >= goal ? "今日の目標達成" : `今日 ${todayAnswers}/${goal}`}</b>}
            <button onClick={() => open("quest")}>依頼 {done}/{quests.length}</button>
          </span>
          <Link prefetch href="/settings" className="hy-gear">
            設定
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
          <FoeNote foe={y.id} open={open} />
          <RankBar progress={progress} />
          <ModeSwitch />
          <button className="hy-big" disabled={loading} onClick={() => open("battle")}>
            退治に行く<small>10語</small>
          </button>
          <div className="hy-two">
            <button onClick={() => open("range")}>{BOOKS.find((b) => b.id === currentBook)?.name}</button>
            <button disabled={loading || weak === 0} onClick={() => open("weak")}>
              {loading ? "苦手で戦う" : weak > 0 ? `苦手${weak}語で戦う` : "苦手はなし"}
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

/** 今の妖怪の弱点としかけ。弱点の武器を持っているのに装備していなければ、装備の画面へ行ける */
function FoeNote({ foe, open }: { foe: FoeId; open: (v: string) => void }) {
  const { s } = useHyakki();
  const on = isWeakTo(s, foe);
  const can = !on && WEAK[foe].ids.some((id) => s.lv[id] > 0);
  const t = TRICK[foe as keyof typeof TRICK];
  return (
    <p className="hy-foenote">
      <span className={on ? "hy-sharp" : ""}>
        弱点　{WEAK[foe].name}
        {on && `（攻撃${WEAK_MUL}倍）`}
      </span>
      {can && <button onClick={() => open("arms")}>持ちかえる</button>}
      {t && <span className="hy-trick">しかけ　{t.text}</span>}
    </p>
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
          const n = questCount(s, today, q);
          return (
            <li key={q.id} className={n >= q.goal ? "hy-on" : ""}>
              <b>{q.text}</b>
              <span>{n >= q.goal ? "果たした" : `${n}/${q.goal}`}</span>
              <div className="hy-meter">
                <i style={{ width: `${(n / q.goal) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="hy-hint">
        1つ果たすと霊玉{QUEST_GEM}個、3つとも果たすと、さらに{QUEST_ALL}個もらえます。依頼は毎日変わります。例文の戦いと大妖怪は「挑戦」から行けます。
      </p>
    </Sheet>
  );
}

const TABS = [["w", "武器"], ["t", "宝物"], ["s", "組"]] as const;
function Arms({ onClose }: { onClose: () => void }) {
  const { s, equip, second, forge, awaken, wear } = useHyakki();
  const gems = gemsOf(s);
  const [tab, setTab] = useState<"w" | "t" | "s">("w");
  const [done, setDone] = useState<WeaponId | null>(null);
  const kit = loadout(s);
  const foe = yokaiAt(s.stage);
  const good = (id: WeaponId) => WEAK[foe.id].ids.includes(id);
  // 並びは開いたときに決める（今の装備が先頭、次に今の妖怪の弱点、あとは強い順）。押すたびに動かないように
  const [ws] = useState(() => {
    const top = (id: WeaponId) => (id === s.eq ? 3 : id === s.eq2 ? 2 : good(id) ? 1 : 0);
    return WEAPON_IDS.filter((id) => s.lv[id] > 0).sort((a, b) => top(b) - top(a) || weaponAtk(s, b) - weaponAtk(s, a));
  });
  const [ts] = useState(() => TREASURE_IDS.filter((id) => s.tr[id] > 0).reverse().sort((a, b) => Number(b === s.tq) - Number(a === s.tq)));
  const yet = WEAPON_IDS.filter((id) => s.lv[id] === 0 && !DRAW_WEAPONS.includes(id));
  const sets = SETS.filter((x) => setFull(s, x)).length;
  return (
    <Sheet title="装備" right={<b>霊玉 {gems}</b>} onClose={onClose}>
      <div className="hy-now-set">
        <p>
          今の攻撃 <b>{kit.atk}</b>
        </p>
        <p>
          {weaponName(s, s.eq)}
          {s.eq2 && `と${weaponName(s, s.eq2)}`}
          {s.tq && `、${TREASURES[s.tq].name}`}
        </p>
        <p>
          武器と宝物{kit.plain}、蔵の力+{kit.store}%{kit.set > 0 && `、組+${kit.set}%`}
        </p>
      </div>
      <div className="hy-tabs hy-tabs3">
        {TABS.map(([k, name]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {name} <small>{k === "w" ? ws.length : k === "t" ? ts.length : `${sets}/${SETS.length}`}</small>
          </button>
        ))}
      </div>
      {tab === "w" && (
        <ul className="hy-arms">
          {ws.map((id) => {
            const w = WEAPONS[id];
            const lv = lvOf(s, id);
            const on = s.eq === id;
            const on2 = s.eq2 === id;
            const cost = upCost(s.lv[id]);
            const v = vrOf(s, id);
            const up = awake(s, id);
            const o = ougiOf(id, up);
            return (
              <li key={id} className={on || on2 ? "hy-on" : ""}>
                <ItemIcon id={id} v={v} up={up} />
                <div>
                  <h2 className="hy-brush">
                    {weaponName(s, id)}
                    <VBadge v={v} />
                    <small>{w.yomi}</small>
                  </h2>
                  <p className="hy-atk">
                    攻撃 <b key={`${lv}${up}`} className={done === id ? "hy-up" : ""}>{weaponAtk(s, id)}</b>
                    <span>
                      {w.luck}　{up ? "覚醒" : lv === MAX_LV ? "最高の段" : `${lv}段`}
                    </span>
                  </p>
                  {good(id) && <p className="hy-good">今の妖怪（{foe.name}）の弱点</p>}
                  <p>
                    <b className="hy-kata">{w.kata}</b>
                    <b>{w.power}{up && `。会心の倍率+${AWAKE.crit}`}</b>
                  </p>
                  <p>
                    奥義「{o.name}」　{o.text}
                  </p>
                  <p className="hy-src">{w.src}</p>
                </div>
                <div className="hy-two hy-three">
                  <button aria-pressed={on} disabled={on} onClick={() => equip(id)}>
                    1本目
                  </button>
                  <button aria-pressed={on2} disabled={on} onClick={() => second(id)}>
                    2本目
                  </button>
                  {lv < MAX_LV ? (
                    <button
                      disabled={gems < cost}
                      onClick={() => {
                        forge(id);
                        setDone(id);
                      }}
                    >
                      強化 +2<small>霊玉 {cost}</small>
                    </button>
                  ) : (
                    <button
                      disabled={up || gems < AWAKE.cost}
                      onClick={() => {
                        awaken(id);
                        setDone(id);
                      }}
                    >
                      {up ? "覚醒した" : "覚醒"}
                      {!up && <small>霊玉 {AWAKE.cost}</small>}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {yet.map((id) => (
            <li key={id} className="hy-locked">
              <ItemIcon id={id} dark />
              <div>
                <h2 className="hy-brush">？？？</h2>
                <p>{dropper(id)}を倒すと手に入る</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {tab === "t" && (
        <ul className="hy-arms hy-trs">
          {ts.map((id) => {
            const x = TREASURES[id];
            const on = s.tq === id;
            const v = vrOf(s, id);
            return (
              <li key={id} className={on ? "hy-on" : ""}>
                <ItemIcon id={id} v={v} />
                <div>
                  <h2 className="hy-brush">
                    {x.name}
                    <VBadge v={v} />
                    <small>{x.yomi}</small>
                  </h2>
                  <p>
                    {x.luck}　{trLv(s, id) === MAX_TR ? "最高の段" : `${trLv(s, id)}段`}
                  </p>
                  <p>
                    <b>{powerText(trPower(s, id))}</b>
                  </p>
                  <p className="hy-src">{x.src}</p>
                  <button className="hy-line" aria-pressed={on} disabled={on} onClick={() => wear(id)}>
                    {on ? "身につけている" : "身につける"}
                  </button>
                </div>
              </li>
            );
          })}
          {ts.length === 0 && <li className="hy-none">宝物は、おみくじで手に入ります。1つ身につけると強くなります。</li>}
        </ul>
      )}
      {tab === "s" && (
        <ul className="hy-sets">
          {[...SETS].sort((a, b) => Number(setFull(s, b)) - Number(setFull(s, a))).map((x) => {
            const n = x.ids.filter((id) => ownItem(s, id)).length;
            const ok = n === x.ids.length;
            return (
              <li key={x.id} className={ok ? "hy-on" : ""}>
                <h2 className="hy-brush">
                  {x.name}
                  <small>{ok ? "そろった" : `${n}/${x.ids.length}`}</small>
                </h2>
                <p>
                  <b>{powerText(x.power)}</b>
                </p>
                <div>
                  {x.ids.map((id) => (
                    <figure key={id} className={ownItem(s, id) ? "" : "hy-locked"}>
                      <ItemIcon id={id} v={vrOf(s, id)} dark={!ownItem(s, id)} />
                      <figcaption>{id in WEAPONS ? WEAPONS[id as WeaponId].name : TREASURES[id as keyof typeof TREASURES].name}</figcaption>
                    </figure>
                  ))}
                </div>
                <p className="hy-src">{x.src}</p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hy-hint">
        {tab === "w"
          ? "攻撃の数字は1本目のものを使い、強みは2本とも効きます。奥義は1本目のものです。どちらかが弱点の武器なら、攻撃が2倍になります。蔵の力は、武器か宝物を1種類持つごとに1%上がります（金の版はさらに1%、ダイヤの版は2%）。"
          : tab === "t"
            ? "身につけられる宝物は1つです。おみくじで同じ宝物が出ると、段が上がります。"
            : "全部持っていれば、装備していなくても力が付きます。いくつそろえても、全部足されます。"}
      </p>
      {tab === "w" && <p className="hy-hint">霊玉は、覚えた1語で2個、妖怪を倒すと30個、その日の最初の戦いで20個もらえます。強敵・百物語・大妖怪・依頼でももらえます。</p>}
    </Sheet>
  );
}

/** その武器を落とす相手の名前 */
function dropper(id: WeaponId) {
  const b = BOSS_IDS.find((x) => BOSS_WEAPON[x] === id);
  return b ? BOSSES[b].name : YOKAI[STAGE_WEAPONS.indexOf(id) - 1].name;
}

/** 挑戦：百物語・大妖怪・怨霊・例文・強敵 */
function Challenge({ onClose, open }: { onClose: () => void; open: (v: string) => void }) {
  const { s } = useHyakki();
  const { loading, progress } = useProgress();
  const [{ currentBook }] = useSettings();
  const today = dayKey();
  const raid = raidNow(s, today);
  const souls = useMemo(() => ghostsIn(s, currentBook, progress), [s, currentBook, progress]);
  const due = souls.filter((x) => !ghostToday(s, x.w.n, today));
  const exs = useMemo(() => headwords(currentBook).some(hasEx), [currentBook]);
  const n = s.tower + 1;
  const next = n <= TOWER_TOP ? towerAt(n) : null;
  const ten = Math.ceil(n / 10) * 10;
  return (
    <Sheet title="挑戦" right={<b>攻撃 {loadout(s).atk}</b>} onClose={onClose}>
      <section className="hy-chal">
        <h2 className="hy-brush">
          百物語<small>{s.tower}話まで終えた</small>
        </h2>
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
            <p>
              弱点　{WEAK[next.id].name}
              {isWeakTo(s, next.id) && "（装備中）"}
            </p>
            <p className="hy-src">
              1話終えるごとに灯が1つ消えて、妖怪が強くなります。1戦10語のうちに倒しきれば次の話へ。負けても失うものはありません。答え方は「タイプ」だけです。
            </p>
            <p className="hy-src">
              初めて終えた話で霊玉{TOWER.gem}個。第{ten}話で{TOWER.ten}個。
            </p>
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
      </section>

      <section className="hy-chal">
        <h2 className="hy-brush">
          今週の大妖怪<small>あと{raid.left}日</small>
        </h2>
        <Portrait yokai={raid.foe.id} />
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
        <p>
          弱点　{WEAK[raid.foe.id].name}
          {isWeakTo(s, raid.foe.id) && "（装備中）"}
        </p>
        <p className="hy-src">{raid.foe.src}</p>
        {raid.dead ? (
          <p>
            <b>退治した。次の大妖怪は月曜日に現れる。</b>
          </p>
        ) : (
          <>
            <p className="hy-src">
              減らした体力は1週間そのまま残ります。毎日の1戦目は攻撃{RAID.first}倍。体力が4分の1減るごとに霊玉{RAID.quarter}個、倒すとさらに{RAID.kill}個。
            </p>
            <ModeSwitch />
            <button className="hy-big" disabled={loading} onClick={() => open("raid")}>
              {raid.day === today ? "もう一度挑む" : `挑む（今日は攻撃${RAID.first}倍）`}
            </button>
          </>
        )}
      </section>

      <section className="hy-chal">
        <h2 className="hy-brush">
          怨霊<small>{souls.length}語</small>
        </h2>
        <p className="hy-src">
          {GHOST.miss}回以上まちがえて、まだ苦手の語です。日をあけて{GHOST.days}回正解すると成仏して、霊玉{GHOST.gem}個になります。ふつうの戦いにも出てきます。
        </p>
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
        <button className="hy-big" disabled={loading || due.length === 0} onClick={() => open("ghost")}>
          {souls.length === 0 ? "怨霊はいない" : due.length === 0 ? "続きは明日" : `怨霊${Math.min(10, due.length)}語と戦う`}
        </button>
      </section>

      <section className="hy-chal">
        <h2 className="hy-brush">例文の戦い</h2>
        <p className="hy-src">例文の中で、語の意味を考えます。めくると訳が出ます。攻撃は1.2倍で、相手はいつもの妖怪です。答え方は「カード」だけです。</p>
        <button className="hy-big" disabled={loading || !exs} onClick={() => open("ex")}>
          例文で戦う
        </button>
      </section>

      <section className="hy-chal">
        <h2 className="hy-brush">強敵</h2>
        <p className="hy-src">1戦{BOSS_HAND}語。その1戦で倒しきれないと体力が元に戻ります。倒すと、ここでしか手に入らない武器と霊玉がもらえます。倒すたびに体力が1.5倍になり、霊玉も増えます。</p>
        <ModeSwitch />
      </section>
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
                    <p>
                      弱点　{WEAK[id].name}
                      {isWeakTo(s, id) && "（装備中）"}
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
    </Sheet>
  );
}

function Zukan({ onClose }: { onClose: () => void }) {
  const { progress } = useProgress();
  const { s } = useHyakki();
  const r = rankOf(learnedTotal(progress));
  return (
    <Sheet title="図鑑" right={<b>退治 {s.stage}</b>} onClose={onClose}>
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
