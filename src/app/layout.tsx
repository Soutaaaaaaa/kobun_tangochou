import { BAR_CONTENT, BAR_META_ID } from "@/lib/theme-bar";
import { SUPABASE_URL } from "@/lib/supabase/env";
import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import { FONTS_FIRST, FONTS_FIRST_GAME, FONT_V } from "@/lib/font-files";
import ThemeSync from "@/components/ThemeSync";
import YozakuraPetals from "@/components/YozakuraPetals";
import NavTracker from "@/components/NavTracker";
import FontLoader from "@/components/FontLoader";
import VersionWatch from "@/components/VersionWatch";
import ViewportFix from "@/components/ViewportFix";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

/** 画面が出る前に見た目を決める（ちらつき防止）。保存先は lib/settings.ts と同じ */
// 画面上端の色（theme-color）も、ここで先に決める。iPhone のホーム画面のアプリは、開いたときの色をそのまま使い続けることがあるため
const THEME_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("kobun-settings")||"{}"),d=document.documentElement.dataset,b=${JSON.stringify(BAR_CONTENT)}[s.theme];if(["light","dark","space","washi","sakura","matcha","sumi","yozakura","yuki"].indexOf(s.theme)>=0)d.theme=s.theme;if(b){var m=document.createElement("meta");m.name="theme-color";m.id="${BAR_META_ID}";m.content=b;document.head.prepend(m)}if(["s","l","xl"].indexOf(s.fontSize)>=0)d.fs=s.fontSize;if(s.reduceMotion)d.motion="reduce";if(s.hyakki)d.hyakki="1";if(localStorage.getItem("kobun-goal-seen")==="1")d.goal="1"}catch(e){}`;

/** 書体が端末にもう入っていれば（印は lib/offline.ts）、画面が出る前から読み始める。まだなら、画面が動き出してから使う分だけを読む（FontLoader） */
const FONT_SCRIPT = `try{if(localStorage.getItem("kobun-fonts")===${JSON.stringify(FONT_V)}){var d=document.documentElement.dataset;d.fonts="1";(d.hyakki?${JSON.stringify(FONTS_FIRST_GAME)}:${JSON.stringify(FONTS_FIRST)}).forEach(function(h){var l=document.createElement("link");l.rel="preload";l.as="font";l.type="font/woff2";l.crossOrigin="";l.href=h;document.head.appendChild(l)})}}catch(e){}`;

/** 版が変わったら、前の版の画面の部品（public/sw.js の RSC）を捨てる。画面が動き出す前に済ませる */
const BUILD_SCRIPT = `try{var b=${JSON.stringify(process.env.NEXT_PUBLIC_BUILD_ID ?? "dev")};if(localStorage.getItem("kobun-build")!==b){window.caches&&caches.delete("kg-rsc-v1");localStorage.setItem("kobun-build",b)}}catch(e){}`;

export const metadata: Metadata = {
  title: "古典学習帳",
  description: "古文単語・漢文の単語カード・四択クイズ・今日の復習",
  // ホーム画面に置いたときのアイコン（Android は manifest、iOS は apple-icon を使う）
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-icon-180.png",
  },
  // iOS でホーム画面から開いたときにフルスクリーンのアプリとして起動する
  appleWebApp: {
    capable: true,
    title: "古典学習帳",
    // 時計の部分までアプリの画面を広げ、色はアプリ（.status-strip）が塗る。
    // iPhone は開いたあとに theme-color を変えても、この部分の色を変えないため
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 横画面に回したとき iOS Safari がページを勝手に拡大し、縦に戻しても
  // 拡大が残るのを防ぐ（＝常に等倍）。iOS ではアクセシビリティのピンチ拡大は使える。
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1f29" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: FONT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: BUILD_SCRIPT }} />
        {SUPABASE_URL && <link rel="preconnect" href={SUPABASE_URL} crossOrigin="" />}
      </head>
      <body className="font-body text-[15px] leading-relaxed">
        <div className="status-strip" aria-hidden />
        <ThemeSync />
        <NavTracker />
        <ViewportFix />
        <FontLoader />
        <VersionWatch />
        <ServiceWorkerRegister />
        {/* 宇宙の見た目のときだけ表示される夜空（それ以外は CSS で非表示） */}
        <div className="space-sky" aria-hidden="true">
          <i className="sky-nebula" />
          <i className="sky-far" />
          <i className="sky-near" />
          <i className="sky-twinkle" />
          <i className="sky-shoot" />
          <i className="sky-shoot b" />
          <i className="sky-shoot c" />
        </div>
        {/* 夜桜・雪の見た目のときだけ表示される背景 */}
        <div className="yozakura-sky" aria-hidden="true">
          <i className="yz-moon" />
          <i className="yz-far" />
          <i className="yz-scene" />
          <i className="yz-lanterns" />
          <i className="yz-branch" />
          {/* 手前の花びら：1枚ずつ、毎回ちがう軌跡で舞い落ちる */}
          <YozakuraPetals />
        </div>
        <div className="yuki-sky" aria-hidden="true">
          <i className="yk-air" />
          <i className="yk-range" />
          <i className="yk-far" />
          <i className="yk-hills" />
          <i className="yk-mid" />
          <i className="yk-near" />
        </div>
        <div className="app-clip">{children}</div>
      </body>
    </html>
  );
}
