import AppBar, { Page } from "@/components/AppBar";
import { CHANGELOG } from "@/lib/changelog";

const fmt = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
};

export default function UpdatesPage() {
  return (
    <>
      <AppBar title="これまでのアップデート" back="/settings" />
      <Page>
        {CHANGELOG.map((e) => (
          <section key={e.date} className="panel grid gap-2 p-4">
            <h2 className="text-sm font-bold">{fmt(e.date)}</h2>
            <ul className="grid gap-1.5">
              {e.items.map((t) => (
                <li key={t} className="flex gap-2 text-sm leading-relaxed">
                  <span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-muted" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Page>
    </>
  );
}
