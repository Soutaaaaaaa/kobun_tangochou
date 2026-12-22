/**
 * 百鬼夜行モードの絵（SVG の中身。390×800 の画面の上の方に置く）。
 * 左右対称の部分は左半分だけ描き、mirror で右側も出す。クラス hy-… の動きは hyakki.css
 */
import type { WeaponId, YokaiId } from "@/lib/hyakki-save";

const mirror = (s: string) => `${s}<g transform="translate(390 0) scale(-1 1)">${s}</g>`;

/* ---------- 九尾の狐 ---------- */
const TAIL_ANGLES = [-84, 84, -63, 63, -42, 42, -21, 21, 0];
const kitsune = `<g>${TAIL_ANGLES.map(
  (r, i) =>
    `<g class="hy-tail" style="--r:${r}deg;animation-delay:${(-i * 0.7).toFixed(1)}s"><path d="M195 268C160 236 146 168 160 112 168 82 186 62 206 34 206 60 232 84 236 124 241 176 222 238 195 268Z" fill="url(#hy-fur)"/><path d="M206 34C186 62 168 82 160 112 172 100 178 108 186 92 190 104 202 92 208 104 214 94 226 106 232 104 224 80 206 60 206 34Z" fill="#d81f45"/><path d="M196 258C182 220 176 160 190 112" stroke="#b9a3d6" stroke-width="2.5" fill="none" opacity=".55"/></g>`,
).join("")}
<path d="M128 400C126 310 158 246 195 232 232 246 264 310 262 400Z" fill="url(#hy-body)"/><path d="M166 252C172 280 182 292 195 312 208 292 218 280 224 252 212 262 178 262 166 252Z" fill="#fff"/>
<path d="M148 196C140 168 136 134 142 104 160 116 174 134 181 152 190 149 200 149 209 152 216 134 230 116 248 104 254 134 250 168 242 196 240 226 216 250 195 272 174 250 150 226 148 196Z" fill="url(#hy-head)"/>
<path d="M150 176C146 152 145 136 147 118 158 128 166 140 171 152 162 158 155 166 150 176ZM240 176C244 152 245 136 243 118 232 128 224 140 219 152 228 158 235 166 240 176Z" fill="#c81a3e"/>
<path d="M195 152C188 164 188 176 195 190 202 176 202 164 195 152Z" fill="#c81a3e"/>
<path d="M181 160C178 168 179 176 183 182M209 160C212 168 211 176 207 182" stroke="#c81a3e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<path d="M150 190C160 186 176 194 185 212 172 216 156 210 150 190ZM240 190C230 186 214 194 205 212 218 216 234 210 240 190Z" fill="#1a0b22"/>
<path class="hy-eye" d="M160 197C167 196 175 202 179 209 171 210 163 205 160 197ZM230 197C223 196 215 202 211 209 219 210 227 205 230 197Z"/>
<path d="M147 184C160 178 178 188 188 210M243 184C230 178 212 188 202 210" stroke="#c81a3e" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M187 250C191 246 199 246 203 250 201 257 189 257 187 250Z" fill="#1a0b22"/><path d="M195 256V263M195 263C189 268 184 266 181 262M195 263C201 268 206 266 209 262" stroke="#1a0b22" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M158 222L176 230M162 234L179 238M232 222L214 230M228 234L211 238" stroke="#c81a3e" stroke-width="3" stroke-linecap="round"/></g>`;

