// 古典学習帳 のサービスワーカー。
// 役割はよっつ:
//  (1) PWA としてインストール可能にするための fetch ハンドラを持つこと
//  (2) 静的ファイル（アイコン・背景・/_next/static）と文字（Google Fonts）をキャッシュして体感を軽くすること
//  (3) 通信が弱いときと圏外のときだけ、前に開いた画面の骨組みを先に出すこと（学習記録は入っていない。記録は画面の中で読み込む）
//  (4) 毎日の通知（Web Push）を表示し、押されたらアプリを開くこと
// API・認証・Supabase など、ほかの通信はキャッシュせず必ずネットワークに通す。

// 背景画像などを差し替えたときは数字を上げると、古いキャッシュがまるごと消える。
const CACHE = "kg-static-v3";
const FONTS = "kg-fonts-v1";
// 画面の骨組み。src/lib/offline.ts も書き、RSC は layout.tsx（版が変わったとき）も消すので、名前をそろえる
const PAGES = "kg-pages-v3";
// 新しい版に読み込み直すときの印（src/lib/offline.ts の FRESH）
const FRESH = "/__fresh";
const RSC = "kg-rsc-v1";
const KEEP = [CACHE, FONTS, PAGES, RSC];
// 画面の返事をこれだけ待っても来なければ、前に開いたときの骨組みを出す（ミリ秒）
const PATIENCE = 400;
// 残しておく数（古い版のファイルがたまり続けないように、古い順に消す）
const LIMIT = { [CACHE]: 400, [FONTS]: 500, [PAGES]: 40, [RSC]: 80 };

/** 部品を取ってくる。通信が一瞬切れただけなら、少しあけてもう2回まで試す（1つでも届かないと画面が出ないため） */
async function steady(req) {
  for (const ms of [600, 2000]) {
    try {
      return await fetch(req.clone());
    } catch (e) {
      if (!self.navigator.onLine) throw e;
      await new Promise((ok) => setTimeout(ok, ms));
    }
  }
  return fetch(req);
}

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
      await Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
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
  if (req.method !== "GET") {
    // ログイン・ログアウト・名前の変更：前の人の画面が残らないよう、骨組みを捨てる。通信そのものには触らない
    if (url.origin === self.location.origin) event.waitUntil(forget());
    return;
  }
  if (url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") return font(event, url);
  if (url.origin === self.location.origin && !url.pathname.startsWith("/api/") && !/^\/(login|signup)/.test(url.pathname)) {
    if (req.mode === "navigate") return page(event, url);
    if (req.headers.get("RSC") === "1" && url.searchParams.has("_rsc")) return part(event);
  }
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
        const res = await (hashed ? steady(req) : fetch(req));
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

// ---------- 画面の骨組み ----------
// 捨てたあとに、捨てる前に頼んだ返事を残さないための番号
let era = 0;
async function forget() {
  era++;
  await Promise.all([caches.delete(PAGES), caches.delete(RSC)]);
}

/** 残す名前。? 以降がちがっても骨組みは同じ。セクションは番号だけがちがうので、1つの見本を使う */
const pageKey = (url) => (/^\/section\/[\w%.-]+$/.test(url.pathname) ? "/section/kg-any" : url.pathname);

/** 残してある画面（なければ undefined） */
async function kept(url) {
  const key = pageKey(url);
  const old = await caches.open(PAGES).then((c) => c.match(key));
  if (!old || !key.endsWith("kg-any")) return old;
  const id = url.pathname.slice("/section/".length);
  return new Response((await old.text()).replaceAll("kg-any", id), { headers: { "content-type": "text/html; charset=utf-8" } });
}

/** 画面を残す。使うファイルが全部そろってから残す（公開のあとに古いファイルが無くなっても、残した画面は開けるように） */
async function keepPage(url, res, at) {
  const html = await res.clone().text();
  const files = [...new Set(html.match(/\/_next\/static\/[\w./%()\[\]~-]+?\.(?:js|css)/g) || [])];
  const cache = await caches.open(CACHE);
  const lacks = async () => (await Promise.all(files.map((f) => cache.match(f)))).some((x) => !x);
  // 画面が自分で読み込んでいる最中なら、同じものを二重に頼まないように待つ
  if (await lacks()) await new Promise((ok) => setTimeout(ok, 6000));
  await Promise.all(
    files.map(async (f) => {
      if (await cache.match(f)) return;
      const r = await fetch(f);
      if (!r.ok) throw new Error(f);
      await cache.put(f, r);
    })
  );
  if (at === era) await save(PAGES, url.pathname, res);
}

/**
 * 画面を開くとき。ふだんは必ず新しいものを待ち、PATIENCE を過ぎたときと圏外のときだけ、残してある骨組みを出す。
 * 残すのは、いつも開くトップだけ（ほかの画面は src/lib/offline.ts が、電波のあるうちにまとめて残す）
 */
function page(event, url) {
  const at = era;
  const net = fetch(event.request);
  event.waitUntil(
    net
      .then((res) => {
        // ログインが切れていた
        if (res.type === "opaqueredirect" || res.redirected) return forget();
        if (res.ok && url.pathname === "/" && !url.search) return keepPage(url, res.clone(), at);
      })
      .catch(() => {})
  );
  event.respondWith(
    (async () => {
      const pages = await caches.open(PAGES);
      const old = await kept(url);
      // 新しい版に読み込み直すとき（VersionWatch）は、遅くても新しいものを待つ
      const fresh = await pages.match(FRESH);
      if (fresh) await pages.delete(FRESH);
      try {
        if (!old) return await net;
        const late = new Promise((ok) => setTimeout(() => ok(null), fresh ? 20000 : PATIENCE));
        const res = await Promise.race([net, late]);
        // サーバーの一時的な失敗のときも、残してある骨組みを出す
        return res && res.status < 500 ? res : old;
      } catch (e) {
        if (old) return old;
        // 圏外で、その画面を残していない：トップへ
        if (url.pathname !== "/" && (await pages.match("/"))) return Response.redirect("/", 302);
        throw e;
      }
    })()
  );
}

/** 画面を移るとき。中身は版が同じなら毎回同じなので、残してあればすぐ返す（_rsc は、今の画面と行き先から Next.js が決める番号） */
function part(event) {
  const req = event.request;
  const at = era;
  event.respondWith(
    (async () => {
      const hit = await caches.open(RSC).then((c) => c.match(req.url, { ignoreVary: true }));
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && !res.redirected && (res.headers.get("content-type") || "").startsWith("text/x-component")) {
        const copy = res.clone();
        event.waitUntil(copy.blob().then((b) => (at === era ? save(RSC, req.url, new Response(b, { headers: copy.headers })) : undefined)).catch(() => {}));
      }
      return res;
    })()
  );
}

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
