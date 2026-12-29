# M12: Quelltext der Entwurfsbilder

Kein Teil des Spiels. Hier liegt, womit die Bilder in diesem Ordner entstanden sind, damit Schrift, Porträt und Maße nach Daniels Entscheidung nicht neu erfunden werden müssen. Kommt M12 ins Spiel, wandert das Brauchbare nach `src/` und diese Datei verschwindet.

So entstehen die Bilder: Spiel mit `npm run dev` starten, die vier Teile in die Seite laden, das Fenster öffnen und `entwurf("craften")`, `entwurf("pause")` oder `entwurf("gespraech")` aufrufen.

## Pixelschrift

```js
// Eigene Pixelschrift: senkrecht zwei Punkte stark, waagrecht einer, wie Ziffern auf einer Messlatte.
// Zeilen 0–1 Punkte über Großbuchstaben, 2–9 Großbuchstaben, 4–9 Kleinbuchstaben, 10–11 Unterlänge.
const r=(s,n)=>Array(n).fill(s);
const CAPS={
A:["..###..",".##.##.",...r("##...##",2),"#######",...r("##...##",3)],B:["######.",...r("##...##",2),"######.",...r("##...##",3),"######."],
C:[".#####.","##...##",...r("##.....",4),"##...##",".#####."],D:["#####..","##..##.",...r("##...##",4),"##..##.","#####.."],
E:["######",...r("##....",2),"#####.",...r("##....",3),"######"],F:["######",...r("##....",2),"#####.",...r("##....",4)],
G:[".#####.","##...##","##.....","##.....","##..###","##...##","##...##",".######"],H:[...r("##...##",3),"#######",...r("##...##",4)],
I:["####",...r(".##.",6),"####"],J:["..####",...r("...##.",5),"##.##.",".###.."],K:["##...##","##..##.","##.##..","####...","####...","##.##..","##..##.","##...##"],
L:[...r("##....",7),"######"],M:["##....##","###..###","########","##.##.##",...r("##....##",4)],N:["##...##","###..##","####.##","#######","##.####","##..###","##...##","##...##"],
O:[".#####.",...r("##...##",6),".#####."],P:["######.",...r("##...##",3),"######.",...r("##.....",3)],Q:[".#####.",...r("##...##",5),"##..##.",".###.##"],
R:["######.",...r("##...##",3),"######.","##.##..","##..##.","##...##"],S:[".#####.","##...##","##.....",".#####.",".....##",".....##","##...##",".#####."],
T:["########",...r("...##...",7)],U:[...r("##...##",7),".#####."],V:[...r("##...##",5),".##.##.","..###..","...#..."],
W:[...r("##....##",3),...r("##.##.##",2),"########","###..###","##....##"],X:["##...##","##...##",".##.##.","..###..","..###..",".##.##.","##...##","##...##"],
Y:[...r("##..##",3),".####.",...r("..##..",4)],Z:["#######",".....##","....##.","...##..","..##...",".##....","##.....","#######"],
0:[".####.",...r("##..##",6),".####."],1:["..##",".###","####",...r("..##",5)],2:[".####.","##..##","....##","...##.","..##..",".##...","##....","######"],
3:[".####.","##..##","....##","..###.","....##","....##","##..##",".####."],4:["...##.","..###.",".####.","##.##.","######",...r("...##.",3)],
5:["######","##....","##....","#####.","....##","....##","##..##",".####."],6:[".####.","##..##","##....","#####.",...r("##..##",3),".####."],
7:["######","....##","....##","...##.","...##.",...r("..##..",3)],8:[".####.","##..##","##..##",".####.",...r("##..##",3),".####."],
9:[".####.",...r("##..##",3),".#####","....##","##..##",".####."],
b:["##....","##....","#####.",...r("##..##",4),"#####."],d:["....##","....##",".#####",...r("##..##",4),".#####"],f:["..###",".##..","####.",...r(".##..",5)],
h:["##....","##....","#####.",...r("##..##",5)],i:["##","..",...r("##",6)],j:["..##","....",...r("..##",7),"###."],k:["##....","##....","##..##","##.##.","####..","####..","##.##.","##..##"],
l:[...r("##.",7),".##"],t:[".##..",".##..","#####",...r(".##..",4),"..###"],"ß":[".####.","##..##","##.##.",...r("##..##",3),"##.##.","##...."],
":":["..","..","..","##","..","..","##",".."],"%":["##...##","##..##.","...##..","...##..","..##...","..##...",".##..##","##...##"],"/":["....##","....##","...##.","...##.","..##..","..##..",".##...",".##..."],
"×":[".....",".....",".....","##.##",".###.",".###.","##.##","....."],",":["...","...","...","...","...","...",".##",".##",".##","##."],".":["..","..","..","..","..","..","..","##"],"-":["....","....","....","....","####","....","....","...."],"?":[".####.","##..##","....##","...##.","..##..","..##..","......","..##.."]," ":r("...",8)};
const LOW={a:[".####.","....##",".#####","##..##","##..##",".#####"],c:[".####.","##..##","##....","##....","##..##",".####."],e:[".####.","##..##","######","##....","##..##",".####."],
g:[".#####",...r("##..##",4),".#####","....##",".####."],m:["#######.",...r("##.##.##",5)],n:["#####.",...r("##..##",5)],o:[".####.",...r("##..##",4),".####."],
p:["#####.",...r("##..##",4),"#####.","##....","##...."],q:[".#####",...r("##..##",4),".#####","....##","....##"],r:["##.##","###..",...r("##...",4)],s:[".#####","##....",".####.","....##","....##","#####."],
u:[...r("##..##",5),".#####"],v:[...r("##..##",4),".####.","..##.."],w:[...r("##.##.##",5),".######."],x:["##..##","##..##","..##..","..##..","##..##","##..##"],y:[...r("##..##",5),".#####","....##",".####."],z:["######","...##.","..##..",".##...","##....","######"]};
const UML={"ä":["a",1],"ö":["o",1],"ü":["u",1],"Ä":["A",0],"Ö":["O",0],"Ü":["U",0]};
function glyph(c){const u=UML[c];const b=u?u[0]:c;const low=LOW[b];const rows=low||CAPS[b];if(!rows)throw new Error('Zeichen fehlt: '+c);const top=low?4:2;const w=rows[0].length;const g=[];rows.forEach((row,y)=>[...row].forEach((v,x)=>v==='#'&&g.push([x,y+top])));
 if(u){const y=u[1]?2:0;for(const x of [0,1,w-2,w-1])g.push([x,y]);}return {w,g};}
/** Text als Bild. */
window.pixelText=(text,scale,color,cls='')=>{const gs=[...text].map(glyph);const w=gs.reduce((s,{w})=>s+w+1,-1);const c=document.createElement('canvas');c.width=w;c.height=12;const p=c.getContext('2d');p.fillStyle=color;let at=0;for(const {w,g} of gs){for(const [x,y] of g)p.fillRect(at+x,y,1,1);at+=w+1;}
 c.style.cssText=`width:${w*scale}px;height:${12*scale}px;image-rendering:pixelated;display:block`;c.className='pt '+cls;c.setAttribute('role','img');c.setAttribute('aria-label',text);return c;};
```