/* ---------- 猫又 ---------- */
const nekomata = `<g>${mirror(`<g class="hy-tail" style="--r:0deg;animation-delay:-1.3s"><path d="M182 372C96 372 44 318 50 236 53 186 92 168 108 128 118 102 104 78 84 66 122 62 148 92 143 134 138 178 98 200 96 242 94 294 128 326 186 334Z" fill="#33184f"/><path d="M84 66C122 62 148 92 143 134 138 118 130 122 126 106 118 114 112 100 108 84Z" fill="#46d8d0"/><path d="M84 66C62 62 58 38 76 20 74 38 90 36 92 14 112 34 114 58 98 72Z" fill="#7ff3e6" class="hy-fire"/></g>`)}
<path d="M112 410C108 318 140 262 195 256 250 262 282 318 278 410Z" fill="url(#hy-cat)"/>
<path d="M195 296C178 300 164 330 168 372 178 392 212 392 222 372 226 330 212 300 195 296Z" fill="#5a3580" opacity=".7"/>
<path d="M112 196C104 160 104 118 116 84 138 98 156 116 168 136 186 131 204 131 222 136 234 116 252 98 274 84 286 118 286 160 278 196 282 240 246 276 195 278 144 276 108 240 112 196Z" fill="#2a1244"/>
${mirror(`<path d="M120 166C116 142 117 120 122 102 136 112 147 124 155 138 140 146 128 154 120 166Z" fill="#e0476c"/><path d="M126 196C136 174 168 176 182 208 166 226 134 222 126 196Z" fill="#fff6d8"/><path class="hy-eye" d="M130 197C139 180 166 181 178 207 164 221 137 217 130 197Z"/><path d="M155 183C162 192 162 208 155 217 148 208 148 192 155 183Z" fill="#160623"/><path d="M118 172C136 158 166 166 184 196" stroke="#160623" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M146 236L96 228M148 244L98 250M152 252L108 270" stroke="#cdb6e6" stroke-width="2" stroke-linecap="round"/>`)}
<path d="M186 220H204L195 230Z" fill="#ff8ea6"/><path d="M152 238C168 246 184 244 195 234 206 244 222 246 238 238 232 262 214 270 195 270 176 270 158 262 152 238Z" fill="#7d0f2c"/><path d="M162 243L168 258 175 245ZM228 243L222 258 215 245Z" fill="#fff"/><path d="M180 262C188 256 202 256 210 262 204 270 186 270 180 262Z" fill="#ff6f86"/>
<path d="M136 274C170 290 220 290 254 274L252 288C220 303 170 303 138 288Z" fill="#d81f45"/><circle cx="195" cy="304" r="13" fill="#ffc94d"/><path d="M183 304H207M195 306V316" stroke="#8a5410" stroke-width="3"/></g>`;

/* ---------- 羅城門の鬼 ---------- */
const oni = `<g><path class="hy-br" d="M195 60C168 52 150 66 136 60 128 76 104 78 98 96 78 100 78 122 66 136 74 150 56 168 60 188 46 206 60 224 52 246 66 258 60 282 74 296 78 322 100 332 104 352L286 352C290 332 312 322 316 296 330 282 324 258 338 246 330 224 344 206 330 188 334 168 316 150 324 136 312 122 312 100 292 96 286 78 262 76 254 60 240 66 222 52 195 60Z" fill="#1c0a2b"/>
<path d="M60 420C62 344 116 304 195 304 274 304 328 344 330 420Z" fill="url(#hy-onib)"/><path d="M118 342C150 326 172 340 195 354 218 340 240 326 272 342 262 392 232 404 195 404 158 404 128 392 118 342Z" fill="url(#hy-onic)"/>
${mirror(`<path d="M150 122C128 96 120 58 134 14 146 52 166 78 184 104Z" fill="#fff0cf"/><path d="M150 122C140 110 133 96 129 80L148 72C156 86 170 94 184 104Z" fill="#d9a94e"/><path d="M127 54L141 50M125 68L146 62" stroke="#c08a35" stroke-width="3"/>`)}
<path d="M112 178C108 130 146 102 195 102 244 102 282 130 278 178 284 206 276 246 256 274 238 300 214 312 195 312 176 312 152 300 134 274 114 246 106 206 112 178Z" fill="url(#hy-oni)"/>
<path d="M195 102C180 118 176 130 184 150 190 140 200 140 206 150 214 130 210 118 195 102Z" fill="#1c0a2b"/>
${mirror(`<path d="M116 170C138 150 170 160 190 192 168 190 140 184 116 170Z" fill="#1c0a2b"/><path d="M126 190C144 184 168 192 180 206 164 216 136 212 126 190Z" fill="#fff6d8"/><path class="hy-eye" d="M144 192C154 191 162 195 168 201 166 211 150 212 144 203Z"/><circle cx="157" cy="202" r="4" fill="#1c0a2b"/><path d="M124 222C134 236 146 240 160 238M130 246C138 256 146 258 154 257" stroke="#6d0a1f" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M195 196C184 206 172 222 176 232 180 240 188 236 195 238Z" fill="#7f0e24"/>`)}
<path d="M138 252C160 244 178 250 195 250 212 250 230 244 252 252 250 282 224 296 195 296 166 296 140 282 138 252Z" fill="#26060f"/><path d="M150 254L240 254 236 262 154 262Z" fill="#fff3dc"/><path d="M164 253V262M178 253V262M195 253V262M212 253V262M226 253V262" stroke="#26060f" stroke-width="2"/>${mirror('<path d="M144 256C142 238 146 226 152 216 160 230 164 244 164 260Z" fill="#fff3dc"/><path d="M168 292L174 274 184 294Z" fill="#fff3dc"/>')}</g>`;

/* ---------- 土蜘蛛 ---------- */
const leg = (d: string, w: number, i: number) =>
  `<g class="hy-leg" style="animation-delay:${-i * 0.6}s"><path d="${d}" fill="none" stroke="#1a0826" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#ff9a3c" stroke-width="${w - 7}" stroke-dasharray="13 17" stroke-linejoin="round"/></g>`;
