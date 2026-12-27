/**
 * 妖怪と強敵の絵（SVG の中身。390×800 の画面の上の方に置く）。
 * 月を背にした影絵。形だけで何の妖怪かわかるようにし、顔は光る目だけにする（口・ほお・まゆ・黒目・模様の色は描かない）。
 * かわいくも気味悪くもしない。色は、妖怪ごとの光（ふち・目・月の明かり）だけで付ける（HUE）。表情は、目の開き方だけで見せる。
 * 左右対称の部分は左半分だけ描き、mirror で右側も出す
 */
import type { FoeId } from "@/lib/hyakki-data";
import { own } from "./art-parts";

/** 同じ層を、左と、裏返した右に */
const both = (l: Layer): Layer[] => [l, { ...l, flip: true }];
/** 層の中の位置（390×480 の枠）を割合で */
const at = (x: number, y: number) => `${((x / 390) * 100).toFixed(1)}% ${((y / 480) * 100).toFixed(1)}%`;
const mirror = (s: string) => `${s}<g transform="translate(390 0) scale(-1 1)">${s}</g>`;
/** 影の色と、重なりを見分けるための細いふち */
const INK = "#1d0e33";
const RIM = "#64468f";
/** 足もとは夕もやに溶ける */
const DEF = `<defs><linearGradient id="hyInk" gradientUnits="userSpaceOnUse" x1="0" y1="344" x2="0" y2="400"><stop stop-color="${INK}"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient><linearGradient id="hyRim" gradientUnits="userSpaceOnUse" x1="0" y1="320" x2="0" y2="396"><stop stop-color="${RIM}"/><stop offset="1" stop-color="${RIM}" stop-opacity="0"/></linearGradient></defs>`;
/** 影の形 */
const shape = (d: string) => `<path d="${d}" fill="url(#hyInk)" stroke="url(#hyRim)" stroke-width="2" stroke-linejoin="round"/>`;
/** 影の中の線（毛並み・着物の合わせなど） */
const line = (d: string, w = 2) => `<path d="${d}" fill="none" stroke="url(#hyRim)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** 影の太い線（尾・首・脚） */
const limb = (d: string, w: number) =>
  `<path d="${d}" fill="none" stroke="url(#hyRim)" stroke-width="${w + 4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#hyInk)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** 左の目。つり上がった光だけ。取り返す番（hy-rage）では赤くなる */
const eye = (x: number, y: number, k = 1) => `<path class="hy-eye" transform="translate(${x} ${y}) scale(${k})" d="M-15-8Q4-6 13 6-6 9-15-8Z"/><path class="hy-eye hy-shut" transform="translate(${x} ${y}) scale(${k})" d="M-15-3Q0 3 13 2 0 8-15-3Z"/>`;
const eyes = (dx: number, y: number, k = 1) => mirror(eye(195 - dx, y, k));

/* ---------- 九尾の狐 ---------- */
const TAILS = [-80, 80, -60, 60, -40, 40, -20, 20, 0];
const tail = (r: number) => `<g transform="translate(195 300) scale(${1 - Math.abs(r) / 450}) translate(-195 -300)">${shape("M195 300C172 250 162 186 172 132 178 104 190 84 204 58 206 84 220 106 222 138 226 190 216 252 195 300Z")}</g>`;
const kitsuneBody = `<g transform="translate(0 30)">
${shape("M195 196C168 204 160 236 156 268 146 306 142 350 146 404H244C248 350 244 306 234 268 230 236 222 204 195 196Z")}${line("M176 300L186 312 195 302 204 312 214 300")}
${shape("M195 160C188 156 182 156 176 158L150 104C140 126 138 152 144 178 142 188 138 196 132 204 146 210 160 216 172 230 180 242 188 250 195 252 202 250 210 242 218 230 230 216 244 210 258 204 252 196 248 188 246 178 252 152 250 126 240 104L214 158C208 156 202 156 195 160Z")}
${eyes(26, 200)}</g>`;
const kitsune = `<g>${TAILS.map((r) => `<g transform="rotate(${r} 195 262)">${tail(r)}</g>`).join("")}${kitsuneBody}</g>`;

