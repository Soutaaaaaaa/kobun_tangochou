"use client";

import { FONTS_CORE, FONTS_GAME, FONT_V } from "./font-files";
import { loadAllParts } from "./lazy";

/**
 * 圏外でも全部の画面を開けるように、電波のあるうちに画面の骨組みと部品を端末に残しておく。
 * 出すのは public/sw.js（下の名前は sw.js とそろえる）。学習記録は入っていない（記録は snapshot.ts・outbox.ts）。
 */
export const PAGES = "kg-pages-v3";
export const RSC = "kg-rsc-v1";
const STATIC = "kg-static-v3";
/** この印があるあいだは、前の画面を先に出さずに新しい画面を待つ（sw.js） */
export const FRESH = "/__fresh";
const READY = "/__ready";
const BUILT = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** /section/kg-any は、どのセクションにも使う見本（sw.js が番号を入れかえる） */
const PATHS = ["/", "/study", "/words", "/review", "/recall", "/weak", "/random", "/mix", "/grammar", "/timeattack", "/calendar", "/settings", "/settings/updates", "/account", "/mine", "/section/kg-any"];

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** 足りない部品だけを取ってくる */
async function fill(files: Iterable<string>) {
  const cache = await caches.open(STATIC);
  for (const f of files) {
    if (await cache.match(f)) continue;
    // ふだんの読み込みのじゃまをしないように、あとまわしで取る
    // x-kg-fill：sw.js は手を出さない（通すと、sw.js とここで同じ物を2回保存する）
    const r = await fetch(f, { priority: "low", headers: { "x-kg-fill": "1" } });
    if (!r.ok) throw new Error(f);
    await cache.put(f, r);
  }
}

/** 書体（src/app/fonts.css）。なくても端末の書体で読めるので、画面の用意のあとに取る。百鬼夜行の筆文字は、そのモードのときだけ */
async function fillFonts() {
  await fill([...FONTS_CORE, ...(document.documentElement.dataset.hyakki ? FONTS_GAME : [])]);
  localStorage.setItem("kobun-fonts", FONT_V);
}

let busy = false;
/** 用意する。版と人ごとに1回だけで、途中で切れたら次に続きから。そろっているときは、欠けた部品がないかだけを見る */
export async function prepareOffline(userId: string) {
  if (busy || BUILT === "dev" || !("caches" in window) || !navigator.serviceWorker || !navigator.onLine) return;
  busy = true;
  try {
    const tag = `${BUILT}:${userId}`;
    const pages = await caches.open(PAGES);
    const mark = (await (await pages.match(READY))?.json()) as { tag: string; files: string[] } | undefined;
    if (mark?.tag === tag) {
      await fill(mark.files);
      return await fillFonts();
    }
    const files = new Set<string>();
    const add = (html: string) => {
      for (const f of html.match(/\/_next\/static\/[\w./%()[\]~-]+?\.(?:js|css)/g) ?? []) files.add(f);
    };
    for (const path of PATHS) {
      const old = await pages.match(path);
      if (old?.headers.get("x-kg") === tag) {
        add(await old.text());
        continue;
      }
      const res = await fetch(path, { cache: "no-store" });
      const html = await res.text();
      // ログインが切れた・ちょうど新しい版が公開された：混ざらないように、ここでやめる
      if (!res.ok || res.redirected || !html.includes(BUILT)) return;
      add(html);
      await fill(files);
      await pages.put(path, new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "x-kg": tag } }));
      await wait(150);
    }
    // あとから読み込む部品（ゲームの画面）
    performance.setResourceTimingBufferSize?.(2000);
    await loadAllParts();
    for (const e of performance.getEntriesByType("resource")) {
      const u = new URL(e.name);
      if (u.origin === location.origin && u.pathname.startsWith("/_next/static/")) files.add(u.pathname);
    }
    // 途中で消えた部品がないか、最後にもう一度全部を見る
    await fill(files);
    await pages.put(READY, new Response(JSON.stringify({ tag, files: [...files] })));
    await fillFonts();
  } catch {
    // 途中で切れた。次に開いたときに続きから
  } finally {
    busy = false;
  }
}

/** 圏外で使う用意ができているか（設定の画面に出す） */
export async function offlineReady() {
  try {
    const mark = await (await caches.open(PAGES)).match(READY);
    return !!mark && ((await mark.json()) as { tag: string }).tag.startsWith(`${BUILT}:`);
  } catch {
    return false;
  }
}

/** 次に送ったり読んだりしてみる時まで待つ：電波が戻ったとき・アプリに戻ったとき・30秒後 */
export function nextChance(): Promise<void> {
  return new Promise((ok) => {
    const done = () => {
      clearTimeout(t);
      window.removeEventListener("online", done);
      document.removeEventListener("visibilitychange", seen);
      ok();
    };
    const seen = () => document.visibilityState === "visible" && done();
    const t = setTimeout(done, 30000);
    window.addEventListener("online", done);
    document.addEventListener("visibilitychange", seen);
  });
}
