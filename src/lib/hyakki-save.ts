/**
 * 百鬼夜行モードの記録（武器・霊玉・倒した妖怪）の形と、端末どうしの合わせ方。
 * 学習記録とは別もの：単語の正誤はいつもどおり record_answer で保存し、ここには入れない。
 * 数はどれも「増えるだけ」にしてあり（使った霊玉は武器の段から計算する）、2台で遊んでも大きい方を残せば合う。
 */
export type YokaiId = "kitsune" | "nekomata" | "oni" | "tsuchigumo" | "tengu";
export type WeaponId =
  | "yumi" | "higekiri" | "kogitsune" | "hizamaru" | "onimaru" | "kogarasu" | "shishio" | "dojigiri" | "kusanagi"
  | "uzuchi" | "kuwa" | "yoshitsune" | "iwatoshi" | "yoichi" | "nukemaru" | "raijodo" | "juzumaru" | "odenta" | "mikazuki" | "futsu" | "ohabari" | "nuboko"
  | "azusa" | "ayame" | "yagen" | "tonbo" | "nikkari" | "shichishi" | "heshikiri" | "ikutachi" | "makako"
  | "hama" | "akuta" | "haya" | "sanko" | "kotsuren" | "ima" | "tametomo" | "hidesato" | "tadamori" | "tomoe" | "hateki" | "goshin"
  | "makuragami" | "noto" | "nata" | "senbon" | "moroya" | "totsuka" | "michinaga" | "hari";
export type BossId = "nue" | "shuten" | "orochi";
export type TreasureId =
  | "hiogi" | "kai" | "misu" | "fumi" | "biwa" | "kozuchi" | "hagoromo" | "eda" | "hachi" | "kawagoromo" | "tama" | "koyasu"
  | "takimono" | "sai" | "mari" | "saeda" | "fusego" | "kakuremino" | "sessho" | "seizan" | "kagami" | "magatama" | "kusuri"
  | "suzuri" | "yugao" | "karagoromo" | "tosa" | "tamate" | "tobiume" | "nyoi" | "tokusa"
  | "momo" | "katashiro" | "hiuchi" | "keshi" | "fue" | "sugi" | "emaki" | "shoma" | "darani";
export type ItemId = WeaponId | TreasureId;
export type QuestId = "learn" | "redo" | "combo" | "crit" | "ougi" | "kill" | "typed" | "ex" | "raid" | "fresh" | "many" | "clean" | "fast" | "weak" | "large";
/** 怨霊になった語の記録：[日をあけて正解した回数の合計, 最後に正解した日, 成仏したときのまちがいの数] */
export type Ghost = [number, string, number];

/** 武器に宿した語：[選んだ時刻, [単語の番号, 宿したときのまちがいの回数]…（3つまで）] */
export type Dwell = { at: number; ws: [number, number][] };
export const DWELL = 3;

/** 妖怪の巣の、今の回：room＝入った部屋、open＝その部屋で1枚でも答えたか、pick＝えらぶ札、calm＝前の部屋で戦わなかったか、end＝1なら終わり */
export type Nest = { seed: number; floor: number; lamp: number; boons: string[]; room: string; open: number; pick: string[]; calm: number; gems: number; end: number };

/** 装備セット1つぶん。fu＝護符 */
export type KitSet = { eq: WeaponId; eq2: WeaponId | ""; tq: TreasureId | ""; tq2: TreasureId | ""; fu: string };
export const KITS = ["ふだん", "強敵用", "復習用"] as const;