/* ---------- 猫又 ---------- */
const nekoTail = limb("M176 366C104 372 74 316 92 262 104 224 78 196 66 160 60 140 68 120 82 112", 15);
const nekoBody = `<g>${shape("M195 206C168 210 162 240 156 270 144 304 138 350 142 404H248C252 350 246 304 234 270 228 240 222 210 195 206Z")}
${shape("M195 144C186 143 178 144 170 147L146 108C136 128 132 150 133 172 128 208 156 238 195 238 234 238 262 208 257 172 258 150 254 128 244 108L220 147C212 144 204 143 195 144Z")}
${line("M146 204L108 198M147 212L110 216M244 204L282 198M243 212L280 216")}${eyes(28, 188)}</g>`;
const nekomata = mirror(nekoTail) + nekoBody;

/* ---------- 羅城門の鬼：金棒をかつぐ ---------- */
const oni = `<g><g transform="rotate(24 276 260)">${shape("M266 280L258 128C258 108 294 108 294 128L286 280Z")}${line("M260 150H292M261 176H291M263 202H289M264 228H288")}</g>
${shape("M195 214C160 214 112 226 92 262 78 292 74 340 80 404H310C316 340 312 292 298 262 278 226 230 214 195 214Z")}${line("M118 404C122 360 124 330 132 300M272 404C268 360 266 330 258 300M160 268Q178 284 195 272 212 284 230 268")}
${mirror(shape("M168 152C144 142 134 112 142 78 154 102 172 116 188 132Z"))}
${shape("M195 124C184 122 176 126 170 132 158 134 148 144 148 156 138 166 136 180 142 192 140 206 146 218 154 224 160 244 178 256 195 256 212 256 230 244 236 224 244 218 250 206 248 192 254 180 252 166 242 156 242 144 232 134 220 132 214 126 206 122 195 124Z")}
${eyes(24, 198)}</g>`;

/* ---------- 土蜘蛛：糸で下がる ---------- */
const LEGS = ["M172 236L112 168 92 84", "M168 248L82 212 44 142", "M168 260L84 278 48 344", "M174 272L122 322 108 386"];
const kumoThread = `<path d="M195-20V130" stroke="${INK}" stroke-width="2"/>`;
const kumoBody = `<g>${shape("M195 104C238 104 262 136 262 172 262 210 232 236 195 236 158 236 128 210 128 172 128 136 152 104 195 104Z")}${line("M158 138Q195 160 232 138M146 168Q195 194 244 168")}
${shape("M195 220C222 220 236 238 236 258 236 280 216 296 195 296 174 296 154 280 154 258 154 238 168 220 195 220Z")}
${eyes(18, 262, 0.9)}${eyes(30, 246, 0.42)}</g>`;
const tsuchigumo = kumoThread + mirror(LEGS.map((d) => limb(d, 9)).join("")) + kumoBody;

/* ---------- 天狗：翼を広げた、横向きのからす天狗 ---------- */
const tenguWing = `<g>${shape("M176 244C140 216 100 160 40 128 34 158 40 184 54 204 42 206 34 204 26 200 32 230 50 252 72 262 62 268 52 268 44 266 60 292 86 306 112 306 106 314 98 318 90 320 120 340 154 334 180 318Z")}${line("M54 204C84 226 122 242 160 254M72 262C100 272 132 278 164 280M112 306C130 306 150 302 168 298")}</g>`;
const tenguBody = `<g>${shape("M195 222C168 226 158 256 154 290 148 330 148 368 152 404H238C242 368 242 330 236 290 232 256 222 226 195 222Z")}${line("M172 246L206 300 202 404M222 246L206 300")}
${shape("M206 130C176 128 158 146 154 168 132 176 112 192 98 218 122 208 142 206 158 210 166 230 184 240 206 240 236 240 254 216 254 186 254 154 234 132 206 130Z")}${line("M154 168C160 180 162 196 158 210M114 206C130 198 146 194 160 194")}
${shape("M180 134L186 108H212L216 131C204 138 190 138 180 134Z")}<path class="hy-eye" d="M172 172Q190 166 204 176 188 186 172 172Z"/><path class="hy-eye hy-shut" d="M172 174Q188 178 204 176 188 183 172 174Z"/></g>`;
const tengu = mirror(tenguWing) + tenguBody;

