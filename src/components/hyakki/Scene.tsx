"use client";

import { memo } from "react";
import type { BossId, WeaponId, YokaiId } from "@/lib/hyakki-save";
import "./hyakki.css";
import { CITY, DEFS, SKY, WEAPON_ART, YOKAI_ART } from "./art";
import { BOSS_ART, DEFS2, WEAPON_ART2 } from "./art2";

export type FoeId = YokaiId | BossId;
const FOE_ART: Record<FoeId, string> = { ...YOKAI_ART, ...BOSS_ART };

export type Pose = "" | "hit" | "eat" | "gone" | "come";

/** 絵の倍率と、妖怪の顔のあたりの高さ（画面の px） */
export const sceneScale = (w: number, h: number) => Math.min(w / 390, h / 800);
export const BOSS_Y = 200;

const html = (s: string) => ({ __html: s });
const back = html(DEFS + DEFS2 + SKY);
const front = html(CITY);

/** 都の夕暮れと妖怪。poseKey が変わるたびに pose の動きをする */
export const Scene = memo(function Scene({ yokai, pose = "", poseKey = 0, rage = false }: { yokai: FoeId; pose?: Pose; poseKey?: number; rage?: boolean }) {
  return (
    <svg className={`hy-scene ${rage ? "hy-rage" : ""}`} viewBox="0 0 390 800" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <g dangerouslySetInnerHTML={back} />
      {/* 動きをやり直すために、奇数回と偶数回で同じ動きの別名を使う（絵を作り直さない） */}
      <g className={`hy-boss ${pose ? `hy-${pose}${pose === "gone" ? "" : poseKey % 2}` : ""}`}>
        <g className="hy-breath" dangerouslySetInnerHTML={html(FOE_ART[yokai])} />
      </g>
      <g dangerouslySetInnerHTML={front} />
    </svg>
  );
});

/** 図鑑・設定の見本に使う、妖怪だけの小さな絵 */
export function Portrait({ yokai, dark, className = "" }: { yokai: FoeId; dark?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 390 390" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g dangerouslySetInnerHTML={back} />
      <g style={dark ? { filter: "brightness(0)", opacity: 0.8 } : undefined} dangerouslySetInnerHTML={html(FOE_ART[yokai])} />
    </svg>
  );
}

export function WeaponIcon({ id, dark, className = "" }: { id: WeaponId; dark?: boolean; className?: string }) {
  return <svg className={className} viewBox="-6 -6 132 132" aria-hidden="true" style={dark ? { filter: "brightness(0) invert(.45)", opacity: 0.6 } : undefined} dangerouslySetInnerHTML={html(WEAPON_ART[id] ?? WEAPON_ART2[id] ?? "")} />;
}
