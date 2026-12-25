"use client";

import { useEffect, useRef } from "react";
import { Portrait } from "./Scene";
import type { FoeId } from "@/lib/hyakki-data";

/** 挑戦の場所。on＝今日まだ挑んでいない（灯がともる）、off＝今は挑めない（暗くする） */
export type Spot = { id: SpotId; name: string; state: string; on?: boolean; off?: boolean; face?: FoeId; body: () => React.ReactNode };
export type SpotId = "boss" | "soudori" | "nest" | "tower" | "kimo" | "ex" | "ghost" | "kaguya" | "ada" | "raid" | "tabi";

const W = 390;
const H = 1010;
/** 地図の中の場所（絵のまん中）と、絵の大きさ */
const AT: Record<SpotId, [x: number, y: number, k: number]> = {
  boss: [98, 172, 1.2], soudori: [294, 214, 1.05], nest: [76, 336, 0.98], tower: [304, 372, 0.98], kimo: [190, 478, 1.3],
  ex: [68, 574, 0.92], ghost: [322, 578, 0.95], kaguya: [84, 720, 1.05], ada: [290, 734, 1.05], raid: [276, 886, 1.1], tabi: [92, 904, 1.05],
};
/** 場所の絵（120×100）。l の付いた所が灯。挑めない所では消える */
const l = 'class="hy-lamp"';
const eye = (x: number, y: number, k = 1) => `<path ${l} d="M${x - 6 * k} ${y - 2 * k}Q${x} ${y + 4 * k} ${x + 4 * k} ${y + 1 * k}Q${x} ${y - 3 * k} ${x - 6 * k} ${y - 2 * k}Z"/>`;
const cedar = (x: number, y: number, k: number) => `<path d="M${x} ${y - 46 * k}L${x + 10 * k} ${y - 24 * k}H${x + 6 * k}L${x + 14 * k} ${y - 6 * k}H${x + 3 * k}V${y}H${x - 3 * k}V${y - 6 * k}H${x - 14 * k}L${x - 6 * k} ${y - 24 * k}H${x - 10 * k}Z"/>`;
const stalk = (x: number, top: number, lit = "") => `<path d="M${x} 96V${top}" stroke-width="7" stroke="#8a5bb0"/><path d="M${x} 96V${top + 1}" stroke-width="4.5" stroke="#1d0b2e"/><path d="M${x - 4} ${top + 24}H${x + 4}M${x - 4} ${top + 48}H${x + 4}" stroke-width="1.5"/>${lit}<path d="M${x} ${top + 6}L${x + 18} ${top - 4}L${x + 6} ${top + 10}ZM${x} ${top + 14}L${x - 18} ${top + 8}L${x - 5} ${top + 20}Z"/>`;
const ART: Record<SpotId, string> = {
  boss: `<path d="M-4 96L24 44L36 56L62 4L84 46L96 36L124 96Z"/><path d="M62 4L52 34 60 30 66 42 72 26Z" fill="#4a2a66" stroke="none"/><path d="M38 96V74Q60 52 82 74V96Z" fill="#0d0418"/>${eye(51, 80)}<g transform="translate(120 0) scale(-1 1)">${eye(51, 80)}</g>`,
  soudori: `<path d="M-6 96Q20 50 46 34Q64 24 78 42Q104 62 126 96Z"/>${cedar(18, 94, 1)}${cedar(102, 94, 0.95)}${cedar(36, 72, 0.8)}${cedar(86, 66, 0.75)}<path d="M42 58H80L78 64H44ZM46 69H76V73H46ZM49 64H54V96H49ZM68 64H73V96H68Z" fill="#c9304a" stroke="none"/><circle ${l} cx="61" cy="84" r="5"/>`,
  nest: `<path d="M-2 96Q2 46 32 34Q50 10 76 28Q112 36 122 96Z"/><path d="M22 96Q22 52 60 50Q98 52 98 96Z" fill="#0d0418"/>${eye(44, 72, 0.9)}${eye(60, 72, 0.9)}${eye(74, 84, 0.7)}${eye(86, 84, 0.7)}${eye(38, 88, 0.6)}${eye(49, 88, 0.6)}`,
  tower: `<path d="M-2 46Q18 38 28 16H92Q102 38 122 46L116 52H4ZM12 52H108V96H12Z"/><path d="M22 60H52V96H22ZM68 60H98V96H68Z" ${l}/><path d="M37 60V96M22 78H52M83 60V96M68 78H98" stroke="#1d0b2e" stroke-width="2.5"/><path d="M56 96V74H64V96Z"/><path ${l} d="M60 73Q54 64 60 56Q66 64 60 73Z"/>`,
  kimo: `<path d="M-10 48Q14 40 26 18H94Q106 40 130 48L124 54H-4ZM34 18Q40 8 46 2H74Q80 8 86 18ZM4 54H116V84H4ZM-4 84H124V96H-4Z"/><path d="M42 2Q40-8 48-4M78 2Q80-8 72-4" fill="none"/><path d="M14 58H34V84H14ZM86 58H106V84H86ZM50 58H70V84H50Z" ${l}/><path d="M44 84H76L82 96H38Z" fill="#4a2a66"/>`,
  ex: `<path d="M0 40L22 14H98L120 40ZM12 40H108V78H12ZM16 78H24V96H16ZM56 78H64V96H56ZM96 78H104V96H96Z"/><path d="M12 48H108M12 56H108M12 64H108M12 72H108"/><path d="M46 44H74V78H46Z" ${l}/><path d="M52 48V74M60 48V74M68 48V74" stroke="#1d0b2e" stroke-width="2"/>`,
  ghost: `<path d="M-2 96Q60 72 122 96Z"/><path d="M24 92V26L30 18L36 26V92ZM48 88V40L53 33L58 40V88Z"/><path d="M27 34H33M27 44H33M27 54H33M51 48H55M51 58H55"/><path d="M74 90V58Q74 46 87 46Q100 46 100 58V90Z"/><path ${l} d="M78 32Q70 22 80 10Q81 18 87 20Q94 28 87 35Q82 37 78 32ZM8 62Q4 55 10 47Q11 53 15 55Q19 61 14 65Q10 66 8 62Z"/>`,
  kaguya: `${stalk(16, 18)}${stalk(38, 4)}${stalk(84, 8)}${stalk(104, 24)}${stalk(60, -4, `<path ${l} d="M56 46H64V68H56Z"/><circle ${l} cx="60" cy="57" r="17" opacity=".28"/>`)}<path d="M-4 96Q60 84 124 96Z"/>`,
  ada: `<path d="M6 96V26M42 96V20M78 96V20M114 96V26" stroke-width="3"/><path d="M6 38Q24 46 42 36Q60 46 78 36Q96 46 114 38V84Q96 90 78 82Q60 92 42 82Q24 90 6 84Z" fill="#e9dff0" stroke="#8a5bb0"/><path d="M6 52Q24 60 42 50Q60 60 78 50Q96 60 114 52V60Q96 68 78 58Q60 68 42 58Q24 68 6 60Z" fill="#1d0b2e" stroke="none"/><path d="M94 34V-10H112V22H96" fill="#c9304a"/><path ${l} d="M60 34Q50 22 60 6Q70 22 60 34Z"/>`,
  raid: `<path d="M-10 74Q60 20 130 74V84Q60 34-10 84Z"/><path d="M-10 66Q60 12 130 66M8 58V74M30 45V60M60 38V52M90 45V60M112 58V74" fill="none"/><path d="M24 66V96M46 56V96M74 56V96M96 66V96" stroke-width="4"/><g>${eye(54, 80, 1.1)}<g transform="translate(120 0) scale(-1 1)">${eye(54, 80, 1.1)}</g></g><path d="M-14 92Q0 86 14 92T42 92T70 92T98 92T134 92" fill="none" stroke="#7f8fd8"/>`,
  tabi: `<path d="M0 72Q60 88 122 62Q116 94 96 96H28Q8 94 0 72Z"/><path d="M58 76V-2" stroke-width="3"/><path d="M26 6H92Q84 34 92 58H26Q34 34 26 6Z" fill="#e9dff0"/><path d="M48 6Q54 34 48 58M70 6Q76 34 70 58" fill="none"/><path d="M96 66V46H112V62Z"/><path ${l} d="M100 50H108V59H100Z"/><path d="M-12 98Q2 92 16 98T44 98T72 98T100 98T132 98" fill="none" stroke="#7f8fd8"/>`,
};

