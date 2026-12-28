"use client";

import { memo, useEffect, useState } from "react";
import type { FoeId } from "@/lib/hyakki-data";
import "./hyakki.css";
import { CLOUDS_BACK, CLOUDS_FRONT, DEFS, SKY, SKY_RED } from "./art";
import { FOE_ART, FOE_LAYERS, HUE } from "./foes";
import { PLACES, type Place } from "./places";

export type Pose = "" | "hit" | "eat" | "gone" | "come";

/** 絵の倍率と、妖怪の顔のあたりの高さ（画面の px） */
export const sceneScale = (w: number, h: number) => Math.min(w / 390, h / 800);
export const BOSS_Y = 200;

const html = (s: string) => ({ __html: s });
const red = html(SKY_RED);
const LANDS = Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, { sky: html(p.sky), land: html(p.land) }])) as Record<Place, Record<"sky" | "land", { __html: string }>>;
const cloudsBack = html(CLOUDS_BACK);
const cloudsFront = html(CLOUDS_FRONT);
const still = html(DEFS + SKY + CLOUDS_BACK);

const Boss = memo(function Boss({ yokai }: { yokai: FoeId }) {
  return (
    <div className="hy-breath">
      {FOE_LAYERS[yokai].map((l, i) => (
        <div key={yokai + i} className={l.flip ? "hy-flip" : ""}>
          <svg viewBox="0 0 390 480" className={l.move ? `hy-${l.move}` : ""} style={l.style} dangerouslySetInnerHTML={html(l.art)} />
        </div>
      ))}
    </div>
  );
});

/**
 * 夕暮れの都・山・海と、妖怪。poseKey が変わるたびに pose の動きをする。
 * SVG の中の一部だけを動かすと、iPhone では毎コマ画面全体を描き直して重くなる。
 * そこで動く物（雲・妖怪の部分）は1つずつ別の SVG にして、SVG そのものを動かす（描くのは最初の1回だけ）
 */
export const Scene = memo(function Scene({ yokai, pose = "", poseKey = 0, rage = false, gold = false, place = "miyako" }: { yokai: FoeId; place?: Place; pose?: Pose; poseKey?: number; rage?: boolean; gold?: boolean }) {
  // 当たった瞬間だけ、目をつぶる
  const [wince, setWince] = useState(false);
  useEffect(() => {
    if (pose !== "hit" && pose !== "gone") return setWince(false);
    setWince(true);
    const t = setTimeout(() => setWince(false), pose === "gone" ? 2000 : 420);
    return () => clearTimeout(t);
  }, [pose, poseKey]);
  return (
    <div className={`hy-scene ${rage ? "hy-rage" : ""} ${gold ? "hy-kin" : ""} ${wince ? "hy-wince" : ""}`} aria-hidden="true">
      <svg className="hy-ground" viewBox="0 0 390 800" preserveAspectRatio="xMidYMin meet" dangerouslySetInnerHTML={LANDS[place].sky} />
      <svg className="hy-ground hy-red" viewBox="0 0 390 800" preserveAspectRatio="xMidYMin meet" dangerouslySetInnerHTML={red} />
      <i className="hy-tint" style={{ "--c": HUE[yokai][3] } as React.CSSProperties} />
      <svg className="hy-cloud" viewBox="0 70 390 260" style={{ "--y": 70 } as React.CSSProperties} dangerouslySetInnerHTML={cloudsBack} />
      {/* 動きをやり直すために、奇数回と偶数回で同じ動きの別名を使う（絵を作り直さない） */}
      <div className={`hy-boss ${pose ? `hy-${pose}${pose === "gone" ? "" : poseKey % 2}` : ""}`}>
        <Boss yokai={yokai} />
      </div>
      <svg className="hy-ground" viewBox="0 0 390 800" preserveAspectRatio="xMidYMin meet" dangerouslySetInnerHTML={LANDS[place].land} />
      <svg className="hy-cloud" viewBox="0 440 390 260" style={{ "--y": 440 } as React.CSSProperties} dangerouslySetInnerHTML={cloudsFront} />
    </div>
  );
});

/** 月を背にした妖怪だけの、軽い絵（図鑑の札と、トップの行列）。月と光は hyakki.css の .hy-token。dark＝まだ会っていない影 */
export function Token({ yokai, dark }: { yokai: FoeId; dark?: boolean }) {
  return (
    <span className="hy-token" style={{ "--c": dark ? "#5a4a70" : HUE[yokai][3] } as React.CSSProperties} aria-hidden="true">
      <svg viewBox="10 20 370 370" style={dark ? { filter: "brightness(0)", opacity: 0.75 } : undefined} dangerouslySetInnerHTML={html(FOE_ART[yokai])} />
    </span>
  );
}

/** 図鑑・設定の見本に使う、妖怪だけの小さな絵（動かさない） */
export function Portrait({ yokai, dark, className = "" }: { yokai: FoeId; dark?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 390 390" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g dangerouslySetInnerHTML={still} />
      <g style={dark ? { filter: "brightness(0)", opacity: 0.8 } : undefined} dangerouslySetInnerHTML={html(FOE_ART[yokai])} />
    </svg>
  );
}