const tsuchigumo = `<g>${mirror(leg("M160 190C120 120 84 90 58 104 34 124 22 184 8 250", 19, 0) + leg("M150 212C100 164 62 150 40 176 24 202 26 262 14 322", 20, 1) + leg("M152 240C104 226 70 236 58 268 50 300 58 340 48 388", 20, 2) + leg("M164 262C130 272 108 296 106 326 106 352 114 376 108 408", 18, 3))}
<path class="hy-br" d="M195 40C250 40 288 82 288 138 288 196 250 228 195 228 140 228 102 196 102 138 102 82 140 40 195 40Z" fill="#2c1038"/><path d="M118 92C160 116 230 116 272 92M106 128C156 156 234 156 284 128" stroke="#ff9a3c" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M134 62C168 78 222 78 256 62" stroke="#ff9a3c" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M195 156C240 156 270 184 270 226 270 272 236 314 195 326 154 314 120 272 120 226 120 184 150 156 195 156Z" fill="url(#hy-spider)"/>
<path d="M120 214C112 186 126 160 150 152 146 166 166 164 172 150 178 164 188 162 195 146 202 162 212 164 218 150 224 164 244 166 240 152 264 160 278 186 270 214 262 196 248 188 236 190 214 176 176 176 154 190 142 188 128 196 120 214Z" fill="#1a0826"/>
${mirror(`<path d="M134 214C152 206 176 214 186 234 168 246 140 240 134 214Z" fill="#1a0826"/><ellipse class="hy-eye" cx="160" cy="227" rx="13" ry="9"/><circle cx="161" cy="227" r="4" fill="#1a0826"/><circle class="hy-eye" cx="150" cy="200" r="6"/><circle class="hy-eye" cx="173" cy="194" r="7"/><circle class="hy-eye" cx="188" cy="208" r="4"/><path d="M182 288C166 296 156 316 164 344 170 332 178 326 190 322Z" fill="#fff0dc"/>`)}
<path d="M154 262C178 274 212 274 236 262 234 296 214 308 195 308 176 308 156 296 154 262Z" fill="#3a0716"/><path d="M160 266L166 280 173 270 181 285 188 272 195 288 202 272 209 285 217 270 224 280 230 266C208 274 182 274 160 266Z" fill="#fff0dc"/><path d="M188 242L195 252 202 242Z" fill="#7a3a50"/></g>`;

