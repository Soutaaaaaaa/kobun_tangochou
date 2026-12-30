/** 武器の絵（木版画ふう）の部品。座標は -6〜126。色は必ず "#…" の形で直に書く（金・ダイヤ・虹の版は、色の文字を置きかえて作るため） */
export const C={ai:"#24466b",ai2:"#3f6b8c",ai3:"#7fa3b3",yoru:"#16243d",kami:"#ecdfc2",shu:"#bf4530",shu2:"#8c2c25",oudo:"#cf9f4c",sumi:"#1d1b24",kusa:"#6b7f4f",kusa2:"#3b4f3d",hai:"#8f9a9e",dai:"#d98a55"};
export type V=[number,number];
export const f=(n:number)=>String(Math.round(n*10)/10);export const P=(p:V)=>f(p[0])+" "+f(p[1]);
export const fl=(d:string,c:string,o=1)=>`<path d="${d}" fill="${c}"${o<1?` opacity="${o}"`:""}/>`;
export const ln=(d:string,c:string,w:number,o=1)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o<1?` opacity="${o}"`:""}/>`;
export const at=(x:number,y:number,deg:number,k:number,s:string,sy=k)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${k}${sy!==k?" "+sy:""})">${s}</g>`;
export const B=(a:V,b:V,c:V)=>(t:number)=>{const u=1-t;return{q:[u*u*a[0]+2*u*t*b[0]+t*t*c[0],u*u*a[1]+2*u*t*b[1]+t*t*c[1]] as V,n:(()=>{const x=2*u*(b[0]-a[0])+2*t*(c[0]-b[0]),y=2*u*(b[1]-a[1])+2*t*(c[1]-b[1]),l=Math.hypot(x,y)||1;return[y/l,-x/l] as V})()}};
/** 点を通るなめらかな線 */
export const smooth=(pts:V[],start="M")=>{let d=start+P(pts[0]);for(let i=0;i<pts.length-1;i++){const a=pts[i-1]??pts[i],b=pts[i],c=pts[i+1],e=pts[i+2]??c;d+=`C${P([b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6])} ${P([c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6])} ${P(c)}`}return d};
const off=(c:ReturnType<typeof B>,t:number,o:number):V=>{const{q,n}=c(t);return[q[0]+n[0]*o,q[1]+n[1]*o]};
/** 入りと抜きのある筆の線 */
export const br=(a:V,b:V,c:V,w:number,col:string,o=1,mode:"両"|"抜"="両")=>{const k=B(a,b,c),N=6,W=(t:number)=>w/2*(mode==="両"?Math.sin(Math.PI*Math.min(1,Math.max(0,t)))**.8:(1-t)**.8);const T=Array.from({length:N+1},(_,i)=>i/N);return fl(smooth(T.map(t=>off(k,t,W(t))))+smooth([...T].reverse().map(t=>off(k,t,-W(t))),"L")+"Z",col,o)};
export type Blade={w0:number;w1:number;ji?:string;shi?:string;ha?:string;ito?:string;same?:string;kin?:string;hl?:number;sword?:boolean;line?:number;free?:boolean;hilt?:boolean;/** 柄頭の輪 */wa?:boolean};
/** 刀。a=鍔もと、c=切っ先。w0→w1 で奥行き */
/** 武器の端から端まで（pts）が枠に入るように、ちぢめて寄せる */
export const LO=3,HI=117;
export const fit=(pts:V[],m:number,inner:string)=>{const X=pts.map(p=>p[0]),Y=pts.map(p=>p[1]);const x0=Math.min(...X)-m,x1=Math.max(...X)+m,y0=Math.min(...Y)-m,y1=Math.max(...Y)+m;const k=Math.min(1,(HI-LO)/(x1-x0),(HI-LO)/(y1-y0));const mv=(a:number,b:number)=>{const c=(a+b)/2;return Math.min(HI-(b-c)*k,Math.max(LO+(c-a)*k,c))-c*k};const tx=mv(x0,x1),ty=mv(y0,y1);return k>.999&&Math.abs(tx)<.05&&Math.abs(ty)<.05?inner:`<g transform="translate(${f(tx)} ${f(ty)}) scale(${Math.round(k*1000)/1000})">${inner}</g>`};
export const katana=(a:V,b:V,c:V,o:Blade)=>{const{w0,w1,ji="#b9c2c0",shi="#7d898f",ha="#f5eedb",ito=C.sumi,same=C.kami,kin=C.oudo,line=1.3}=o;const k=B(a,b,c);const W=(t:number)=>w0+(w1-w0)*t;const N=9,K=.9;
 const back=(t:number)=>off(k,t,W(t)/2),cut=(t:number)=>t<=K?1:Math.sqrt(Math.max(0,1-((t-K)/(1-K))**2));
 const at2=(t:number,r:number)=>off(k,t,W(t)/2-W(t)*r*cut(t)); // r: 0=棟 1=刃先
 const T=[...Array.from({length:N+1},(_,i)=>K*i/N),.95,.985,1];const R=[...T].reverse();
 const whole=smooth(T.map(back))+smooth(R.map(t=>at2(t,1)),"L")+"Z";
 const wave=(t:number,i:number)=>.72+[.06,-.07,.03,-.1,.05,-.04][i%6];
 const fine=Array.from({length:22},(_,i)=>K*i/21);
 const s=fl(whole,ji)+fl(smooth(T.map(back))+smooth([...T.slice(0,N+1)].reverse().map(t=>at2(t,.36)),`L${P(back(1))}L`)+"Z",shi)+fl(smooth(T.map(t=>at2(t,1)))+smooth([...fine].reverse().map((t,i)=>at2(t,wave(t,i))),"L")+"Z",ha)+ln(smooth(T.slice(0,N+1).map(t=>at2(t,.36))),C.sumi,line*.45)+ln(`M${P(at2(K,.36))}L${P(at2(K,1))}`,C.sumi,line*.45)+ln(whole,C.sumi,line);
 if(o.hilt===false)return s;
 const{q,n}=k(0);const deg=Math.atan2(n[0],-n[1])*180/Math.PI,h=w0*.36,L=o.hl??w0*3.4;const gem=Array.from({length:5},(_,i)=>{const x=-(i+.75)*L/5.3-1.5,r=h*.56,rx=L/12;return`M${f(x-rx)} 0L${f(x)} ${f(-r)}L${f(x+rx)} 0L${f(x)} ${f(r)}Z`}).join("");const H=`M-1 ${f(-h)}Q${f(-L/2)} ${f(-h*.9)} ${f(-L)} ${f(-h*1.25)}L${f(-L-h*.5)} ${f(-h*.6)}V${f(h*.7)}L${f(-L)} ${f(h*1.05)}Q${f(-L/2)} ${f(h*1.05)} -1 ${f(h)}Z`;
 const hab=`M0 ${f(-w0*.54)}H${f(w0*.55)}V${f(w0*.54)}H0Z`;
 const out=s+at(q[0],q[1],deg,1,fl(hab,kin)+ln(hab,C.sumi,line*.7)+fl(H,ito)+fl(gem,same)+ln(H,C.sumi,line)+fl(`M${f(-L)} ${f(-h*1.25)}L${f(-L-h*.5)} ${f(-h*.6)}V${f(h*.7)}L${f(-L)} ${f(h*1.05)}Z`,kin)+`<ellipse cx="${f(-w0*.08)}" rx="${f(w0*.27)}" ry="${f(w0*.98)}" fill="${C.sumi}"/><ellipse cx="${f(-w0*.17)}" rx="${f(w0*.2)}" ry="${f(w0*.88)}" fill="${kin}"/>`);const wr=w0*.42;const ring=o.wa?at(q[0],q[1],deg,1,`<circle cx="${f(-L-h*.5-wr)}" cy="${f(-h*.2)}" r="${f(wr)}" fill="none" stroke="${C.sumi}" stroke-width="6"/><circle cx="${f(-L-h*.5-wr)}" cy="${f(-h*.2)}" r="${f(wr)}" fill="none" stroke="${kin}" stroke-width="3.6"/>`):"";if(o.free)return out;const rd=deg*Math.PI/180,E=L+h+(o.wa?wr*2+2:0),hx=q[0]-Math.cos(rd)*E,hy=q[1]-Math.sin(rd)*E;const sd=(l:number,g:number):V=>[q[0]+Math.cos(rd)*l-Math.sin(rd)*g,q[1]+Math.sin(rd)*l+Math.cos(rd)*g];
 return fit([sd(-E,h),sd(-E,-h),sd(0,w0*.98),sd(0,-w0*.98),k(.3).q,k(.6).q,k(.85).q,c,[hx,hy]],1.5,te(ring+out,a,c))};
