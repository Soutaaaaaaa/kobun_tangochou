"use client";

import { useEffect, useRef } from "react";
import { simulatePetal } from "@/lib/petal-sim";

const COUNT = 14;

/** 花びらごとの見た目（大きさ・色・濃さ）。表示のたびに変わらないよう固定 */
// サーバーとブラウザで同じ値になるよう、整数だけで作る
const LOOKS = Array.from({ length: COUNT }, (_, k) => {
  const r = (n: number) => (((k + 1) * 7919 + n * 104729) % 997) / 997;
  const w = 9 + 5.5 * r(1);
  return { w, h: w * 1.15, color: k % 3, opacity: 0.6 + 0.28 * r(2) };
});

/**
 * 夜桜の手前の花びら。1枚ずつ、毎回ちがう軌跡を計算して落とす（同じ動きのくり返しにしない）。
 * 動かすのは transform だけ（Web Animations で、描画は GPU 任せ）。
 * 夜桜の見た目のとき・動きを減らす設定でないときだけ動かす（百鬼夜行では背景が見えないので止める）。
 */
export default function YozakuraPetals() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const els = Array.from(box.current?.children ?? []) as HTMLElement[];
    const anims = new Map<HTMLElement, Animation>();
    const timers: number[] = [];
    let running = false;

    const active = () => root.dataset.theme === "yozakura" && root.dataset.motion !== "reduce" && !root.dataset.game && !reduceMq.matches;

    /** 次に落とす花びらの軌跡。飛んでいるあいだに1つ先に作っておき、落とす瞬間の計算を減らす */
    let ready: ReturnType<typeof plan> | null = null;
    const plan = (area: HTMLDivElement) => {
      const W = area.clientWidth || window.innerWidth;
      const H = area.clientHeight || window.innerHeight;
      // 風で少し左へ流されるので、右へはみ出したところからも落とす
      const frames = simulatePetal({ x0: -20 + Math.random() * (W + 80), y0: -30, yEnd: H + 30, step: 1 / 10 });
      const T = frames[frames.length - 1].t || 1;
      const kf = frames.map((f) => ({
        offset: f.t / T,
        transform: `translate3d(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px,0) rotate(${f.spin.toFixed(1)}deg) rotate3d(1,.35,0,${(62 * Math.sin((f.flip * Math.PI) / 180)).toFixed(1)}deg)`,
      }));
      return { kf, T };
    };
    const fly = (el: HTMLElement, first: boolean) => {
      const area = box.current;
      if (!running || !area) return;
      const { kf, T } = ready ?? plan(area);
      ready = null;
      if (!first) timers.push(window.setTimeout(() => (ready ??= plan(area)), 1500));
      const a = el.animate(kf, { duration: T * 1000, easing: "linear", fill: "both" });
      // 開いたときから画面のあちこちに花びらがあるように、最初は途中から
      if (first) a.currentTime = Math.random() * T * 1000 * 0.92;
      a.onfinish = () => fly(el, false);
      anims.get(el)?.cancel();
      anims.set(el, a);
    };

    const start = () => {
      if (running) return;
      running = true;
      // 計算をまとめて行うと一瞬止まるので、1枚ずつ少しずつ
      els.forEach((el, k) => timers.push(window.setTimeout(() => fly(el, true), k * 40)));
    };
    const stop = () => {
      running = false;
      timers.splice(0).forEach((t) => clearTimeout(t));
      anims.forEach((a) => {
        a.onfinish = null;
        a.cancel();
      });
      anims.clear();
    };
    const sync = () => (active() ? start() : stop());

    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-motion", "data-game"] });
    reduceMq.addEventListener?.("change", sync);
    return () => {
      mo.disconnect();
      reduceMq.removeEventListener?.("change", sync);
      stop();
    };
  }, []);

  return (
    <div ref={box} className="yz-petals">
      {LOOKS.map((p, k) => (
        <b
          key={k}
          style={{
            width: `${p.w.toFixed(1)}px`,
            height: `${p.h.toFixed(1)}px`,
            margin: `${(-p.h / 2).toFixed(1)}px 0 0 ${(-p.w / 2).toFixed(1)}px`,
            opacity: Number(p.opacity.toFixed(2)),
            backgroundImage: `var(--yz-pc${p.color})`,
          }}
        />
      ))}
    </div>
  );
}
