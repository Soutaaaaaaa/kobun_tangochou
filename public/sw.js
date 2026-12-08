// 古典学習帳 のサービスワーカー。
// 役割はふたつ:
//  (1) PWA としてインストール可能にするための fetch ハンドラを持つこと
//  (2) 静的ファイル（アイコン・背景・/_next/static）だけをキャッシュして体感を軽くすること
// ページ本体・API・認証・Supabase など外部通信はキャッシュせず必ずネットワークに通す。

const CACHE = "kg-static-v1";

self.addEventListener("install", (event) => {
  // 新しい SW をすぐ有効化する
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // 古いバージョンのキャッシュを掃除
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// キャッシュ対象は「同一オリジンの GET」かつ「静的アセットのパス」だけ。
function isCacheableStatic(url) {
  if (url.origin !== self.location.origin) return false; // Supabase・Google Fonts などは対象外
  const p = url.pathname;
  return (
    p.startsWith("/_next/static/") ||
    p.startsWith("/sky/") ||
    p.startsWith("/icon") ||
    p.startsWith("/apple-icon") ||
    p === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // 認証・更新系は触らない

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (!isCacheableStatic(url)) return; // ページ・API・認証・外部はそのままネットワークへ

  // キャッシュ優先（無ければ取得して保存）。失敗時はネットワークにフォールバック。
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        const fallback = await cache.match(req);
        if (fallback) return fallback;
        throw e;
      }
    })()
  );
});
