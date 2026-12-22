"use client";

import { memo } from "react";
import type { WeaponId, YokaiId } from "@/lib/hyakki-save";
import "./hyakki.css";
import { CITY, DEFS, SKY, WEAPON_ART, YOKAI_ART } from "./art";

export type Pose = "" | "hit" | "eat" | "gone";

/** 絵の倍率と、妖怪の顔のあたりの高さ（画面の px） */
export const sceneScale = (w: number, h: number) => Math.min(w / 390, h / 800);
export const BOSS_Y = 200;

const html = (s: string) => ({ __html: s });
const back = html(DEFS + SKY);
const front = html(CITY);

/** 都の夕暮れと妖怪。poseKey が変わるたびに pose の動きをする */
export const Scene = memo(function Scene({ yokai, pose = "", poseKey = 0, rage = false }: { yokai: YokaiId; pose?: Pose; poseKey?: number; rage?: boolean }) {
  return (
    <svg className={`hy-scene ${rage ? "hy-rage" : ""}`} viewBox="0 0 390 800" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <g dangerouslySetInnerHTML={back} />
      {/* 動きをやり直すために、奇数回と偶数回で同じ動きの別名を使う（絵を作り直さない） */}
      <g className={`hy-boss ${pose ? `hy-${pose}${pose === "gone" ? "" : poseKey % 2}` : ""}`}>
        <g className="hy-breath" dangerouslySetInnerHTML={html(YOKAI_ART[yokai])} />
      </g>
      <g dangerouslySetInnerHTML={front} />
    </svg>
  );
});

/** 図鑑・設定の見本に使う、妖怪だけの小さな絵 */
export function Portrait({ yokai, dark, className = "" }: { yokai: YokaiId; dark?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 390 390" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g dangerouslySetInnerHTML={back} />
      <g style={dark ? { filter: "brightness(0)", opacity: 0.8 } : undefined} dangerouslySetInnerHTML={html(YOKAI_ART[yokai])} />
    </svg>
  );
}

export function WeaponIcon({ id, dark, className = "" }: { id: WeaponId; dark?: boolean; className?: string }) {
  return <svg className={className} viewBox="-6 -6 132 132" aria-hidden="true" style={dark ? { filter: "brightness(0)", opacity: 0.55 } : undefined} dangerouslySetInnerHTML={html(WEAPON_ART[id])} />;
}