/* ---------- 強敵・鵺：猿の顔・虎の体・蛇の尾 ---------- */
const nueSnake = `<g>${limb("M240 350C316 364 344 312 322 266 306 232 316 190 330 162", 17)}${shape("M330 112C346 118 354 138 352 154 348 172 340 182 328 184 314 180 306 168 306 152 308 134 316 118 330 112Z")}<g transform="translate(0 -4)">${eye(318, 154, 0.55)}<g transform="translate(658 0) scale(-1 1)">${eye(318, 154, 0.55)}</g></g></g>`;
const nueBody = `<g>${shape("M195 220C146 220 112 244 104 284 96 324 98 364 102 408H288C292 364 294 324 286 284 278 244 244 220 195 220Z")}${line("M168 404C168 380 172 362 178 350M222 404C222 380 218 362 212 350")}${mirror(line("M108 284Q128 286 140 296M103 308Q122 310 134 320M102 332Q118 334 130 342", 5))}
${shape("M195 92C186 98 178 100 168 98 162 108 152 114 142 114 140 126 132 136 122 142 126 154 124 166 116 176 124 186 126 198 124 210 134 216 142 226 144 238 156 238 166 244 172 254 182 250 190 252 195 260 200 252 208 250 218 254 224 244 234 238 246 238 248 226 256 216 266 210 264 198 266 186 274 176 266 166 264 154 268 142 258 136 250 126 248 114 238 114 228 108 222 98 212 100 204 98 195 92Z")}
${line("M195 146C180 126 150 138 150 168 150 184 158 192 160 202 164 224 180 234 195 234 210 234 226 224 230 202 232 192 240 184 240 168 240 138 210 126 195 146Z")}${eyes(22, 182, 0.95)}</g>`;
const nue = nueSnake + nueBody;

/* ---------- 強敵・酒呑童子：長い角と髪、大盃 ---------- */
const shutenBody = `<g>${mirror(shape("M172 146C138 134 116 96 126 44 142 84 168 104 192 124Z"))}
${shape("M195 112C160 108 132 130 128 164 116 196 118 226 104 254 112 256 118 254 122 250 116 282 104 304 90 322 104 324 114 320 122 314H268C276 320 286 324 300 322 286 304 274 282 268 250 272 254 278 256 286 254 272 226 274 196 262 164 258 130 230 108 195 112Z")}
${shape("M195 236C152 238 104 262 86 306 74 338 70 372 70 404H320C320 372 316 338 304 306 286 262 238 238 195 236Z")}${line("M160 246L206 330 200 404M230 246L206 330M118 404C120 372 126 348 136 326")}
${shape("M195 134C164 134 150 158 150 184 150 220 172 248 195 256 218 248 240 220 240 184 240 158 226 134 195 134Z")}${line("M195 134C188 154 172 164 151 168M195 134C202 154 218 164 239 168")}
${eyes(23, 196)}</g>`;
const shutenCup = `<g><path d="M226 318C238 356 326 356 338 318Z" fill="#c4263f"/><ellipse cx="282" cy="318" rx="56" ry="9" fill="#e8485a"/></g>`;
const shuten = shutenBody + shutenCup;

/* ---------- 強敵・八岐大蛇：八つの首 ---------- */
const head = (x: number, y: number, s: number, r: number) => {
  // 外側の首は外へふくらませ、内側の首はまっすぐ立てる（重なりすぎないように）
  const far = Math.abs(x - 195);
  const neck = `M195 400C${195 + (x - 195) * (far > 120 ? 1.15 : 0.5)} 390 ${x + Math.sign(x - 195) * (far > 120 ? 8 : -16)} ${y + 130 * s} ${x} ${y + 14 * s}`;
  return `<g>${limb(neck, 30 * s)}<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0-46C14-44 22-34 26-22L44-34C42-16 38 0 30 12 24 26 14 40 0 44-14 40-24 26-30 12-38 0-42-16-44-34L-26-22C-22-34-14-44 0-46Z" fill="${INK}" stroke="${RIM}" stroke-width="${2 / s}" stroke-linejoin="round"/>${eye(-15, 2, 0.8)}<g transform="scale(-1 1)">${eye(-15, 2, 0.8)}</g></g></g>`;
};
const heads = [head(195, 78, 0.8, 0), head(108, 112, 0.74, -10), head(282, 112, 0.74, 10), head(46, 186, 0.7, -14), head(344, 186, 0.7, 14), head(104, 252, 0.84, -8), head(286, 252, 0.84, 8), head(195, 206, 1.15, 0)];
const orochi = heads.join("");