## Porträt von Veit

```js
// Veits Porträt, 56 × 56 Punkte. mood: ruhig, lacht, still
window.portrait=async(mood='ruhig',scale=3)=>{
 const {Canvas,pick,hash,clouds}=await import('/src/art/stilprobe/pixels.ts');
 const c=new Canvas(56,56,0,0);const set=(x,y,v)=>x>=0&&y>=0&&x<56&&y<56&&c.set(x,y,v);
 const BG=[0x0a1a24,0x0f2833,0x173844,0x2b4a4c,0x5a5a48,0x8a6d42],SKIN=[0x5e3a30,0x8f5b46,0xb97d5e,0xd9a27c,0xedc49e],HAIR=[0x55574f,0x807f75,0xaaa798,0xcfcab8,0xebe6d3],SUIT=[0x2c2823,0x4a4136,0x6b5d49,0x8a7a5e,0xb09f7c],BRASS=[0x4d3318,0x7d5226,0xa8682f,0xc98f45,0xe0b468];
 const el=(x,y,cx,cy,rx,ry)=>Math.hypot((x-cx)/rx,(y-cy)/ry);
 // Hintergrund: Höhle, links unten die Laterne
 for(let y=0;y<56;y++)for(let x=0;x<56;x++){const g=Math.max(0,1-Math.hypot(x-2,y-44)/46);set(x,y,pick(BG,0.1+g*g*0.95+(clouds(x/9,y/7,31)-0.5)*0.12,x,y,0.8));}
 // Schultern
 for(let y=39;y<56;y++)for(let x=0;x<56;x++){const half=11+Math.sqrt(Math.max(0,y-39))*4.6;const d=(x-27)/half;if(Math.abs(d)>1)continue;const fold=Math.sin(x*0.55+y*0.25)*0.07;set(x,y,pick(SUIT,0.62-d*0.28-(y-39)*0.012+fold-(Math.abs(d)>0.93?0.4:0),x,y,0.4));}
 // Messingkragen mit Schrauben
 for(let y=38;y<54;y++)for(let x=6;x<49;x++){const o=el(x,y,27.5,45,17,6.6);if(o>1)continue;const inn=el(x,y,28,43,12,4.4);if(inn<1&&y<46){set(x,y,0x1a1512);continue;}set(x,y,pick(BRASS,0.75-(x-27)*0.018-(y-41)*0.055-(o>0.92?0.35:0),x,y,0.35));}
 for(const [x,y] of [[14,47],[20,49],[27,50],[34,49],[41,47]]){set(x,y,BRASS[4]);set(x+1,y,BRASS[3]);set(x,y+1,BRASS[1]);set(x+1,y+1,BRASS[0]);}
 // Kopf, leicht nach rechts gedreht. Licht von links.
 const dy=mood==='still'?1:0;
 for(let y=5;y<40;y++)for(let x=12;x<46;x++){if(el(x,y-dy,28.5,23,11.6,15.5)>1)continue;const l=0.72-(x-24)*0.026-Math.max(0,y-26)*0.012-(el(x,y-dy,28.5,23,11.6,15.5)>0.93?0.2:0);set(x,y,pick(SKIN,l,x,y,0.35));}
 const S=(x,y,v)=>set(x,y+dy,v);
 // Ohr
 for(const [x,y,v] of [[16,22,2],[17,21,3],[16,23,3],[16,24,3],[16,25,2],[17,22,4],[17,23,1],[17,24,2],[17,25,3],[17,26,2]])S(x,y,SKIN[v]);
 // Haar: oben dünn, an den Seiten zu lang
 for(let y=3;y<30;y++)for(let x=11;x<44;x++){const o=el(x,y,28,22,13.4,17.6),inner=el(x,y,29.8,24.5,11.2,14.2);const top=y<13&&o<1&&inner>1;const side=x<20&&y>=11&&y<27&&o<1.06&&x+(y%3===0?1:0)<(y<20?19:16);if(!(top||side)||hash(x>>1,y>>1,77)<0.04)continue;const strand=Math.sin(x*1.1-y*0.5)*0.13;S(x,y,pick(HAIR,0.78-(x-20)*0.022+strand-(o>0.95?0.25:0),x,y,0.35));}
 // Stirnfalten, Augen
 for(let x=25;x<36;x++){if(x%5)S(x,14,SKIN[2]);if(x%4&&x>26)S(x,16,SKIN[2]);}
 const brow=mood==='lacht'?-1:mood==='still'?1:0;
 for(const [a,b,t] of [[23,30,0],[34,39,1]])for(let x=a;x<=b;x++){const yy=18+brow+(mood==='still'?(t?(x-a>2?1:0):(x-a<3?1:0)):(t?(x-a>3?1:0):(x-a<2?1:0)));S(x,yy,HAIR[x%3?4:3]);S(x,yy+1,HAIR[x%2?2:3]);}
 for(const [a,b] of [[25,30],[35,38]]){if(mood==='lacht'){for(let x=a;x<=b;x++)S(x,x===a||x===b?23:22,0x3a221c);S(a-1,24,SKIN[1]);}
  else{for(let x=a;x<=b;x++){S(x,21,0x3a221c);S(x,22,0xe9e3d0);S(x,23,mood==='still'?SKIN[2]:SKIN[1]);}const px=mood==='still'?a+1:b-2;S(px,22,0x1c3038);S(px+1,22,0x1c3038);if(mood==='still')for(let x=a;x<=b;x++)S(x,21,SKIN[2]),S(x,22,x===px||x===px+1?0x1c3038:0x9a8f80);}
  for(let x=a+1;x<b;x++)S(x,25,SKIN[2]);}
 for(const [x,y] of [[22,22],[21,21],[22,24],[21,25]])S(x,y,SKIN[2]);
 // Nase
 for(const [x,y,v] of [[32,21,3],[32,22,4],[32,23,4],[33,23,3],[32,24,4],[33,24,4],[34,24,2],[32,25,4],[33,25,4],[34,25,3],[35,25,1],[31,26,3],[32,26,4],[33,26,4],[34,26,3],[35,26,2],[36,26,1],[31,27,2],[32,27,3],[33,27,3],[34,27,3],[35,27,2],[36,27,1],[32,28,1],[33,28,1],[34,28,1],[35,28,1]])S(x,y,SKIN[v]);
 // Wange
 for(const [x,y] of [[24,27],[25,27],[26,27],[25,28]])S(x,y,0xc9826a);
 // Bart
 for(let y=26;y<49;y++)for(let x=15;x<44;x++){const o=el(x,y,29,36,12.2,11);const cheek=x<20&&y<33?x<18+(y-26)*0.4:y>=30-(x<23?(23-x)*0.7:0);if(o>1||!cheek||hash(x,y>>1,91)<(o>0.9?0.3:0))continue;const strand=Math.sin(x*1.25+Math.sin(y*0.45)*1.4)*0.17;S(x,y,pick(HAIR,0.8-(x-22)*0.022-(y-30)*0.012+strand-(o>0.9?0.22:0),x,y,0.3));}
 // Schnurrbart und Mund
 for(let x=24;x<=41;x++){const m=Math.abs(x-33.5);const y0=29+(m>5?1:0)+(m>7?1:0);for(let y=y0;y<y0+3;y++)S(x,y,HAIR[y===y0?4:(x+y)%3?3:2]);}
 if(mood==='lacht'){for(let x=28;x<=38;x++){S(x,33,x>28&&x<38?0xe9e3d0:0x3a221c);S(x,34,0x5a2c26);if(x>29&&x<37)S(x,35,0x8a463a);}}
 else if(mood==='still'){for(let x=30;x<=36;x++)S(x,34,0x4a2e28);}
 else{for(let x=29;x<=37;x++)S(x,33,0x4a2e28);S(38,32,0x4a2e28);S(31,34,HAIR[1]);S(33,34,SKIN[2]);S(34,34,SKIN[2]);S(35,34,SKIN[2]);}
 const im=c.toImage();const s=document.createElement('canvas');s.width=56;s.height=56;s.getContext('2d').putImageData(new ImageData(im.data,56,56),0,0);s.style.cssText=`width:${56*scale}px;height:${56*scale}px;image-rendering:pixelated;display:block`;return s;};
```

