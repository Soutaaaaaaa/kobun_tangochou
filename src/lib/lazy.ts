"use client";

/**
 * あとから読み込む画面の部品は、必ずここに書いて、ここから使う。
 * 同じ部品でも import() を別の場所に書くと別のファイルになり、圏外用に用意した方（offline.ts）と、画面が使う方が食いちがう
 * （12-26：圏外で助動詞・敬語ドリルが開けなかった）。
 */
export const loadGame = () => import("@/components/hyakki/Hyakki");
export const loadCharms = () => import("@/components/hyakki/Charms");
export const loadCharmGet = () => import("@/components/hyakki/CharmGet");

export const loadAllParts = () => Promise.all([loadGame(), loadCharms(), loadCharmGet()]);
