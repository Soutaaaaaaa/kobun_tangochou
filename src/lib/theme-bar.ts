/** 見た目ごとの、画面上端（時計などが出る部分）とブラウザのバーの色（theme-color）。端末に合わせるときは layout の既定のまま */
export const BAR: Record<string, string> = {
  light: "#ffffff",
  dark: "#1a1f29",
  space: "#0a0e1c",
  washi: "#fbf7ef",
  sakura: "#ffffff",
  matcha: "#fbfcf7",
  sumi: "#000000",
  yozakura: "#120d1d",
  yuki: "#d4dfeb",
};
/**
 * meta に書くときの色。#rrggbb のままだと、layout の既定の theme-color（#ffffff・#1a1f29）と同じ文字列になり、
 * React がこちらの meta を既定の meta だと思い込んで自分のものにしてしまう。その meta を ThemeSync が
 * 作り直すと、次の画面へ移るときに React が消そうとして失敗し、画面が切り替わらなくなる。
 * rgb(…) で書いて、既定の meta と同じ文字列にならないようにする
 */
export const BAR_CONTENT: Record<string, string> = Object.fromEntries(
  Object.entries(BAR).map(([k, hex]) => {
    const n = parseInt(hex.slice(1), 16);
    return [k, `rgb(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255})`];
  })
);
/** 見た目用の theme-color の meta の id。既定（ライト／ダーク）の meta より前に置き、こちらが使われるようにする */
export const BAR_META_ID = "theme-bar";
