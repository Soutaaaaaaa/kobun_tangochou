"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOOKS } from "@/lib/books";
import {
  MAX_LV, RANKS, WEAPONS, WEAPON_IDS, YOKAI, atkOf, defeats, gemsOf, learnedTotal, rankOf, upCost, useHyakki, yokaiAt, type WeaponId,
} from "@/lib/hyakki";
import { isKnown, type ProgressMap } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { computeStreak } from "@/lib/streak";
import { headwords, type BookId } from "@/lib/words";
import { useProgress } from "../ProgressProvider";
import Battle from "./Battle";
import { Portrait, Scene, WeaponIcon } from "./Scene";

const FONT_ID = "hy-font";
const FONT = "https://fonts.googleapis.com/css2?family=Yuji+Boku&display=swap";

/** 百鬼夜行モードのトップ。戦い・武器・図鑑・出題範囲も、この中で切り替える（端末の「戻る」で一つ前に戻る） */
export default function Hyakki() {
  const view = useSearchParams().get("v") ?? "";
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
      {view === "battle" || view === "weak" ? (
        <Battle key={`${view}${round}`} weakOnly={view === "weak"} onAgain={() => setRound((r) => r + 1)} onClose={close} />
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

/** 官位と、次の位までの長さ */
export function RankBar({ progress }: { progress: ProgressMap }) {
  const r = rankOf(learnedTotal(progress));
  return (
    <div className="hy-rank">
      <b>{r.name}</b>
      <div className="hy-meter">
        <i style={{ width: `${r.pct * 100}%` }} />
      </div>
      <span>{r.next ? `あと${r.left}語で${r.next}` : "最高位"}</span>
    </div>
  );
}

function Home({ open }: { open: (v: string) => void }) {
  const { progress, loading, days, prefs, todayAnswers } = useProgress();
  const [{ currentBook }] = useSettings();
  const { s } = useHyakki();
  const y = yokaiAt(s.stage);
  const left = Math.max(1, y.max - s.dmg);
  const w = WEAPONS[s.eq];
  const weak = useMemo(() => headwords(currentBook).filter((x) => x.means.length > 0 && progress.get(x.n)?.is_weak).length, [currentBook, progress]);
  const streak = days ? computeStreak(days).current : 0;
  const goal = prefs?.daily_goal ?? 0;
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
              <WeaponIcon id={s.eq} />
              武器
              <small>{w.name}</small>
            </button>
            <button onClick={() => open("zukan")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M9.5 8h6M9.5 12h6" fill="none" stroke="#ffd9a0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              図鑑
              <small>退治 {s.stage}</small>
            </button>
            <Link prefetch href="/words">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h11v13H4zM8 7V4h12v13h-5" fill="none" stroke="#ffd9a0" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              単語帳
              <small>クイズ・一覧</small>
            </Link>
          </nav>
        </div>
      </div>
    </>
  );
}

function Sheet({ title, right, onClose, children }: { title: string; right?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="hy-sheet">
      <header>
        <button onClick={onClose} className="hy-back">
          戻る
        </button>
        <h1 className="hy-brush">{title}</h1>
        <span className="hy-right">{right}</span>
      </header>
      <main>{children}</main>
    </div>
  );
}

function Arms({ onClose }: { onClose: () => void }) {
  const { s, equip, forge } = useHyakki();
  const gems = gemsOf(s);
  const [done, setDone] = useState<WeaponId | null>(null);
  return (
    <Sheet title="武器" right={<b>霊玉 {gems}</b>} onClose={onClose}>
      <ul className="hy-arms">
        {WEAPON_IDS.map((id, k) => {
          const w = WEAPONS[id];
          const lv = s.lv[id];
          const on = s.eq === id;
          if (lv === 0)
            return (
              <li key={id} className="hy-locked">
                <WeaponIcon id={id} dark />
                <div>
                  <h2 className="hy-brush">？？？</h2>
                  <p>{YOKAI[k - 1].name}を倒すと手に入る</p>
                </div>
              </li>
            );
          const cost = upCost(lv);
          return (
            <li key={id} className={on ? "hy-on" : ""}>
              <WeaponIcon id={id} />
              <div>
                <h2 className="hy-brush">
                  {w.name}
                  <small>{w.yomi}</small>
                </h2>
                <p className="hy-atk">
                  攻撃 <b key={lv} className={done === id ? "hy-up" : ""}>{atkOf(id, lv)}</b>
                  <span>{lv === MAX_LV ? "最高まで強化ずみ" : `${lv}段`}</span>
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
      </ul>
      <p className="hy-hint">霊玉は、覚えた1語で2個、妖怪を倒すと30個、その日の最初の戦いで20個もらえます。</p>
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