/* ---------- 天狗 ---------- */
const feather = [0, 1, 2, 3, 4, 5]
  .map((i) => `<path d="M176 236C${128 - i * 8} ${196 + i * 12} ${72 - i * 4} ${84 + i * 38} ${20 + i * 9} ${74 + i * 50} ${28 + i * 10} ${140 + i * 40} ${88 + i * 5} ${250 + i * 20} 176 ${276 + i * 6}Z" fill="${i % 2 ? "#2d1748" : "#1b0b2f"}"/><path d="M30 ${92 + i * 48}C70 ${140 + i * 34} 120 ${210 + i * 16} 170 ${250 + i * 4}" stroke="#7a56a8" stroke-width="1.6" fill="none" opacity=".6"/>`)
  .join("");
const tengu = `<g>${mirror(`<g class="hy-wing">${feather}</g>`)}
<path d="M108 420C108 330 146 284 195 276 244 284 282 330 282 420Z" fill="url(#hy-robe)"/><path d="M195 284L150 420H240Z" fill="url(#hy-robe2)"/>${mirror('<path d="M160 292L174 398" stroke="url(#hy-strap)" stroke-width="13"/><circle cx="165" cy="326" r="14" fill="#fff"/><circle cx="171" cy="370" r="14" fill="#fff"/><circle cx="165" cy="326" r="14" fill="none" stroke="#d8c9e6" stroke-width="2" stroke-dasharray="3 3"/><circle cx="171" cy="370" r="14" fill="none" stroke="#d8c9e6" stroke-width="2" stroke-dasharray="3 3"/>')}
<path d="M195 104C240 104 268 136 268 180 274 190 266 198 272 212 262 214 262 228 252 232 248 250 230 264 218 274L172 274C160 264 142 250 138 232 128 228 128 214 118 212 124 198 116 190 122 180 122 136 150 104 195 104Z" fill="url(#hy-crow)"/>
${mirror(`<path d="M128 176C148 158 176 168 188 196 170 194 146 190 128 176Z" fill="#fff"/><path d="M138 196C152 188 172 194 182 210 168 220 146 216 138 196Z" fill="#12061f"/><ellipse class="hy-eye" cx="161" cy="205" rx="11" ry="8.5"/><circle cx="163" cy="205" r="4" fill="#12061f"/>`)}
<path d="M195 196C214 200 226 220 224 240 216 262 206 284 195 312 184 284 174 262 166 240 164 220 176 200 195 196Z" fill="#ffbe3d"/><path d="M195 196C214 200 226 220 224 240 216 262 206 284 195 312Z" fill="#e8931f"/><path d="M168 244C182 250 190 250 195 258 200 250 208 250 222 244" stroke="#8c4a0b" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M184 220L188 230M206 220L202 230" stroke="#8c4a0b" stroke-width="3" stroke-linecap="round"/>
<path d="M172 116L178 74 212 74 218 116C204 124 186 124 172 116Z" fill="#12061f"/><path d="M178 74L195 62 212 74 195 84Z" fill="#46305f"/><path d="M130 142C164 118 226 118 260 142" stroke="#e0263f" stroke-width="6" fill="none"/></g>`;

export const YOKAI_ART: Record<YokaiId, string> = { kitsune, nekomata, oni, tsuchigumo, tengu };

