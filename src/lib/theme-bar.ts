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
/** 見た目用の theme-color の meta の id。既定（ライト／ダーク）の meta より前に置き、こちらが使われるようにする */
export const BAR_META_ID = "theme-bar";
