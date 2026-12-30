# Entwurf für die Karte (M15)

Die Bilder in diesem Ordner sind über das laufende Spiel gezeichnet, aus den echten Feldern von `content/karten/riff.json`. Im Spiel selbst ist noch nichts davon.

| Bild | Zeigt |
|---|---|
| `anfang.webp` | Erster Tag, wenig gesehen, die Aufgabe ist umkreist |
| `spaeter.webp` | Vierter Tag, das Meer ist gesunken, eigene Zeichen, Rastplatz, Bündel |
| `zeichen.webp` | Ein Zeichen setzen und benennen |
| `spaeter-1366.webp` | Dasselbe in 1366 × 768 |

Was gesehen ist, sind Kreise entlang eines ausgedachten Weges. Tag, Uhrzeit und Zeichen sind ebenfalls ausgedacht.

## Quelltext der Bilder

Läuft in der Seite und wird mit `karte({ rows, seen, surface, old, area, signs, you, bundle, camp, day, time, level, tasks, zoom, center })` aufgerufen.

```js
// Läuft in der Seite. Zeichnet die Karte aus den echten Feldern und legt das Fenster über das laufende Spiel.
window.karte = ({ rows, seen, surface, old, area, signs, you, bundle, camp, day, time, level, tasks, zoom = 6, center, dot = 2, setting, hover }) => {
  const root = document.querySelector('#ui');
  for (const e of root.children) e.style.visibility = 'hidden';
  const big = innerWidth >= 1700, side = big ? 330 : 262, m = big ? 36 : 20;
  const pw = innerWidth - side - 3 * m, ph = innerHeight - 2 * m - (big ? 46 : 38);
  const W = Math.floor(pw / dot), H = Math.floor(ph / dot), S = zoom;
  const ox = Math.round(W / 2 - center[0] * S), oy = Math.round(H / 2 - center[1] * S);
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y, s) => { x /= s; y /= s; const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; };
  const cell = (x, y) => (rows[y] ?? '')[x] ?? (y < 9 ? '.' : '#');
  const solidAt = (x, y) => /[#KBC]/.test(cell(x, y)) ? 1 : 0;
  // Weiche Kante statt Kästchen, dazu eine zittrige Hand.
  const solid = (px, py) => { const x = (px - ox + (noise(px, py, 9) - .5) * 4) / S - .5, y = (py - oy + (noise(px + 99, py, 9) - .5) * 3) / S - .5, a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b; return (solidAt(a, b) * (1 - f) + solidAt(a + 1, b) * f) * (1 - g) + (solidAt(a, b + 1) * (1 - f) + solidAt(a + 1, b + 1) * f) * g > .5; };
  const known = (px, py) => { const x = (px - ox) / S, y = (py - oy) / S; let e = -9; for (const [a, b, r] of seen) { const d = 1 - Math.hypot((x - a), (y - b) * 1.25) / r; if (d > e) e = d; } return e + (noise(px, py, 14) - .5) * .3; };
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const img = g.createImageData(W, H);
  const PAPER = [236, 226, 200], INK = [31, 45, 54], SEA = [122, 171, 170], DEEP = [70, 128, 134], EARTH = [203, 184, 146];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const K = new Float32Array(W * H), R = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { K[y * W + x] = known(x, y); R[y * W + x] = K[y * W + x] > -.1 && solid(x, y) ? 1 : 0; }
  const rock = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : R[y * W + x];
  const depth = (x, y) => { for (let d = 1; d < 9; d++) if (!rock(x - d, y) || !rock(x + d, y) || !rock(x, y - d) || !rock(x, y + d)) return d; return 9; };
  const sy = Math.round(oy + surface * S);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = K[i]; let p = PAPER;
    // Papier: Fasern, dunklerer Rand, zwei Falze
    const e = Math.min(x, y, W - 1 - x, H - 1 - y), t = noise(x, y, 60) * .5 + noise(x, y, 7) * .25; p = mix(p, [205, 186, 146], Math.max(0, t - .42) * .5 + Math.max(0, 1 - e / 26) * .32 * (.6 + noise(x, y, 11)));
    const fold = [Math.round(W / 3), Math.round(2 * W / 3)]; if (fold.includes(x)) p = mix(p, [180, 160, 122], .35); else if (fold.includes(x - 1)) p = mix(p, [255, 250, 232], .4);
    { const q = Math.hypot(x - W * .86, (y - H * .84)) - 40 - noise(x, y, 18) * 2; if (Math.abs(q) < 1.6 || Math.abs(q + 5) < .7) p = mix(p, [150, 112, 62], .26 * noise(x + 7, y, 22) + .06); }
    const on = k > 0 && (k > .16 || hash(x, y) < k / .16);
    if (on) {
      if (rock(x, y)) {
        const d = depth(x, y);
        p = mix(p, EARTH, d < 9 ? .75 : .3 * Math.min(1, k * 3));
        const long = 4 + noise(x, y, 5) * 6;
        if (d <= 1) p = mix(p, INK, .95); else if (d === 2 && noise(x + 40, y, 6) > .55) p = mix(p, INK, .8);
        else if (d < long && (x + y) % 5 === 0) p = mix(p, INK, .42);
      } else if (y >= sy) {
        const f = Math.min(1, (y - sy) / 130); p = mix(p, mix(SEA, DEEP, f), .5 + .22 * f);
        if (y > sy + 6 && y % 11 === 5 && (x + (y % 2) * 9 + Math.floor(noise(x, y, 30) * 6)) % 34 < 6 && hash(Math.floor(x / 34), y) > .55) p = mix(p, [235, 240, 220], .5);
      }
    }
    img.data.set([p[0], p[1], p[2], 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  const at = (x, y) => [Math.round(ox + x * S), Math.round(oy + y * S)];
  const ink = (a) => `rgba(31,45,54,${a})`;
  const seenAt = (x, y) => x >= 0 && y >= 0 && x < W && y < H && K[y * W + x] > .06;
  const dotAt = (x, y, col, w = 1, h = 1) => { if (seenAt(x, y)) { g.fillStyle = col; g.fillRect(x, y, w, h); } };
  // Wasserlinien
  const free = (x, y) => seenAt(x, y) && !rock(x, y);
  const wave = (y0, col, on) => { for (let x = 0; x < W; x++) { const y = y0 + Math.round(Math.sin(x / 5) * .8); if (free(x, y) && on(x)) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } };
  wave(sy, 'rgba(30,92,102,1)', () => true); wave(sy + 1, 'rgba(30,92,102,.75)', () => true); wave(sy + 3, 'rgba(240,244,226,.8)', (x) => x % 23 < 13);
  for (const o of old) wave(Math.round(oy + o.y * S), 'rgba(38,104,114,.95)', (x) => x % 9 < 6);
  // Leitern, Stege, Algen
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const [px, py] = at(x, y);
    if (ch === 'H') for (let j = 0; j < S; j++) { dotAt(px + 1, py + j, ink(.85)); dotAt(px + S - 2, py + j, ink(.85)); if (j % 3 === 1) for (let i = 2; i < S - 2; i++) dotAt(px + i, py + j, ink(.7)); }
    if (ch === '=') { for (let i = 0; i < S; i++) { dotAt(px + i, py, ink(.95)); dotAt(px + i, py + 1, 'rgba(126,84,48,.9)'); dotAt(px + i, py + 2, ink(.8)); } if (x % 3 === 0) for (let j = 3; j < S; j++) dotAt(px + 2, py + j, ink(.6)); }
    if (ch === 'a' || ch === 'C') { const col = ch === 'a' ? 'rgba(52,104,74,.95)' : 'rgba(150,72,66,.95)'; const [bx, by] = [px + 2, py + (ch === 'C' ? -1 : S - 1)]; for (let j = 0; j < 5; j++) dotAt(bx + ((j + x) % 3 === 0 ? 1 : 0), by - j, col); dotAt(bx + 2, by - 2, col); dotAt(bx + 3, by - 3, col); dotAt(bx - 1, by - 1, col); }
  }));
  // Bilder aus Zeichen: # Tinte, o Bernstein, w Papier, r Rost, t Türkis
  const art = (lines, x, y, k = 1) => { const col = { '#': '#1f2d36', o: '#f09a2a', O: '#ffc56a', w: '#f6eed6', r: '#8a4a34', t: '#2f7d88', b: '#7e5430' }; lines.forEach((l, j) => [...l].forEach((ch, i) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x + i * k, y + j * k, k, k); } })); };
  const pic = (lines, x, y, k = 1, halo = true) => { const px = Math.round(x - lines[0].length * k / 2), py = Math.round(y - lines.length * k); if (halo) { g.fillStyle = 'rgb(238,229,204)'; lines.forEach((l, j) => [...l].forEach((ch, i) => { if (ch !== '.') g.fillRect(px + i * k - 2, py + j * k - 2, k + 4, k + 4); })); } art(lines, px, py, k); };
  const HOUSE = ['.................#..........', '..............######........', '...........####rrrr####.....', '........####rrrrrrrrrr####..', '.....####rrrrrrrrrrrrrrrr###', '..###########################'.slice(0, 28), '....#wwwwwwwwwwwwwwwwwwww#..', '....#wwwwwwwwwwwwwwwwwwww#..', '....#ww####wwwwwww####www#..', '....#ww#oo#wwwwwww#ww#www#..', '....#ww#oo#wwwwwww#ww#www#..', '....#ww####wwwwwww#ww#www#..', '....#wwwwwwwwwwwww#ww#www#..'];
  const [hx, hy] = at(56, 8); if (seenAt(hx, hy - 3)) pic(HOUSE, hx, hy, S >= 5 ? 2 : 1, false);
  const BOAT = ['.....#.........', '.....##........', '#....#........#', '##############.', '.#rrrrrrrrrr#..', '..##########...']; const [bx, by] = at(43.5, surface); if (surface === 11 && seenAt(bx, by - 2)) pic(BOAT, bx, by + 3, 2, false);
  // Gegend der Aufgabe: mit dem Stift umkreist, nie ein Punkt
  if (area) { const [ax, ay] = at(area.x, area.y); const rx = area.rx * S, ry = area.ry * S; for (let turn = 0; turn < 2; turn++) for (let a = turn ? .5 : 0; a < Math.PI * (turn ? 1.35 : 2.12); a += .004) { const w = 1 + (a * .012) + (noise(a * 40, turn * 50, 12) - .5) * .1 + turn * .05, x = Math.round(ax + Math.cos(a - 1.2) * rx * w), y = Math.round(ay + Math.sin(a - 1.2) * ry * w); g.fillStyle = '#c9700f'; g.fillRect(x, y, 2, 2); } }
  const SIGN = { kreuz: ['##.....##', '###...###', '.###.###.', '..#####..', '...###...', '..#####..', '.###.###.', '###...###', '##.....##'], frage: ['..#####..', '.##...##.', '.##...##.', '.....##..', '....##...', '....##...', '.........', '....##...', '....##...'], stern: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.##...##.', '.#.....#.'], anker: ['...###...', '...#.#...', '...###...', '.#######.', '....#....', '#...#...#', '##..#..##', '.#######.', '...###...'], luft: ['..#####..', '.#.....#.', '#..##...#', '#.#.....#', '#.......#', '#.......#', '#.......#', '.#.....#.', '..#####..'], achtung: ['....#....', '...###...', '...#.#...', '..##.##..', '..#.#.#..', '.##.#.##.', '.#.....#.', '##..#..##', '#########'] };
  const flag = (name, x, y) => { const s = SIGN[name]; pic(s, x, y - 1, 2); };
  const labels = [];
  for (const s of signs) { const [x, y] = at(s.x, s.y); flag(s.sign, x, y); if (s.text) labels.push({ text: s.text, x: x + 14, y: y - 10, cls: s.hot ? 'hot' : '' }); }
  if (camp) { const [x, y] = at(...camp); pic(['......o......', '.....oOo.....', '.....oOo.....', '....oOOOo....', '....oOOOo....', '.....ooo.....', '..#########..', '.##..###..##.'], x, y, 2); labels.push({ text: 'Rastplatz', x: x + 16, y: y - 9 }); }
  if (bundle) { const [x, y] = at(...bundle); pic(['....###....', '...#o.o#...', '..#ooooo#..', '.#oOOoooo#.', '.#oOooooo#.', '.#ooooooo#.', '..#######..'], x, y, 2); labels.push({ text: 'Dein Bündel', x: x + 14, y: y - 8 }); }
  { const [x, y] = at(...you); g.fillStyle = 'rgba(244,236,212,.9)'; pic(['..####...', '.######..', '.###tt#..', '.######..', '.ooooooo.', 'oo.###.oo', '...###...', '..##.##..', '..#...#..'], x, y, 2); labels.push({ text: 'Du', x: x + 11, y: y - 13 }); }
  // Pegel am Rand, ein Strich je Meter
  for (let w = 0; w < 300; w++) { const y = Math.round(oy + (39 - w) * S); if (y < 78 || y > H - 12) continue; const ten = w % 10 === 0; if (w <= 39 - surface) { g.fillStyle = 'rgba(70,128,134,.75)'; g.fillRect(4, y, 5, S + 1); } g.fillStyle = ink(ten ? .9 : .45); g.fillRect(10, y, ten ? 12 : w % 5 === 0 ? 8 : 5, 1); if (ten && Math.abs(y - sy) > 9) labels.push({ text: `${w} m`, x: 25, y, cls: 'metre' }); }
  if (sy < H - 12) { g.fillStyle = '#1e5c66'; g.fillRect(3, sy, 26, 2); labels.push({ text: 'Meer', x: 32, y: sy + 1, cls: 'water' }); }
  // Fenster
  const el = (tag, cls, html, parent) => { const e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; parent.append(e); return e; };
  const style = document.createElement('style'); style.textContent = `
   .map { position: absolute; inset: 0; background: rgba(6,17,24,.94); color: var(--salt); font: 500 ${big ? 15 : 13}px/1.35 var(--plain); }
   .map canvas { image-rendering: pixelated; display: block; }
   .sheet { position: absolute; left: ${m}px; top: ${m}px; box-shadow: 0 0 0 3px #2a2418, 0 12px 0 rgba(0,0,0,.35); }
   .sheet canvas { width: ${W * dot}px; height: ${H * dot}px; }
   .sheet .title { position: absolute; left: ${big ? 66 : 50}px; top: ${big ? 26 : 18}px; color: #1f2d36; font: 400 ${big ? 48 : 36}px/1 var(--pixel); }
   .sheet .when { position: absolute; left: ${big ? 76 : 57}px; top: ${big ? 82 : 60}px; color: #4b5a5c; font-weight: 600; }
   .sheet .l { position: absolute; transform: translateY(-50%); white-space: nowrap; color: #1f2d36; font: 700 ${big ? 15 : 13}px/1.2 var(--plain); text-shadow: 2px 0 #ece2c8, -2px 0 #ece2c8, 0 2px #ece2c8, 0 -2px #ece2c8, 1px 1px #ece2c8, -1px -1px #ece2c8, 1px -1px #ece2c8, -1px 1px #ece2c8; }
   .sheet .metre { font-weight: 600; color: #4b5a5c; font-size: ${big ? 13 : 12}px; } .sheet .water { color: #1e5c66; } .sheet .task { color: #97500a; font-size: ${big ? 17 : 15}px; }
   .rail { position: absolute; right: ${m}px; top: ${m}px; width: ${side}px; box-sizing: border-box; padding: ${big ? '22px 24px' : '14px 16px'}; }
   .rail h3 { margin: 0 0 ${big ? 12 : 7}px; color: var(--line-text); font: 700 ${big ? 15 : 13}px/1.2 var(--plain); display: flex; align-items: center; gap: 8px; } .rail section + section { margin-top: ${big ? 30 : 16}px; }
   .rail .task-row { --frame: transparent; padding: ${big ? '10px 12px' : '7px 9px'}; box-shadow: var(--edge); margin-bottom: 8px; } .rail .task-row b { display: block; font-size: ${big ? 16 : 14}px; } .rail .task-row small { color: var(--salt-dim); font-size: ${big ? 13 : 12}px; line-height: 1.35; display: block; margin-top: 2px; }
   .rail .task-row.on { --frame: var(--brass); background: #56380f; } .rail .task-row .to { float: right; color: var(--brass); font-size: 13px; font-weight: 700; }
   .signs { display: grid; grid-template-columns: repeat(${big ? 3 : 3}, 1fr); gap: 10px; } .signs div { --frame: var(--line-dim); box-shadow: var(--edge); background: #ece2c8; color: #1f2d36; height: ${big ? 58 : 44}px; position: relative; display: grid; place-items: center; } .signs .on { --frame: var(--salt); }
   .signs i { position: absolute; left: 0; top: 0; background: var(--salt-dim); color: #0b1e2a; font: 700 11px/15px var(--plain); padding: 0 5px; } .signs .on i { background: #f3ead4; }
   .levels p { display: flex; align-items: center; gap: 10px; padding: ${big ? 6 : 4}px 0; font-size: ${big ? 15 : 13}px; } .levels span { flex: 1; } .levels em { width: 30px; height: 0; border-top: 3px dashed var(--sea); } .levels .now em { border-top-style: solid; } .levels b { font-weight: 700; }
   .foot { position: absolute; left: ${m}px; right: ${m}px; bottom: ${big ? 26 : 14}px; display: flex; gap: ${big ? 26 : 16}px; color: var(--salt-dim); font-size: ${big ? 14 : 12.5}px; } .foot span:last-child { margin-left: auto; color: var(--salt); }
   .k { display: inline-block; background: var(--salt); color: #0b1e2a; font: 700 ${big ? 12 : 11}px/1.4 var(--plain); padding: 0 6px; margin-right: 7px; }
   .word { position: absolute; background: var(--ink); --frame: var(--line); box-shadow: var(--edge); padding: 12px 14px; width: 250px; color: var(--salt); } .word .in { background: #081620; box-shadow: 0 0 0 2px var(--line); padding: 7px 9px; margin: 8px 0 9px; font-size: 16px; } .word small { color: var(--salt-dim); font-size: 13px; }`;
  document.head.append(style);
  const map = el('div', 'map', null, root), sheet = el('div', 'sheet', null, map); sheet.append(c);
  el('div', 'title', 'Das Riff', sheet); el('div', 'when', `${day}, ${time}`, sheet);
  const put = (l) => { const e = el('div', `l ${l.cls ?? ''}`, l.text, sheet); e.style.left = `${l.x * dot}px`; e.style.top = `${l.y * dot}px`; };
  labels.forEach(put);
  const firstFree = (y, from) => { for (let x = from; x < W; x++) { let ok = true; for (let i = 0; i < 70 && ok; i += 5) ok = free(x + i, y - 8) && free(x + i, y); if (ok) return x; } return -1; };
  for (const o of old) { const y = Math.round(oy + o.y * S), x = o.at ? at(o.at, 0)[0] : firstFree(y, 40); put({ text: o.text, x, y: y - 7, cls: 'water' }); }
  if (area) { const [ax, ay] = at(area.x, area.y); put({ text: area.text, x: ax + (area.dx ?? -40), y: ay + area.ry * S + 14, cls: 'task' }); }
  const rail = el('div', 'rail framed', null, map);
  const a = el('section', '', '<h3>Wohin zeigt der Kompass?</h3>', rail); for (const t of tasks) el('div', `task-row framed ${t.on ? 'on' : ''}`, `${t.on ? '<span class="to">Kompass</span>' : ''}<b>${t.name}</b><small>${t.text}</small>`, a);
  const b = el('section', '', '<h3>Zeichen setzen</h3>', rail), box = el('div', 'signs', null, b); Object.entries(SIGN).forEach(([n, s], i) => { const d = el('div', n === (setting ?? 'kreuz') ? 'on' : '', `<i>${i + 1}</i>`, box); const q = document.createElement('canvas'); q.width = q.height = 9; const z = q.getContext('2d'); z.fillStyle = '#1f2d36'; s.forEach((l, y) => [...l].forEach((ch, x) => ch === '#' && z.fillRect(x, y, 1, 1))); q.style.width = q.style.height = `${9 * (big ? 3 : 2)}px`; d.append(q); });
  const w = el('section', 'levels', `<h3><span>Wasserstände</span><span class="k" style="flex:none;margin:0">P</span></h3><p class="now"><em></em><span>Heute</span><b>${level}</b></p>`, rail); for (const o of old) el('p', '', `<em></em><span>${o.day}</span><b>${o.level}</b>`, w); if (!old.length) el('p', '', '<span style="color:var(--salt-dim);font-size:13px">Sinkt das Meer, bleibt hier eine Linie.</span>', w);
  el('div', 'foot', '<span><b class="k">Mausrad</b>näher und weiter</span><span><b class="k">WASD</b>verschieben</span><span><b class="k">Leertaste</b>zu dir</span><span><b class="k">Klick</b>Zeichen setzen</span><span><b class="k">Rechtsklick</b>Zeichen löschen</span><span><b class="k">M</b>Schließen</span>', map);
  if (hover) { const [x, y] = at(hover.x, hover.y); const e = el('div', 'word', `<b>Wie heißt der Platz?</b><div class="in">${hover.text}<span style="color:var(--brass)">|</span></div><small><b class="k">Enter</b>fertig</small>`, sheet); e.style.left = `${x * dot - 320}px`; e.style.top = `${y * dot - 130}px`; }
};
```
