"use client";

import { useEffect, useRef, useState } from "react";
import { WEAPONS, awake, ougiOf, vrOf, weaponAtk, yokaiAt, type HyakkiSave, type WeaponId } from "@/lib/hyakki";
import { buzz } from "@/lib/settings";
import { makeFx, type Fx } from "./fx";
import { OUGI_FX } from "./ougi-fx";
import { ItemIcon, calm } from "./parts";
import { placeOf } from "./places";
import { BOSS_Y, Scene, sceneScale } from "./Scene";

/** おみくじで引いた武器の試し斬り。今の妖怪を相手に、奥義と会心を見る（体力も記録も変わらない） */
export default function Trial({ s, id, onClose }: { s: HyakkiSave; id: WeaponId; onClose: () => void }) {
  const w = WEAPONS[id];
  const y = yokaiAt(s.stage);
  const ougi = ougiOf(id, awake(s, id));
  const dmg = Math.round(weaponAtk(s, id) * w.crit * ougi.mul * ougi.crit);
  const [k, setK] = useState(0);
  const [step, setStep] = useState<"" | "ougi" | "hit">("");
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Fx | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const f = makeFx(canvas.current!, calm());
    fx.current = f;
    const ts = timers.current;
    box.current?.focus({ preventScroll: true });
    return () => {
      f.stop();
      ts.forEach(clearTimeout);
    };
  }, []);
  const go = () => {
    if (step === "ougi") return;
    const el = box.current!;
    const u = sceneScale(el.clientWidth, el.clientHeight);
    const [x, h] = [el.clientWidth / 2, BOSS_Y * u];
    buzz([30, 40, 90]);
    setK((n) => n + 1);
    setStep("ougi");
    fx.current?.ougi(OUGI_FX[id], x, h, u, w.color);
    timers.current.push(
      setTimeout(() => {
        setStep("hit");
        buzz([40, 60, 120]);
        fx.current?.slash(x, h, u, true, w.color, w.bow ? { x: x - 60 * u, y: el.clientHeight * 0.6 } : null);
        fx.current?.burst(x, h, 60, ["#fff", w.color, "#ffd0a8"], 8);
      }, 950),
    );
  };
  return (
    <div ref={box} className="hy-try" role="dialog" aria-modal="true" aria-label={`${w.name}の試し斬り`} tabIndex={-1}>
      <Scene yokai={y.id} place={placeOf(y.id, s.stage, s.stage)} pose={step === "hit" ? "hit" : ""} poseKey={k} />
      <canvas ref={canvas} className="hy-fx" aria-hidden="true" />
      <div className="hy-ui">
        <p className="hy-try-top">試し斬り　妖怪の体力は減りません</p>
        <div className="hy-try-mid" role="status">
          {step && <b key={`o${k}`} className="hy-try-ougi hy-brush">{ougi.name}</b>}
          {step === "hit" && (
            <span key={`d${k}`} className="hy-try-dmg">
              {dmg}
              <small>奥義と会心が重なったとき</small>
            </span>
          )}
        </div>
        <div key={k} className={`hy-try-arm ${step ? (w.bow ? "hy-try-shot" : "hy-try-cut") : ""}`}>
          <ItemIcon id={id} v={vrOf(s, id)} up={awake(s, id)} bare />
        </div>
        <h2 className="hy-brush">{w.name}</h2>
        <div className="hy-try-foot">
          <button className="hy-line" onClick={onClose}>
            戻る
          </button>
          <button className="hy-big" disabled={step === "ougi"} onClick={go}>
            {step === "hit" ? "もう一度" : w.bow ? "射る" : "斬る"}
          </button>
        </div>
      </div>
    </div>
  );
}