## Die drei Fenster

```js
window.entwurf=async(was)=>{
 const {drawItem}=await import('/src/art/icons.ts');const {pixelArt,el}=await import('/src/ui/dom.ts');
 const game=session,content=game.content,texts=(await import('/content/texte/oberflaeche.json')).default;
 const IV='#f3ead4',DIM='#b9bfae',AM='#ffb347',BR='#cbb287';const T=(t,s=2,c=IV)=>pixelText(t,s,c);
 const D=(css,...k)=>{const d=el('div');d.style.cssText=css;d.append(...k);return d;};const C=(cls,css,...k)=>{const d=D(css,...k);d.className=cls;return d;};
 const item=id=>content.items.find(i=>i.id===id),name=id=>content.texts.items[id].name,desc=id=>content.texts.items[id].description;
 const icon=(id,s)=>pixelArt(drawItem(item(id)),s);const inv=game.state.players[0].inventory.counts;const have=id=>inv[id]??0;
 const ui=document.getElementById('ui');
 // Pegel in Pixelschrift auf dunkler Fläche
 const rd=document.querySelector('#ui .reading');if(rd){const t=[...rd.children].map(n=>n.textContent);rd.replaceChildren(T(t[0],2,DIM),T(t[1].replace(/\u00a0/g,' '),3),...(t[2]?[T(t[2],2,DIM)]:[]));}
 if(was==='craften'){
  const chosen='air-pouch';const ready=r=>r.cost.every(c=>have(c.item)>=c.count);
  const row=r=>{const id=r.result.item,on=r.id===chosen,ok=ready(r);const lack=r.cost.filter(c=>have(c.item)<c.count).length;
   return C(on?'e-frame':'',`display:flex;align-items:center;gap:16px;height:66px;padding:0 14px;${on?'background:#1c4050;box-shadow:0 -3px 0 #f3ead4,0 3px 0 #f3ead4,-3px 0 0 #f3ead4,3px 0 0 #f3ead4;':''}`,D('width:48px;height:48px;flex:none;'+(ok?'':'opacity:.6'),icon(id,4)),T(name(id),2,ok||on?IV:DIM),...(r.result.count>1?[D('margin-left:auto',T('×'+r.result.count,2,DIM))]:[]));};
  const group=(t,rs)=>[D('margin:0 0 9px;padding:0 14px',T(t,2,BR)),...rs.map(row)];
  const ok=content.recipes.filter(ready),no=content.recipes.filter(r=>!ready(r));const r=content.recipes.find(x=>x.id===chosen),id=r.result.item;
  const list=D('width:270px;display:flex;flex-direction:column;gap:6px',...group('Geht jetzt',ok),D('height:12px'),...group('Fehlt noch etwas',no));
  const costs=r.cost.map(c=>{const h=have(c.item),miss=Math.max(0,c.count-h);return D('display:grid;grid-template-columns:48px 1fr auto;gap:18px;align-items:center;height:72px',icon(c.item,4),D('display:grid;gap:8px',T(name(c.item),2),D('display:flex;gap:6px',...Array.from({length:c.count},(_,i)=>C('e-pip'+(i<h?' on':''),'')))),D('display:grid;justify-items:end;gap:6px',T(`${h}/${c.count}`,3,miss?DIM:IV),miss?T(`${miss} fehlt`,2,IV):D('height:0')));});
  const detail=D('flex:1;display:flex;flex-direction:column;min-width:0',
   D('display:flex;gap:27px;align-items:center',C('e-frame','width:156px;height:156px;display:grid;place-items:center;flex:none',icon(id,11)),D('display:grid;gap:12px',T(name(id),3),D('font-size:18px;line-height:1.4;max-width:230px',desc(id)))),
   D('height:24px'),...costs,D('height:18px'),C('e-btn off','',el('kbd','','E'),T('Craften',2,DIM)),D('margin-top:14px;text-align:center;font-size:16px;color:#b9bfae',r.station==='harbor'?'Geht nur im Haus.':'Geht überall.'));
  const carried=D('display:flex;gap:21px',...content.items.filter(i=>have(i.id)>0).map(i=>D('display:flex;align-items:center;gap:9px',icon(i.id,3),T(String(have(i.id)),2))));
  const p=C('e-panel','right:24px;top:96px;width:816px;padding:24px 30px 24px 48px',C('e-ticks',''),
   D('display:flex;align-items:center;gap:30px;margin-bottom:15px',T('Craften',4),D('margin-left:auto;display:flex;align-items:center;gap:10px;font-size:16px',el('kbd','','C'),'Schließen')),C('e-rule','margin-bottom:24px'),
   D('display:flex;gap:39px',list,detail),C('e-rule','margin:24px 0 18px'),D('display:flex;align-items:center;gap:27px',T('Dabei',2,BR),carried));
  ui.append(p);
 }
 if(was==='pause'){
  const q=(await import('/content/texte/quests.json')).default.quests;const nav=['Weiterspielen','Aufgabe','Einstellungen','Steuerung','Spielstand'];
  const left=D('width:324px;display:flex;flex-direction:column;gap:12px',...nav.map((n,i)=>i===0?C('e-btn','justify-content:flex-start;margin-bottom:15px',el('kbd','','Esc'),T(n,2)):C(i===1?'e-frame':'',`height:60px;display:flex;align-items:center;padding:0 24px;${i===1?'background:#1c4050;box-shadow:0 -3px 0 #f3ead4,0 3px 0 #f3ead4,-3px 0 0 #f3ead4,3px 0 0 #f3ead4;':''}`,T(n,2,i===1?IV:DIM))));
  const card=(t,s,on)=>C('e-frame',`padding:21px 24px;display:grid;gap:12px;${on?'box-shadow:-6px 0 0 #ffb347,0 -3px 0 var(--brass-dim),0 3px 0 var(--brass-dim),3px 0 0 var(--brass-dim)':''}`,D('display:flex;align-items:center',T(t,2,IV),...(on?[D('margin-left:auto',T('Kompass',2,AM))]:[])),D('font-size:19px;line-height:1.45;max-width:600px',s));
  const right=D('flex:1;display:flex;flex-direction:column;gap:21px',T('Aufgabe',3),card('Die Schleuse reparieren',q['riffschleuse-reparieren'].steps.reparieren,true),card('Herr Direktor',q['herr-direktor'].steps['pegel-abwarten'],false),D('font-size:17px;color:#b9bfae;margin-top:3px','Kompass ausschalten'));
  right.lastChild.style.textDecoration='underline';right.lastChild.style.textUnderlineOffset='5px';
  const p=C('e-panel','left:50%;top:50%;width:1128px;margin-left:-564px;transform:translateY(-50%);padding:36px 42px 42px 60px',C('e-ticks',''),T('Kurz auftauchen',5),D('font-size:20px;margin:9px 0 18px;color:#b9bfae',texts.pause.solo),C('e-rule','margin-bottom:36px'),D('display:flex;gap:48px;min-height:432px',left,right));
  document.querySelector('.pause').append(p);
 }
 if(was==='gespraech'){
  const ds=(await import('/content/texte/dialoge.json')).default;const all=ds.dialogs??ds;const n=all.find(d=>d.id==='veit-gefunden').nodes.find(n=>n.id==='frage');
  const face=await portrait('ruhig',4);const cs=n.choices.filter(c=>!c.when);
  const p=C('e-panel','left:50%;bottom:48px;width:1176px;margin-left:-588px;padding:24px 30px 27px 24px;display:flex;gap:33px',C('e-frame','width:224px;height:224px;flex:none',face),
   D('flex:1;display:flex;flex-direction:column',T('Veit',3,AM),D('font-size:25px;line-height:1.45;margin:12px 0 auto',...n.lines.map(l=>D('',l))),
   D('display:grid;grid-template-columns:1fr 1fr;gap:15px 18px;font-size:20px',...cs.map((c,i)=>C('e-frame',`height:54px;display:flex;align-items:center;gap:14px;padding:0 15px;${i===0?'background:#1c4050;box-shadow:0 -3px 0 #f3ead4,0 3px 0 #f3ead4,-3px 0 0 #f3ead4,3px 0 0 #f3ead4;':''}`,el('kbd','',String(i+1)),c.text)))));
  document.querySelector('.dialog').append(p);
 }
};
```

