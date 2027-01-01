# Entwurf für Schmieden, Werkplätze und Kalkhöhlen (M39)

Alle Bilder hier sind montiert. Im Spiel selbst ist noch nichts davon.

Daniel hat Fassung 2 gewählt. Fassung 1, das alte Werkstück, die alte Esse 1 und die rosa Adern gibt es im Malcode nicht mehr. Wer diese Bilder nachbauen will, nimmt den Stand von Commit `ac7c694`. Wie es weitergeht, zeigt `../m39-nachbesserung/`.

| Bild | Zeigt |
|---|---|
| `fassung-1.mp4`, `fassung-2.mp4` | Das Schmieden in 1920 × 1080, 20 Bilder in der Sekunde, ohne Ton. `-clip.webp` ist dasselbe in klein und spielt von selbst ab |
| `fassung-*-bildfolge.webp` | Acht Augenblicke daraus, im Maßstab des Spiels |
| `fassung-*-im-bild.webp` | Der Moment zum Zuschlagen, ganzer Bildschirm in 1920 × 1080 |
| `fassung-*-1280x800.webp` | Derselbe Moment auf dem kleinsten Bildschirm |
| `werkbank-stufen.webp`, `esse-stufen.webp` | Stufe 1 bis 3 nebeneinander, doppelt so groß wie im Spiel |
| `kalkhoehlen-nass.webp`, `kalkhoehlen-trocken.webp` | Stimmung, vor und nach dem Absenken |

**Echt** sind Hafen, Himmel, Figur, Farben und Schrift. Der Malcode für alles Neue liegt in `src/art/entwurf/`, das Spiel lädt ihn nicht.

**Ausgedacht** sind der Steg rechts vom Hafen, das Licht, der Ablauf mit fünf Schlägen und die ganze Höhle samt Leiter. Wo die Höhlen liegen und wie man hineinkommt, legt Kodo fest. Ob ein Schlag sitzt und wie viele es braucht, entscheidet später der Kern.

## Quelltext der Bilder

Fünf kleine Dateien in einem Ordner außerhalb des Repos. Sie setzen Bühne, Licht und Kamera zusammen. Für den Clip muss `ffmpeg` da sein.

`run.mjs`

```js
// Aufruf aus dem Ordner des Repos: S=<Zielordner> node <Ordner>/run.mjs <Ordner>/smith.mjs still glow:3.5
import { pathToFileURL } from "node:url";
const { createServer } = await import(pathToFileURL(`${process.cwd()}/node_modules/vite/dist/node/index.js`).href);
const s=await createServer({root:process.cwd(),server:{middlewareMode:true},appType:"custom",logLevel:"error",optimizeDeps:{noDiscovery:true}});
try{const m=await import(pathToFileURL(process.argv[2]).href);await m.default(p=>s.ssrLoadModule(p),process.argv.slice(3))}finally{await s.close()}
```

`png.mjs`

```js
import zlib from "node:zlib"; import fs from "node:fs";
const crcT=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const crc=b=>{let c=~0>>>0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return ~c>>>0};
const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const b=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(b));return Buffer.concat([l,b,c])};
export function png(file,w,h,rgba){const h1=Buffer.alloc(13);h1.writeUInt32BE(w,0);h1.writeUInt32BE(h,4);h1[8]=8;h1[9]=6;const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1);fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",h1),chunk("IDAT",zlib.deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]))}
```

`stage.mjs`

