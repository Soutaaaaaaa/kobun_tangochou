import type { MetadataRoute } from "next";

// このファイルを置くと Next.js が /manifest.webmanifest を自動で配信し、
// <link rel="manifest"> も自動で挿入してくれる。
// Android Chrome で「アプリをインストール」「ホーム画面に追加」を出すのに必要。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "古典学習帳",
    short_name: "古典学習帳",
    description: "古文単語・漢文の単語カード・四択クイズ・今日の復習",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // 横画面の崩れを避けるため、アプリとして起動したときは縦固定にする
    orientation: "portrait",
    lang: "ja",
    background_color: "#eef1f6",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