/* ---------- 大妖怪・大百足：山を巻くように身をくねらせる ---------- */
/** 胴の通り道（下から頭へ）。節ごとに脚を出す */
const MUKADE = [[104, 452], [148, 402], [204, 370], [262, 344], [300, 306], [294, 262], [244, 240], [186, 234], [128, 216], [94, 176], [104, 130], [146, 98]];
const mukadeBody = (() => {
  const seg = MUKADE.map(([x, y], i) => {
    const [px, py] = MUKADE[Math.max(0, i - 1)];
    const [nx, ny] = MUKADE[Math.min(MUKADE.length - 1, i + 1)];
    return { x, y, a: (Math.atan2(ny - py, nx - px) * 180) / Math.PI };
  });
  const feet = seg.map(({ x, y, a }) => `<g transform="translate(${x} ${y}) rotate(${a.toFixed(0)})">${[-13, 13].map((d) => `<path d="M${d} 20Q${d - 4} 40 ${d - 16} 50M${d} -20Q${d - 4} -40 ${d - 16} -50" fill="none" stroke="url(#hyRim)" stroke-width="8" stroke-linecap="round"/><path d="M${d} 20Q${d - 4} 40 ${d - 16} 50M${d} -20Q${d - 4} -40 ${d - 16} -50" fill="none" stroke="url(#hyInk)" stroke-width="5" stroke-linecap="round"/>`).join("")}</g>`);
  const body = seg.map(({ x, y, a }) => `<rect x="-33" y="-25" width="66" height="50" rx="20" transform="translate(${x} ${y}) rotate(${a.toFixed(0)})" fill="url(#hyInk)" stroke="url(#hyRim)" stroke-width="2"/>`);
  return `<g>${feet.join("")}${body.join("")}</g>`;
})();
const mukadeHead = `<g>${limb("M222 92C250 70 270 70 290 82M218 124C246 128 262 142 270 164", 5)}
${shape("M150 74C176 60 212 66 226 92 232 104 230 120 222 130 206 146 172 146 152 128 138 112 136 86 150 74Z")}<g transform="rotate(10 196 102)">${eye(196, 100, 0.95)}</g></g>`;
const mukade = mukadeBody + mukadeHead;

/* ---------- 大妖怪・道成寺の大蛇：鐘に巻きつく ---------- */
const dojojiBody = `<g>${shape("M195 150C150 150 132 184 128 232 124 296 116 340 102 372H288C274 340 266 296 262 232 258 184 240 150 195 150Z")}${shape("M182 152C176 132 184 122 195 122 206 122 214 132 208 152Z")}${line("M130 214H260M124 262H266M112 344H278M170 214V344M220 214V344")}
${limb("M60 392C140 404 286 392 310 344 326 306 270 296 200 304 128 312 80 288 100 250 118 218 196 236 252 226 312 214 312 168 288 138", 30)}</g>`;
const dojojiHead = `<g>${shape("M282 46C306 50 322 72 320 98 318 120 306 138 288 146 268 146 250 132 242 112 236 88 246 60 282 46Z")}${line("M288 48C318 60 344 92 348 134M282 46C306 50 330 70 338 100M272 50C252 58 236 74 230 96", 3)}<g transform="rotate(-6 280 100)">${eye(262, 98, 0.8)}<g transform="translate(566 0) scale(-1 1)">${eye(264, 98, 0.8)}</g></g></g>`;
const dojoji = dojojiBody + dojojiHead;

