// どの通知を今送るかを決める（純粋関数。Deno test でテストする）

export interface BlockRow {
  id: string;
  user_id: string;
  date: string;
  start_min: number;
  end_min: number;
  subject_name: string;
  /** 科目のメモ（何をやるか）。空なら出さない */
  subject_note?: string;
  /** 予定への書き込み（taskLine で作った1行）。あれば科目のメモより先に出す */
  task_text?: string;
  status: string;
}

/** 予定への書き込みを1行にする（アプリの taskText と同じ形）。書いていなければ空 */
export function taskLine(
  note: string | null, materialName: string | null, unit: string | null, from: number | null, to: number | null,
  /** 過去問の回の一覧（ふつうの教材は null）。あれば回の名前を出す */
  items: { no: number; label: string }[] | null = null,
): string {
  let head = "";
  if (materialName && items) {
    const it = items.find((i) => i.no === to);
    head = it ? `${materialName} ${it.label}` : materialName;
  } else if (materialName) {
    const r = from != null && to != null ? (from === to ? `${to}` : `${from}〜${to}`) : "";
    head = r ? `${materialName} ${r}${unit ?? ""}` : materialName;
  }
  return [head, note ?? ""].filter(Boolean).join("・");
}
export interface Rows {
  blocks: BlockRow[];
  wordQuests: { user_id: string; date: string; target: number; deadline: number }[];
  /** 今日（JST）の解答数 */
  wordCounts: Record<string, number>;
  timers: { user_id: string; block_id: string | null }[];
  /** 今日の記録（block_id 付きのもの） */
  sessions: { user_id: string; block_id: string | null }[];
  settings: Record<string, { notify_start: boolean; notify_followup: boolean }>;
  /** 今日（JST）のお休み。start_min・end_min が null なら一日じゅう。「今日はここまで」もこれになる */
  daysOff?: { user_id: string; start_min: number | null; end_min: number | null }[];
  /** `${ref}|${kind}` */
  sent: Set<string>;
}
export interface Due {
  userId: string;
  ref: string;
  kind: "start" | "followup" | "words";
  title: string;
  body: string;
}

const WINDOW = 5;
const FOLLOWUP_AFTER = 15;

export function jstNow(nowUtc: Date): { date: string; minute: number } {
  const s = new Date(nowUtc.getTime() + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${s.getUTCFullYear()}-${p(s.getUTCMonth() + 1)}-${p(s.getUTCDate())}`, minute: s.getUTCHours() * 60 + s.getUTCMinutes() };
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function dueNotifications(nowUtc: Date, rows: Rows): Due[] {
  const { date, minute } = jstNow(nowUtc);
  const out: Due[] = [];
  const pref = (u: string) => rows.settings[u] ?? { notify_start: true, notify_followup: true };
  const sent = (ref: string, kind: string) => rows.sent.has(`${ref}|${kind}`);
  const within = (from: number) => from <= minute && minute < from + WINDOW;
  /** 予定の始まりがお休みの中なら送らない（お休みを入れたあと、組み直しが保存される前でも） */
  const resting = (u: string, at: number) =>
    (rows.daysOff ?? []).some((o) => o.user_id === u && (o.start_min === null || o.end_min === null || (o.start_min <= at && at < o.end_min)));

  for (const b of rows.blocks) {
    if (b.date !== date || b.status === "cleared" || resting(b.user_id, b.start_min)) continue;
    const len = b.end_min - b.start_min;
    if (within(b.start_min) && pref(b.user_id).notify_start && !sent(b.id, "start")) {
      out.push({ userId: b.user_id, ref: b.id, kind: "start", title: `${hhmm(b.start_min)} ${b.subject_name}${len}分のクエスト開始！`, body: (b.task_text || b.subject_note) ? `今日は「${b.task_text || b.subject_note}」 挑戦して +${len}XP` : `挑戦して +${len}XP をゲットしよう` });
    }
    if (within(b.start_min + FOLLOWUP_AFTER) && pref(b.user_id).notify_followup && !sent(b.id, "followup")) {
      const running = rows.timers.some((t) => t.user_id === b.user_id);
      const recorded = rows.sessions.some((s) => s.user_id === b.user_id && s.block_id === b.id);
      if (!running && !recorded) {
        out.push({ userId: b.user_id, ref: b.id, kind: "followup", title: `${b.subject_name}がまだ始まってないよ`, body: `今からでも +${len}XP！` });
      }
    }
  }

  for (const q of rows.wordQuests) {
    // 締め切りが 24:00（1440）でも、その日のうちに（23:55〜）送る
    if (q.date !== date || !within(Math.min(q.deadline, 1440 - WINDOW))) continue;
    const left = q.target - (rows.wordCounts[q.user_id] ?? 0);
    const ref = `words:${q.user_id}:${q.date}`;
    if (left > 0 && !sent(ref, "words")) {
      out.push({ userId: q.user_id, ref, kind: "words", title: `古文単語あと${left}問！`, body: "古典学習帳で今日のクエストをクリアしよう" });
    }
  }
  return out;
}

/* ---------- 古典学習帳：毎日決まった時刻の通知 ---------- */

export interface KgPref {
  user_id: string;
  daily_goal: number;
  remind_enabled: boolean;
  /** 日本時間、0時からの分 */
  remind_min: number;
  remind_only_if_needed: boolean;
}
export interface KgDue {
  userId: string;
  ref: string;
  kind: "kg-remind";
  title: string;
  body: string;
}

/** 通知する時刻になった人に、今日の解答数と目標から文面を作る */
export function kgDueNotifications(nowUtc: Date, prefs: KgPref[], wordCounts: Record<string, number>, sentSet: Set<string>): KgDue[] {
  const { date, minute } = jstNow(nowUtc);
  const out: KgDue[] = [];
  for (const p of prefs) {
    if (!p.remind_enabled) continue;
    if (!(p.remind_min <= minute && minute < p.remind_min + WINDOW)) continue;
    const ref = `kg:${p.user_id}:${date}`;
    if (sentSet.has(`${ref}|kg-remind`)) continue;
    const done = wordCounts[p.user_id] ?? 0;
    const goal = Math.max(0, p.daily_goal);
    const need = Math.max(goal, 1);
    if (p.remind_only_if_needed && done >= need) continue;
    let title: string;
    let body: string;
    if (goal > 0 && done >= goal) {
      title = `今日の目標 ${goal}問 は達成ずみ！`;
      body = `${done}問 解きました。この調子で続けよう`;
    } else if (goal > 0) {
      title = `今日の目標まであと${goal - done}問`;
      body = done > 0 ? `いま ${done} / ${goal}問。古典学習帳で続きをやろう` : `今日はまだ0問。${goal}問 に挑戦しよう`;
    } else if (done > 0) {
      title = `今日は ${done}問 解きました`;
      body = "あと少し、古典学習帳で復習しよう";
    } else {
      title = "今日の古典、まだだよ";
      body = "1問解くと連続記録がつながります";
    }
    out.push({ userId: p.user_id, ref, kind: "kg-remind", title, body });
  }
  return out;
}
