"use client";

import { useCallback, useSyncExternalStore } from "react";
import { gameBook, isBookId, type BookId } from "./words";

/**
 * 表示・学習の設定。このブラウザの localStorage に置き、ログイン中はアカウント（kg_prefs.settings）にも保存して
 * どの端末でも同じにする（つなぐのは ProgressProvider）。保存できない環境（プライベートモードなど）では既定値で動く。
 */
export type Settings = {
  /** 覚え方のコツを表示する */
  showTips: boolean;
  /** 中断した学習を開いたとき：ask＝毎回たずねる、resume＝自動で続きから、fresh＝いつも最初から */
  resumeMode: ResumeMode;
  /** トップ画面で選んでいる単語帳 */
  currentBook: BookId;
  /** 古文単語315：関連語（関・同・反・類）もカードやクイズに出す */
  includeRelated: boolean;
  /** 見た目：system＝端末に合わせる、light、dark、space＝宇宙、washi＝和紙、sakura＝桜、matcha＝抹茶、sumi＝墨、yozakura＝夜桜、yuki＝雪 */
  theme: Theme;
  /** 文字の大きさ（画面全体の拡大率） */
  fontSize: FontSize;
  /** アニメーションを減らす（端末の設定とは別に、このアプリだけ止める） */
  reduceMotion: boolean;
  /** クイズ：正解したら少し待って自動で次の問題へ */
  autoNext: boolean;
  /** 正解・不正解で端末を振動させる（対応端末のみ） */
  haptics: boolean;
  /** 百鬼夜行モード：トップを妖怪退治のゲームにする */
  hyakki: boolean;
  /** 百鬼夜行で混ぜて使う単語帳（2冊以上。空なら currentBook だけ） */
  hyakkiBooks: BookId[];
  /** 百鬼夜行の戦い方：true＝意味をタイプする、false＝カード */
  hyakkiType: boolean;
  /** 「タイプ」で、1回まちがえたらその語は「まだ」になる（一発勝負） */
  hyakkiOnce: boolean;
  /** 決まった形で使う意味に、答える前からその形（「さま（を）変ふ」で）を出す */
  showForms: boolean;
  /** 答える前に、意味がいくつあるかを出さない（カードの表・タイムアタック・百鬼夜行） */
  hideCount: boolean;
  /** 百鬼夜行の片手モード：ボタンを、その手の親指が届く下側に集める */
  oneHand: OneHand;
};
export type OneHand = "off" | "right" | "left";
export type Theme = "system" | "light" | "dark" | "space" | "washi" | "sakura" | "matcha" | "sumi" | "yozakura" | "yuki";
export const THEMES: Theme[] = ["system", "light", "dark", "space", "washi", "sakura", "matcha", "sumi", "yozakura", "yuki"];
export type FontSize = "s" | "m" | "l" | "xl";
export const FONT_SIZES: FontSize[] = ["s", "m", "l", "xl"];
export type ResumeMode = "ask" | "resume" | "fresh";
export const DEFAULTS: Settings = {
  showTips: true,
  resumeMode: "ask",
  currentBook: "kobun400",
  includeRelated: false,
  theme: "system",
  fontSize: "m",
  reduceMotion: false,
  autoNext: false,
  haptics: true,
  hyakki: false,
  hyakkiBooks: [],
  hyakkiType: false,
  hyakkiOnce: false,
  showForms: false,
  hideCount: false,
  oneHand: "off",
};
export const SETTINGS_KEY = "kobun-settings";
const KEY = SETTINGS_KEY;

let cache: Settings | null = null;
const listeners = new Set<() => void>();