```js
import {png} from "./png.mjs"; import fs from "node:fs";
export const smooth=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
/** Baut die Bühne: Hafen, trocken, mit einer angebauten Plattform rechts. */
export async function harbor(load,minute,view){
 const riff=(await load("/content/karten/riff.json"));const map=riff.default??riff,rows=map.rows;
 if(rows[8][70]!=="P"){map.legend.P="planks";rows[8]=rows[8].slice(0,66)+"P".repeat(11)+rows[8].slice(77);}
 const {Scene}=await load("/src/art/landscape/testScene.ts");
 const s=new Scene("trocken",minute,view);return wrap(s,view)}
export function wrap(s,view){const n=view.width*view.height;const night=new Float32Array(s.pixels),raw=new Float32Array(n*3);
 for(let i=0;i<n;i++){const a=Math.min(.92,s.veil[i*4+3]);for(let c=0;c<3;c++)raw[i*3+c]=Math.min(255,Math.max(0,(night[i*3+c]-s.veil[i*4+c]*(a/(s.veil[i*4+3]||1)))/(1-a)))}
 const veil=s.veil;return new Stage(view.width,view.height,view,night,raw,(i,c,v)=>v*(1-veil[i*4+3])+veil[i*4+c])}
export class Stage{constructor(w,h,view,night,raw,veiled){Object.assign(this,{w,h,view,night,raw,veiled})}
 clone(){return new Stage(this.w,this.h,this.view,this.night.slice(),this.raw.slice(),this.veiled)}
 /** x,y Welt-Bildpunkte, linke obere Ecke */
 stamp(im,x,y,flip=false){x=Math.round(x-this.view.x);y=Math.round(y-this.view.y);for(let j=0;j<im.height;j++)for(let i=0;i<im.width;i++){const p=(j*im.width+(flip?im.width-1-i:i))*4,a=im.data[p+3]/255;const X=x+i,Y=y+j;if(!a||X<0||Y<0||X>=this.w||Y>=this.h)continue;const q=Y*this.w+X;for(let c=0;c<3;c++){const v=im.data[p+c];this.raw[q*3+c]+=(v-this.raw[q*3+c])*a;this.night[q*3+c]+=(this.veiled(q,c,v)-this.night[q*3+c])*a}}return this}
 /** lights: {x,y,r,power,color:[r,g,b]} ; glow: PixelImage list, selbstleuchtend */
 render(lights,glows){const {w,h,view}=this;const out=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=y*w+x;let L=0,t=[0,0,0];for(const l of lights){const d=Math.hypot(x+view.x+.5-l.x,(y+view.y+.5-l.y)*1.08)/l.r;if(d>=1)continue;const v=(1-d)**1.6*l.power;L+=v;for(let c=0;c<3;c++)t[c]+=v*l.color[c]}
   const D=(BAYER[(y&3)*4+(x&3)]+.5)/16;const LL=Math.min(1,Math.floor(Math.min(1,L)*14+D*.9)/14);
   for(let c=0;c<3;c++){const tint=L?t[c]/L/255:1;const lit=this.raw[q*3+c]*(tint*1.12);out[q*4+c]=Math.min(255,this.night[q*3+c]*(1-LL)+Math.max(lit,this.night[q*3+c]*.9)*LL+ (L?t[c]/L:0)*LL*.07)}out[q*4+3]=255}
  for(const {im,x:gx,y:gy} of glows){const X0=Math.round(gx-view.x),Y0=Math.round(gy-view.y);for(let j=0;j<im.height;j++)for(let i=0;i<im.width;i++){const p=(j*im.width+i)*4,a=im.data[p+3]/255,X=X0+i,Y=Y0+j;if(!a||X<0||Y<0||X>=w||Y>=h)continue;const q=(Y*w+X)*4;for(let c=0;c<3;c++)out[q+c]+=(im.data[p+c]-out[q+c])*a}}
  return out}}
export function save(file,rgba,w,h,{scale=3,crop}={}){const c=crop??{x:0,y:0,w,h};const W=c.w*scale,H=c.h*scale,o=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=((c.y+(y/scale|0))*w+c.x+(x/scale|0))*4,p=(y*W+x)*4;o[p]=rgba[q];o[p+1]=rgba[q+1];o[p+2]=rgba[q+2];o[p+3]=255}if(file)png(file,W,H,o);return {W,H,o}}
```

`smith.mjs`

