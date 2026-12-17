/**
 * 夜桜の花びらが落ちる動きを、毎回ちがう軌跡で計算する。
 * 決まった形をくり返すと「動かされている」ように見えるので、
 * 揺れの幅・揺れの速さ・落ちる速さ・風を、それぞれゆっくりランダムに変わり続ける量にして、
 * 同じ動きが二度と出ないようにする。速さはいつも途切れずにつながる。
 *
 * - 左右の揺れ：振り子の弧のように、真ん中で低く・横へ速く、端で持ち上がってゆっくり向きを変える
 *   幅と速さはゆっくり少しずつ変わる（変わり方がギザギザだったり急だったりすると、小刻みに震えて見える）
 * - 傾き：揺れに少し先立って傾き（振り子の糸の向き）、ときどきくるっと1回転する
 * - 風：ゆっくり変わる横向きの流れ
 * 単位は px と秒。
 */

export type PetalFrame = { t: number; x: number; y: number; spin: number; flip: number };

type Rand = () => number;

function gauss(rand: Rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/**
 * 平均へ戻りながらランダムに揺らぐ量（ゆっくり変わる乱れ）。tau 秒くらいで平均へ戻る。
 * 乱れそのものはギザギザ（毎瞬ランダムに増減する）なので、そのまま位置や傾きに使うと小刻みに震えて見える。
 * なめらかにする処理を2回通して、値も変わる速さも途切れずにつながるようにしてから使う
 */
function drift(v: number, mean: number, tau: number, sd: number, smooth = 1.2) {
  let s1 = v;
  let s2 = v;
  return (dt: number, rand: Rand) => {
    v += ((mean - v) / tau) * dt + sd * Math.sqrt((2 * dt) / tau) * gauss(rand);
    s1 += ((v - s1) / smooth) * dt;
    s2 += ((s1 - s2) / smooth) * dt;
    return s2;
  };
}

/** lo〜hi の外へ出ないように、端に近づくほどやわらかく押し戻す（角ができない） */
function soft(v: number, lo: number, hi: number) {
  const mid = (lo + hi) / 2;
  const half = (hi - lo) / 2;
  return mid + half * Math.tanh((v - mid) / half);
}

/** 1枚の花びらを、y0 から yEnd まで落とした軌跡を step 秒ごとに返す */
export function simulatePetal(opts: { x0: number; y0: number; yEnd: number; rand?: Rand; step?: number; speed?: number }): PetalFrame[] {
  const rand = opts.rand ?? Math.random;
  const step = opts.step ?? 1 / 20;
  const dt = 1 / 120;

  // 花びらごとの性質
  const fall = (opts.speed ?? 16) * (0.8 + 0.4 * rand()); // 平均の落ちる速さ（px/s）
  const amp0 = 22 + 16 * rand(); // ふだんの揺れの幅（px）
  const w0 = (2 * Math.PI) / (3.8 + 1.4 * rand()); // ふだんの揺れの速さ（1往復 3.8〜5.2 秒）
  const depth = 0.5 + 0.15 * rand(); // 弧の深さ（揺れの幅に対する割合）
  const tilt0 = 0.45 + 0.35 * rand(); // 揺れの端での傾き（ラジアン）
  const spinDir = rand() < 0.5 ? -1 : 1;

  const amp = drift(amp0 * (0.8 + 0.4 * rand()), amp0, 9, amp0 * 0.2);
  const freq = drift(w0, w0, 10, w0 * 0.07);
  const wind = drift(-4 + 6 * rand(), -2.5, 14, 3);
  const vfall = drift(fall, fall, 10, fall * 0.1);

  let phase = rand() * Math.PI * 2;
  let x = 0;
  let y = 0;
  let prevSwing = Number.NaN;
  let prevArc = 0;
  let extraSpin = 0; // ときどきの1回転
  let spinT = -1; // 1回転の進み具合（0〜1、回っていないときは -1）
  let spinBase = 0;
  const SPIN_SEC = 2.4;
  let flip = rand() * Math.PI * 2; // 奥行き方向の回転（裏返りかけて細く見える）
  const flipRate = (0.4 + 0.6 * rand()) * (rand() < 0.5 ? -1 : 1);

  const out: PetalFrame[] = [];
  let t = 0;
  let next = 0;
  for (let guard = 0; guard < 120 * 600; guard++) {
    const a = soft(amp(dt, rand), amp0 * 0.7, amp0 * 1.35);
    const w = soft(freq(dt, rand), w0 * 0.87, w0 * 1.15);
    const wx = wind(dt, rand);
    const vf = Math.max(8, vfall(dt, rand));

    if (t >= next) {
      const tilt = -tilt0 * (a / amp0) * Math.sin(phase + 0.5);
      out.push({ t, x: opts.x0 + x, y: opts.y0 + y, spin: ((tilt + extraSpin) * 180) / Math.PI, flip: (flip * 180) / Math.PI });
      next += step;
      if (opts.y0 + y > opts.yEnd) break;
    }

    phase += w * dt;
    const swing = a * Math.sin(phase);
    // 振り子の弧：真ん中（sin=0）がいちばん低く、横向きにいちばん速く動く。
    // 端（sin=±1）では持ち上がって止まりかけ、向きを変えてまた下りていく
    const arc = -depth * a * Math.sin(phase) ** 2;
    if (Number.isNaN(prevSwing)) {
      prevSwing = swing;
      prevArc = arc;
    }
    x += wx * dt + (swing - prevSwing);
    y += vf * dt + (arc - prevArc);
    prevSwing = swing;
    prevArc = arc;

    // ときどき、くるっと1回転（ゆっくり回り始めて、ゆっくり止まる）
    if (spinT < 0 && rand() < dt / 30) spinT = 0;
    if (spinT >= 0) {
      spinT = Math.min(1, spinT + dt / SPIN_SEC);
      const e = spinT * spinT * (3 - 2 * spinT);
      extraSpin = spinBase + e * Math.PI * 2 * spinDir;
      if (spinT >= 1) {
        spinBase = extraSpin;
        spinT = -1;
      }
    }
    flip += flipRate * dt;
    t += dt;
  }
  return out;
}