export const DEFS = `<defs>
<linearGradient id="hy-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="800"><stop offset="0" stop-color="#1b0f3d"/><stop offset=".3" stop-color="#5a1f63"/><stop offset=".52" stop-color="#c4365a"/><stop offset=".68" stop-color="#ff8455"/><stop offset="1" stop-color="#ffb46b"/></linearGradient>
<linearGradient id="hy-sky2" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="800"><stop offset="0" stop-color="#0b0316"/><stop offset=".45" stop-color="#5c0b2a"/><stop offset="1" stop-color="#e02336"/></linearGradient>
<radialGradient id="hy-glow"><stop offset=".4" stop-color="#ffb58a" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a6a" stop-opacity="0"/></radialGradient>
<linearGradient id="hy-fur" gradientUnits="userSpaceOnUse" x1="195" y1="40" x2="195" y2="268"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#eadcf3"/><stop offset="1" stop-color="#8c6cb0"/></linearGradient>
<linearGradient id="hy-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8daf0"/><stop offset=".6" stop-color="#9a7cc0"/><stop offset="1" stop-color="#7d5da3" stop-opacity="0"/></linearGradient>
<linearGradient id="hy-head" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#d9c5e8"/></linearGradient>
<linearGradient id="hy-cat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1244"/><stop offset=".6" stop-color="#3a1c5a"/><stop offset="1" stop-color="#3a1c5a" stop-opacity="0"/></linearGradient>
<linearGradient id="hy-oni" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0384a"/><stop offset="1" stop-color="#b01530"/></linearGradient>
<linearGradient id="hy-spider" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b7c9"/><stop offset="1" stop-color="#8f5f86"/></linearGradient>
<linearGradient id="hy-crow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#39205a"/><stop offset="1" stop-color="#1b0b2f"/></linearGradient>
<linearGradient id="hy-onib" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="418"><stop offset=".45" stop-color="#8f1428"/><stop offset="1" stop-color="#8f1428" stop-opacity="0"/></linearGradient><linearGradient id="hy-onic" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="418"><stop offset=".45" stop-color="#ad1b31"/><stop offset="1" stop-color="#ad1b31" stop-opacity="0"/></linearGradient><linearGradient id="hy-robe" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="418"><stop offset=".45" stop-color="#f2ede6"/><stop offset="1" stop-color="#f2ede6" stop-opacity="0"/></linearGradient><linearGradient id="hy-robe2" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="418"><stop offset=".45" stop-color="#c9bfd6"/><stop offset="1" stop-color="#c9bfd6" stop-opacity="0"/></linearGradient><linearGradient id="hy-strap" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="418"><stop offset=".45" stop-color="#e0263f"/><stop offset="1" stop-color="#e0263f" stop-opacity="0"/></linearGradient></defs>`;

/* ---------- 都の夕暮れ ---------- */
const roof = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-150 0C-112-8-92-30-80-54H80C92-30 112-8 150 0L142 12H-142ZM-104-54C-76-62-60-80-50-98H50C60-80 76-62 104-54L98-46H-98Z"/><path d="M-54-98C-56-108-50-112-44-104H44C50-112 56-108 54-98ZM-112 12h14v170h-14zM98 12h14v170H98zM-44 12h12v170h-12zM32 12h12v170H32zM-112 70h224v9h-224z"/></g>`;
const cloud = (y: number, o: number, f: string) =>
  `<path class="hy-cloud" d="M-20 ${y}C40 ${y - 14} 70 ${y + 2} 110 ${y - 8} 150 ${y - 26} 190 ${y - 20} 214 ${y - 4} 262 ${y - 18} 300 ${y} 350 ${y - 6} 400 ${y - 16} 450 ${y + 2} 510 ${y - 6}V${y + 9}C420 ${y + 18} 380 ${y + 4} 320 ${y + 14} 250 ${y + 22} 220 ${y + 6} 150 ${y + 14} 90 ${y + 20} 40 ${y + 6} -20 ${y + 12}Z" fill="${f}" opacity="${o}"/>`;
