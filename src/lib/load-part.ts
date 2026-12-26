"use client";

import { nextChance } from "./offline";

/** 画面の部品の読み込みに失敗したか（通信が切れた・公開のあとで古い部品が無くなった） */
export const isLoadFailure = (e: unknown) =>
  e instanceof Error && (e.name === "ChunkLoadError" || /Loading (CSS )?chunk|dynamically imported module|Importing a module/i.test(e.message));

/** 画面の部品を読み込む。通信が切れて失敗したら、つながるまで待って何度でも試す（2回目からは onWait で知らせる） */
export async function loadPart<T>(get: () => Promise<T>, onWait: () => void = () => {}): Promise<T> {
  for (let k = 0; ; k++) {
    try {
      return await get();
    } catch (e) {
      // 通信が原因でない失敗と、つながっているのに何度も読めないとき（古い部品が無くなった）は、エラーの画面に任せる
      if (!isLoadFailure(e) || (k >= 3 && navigator.onLine)) throw e;
      onWait();
      await Promise.race([nextChance(), new Promise((ok) => setTimeout(ok, navigator.onLine ? Math.min(1000 * 2 ** k, 15000) : 30000))]);
    }
  }
}