/** 屏風の金の雲（右から、または左から、段になって張り出す） */
const cloud = (y: number, w: number, side: 1 | -1) =>
  `<path transform="translate(${side > 0 ? -20 : W + 20} ${y}) scale(${side} 1)" d="M0 0H${w * 0.62}a9 9 0 0 1 0 18H${w}a9 9 0 0 1 0 18H${w * 0.45}a8 8 0 0 1 0 16H0Z" stroke="#f3cf8c" stroke-width="1.2"/>`;
const LAND = `<defs>
<linearGradient id="hy-m-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f3d"/><stop offset="1" stop-color="#8a2f66"/></linearGradient>
<linearGradient id="hy-m-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2560"/><stop offset=".5" stop-color="#40204f"/><stop offset="1" stop-color="#2f1a4a"/></linearGradient>
<linearGradient id="hy-m-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8733c"/><stop offset="1" stop-color="#d9a75c"/></linearGradient></defs>
<rect width="${W}" height="300" fill="url(#hy-m-sky)"/><circle cx="196" cy="104" r="40" fill="#ffe6c4"/><circle cx="196" cy="104" r="66" fill="#ffb58a" opacity=".16"/>
<path d="M0 190L40 150 84 176 140 128 190 170 236 140 300 178 346 146 390 172V320H0Z" fill="#6b2a63"/>
<path d="M0 236Q90 196 190 226T390 214V${H}H0Z" fill="url(#hy-m-land)"/>
<g stroke="#8d5a94" stroke-width="1.6" opacity=".5" fill="none"><path d="M112 430L62 650M150 430L126 650M230 430L254 650M268 430L318 650M106 454H274M98 494H282M89 534H291M80 574H300M71 614H309"/></g>
<path d="M176 430L166 650H214L204 430Z" fill="#8d5a94" opacity=".34"/>
<path d="M390 440Q350 520 366 600T330 690 356 800V${H}H390Z" fill="#253064" opacity=".9"/>
<path d="M0 838Q70 812 150 828T290 812 390 822V${H}H0Z" fill="#253064"/>
<g fill="none" stroke="#5264ad" stroke-width="1.6" stroke-linecap="round"><path d="M20 862Q34 856 48 862T76 862M170 846Q184 840 198 846T226 846M176 962Q190 956 204 962T232 962M24 988Q38 982 52 988T80 988M296 980Q310 974 324 980T352 980"/></g>
<path d="M98 214Q150 250 90 330T190 470 304 380 294 250M190 510Q150 540 80 582M200 520Q250 560 316 584M190 520V640Q180 690 96 730M192 650Q230 690 284 740M286 770Q300 810 280 860M90 760Q110 800 96 868" fill="none" stroke="#e8c79a" stroke-width="2.6" stroke-dasharray="1 8" stroke-linecap="round" opacity=".75"/>
<g fill="url(#hy-m-gold)">${cloud(256, 120, -1)}${cloud(402, 104, 1)}${cloud(634, 150, -1)}${cloud(788, 128, 1)}</g>`;

