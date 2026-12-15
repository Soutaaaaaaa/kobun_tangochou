import { assertEquals } from "jsr:@std/assert@1";
import { dueNotifications, kgDueNotifications, taskLine, type KgPref, type Rows } from "./select.ts";

const U = "user-1";
// 2026-12-10 18:02 JST = 09:02 UTC
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(2026, 11, 10, h - 9, m));
};
const base = (): Rows => ({
  blocks: [{ id: "b1", user_id: U, date: "2026-12-10", start_min: 1080, end_min: 1140, subject_name: "数学", status: "planned" }],
  wordQuests: [],
  wordCounts: {},
  timers: [],
  sessions: [],
  settings: {},
  sent: new Set(),
});

Deno.test("開始時刻の通知", () => {
  const out = dueNotifications(at("18:02"), base());
  assertEquals(out.length, 1);
  assertEquals(out[0], { userId: U, ref: "b1", kind: "start", title: "18:00 数学60分のクエスト開始！", body: "挑戦して +60XP をゲットしよう" });
});

Deno.test("メモがあれば開始の通知に出す", () => {
  const r = base();
  r.blocks[0].subject_note = "青チャート ⅡB";
  const out = dueNotifications(at("18:02"), r);
  assertEquals(out[0].body, "今日は「青チャート ⅡB」 挑戦して +60XP");
});

Deno.test("開始5分を過ぎたら送らない", () => {
  assertEquals(dueNotifications(at("18:05"), base()).length, 0);
});

Deno.test("15分たってまだ始めていなければもう一度", () => {
  const out = dueNotifications(at("18:16"), base());
  assertEquals(out.map((o) => [o.kind, o.title, o.body]), [["followup", "数学がまだ始まってないよ", "今からでも +60XP！"]]);
});

Deno.test("タイマーが動いていれば、もう一度は送らない", () => {
  const r = base();
  r.timers = [{ user_id: U, block_id: "b1" }];
  assertEquals(dueNotifications(at("18:16"), r).length, 0);
});

Deno.test("記録があれば、もう一度は送らない", () => {
  const r = base();
  r.sessions = [{ user_id: U, block_id: "b1" }];
  assertEquals(dueNotifications(at("18:16"), r).length, 0);
});

Deno.test("送ったものは送らない", () => {
  const r = base();
  r.sent = new Set(["b1|start"]);
  assertEquals(dueNotifications(at("18:02"), r).length, 0);
});

Deno.test("通知を切っていれば送らない", () => {
  const r = base();
  r.settings = { [U]: { notify_start: false, notify_followup: false } };
  assertEquals(dueNotifications(at("18:02"), r).length, 0);
  assertEquals(dueNotifications(at("18:16"), r).length, 0);
});

Deno.test("古文単語の締め切り", () => {
  const r = base();
  r.blocks = [];
  r.wordQuests = [{ user_id: U, date: "2026-12-10", target: 40, deadline: 1260 }];
  r.wordCounts = { [U]: 25 };
  const out = dueNotifications(at("21:01"), r);
  assertEquals(out.map((o) => [o.ref, o.kind, o.title]), [[`words:${U}:2026-12-10`, "words", "古文単語あと15問！"]]);
  r.wordCounts = { [U]: 40 };
  assertEquals(dueNotifications(at("21:01"), r).length, 0);
});

Deno.test("ほかの日の予定は送らない", () => {
  const r = base();
  r.blocks[0].date = "2026-12-11";
  assertEquals(dueNotifications(at("18:02"), r).length, 0);
});

Deno.test("開始の通知は、予定への書き込みを科目のメモより先に出す", () => {
  const r = base();
  r.blocks[0].subject_note = "青チャート ⅡB";
  r.blocks[0].task_text = taskLine("例題だけ", "青チャート", "問", 121, 135);
  const start = dueNotifications(at("18:02"), r).find((n) => n.kind === "start");
  assertEquals(start?.body, "今日は「青チャート 121〜135問・例題だけ」 挑戦して +60XP");
});

