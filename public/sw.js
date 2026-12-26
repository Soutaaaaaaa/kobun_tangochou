// 古典学習帳 のサービスワーカー。
// 役割はみっつ:
//  (1) PWA としてインストール可能にするための fetch ハンドラを持つこと
//  (2) 静的ファイル（アイコン・背景・/_next/static）と文字（Google Fonts）をキャッシュして体感を軽くすること
//  (3) 毎日の通知（Web Push）を表示し、押されたらアプリを開くこと
// API・認証・Supabase など、ほかの通信はキャッシュせず必ずネットワークに通す。

// 背景画像などを差し替えたときは数字を上げると、古いキャッシュがまるごと消える。
const CACHE = "kg-static-v3";
const FONTS = "kg-fonts-v1";
const KEEP = [CACHE, FONTS];
// 残しておく数（古い版のファイルがたまり続けないように、古い順に消す）
const LIMIT = { [CACHE]: 400, [FONTS]: 500 };

async function save(name, req, res) {
  const cache = await caches.open(name);
  await cache.put(req, res);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT[name])).map((k) => cache.delete(k)));
}

self.addEventListener("install", (event) => {
  // 新しい SW をすぐ有効化する
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // 古いバージョンのキャッシュを掃除
      const keys = await caches.keys();
      // 端末に残した前の画面が原因で開けなくなった人のために、捨てたあと一度だけ開き直す
      const stuck = keys.some((k) => k.startsWith("kg-pages-"));
      await Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
      if (stuck) for (const w of await self.clients.matchAll({ type: "window" })) w.navigate(w.url).catch(() => {});
    })()
  );
});

// キャッシュ対象は「同一オリジンの GET」かつ「静的アセットのパス」だけ。
function isCacheableStatic(url) {
  if (url.origin !== self.location.origin) return false; // Supabase などは対象外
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
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (req.method !== "GET") return; // 認証・更新系は触らない
  if (url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") return font(event, url);
  if (!isCacheableStatic(url)) return; // API・認証・外部はそのままネットワークへ

  // /_next/static はファイル名に中身のハッシュが入るのでキャッシュ優先でよい。
  // /sky/・アイコン・manifest は同じ名前のまま中身を差し替えるので、
  // キャッシュを返しつつ裏で取り直す（次に開いたときには新しい版になる）。
  const hashed = url.pathname.startsWith("/_next/static/");
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) {
        if (!hashed) {
          event.waitUntil(
            fetch(req)
              .then((res) => (res && res.ok ? cache.put(req, res.clone()) : undefined))
              .catch(() => {})
          );
        }
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok) event.waitUntil(save(CACHE, req, res.clone()));
        return res;
      } catch (e) {
        const fallback = await cache.match(req);
        if (fallback) return fallback;
        throw e;
      }
    })()
  );
});

// ---------- 文字 ----------
/** 文字のファイルは名前ごとに中身が変わらないので、残してあればそれを使う。一覧（CSS）は、返しつつ裏で取り直す */
function font(event, url) {
  const req = event.request;
  // どのサイトの返事か確かめられる形（cors）のものだけ残す
  if (req.mode !== "cors") return;
  const load = () =>
    fetch(req).then((res) => {
      if (res.ok) event.waitUntil(save(FONTS, req.url, res.clone()).catch(() => {}));
      return res;
    });
  event.respondWith(
    (async () => {
      const hit = await caches.open(FONTS).then((c) => c.match(req.url, { ignoreVary: true }));
      if (!hit) return load();
      if (url.hostname === "fonts.googleapis.com") event.waitUntil(load().catch(() => {}));
      return hit;
    })()
  );
}

// ---------- 毎日の通知 ----------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "古典学習帳", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "古典学習帳";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || "kg",
      renotify: true,
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  // 別のサイトの URL が来ても、このアプリのトップを開く
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/";
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          await w.focus();
          if ("navigate" in w) await w.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
