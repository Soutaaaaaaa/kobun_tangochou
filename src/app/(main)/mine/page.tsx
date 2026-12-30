"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AppBar, { Page } from "@/components/AppBar";
import ClientOnly from "@/components/ClientOnly";
import WordList from "@/components/WordList";
import { BOOKS } from "@/lib/books";
import { LEN, MINE_MAX, type MineRow } from "@/lib/mine-merge";
import { dropMine, mineRow, saveMine, useMine } from "@/lib/mine-store";
import { getSettings, useSettings } from "@/lib/settings";
import { studyHref } from "@/lib/study-url";
import { BYNUM, MINE, noLabel } from "@/lib/words";

type Kind = MineRow["k"];
type Draft = { k: Kind; w: string; j: string; p: string; y: string; imi: boolean; m: string; o: string };
const EMPTY: Draft = { k: "w", w: "", j: "", p: "", y: "", imi: false, m: "", o: "" };
const POS = ["名", "動", "形", "形動", "副", "連語", "敬語"];
const fromRow = (r: MineRow): Draft => ({ k: r.k, w: r.w, j: r.j ?? "", p: r.p ?? "", y: r.y ?? "", imi: !!r.imi, m: r.m.join("\n"), o: r.o ?? "" });
const meansOf = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** 足りないところ。なければ null */
function problem(d: Draft, editing: boolean): string | null {
  const ms = meansOf(d.m);
  if (!d.w.trim()) return d.k === "w" ? "単語を入れてください。" : "漢字を入れてください。";
  if (d.k === "k" && !d.y.trim()) return "読みを入れてください。";
  if ((d.k === "w" || d.imi) && !ms.length) return "意味を入れてください。";
  if (ms.length > LEN.means) return `意味は${LEN.means}つまでです。`;
  if (ms.some((m) => m.length > LEN.mean)) return `意味は1つ${LEN.mean}字までです。長い説明はメモに書けます。`;
  if (!editing && MINE.length >= MINE_MAX) return `追加できるのは${MINE_MAX}語までです。使わない語を消すと、また追加できます。`;
  return null;
}

export default function MinePage() {
  return (
    <>
      <AppBar title="自分の単語" back="/" />
      <ClientOnly>
        <Mine />
      </ClientOnly>
    </>
  );
}

