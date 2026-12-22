/**
 * 妖怪と強敵の絵（SVG の中身。390×800 の画面の上の方に置く）。
 * 怖くなりすぎないように、頭を大きく、目は黒目がちの丸い目、口と牙は小さくそろえる（白目・歯ぐき・しわは描かない）。
 * 左右対称の部分は左半分だけ描き、mirror で右側も出す。クラス hy-… の動きは hyakki.css
 */
import type { BossId, YokaiId } from "@/lib/hyakki-save";

const mirror = (s: string) => `${s}<g transform="translate(390 0) scale(-1 1)">${s}</g>`;
const INK = "#24102f";

/** 目：黒目がちで、下に色の光、上に白い光。取り返す番（hy-rage）では色の光が赤くなる */
const eye = (x: number, y: number, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="18" ry="21" fill="${INK}"/><path class="hy-eye" d="M-13.5 4C-9 9 9 9 13.5 4 13 14 7 18 0 18S-13 14-13.5 4Z"/><circle cx="-5" cy="-8" r="7" fill="#fff"/><circle cx="7" cy="6" r="3" fill="#fff"/></g>`;
const eyes = (dx: number, y: number, k = 1) => eye(195 - dx, y, k) + eye(195 + dx, y, k);
/** きりっとしたまゆ */
const brows = (dx: number, y: number, c: string, w = 8) =>
  mirror(`<path d="M${195 - dx - 17} ${y - 5}Q${195 - dx} ${y - 9} ${195 - dx + 16} ${y + 5}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`);
const cheeks = (dx: number, y: number, c = "#ff7d92") => mirror(`<ellipse cx="${195 - dx}" cy="${y}" rx="13" ry="8" fill="${c}" opacity=".6"/>`);
/** 開いた口と、小さな牙 */
const grin = (y: number, w = 20, both = true) =>
  `<path d="M${195 - w} ${y}Q195 ${y + 7} ${195 + w} ${y}Q${195 + w * 0.8} ${y + w * 1.15} 195 ${y + w * 1.15}T${195 - w} ${y}Z" fill="#7d1530"/><path d="M${195 - w * 0.55} ${y + w * 0.98}Q195 ${y + w * 0.5} ${195 + w * 0.55} ${y + w * 0.98}Q195 ${y + w * 1.25} ${195 - w * 0.55} ${y + w * 0.98}Z" fill="#ff7d92"/><path d="M${195 - w * 0.8} ${y + 2}L${195 - w * 0.55} ${y + 11} ${195 - w * 0.25} ${y + 4}Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>${both ? `<path d="M${195 + w * 0.8} ${y + 2}L${195 + w * 0.55} ${y + 11} ${195 + w * 0.25} ${y + 4}Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>` : ""}`;
/** 乗っている雲 */
const kumo = (c: string, d: string) =>
  `<path d="M84 398C62 398 58 372 82 368 86 348 116 344 126 358 142 342 172 344 182 360 198 342 236 342 246 360 262 344 294 350 298 368 326 368 330 398 304 398 286 412 250 408 238 402 214 416 172 414 158 402 138 412 100 412 84 398Z" fill="${c}"/><path d="M84 398C100 412 138 412 158 402 172 414 214 416 238 402 250 408 286 412 304 398 262 402 128 402 84 398Z" fill="${d}"/><path d="M104 380C104 368 120 366 124 376M206 382C206 366 228 366 230 380" stroke="${d}" stroke-width="5" fill="none" stroke-linecap="round"/>`;

/* ---------- 九尾の狐 ---------- */
const kitsune = `<g>${[-84, 84, -63, 63, -42, 42, -21, 21, 0]
  .map(
    (r, i) =>
      `<g class="hy-tail" style="--r:${r}deg;animation-delay:${(-i * 0.7).toFixed(1)}s"><path d="M195 290C158 250 148 150 162 104 170 78 184 74 195 66 206 74 220 78 228 104 242 150 232 250 195 290Z" fill="#fff6fb" stroke="#d6bfe6" stroke-width="3"/><path d="M158 124C158 96 176 78 195 66 214 78 232 96 232 124 224 134 216 122 208 134 200 122 190 122 182 134 174 122 166 134 158 124Z" fill="#ff5a5f"/></g>`,
  )
  .join("")}${kumo("#f0dcf6", "#c9a9dc")}
<path d="M140 372C134 318 156 276 195 274 234 276 256 318 250 372 238 384 152 384 140 372Z" fill="#fff"/><path d="M162 268C160 296 172 300 178 312 184 306 190 314 195 324 200 314 206 306 212 312 218 300 230 296 228 268Z" fill="#ffe3ea"/>
${mirror(`<path d="M154 384C148 384 146 370 154 366H182C190 370 190 384 184 384Z" fill="#fff" stroke="#dcc6ea" stroke-width="3"/><path d="M116 178C98 134 98 92 110 72 118 64 160 94 182 134Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M124 156C112 128 112 104 117 92 132 98 152 118 162 134Z" fill="#ff8a98"/>`)}
<path d="M195 122C246 122 288 152 292 200 304 212 306 222 302 232 288 230 284 238 280 246 262 266 232 274 195 274 158 274 128 266 110 246 106 238 102 230 88 232 84 222 86 212 98 200 102 152 144 122 195 122Z" fill="#fff"/>
<path d="M195 136C186 148 186 158 195 168 204 158 204 148 195 136Z" fill="#ff5a5f"/>${mirror('<path d="M176 146C174 154 175 160 179 164" stroke="#ff5a5f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M120 194C124 180 138 174 154 178" stroke="#ff5a5f" stroke-width="6" fill="none" stroke-linecap="round"/>')}
${eyes(47, 206, 1.05)}${cheeks(76, 236)}<path d="M188 226Q195 222 202 226 200 234 195 235 190 234 188 226Z" fill="${INK}"/><path d="M183 241Q189 249 195 241 201 249 207 241" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`;

/* ---------- 猫又 ---------- */
const nekomata = `<g>${mirror(`<g class="hy-tail" style="--r:0deg;animation-delay:-1.3s"><path d="M170 356C96 366 50 316 62 244 68 206 92 184 84 140" stroke="#4b2a78" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M84 150C54 142 48 112 68 86 70 102 82 98 80 66 104 82 120 112 110 136 104 148 94 152 84 150Z" fill="#5fe8dc" class="hy-fire"/><path d="M84 140C72 134 72 120 82 108 94 116 98 130 92 138Z" fill="#dcfffa"/></g>`)}${kumo("#b79ae0", "#8a69bd")}
<path d="M134 372C126 314 150 268 195 268 240 268 264 314 256 372 240 386 150 386 134 372Z" fill="#4b2a78"/><path d="M195 300C172 302 164 330 168 360 180 374 210 374 222 360 226 330 218 302 195 300Z" fill="#7a55ad"/>
${mirror(`<path d="M148 386C140 386 138 368 148 364H178C188 368 188 386 180 386Z" fill="#5a358c"/><path d="M158 376V384M168 376V384" stroke="#4b2a78" stroke-width="3" stroke-linecap="round"/><path d="M106 182C92 138 94 98 106 80 114 72 156 98 178 134Z" fill="#4b2a78" stroke="#4b2a78" stroke-width="8" stroke-linejoin="round"/><path d="M116 156C106 130 108 112 113 102 128 108 146 122 156 136Z" fill="#ff8fb0"/>`)}
<path d="M195 122C252 122 296 156 298 204 298 250 254 276 195 276 136 276 92 250 92 204 94 156 138 122 195 122Z" fill="#4b2a78"/><path d="M180 124L184 146M195 122V150M210 124L206 146" stroke="#7a55ad" stroke-width="7" stroke-linecap="round"/>
${mirror(`<ellipse cx="146" cy="200" rx="27" ry="28" class="hy-eye"/><ellipse cx="149" cy="201" rx="17" ry="22" fill="${INK}"/><circle cx="142" cy="191" r="7.5" fill="#fff"/><circle cx="156" cy="211" r="3.5" fill="#fff"/><path d="M108 232L78 226M108 242L80 246" stroke="#d9c6f2" stroke-width="3.5" stroke-linecap="round"/>`)}${cheeks(74, 236, "#ff8fb0")}
<path d="M187 224H203L195 232Z" fill="#ff8fb0" stroke="#ff8fb0" stroke-width="4" stroke-linejoin="round"/><path d="M179 239Q187 249 195 239 203 249 211 239" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M203 244L208 254 212 242Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
<path d="M146 270Q195 296 244 270" stroke="#ff4d62" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="195" cy="294" r="14" fill="#ffc94d"/><path d="M184 293H206M195 296V304" stroke="#a8691a" stroke-width="3.5" stroke-linecap="round"/></g>`;

/* ---------- 羅城門の鬼 ---------- */
const oni = `<g><g transform="rotate(18 300 300)"><path d="M284 366L276 226C276 200 324 200 324 226L316 366Z" fill="#4a4468"/><path d="M288 366L282 226C284 212 300 208 306 210L300 366Z" fill="#6b6490"/><g fill="#c9c3e6"><circle cx="288" cy="236" r="5"/><circle cx="312" cy="236" r="5"/><circle cx="300" cy="256" r="5"/><circle cx="289" cy="276" r="5"/><circle cx="311" cy="276" r="5"/></g></g>${kumo("#ffd0b8", "#ee9f8a")}
<path d="M136 368C130 312 152 270 195 270 238 270 260 312 254 368 238 384 152 384 136 368Z" fill="#ff5b5b"/><path d="M134 336C160 348 230 348 256 336 258 350 257 360 254 370 238 386 152 386 136 370 133 360 132 350 134 336Z" fill="#ffc94d"/><path d="M146 344L158 360 164 346ZM184 348L194 366 204 348ZM226 346L234 360 246 342ZM166 380L174 366 182 382ZM210 382L218 366 226 380Z" fill="${INK}"/>
${mirror('<path d="M148 392C138 392 138 376 148 374H178C188 376 188 392 178 392Z" fill="#ff5b5b"/>')}<path d="M146 300C126 306 118 322 124 334 134 338 146 330 152 318Z" fill="#ff5b5b"/><path d="M244 300C262 296 280 300 288 312 286 326 266 328 246 322Z" fill="#ff5b5b"/><circle cx="289" cy="314" r="13" fill="#ff7a72"/>
<path class="hy-br" d="M195 88C172 76 152 84 142 96 118 90 100 106 102 126 80 134 74 156 86 174 72 190 78 214 96 222 96 242 116 254 132 248H258C274 254 294 242 294 222 312 214 318 190 304 174 316 156 310 134 288 126 290 106 272 90 248 96 238 84 218 76 195 88Z" fill="#3a2258"/>
${mirror('<path d="M126 128C116 100 118 76 130 58 146 72 160 92 166 112Z" fill="#ffd866" stroke="#ffd866" stroke-width="6" stroke-linejoin="round"/><path d="M121 96L146 84M124 114L157 98" stroke="#e59a34" stroke-width="6" stroke-linecap="round"/><ellipse cx="102" cy="212" rx="14" ry="16" fill="#ff5b5b"/><ellipse cx="104" cy="213" rx="7" ry="9" fill="#e23c4c"/>')}
<path d="M195 134C250 134 286 164 286 208 286 250 246 276 195 276 144 276 104 250 104 208 104 164 140 134 195 134Z" fill="#ff5b5b"/><path d="M112 178C120 142 158 126 195 126 232 126 270 142 278 178 262 178 256 162 246 160 242 172 230 170 224 158 216 170 204 170 195 156 186 170 174 170 166 158 160 170 148 172 144 160 134 162 128 178 112 178Z" fill="#3a2258"/>
${brows(47, 184, "#3a2258", 9)}${eyes(47, 212)}${cheeks(74, 240, "#c81f3e")}${grin(240, 19)}</g>`;

/* ---------- 土蜘蛛：毛玉のような丸い蜘蛛 ---------- */
const leg = (d: string, x: number, y: number, i: number) =>
  `<g class="hy-leg" style="animation-delay:${-i * 0.6}s"><path d="${d}" fill="none" stroke="#5a3a86" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="14" fill="#ffa64d"/></g>`;
const FLUFF = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 - Math.PI / 2;
  const b = a + Math.PI / 22;
  const p = (t: number, r: number) => `${(195 + Math.cos(t) * (108 + r)).toFixed(1)} ${(218 + Math.sin(t) * (98 + r)).toFixed(1)}`;
  return `${i ? "" : `M${p(a, 0)}`}Q${p(b, 17)} ${p(a + (Math.PI * 2) / 22, 0)}`;
}).join("");
const tsuchigumo = `<g><path d="M195-20V124" stroke="#fff" stroke-width="3" opacity=".75"/>${mirror(leg("M118 178C84 146 62 150 48 178", 48, 180, 0) + leg("M108 214C74 200 50 214 40 246", 40, 248, 1) + leg("M114 252C82 252 62 270 56 300", 56, 302, 2) + leg("M136 288C110 298 98 314 96 338", 96, 340, 3))}
<path class="hy-br" d="${FLUFF}Z" fill="#5a3a86"/><path d="M118 156C160 176 230 176 272 156M142 130C172 144 218 144 248 130" stroke="#ffa64d" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M195 184C246 184 276 206 276 242 276 280 240 304 195 304 150 304 114 280 114 242 114 206 144 184 195 184Z" fill="#f3dcf2"/>
${eyes(42, 236, 1.1)}${mirror(eye(103, 204, 0.42).replace("translate(103 204)", "translate(176 200)"))}${cheeks(66, 264)}<path d="M181 262Q195 274 209 262" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>${mirror('<path d="M183 266L187 277 192 269Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>')}</g>`;

/* ---------- 天狗：からす天狗の子 ---------- */
const tengu = `<g>${mirror(`<g class="hy-wing"><path d="M160 290C120 292 78 276 48 232 40 214 44 196 34 170 62 178 76 192 92 206 84 182 84 164 78 146 112 162 142 200 162 244Z" fill="#33285c" stroke="#33285c" stroke-width="6" stroke-linejoin="round"/><path d="M150 268C116 262 84 242 64 212M154 250C130 236 112 212 102 188" stroke="#6a5aa8" stroke-width="5" fill="none" stroke-linecap="round"/></g>`)}${kumo("#e6e0f5", "#b9aedb")}
<path d="M136 370C130 314 154 274 195 274 236 274 260 314 254 370 238 384 152 384 136 370Z" fill="#fff8ec"/><path d="M195 280L160 382H230Z" fill="#e2d8ef"/>
${mirror('<path d="M160 284L170 376" stroke="#ff4d62" stroke-width="13"/><circle cx="163" cy="318" r="12" fill="#fff" stroke="#e6d3ea" stroke-width="3"/><circle cx="168" cy="352" r="12" fill="#fff" stroke="#e6d3ea" stroke-width="3"/><path d="M158 392C148 392 146 378 156 376H178C188 378 188 392 178 392Z" fill="#ffb53d"/>')}
<g transform="rotate(14 284 320)"><path d="M280 322H290V366H280Z" fill="#8a4a22"/><path d="M285 330C262 318 246 292 250 272 260 274 262 266 262 258 270 262 276 254 285 244 294 254 300 262 308 258 308 266 310 274 320 272 324 292 308 318 285 330Z" fill="#5fc98a"/><path d="M285 326V262M285 326L264 278M285 326L306 278" stroke="#2f8f5c" stroke-width="4" stroke-linecap="round"/></g><path d="M244 306C262 306 276 316 282 330 272 342 254 336 244 328Z" fill="#fff8ec"/><circle cx="284" cy="336" r="11" fill="#3f3270"/>
<path d="M195 116C250 116 290 152 290 202 290 248 250 276 195 276 140 276 100 248 100 202 100 152 140 116 195 116Z" fill="#3f3270"/><path d="M170 122C168 104 176 98 182 92 184 100 192 100 196 86 204 98 212 100 220 98 218 108 222 114 222 122Z" fill="#3f3270"/>
<path d="M195 178C178 162 128 164 124 206 122 240 160 262 195 262 230 262 268 240 266 206 262 164 212 162 195 178Z" fill="#6a5aa8"/>
<path d="M112 160C150 136 240 136 278 160" stroke="#ff4d62" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M174 142L179 114H211L216 142C204 150 186 150 174 142Z" fill="${INK}"/><path d="M179 114L195 104 211 114 195 124Z" fill="#6b4f96"/>
${eyes(43, 206, 1.05)}${mirror('<path d="M130 184C134 170 152 166 172 178 160 186 144 188 130 184Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>')}${cheeks(68, 236)}
<path d="M172 226C180 214 210 214 218 226 216 240 204 250 195 258 186 250 174 240 172 226Z" fill="#ffb53d" stroke="#ffb53d" stroke-width="5" stroke-linejoin="round"/><path d="M175 231Q195 242 215 231" stroke="#c9741a" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;

/* ---------- 強敵・鵺：猿の顔・虎の体・蛇の尾 ---------- */
const nue = `<g><g class="hy-snake"><path d="M246 352C320 372 356 322 334 280 322 250 330 214 340 190" fill="none" stroke="#3fa877" stroke-width="28" stroke-linecap="round"/><path d="M246 352C320 372 356 322 334 280 322 250 330 214 340 190" fill="none" stroke="#c6f2b8" stroke-width="8" stroke-dasharray="1 18" stroke-linecap="round"/></g>${kumo("#cdb4ea", "#9a7cc8")}
<path d="M124 366C116 306 146 268 195 268 244 268 274 306 266 366 248 386 142 386 124 366Z" fill="#ffb04d"/><path d="M195 306C172 308 164 334 168 362 180 376 210 376 222 362 226 334 218 308 195 306Z" fill="#fff0d2"/>
${mirror(`<path d="M128 320L152 326 130 334ZM124 344L150 350 126 358Z" fill="#7a3f22" stroke="#7a3f22" stroke-width="4" stroke-linejoin="round"/><path d="M144 390C132 390 132 370 144 366H178C190 370 190 390 178 390Z" fill="#ffb04d"/><path d="M154 378V386M166 378V386" stroke="#7a3f22" stroke-width="4" stroke-linecap="round"/>`)}
<path class="hy-br" d="M195 72C172 56 150 68 144 82 120 74 100 92 102 112 78 116 66 140 78 160 60 176 64 202 82 212 76 234 92 254 112 252 118 272 142 280 158 270 170 284 220 284 232 270 248 280 272 272 278 252 298 254 314 234 308 212 326 202 330 176 312 160 324 140 312 116 288 112 290 92 270 74 246 82 240 68 218 56 195 72Z" fill="#7a4a3c"/>
${mirror('<circle cx="98" cy="184" r="25" fill="#7a4a3c"/><circle cx="99" cy="185" r="15" fill="#ffc2a1"/>')}
<path d="M195 148C172 120 112 128 112 184 112 200 118 212 122 220 126 254 156 270 195 270 234 270 264 254 268 220 272 212 278 200 278 184 278 128 218 120 195 148Z" fill="#ffc2a1"/>
<g class="hy-snake"><g transform="translate(12 2)"><path d="M330 126C356 126 372 144 370 164 368 184 350 194 330 194 310 194 292 184 292 164 292 144 306 126 330 126Z" fill="#3fa877"/>${eye(314, 158, 0.55)}${eye(347, 158, 0.55)}<path d="M322 176Q330 184 339 176" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M331 180V194M331 194L325 201M331 194L337 201" stroke="#ff4d62" stroke-width="4" fill="none" stroke-linecap="round"/></g></g>
${brows(42, 170, "#7a4a3c", 10)}${eyes(42, 200, 1.05)}${cheeks(66, 230)}<path d="M189 220Q192 224 191 226M201 220Q198 224 199 226" stroke="#a85c46" stroke-width="4" fill="none" stroke-linecap="round"/>${grin(234, 21)}</g>`;

/* ---------- 強敵・酒呑童子：赤い髪、大盃 ---------- */
const shuten = `<g><path class="hy-br" d="M195 78C150 64 110 88 96 124 70 136 64 168 74 190 54 214 58 246 72 262 58 290 68 320 88 330 84 350 98 366 116 362 L274 362C292 366 306 350 302 330 322 320 332 290 318 262 332 246 336 214 316 190 326 168 320 136 294 124 280 88 240 64 195 78Z" fill="#e8324a"/>${mirror('<path d="M94 200C82 240 86 290 100 334M112 236C104 270 106 306 116 340" stroke="#ff7a72" stroke-width="7" fill="none" stroke-linecap="round"/>')}${kumo("#ffc9d2", "#ea8fa4")}
<path d="M128 370C122 312 148 272 195 272 242 272 268 312 262 370 244 386 146 386 128 370Z" fill="#46307c"/><path d="M195 350L158 278H232Z" fill="#ffd9c2"/>${mirror('<path d="M156 272L200 356 190 366 144 284Z" fill="#ffc94d"/><path d="M152 392C142 392 142 378 152 376H178C188 378 188 392 178 392Z" fill="#ffd9c2"/>')}<path d="M130 348C160 360 230 360 260 348V362C230 374 160 374 130 362Z" fill="#ffc94d"/>
${mirror('<path d="M132 116C104 104 92 72 100 40 126 54 150 74 164 98Z" fill="#fff0cf" stroke="#fff0cf" stroke-width="6" stroke-linejoin="round"/><path d="M103 76L126 62M116 98L144 80" stroke="#ffc94d" stroke-width="7" stroke-linecap="round"/><path d="M104 206C88 200 78 206 72 214 82 226 96 230 106 226Z" fill="#ffd9c2" stroke="#ffd9c2" stroke-width="4" stroke-linejoin="round"/>')}
<path d="M195 122C250 122 288 156 288 206 288 250 248 276 195 276 142 276 102 250 102 206 102 156 140 122 195 122Z" fill="#ffd9c2"/>
<path d="M104 200C98 140 140 108 195 108 250 108 292 140 286 200 272 196 262 180 256 162 250 176 240 182 228 184 230 172 226 160 220 152 212 170 196 178 180 180 184 172 184 164 180 156 168 172 150 182 136 184 130 188 118 198 104 200Z" fill="#e8324a"/>
${brows(46, 190, "#a81e33", 9)}${eyes(46, 216, 1.02)}${cheeks(72, 244, "#ff5a6e")}<path d="M176 246Q198 262 216 242" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M202 252L208 264 213 247Z" fill="#fff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
<g class="hy-cup"><path d="M236 326C250 366 330 366 344 326Z" fill="#c4263f"/><ellipse cx="290" cy="326" rx="54" ry="13" fill="#ff5a5f"/><ellipse cx="290" cy="326" rx="44" ry="8.5" fill="#fff3d6"/><path d="M262 325C274 320 284 329 298 324" stroke="#fff" stroke-width="3" fill="none"/><path d="M244 318C250 334 262 344 274 346 262 354 244 346 236 332Z" fill="#ffd9c2" stroke="#ffd9c2" stroke-width="4" stroke-linejoin="round"/></g></g>`;

/* ---------- 強敵・八岐大蛇：八つの頭 ---------- */
type Face = "smile" | "tongue" | "sleep" | "grin";
const head = (x: number, y: number, s: number, r: number, i: number, c: string, face: Face) => {
  // 外側の頭の首は外へふくらませ、上の頭の首は内側を通す（重ならないように）
  const far = Math.abs(x - 195);
  const neck = `M195 384C${195 + (x - 195) * (far > 120 ? 1.15 : 0.5)} 384 ${x + Math.sign(x - 195) * (far > 120 ? 8 : -16)} ${y + 130 * s} ${x} ${y + 20 * s}`;
  const look =
    face === "sleep"
      ? `<path d="M-36 2Q-25 12-14 2M14 2Q25 12 36 2" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      : eye(-24, 0, 0.82) + eye(24, 0, 0.82) + `<path d="M-40-26Q-26-32-12-20M40-26Q26-32 12-20" stroke="#1c5f4a" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  const mouth =
    face === "grin"
      ? `<g transform="translate(-195 -222)">${grin(244, 17)}</g>`
      : `<path d="M-11 25Q0 35 11 25" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>${face === "tongue" ? '<path d="M1 31V44M1 44L-6 52M1 44L8 52" stroke="#ff4d62" stroke-width="4.5" fill="none" stroke-linecap="round"/>' : ""}`;
  return `<g class="hy-neck" style="animation-delay:${-i * 0.7}s;transform-origin:195px 420px"><path d="${neck}" fill="none" stroke="${c}" stroke-width="${46 * s}" stroke-linecap="round"/><path d="${neck}" fill="none" stroke="#ffe39a" stroke-width="${16 * s}" stroke-dasharray="${9 * s} ${8 * s}"/><g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${[-1, 1].map((k) => `<path transform="scale(${k} 1)" d="M20-42C20-62 30-72 44-78 48-62 46-48 38-34Z" fill="#ffd866" stroke="#ffd866" stroke-width="5" stroke-linejoin="round"/>`).join("")}<path d="M0-50C34-50 58-28 58 2 58 32 32 48 0 48S-58 32-58 2C-58-28-34-50 0-50Z" fill="${c}"/><path d="M-10-46L0-26 10-46Z" fill="#ffe39a" stroke="#ffe39a" stroke-width="4" stroke-linejoin="round"/>${look}<ellipse cx="-42" cy="20" rx="9" ry="6" fill="#ff8f8f" opacity=".7"/><ellipse cx="42" cy="20" rx="9" ry="6" fill="#ff8f8f" opacity=".7"/>${mouth}</g></g>`;
};
const D = "#2c8268";
const M = "#37a07c";
const orochi = `<g>${head(195, 80, 0.72, 0, 4, D, "smile")}${head(104, 112, 0.66, -8, 2, D, "tongue")}${head(286, 112, 0.66, 8, 3, D, "sleep")}${head(48, 192, 0.6, -10, 0, D, "smile")}${head(342, 192, 0.6, 10, 1, D, "tongue")}${head(108, 270, 0.76, -6, 5, M, "sleep")}${head(282, 270, 0.76, 6, 6, M, "smile")}${head(195, 206, 1.16, 0, 7, "#45bd92", "grin")}${kumo("#c9efe0", "#8fcdb8")}</g>`;

export const FOE_ART: Record<YokaiId | BossId, string> = { kitsune, nekomata, oni, tsuchigumo, tengu, nue, shuten, orochi };
