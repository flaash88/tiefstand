# M18: Quelltext der Entwurfsbilder

Kein Teil des Spiels. Hier liegt, womit die Bilder in diesem Ordner entstanden sind. Kommt die Tasche ins Spiel, wandert das Brauchbare nach `src/ui/` und diese Datei verschwindet.

So entstehen die Bilder: Spiel mit `npm run dev` starten, ein paar Dinge in die Tasche legen, C drücken, Skript und Stil in die Seite laden und `tasche("ansehen")` oder `tasche("ziehen")` aufrufen. Gegenstände, Texte und Rezepte kommen aus dem laufenden Spiel.

## Skript

```js
// Zeichnet den Entwurf in das laufende Spiel. Kein Teil des Spiels. `was`: "ansehen" oder "ziehen"
window.tasche=async(was)=>{
 const {drawItem}=await import('/src/art/icons.ts');const {el,pixelArt}=await import('/src/ui/dom.ts');const {drawSign,drawPlace}=await import('/src/ui/signs.ts');const {groupOf}=await import('/src/ui/recipes.ts');
 const {content}=session,inv=session.state.players[0].inventory.counts,have=id=>inv[id]??0;
 const item=id=>content.items.find(i=>i.id===id),name=id=>content.texts.items[id].name,desc=id=>content.texts.items[id].description;
 const art=(img,cls)=>{const c=pixelArt(img,1,cls);c.style.width=`calc(${img.width} * var(--dot))`;c.style.height=`calc(${img.height} * var(--dot))`;return c;};
 const icon=(id,cls='picture')=>art(drawItem(item(id)),cls);const DULL=[203,178,135];const B=(c,...k)=>{const b=el('div',c,...k);return b;};
 const drag=was==='ziehen',chosen=drag?'plank-platform':'driftwood';const slots=[['pickaxe'],['melee',1],['ranged',1],['ladder'],drag?['ziel']:['plank-platform'],['reef-block'],[],[],[]];
 const at=id=>slots.findIndex(([s,empty])=>s===id&&!empty)+1;
 const desk=document.querySelector('.desk');desk.classList.add('t-desk');
 desk.querySelector('.title').replaceWith(el('div','t-tabs',B('t-tab on','Tasche'),B('t-tab',el('kbd','','R'),'Craften')));desk.querySelector('.finder input').placeholder='Suchen';
 const groups={tool:'Werkzeug',diving:'Luft und Tauchen',building:'Bauteile',material:'Material'};
 const of=id=>{const i=item(id);if(i.kind==='material'&&id!=='sluice-bracket')return 'material';const r=content.recipes.find(r=>r.result.item===id);return r?groupOf(content,r):'building';};
 const cell=id=>{const n=B('t-cell'+(id===chosen?' on':'')+(drag&&id===chosen?' away':''),icon(id));if(!['tool'].includes(item(id).kind))n.append(el('span','count',String(have(id))));if(at(id))n.append(el('kbd','',String(at(id))));return n;};
 const list=el('div','list t-list',...Object.entries(groups).flatMap(([g,t])=>{const ids=content.items.map(i=>i.id).filter(id=>have(id)&&of(id)===g);const sign=g==='material'?drawSign('needing',DULL):drawSign(g,DULL);return ids.length?[el('h2','',art(sign,'sign'),t),el('div','t-grid',...ids.map(cell))]:[]}));
 const uses=content.recipes.filter(r=>r.cost.some(c=>c.item===chosen));const isPart=item(chosen).kind==='placeable';
 const detail=el('div','detail t-detail',el('div','about',el('div','portrait',icon(chosen)),el('div','',el('strong','name',name(chosen)),el('p','',desc(chosen)),el('p','t-have',`${have(chosen)} in der Tasche`))),
  ...(isPart?[el('div','act',el('div','make ready',el('kbd','','E'),'In die Hand')),el('div','t-way',el('span','t-keys',...[4,5,6,7,8,9].map(n=>el('kbd','',String(n)))),el('span','','legt es auf diesen Platz'))]:[]),
  ...(uses.length?[el('h2','t-for','Dafür brauchst du es'),el('div','t-uses',...uses.map(r=>el('div','t-use',icon(r.result.item),el('strong','',name(r.result.item)),el('b','',String(r.cost.find(c=>c.item===chosen).count)))))]:[]));
 desk.querySelector('.workspace').replaceChildren(list,detail);desk.querySelector('footer').remove();[...desk.querySelectorAll('.scale-line')].at(-1).remove();
 const bar=document.querySelector('.hotbar'),[left,right]=[bar.querySelector('.plate-left'),bar.querySelector('.plate-right')];
 const slot=([id,empty],i)=>{const s=el('div','slot'+(id&&!empty&&id!=='ziel'?'':' none')+(drag?(i<3?' t-no':' t-yes'):'')+(id==='ziel'?' t-target':''),el('kbd','',String(i+1)));if(id&&id!=='ziel'){const p=el('span','picture');p.append(empty?pixelArt(drawPlace(id),3):pixelArt(drawItem(item(id)),3));s.append(p);if(!empty&&i>2)s.append(el('span','count',String(have(id))));}return s;};
 bar.replaceChildren(left,el('div','gear',...slots.slice(0,3).map(slot)),el('div','parts-in-reach',...slots.slice(3).map((s,i)=>slot(s,i+3))),right);

 const cursorArt=(()=>{const rows=['oo..........','oxo.........','oxxo........','oxxxo.......','oxxxxo......','oxxxxxo.....','oxxxxxxo....','oxxxxxxxo...','oxxxxooooo..','oxxoxo......','oxo.oxo.....','oo..oxo.....','.....oo.....'];const d=new Uint8ClampedArray(12*13*4);rows.forEach((r,y)=>[...r].forEach((s,x)=>d.set(s==='o'?[11,30,42,255]:s==='x'?[243,234,212,255]:[0,0,0,0],(y*12+x)*4)));return {width:12,height:13,data:d};})();
 if(drag){const g=el('div','t-ghost',pixelArt(drawItem(item(chosen)),4));document.getElementById('ui').append(g);const r=bar.querySelector('.t-target').getBoundingClientRect();const c=pixelArt(cursorArt,2);c.style.cssText='position:absolute;left:34px;top:34px';g.append(c);g.style.left=r.left+r.width/2-24+'px';g.style.top=r.top+r.height/2-28+'px';}
};
```

