/** 戦いの火花・斬撃（canvas） */
type P = { x: number; y: number; dx: number; dy: number; r: number; l: number; v: number; col: string; a?: number; bend?: number };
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
      if (p.bend !== undefined) {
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
        p.dy += 0.07 * k;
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