/** いちばん最後に描いた、武器・宝物だけの絵。戦いの手もとと印では、背景をつけずにこれを出す（art3.ts の itemTile） */
export const held={art:"",/** 武器の所だけの塗りかえ（金・ダイヤの版） */tint:(s:string)=>s};
/** 武器の部分に印をつける。a→c（握る所→先）が、手に持つ向きの p→q に重なるように置き直して held に入れる */
export const te=(art:string,a:V,c:V,p:V=[40,80],q:V=[106,14])=>{const v=[c[0]-a[0],c[1]-a[1]],u=[q[0]-p[0],q[1]-p[1]],l=v[0]**2+v[1]**2,z=Math.min(1,1.2*Math.sqrt(l)/Math.hypot(u[0],u[1]))/l,m=(u[0]*v[0]+u[1]*v[1])*z,n=(u[1]*v[0]-u[0]*v[1])*z,r=(x:number)=>Math.round(x*1e4)/1e4;art=held.tint(art);held.art=`<g transform="matrix(${r(m)} ${r(n)} ${r(-n)} ${r(m)} ${f(p[0]-m*a[0]+n*a[1])} ${f(p[1]-n*a[0]-m*a[1])})">${art}</g>`;return art};
/** 空のぼかし。段ごとに色を置く。sl で傾き */
export const sky=(bands:[string,number][],sl=0)=>fl("M-6-6H126V126H-6Z",bands[0][0])+bands.slice(1).map(([c,y])=>fl(`M-6 ${f(y+sl)}Q60 ${f(y+sl*.3+2)} 126 ${f(y-sl)}V126H-6Z`,c)).join("");
/** 板目 */
export const grain=(c=C.sumi,o=.1)=>`<g opacity="${o}">${[6,19,31,52,67,88,104,117].map((y,i)=>ln(`M-6 ${y}Q${30+i*7} ${y+(i%2?5:-4)} 126 ${y+(i%3)*2-1}`,c,.9)).join("")}</g>`;
/** 炎。根もとが (0,0)、上へ伸びる。lean で風になびく */
export const honoo=(x:number,y:number,k:number,c1:string,c2:string,lean=0)=>`<g transform="translate(${x} ${y}) scale(${k}) skewX(${lean})">${fl("M-20 4C-30-14-20-26-24-40-14-34-12-28-12-22-8-36-14-50-4-66-4-54 4-50 4-38 8-44 8-52 18-60 14-48 24-38 20-24 24-26 26-30 28-36 34-18 26 0 18 4Z",c1)}${fl("M-12 4C-20-8-14-16-15-24-9-20-8-14-7-10-4-22-8-32-2-42 0-32 8-30 6-18 10-22 11-26 14-32 16-20 18-6 10 4Z",c2)}</g>`;
/** 開いた扇。要が (0,0) */
export const ogi=(paper:string,sun:string,rib:string,edge:string)=>{const pt=(r:number,d:number):V=>[r*Math.sin(d*Math.PI/180),-r*Math.cos(d*Math.PI/180)];const A=66,n=10;let top="";for(let i=0;i<=n;i++){const d=-A+2*A*i/n;top+=(i?"L":"M")+P(pt(i%2?40:42,d))}let bot="";for(let i=n;i>=0;i--){const d=-A+2*A*i/n;bot+="L"+P(pt(i%2?17:18.5,d))}
 const folds=Array.from({length:n+1},(_,i)=>{const d=-A+2*A*i/n;return`M${P(pt(18,d))}L${P(pt(i%2?40:42,d))}`}).join("");
 const shade=Array.from({length:n/2},(_,i)=>{const d=-A+2*A*(2*i)/n,e=d+2*A/n;return`M${P(pt(18.5,d))}L${P(pt(42,d))}L${P(pt(40,e))}L${P(pt(17,e))}Z`}).join("");
 const ribs=Array.from({length:n/2+1},(_,i)=>`M0 0L${P(pt(19,-A+2*A*2*i/n))}`).join("");const gd=[-A,A].map(d=>`M0 3L${P(pt(43,d))}`).join("");
 return ln(ribs,edge,2.6)+ln(ribs,rib,1.5)+fl(top+bot+"Z",paper)+`<circle cy="-29.5" r="8.8" fill="${sun}"/>`+fl(shade,C.sumi,.13)+ln(folds,edge,.5,.6)+ln(top+bot+"Z",edge,1.2)+ln(gd,edge,3.4)+ln(gd,rib,1.8)+`<circle r="2.3" fill="${edge}"/>`};