function Mine() {
  useMine();
  const [, setSettings] = useSettings();
  const [d, setD] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const set = (patch: Partial<Draft>) => {
    setD((x) => ({ ...x, ...patch }));
    setNote(null);
  };

  const edit = (n: number) => {
    const r = mineRow(n);
    if (!r) return;
    setD(fromRow(r));
    setEditing(n);
    setAsking(false);
    setNote(null);
    form.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  // 「単語を調べる」から来たとき：?add= は足す語、?edit= は直す語
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const add = q.get("add")?.trim().slice(0, LEN.word);
    if (add) setD({ ...EMPTY, w: add, k: /^\p{Script=Han}$/u.test(add) ? "k" : "w" });
    else if (q.get("edit")) edit(Number(q.get("edit")));
    // 開き直したときに、同じ語がまた入らないように
    if (add || q.get("edit")) window.history.replaceState(window.history.state, "", "/mine");
  }, []);

  const done = (text: string) => {
    // 続けて足せるように、種類だけ残して空にする
    setD({ ...EMPTY, k: d.k, imi: d.imi });
    setEditing(null);
    setAsking(false);
    setNote({ ok: true, text });
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const bad = problem(d, editing !== null);
    if (bad) return setNote({ ok: false, text: bad });
    const w = d.w.trim();
    const same = { k: d.k, w, m: meansOf(d.m), o: d.o.trim() };
    const row = d.k === "w" ? { ...same, j: d.j.trim(), p: d.p } : { ...same, y: d.y.trim(), ...(d.imi && { imi: 1 as const }) };
    if (!saveMine(row, editing ?? undefined)) return setNote({ ok: false, text: "この端末の空きが足りず、保存できませんでした。" });
    done(editing === null ? `「${w}」を追加しました。` : `「${w}」を保存しました。`);
    if (editing === null) first.current?.focus();
  };
  const drop = () => {
    if (editing === null) return;
    dropMine(editing);
    // 学習中の単語帳が空になったら、いつもの単語帳に戻す
    if (!MINE.length && getSettings().currentBook === "mine") setSettings({ currentBook: "kobun400" });
    done(`「${d.w}」を消しました。`);
  };

  const w = d.w.trim();
  const twin = w ? [...BYNUM.values()].filter((x) => x.n !== editing && x.word.split("・").includes(w)) : [];
  const own = twin.some((x) => x.book === "mine");
  const all: [number, number][] = [[1, MINE.length]];

  return (
    <Page>
      <form ref={form} onSubmit={save} className="panel grid gap-3.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold">{editing === null ? "追加する" : "直す"}</h2>
          {editing === null && (
            <div className="flex gap-1.5">
              {(["w", "k"] as const).map((k) => (
                <button key={k} type="button" className="seg-btn" aria-pressed={d.k === k} onClick={() => set({ k })}>
                  {k === "w" ? "単語" : "漢字"}
                </button>
              ))}
            </div>
          )}
        </div>

        <Field label={d.k === "w" ? "単語" : "漢字"}>
          <input
            ref={first}
            className="input font-word text-lg"
            value={d.w}
            maxLength={LEN.word}
            onChange={(e) => set({ w: e.target.value })}
            placeholder={d.k === "w" ? "例：つきづきし" : "例：直衣"}
            autoComplete="off"
          />
        </Field>
        {twin.length > 0 && (
          <p className="-mt-2 text-xs text-muted">
            {own ? "同じ語をもう追加しています。" : `${BOOKS.find((b) => b.id === twin[0].book)?.name}の ${noLabel(twin[0])} にもあります。`}
          </p>
        )}

        {d.k === "k" && (
          <>
            <Field label="読み">
              <input className="input" value={d.y} maxLength={LEN.word} onChange={(e) => set({ y: e.target.value })} placeholder="例：のうし" autoComplete="off" />
            </Field>
            <Pick label="クイズで聞くこと">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" className="seg-btn" aria-pressed={d.imi === v} onClick={() => set({ imi: v })}>
                  {v ? "意味" : "読み"}
                </button>
              ))}
            </Pick>
          </>
        )}

        <Field label={d.k === "k" && !d.imi ? "意味（なくてもよい）" : "意味"} hint="2つ以上あるときは、改行して1行に1つ">
          <textarea
            className="input min-h-[76px] resize-y"
            rows={2}
            value={d.m}
            onChange={(e) => set({ m: e.target.value })}
            placeholder={d.k === "w" ? "例：似つかわしい" : "例：貴族のふだん着"}
          />
        </Field>

        {d.k === "w" && (
          <>
            <Field label="漢字表記（なくてもよい）">
              <input className="input" value={d.j} maxLength={LEN.word} onChange={(e) => set({ j: e.target.value })} placeholder="例：付き付きし" autoComplete="off" />
            </Field>
            <Pick label="品詞（なくてもよい）">
              {POS.map((p) => (
                <button key={p} type="button" className="seg-btn" aria-pressed={d.p === p} onClick={() => set({ p: d.p === p ? "" : p })}>
                  {p}
                </button>
              ))}
            </Pick>
          </>
        )}

        <Field label="メモ（なくてもよい）">
          <textarea
            className="input min-h-[76px] resize-y"
            rows={2}
            value={d.o}
            maxLength={LEN.note}
            onChange={(e) => set({ o: e.target.value })}
            placeholder="覚え方や例文など。カードの裏に出ます"
          />
        </Field>

        {note && (
          <p role="status" className={`text-sm font-bold ${note.ok ? "text-take" : "text-shu"}`}>
            {note.text}
          </p>
        )}
        <button type="submit" className="btn btn-primary min-h-[48px]">
          {editing === null ? "追加する" : "保存する"}
        </button>
        {editing !== null && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditing(null);
                setAsking(false);
                setD(EMPTY);
                setNote(null);
              }}
            >
              やめる
            </button>
            <button type="button" className={`btn ${asking ? "border-shu bg-shu-soft" : ""} text-shu`} onClick={() => (asking ? drop() : setAsking(true))}>
              {asking ? "本当に消す" : "この語を消す"}
            </button>
          </div>
        )}
      </form>

      {MINE.length > 0 && (
        <>
          <section className="grid gap-2">
            <h2 className="section-label">追加した語（{MINE.length}語）</h2>
            <div className="grid grid-cols-2 gap-2">
              <Link prefetch className="btn" href={studyHref({ mode: "cards", ranges: all, order: "seq", title: "自分の単語", book: "mine" })}>
                単語カード
              </Link>
              <Link prefetch className="btn" href={studyHref({ mode: "quiz", ranges: all, count: 40, title: "自分の単語", book: "mine" })}>
                四択クイズ
              </Link>
            </div>
          </section>
          <WordList words={MINE} onEdit={edit} />
        </>
      )}
    </Page>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="text-[13px] font-bold text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Pick({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <span className="text-[13px] font-bold text-muted">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
