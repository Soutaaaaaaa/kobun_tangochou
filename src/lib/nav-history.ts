/**
 * アプリの中でたどった画面の順番（このタブで開いてから）。
 * 「戻る」をブラウザの戻る（router.back）にしてよいかを決めるのに使う。
 * history.length はほかのサイトの履歴も数えるので、それだけで決めると、
 * 外から直接開いた画面で「戻る」を押したときにアプリの外へ出てしまう。
 */
const stack: string[] = [];

/** 画面が変わったときに呼ぶ。ひとつ前の画面に戻ったのなら積んだ分を下ろす */
export function notePath(path: string) {
  if (stack[stack.length - 1] === path) return;
  if (stack[stack.length - 2] === path) stack.pop();
  else stack.push(path);
}

/** アプリの中にひとつ前の画面があるか */
export function canGoBackInApp() {
  return stack.length > 1;
}