/** 曲げ b だけ刃の側へふくらませた刀 */
export const kt=(a:V,c:V,b:number,o:Blade)=>{const dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy);return katana(a,[a[0]+dx*.55-dy/l*b,a[1]+dy*.55+dx/l*b],c,o)};
/** 帯のような形（へび・ひも・腕）。w は根もとと先の太さ */
export const obi=(pts:V[],w0:number,w1:number,c:string,o:{belly?:string;band?:string;every?:number;line?:number;round?:boolean}={})=>{const N=pts.length-1,M=N*5;const cr=(t:number)=>{const s=Math.min(N-1e-6,Math.max(0,t*N)),i=Math.floor(s),u=s-i;const a=pts[i-1]??pts[i],b=pts[i],d=pts[i+1],e=pts[i+2]??d;const h=(k:0|1)=>.5*((2*b[k])+(-a[k]+d[k])*u+(2*a[k]-5*b[k]+4*d[k]-e[k])*u*u+(-a[k]+3*b[k]-3*d[k]+e[k])*u*u*u);return[h(0),h(1)] as V};
 const pt=(t:number,s:number):V=>{const q=cr(t),p=cr(Math.max(0,t-.01)),r=cr(Math.min(1,t+.01));const x=r[0]-p[0],y=r[1]-p[1],l=Math.hypot(x,y)||1,W=(w0+(w1-w0)*t)/2;return[q[0]+y/l*W*s,q[1]-x/l*W*s]};const T=Array.from({length:M+1},(_,i)=>i/M),R=[...T].reverse();const d=smooth(T.map(t=>pt(t,1)))+smooth(R.map(t=>pt(t,-1)),"L")+"Z";const n=o.every??0;
 return ln(d,C.sumi,o.line??2.6)+fl(d,c)+(o.belly?fl(smooth(T.map(t=>pt(t,-.25)))+smooth(R.map(t=>pt(t,-1)),"L")+"Z",o.belly):"")+(o.band&&n?ln(Array.from({length:n},(_,i)=>{const t=(i+.5)/n;return`M${P(pt(t,.95))}Q${P(pt(Math.min(1,t+.4/n),.1))} ${P(pt(t,-.95))}`}).join(""),o.band,1.3):"")};