/* ---------- 大妖怪・牛鬼：牛の角と、岩のような肩 ---------- */
const ushioni = `<g>${shape("M195 190C140 176 82 196 58 246 40 290 38 348 46 404H344C352 348 350 290 332 246 308 196 250 176 195 190Z")}${mirror(line("M74 262Q92 246 114 244M62 300Q84 280 110 280M58 340Q80 322 104 324", 5) + line("M118 404C116 376 122 350 134 330"))}
${mirror(shape("M160 142C124 140 88 120 80 72 74 52 84 36 98 34 94 76 124 104 170 112Z") + shape("M150 164C128 158 108 164 98 180 114 194 136 194 154 186Z"))}
${shape("M195 116C168 114 148 128 146 156 146 190 156 214 162 238 166 262 180 276 195 276 210 276 224 262 228 238 234 214 244 190 244 156 242 128 222 114 195 116Z")}${line("M176 250Q182 242 188 248M214 250Q208 242 202 248M195 118V146M184 118L188 140M206 118L202 140")}
${eyes(26, 180)}</g>`;

/* ---------- 百話目・青行灯：行灯の光の中に立つ ---------- */
const andon = `<g><circle cx="195" cy="236" r="150" fill="#5fd0ff" opacity=".16"/>
${shape("M195 120C158 120 140 150 142 186 136 236 118 268 108 300 100 338 98 374 98 404H292C292 374 290 338 282 300 272 268 254 236 248 186 250 150 232 120 195 120Z")}${mirror(shape("M174 128C162 108 158 86 164 62 172 86 182 104 190 122Z"))}
${line("M160 190C150 238 142 290 138 404M230 190C240 238 248 290 252 404M172 262L206 330 202 404M218 262L206 330")}${shape("M195 146C172 146 164 164 166 188 168 212 182 230 195 234 208 230 222 212 224 188 226 164 218 146 195 146Z")}${eyes(16, 190, 0.72)}
<g transform="translate(284 300)"><path d="M-26-40H26L32 40H-32Z" fill="#9fe6ff" opacity=".92"/><path d="M-26-40H26L32 40H-32ZM0-40V40M-29 0H29M-34 44H34M-20-40L-14-54H14L20-40" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g></g>`;

/* ---------- 大嶽丸：三本の角と、大袖の鎧、逆立つ髪 ---------- */
const otakeMane = shape("M195 70L178 92 156 72 152 98 122 84 128 114 94 110 110 138 76 146 102 164 72 186 104 192 82 222 116 218 104 250 136 240 134 266H256L254 240 286 250 274 218 308 222 286 192 318 186 288 164 314 146 280 138 296 110 262 114 268 84 238 98 234 72 212 92Z");
const otakeBody = `<g>${shape("M195 220C140 220 96 240 72 282 56 314 52 358 54 404H336C338 358 334 314 318 282 294 240 250 220 195 220Z")}
${mirror(shape("M152 232C112 212 58 222 24 262 26 292 34 322 50 344 66 312 104 286 146 282Z") + line("M32 288C58 256 104 244 150 250M40 316C64 280 106 264 148 266", 3))}
${line("M168 262L195 290 222 262M168 288L195 316 222 288M168 314L195 342 222 314", 4)}
${mirror(shape("M164 140C124 142 78 118 58 48 54 40 58 32 66 34 86 82 126 98 178 110Z"))}${shape("M181 118C184 84 188 52 195 22 202 52 206 84 209 118Z")}
${shape("M195 118C162 116 142 138 142 170 142 196 146 214 154 230L168 254 184 262H206L222 254 236 230C244 214 248 196 248 170 248 138 228 116 195 118Z")}${mirror(line("M143 166L176 160 195 176M150 220L172 226 180 258", 3))}
${eyes(26, 196, 0.98)}</g>`;
const otake = otakeMane + otakeBody;

const ART = { otake, kitsune, nekomata, oni, tsuchigumo, tengu, nue, shuten, orochi, mukade, dojoji, ushioni, andon };
/**
 * 動く部分を、絵の重なりの順に別々の層へ分けたもの。SVG の中の一部だけを動かすと、iPhone では毎コマ絵を全部描き直すので、
 * 層ごとに1枚の絵にして、できあがった絵を GPU で動かす（Scene.tsx）。move＝動かし方、flip＝左右を裏返す
 */
