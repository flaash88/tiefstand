# Nachbesserung zum Entwurf M39

Drei Punkte nach Daniels Wahl („Nach der Glut“): das Werkstück, die Esse in Stufe 1 und die Adern in den Kalkhöhlen. Alle Bilder sind montiert, im Spiel ist noch nichts davon.

| Bild | Zeigt |
|---|---|
| `schmieden.mp4` | Das Schmieden eines Hakens in 1920 × 1080, 20 Bilder in der Sekunde, ohne Ton. `schmieden-clip.webp` ist dasselbe in klein und spielt von selbst ab |
| `schmieden-bildfolge.webp` | Acht Augenblicke daraus |
| `schmieden-im-bild.webp` | Mitten in der Arbeit, ganzer Bildschirm |
| `werkstuecke.webp` | Die fünf Stücke aus Runde 1, Schlag für Schlag, stark vergrößert |
| `esse-stufen.webp` | Die Esse in Stufe 1 bis 3. Neu ist nur Stufe 1 |
| `kalkhoehlen-nass.webp`, `kalkhoehlen-trocken.webp` | Dieselbe Höhle mit den neuen Adern |

**Echt** sind Hafen, Himmel, Figur, Farben und Schrift. **Ausgedacht** sind wie beim ersten Entwurf Steg, Licht, Ablauf und die ganze Höhle. Die Form hängt am Anteil der Schläge, nicht an der Zahl fünf. Sie passt darum zu jedem `blowsNeeded` aus dem Kern.

## Quelltext der Bilder

