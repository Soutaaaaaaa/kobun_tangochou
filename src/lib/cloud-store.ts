"use client";

import { mergeDrill, sameDrill } from "./drill-merge";
import { mergeHyakki, sameHyakki } from "./hyakki-save";
import { mergeMine, sameMine } from "./mine-merge";

/**
 * 端末（localStorage）に置いている記録のうち、アカウント（Supabase の kg_saves）にも保存するもの：
 *   kobun-session:…  中断中の学習（新しく保存した方を残す。終えた・やめたものは「消した印」で、ほかの端末からも消す）
 *   kobun-ta-best:…  タイムアタックの自己ベスト（良い方を残す）
 *   kobun-game:…     百鬼夜行モードの武器・霊玉など（両方を合わせて、進んでいる方を残す）
 *   kobun-drill:…    見分けドリル・助動詞ドリルの記録（項目ごとに新しい方を残す）
 *   kobun-mine:…     自分で足した単語・漢字（語ごとに新しい方を残す）
 * アカウント側の名前は「kobun-」を取ったもの。通信するのは ProgressProvider。
 */
const SESSION = "kobun-session:";
const BEST = "kobun-ta-best:";
const GAME = "kobun-game:";
const DRILL = "kobun-drill:";
const MINE = "kobun-mine:";
const PREFIXES = [SESSION, BEST, GAME, DRILL, MINE];

export type CloudRow = { key: string; value: unknown };
type Deleted = { deleted: true; at: number };

const toCloud = (localKey: string) => localKey.replace(/^kobun-/, "");
const toLocal = (cloudKey: string) => `kobun-${cloudKey}`;
export const isSynced = (localKey: string) => PREFIXES.some((p) => localKey.startsWith(p));

/* ---------- 端末で変えたときにアカウントへ送る ---------- */
let pusher: ((row: CloudRow) => void) | null = null;
/** 変わった記録を送る処理を登録する（null で外す） */
export function setCloudPusher(fn: ((row: CloudRow) => void) | null) {
  pusher = fn;
}
/** 端末の記録を書いた／消したあとに呼ぶ（消したときは value を省く） */
export function cloudMirror(localKey: string, value?: unknown) {
  if (!isSynced(localKey)) return;
  const at = Date.now();
  if (value === undefined) noteGone(localKey, at);
  pusher?.({ key: toCloud(localKey), value: value === undefined ? ({ deleted: true, at } satisfies Deleted) : value });
}

/**
 * 終えた・やめた学習の「消した時刻」。圏外で終えると、消した印をアカウントに送れないので、端末に覚えておいて次に合わせるときに送る
 * （覚えておかないと、アカウントに残った古い続きが「中断中」としてよみがえる）
 */
const GONE = "kobun-gone";
const readGone = () => {
  const x = readLocal(GONE);
  return (x && typeof x === "object" ? x : {}) as Record<string, number>;
};
function noteGone(localKey: string, at: number) {
  if (!localKey.startsWith(SESSION)) return;
  // 30日より前のものは、もういらない
  const keep = Object.entries(readGone()).filter(([, t]) => at - t < 30 * 864e5);
  writeLocal(GONE, { ...Object.fromEntries(keep), [localKey]: at });
}

/* ---------- アカウントの記録と、この端末の記録を合わせる ---------- */
/** 合わせ終わったら window に出す合図（中断中の学習の一覧などを読み直す） */
export const CLOUD_SYNCED = "kobun-cloud-synced";

const isDeleted = (v: unknown): v is Deleted => !!v && typeof v === "object" && (v as Deleted).deleted === true;
const atOf = (v: unknown) => (v && typeof v === "object" && typeof (v as { at?: unknown }).at === "number" ? (v as { at: number }).at : 0);

/** 自己ベストの良さ（大きいほど良い）。数だけのもの＝解除数、{cleared,timeMs}＝解除数が多く、同じなら速い方 */
function bestScore(v: unknown): number {
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    const { cleared, timeMs } = v as { cleared?: unknown; timeMs?: unknown };
    if (typeof cleared === "number" && typeof timeMs === "number") return cleared * 1e9 - timeMs;
  }
  return -Infinity;
}

function readLocal(localKey: string): unknown {
  try {
    const raw = localStorage.getItem(localKey);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}
function writeLocal(localKey: string, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(localKey);
    else localStorage.setItem(localKey, JSON.stringify(value));
  } catch {}
}

/**
 * アカウントの記録（rows）を、この端末の記録と合わせる。この端末は合わせた結果に書きかえ、
 * アカウントに送り直す必要のあるもの（この端末の方が新しい・良い、アカウントにまだ無い）を返す。
 */
export function mergeFromCloud(rows: CloudRow[]): CloudRow[] {
  const upload: CloudRow[] = [];
  const remote = new Map(rows.map((r) => [toLocal(r.key), r.value]));
  const keys = new Set(remote.keys());
  try {
    for (let k = 0; k < localStorage.length; k++) {
      const name = localStorage.key(k);
      if (name && isSynced(name)) keys.add(name);
    }
  } catch {}

  const gone = readGone();
  for (const key of keys) {
    const local = readLocal(key) ?? (key.startsWith(SESSION) && gone[key] ? ({ deleted: true, at: gone[key] } satisfies Deleted) : undefined);
    const cloud = remote.get(key);
    if (key.startsWith(SESSION)) {
      // 新しく保存した方を残す（消した印も「消した時刻」で比べる）
      if (cloud === undefined) {
        if (local !== undefined) upload.push({ key: toCloud(key), value: local });
      } else if (local === undefined || atOf(cloud) > atOf(local)) {
        writeLocal(key, isDeleted(cloud) ? undefined : cloud);
      } else if (atOf(local) > atOf(cloud)) {
        upload.push({ key: toCloud(key), value: local });
      }
    } else if (key.startsWith(GAME)) {
      const merged = mergeHyakki(local, cloud);
      if (local === undefined || !sameHyakki(local, merged)) writeLocal(key, merged);
      if (cloud === undefined || !sameHyakki(cloud, merged)) upload.push({ key: toCloud(key), value: merged });
    } else if (key.startsWith(DRILL)) {
      const merged = mergeDrill(local, cloud);
      if (local === undefined || !sameDrill(local, merged)) writeLocal(key, merged);
      if (cloud === undefined || !sameDrill(cloud, merged)) upload.push({ key: toCloud(key), value: merged });
    } else if (key.startsWith(MINE)) {
      const merged = mergeMine(local, cloud);
      if (local === undefined || !sameMine(local, merged)) writeLocal(key, merged);
      if (cloud === undefined || !sameMine(cloud, merged)) upload.push({ key: toCloud(key), value: merged });
    } else {
      // 自己ベストは良い方を残す
      const l = bestScore(local);
      const c = bestScore(cloud);
      if (c > l) writeLocal(key, cloud);
      else if (l > c) upload.push({ key: toCloud(key), value: local });
    }
  }
  return upload;
}