export type Ken={w0:number;w1:number;hi?:string;lo?:string;mizo?:string;ito?:string;kin?:string;tama?:string;guard?:"翼"|"横"|"丸"|"なし";pom?:"玉"|"輪";hl?:number;mark?:string};
/** 両刃の剣。mark は刃の上に重ねる絵（柄もとから切っ先が 0〜100） */
export const ken=(a:V,c:V,{w0,w1,hi="#dfe6dc",lo="#8f9fa3",mizo="#56666c",ito=C.shu2,kin=C.oudo,tama=C.shu,guard="翼",pom="玉",hl=34,mark=""}:Ken)=>{const dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy);const u=w0/20;const y=(x:number,k:number)=>{const t=x/L;return k*(t<.3?w0/2-(w0/2-w1*.42)*(t/.3):t<.76?w1*.42+(w1*.5-w1*.42)*((t-.3)/.46):w1*.5)};const s=(k:number)=>`Q${f(L*.3)} ${f(y(L*.3,k))} ${f(L*.76)} ${f(y(L*.76,k))}L${f(L)} 0`;const d=`M0 ${f(-w0/2)}${s(-1)}L${f(L*.76)} ${f(w1*.5)}Q${f(L*.3)} ${f(y(L*.3,1))} 0 ${f(w0/2)}Z`;
 const G={翼:"M-8-20C8-14 10-7 9 0 10 7 8 14-8 20-3 12-4 6-4 0-4-6-3-12-8-20Z",横:"M-4-17H4L6-12V12L4 17H-4L-6 12V-12Z",丸:"M0-14C6-14 7-6 7 0S6 14 0 14-6 6-6 0-5-14 0-14Z",なし:""}[guard];
 const E=(hl+(pom==="輪"?19:12))*u;const ux=dx/L,uy=dy/L;const sd=(l:number,g:number):V=>[a[0]+ux*l-uy*g,a[1]+uy*l+ux*g];
 return fit([sd(-E,8*u),sd(-E,-8*u),sd(-6*u,20*u),sd(-6*u,-20*u),sd(L*.7,w1/2),sd(L*.7,-w1/2),c],1.5,te(at(a[0],a[1],Math.atan2(dy,dx)*180/Math.PI,1,fl(d,lo)+fl(`M0 0H${f(L)}L${f(L*.76)} ${f(-w1*.5)}Q${f(L*.3)} ${f(y(L*.3,-1))} 0 ${f(-w0/2)}Z`,hi)+(mizo?fl(`M0 ${f(-w0*.14)}L${f(L*.74)} ${f(-w1*.14)}L${f(L*.84)} 0L${f(L*.74)} ${f(w1*.14)}L0 ${f(w0*.14)}Z`,mizo):"")+(mark&&`<g transform="scale(${f(L/100)} ${f(w0/20)})">${mark}</g>`)+ln(d,C.sumi,1.4)+`<g transform="scale(${Math.round(u*100)/100})">`+`<path d="M${-hl}-5H0V5H${-hl}Z" fill="${ito}" stroke="${C.sumi}" stroke-width="1.3"/>`+ln(Array.from({length:Math.floor(hl/7)},(_,i)=>`M${-hl+4+i*7}-5L${-hl+8+i*7} 5`).join(""),kin,1.7)+(pom==="輪"?`<circle cx="${-hl-8}" r="8.5" fill="none" stroke="${C.sumi}" stroke-width="6.6"/><circle cx="${-hl-8}" r="8.5" fill="none" stroke="${kin}" stroke-width="4"/>`:`<circle cx="${-hl-4}" r="7" fill="${kin}" stroke="${C.sumi}" stroke-width="1.3"/>`)+(G?fl(G,kin)+ln(G,C.sumi,1.3)+`<circle cx="${guard==="翼"?2.5:0}" r="3.2" fill="${tama}" stroke="${C.sumi}"/>`:"")+"</g>"),a,c))};
export type Yumi={wood?:string;to?:string;grip?:string;string?:string;head?:"剣"|"鏑"|"雁"|"平";shaft?:string;hane?:string;yajiri?:string;arrow?:boolean;w?:number;drawn?:boolean};
const HEAD={剣:"M15-3.5L28 0 15 3.5 17 0Z",鏑:"M12-3.8C17-5 21-3 23-1.4L31 0 23 1.4C21 3 17 5 12 3.8 10 2 10-2 12-3.8Z",雁:"M15-1.6C21-2 23-5 30-7.5 26-3 26 3 30 7.5 23 5 21 2 15 1.6Z",平:"M14 0L20-5 31 0 20 5Z"};
/** 矢。(0,0) が弓を通る所、+x へ飛ぶ */
export const ya=({shaft=C.oudo,hane=C.kami,yajiri=C.kami,head="剣"}:Yumi={})=>ln("M-29 0H17",C.sumi,3)+ln("M-29 0H17",shaft,1.5)+fl(HEAD[head],yajiri)+ln(HEAD[head],C.sumi,1)+fl("M-28 0L-32-4.5H-20L-15 0-20 4.5H-32Z",hane)+ln("M-28 0L-32-4.5H-20L-15 0-20 4.5H-32ZM-28 0H-16M-26-4L-22 0-26 4",C.sumi,.9);
/** 和弓。握りは下から4割。drawn=false は、引いていない弓 */
export const yumi=(o:Yumi={})=>{const{wood="#5a2a34",to=C.kami,grip=C.shu,string=C.sumi,w=2.8,arrow=true,drawn=true}=o;const D=drawn?"M2 8C7-14-2-35-13-46-17-50-17-53-14-56M2 8C5 19-3 28-12 34-16 37-16 40-14 42":"M3 8C6-14 2-38-6-50-9-54-9-57-6-60M3 8C5 22 0 34-6 40-9 43-9 45-6 48";const g=drawn?"M3.8-1L3.2 8":"M4.6-1L4.2 8";
 return ln(drawn?"M-14-55L-30 0-14 41":"M-6-59L-7 47",string,.9)+ln(D,C.sumi,w+2)+ln(D,wood,w)+`<path d="${D}" fill="none" stroke="${to}" stroke-width="${w}" stroke-dasharray="1.2 5"/>`+ln(g,C.sumi,w+3.2)+ln(g,grip,w+1.2)+(arrow?ya(o):"")};
