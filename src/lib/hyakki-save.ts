/**
 * 百鬼夜行モードの記録（武器・霊玉・倒した妖怪）の形と、端末どうしの合わせ方。
 * 学習記録とは別もの：単語の正誤はいつもどおり record_answer で保存し、ここには入れない。
 * 数はどれも「増えるだけ」にしてあり（使った霊玉は武器の段から計算する）、2台で遊んでも大きい方を残せば合う。
 */
export type YokaiId = "kitsune" | "nekomata" | "oni" | "tsuchigumo" | "tengu";
export type WeaponId = "yumi" | "higekiri" | "shishio" | "hizamaru" | "dojigiri" | "kusanagi";

export type HyakkiSave = {
  /** 倒した妖怪の数（次に出る妖怪もこれで決まる） */
  stage: number;
  /** 今の妖怪に与えたダメージ。倒しきれなくても残る */
  dmg: number;
  /** もらった霊玉の合計 */
  got: number;
  /** 武器の段（0＝まだ持っていない） */
  lv: Record<WeaponId, number>;
  /** 持っていく武器と、選んだ時刻 */
  eq: WeaponId;
  eqAt: number;
  /** 最大の連 */
  best: number;
  /** 最後に「今日の初陣」の霊玉をもらった日（YYYY-MM-DD） */
  day: string;
};

/** 手に入る順。最初は桃の弓、あとは妖怪を倒すたびに1つ */
export const WEAPON_IDS: WeaponId[] = ["yumi", "higekiri", "shishio", "hizamaru", "dojigiri", "kusanagi"];
export const MAX_LV = 10;

const num = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** 保存された値を今の形に直す。項目の順番もそろえる（比べるときのため） */
export function cleanHyakki(input: unknown): HyakkiSave {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rl = (r.lv && typeof r.lv === "object" ? r.lv : {}) as Record<string, unknown>;
  const stage = num(r.stage);
  const lv = {} as Record<WeaponId, number>;
  // 倒した数だけ武器を持っているはずなので、足りなければ補う
  WEAPON_IDS.forEach((id, k) => (lv[id] = Math.max(num(rl[id], MAX_LV), k <= stage ? 1 : 0)));
  const eq = WEAPON_IDS.includes(r.eq as WeaponId) && lv[r.eq as WeaponId] > 0 ? (r.eq as WeaponId) : "yumi";
  return {
    stage,
    dmg: num(r.dmg),
    got: num(r.got),
    lv,
    eq,
    eqAt: num(r.eqAt, 1e15),
    best: num(r.best),
    day: typeof r.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : "",
  };
}

export function mergeHyakki(a0: unknown, b0: unknown): HyakkiSave {
  const a = cleanHyakki(a0);
  const b = cleanHyakki(b0);
  const lv = {} as Record<WeaponId, number>;
  for (const id of WEAPON_IDS) lv[id] = Math.max(a.lv[id], b.lv[id]);
  const e = a.eqAt >= b.eqAt ? a : b;
  return cleanHyakki({
    stage: Math.max(a.stage, b.stage),
    dmg: a.stage === b.stage ? Math.max(a.dmg, b.dmg) : a.stage > b.stage ? a.dmg : b.dmg,
    got: Math.max(a.got, b.got),
    lv,
    eq: e.eq,
    eqAt: e.eqAt,
    best: Math.max(a.best, b.best),
    day: a.day > b.day ? a.day : b.day,
  });
}
export const sameHyakki = (a: unknown, b: unknown) => JSON.stringify(cleanHyakki(a)) === JSON.stringify(cleanHyakki(b));