export type HyakkiSave = {
  /** 道長の肝試し：その日の、進んだ数と結果（end 0＝とちゅう、1＝持ち帰った、2＝なくした） */
  km: { d: string; n: number; end: number };
  /** かぐや姫の難題を越えた数 */
  kg: number;
  /** 土佐日記の旅：進んだ日数と、最後に進んだ日 */
  tb: { n: number; d: string };
  /** 敵討ち：週の始まりの日、討った語の番号、ごほうびをもらったか */
  ad: { w: string; ns: number[]; got: number };
  /** 意味総取りのごほうびを最後にもらった日 */
  sm: string;
  /** 妖怪の巣：いちばん奥まで行った階、今の回と、変わった時刻 */
  su: { best: number; at: number; run: Nest | null };
  /** 武器の思い出：1本目に持って覚えた語の数（その語の、その日の最初の答えが正解だったときだけ数える） */
  mm: Record<WeaponId, number>;
  /** 指名の点：b＝数え始めたときの draws（-1＝まだ数えていない）、u＝使った点。今の点は draws - b - u */
  nm: { b: number; u: number };
  /** 天井（超大吉が必ず出る回）でもらう物。選んでいなければ空 */
  wt: { at: number; id: ItemId | "" };
  /** 合成：1本目にする武器 → 効果を移した武器（時刻の新しいほうを残す）と、合成した回数（使った霊玉になる） */
  fz: Partial<Record<WeaponId, { at: number; id: WeaponId }>>;
  fzn: number;
  /** 装備セット（KITS の順。空きは null） */
  ks: { at: number; a: (KitSet | null)[] };
  /** 寝る前に見た語（at＝見終わった時刻）。ok＝朝の戦いを終えたら1 */
  nb: { at: number; ns: number[]; ok: number };
  /** 倒した妖怪の数（次に出る妖怪もこれで決まる） */
  stage: number;
  /** 今の妖怪に与えたダメージ。倒しきれなくても残る */
  dmg: number;
  /** もらった霊玉の合計 */
  got: number;
  /** 霊玉で強化した武器の段（0＝まだ持っていない）。使った霊玉はこれで決まるので、おみくじで上がった分は入れない */
  lv: Record<WeaponId, number>;
  /** 持っていく武器と、選んだ時刻 */
  eq: WeaponId;
  eqAt: number;
  /** 2本目の武器（選んだ時刻は eqAt と同じ） */
  eq2: WeaponId | "";
  /** おまかせ：1なら、戦うたびに相手に合わせて装備を選ぶ（選んだ時刻は eqAt と同じ） */
  auto: number;
  /** 覚醒した武器は1 */
  aw: Record<WeaponId, number>;
  /** 百物語を何話まで終えたか */
  tower: number;
  /** 週がわりの大妖怪：倒した回数と、今週の分（w＝週の始まりの日、lv＝その週の強さ、dmg＝与えたダメージ、day＝最後に挑んだ日） */
  rk: number;
  raid: { w: string; lv: number; dmg: number; day: string };
  /** 大嶽丸：倒した数・今の傷（倒すまで残る）。g＝鬼神の角が要るようになる前に覚醒した武器の数（その分の角は数えない） */
  od: { n: number; dmg: number; g: number };
  /** 今日の依頼の進みぐあい（d の日の分だけ） */
  q: { d: string; c: Record<QuestId, number> };
  /** 怨霊（単語の番号ごと） */
  gh: Record<string, Ghost>;
  /** 武器に宿した語（武器ごとに、選んだ時刻の新しいほうを残す） */
  yd: Partial<Record<WeaponId, Dwell>>;
  /** 見つけた相棒の技（組の名前） */
  pl: string[];
  /** 持っている助動詞の護符と、身につけている1枚（選んだ時刻は fuAt） */
  ch: string[];
  fu: string;
  fuAt: number;
  /** 強敵を倒した回数 */
  boss: Record<BossId, number>;
  /** おみくじ：宝物ごとの引いた回数（段になる）、引いた合計、そのうち霊玉で引いた数、最後に大吉以上が出たのは何回目か */
  tr: Record<TreasureId, number>;
  /** 武器ごとの、おみくじで引いた回数 */
  wd: Record<WeaponId, number>;
  /** 持っている特別な版（1＝金、2＝ダイヤ、3＝両方） */
  vr: Record<ItemId, number>;
  draws: number;
  paid: number;
  big: number;
  /** 最後に超大吉が出たのは何回目か */
  top: number;
  /** 物語のおみくじを引いた回数と、最後に限定の武器が出たのはその何回目か */
  sd: number;
  sl: number;
  /** 無料のおみくじを最後に引いた日 */
  free: string;
  /** 身につけている宝物（2つまで。先に選んだほうが tq）と、選んだ時刻 */
  tq: TreasureId | "";
  tq2: TreasureId | "";
  tqAt: number;
  /** 最大の連 */
  best: number;
  /** 最後に「今日の初陣」の霊玉をもらった日（YYYY-MM-DD） */
  day: string;
};