/** 長柄。s=石突き、a=刃のもと */
export const nagae=(s:V,a:V,w:number,c:string,to:string)=>{const d=`M${P(s)}L${P(a)}`;return ln(d,C.sumi,w+2.4)+ln(d,c,w)+`<path d="${d}" stroke="${to}" stroke-width="${w}" stroke-dasharray="3 11" fill="none"/>`};
/** もくもくの雲。丸を重ねる */
export const kumo=(cs:[number,number,number][],c:string,edge=C.sumi,uzu="")=>cs.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${f(r+1.1)}" fill="${edge}"/>`).join("")+cs.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("")+(uzu?cs.filter((_,i)=>i%2===0).map(([x,y,r])=>ln(`M${f(x+r*.75)} ${f(y+r*.1)}A${f(r*.72)} ${f(r*.72)} 0 1 0 ${f(x-r*.1)} ${f(y+r*.62)}A${f(r*.45)} ${f(r*.45)} 0 1 0 ${f(x-r*.3)} ${f(y-r*.2)}`,uzu,1.3)).join(""):"");
/** 小さな波。立ち上がって、右へ巻く。c=水の色・すじの色。flip=-1 で左へ巻く */
export const foam=(x:number,y:number,k:number,d=0,flip=1,c:[string,string]=[C.ai,C.ai3])=>`<g transform="translate(${x} ${y}) rotate(${d}) scale(${k*flip} ${k})">`+fl("M-22 20C-8 14-4-8 14-15 30-20 46-12 50 4 42-3 32-2 31 6 31 14 44 19 62 20 40 26 0 26-22 20Z",c[0])+ln("M-22 20C-8 14-4-8 14-15M50 4C42-3 32-2 31 6 31 14 44 19 62 20",C.sumi,1.8)+ln("M-6 18C4 10 6-4 18-8M6 20C14 12 14 0 24-5M18 21C22 14 21 6 26 1",c[1],2)+namigashira([[-2,2],[6,-9],[18,-16],[34,-15],[46,-5],[50,4]],8,9,5.5,72)+"</g>";
/** うねる海。y から下。a=高さ、ph=ずれ */
export const umi=(y:number,a=8,ph=0,c=[C.ai,C.ai3,C.ai2,C.yoru])=>{const w=(o:number,k:number)=>smooth(Array.from({length:8},(_,i)=>[-10+i*20,y+o+Math.sin(i*1.35+ph)*a*k] as V));return fl(w(0,1)+"V130H-10Z",c[0])+[7,14,21,28].map((o,i)=>ln(w(o,1-i*.12),i%2?c[2]:c[1],2.2)).join("")+fl(w(36,.6)+"V130H-10Z",c[3])};
export const maru=(x:number,y:number,r:number,c:string,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o<1?` opacity="${o}"`:""}/>`;
export const tsuki="#f1dfaa";
/** 風。流れにそった筆の線。[x1,y1,曲がり,x2,y2,太さ] */
export const kaze=(l:number[][],c=C.kami,o=.8)=>l.map(([a,b,m,x,y,w])=>br([a,b],[(a+x)/2-(y-b)*.0+0,(b+y)/2+m],[x,y],w,c,o)).join("");
export const ame=(c=C.ai3,n=15,lean=22,o=.75)=>Array.from({length:n},(_,i)=>{const x=-22+i*(150/n)+(i%3)*3,y=-12+((i*37)%72);return br([x+lean,y],[x+lean*.55,y+22],[x+2,y+44],1.3,c,o)}).join("");
export const hanabira=(l:number[][],cs=["#eeb8a6",C.kami])=>l.map(([x,y,d,k=1],i)=>at(x,y,d,k,fl("M0 0C-4-3-4-8-1-10L0-8 1-10C4-8 4-3 0 0Z",cs[i%cs.length]))).join("");
export const hana=(x:number,y:number,k:number,c="#e79a8c",core=C.kami,d=0)=>at(x,y,d,k,Array.from({length:5},(_,i)=>`<path transform="rotate(${i*72})" d="M0 0C-7-3-7-11-2-13L0-11 2-13C7-11 7-3 0 0Z" fill="${c}" stroke="${C.sumi}" stroke-width=".9"/>`).join("")+maru(0,0,2.6,core)+ln("M0 0V-7M0 0L6-3M0 0L4 6M0 0L-4 6M0 0L-6-3",C.shu2,.7));
export const momiji=(x:number,y:number,k:number,d=0,c=C.shu)=>at(x,y,d,k,fl("M0 9L-1.5 3-8 6-5.5 1.5-12-1-5.5-3-8-9-2.5-6 0-14 2.5-6 8-9 5.5-3 12-1 5.5 1.5 8 6 1.5 3Z",c)+ln("M0 13V-9M0 1L-9-1M0 1L9-1M0 0L-6-7M0 0L6-7",C.shu2,.8));
export const ha=(x:number,y:number,d:number,k:number,c:string)=>at(x,y,d,k,fl("M-13 1Q0-8 15-3 2 7-13 1Z",c)+ln("M-13 1Q0-2 12-3",C.sumi,.6,.6));
/** 風になびく草むら */
export const kusa=(n:number,h:number,lean:number,cs:string[],y=128,w=7)=>Array.from({length:n},(_,i)=>{const x=-12+i*(146/n),H=h*(.75+((i*7)%5)*.1);return br([x,y],[x+lean*.2,y-H*.7],[x+lean+(i%3)*3,y-H],w,cs[i%cs.length],1,"抜")}).join("");
export const susuki=(x:number,h:number,lean:number,c:string,y=130)=>{const a:V=[x,y],b:V=[x+lean*.15,y-h*.7],c2:V=[x+lean,y-h];const k=B(a,b,c2);return br(a,b,c2,2.2,c,1,"抜")+Array.from({length:8},(_,i)=>{const t=.66+i*.045,q=k(t).q,s=Math.sign(lean);return br(q,[q[0]+9*s,q[1]-3],[q[0]+(15-i*.6)*s,q[1]+6-i],2,C.kami,.95)}).join("")};
export const hibana=(x:number,y:number,r:number,n=12,c=C.oudo,c2=C.kami,d0=0)=>Array.from({length:n},(_,i)=>{const a=d0+i*2*Math.PI/n+(i%2)*.12,q=r*(.6+((i*5)%4)*.16),p=(l:number,e=0):V=>[x+Math.cos(a+e)*l,y+Math.sin(a+e)*l];return br(p(r*.22),p(q*.7,.06),p(q),i%2?2.6:1.7,i%3?c:c2)}).join("");
export const inazuma=(x:number,y:number,d:number,k:number,c=C.kami,g=C.oudo)=>{const Z="M4-46L-11-8 1-10-12 22-3 19-15 52 14 8 4 10 17-18 6-16 16-46Z";return at(x,y,d,k,ln(Z,g,5,.55)+fl(Z,c)+ln(Z,C.sumi,1))};
export const yama=(pts:V[],c:string,yuki="")=>fl(smooth(pts)+"L130 130L-10 130Z",c)+(yuki?ln(smooth(pts),yuki,1.2,.7):"");
/** 鬼の面。(0,0) が鼻のあたり、幅 60 ほど */
export const oni=(x:number,y:number,k:number,d=0,c=C.shu,c2=C.shu2,kami=C.sumi,sp=1)=>{const H="M-25-20C-27-2-24 14-15 24-8 31 8 31 15 24 24 14 27-2 25-20 16-31-16-31-25-20Z";const t=[-1,1].map(s=>`<g transform="scale(${s} 1)">${fl("M9-26C8-40 16-52 28-58 25-46 25-36 20-24Z",C.kami)+ln("M9-26C8-40 16-52 28-58 25-46 25-36 20-24Z",C.sumi,1.4)+ln("M12-33L22-31M14-41L23-40",C.sumi,1)+fl("M3-12C9-20 19-21 25-16L23-9C16-13 9-12 4-6Z",C.sumi)+fl("M6-5C11-11 18-11 21-6 17-1 10-1 6-5Z","#f0cf6a")+ln("M6-5C11-11 18-11 21-6 17-1 10-1 6-5Z",C.sumi,1)+maru(12.5,-5.6,2.1,C.sumi)+ln("M23 2C20 6 18 8 17 14M8-22C12-25 17-25 20-23",c2,1.6)}</g>`).join("");
 return at(x,y,d,k,Array.from({length:15},(_,i)=>{const a=(200+i*10)*Math.PI/180+(i>7?.5:-.1);const p=(r:number,e=0):V=>[Math.cos(a+e)*r,Math.sin(a+e)*r-4];return br(p(18),p(34,.2*sp),p(46+(i%3)*5,.42*sp),9,kami,1,"抜")}).join("")+fl(H,c)+fl("M25-20C27-2 24 14 15 24 8 31-8 31-15 24 6 26 18 10 17-26Z",c2,.55)+ln(H,C.sumi,1.5)+t+fl("M-7 6C-6-1 6-1 7 6 4 9-4 9-7 6Z",c2)+ln("M-7 6C-6-1 6-1 7 6 4 9-4 9-7 6Z",C.sumi,1.1)+fl("M-15 12C-6 8 6 8 15 12 14 22 6 26 0 26S-14 22-15 12Z",C.sumi)+fl("M-12 13L-9 21-6 12ZM12 13L9 21 6 12ZM-10 23L-7 17-4 25ZM10 23L7 17 4 25Z",C.kami)+fl("M-5 12H5V15H-5Z",C.kami))};
/** へび・竜の頭。右を向く。(0,0) が首のつけ根 */
export const hebi=(x:number,y:number,d:number,k:number,c:string,c2:string,open=true,flip=1)=>`<g transform="translate(${x} ${y}) rotate(${d}) scale(${k} ${k*flip})">${(()=>{const U="M-6-9C4-17 16-17 26-10 34-8 39-6 40-2 34 1 26 1 18 2L-6 5Z",D=open?"M-6 2L14 4C22 8 28 12 33 17 24 19 10 17-6 9Z":"M-6 1L18 2 38 0C34 6 20 9-6 9Z";return(open?ln("M18 6C28 6 34 8 40 6L46 2M40 6L47 8",C.shu,1.8):"")+ln(D,C.sumi,2.6)+fl(D,c2)+ln(U,C.sumi,2.6)+fl(U,c)+(open?fl("M30 0L33 8 35-.5ZM22 1.5L24 8 26 1ZM24 13L25 7 28 14Z",C.kami):"")+fl("M12-9C16-13 21-12 23-8 19-6 15-6 12-9Z","#f0cf6a")+ln("M9-12C15-15 21-14 25-9",C.sumi,1.8)+ln("M18-12L17-6",C.sumi,1.6)+maru(35,-4.5,1,C.sumi)})()}</g>`;
/** つめのある手。(0,0) が切り口・手首の先 */
export const tsume=(c=C.shu,c2=C.shu2,stripe=false,cut=true)=>{const fg=(a:V,b:V,e0:V,w:number)=>{const k=B(a,b,e0);const T=Array.from({length:7},(_,i)=>i/6);const o=(t:number,s:number):V=>{const{q,n}=k(t);const W=w/2*(1-.35*t);return[q[0]+n[0]*W*s,q[1]+n[1]*W*s]};const d=smooth(T.map(t=>o(t,1)))+smooth([...T].reverse().map(t=>o(t,-1)),"L")+"Z";const e=k(1),x=-e.n[1],y=e.n[0];const cl=`M${P(o(.9,1.05))}Q${P([e.q[0]+x*w*.6+e.n[0]*w*.5,e.q[1]+y*w*.6+e.n[1]*w*.5])} ${P([e.q[0]+x*w*1.6-e.n[0]*w*.7,e.q[1]+y*w*1.6-e.n[1]*w*.7])}Q${P([e.q[0]+x*w*.4,e.q[1]+y*w*.4])} ${P(o(.9,-1.05))}Z`;return[ln(d,C.sumi,2.6),fl(d,c),fl(cl,C.kami)+ln(cl,C.sumi,1)]};
 const fs=[fg([34,-8],[44,-30],[62,-28],11),fg([40,-4],[62,-22],[76,-10],11.5),fg([42,2],[64,-2],[73,12],11),fg([38,8],[54,14],[58,27],10),fg([28,8],[26,26],[38,31],10.5)];const p="M0-12C10-17 20-15 28-12 36-17 48-14 51-4 53 6 46 14 36 13 28 15 12 15 0 12 4 4-3-4 0-12Z";
 return fs.map(x=>x[0]).join("")+ln(p,C.sumi,2.6)+fs.map(x=>x[1]).join("")+fl(p,c)+fl("M2 6C14 9 24 8 32 6 40 9 47 5 51-2 52 8 45 14 36 13 28 15 12 15 0 12Z",c2)+(stripe?fl("M4-14L9-4 11-15ZM15-15L18-3 21-14ZM5 13L9 3 13 14ZM18 14L21 4 25 14ZM29-13L31-4 35-15Z",C.sumi):ln("M6-9Q15-12 24-8M10-2Q18-5 26-1M36-9L42-12M41-4L48-7M42 2L49 2M34-2C37-5 40-1 37 1",c2,1.5))+fs.map(x=>x[2]).join("")+(cut?`<ellipse cx="0" cy="0" rx="4.5" ry="12" fill="${C.kami}" stroke="${C.sumi}" stroke-width="1.3"/>`:"")};
/** 的。黒と白の輪 */
export const mato=(x:number,y:number,rx:number,ry:number,d=0)=>at(x,y,d,1,`<ellipse cx="${f(-rx*.18)}" rx="${rx}" ry="${ry}" fill="${C.sumi}"/>`+[1,.76,.54,.32,.13].map((k,i)=>`<ellipse rx="${f(rx*k)}" ry="${f(ry*k)}" fill="${i===4?C.shu:i%2?C.sumi:C.kami}" stroke="${C.sumi}" stroke-width="1"/>`).join(""));

/** 弓を置く。端と矢が枠に入るように寄せる */
export const yu=(x:number,y:number,d:number,k:number,o:Yumi={})=>{const a=d*Math.PI/180;const pts=((o.drawn===false?[[-9,-61],[-10,49],[6,0]]:[[-17,-58],[-17,44],[4,-20],[-33,-5],[-33,5],...(o.arrow===false?[]:[[30,0]])]) as V[]).map(([u,v])=>[x+k*(u*Math.cos(a)-v*Math.sin(a)),y+k*(u*Math.sin(a)+v*Math.cos(a))] as V);held.art=at(80,84,45,1.5,held.tint(yumi({...o,w:Math.max(4,o.w??0),string:"#fff3da",arrow:true,drawn:true})));return fit(pts,2.5,at(x,y,d,k,held.tint(yumi(o))))};
/** 数珠。だ円の上に、すき間なく玉を並べる。[奥の半分, 手前の半分] */
export const juzu=(cx:number,cy:number,rx:number,ry:number,tilt:number,n:number,c:string,c2:string):[string,string]=>{const p=(t:number):V=>{const x=rx*Math.cos(t),y=ry*Math.sin(t),a=tilt*Math.PI/180;return[cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)]};const M=720,len=[0];for(let i=1;i<=M;i++){const a=p((i-1)*2*Math.PI/M),b=p(i*2*Math.PI/M);len.push(len[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]))}const R=len[M]/n/2;const out=["",""] as [string,string];const cord=smooth(Array.from({length:33},(_,i)=>p(i*Math.PI/16)));out[0]=ln(cord,C.sumi,2.4);let j=0;for(let i=0;i<n;i++){while(len[j]<i*2*R)j++;const t=j*2*Math.PI/M,[x,y]=p(t);const big=i%(n/2)===0;const r=R*(big?1.3:.98);out[Math.sin(t)>.02?1:0]+=maru(+f(x),+f(y),+f(r+.9),C.sumi)+maru(+f(x),+f(y),+f(r-.2),big?c2:c)+maru(+f(x-r*.3),+f(y-r*.35),+f(r*.28),"#efe0f2")}return out};

/** 波頭。pts にそって、指のように巻いて垂れるしぶき。len=長さ、w=太さ、deg=垂れる向き */
export const namigashira=(pts:V[],n:number,len:number,w:number,deg:number,c=C.kami)=>{const N=pts.length-1;const s=(t:number):V=>{const q=Math.min(N-1e-6,t*N),i=Math.floor(q),u=q-i;const a=pts[i-1]??pts[i],b=pts[i],d=pts[i+1],e=pts[i+2]??d;const h=(k:0|1)=>.5*((2*b[k])+(-a[k]+d[k])*u+(2*a[k]-5*b[k]+4*d[k]-e[k])*u*u+(-a[k]+3*b[k]-3*d[k]+e[k])*u*u*u);return[h(0),h(1)]};
 const fs=Array.from({length:n},(_,i)=>{const t=(i+.5)/n,p=s(t),a=(deg+(i%2?14:-10)+(t-.5)*30)*Math.PI/180,l=len*(.75+((i*3)%4)*.16);const e:V=[p[0]+Math.cos(a)*l,p[1]+Math.sin(a)*l],m:V=[p[0]+Math.cos(a-.75)*l*.8,p[1]+Math.sin(a-.75)*l*.8];return br(p,m,e,w*(i%2?1:1.25),c,1,"抜")});
 const band=smooth(Array.from({length:13},(_,i)=>s(i/12)));return fs.map(x=>x.replace("/>",` stroke="${C.sumi}" stroke-width="2.4" stroke-linejoin="round"/>`)).join("")+ln(band,C.sumi,w*1.05+2.4)+ln(band,c,w*1.05)+fs.join("")+ln(smooth(Array.from({length:13},(_,i)=>{const p=s(i/12);return[p[0]-Math.cos(deg*Math.PI/180)*w*.12,p[1]+w*.12] as V})),C.ai3,1.2,.8)};

/** 宝物に印をつける。金・ダイヤの版では、ここだけを塗りかえる。背景なしで出すとき（戦いの印など）も、ここだけを出す */
export const mo=(art:string)=>{held.art=art;return held.tint(art)};
/** 墨のふちどりのある形 */
export const sh=(d:string,c:string,w=1.6)=>fl(d,c)+ln(d,C.sumi,w);
/** 光の筋。(x,y) から放つ */
export const hikari=(x:number,y:number,n:number,c:string,o:number,r=150,w=5,d0=0,span=360)=>Array.from({length:n},(_,i)=>{const a=(d0+i*span/n)*Math.PI/180,b=w*Math.PI/180;return fl(`M${x} ${y}L${P([x+r*Math.cos(a-b),y+r*Math.sin(a-b)])}L${P([x+r*Math.cos(a+b),y+r*Math.sin(a+b)])}Z`,c,o)}).join("");
/** 扇の板・紙のような、弧の帯。要が (0,0)、真上が0度 */
export const wa=(r1:number,r2:number,a0:number,a1:number)=>{const p=(r:number,d:number)=>P([r*Math.sin(d*Math.PI/180),-r*Math.cos(d*Math.PI/180)]);return`M${p(r1,a0)}L${p(r2,a0)}A${r2} ${r2} 0 0 1 ${p(r2,a1)}L${p(r1,a1)}A${r1} ${r1} 0 0 0 ${p(r1,a0)}Z`};
/** 琵琶。首が上。高さ 110 ほど */
export const biwa=(ki:string,ki2:string,men:string,obi2:string,e="")=>sh("M-3-44L-5-51 13-61 17-55 4-44Z",ki2,1.6)+ln("M1-52L-5-60M7-56L1-64M6-48L13-44M12-51L19-47",C.sumi,3.6)+ln("M1-52L-5-60M7-56L1-64M6-48L13-44M12-51L19-47",C.oudo,1.7)
 +sh("M-3.6-45H3.6L5-14C9-4 14 2 19 9 28 21 28 36 17 45 8 51-8 51-17 45-28 36-28 21-19 9-14 2-9-4-5-14Z",ki,2)+fl("M-3.6-45H0V49C-7 50-13 48-17 45-28 36-28 21-19 9-14 2-9-4-5-14Z",ki2,.45)+sh("M-25 22Q0 16 25 22 27 29 24 36 0 29-24 36-27 29-25 22Z",men,1.3)+e
 +[-1,1].map(s=>sh(`M${s*10} 6C${s*17} 8 ${s*18} 15 ${s*13} 18 ${s*14} 13 ${s*13} 9 ${s*10} 6Z`,obi2,1)).join("")+sh("M-9 38H9L11 43H-11Z",C.sumi,1)+ln("M-2.4-44L-5 39M-.8-44L-1.7 39M.8-44L1.7 39M2.4-44L5 39",C.kami,.8)+ln("M-4-34H4M-4.5-27H4.5M-4.5-20H4.5M-5-13H5",C.oudo,1.8);
/** 広げた着物。前から見た形。幅 108・高さ 80 ほど */
export const koromo=(c:string,ura:string,eri:string,e="")=>sh("M-15-36L-48-28-56 10-31 14-27 44C-10 49 10 49 27 44L31 14 56 10 48-28 15-36 0-22Z",c,2)+fl("M-31 14L-27 44C-20 46-13 47-6 47L-14 12Z",C.sumi,.12)+e+ln("M-31 14L-33-6M31 14L33-6M0-2C4 14 6 30 5 47",C.sumi,1.2)+sh("M-56 10L-57 15-30 19-31 14ZM56 10L57 15 30 19 31 14Z",ura,1.2)+sh("M15-36L8-39-3-15 2-6Z",eri,1.3)+sh("M-15-36L-8-39 9-1 10 46 3 47 2 2Z",eri,1.3);
/** 横笛。長さ 112、(0,0) がまん中 */
export const fue=(c:string,maki:string,h=6)=>sh(`M-56 ${-h}H54Q58 0 54 ${h}H-56Q-60 0-56 ${-h}Z`,c,1.8)+ln(`M-55 ${-h*.45}H53`,C.kami,1.2,.5)+[-50,-41,-20,-12,40,48].map(x=>fl(`M${x} ${-h}H${x+5}V${h}H${x}Z`,maki)+ln(`M${x} ${-h}V${h}M${x+5} ${-h}V${h}`,C.sumi,.8)).join("")+`<ellipse cx="-30" cy="-1" rx="3.6" ry="2.6" fill="${C.sumi}"/>`+[-2,5,12,19,26,33].map(x=>`<ellipse cx="${x}" cy="-1" rx="2.2" ry="2" fill="${C.sumi}"/>`).join("");
/** 音の波。輪が広がる */
export const oto=(x:number,y:number,rs:number[],a0:number,a1:number,c=C.kami,w=3)=>rs.map((r,i)=>{const p=(d:number):V=>[x+r*Math.cos(d*Math.PI/180),y+r*Math.sin(d*Math.PI/180)],m=(a0+a1)/2,k=r/Math.cos((a1-a0)/2*Math.PI/180);return br(p(a0),[x+k*Math.cos(m*Math.PI/180),y+k*Math.sin(m*Math.PI/180)],p(a1),w-i*.3,c,.9)}).join("");