/** 都のまわりの絵地図。場所を押すと、その挑戦が下から出てくる */
export default function ChallengeMap({ spots, at, right, onPick, onShut, onClose }: { spots: Spot[]; at: string; right: React.ReactNode; onPick: (id: SpotId) => void; onShut: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const now = spots.find((x) => x.id === at);
  // 戦いから戻ったときは、その場所が見える所から始める
  useEffect(() => {
    if (!at) return;
    box.current?.querySelector(`[data-spot="${CSS.escape(at)}"]`)?.scrollIntoView({ block: "center" });
    panel.current?.focus({ preventScroll: true });
  }, [at]);
  useEffect(() => {
    if (!at) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onShut();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [at, onShut]);
  return (
    <div className="hy-world">
      <header>
        <button onClick={onClose} className="hy-back">
          戻る
        </button>
        <h1 className="hy-brush">挑戦</h1>
        <span className="hy-right">{right}</span>
      </header>
      <div ref={box} className="hy-land" inert={!!now}>
        <div style={{ aspectRatio: `${W} / ${H}` }}>
          <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: LAND }} />
          {spots.map((x) => {
            const [cx, cy, k] = AT[x.id];
            return (
              <button key={x.id} data-spot={x.id} className={`hy-spot ${x.on ? "hy-spot-on" : ""} ${x.off ? "hy-spot-off" : ""}`} style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%`, width: `${((120 * k) / W) * 100}%` }} onClick={() => onPick(x.id)}>
                <SpotArt id={x.id} />
                <b className="hy-brush">{x.name}</b>
                <small>{x.state}</small>
              </button>
            );
          })}
        </div>
      </div>
      {now && (
        <div className="hy-veil" onClick={(e) => e.target === e.currentTarget && onShut()}>
          <div key={now.id} ref={panel} className="hy-scroll" role="dialog" aria-modal="true" aria-label={now.name} tabIndex={-1}>
            <div className={`hy-scroll-top ${now.off ? "hy-spot-off" : ""}`}>
              {now.face ? <Portrait yokai={now.face} /> : <SpotArt id={now.id} />}
              <h2 className="hy-brush">{now.name}</h2>
              <button className="hy-x" onClick={onShut} aria-label="地図にもどる">
                ×
              </button>
            </div>
            <div className="hy-chal">{now.body()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
const SpotArt = ({ id }: { id: SpotId }) => <svg className="hy-spot-art" viewBox="-14 -14 148 114" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[id] }} />;

/** 決まりの説明。ふだんは閉じておく */
export function Rules({ children }: { children: React.ReactNode }) {
  return (
    <details className="hy-rules">
      <summary>くわしい決まり</summary>
      {children}
    </details>
  );
}
/** 勝つともらえる物 */
export const Loot = ({ children }: { children: React.ReactNode }) => (
  <p className="hy-loot">
    <b>ごほうび</b>
    <span>{children}</span>
  </p>
);
