"use client";

import { cloudMirror } from "./cloud-store";
import type { QuizDir } from "./distractors";

/**
 * 中断した単語カード・クイズの続き（この端末の localStorage に保存し、ログイン中はアカウントにも保存する：cloud-store）。
 * 1問答えるごとに自動で保存し、最後まで終わったら消す。
 */
type Base = { title: string; href: string; at: number; i: number; total: number };
export type CardSave = Base & {
  kind: "cards";
  words: number[];
  ok: number[];
  ng: number[];
  /** 単語ごとの見出し（「はじめての単語」「3日前に間違えた」など）。続きから再開したときも出すため */
  badges?: Record<number, { text: string; priority: boolean }>;
};
export type QuizSave = Base & {
  kind: "quiz";
  items: { n: number; reason?: string; k?: "priority" | "normal" }[];
  dirs: QuizDir[];
  score: number;
  missed: number[];
};
export type Saved = CardSave | QuizSave;

const PREFIX = "kobun-session:";
const MAX_AGE = 14 * 24 * 3600 * 1000;

export function loadSession(key: string): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(PREFIX + key) || "null") as Saved | null;
    if (!s || Date.now() - s.at > MAX_AGE || s.i <= 0 || s.i >= s.total) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveSession(key: string, s: Omit<CardSave, "at"> | Omit<QuizSave, "at">) {
  try {
    if (s.i >= s.total) {
      localStorage.removeItem(PREFIX + key);
      cloudMirror(PREFIX + key);
    } else {
      const v = { ...s, at: Date.now() };
      localStorage.setItem(PREFIX + key, JSON.stringify(v));
      cloudMirror(PREFIX + key, v);
    }
  } catch {}
}

export function clearSession(key: string) {
  try {
    if (localStorage.getItem(PREFIX + key) === null) return;
    localStorage.removeItem(PREFIX + key);
    cloudMirror(PREFIX + key);
  } catch {}
}

/*
 * 百鬼夜行の戦いの続き（hyakki-fight.ts）。同じ仕組みで保存するが、中断中の学習の一覧には出さない。
 * i: 0 は、更新前のアプリが開いている端末でも、一覧に変な行が出ないようにするため
 */
const GAME = "game-";
export function loadGameSession(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) || "null");
  } catch {
    return null;
  }
}
export function saveGameSession(key: string, value: object) {
  const v = { ...value, i: 0, total: 1, at: Date.now() };
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(v));
  } catch {}
  cloudMirror(PREFIX + key, v);
}
export const clearGameSession = (key: string) => clearSession(key);

/** 中断中の学習の一覧（新しい順） */
export function listSessions(): (Saved & { key: string })[] {
  const out: (Saved & { key: string })[] = [];
  try {
    const names: string[] = [];
    for (let k = 0; k < localStorage.length; k++) names.push(localStorage.key(k) ?? "");
    for (const name of names) {
      if (!name.startsWith(PREFIX) || name.startsWith(PREFIX + GAME)) continue;
      const key = name.slice(PREFIX.length);
      const s = loadSession(key);
      if (s) out.push({ ...s, key });
      else localStorage.removeItem(name);
    }
  } catch {}
  return out.sort((a, b) => b.at - a.at);
}