`run.mjs`, `png.mjs`, `stage.mjs` und `cave.mjs` sind unverändert und stehen in `../m39-schmieden/ENTWURF.md`. Neu sind diese beiden. Welches Stück geschmiedet wird, sagt die Umgebungsvariable `KIND`.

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
 const frame=(t,version,live=true)=>{const s=base.clone();const m=M.smithAt(t,process.env.KIND||"hook");const busy=m.phase==="heat";const ph=(t*1.1)%1;const breath=busy?.5+.5*Math.sin(t*5):.15;const heat=busy?.55+.45*Math.sin(t*5-1)**2:.38;
  put(s,draw(70,90,-8,-88,c=>A.paintForge(c,{x:0,y:0},tier,{breath})),FX,GROUND);
  if(live){const b=draw(20,14,10,-12,c=>M.paintQuenchBucket(c,M.BUCKET_AT));put(s,b,FX,GROUND)}
  const gl=[];const fire=draw(70,60,-8,-59,c=>A.paintFire(c,{x:0,y:0},tier,{heat,phase:ph}));gl.push({im:fire.im,x:FX+fire.l,y:GROUND+fire.t});
  const lights=[...lights0,{x:FX+33,y:GROUND-22,r:92+heat*26+Math.sin(t*23)*3,power:.75+heat*.35,color:WARM}];
  const L=A.benchLampAt(bench);if(L)lights.push({x:BX+L.x,y:GROUND+L.y+6,r:60,power:.9,color:LAMP});
  if(live){const f=M.drawSmith(m);s.stamp(f.figure,FX+f.feet-68,GROUND-72);const p=M.pieceAt(m);
   lights.push({x:FX+p.x,y:GROUND+p.y,r:24+m.heat*26,power:m.heat*.8,color:WARM});if(m.since&&m.since.good&&m.since.seconds<.25)lights.push({x:FX+p.x,y:GROUND-14,r:m.since.last?150:100,power:(1-m.since.seconds*4)*.9,color:LAMP});
   const h=draw(150,120,-60,-110,c=>M.paintHeat(c,{x:0,y:0},m));gl.push({im:h.im,x:FX+h.l,y:GROUND+h.t});if(tier===1){const q=draw(70,60,-8,-59,c=>A.paintFrontCoals(c,{x:0,y:0},{heat,phase:ph}));gl.push({im:q.im,x:FX+q.l,y:GROUND+q.t})}}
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

`folge.cjs`, braucht einen laufenden Entwicklungsserver auf Port 5173

```js
const {chromium}=require('playwright');const fs=require('fs');const S=process.env.S;
const T={swing:['swing','Fassung 1: Im Takt. Die Kamera bleibt, wo sie ist.',['1  Das Blech liegt in der Glut.','2  Die Figur holt von selbst aus.','3  Der Hammer leuchtet: zuschlagen.','4  Sitzt. Das Blech wird flacher.','5  Zu spät: dumpf, kaum Funken.','6  Zu kalt: noch einmal ins Feuer.','7  Der letzte Schlag.','8  Vier von fünf saßen: eigenes Zeichen.']],
glow:['glow','Schmieden, „Nach der Glut“: Aus einem Stab wird ein Haken.',['1  So fängt es an. Dann rückt das Bild heran.','2  Eine helle Stelle wandert durchs Eisen.','3  Sie liegt unter dem Hammer: zuschlagen.','4  Sitzt. Die Spitze biegt sich auf.','5  Zu spät: dumpf, kaum Funken.','6  Zu kalt: noch einmal ins Feuer.','7  Der letzte Schlag.','8  Fertig, mit eigenem Zeichen.']]};
const TM={swing:[1.35,3,3.4,3.77,5.42,7.5,12.92,15.8],glow:[0.3,2.95,3.5,3.77,5.42,7.5,12.92,15.8]};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1970,height:1010}});await p.goto('http://localhost:5173/src/art/stilprobe/index.html');
for(const v of ['glow']){const [,title,caps]=T[v];const im=TM[v].map(t=>'data:image/png;base64,'+fs.readFileSync(`${S}/pn-${v}-${t}.png`).toString('base64'));
await p.evaluate(async([title,caps,im])=>{const L=await import('/src/ui/lettering.ts');L.mountLettering(document.documentElement,new AbortController().signal);await document.fonts.load('22px Pegel');await document.fonts.ready;
document.body.innerHTML=`<style>body{margin:0;background:#0d1b26;color:#f0e7c2;font-family:Pegel;width:1970px}h1{font-weight:400;font-size:33px;margin:0;padding:22px 20px 14px}.g{display:grid;grid-template-columns:repeat(4,480px);gap:10px 7px;padding:0 14px}img{width:480px;height:402px;display:block}p{margin:0;font-size:21px;padding:10px 2px 8px;white-space:nowrap}</style><h1>${title}</h1><div class=g>${im.map((s,i)=>`<div><img src="${s}"><p>${caps[i]}</p></div>`).join('')}</div>`;await Promise.all([...document.images].map(i=>i.decode()))},[title,caps,im]);
await p.screenshot({path:`${S}/folge-${v}.png`})}
await p.setViewportSize({width:1920,height:1080});
await p.evaluate(async()=>{const P=await import('/src/art/entwurf/workpiece.ts'),{Canvas}=await import('/src/art/stilprobe/pixels.ts');
const names={fitting:'Beschlag',hook:'Haken',hammer:'Hammerkopf',harpoon:'Harpunenspitze',pickaxe:'Spitzhacke'};const heads=['Stab','1. Schlag','2.','3.','4.','5.','kalt, eigenes Zeichen'];
document.body.innerHTML='<style>body{margin:0;background:#0d1b26;color:#f0e7c2;font-family:Pegel;width:1920px;height:1080px}h1{font-weight:400;font-size:33px;margin:0;padding:24px 30px 20px}.g{display:grid;grid-template-columns:230px repeat(7,232px);padding:0 30px;align-items:center}.h{font-size:21px;text-align:center;padding-bottom:10px}.n{font-size:25px}canvas{width:232px;height:176px;image-rendering:pixelated}</style><h1>Jeder Schlag formt weiter. Man sieht früh, was es wird.</h1><div class=g></div>';
const g=document.querySelector('.g');const add=(c,t)=>{const d=document.createElement('div');d.className=c;d.textContent=t;g.append(d)};add('h','');heads.forEach(h=>add('h',h));
for(const kind of P.PIECE_KINDS){add('n',names[kind]);for(let i=0;i<7;i++){const c=new Canvas(29,22,-14,-15);P.paintPiece(c,{x:0,y:0},{kind,progress:Math.min(1,i/5),heat:i>5?0:.95-i*.09,isMarked:i>5});const im=c.toImage();const el=document.createElement('canvas');el.width=29;el.height=22;el.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.data),29,22),0,0);g.append(el)}}});
await p.screenshot({path:`${S}/werkstuecke.png`});
await b.close()})()
```