```js
import {harbor,save} from "./stage.mjs"; import fs from "node:fs"; import {spawn} from "node:child_process";
export const GROUND=8*16, FX=70*16+8, BX=66*16+6; // linke Kanten Esse / Werkbank
export const NEAR=v=>({x:FX+14-v.x-160,y:GROUND-v.y-108,w:320,h:180});
export async function setup(load,{minute=1265,view={x:768,y:-70,width:640,height:360},tier=1,bench=1}={}){
 const st=await harbor(load,minute,view);const A=await load("/src/art/entwurf/stations.ts"),M=await load("/src/art/entwurf/smithing.ts"),{Canvas}=await load("/src/art/stilprobe/pixels.ts"),{art}=await load("/src/art/index.ts");
 const draw=(w,h,l,t,f)=>{const c=new Canvas(w,h,l,t);f(c);return {im:c.toImage(),l,t}};
 const put=(s,d,x,y)=>s.stamp(d.im,x+d.l,y+d.t);
 const WARM=[255,176,96],LAMP=[255,205,130];
 const lights0=[{x:824+68,y:58,r:95,power:.95,color:LAMP},{x:792,y:53,r:60,power:.6,color:LAMP}];
 const base=st;{const P=draw(180,165,0,0,c=>{const W=[0x1d1a20,0x35272a,0x553a34,0x7a5541,0xa27a55];for(const [x,h] of [[40,58],[104,112],[160,160]]){for(let y=0;y<h;y++){c.rect(x,y,5,1,W[1]);c.rect(x+1,y,3,1,W[2]);c.set(x+1,y,W[3]);}}for(const [x0,x1] of [[44,62],[104,86],[108,126],[160,142]])c.line(x0,18,x1,0,W[2],2)});put(base,P,66*16,9*16)}const base0=base.clone();put(base,draw(44,70,-6,-69,c=>A.paintBench(c,{x:0,y:0},bench)),BX,GROUND);
 const frame=(t,version,live=true)=>{const s=base.clone();const m=M.smithAt(t);const busy=m.phase==="heat";const ph=(t*1.1)%1;const breath=busy?.5+.5*Math.sin(t*5):.15;const heat=busy?.55+.45*Math.sin(t*5-1)**2:.38;
  put(s,draw(70,90,-8,-88,c=>A.paintForge(c,{x:0,y:0},tier,{breath})),FX,GROUND);
  if(live){const b=draw(20,14,10,-12,c=>M.paintQuenchBucket(c,M.BUCKET_AT));put(s,b,FX,GROUND)}
  const gl=[];const fire=draw(70,60,-8,-59,c=>A.paintFire(c,{x:0,y:0},tier,{heat,phase:ph}));gl.push({im:fire.im,x:FX+fire.l,y:GROUND+fire.t});
  const lights=[...lights0,{x:FX+33,y:GROUND-22,r:92+heat*26+Math.sin(t*23)*3,power:.75+heat*.35,color:WARM}];
  const L=A.benchLampAt(bench);if(L)lights.push({x:BX+L.x,y:GROUND+L.y+6,r:60,power:.9,color:LAMP});
  if(live){const f=M.drawSmith(m,version);s.stamp(f.figure,FX+f.feet-68,GROUND-72);const p=M.pieceAt(m);
   lights.push({x:FX+p.x,y:GROUND+p.y,r:24+m.heat*26,power:m.heat*.8,color:WARM});if(m.since&&m.since.good&&m.since.seconds<.25)lights.push({x:FX+p.x,y:GROUND-14,r:m.since.last?150:100,power:(1-m.since.seconds*4)*.9,color:LAMP});
   const h=draw(150,120,-60,-110,c=>M.paintHeat(c,{x:0,y:0},m,version));gl.push({im:h.im,x:FX+h.l,y:GROUND+h.t})}
  return {px:s.render(lights,gl),m,s,lights,gl}};
 return {base0,frame,view,M,A,base,put,draw,art,lights0,load}}
const WARM=[255,176,96],LAMP=[255,205,130];
export default async(load,[mode,...rest])=>{const k=await setup(load);const {view}=k;const S=process.env.S;
 if(mode==="still"){for(const spec of rest){const [v,t]=spec.split(":");const {px}=k.frame(+t,v);save(`${S}/sm-${v}-${t}.png`,px,640,360,{scale:3});}}
 if(mode==="near"){for(const t of rest){const {px}=k.frame(+t,"glow");save(`${S}/near-${t}.png`,px,640,360,{scale:6,crop:NEAR(view)})}}
 if(mode==="strip6"){const [v,...ts]=rest;const W=100,H=60,n=ts.length,cols=3;const o=new Uint8Array(W*cols*H*Math.ceil(n/cols)*4);ts.forEach((t,i)=>{const {px}=k.frame(+t,v);const ox=FX-view.x-32,oy=GROUND-view.y-50;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=((oy+y)*640+ox+x)*4,p=(((i/cols|0)*H+y)*W*cols+(i%cols)*W+x)*4;for(let c=0;c<4;c++)o[p+c]=px[q+c]}});save(`${S}/strip6-${v}.png`,o,W*cols,H*Math.ceil(n/cols),{scale:5})}
 if(mode==="panels"){for(const spec of rest){const [v,t,z]=spec.split(":");const {px}=k.frame(+t,v);const near=z==="6",w=near?80:160,h=near?67:134;save(`${S}/pn-${v}-${t}.png`,px,640,360,{scale:+z,crop:{x:FX-view.x+(near?-26:-66),y:GROUND-view.y-(near?58:104),w,h}})}}
 if(mode==="seq"){const [v,from,to,n]=rest;const W=100,H=66,cols=6;const N=+n;const o=new Uint8Array(W*cols*H*Math.ceil(N/cols)*4);for(let i=0;i<N;i++){const t=+from+(+to-+from)*i/(N-1);const {px}=k.frame(t,v);const ox=FX-view.x-34,oy=GROUND-view.y-56;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=((oy+y)*640+ox+x)*4,p=(((i/cols|0)*H+y)*W*cols+(i%cols)*W+x)*4;for(let c=0;c<4;c++)o[p+c]=px[q+c]}}save(`${S}/seq-${v}-${from}.png`,o,W*cols,H*Math.ceil(N/cols),{scale:3})}
 if(mode==="small"){for(const [v,t,sc] of [["swing",3.4,3],["glow",3.5,6]]){const {px}=k.frame(t,v);const w=Math.ceil(1280/sc),h=Math.ceil(800/sc);save(`${S}/klein-${v}.png`,px,640,360,{scale:sc,crop:{x:Math.round(FX-view.x+10-w/2),y:Math.max(0,Math.round(GROUND-view.y-18-h/2)),w,h}})}}
 if(mode==="tiers"){const {A,put,draw,lights0,art}=k;const {Canvas}=await load("/src/art/stilprobe/pixels.ts");
  for(const [what,y] of [["werkbank"],["esse"]]){const s=k.base0.clone();const lights=[...lights0],gl=[];const w=what==="esse"?48:32;
   [1,2,3].forEach((t,i)=>{const x=66*16+(what==="esse"?2+i*59:16+i*52);
    if(what==="esse"){put(s,draw(70,90,-8,-88,c=>A.paintForge(c,{x:0,y:0},t,{breath:.5})),x,GROUND);const f=draw(70,60,-8,-59,c=>A.paintFire(c,{x:0,y:0},t,{heat:.7,phase:.2+i*.27}));gl.push({im:f.im,x:x+f.l,y:GROUND+f.t});lights.push({x:x+33,y:GROUND-22,r:80,power:.95,color:WARM})}
    else{put(s,draw(44,70,-6,-69,c=>A.paintBench(c,{x:0,y:0},t)),x,GROUND);const L=A.benchLampAt(t);if(L)lights.push({x:x+L.x+2,y:GROUND+L.y+5,r:62,power:1,color:LAMP})}});
   const fx=what==="esse"?66*16-22:66*16+2;s.stamp(art.drawPlayer("idle",{slot:0,local:true})[0],fx-24,GROUND-34);if(what==="werkbank")lights.push({x:66*16+34,y:GROUND-30,r:60,power:.55,color:LAMP});
   const px=s.render(lights,gl);save(`${S}/stufen-${what}.png`,px,640,360,{scale:6,crop:{x:66*16-view.x-72,y:GROUND-view.y-122,w:320,h:180}})}}
 if(mode==="clip"){const [v,out]=rest;const fps=20,n=Math.round(k.M.SECONDS*fps);const ff=spawn("ffmpeg",["-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgba","-s","1920x1080","-r",String(fps),"-i","-","-c:v","libx264","-crf","17","-preset","slow","-pix_fmt","yuv420p","-movflags","+faststart",out],{stdio:["pipe","inherit","inherit"]});
  const full={x:0,y:0,w:640,h:360},near=NEAR(view);
  for(let i=0;i<n;i++){const t=i/fps;const {px}=k.frame(t,v);let crop=full,scale=3;if(v==="glow"){const j=Math.min(3,Math.max(0,Math.floor((t-.5)/.1)+1));const end=Math.min(3,Math.max(0,Math.floor((t-(k.M.SECONDS-.35))/.1)+1));scale=3+j-end;const w=1920/scale,h=1080/scale,f=(scale-3)/3;crop={w,h,x:Math.round(near.x*f*(1)+ (near.x+near.w/2)*(0)),y:Math.round(near.y*f)};const cx=320+(near.x+160-320)*f,cy=180+(near.y+90-180)*f;crop.x=Math.round(Math.min(640-w,Math.max(0,cx-w/2)));crop.y=Math.round(Math.min(360-h,Math.max(0,cy-h/2)))}
   const {o}=save(null,px,640,360,{scale,crop});if(!ff.stdin.write(Buffer.from(o.buffer)))await new Promise(r=>ff.stdin.once("drain",r))}
  ff.stdin.end();await new Promise(r=>ff.on("close",r))}
 if(mode==="strip"){const [v,...ts]=rest;const W=150,H=84,n=ts.length,cols=3,sc=3;const o=new Uint8Array(W*cols*H*Math.ceil(n/cols)*4);ts.forEach((t,i)=>{const {px}=k.frame(+t,v);const ox=FX-view.x-50,oy=GROUND-view.y-72;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=((oy+y)*640+ox+x)*4,p=(((i/cols|0)*H+y)*W*cols+(i%cols)*W+x)*4;for(let c=0;c<4;c++)o[p+c]=px[q+c]}});save(`${S}/strip-${v}.png`,o,W*cols,H*Math.ceil(n/cols),{scale:sc})}
}
```