/** 手に入る順。最初は桃の弓、あとは妖怪を倒すたびに1つ */
export const STAGE_WEAPONS: WeaponId[] = ["yumi", "higekiri", "kogitsune", "hizamaru", "onimaru", "kogarasu"];
/** 強敵を倒すと手に入る武器 */
export const BOSS_WEAPON: Record<BossId, WeaponId> = { nue: "shishio", shuten: "dojigiri", orochi: "kusanagi" };
export const BOSS_IDS: BossId[] = ["nue", "shuten", "orochi"];
/** 物語のおみくじの限定の武器。その物語の日にしか出ない（どの物語かは TALES の lim） */
export const LIMITED: WeaponId[] = ["makuragami", "noto", "nata", "senbon", "moroya", "totsuka", "michinaga", "hari"];
/** おみくじでしか手に入らない武器（限定も入れる） */
export const DRAW_WEAPONS: WeaponId[] = ["uzuchi", "kuwa", "yoshitsune", "iwatoshi", "yoichi", "nukemaru", "raijodo", "juzumaru", "odenta", "mikazuki", "futsu", "ohabari", "nuboko",
  "azusa", "ayame", "yagen", "tonbo", "nikkari", "shichishi", "heshikiri", "ikutachi", "makako",
  "hama", "akuta", "haya", "sanko", "kotsuren", "ima", "tametomo", "hidesato", "tadamori", "tomoe", "hateki", "goshin", ...LIMITED,
];
export const WEAPON_IDS: WeaponId[] = [...STAGE_WEAPONS, ...BOSS_IDS.map((b) => BOSS_WEAPON[b]), ...DRAW_WEAPONS];
export const TREASURE_IDS: TreasureId[] = [
  "hiogi", "kai", "misu", "fumi", "takimono", "sai", "mari", "biwa", "kozuchi", "hagoromo", "saeda", "fusego", "kakuremino",
  "eda", "hachi", "kawagoromo", "tama", "koyasu", "sessho", "seizan", "kagami", "magatama", "kusuri",
  "suzuri", "yugao", "karagoromo", "tosa", "tamate", "tobiume", "nyoi", "tokusa",
  "momo", "katashiro", "hiuchi", "keshi", "fue", "sugi", "emaki", "shoma", "darani",
];
export const ITEM_IDS: ItemId[] = [...WEAPON_IDS, ...TREASURE_IDS];
export const MAX_LV = 10;
export const QUEST_IDS: QuestId[] = ["learn", "redo", "combo", "crit", "ougi", "kill", "typed", "ex", "raid", "fresh", "many", "clean", "fast", "weak", "large"];
export const TOWER_TOP = 100;

const num = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const nums = <K extends string>(ids: K[], v: unknown) => {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(ids.map((k) => [k, num(r[k])])) as Record<K, number>;
};
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
/** 番号の順にならべ直す（数字の名前は、いつも小さい順になる） */
function ghosts(v: unknown): Record<string, Ghost> {
  const out: Record<string, Ghost> = {};
  for (const [k, e] of Object.entries(obj(v))) if (/^\d{1,7}$/.test(k) && Array.isArray(e) && num(e[0]) > 0) out[k] = [num(e[0]), day(e[1]), num(e[2])];
  return out;
}
/** 全部外したときも、時刻は残す（ほかの端末の古い組み合わせに戻らないように） */
function dwells(v: unknown): HyakkiSave["yd"] {
  const r = obj(v);
  const out: HyakkiSave["yd"] = {};
  for (const id of WEAPON_IDS) {
    const e = obj(r[id]);
    const at = num(e.at, 1e15);
    if (!at || !Array.isArray(e.ws)) continue;
    const ws = new Map<number, number>();
    for (const w of e.ws) if (Array.isArray(w) && num(w[0]) > 0 && ws.size < DWELL) ws.set(num(w[0]), num(w[1], 99));
    out[id] = { at, ws: [...ws] };
  }
  return out;
}
const names = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && /^[a-z]{1,12}$/.test(x)))].sort().slice(0, 60) : []);
const maxOf = <K extends string>(ids: K[], a: Record<K, number>, b: Record<K, number>) => Object.fromEntries(ids.map((k) => [k, Math.max(a[k], b[k])])) as Record<K, number>;