## Aussehen

```css
#ui .side.desk,#ui .pause .menu,#ui .dialog-box{visibility:hidden!important}
#ui{--brass-line:#a2814c;--brass-dim:#5f5138;--ivory:#f3ead4;--deep:#0a1c28;--deep2:#122c39}
.pt{flex:none}
.e-panel{position:absolute;background:var(--deep);color:var(--ivory);box-shadow:0 -3px 0 var(--brass-line),0 3px 0 var(--brass-line),-3px 0 0 var(--brass-line),3px 0 0 var(--brass-line),0 -6px 0 var(--deep),0 6px 0 var(--deep),-6px 0 0 var(--deep),6px 0 0 var(--deep);pointer-events:auto;font-size:18px;line-height:1.4}
/* Striche wie am Pegelmesser */
.e-ticks{position:absolute;left:0;top:18px;bottom:18px;width:18px;background:repeating-linear-gradient(to bottom,var(--brass-line) 0 3px,transparent 3px 60px) 0 0/18px 100% no-repeat,repeating-linear-gradient(to bottom,var(--brass-dim) 0 3px,transparent 3px 12px) 0 0/9px 100% no-repeat}
.e-rule{height:9px;background:repeating-linear-gradient(to right,var(--brass-line) 0 3px,transparent 3px 60px) 0 100%/100% 9px no-repeat,repeating-linear-gradient(to right,var(--brass-dim) 0 3px,transparent 3px 12px) 0 100%/100% 3px no-repeat}
.e-panel *{box-sizing:border-box}
.dim{color:#b9bfae}
.e-btn{display:flex;align-items:center;justify-content:center;gap:14px;height:60px;padding:0 24px;background:#5a3c17;box-shadow:0 -3px 0 #ffb347,0 3px 0 #ffb347,-3px 0 0 #ffb347,3px 0 0 #ffb347}
.e-btn.off{background:var(--deep2);box-shadow:0 -3px 0 #44575c,0 3px 0 #44575c,-3px 0 0 #44575c,3px 0 0 #44575c}
.e-panel kbd{font-size:15px;font-weight:700;padding:1px 8px;line-height:22px}
.e-pip{width:15px;height:15px;box-shadow:inset 0 0 0 3px var(--ivory)}.e-pip.on{background:var(--ivory)}.e-pip:not(.on){box-shadow:inset 0 0 0 3px #7d8b8b}
.e-frame{background:var(--deep2);box-shadow:0 -3px 0 var(--brass-dim),0 3px 0 var(--brass-dim),-3px 0 0 var(--brass-dim),3px 0 0 var(--brass-dim)}
/* Anzeige am Rand: gleiche dunkle Fläche */
#ui .reading{background:var(--deep);padding:9px 14px 9px 12px;text-shadow:none;box-shadow:0 0 0 3px var(--brass-dim);margin:3px 0 0 4px;gap:4px}
#ui .framed,#ui .square{--frame:var(--brass-line)!important}
#ui .slot{--frame:var(--brass-dim)}
#ui.side-open .materials{display:none!important}
```