## Stil

```css
.t-desk .workspace { grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); }
.t-tabs { display: flex; gap: 22px; align-items: baseline; }
.t-tab { font: 400 var(--t3)/1 var(--pixel); color: var(--salt-dim); padding-bottom: 8px; border-bottom: 3px solid transparent; }
.t-tab.on { color: var(--salt); border-color: var(--brass); }
.t-grid { display: grid; grid-template-columns: repeat(auto-fill, var(--cell, 78px)); gap: 9px; padding: 0 3px 3px; }
.t-cell { --frame: var(--line-dim); --dot: 4px; position: relative; height: var(--cell, 78px); display: grid; place-items: center; background: var(--panel); box-shadow: var(--edge); }
.t-cell .count { position: absolute; right: 3px; bottom: 1px; font: 400 var(--t2)/1 var(--pixel); background: var(--panel); padding: 0 1px 0 4px; }
.t-cell kbd { position: absolute; left: -4px; top: -6px; }
#ui .t-cell.on { --frame: var(--salt); background: var(--picked); box-shadow: var(--edge); }
.t-cell.away .picture { opacity: .35; }
.t-detail .about p.t-have { color: var(--salt-dim) !important; }
.t-detail .act { margin-top: 22px; }
.t-detail .make { display: grid; align-items: center; padding: 0 12px; box-shadow: var(--edge); }
.t-way { display: flex; align-items: center; justify-content: center; gap: 12px; color: var(--salt-dim); margin-top: 6px; }
.t-keys { display: flex; gap: 4px; } .t-keys kbd { font-size: 13px; }
#ui .t-for { margin: 26px 0 8px; }
.t-use { display: grid; grid-template-columns: 48px 1fr auto; gap: 18px; align-items: center; min-height: 60px; --dot: 4px; }
.t-use strong, .t-use b { font: 400 var(--t2)/1 var(--pixel); }
.t-use b::before { content: "× "; color: var(--salt-dim); }
#ui .slot.none { background: rgb(11 30 42 / .92); }
#ui .slot.t-yes { --frame: var(--salt-dim); }
#ui .slot.t-no { background: var(--ink); } .slot.t-no > * { opacity: .35; }
#ui .slot.t-target { --frame: var(--salt); background: var(--picked); }
.t-ghost { position: absolute; z-index: 9; filter: drop-shadow(0 6px 0 rgb(0 0 0 / .35)); }
@media (max-width: 1500px) { .t-desk { --cell: 58px; } .t-cell { --dot: 3px; } .t-tab { font-size: var(--t2); } .t-tabs { gap: 14px; } .t-use { grid-template-columns: 36px 1fr auto; --dot: 3px; min-height: 44px; } #ui .t-for { margin-top: 14px; } .t-detail .act { margin-top: 12px; } }
.t-tab kbd { font-size: 13px; vertical-align: middle; margin-right: 8px; }
@media (max-width: 1500px) { #ui .t-list h2 { margin-top: 10px; margin-bottom: 4px; } .t-tab kbd { font-size: 11px; margin-right: 6px; } .t-desk .finder { min-width: 0; } }
```