`cave.mjs`

```js
import {Stage,save} from "./stage.mjs";
export default async(load,[...tides])=>{const S=process.env.S;const C=await load("/src/art/entwurf/cave.ts"),{Canvas}=await load("/src/art/stilprobe/pixels.ts"),F=await load("/src/art/landscape/figure.ts"),{art}=await load("/src/art/index.ts");
 const W=640,H=360;const f=im=>{const o=new Float32Array(W*H*3);for(let i=0;i<W*H;i++)for(let c=0;c<3;c++)o[i*3+c]=im.data[i*4+c];return o};
 for(const t of tides){const p=C.paintCave(t);const s=new Stage(W,H,{x:0,y:0,width:W,height:H},f(p.dark.toImage()),f(p.lit.toImage()),(i,c,v)=>v*(t==="wet"?.5:.45)+[7,26,36][c]*.5);
  const LAMP=[255,210,140],gl=[],lights=[];const g=(w,h,l,tt,fn)=>{const c=new Canvas(w,h,l,tt);fn(c);return c.toImage()};
  const lantern=g(9,9,0,0,c=>c.sprite(0,0,["..kkk..",".k...k.",".kbbbk.","kgHHHgk","kgHHHgk","kaaaaak",".kbbbk."],{k:0x08131b,b:0xc49a6c,g:0xffd88c,H:0xfff3c8,a:0xffb347}));
  if(t==="wet"){const im=F.drawSwimmer("level",{slot:0,local:true})[2];const[x,y]=[322,152];s.stamp(im,x-32,y-32);gl.push({im:lantern,x:x-5,y:y+3});lights.push({x:x+4,y:y+4,r:200,power:1.25,color:LAMP});
   gl.push({im:g(W,H,0,0,c=>{for(let i=0;i<150;i++){const a=Math.sin(i*91.7)*43758.5,b=Math.sin(i*37.3)*24634.6;const X=(a-Math.floor(a))*W,Y=(b-Math.floor(b))*H;const d=Math.hypot(X-326,Y-154);c.wash(X,Y,d<120?0xffe9b8:0x82c9b5,d<120?.6:.22)}
    for(const [X,Y,r] of [[326,128,2],[330,118,1],[324,110,2],[328,98,1],[325,90,1]]){c.sprite(X-r,Y-r,r===2?[".ww.","w..w","w..w",".ww."]:["ww","ww"],{w:0xbfe8cb})}}),x:0,y:0});}
  else{const P=F.drawFigure("idle",{slot:0,local:true})[0];const fx=306,fy=176+16;s.stamp(P,fx-24,fy-34);gl.push({im:lantern,x:fx+2,y:fy-13});lights.push({x:fx+5,y:fy-10,r:200,power:1.25,color:LAMP});}
  save(`${S}/cave-${t}.png`,s.render(lights,gl),W,H)}}
```

Die Bilder: `smith.mjs still swing:3.4`, `near 3.5`, `small`, `tiers`, `clip glow <Datei>.mp4`, `panels glow:3.5:6` und `cave.mjs wet dry`.
