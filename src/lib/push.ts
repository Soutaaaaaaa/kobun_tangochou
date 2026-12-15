"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * 古典学習帳の毎日の通知（Web Push）。
 * 鍵（VAPID の公開鍵）は環境変数 NEXT_PUBLIC_VAPID_PUBLIC_KEY。
 * Supabase の Edge Function の Secrets の VAPID_PUBLIC_KEY と同じ値にする。
 */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport =
  /** 使える */
  | "ok"
  /** このブラウザは通知に非対応 */
  | "unsupported"
  /** iPhone・iPad：ホーム画面に追加したアプリからだけ使える */
  | "ios-needs-install"
  /** アプリ側の鍵が未設定 */
  | "no-key";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return ios && !standalone ? "ios-needs-install" : "unsupported";
  }
  if (!VAPID_PUBLIC_KEY) return "no-key";
  return "ok";
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** 通知を許可してもらい、この端末を登録する。失敗したら理由の文を返す */
export async function enablePush(supabase: SupabaseClient): Promise<string | null> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "通知が許可されませんでした。端末やブラウザの設定で、このアプリの通知を許可してください。";
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await supabase.rpc("kg_save_push_subscription", { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
    if (error) return `通知の登録を保存できませんでした。（${error.message}）`;
    return null;
  } catch (e) {
    return `通知を登録できませんでした。（${(e as Error).message}）`;
  }
}

/** この端末の登録を外す（ほかの端末はそのまま） */
export async function disablePush(supabase: SupabaseClient): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.from("kg_push_subscriptions").delete().eq("endpoint", sub.endpoint);
    await sub.unsubscribe();
  } catch {}
}

/** この端末がいま登録されているか */
export async function isSubscribed(): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted";
  } catch {
    return false;
  }
}

/** テスト通知を送る（この人の登録済みの端末すべてに届く） */
export async function sendTestPush(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke("bq-send-reminders", { body: { test: true, app: "kg" } });
  if (error) return `テスト通知を送れませんでした。（${error.message}）`;
  if (!data?.sent) return "送り先の端末が見つかりませんでした。もう一度「通知をオンにする」を押してください。";
  return null;
}