const words = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^[a-z]{1,12}$/.test(x)).slice(0, max) : []);
function nest(v: unknown): Nest | null {
  const r = obj(v);
  if (!num(r.floor)) return null;
  return { seed: num(r.seed), floor: num(r.floor, 99), lamp: num(r.lamp, 9), boons: words(r.boons, 60), room: words([r.room], 1)[0] ?? "", open: num(r.open, 1), pick: words(r.pick, 3), calm: num(r.calm, 1), gems: num(r.gems), end: num(r.end, 1) };
}
/** 保存された値を今の形に直す。項目の順番もそろえる（比べるときのため） */
export function cleanHyakki(input: unknown): HyakkiSave {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rl = (r.lv && typeof r.lv === "object" ? r.lv : {}) as Record<string, unknown>;
  const stage = num(r.stage);
  const boss = nums(BOSS_IDS, r.boss);
  const tr = nums(TREASURE_IDS, r.tr);
  const wd = nums(WEAPON_IDS, r.wd);
  const vr = nums(ITEM_IDS, r.vr);
  for (const id of ITEM_IDS) vr[id] &= 3;
  const lv = {} as Record<WeaponId, number>;
  for (const id of WEAPON_IDS) lv[id] = num(rl[id], MAX_LV);
  // 倒した数だけ武器を持っているはずなので、足りなければ補う
  STAGE_WEAPONS.forEach((id, k) => k <= stage && (lv[id] = Math.max(1, lv[id])));
  for (const b of BOSS_IDS) if (boss[b] > 0) lv[BOSS_WEAPON[b]] = Math.max(1, lv[BOSS_WEAPON[b]]);
  for (const id of WEAPON_IDS) if (wd[id] > 0) lv[id] = Math.max(1, lv[id]);
  const worn = (id: unknown): id is TreasureId => TREASURE_IDS.includes(id as TreasureId) && tr[id as TreasureId] > 0;
  const [tq = "", tq2 = ""] = [...new Set([r.tq, r.tq2])].filter(worn);
  const has = (id: unknown): id is WeaponId => WEAPON_IDS.includes(id as WeaponId) && lv[id as WeaponId] > 0;
  const eq = has(r.eq) ? r.eq : "yumi";
  const aw = nums(WEAPON_IDS, r.aw);
  for (const id of WEAPON_IDS) aw[id] = lv[id] > 0 ? Math.min(2, aw[id]) : 0;
  const od = obj(r.od);
  const raid = obj(r.raid);
  const q = obj(r.q);
  const ch = names(r.ch);
  const [km, tb, ad, su] = [obj(r.km), obj(r.tb), obj(r.ad), obj(r.su)];
  const nb = obj(r.nb);
  const nm = obj(r.nm);
  const ks = obj(r.ks);
  const wt = obj(r.wt);
  const fz: HyakkiSave["fz"] = {};
  for (const id of WEAPON_IDS) {
    const e = obj(obj(r.fz)[id]);
    if (num(e.at, 1e15) && has(e.id) && e.id !== id) fz[id] = { at: num(e.at, 1e15), id: e.id };
  }
  const kit = (v: unknown): KitSet | null => {
    const e = obj(v);
    if (!has(e.eq)) return null;
    const [t1 = "", t2 = ""] = [...new Set([e.tq, e.tq2])].filter(worn);
    return { eq: e.eq, eq2: has(e.eq2) && e.eq2 !== e.eq ? e.eq2 : "", tq: t1, tq2: t2, fu: ch.find((x) => x === e.fu) ?? "" };
  };
  return {
    stage,
    dmg: num(r.dmg),
    got: num(r.got),
    lv,
    eq,
    eqAt: num(r.eqAt, 1e15),
    eq2: has(r.eq2) && r.eq2 !== eq ? r.eq2 : "",
    auto: num(r.auto, 1),
    aw,
    tower: num(r.tower, TOWER_TOP),
    rk: num(r.rk, 99),
    raid: { w: day(raid.w), lv: num(raid.lv, 99), dmg: num(raid.dmg), day: day(raid.day) },
    od: { n: num(od.n, 999), dmg: num(od.dmg), g: r.od ? num(od.g, 999) : WEAPON_IDS.filter((id) => aw[id] > 0).length },
    q: { d: day(q.d), c: nums(QUEST_IDS, q.c) },
    gh: ghosts(r.gh),
    yd: dwells(r.yd),
    pl: names(r.pl),
    ch,
    fu: ch.find((id) => id === r.fu) ?? "",
    fuAt: num(r.fuAt, 1e15),
    boss,
    tr,
    wd,
    vr,
    draws: num(r.draws),
    paid: num(r.paid),
    big: num(r.big),
    top: num(r.top),
    sd: num(r.sd),
    sl: num(r.sl),
    free: day(r.free),
    tq,
    tq2,
    tqAt: num(r.tqAt, 1e15),
    best: num(r.best),
    day: day(r.day),
    km: { d: day(km.d), n: num(km.n, 9), end: num(km.end, 2) },
    kg: num(r.kg, 9999),
    tb: { n: num(tb.n, 99999), d: day(tb.d) },
    ad: { w: day(ad.w), ns: Array.isArray(ad.ns) ? [...new Set(ad.ns.map((n) => num(n)).filter((n) => n > 0))].sort((a, b) => a - b).slice(0, 2000) : [], got: num(ad.got, 1) },
    sm: day(r.sm),
    mm: nums(WEAPON_IDS, r.mm),
    nm: { b: typeof nm.b === "number" && nm.b >= 0 ? num(nm.b) : -1, u: num(nm.u) },
    wt: { at: num(wt.at, 1e15), id: ITEM_IDS.find((id) => id === wt.id) ?? "" },
    fz,
    fzn: num(r.fzn, 9999),
    ks: { at: num(ks.at, 1e15), a: KITS.map((_, k) => kit(Array.isArray(ks.a) ? ks.a[k] : null)) },
    nb: { at: num(nb.at, 1e15), ns: Array.isArray(nb.ns) ? [...new Set(nb.ns.filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n > 0))].slice(0, 5) : [], ok: num(nb.ok, 1) },
    su: { best: num(su.best, 99), at: num(su.at, 1e15), run: nest(su.run) },
  };
}