/** 後ろ（空・月）と手前（都の屋根）。あいだに妖怪を置く */
export const SKY = `<rect x="-1200" width="2790" height="1700" fill="url(#hy-sky)"/><rect class="hy-sky2" x="-1200" width="2790" height="1700" fill="url(#hy-sky2)"/><circle cx="195" cy="178" r="230" fill="url(#hy-glow)"/><circle class="hy-moon" cx="195" cy="178" r="146"/><g fill="#f3bd9c" opacity=".5"><circle cx="112" cy="140" r="20"/><circle cx="262" cy="90" r="13"/><circle cx="285" cy="232" r="24"/></g>${cloud(300, 0.55, "#7b2a63")}${cloud(92, 0.5, "#3a1a58")}`;
export const CITY = `<g fill="#4a1a4f">${roof(40, 470, 0.6)}${roof(356, 462, 0.55)}</g><path d="M-1200 516H-400C-100 500 60 500 170 506S310 494 790 512H1590V1700H-1200Z" fill="#4a1a4f"/><g fill="#1d0b2e">${roof(195, 560, 1.02)}</g><path d="M-1200 650H-400C90 632 180 648 250 640S340 632 790 640H1590V1700H-1200Z" fill="#1d0b2e"/>${cloud(470, 0.35, "#ffb08a")}${cloud(600, 0.4, "#8a2c5c")}`;

/* ---------- 武器（120×120 の枠に、右上がりに置く） ---------- */
export const katana = (blade: string, tsuba: string, hilt: string, wrap: string, w = 9) =>
  `<g transform="rotate(-45 60 60)"><path d="M34 ${60 - w / 2}C64 ${57 - w / 2} 92 ${52 - w / 2} 116 ${44 - w / 2} 112 ${54 - w / 4} 96 ${62} 34 ${60 + w / 2}Z" fill="${blade}"/><path d="M36 ${60 + w / 2 - 2}C66 ${62} 92 58 112 48" stroke="#fff" stroke-width="1.6" fill="none" opacity=".9"/><rect x="28" y="49" width="7" height="22" rx="3" fill="${tsuba}"/><rect x="0" y="55" width="29" height="10" rx="4" fill="${hilt}"/><path d="M5 55L12 65M12 55L19 65M19 55L26 65M12 55L5 65M19 55L12 65M26 55L19 65" stroke="${wrap}" stroke-width="2"/></g>`;
export const WEAPON_ART: Partial<Record<WeaponId, string>> = {
  yumi: `<path d="M28 100C70 96 98 66 100 22" stroke="#d2563f" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M52 92C58 88 66 82 72 76" stroke="#ffd9a0" stroke-width="8" fill="none"/><path d="M28 100L100 22" stroke="#fff" stroke-width="1.8"/><path d="M22 34L92 92" stroke="#e8c98f" stroke-width="4" stroke-linecap="round"/><path d="M96 96L78 90 90 78Z" fill="#cfd8e6"/><path d="M22 34L20 48 32 54 34 44ZM22 34L36 30 44 42 34 44Z" fill="#ff8ea6"/>`,
  higekiri: katana("#cfd9ea", "#ffc94d", "#2b1b45", "#e0263f"),
  shishio: katana("#e8d9b0", "#e0263f", "#5a1220", "#ffc94d"),
  hizamaru: katana("#b7e8e4", "#1f6f78", "#10343c", "#7ff3e6"),
  dojigiri: katana("#ffd0d6", "#1c0a2b", "#8f1428", "#fff0cf", 13),
  kusanagi: `<g transform="rotate(-45 60 60)"><path d="M32 51L100 51 118 60 100 69 32 69Z" fill="#8fe0b8"/><path d="M32 60H116" stroke="#e9fff3" stroke-width="2.5"/><path d="M32 51L100 51 118 60H32Z" fill="#fff" opacity=".35"/><path d="M24 42C34 48 34 72 24 78L30 78C40 70 40 50 30 42Z" fill="#ffc94d"/><rect x="2" y="55" width="25" height="10" rx="3" fill="#b9862b"/><circle cx="0" cy="60" r="7" fill="#ffc94d"/></g>`,
};