Deno.test("書き込みの1行", () => {
  assertEquals(taskLine("", "青チャート", "問", 5, 5), "青チャート 5問");
  assertEquals(taskLine("単語", null, null, null, null), "単語");
  assertEquals(taskLine("", "青チャート", "問", null, null), "青チャート");
  assertEquals(taskLine("", null, null, 1, 2), "");
});

Deno.test("taskLine: 過去問は回の名前（消した回なら教材名だけ）", () => {
  const items = [{ no: 1, label: "2024本試" }, { no: 3, label: "2023追試" }];
  assertEquals(taskLine("", "共テ 数学ⅠA", "回", 3, 3, items), "共テ 数学ⅠA 2023追試");
  assertEquals(taskLine("時間を計る", "共テ 数学ⅠA", "回", 2, 2, items), "共テ 数学ⅠA・時間を計る");
  assertEquals(taskLine("", "青チャート", "問", 1, 5, null), "青チャート 1〜5問");
});

Deno.test("お休み（今日はここまで）の時間に始まる予定は送らない", () => {
  const r = base();
  r.daysOff = [{ user_id: U, start_min: 1050, end_min: 1440 }];
  assertEquals(dueNotifications(at("18:02"), r).length, 0);
  assertEquals(dueNotifications(at("18:16"), r).length, 0);
});

Deno.test("一日じゅうのお休みなら送らない。ほかの人・ほかの時間のお休みは関係ない", () => {
  const r = base();
  r.daysOff = [{ user_id: U, start_min: null, end_min: null }];
  assertEquals(dueNotifications(at("18:02"), r).length, 0);
  r.daysOff = [{ user_id: "user-2", start_min: null, end_min: null }, { user_id: U, start_min: 600, end_min: 1080 }];
  assertEquals(dueNotifications(at("18:02"), r).length, 1);
});

Deno.test("単語の締め切りが24:00なら23:55に送る", () => {
  const r = base();
  r.blocks = [];
  r.wordQuests = [{ user_id: U, date: "2026-12-10", target: 20, deadline: 1440 }];
  assertEquals(dueNotifications(at("23:56"), r).map((o) => o.kind), ["words"]);
});

/* ---------- 古典学習帳の毎日の通知 ---------- */

const kg = (p: Partial<KgPref> = {}): KgPref => ({ user_id: U, daily_goal: 30, remind_enabled: true, remind_min: 21 * 60, remind_only_if_needed: true, ...p });

Deno.test("古典学習帳：時刻になったら目標までの残りを通知", () => {
  const out = kgDueNotifications(at("21:01"), [kg()], { [U]: 12 }, new Set());
  assertEquals(out, [{ userId: U, ref: `kg:${U}:2026-12-10`, kind: "kg-remind", title: "今日の目標まであと18問", body: "いま 12 / 30問。古典学習帳で続きをやろう" }]);
});

Deno.test("古典学習帳：時刻の前・5分後・オフ・送信済みは送らない", () => {
  assertEquals(kgDueNotifications(at("20:59"), [kg()], {}, new Set()).length, 0);
  assertEquals(kgDueNotifications(at("21:05"), [kg()], {}, new Set()).length, 0);
  assertEquals(kgDueNotifications(at("21:01"), [kg({ remind_enabled: false })], {}, new Set()).length, 0);
  assertEquals(kgDueNotifications(at("21:01"), [kg()], {}, new Set([`kg:${U}:2026-12-10|kg-remind`])).length, 0);
});

Deno.test("古典学習帳：目標達成ずみなら送らない（毎日送る設定なら達成の通知）", () => {
  assertEquals(kgDueNotifications(at("21:00"), [kg()], { [U]: 30 }, new Set()).length, 0);
  const out = kgDueNotifications(at("21:00"), [kg({ remind_only_if_needed: false })], { [U]: 31 }, new Set());
  assertEquals(out[0].title, "今日の目標 30問 は達成ずみ！");
});

Deno.test("古典学習帳：目標なしは1問も解いていない日だけ", () => {
  assertEquals(kgDueNotifications(at("21:00"), [kg({ daily_goal: 0 })], { [U]: 1 }, new Set()).length, 0);
  assertEquals(kgDueNotifications(at("21:00"), [kg({ daily_goal: 0 })], {}, new Set())[0].title, "今日の古典、まだだよ");
});
