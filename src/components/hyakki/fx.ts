import type { OugiFx } from "./ougi-fx";

/** 戦いの火花・斬撃（canvas） */
type P = { x: number; y: number; dx: number; dy: number; r: number; l: number; v: number; col: string; a?: number; bend?: number; g?: number; s?: Shape; pts?: number[] };
/** shaft＝飛ぶ矢・まっすぐな光、bolt＝稲妻、ring＝広がる輪、moon＝三日月、flash＝画面の明るみ（1回だけ・うすく） */
type Shape = "shaft" | "bolt" | "ring" | "moon" | "flash";
const R = (a: number, b: number) => a + Math.random() * (b - a);

export function makeFx(c: HTMLCanvasElement, still: boolean) {
  let ps: P[] = [];
  let raf = 0;
  let last = 0;
  // 画面いっぱいの絵を毎コマ送り直すので、細かさは1.5倍までにする（2倍だと1コマの手間が約1.7倍になり、弱い端末や低電力モードで重い）
  const d = Math.min(1.5, devicePixelRatio || 1);
  let w = 0;
  let h = 0;
  /** 大きさは動き始めに1回だけ測る（毎コマ測ると、そのたびに画面の並べ直しが起きる） */
  const fit = () => {
    w = c.clientWidth;
    h = c.clientHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
    }
  };
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const frame = (t: number) => {
    // 画面の書きかえが速い端末でも、同じ速さで動かす
    const k = last ? Math.min(3, (t - last) / 16.7) : 1;
    last = t;
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    ps = ps.filter((p) => p.l > 0);
    for (const p of ps) {
      p.l -= p.v * k;
      const l = Math.max(0, p.l);
      g.fillStyle = p.col;
      if (p.s) {
        g.strokeStyle = p.col;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.globalAlpha = Math.min(1, l * 2);
        if (p.s === "shaft") {
          p.x += p.dx * k;
          p.y += p.dy * k;
          const n = Math.hypot(p.dx, p.dy) || 1;
          g.lineWidth = p.r;
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x - (p.dx / n) * p.r * 16, p.y - (p.dy / n) * p.r * 16);
          g.stroke();
        } else if (p.s === "bolt") {
          g.lineWidth = p.r * l;
          g.beginPath();
          for (let i = 0; i < p.pts!.length; i += 2) g.lineTo(p.pts![i], p.pts![i + 1]);
          g.stroke();
        } else if (p.s === "ring") {
          g.lineWidth = 7 * l + 1;
          g.beginPath();
          g.arc(p.x, p.y, p.r * (1 - l * l), 0, 7);
          g.stroke();
        } else if (p.s === "moon") {
          const r = p.r * Math.min(1, (1 - l) * 5);
          g.beginPath();
          g.arc(p.x, p.y, r, 0.6, 3.9);
          g.arc(p.x + r * 0.34, p.y - r * 0.3, r * 0.82, 3.75, 0.75, true);
          g.fill();
        } else {
          g.globalAlpha = l * 0.35;
          g.fillRect(0, 0, w, h);
        }
      } else if (p.bend !== undefined) {
        // 斬撃：両はしが細い弧
        const e = Math.min(1, (1 - l) * 4);
        const len = Math.hypot(p.dx, p.dy);
        const ux = -p.dy / len;
        const uy = p.dx / len;
        const th = p.r * Math.min(1, l * 1.5);
        const x2 = p.x + p.dx * e;
        const y2 = p.y + p.dy * e;
        const mx = (p.x + x2) / 2 + ux * p.bend;
        const my = (p.y + y2) / 2 + uy * p.bend;
        g.globalAlpha = Math.min(1, l * 2);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.quadraticCurveTo(mx + ux * th, my + uy * th, x2, y2);
        g.quadraticCurveTo(mx - ux * th, my - uy * th, p.x, p.y);
        g.fill();
      } else {
        p.x += p.dx * k;
        p.y += p.dy * k;
        p.dy += (p.g ?? 0.07) * k;
        p.a = (p.a ?? 0) + 0.08 * k;
        g.globalAlpha = Math.min(1, l * 1.5);
        g.beginPath();
        g.ellipse(p.x, p.y, p.r, p.r * 0.5, p.a, 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    if (ps.length) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      last = 0;
    }
  };
  const go = () => {
    if (raf) return;
    fit();
    raf = requestAnimationFrame(frame);
  };

  return {
    burst(x: number, y: number, n: number, cols: string[], speed = 5) {
      if (still) return;
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.3);
        const v = R(0.3, 1) * speed;
        ps.push({ x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v - 1.5, a, r: R(2.5, 8), l: 1, v: R(0.012, 0.026), col: cols[i % cols.length] });
      }
      go();
    },
    /** 奥義：武器ごとの演出（ougi-fx.ts）。x,y＝相手の体のまん中、k＝絵の倍率 */
    ougi([kind, n]: OugiFx, x: number, y: number, k: number, col: string) {
      if (still) return;
      const at = (ms: number, fn: () => P[]) => {
        const t = setTimeout(() => {
          timers.delete(t);
          ps.push(...fn());
          go();
        }, ms);
        timers.add(t);
      };
      const line = (dx: number, dy: number, r: number, c: string, x0 = x - dx * 12 * k, y0 = y - dy * 12 * k): P => ({ s: "shaft", x: x0, y: y0, dx: dx * k, dy: dy * k, r: r * k, l: 1, v: 0.045, col: c });
      const ring = (r: number, c = col): P => ({ s: "ring", x, y, dx: 0, dy: 0, r: r * k, l: 1, v: 0.028, col: c });
      const each = (gap: number, fn: (i: number) => P[]) => {
        for (let i = 0; i < n; i++) at(i * gap, () => fn(i));
      };
      const cut = (a: number, long: number, r: number, off = 0): P[] => {
        const dx = Math.cos(a) * long * k;
        const dy = Math.sin(a) * long * k;
        const o = { x: x - dx / 2, y: y - dy / 2 + off, dx, dy, bend: R(-24, 24), l: 1, v: 0.04 };
        return [{ ...o, r: r * k, col }, { ...o, r: r * 0.55 * k, col: "#fff" }];
      };
      const puff = (c: string[], up: number, m = 5): P[] => Array.from({ length: m }, (_, i) => ({ x: x + R(-110, 110) * k, y: y + R(40, 130) * k, dx: R(-0.8, 0.8), dy: -R(2, 5) * up, g: -0.03, r: R(4, 12) * k, l: 1, v: R(0.018, 0.03), col: c[i % c.length] }));
      if (kind === "rain") each(26, (i) => [line(R(-1.5, -0.5) * 3, R(13, 17), 4, i % 3 ? col : "#fff", x + R(-130, 170) * k, y - R(230, 280) * k)]);
      else if (kind === "four") each(110, (i) => [line(Math.cos((i * 2 + 1) * 0.785) * 15, Math.sin((i * 2 + 1) * 0.785) * 15, 5, i % 2 ? col : "#fff"), ring(70)]);
      else if (kind === "shot") each(230, () => [line(11, -6.6, 15, col, x - 170 * k, y + 110 * k), line(11, -6.6, 7, "#fff", x - 170 * k, y + 110 * k), ring(150)]);
      else if (kind === "bolt") {
        at(0, () => [{ s: "flash", x: 0, y: 0, dx: 0, dy: 0, r: 0, l: 1, v: 0.05, col: "#fff" }]);
        each(130, () => {
          const pts: number[] = [];
          const x0 = x + R(-90, 90) * k;
          for (let j = 0; j <= 8; j++) pts.push(x0 + ((x - x0) * j) / 8 + (j % 8 ? R(-26, 26) * k : 0), y + 90 * k - (1 - j / 8) * 320 * k);
          return [{ s: "bolt", x, y, dx: 0, dy: 0, r: 16 * k, l: 1, v: 0.04, col, pts }, { s: "bolt", x, y, dx: 0, dy: 0, r: 7 * k, l: 1, v: 0.04, col: "#fff", pts }];
        });
      } else if (kind === "fire") each(60, () => puff([col, "#ffd34d", "#ff5a2e"], 1.5, 7));
      else if (kind === "water") each(60, (i) => [...puff([col, "#fff", "#5fb8ff"], 1.1, 5), ...(i % 4 ? [] : [ring(190)])]);
      else if (kind === "leaf") each(50, (i) => Array.from({ length: 3 }, () => ({ x: x - 190 * k, y: y + R(-130, 110) * k, dx: R(6, 11) * k, dy: R(-1.6, 1), g: 0, r: R(5, 11) * k, l: 1, v: 0.024, a: R(0, 6), col: i % 3 ? col : "#fff" })));
      else if (kind === "moon") {
        at(0, () => [{ s: "moon", x, y, dx: 0, dy: 0, r: 130 * k, l: 1, v: 0.022, col }, ring(210, "#fff")]);
        each(90, (i) => cut(-0.6 + i * 0.5, 330, 14));
      } else if (kind === "ring") each(150, (i) => [ring(110 + i * 45, i % 2 ? "#fff" : col)]);
      else if (kind === "light") {
        at(0, () => [ring(180, "#fff")]);
        each(0, (i) => [line(Math.cos((i / n) * 6.28) * 11, Math.sin((i / n) * 6.28) * 10, 8, i % 2 ? col : "#fff", x, y)]);
      } else if (kind === "stab") each(90, (i) => [line(12, R(-6, -3), 9, i % 2 ? "#fff" : col, x - 190 * k, y + (R(-60, 60) + 70) * k)]);
      else if (kind === "sweep") each(170, (i) => cut(i % 2 ? 3.3 : -0.12, 440, 40, (i * 40 - 20) * k));
      else each(n > 7 ? 55 : 95, (i) => cut(i * 2.4 + 0.6, 330, n > 5 ? 13 : 22));
    },
    /** arrow：弓のとき、矢を放つ手もとの位置。それ以外は斬る */
    slash(x: number, y: number, k: number, big: boolean, col: string, arrow: { x: number; y: number } | null) {
      if (still) return;
      for (let i = 0; i < (big ? 3 : 1); i++) {
        const t = setTimeout(() => {
          timers.delete(t);
          const s = i % 2 ? -1 : 1;
          const o = arrow
            ? { x: arrow.x, y: arrow.y, dx: x - arrow.x + s * i * 16 * k, dy: y - arrow.y + i * 20, bend: s * 12 }
            : { x: x - s * 205 * k, y: y - 120 * k + i * 34, dx: s * 410 * k, dy: (230 - i * 60) * k, bend: R(-50, 50) };
          const w = arrow ? 0.45 : 1;
          ps.push({ ...o, l: 1, v: 0.034, r: (big ? 34 : 22) * k * w, col }, { ...o, l: 1, v: 0.034, r: (big ? 20 : 12) * k * w, col: "#fff" });
          go();
        }, i * 120);
        timers.add(t);
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      ps = [];
    },
  };
}
export type Fx = ReturnType<typeof makeFx>;
