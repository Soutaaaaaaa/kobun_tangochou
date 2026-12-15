// 勉強クエストの通知を送る。pg_cron から毎分呼ばれる（x-cron-secret で確認）。
// アプリの「テスト通知を送る」からは { test: true } とログイン中の JWT で呼ばれる。
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { dueNotifications, jstNow, kgDueNotifications, taskLine, type KgPref, type Rows } from "./select.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });

const env = (k: string) => Deno.env.get(k) ?? "";
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
webpush.setVapidDetails(env("VAPID_SUBJECT") || "mailto:noreply@example.com", env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));
const APP_URL = env("APP_URL") || "/";
/** 古典学習帳の URL（通知を押したときに開く） */
const KG_APP_URL = env("KG_APP_URL") || "/";

type SubTable = "bq_push_subscriptions" | "kg_push_subscriptions";

async function sendToUser(userId: string, payload: { title: string; body: string; url: string; tag?: string }, table: SubTable = "bq_push_subscriptions"): Promise<number> {
  const { data: subs } = await sb.from(table).select("endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 600 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from(table).delete().eq("endpoint", s.endpoint);
      else console.error("push failed", code, (e as Error).message);
    }
  }
  return sent;
}

async function runCron(): Promise<{ due: number; sent: number; kgSent: number }> {
  const now = new Date();
  const { date } = jstNow(now);
  const dayStart = new Date(`${date}T00:00:00+09:00`).toISOString();
  const [blocks, quests, counts, timers, sessions, settings, log, offs] = await Promise.all([
    sb.from("bq_blocks").select("id, user_id, date, start_min, end_min, status, note, range_from, range_to, bq_subjects(name, note), bq_materials(name, unit, items)").eq("date", date),
    sb.from("bq_word_quests").select("user_id, date, target, deadline").eq("date", date),
    sb.from("bq_word_counts").select("user_id, answers").eq("day", date),
    sb.from("bq_active_timer").select("user_id, block_id"),
    sb.from("bq_sessions").select("user_id, block_id").gte("started_at", dayStart).not("block_id", "is", null),
    sb.from("bq_settings").select("user_id, notify_start, notify_followup"),
    sb.from("bq_notification_log").select("ref, kind").gte("sent_at", new Date(now.getTime() - 36 * 3600_000).toISOString()),
    sb.from("bq_days_off").select("user_id, start_min, end_min").eq("date", date),
  ]);
  for (const r of [blocks, quests, timers, sessions, settings, log, offs]) if (r.error) throw r.error;
  // 解答数が読めなくても、時間の予定の通知は送る（そのときは単語の通知だけ出さない）
  if (counts.error) console.error("bq_word_counts", counts.error);

  const rows: Rows = {
    // deno-lint-ignore no-explicit-any
    blocks: (blocks.data ?? []).map((b: any) => {
      const s = Array.isArray(b.bq_subjects) ? b.bq_subjects[0] : b.bq_subjects;
      const m = Array.isArray(b.bq_materials) ? b.bq_materials[0] : b.bq_materials;
      return { ...b, subject_name: s?.name ?? "勉強", subject_note: s?.note ?? "", task_text: taskLine(b.note ?? "", m?.name ?? null, m?.unit ?? null, b.range_from ?? null, b.range_to ?? null, Array.isArray(m?.items) ? m.items : null) };
    }),
    wordQuests: counts.error ? [] : (quests.data ?? []),
    wordCounts: Object.fromEntries((counts.data ?? []).map((c) => [c.user_id, c.answers])),
    timers: timers.data ?? [],
    sessions: sessions.data ?? [],
    settings: Object.fromEntries((settings.data ?? []).map((s) => [s.user_id, s])),
    sent: new Set((log.data ?? []).map((l) => `${l.ref}|${l.kind}`)),
    daysOff: offs.data ?? [],
  };
  const due = dueNotifications(now, rows);
  let sent = 0;
  for (const d of due) {
    // 先に記録して、記録できたもの（＝まだ誰も送っていないもの）だけ送る
    const { data: ins, error } = await sb.from("bq_notification_log").upsert({ ref: d.ref, kind: d.kind }, { onConflict: "ref,kind", ignoreDuplicates: true }).select();
    if (error || !ins?.length) continue;
    sent += await sendToUser(d.userId, { title: d.title, body: d.body, url: APP_URL });
  }
  // 古典学習帳の毎日の通知（テーブルがまだ無くても、勉強クエストの通知は止めない）
  let kgSent = 0;
  try {
    kgSent = await runKg(now, rows.wordCounts, rows.sent, !counts.error);
  } catch (e) {
    console.error("kg reminders", e);
  }
  return { due: due.length, sent, kgSent };
}

async function runKg(now: Date, wordCounts: Record<string, number>, sentSet: Set<string>, countsOk: boolean): Promise<number> {
  const { data, error } = await sb.from("kg_prefs").select("user_id, daily_goal, remind_enabled, remind_min, remind_only_if_needed").eq("remind_enabled", true);
  if (error) throw error;
  // 解答数が読めないときは「まだ0問」と誤って送らないよう、何もしない
  if (!countsOk) return 0;
  let sent = 0;
  for (const d of kgDueNotifications(now, (data ?? []) as KgPref[], wordCounts, sentSet)) {
    const { data: ins, error: e } = await sb.from("bq_notification_log").upsert({ ref: d.ref, kind: d.kind }, { onConflict: "ref,kind", ignoreDuplicates: true }).select();
    if (e || !ins?.length) continue;
    sent += await sendToUser(d.userId, { title: d.title, body: d.body, url: KG_APP_URL, tag: "kg-remind" }, "kg_push_subscriptions");
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const secret = env("CRON_SECRET");
    if (secret && req.headers.get("x-cron-secret") === secret) return json(await runCron());

    const body = await req.json().catch(() => ({}));
    if (body?.test) {
      const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data, error } = await sb.auth.getUser(jwt);
      if (error || !data.user) return json({ error: "unauthorized" }, 401);
      const kgApp = body.app === "kg";
      const sent = await sendToUser(
        data.user.id,
        { title: "テスト通知です", body: "この通知が見えたら準備OK！", url: kgApp ? KG_APP_URL : APP_URL },
        kgApp ? "kg_push_subscriptions" : "bq_push_subscriptions",
      );
      return json({ sent });
    }
    return json({ error: "forbidden" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "internal" }, 500);
  }
});
