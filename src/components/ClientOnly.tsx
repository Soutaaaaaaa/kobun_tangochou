"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * サーバーでは中身を作らず、画面が動き出してから出す（アプリの中で移ってきたときは、はじめから出る）。
 * URL の ? 以降や番号で中身が変わる画面を囲む。サーバーの返事がどの条件でも同じになるので、
 * 圏外のときに、端末に残した1つの画面をどの条件でも使える（public/sw.js・src/lib/offline.ts）
 */
export default function ClientOnly({ children }: { children: React.ReactNode }) {
  const on = useSyncExternalStore(never, () => true, () => false);
  return on ? children : null;
}
