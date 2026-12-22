"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOOKS } from "@/lib/books";
import {
  BOSSES, BOSS_HAND, DRAW_WEAPONS, MAX_TR, TREASURE_IDS, BOSS_IDS, BOSS_WEAPON, MAX_LV, RANKS, STAGE_WEAPONS, TREASURES, WEAPONS, WEAPON_IDS, YOKAI, bossMax, canDraw, defeats, freeDraw, gemsOf, learnedTotal,
  loadout, lvOf, powerText, rankOf, trLv, trPower, typable, upCost, useHyakki, vrOf, weaponAtk, yokaiAt, type BossId, type WeaponId,
} from "@/lib/hyakki";
import { isKnown } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { computeStreak, dayKey } from "@/lib/streak";
import { headwords, type BookId } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import Battle from "./Battle";
import Omikuji from "./Omikuji";
import { ItemIcon, ModeSwitch, RankBar, Sheet, VBadge } from "./parts";
import { Portrait, Scene } from "./Scene";

const FONT_ID = "hy-font";
const FONT = "https://fonts.googleapis.com/css2?family=Yuji+Boku&display=swap";

/** 百鬼夜行モードのトップ。戦い・武器・図鑑・出題範囲も、この中で切り替える（端末の「戻る」で一つ前に戻る） */
export default function Hyakki() {
  const view = useSearchParams().get("v") ?? "";
  const boss = BOSS_IDS.find((b) => view === `boss-${b}`);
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
      {view === "battle" || view === "weak" || boss ? (
        <Battle key={`${view}${round}`} weakOnly={view === "weak"} boss={boss} onAgain={() => setRound((r) => r + 1)} onClose={close} />
      ) : view === "boss" ? (
        <Bosses onClose={close} open={open} />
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
  const w = WEAPONS[s.eq];
  const weak = useMemo(() => headwords(currentBook).filter((x) => (hyakkiType ? typable(x) : x.means.length > 0) && progress.get(x.n)?.is_weak).length, [currentBook, hyakkiType, progress]);
  const streak = days ? computeStreak(days).current : 0;
  const goal = prefs?.daily_goal ?? 0;
  const today = dayKey();
  const free = freeDraw(s, today);
  const foes = BOSS_IDS.filter((b) => s.stage >= BOSSES[b].from);
  const fresh = foes.some((b) => s.boss[b] === 0);
  return (
    <>
      <Scene yokai={y.id} />
      <div className="hy-ui">
        <div className="hy-row">
          <span className="hy-chips">
            {streak > 0 && <b>{streak}日連続</b>}
            {goal > 0 && <b>{todayAnswers >= goal ? "今日の目標達成" : `今日 ${todayAnswers}/${goal}`}</b>}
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
              <ItemIcon id={s.eq} v={vrOf(s, s.eq)} />
              装備
              <small>{w.name}</small>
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
              強敵
              <small>{foes.length > 0 ? `${foes.length}体` : "まだいない"}</small>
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

function Arms({ onClose }: { onClose: () => void }) {
  const { s, equip, forge, wear } = useHyakki();
  const gems = gemsOf(s);
  const [tab, setTab] = useState<"w" | "t">("w");
  const [done, setDone] = useState<WeaponId | null>(null);
  // 並びは開いたときに決める（今の装備が先頭、あとは強い順）。押すたびに動かないように
  const [ws] = useState(() => WEAPON_IDS.filter((id) => s.lv[id] > 0).sort((a, b) => Number(b === s.eq) - Number(a === s.eq) || weaponAtk(s, b) - weaponAtk(s, a)));
  const [ts] = useState(() => TREASURE_IDS.filter((id) => s.tr[id] > 0).reverse().sort((a, b) => Number(b === s.tq) - Number(a === s.tq)));
  const yet = WEAPON_IDS.filter((id) => s.lv[id] === 0 && !DRAW_WEAPONS.includes(id));
  return (
    <Sheet title="装備" right={<b>霊玉 {gems}</b>} onClose={onClose}>
      <p className="hy-now-set">
        今の攻撃 <b>{loadout(s).atk}</b>
        <span>
          {WEAPONS[s.eq].name}
          {s.tq && `と${TREASURES[s.tq].name}`}
        </span>
      </p>
      <div className="hy-tabs">
        <button aria-pressed={tab === "w"} onClick={() => setTab("w")}>
          武器 <small>{ws.length}</small>
        </button>
        <button aria-pressed={tab === "t"} onClick={() => setTab("t")}>
          宝物 <small>{ts.length}</small>
        </button>
      </div>
      {tab === "w" ? (
        <ul className="hy-arms">
          {ws.map((id) => {
            const w = WEAPONS[id];
            const lv = lvOf(s, id);
            const on = s.eq === id;
            const cost = upCost(s.lv[id]);
            const v = vrOf(s, id);
            return (
              <li key={id} className={on ? "hy-on" : ""}>
                <ItemIcon id={id} v={v} />
                <div>
                  <h2 className="hy-brush">
                    {w.name}
                    <VBadge v={v} />
                    <small>{w.yomi}</small>
                  </h2>
                  <p className="hy-atk">
                    攻撃 <b key={lv} className={done === id ? "hy-up" : ""}>{weaponAtk(s, id)}</b>
                    <span>
                      {w.luck}　{lv === MAX_LV ? "最高の段" : `${lv}段`}
                    </span>
                  </p>
                  <p>
                    <b>{w.power}</b>
                  </p>
                  <p className="hy-src">{w.src}</p>
                </div>
                <div className="hy-two">
                  <button aria-pressed={on} disabled={on} onClick={() => equip(id)}>
                    {on ? "装備中" : "装備する"}
                  </button>
                  {lv < MAX_LV && (
                    <button
                      disabled={gems < cost}
                      onClick={() => {
                        forge(id);
                        setDone(id);
                      }}
                    >
                      強化 +2<small>霊玉 {cost}</small>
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
      ) : (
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
      <p className="hy-hint">{tab === "w" ? "霊玉は、覚えた1語で2個、妖怪を倒すと30個、強敵を倒すと80個、その日の最初の戦いで20個もらえます。おみくじで同じ武器が出たときも、段が上がります。" : "身につけられる宝物は1つです。おみくじで同じ宝物が出ると、段が上がります。"}</p>
    </Sheet>
  );
}

/** その武器を落とす相手の名前 */
function dropper(id: WeaponId) {
  const b = BOSS_IDS.find((x) => BOSS_WEAPON[x] === id);
  return b ? BOSSES[b].name : YOKAI[STAGE_WEAPONS.indexOf(id) - 1].name;
}

function Bosses({ onClose, open }: { onClose: () => void; open: (v: string) => void }) {
  const { s } = useHyakki();
  const { loading } = useProgress();
  const go = (b: BossId) => open(`boss-${b}`);
  return (
    <Sheet title="強敵" right={<b>攻撃 {loadout(s).atk}</b>} onClose={onClose}>
      <p className="hy-hint">1戦{BOSS_HAND}語。その1戦で倒しきれないと体力が元に戻ります。倒すと、ここでしか手に入らない武器と霊玉80個がもらえます。</p>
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
                    <p>{b.skill}</p>
                    <p className="hy-src">{b.src}</p>
                    <p className="hy-drop">
                      <ItemIcon id={w.id} />
                      {n > 0 ? `${w.name}を手に入れた。次は体力が増える` : `倒すと${w.name}`}
                    </p>
                    <button className="hy-big" disabled={loading} onClick={() => go(id)}>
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
                    <p className="hy-src">{y.src}</p>
                  </>
                ) : (
                  <p>{YOKAI[k - 1].name}を倒すと現れる</p>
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
