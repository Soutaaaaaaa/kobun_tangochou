import type { ReactNode } from "react";
import type { Gist } from "@/lib/hyakki-gist";
import { Diff } from "./Gauge";

/** 装備の一覧の1つ：絵・いつ効くか・どれだけ効くか・今の装備との差。押すと、くわしい説明とボタンが開く */
export function Row({ icon, name, e, now, then, top, note, extra, open, onOpen, children }: {
  icon: ReactNode; name: ReactNode; e: Gist; now: number; then: number; top: number; note?: string; extra?: string; open: boolean; onOpen: () => void; children: ReactNode;
}) {
  return (
    <li className={note ? "hy-on" : ""}>
      <button className="hy-it" aria-expanded={open} onClick={onOpen}>
        <Head icon={icon} name={name} e={e} />
        <span className="hy-it-gain">
          <Diff now={now} then={then} top={top} />
          {(note || extra) && (
            <span>
              {note && <b>{note}</b>}
              {extra && <em>{extra}</em>}
            </span>
          )}
        </span>
      </button>
      {open && <div className="hy-it-more">{children}</div>}
    </li>
  );
}
export function Head({ icon, name, e }: { icon: ReactNode; name: ReactNode; e: Gist }) {
  return (
    <>
      {icon}
      <span className="hy-it-main">
        <b className="hy-brush">{name}</b>
        <span>{e.when}</span>
      </span>
      <span className="hy-it-eff">
        <b>{e.v}</b>
        <span>{e.n}</span>
      </span>
    </>
  );
}