/** 保存された値（localStorage やアカウント）を、今の形に直す。知らない項目・おかしな値は捨てる */
export function sanitize(input: unknown): Partial<Settings> {
  const raw = (input && typeof input === "object" && !Array.isArray(input) ? { ...input } : {}) as Record<string, unknown>;
  // 以前の「確認する オン／オフ」の設定を引き継ぐ
  if (raw.resumeMode === undefined && raw.askResume === false) raw.resumeMode = "resume";
  const out: Partial<Settings> = {};
  const bools = ["showTips", "includeRelated", "reduceMotion", "autoNext", "haptics", "hyakki", "hyakkiType", "hyakkiOnce", "showForms", "hideCount"] as const;
  for (const k of bools) if (typeof raw[k] === "boolean") out[k] = raw[k] as boolean;
  if (raw.oneHand === "off" || raw.oneHand === "right" || raw.oneHand === "left") out.oneHand = raw.oneHand;
  if (raw.resumeMode === "ask" || raw.resumeMode === "resume" || raw.resumeMode === "fresh") out.resumeMode = raw.resumeMode;
  if (typeof raw.currentBook === "string" && isBookId(raw.currentBook)) out.currentBook = raw.currentBook;
  if (Array.isArray(raw.hyakkiBooks)) out.hyakkiBooks = [...new Set(raw.hyakkiBooks.filter(isBookId))];
  if (THEMES.includes(raw.theme as Theme)) out.theme = raw.theme as Theme;
  if (FONT_SIZES.includes(raw.fontSize as FontSize)) out.fontSize = raw.fontSize as FontSize;
  return out;
}

function read(): Settings {
  if (cache) return cache;
  try {
    cache = { ...DEFAULTS, ...sanitize(JSON.parse(localStorage.getItem(KEY) || "{}")) };
  } catch {
    cache = DEFAULTS;
  }
  return cache!;
}

function write(next: Settings) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

/* ---------- アカウントとの同期 ---------- */
let saver: ((s: Settings) => void) | null = null;
/** アカウントの設定を読み込む前に、この端末で変えたか */
let changedBeforeSync = false;

/**
 * この端末で変えたのに、まだアカウントに保存できていない印（変えた時刻）。localStorage に置くので、
 * 変えてすぐ閉じた・読み込み直したときにも残る。次に開いたときは、アカウントの古い設定で上書きせず、
 * この端末の設定を保存し直す
 */
const UNSAVED_KEY = "kobun-settings-unsaved";
function markUnsaved() {
  try {
    localStorage.setItem(UNSAVED_KEY, String(Date.now()));
  } catch {}
}
/** まだ保存できていない変更があれば、その印（保存が終わったら clearSettingsUnsaved に渡す） */
export function settingsUnsavedMark(): string | null {
  try {
    return localStorage.getItem(UNSAVED_KEY);
  } catch {
    return null;
  }
}
/** 保存が終わったら印を消す。保存しているあいだにまた変えていたら（印が新しくなっていたら）残す */
export function clearSettingsUnsaved(mark: string | null) {
  try {
    if (mark !== null && localStorage.getItem(UNSAVED_KEY) === mark) localStorage.removeItem(UNSAVED_KEY);
  } catch {}
}

/** 設定が変わるたびに呼ぶ保存処理を登録する（null で外す） */
export function setSettingsSaver(fn: ((s: Settings) => void) | null) {
  saver = fn;
  if (!fn) changedBeforeSync = false;
}
/** アカウントの設定を読み込む前に、この端末で設定を変えたか（変えていたら、こちらを優先して保存する） */
export const settingsChangedBeforeSync = () => changedBeforeSync || settingsUnsavedMark() !== null;
/** アカウントに保存されていた設定をこの端末に反映する（保存し直しはしない） */
export function applyRemoteSettings(remote: unknown) {
  const next = { ...DEFAULTS, ...sanitize(remote) };
  // 同じ内容なら何もしない（アプリに戻るたびに、設定を使う画面が全部描き直されるのを防ぐ）
  if (JSON.stringify(next) !== JSON.stringify(read())) write(next);
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** 振動（設定でオフのとき・対応していない端末では何もしない） */
export function buzz(pattern: number | number[]) {
  if (!read().haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}

/** フックの外（useEffect の中など）で今の設定を読む */
export const getSettings = (): Settings => read();

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const s = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const set = useCallback((patch: Partial<Settings>) => {
    const next = { ...read(), ...patch };
    write(next);
    markUnsaved();
    if (saver) saver(next);
    else changedBeforeSync = true;
  }, []);
  return [s, set];
}

/** 百鬼夜行の出題範囲（混ぜているときは "kobun400+taikei" の形） */
export function useGameBook() {
  const [{ currentBook, hyakkiBooks }] = useSettings();
  return gameBook(currentBook, hyakkiBooks);
}