export type Layer = { art: string; move?: string; style?: Record<string, string>; flip?: boolean };
const tails = (ks: number[], delay: number): Layer => ({ art: ks.map((k) => `<g transform="rotate(${TAILS[k]} 195 262)">${tail(TAILS[k])}</g>`).join(""), move: "tail", style: { animationDelay: `${delay}s` } });
const LAYERS: Partial<Record<FoeId, Layer[]>> = {
  kitsune: [tails([0, 1, 2], 0), tails([3, 4, 5], -1.9), tails([6, 7, 8], -3.7), { art: kitsuneBody }],
  nekomata: [...both({ art: nekoTail, move: "tail", style: { animationDelay: "-1.3s" } }), { art: nekoBody }],
  tsuchigumo: [{ art: kumoThread }, ...both({ art: limb(LEGS[0], 9) + limb(LEGS[1], 9), move: "leg" }), ...both({ art: limb(LEGS[2], 9) + limb(LEGS[3], 9), move: "leg", style: { animationDelay: "-1.2s" } }), { art: kumoBody }],
  tengu: [...both({ art: tenguWing, move: "wing" }), { art: tenguBody }],
  nue: [{ art: nueSnake, move: "snake" }, { art: nueBody }],
  shuten: [{ art: shutenBody }, { art: shutenCup, move: "cup" }],
  orochi: [[0, 1, 2], [3, 4, 5], [6, 7]].map((ks, i) => ({ art: ks.map((k) => heads[k]).join(""), move: "neck", style: { transformOrigin: at(195, 420), animationDelay: `${-1.3 * i}s` } })),
  mukade: [{ art: mukadeBody }, { art: mukadeHead, move: "neck", style: { transformOrigin: at(146, 98) } }],
  dojoji: [{ art: dojojiBody }, { art: dojojiHead, move: "neck", style: { transformOrigin: at(288, 150) } }],
};
/** 妖怪ごとの色 [影, ふちの光, 目, 月の明かり] */
export const HUE: Record<FoeId, [string, string, string, string]> = {
  kitsune: ["#3b1230", "#ff8a4c", "#ffd84a", "#ff7a2e"], nekomata: ["#1a1d52", "#8b95ff", "#7dffcf", "#6f7dff"], oni: ["#470d22", "#ff6a5e", "#ffe04a", "#ff3b3b"],
  tsuchigumo: ["#2a1150", "#b57cff", "#d2ff4a", "#a04dff"], tengu: ["#0d3040", "#3fd6c2", "#ffd84a", "#22cdb0"], nue: ["#33260e", "#e8bd4c", "#fff07a", "#ffc21f"],
  shuten: ["#4d0f14", "#ff7a4a", "#ffe04a", "#ff4a1f"], orochi: ["#0f3529", "#5bdc92", "#ff5a4a", "#2fd080"], mukade: ["#40190c", "#ff9a42", "#8affd8", "#ff8a1f"],
  dojoji: ["#430f36", "#ff78b8", "#ffe04a", "#ff4f9e"], ushioni: ["#142c46", "#7db6ee", "#ff6a5a", "#4a95ea"], andon: ["#0d2748", "#74d8ff", "#d6faff", "#45c4ff"], otake: ["#14173a", "#c9d4ff", "#ff3d6e", "#8ea2ff"],
};
const hued = (k: string, art: string) => art.replaceAll(INK, HUE[k as FoeId][0]).replaceAll(RIM, HUE[k as FoeId][1]).replaceAll('class="hy-eye', `fill="${HUE[k as FoeId][2]}" class="hy-eye`);
/** 影の色は、層ごとに自分の SVG の中に持つ（own の説明を参照） */
export const FOE_LAYERS = Object.fromEntries(Object.entries(ART).map(([k, v]) => [k, (LAYERS[k as FoeId] ?? [{ art: v }]).map((l, i) => ({ ...l, art: own(hued(k, DEF + l.art), `${k}${i}`) }))])) as Record<FoeId, Layer[]>;
export const FOE_ART = Object.fromEntries(Object.entries(ART).map(([k, v]) => [k, own(hued(k, DEF + v), `${k}p`)])) as Record<FoeId, string>;