export function mergeHyakki(a0: unknown, b0: unknown): HyakkiSave {
  const a = cleanHyakki(a0);
  const b = cleanHyakki(b0);
  const t = a.tqAt >= b.tqAt ? a : b;
  const e = a.eqAt >= b.eqAt ? a : b;
  const f = a.fuAt >= b.fuAt ? a : b;
  const later = (x: string, y: string) => (x > y ? x : y);
  // 同じ週・同じ日の分は大きい方、ちがうときは新しい方を残す
  const raid = a.raid.w === b.raid.w ? { w: a.raid.w, lv: Math.max(a.raid.lv, b.raid.lv), dmg: Math.max(a.raid.dmg, b.raid.dmg), day: later(a.raid.day, b.raid.day) } : a.raid.w > b.raid.w ? a.raid : b.raid;
  const q = a.q.d === b.q.d ? { d: a.q.d, c: maxOf(QUEST_IDS, a.q.c, b.q.c) } : a.q.d > b.q.d ? a.q : b.q;
  const gh = { ...a.gh };
  for (const [k, y] of Object.entries(b.gh)) {
    const x = gh[k];
    gh[k] = x ? [Math.max(x[0], y[0]), later(x[1], y[1]), Math.max(x[2], y[2])] : y;
  }
  const fz = { ...a.fz };
  for (const id of WEAPON_IDS) {
    const y = b.fz[id];
    if (y && y.at > (fz[id]?.at ?? 0)) fz[id] = y;
  }
  const yd = { ...a.yd };
  for (const id of WEAPON_IDS) {
    const y = b.yd[id];
    if (y && y.at > (yd[id]?.at ?? 0)) yd[id] = y;
  }
  return cleanHyakki({
    stage: Math.max(a.stage, b.stage),
    dmg: a.stage === b.stage ? Math.max(a.dmg, b.dmg) : a.stage > b.stage ? a.dmg : b.dmg,
    got: Math.max(a.got, b.got),
    lv: maxOf(WEAPON_IDS, a.lv, b.lv),
    boss: maxOf(BOSS_IDS, a.boss, b.boss),
    tr: maxOf(TREASURE_IDS, a.tr, b.tr),
    wd: maxOf(WEAPON_IDS, a.wd, b.wd),
    vr: Object.fromEntries(ITEM_IDS.map((k) => [k, a.vr[k] | b.vr[k]])),
    draws: Math.max(a.draws, b.draws),
    paid: Math.max(a.paid, b.paid),
    big: Math.max(a.big, b.big),
    top: Math.max(a.top, b.top),
    sd: Math.max(a.sd, b.sd),
    sl: Math.max(a.sl, b.sl),
    free: a.free > b.free ? a.free : b.free,
    tq: t.tq,
    tq2: t.tq2,
    tqAt: t.tqAt,
    eq: e.eq,
    eqAt: e.eqAt,
    eq2: e.eq2,
    auto: e.auto,
    aw: maxOf(WEAPON_IDS, a.aw, b.aw),
    tower: Math.max(a.tower, b.tower),
    rk: Math.max(a.rk, b.rk),
    raid,
    od: { n: Math.max(a.od.n, b.od.n), dmg: a.od.n === b.od.n ? Math.max(a.od.dmg, b.od.dmg) : a.od.n > b.od.n ? a.od.dmg : b.od.dmg, g: Math.max(a.od.g, b.od.g) },
    q,
    gh,
    yd,
    pl: [...a.pl, ...b.pl],
    ch: [...a.ch, ...b.ch],
    fu: f.fu,
    fuAt: f.fuAt,
    best: Math.max(a.best, b.best),
    day: a.day > b.day ? a.day : b.day,
    km: a.km.d !== b.km.d ? (a.km.d > b.km.d ? a.km : b.km) : [a.km, b.km].sort((x, y) => Number(y.end > 0) - Number(x.end > 0) || y.n - x.n)[0],
    kg: Math.max(a.kg, b.kg),
    tb: { n: Math.max(a.tb.n, b.tb.n), d: later(a.tb.d, b.tb.d) },
    ad: a.ad.w !== b.ad.w ? (a.ad.w > b.ad.w ? a.ad : b.ad) : { w: a.ad.w, ns: [...a.ad.ns, ...b.ad.ns], got: Math.max(a.ad.got, b.ad.got) },
    sm: later(a.sm, b.sm),
    mm: maxOf(WEAPON_IDS, a.mm, b.mm),
    nm: { b: Math.max(a.nm.b, b.nm.b), u: Math.max(a.nm.u, b.nm.u) },
    wt: a.wt.at >= b.wt.at ? a.wt : b.wt,
    fz,
    fzn: Math.max(a.fzn, b.fzn),
    ks: a.ks.at >= b.ks.at ? a.ks : b.ks,
    nb: a.nb.at === b.nb.at ? { ...a.nb, ok: Math.max(a.nb.ok, b.nb.ok) } : a.nb.at > b.nb.at ? a.nb : b.nb,
    su: { ...(a.su.at >= b.su.at ? a.su : b.su), best: Math.max(a.su.best, b.su.best) },
  });
}
export const sameHyakki = (a: unknown, b: unknown) => JSON.stringify(cleanHyakki(a)) === JSON.stringify(cleanHyakki(b));
