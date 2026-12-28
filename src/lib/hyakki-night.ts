/** 寝る前の5語：今日まちがえた語を見るだけ。翌朝に、同じ語で戦う */
import { typable } from "./hyakki";
import type { HyakkiSave } from "./hyakki-save";
import type { WordProgress } from "./progress";
import { dayKey } from "./streak";
import { BYNUM, type Word } from "./words";

export const NIGHT = 5;
const H = 36e5;
/** 夜ふかしの分も、その日のうちに数える（朝4時に日が変わる） */
const nightDay = (t: number) => dayKey(new Date(t - 4 * H));
export const isNight = (now = Date.now()) => {
  const h = new Date(now).getHours();
  return h >= 20 || h < 4;
};
/** 今日まちがえた語。まだ正解していない語を先に、まちがえた回数の多い順に5つまで */
export function nightWords(progress: Map<number, WordProgress>, now = Date.now()): Word[] {
  const today = nightDay(now);
  return [...progress]
    .flatMap(([n, p]) => {
      const w = BYNUM.get(n);
      return w && w.means.length && p.last_wrong_at && nightDay(Date.parse(p.last_wrong_at)) === today ? [{ w, p }] : [];
    })
    .sort((a, b) => Number(a.p.last_result === true) - Number(b.p.last_result === true) || b.p.wrong_count - a.p.wrong_count || a.w.n - b.w.n)
    .slice(0, NIGHT)
    .map((x) => x.w);
}
/** 今夜の分を、もう見たか */
export const sawTonight = (s: HyakkiSave, now = Date.now()) => s.nb.at > 0 && nightDay(s.nb.at) === nightDay(now);
/** 朝に戦う語。見た次の日から2日のあいだだけ出す */
export function morningWords(s: HyakkiSave, typed: boolean, now = Date.now()): Word[] {
  if (s.nb.ok || !s.nb.at || nightDay(s.nb.at) === nightDay(now) || now - s.nb.at > 48 * H) return [];
  return s.nb.ns.flatMap((n) => BYNUM.get(n) ?? []).filter((w) => (typed ? typable(w) : w.means.length > 0));
}
