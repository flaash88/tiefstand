import sys, json
sys.path.insert(0, "./scripts")
from lib import *
s = Session("fhd")
s.wait(2500); s.key("Enter"); s.wait(2500); s.key("Escape"); s.wait(3000)
# move a bit so that a save occurs
s.key("d", hold=600); s.wait(12000)
ls = s.js("() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))")
json.dump(ls, open("./ls_dump.json", "w"), ensure_ascii=False, indent=1)
for k, v in ls.items(): print(k, len(v), v[:3000])
print(s.js("""async () => { const dbs = await indexedDB.databases(); return dbs; }"""))
glyphs = s.js("""() => { const chars = [...new Set(' !"#$%&\\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\\\]^_`abcdefghijklmnopqrstuvwxyz{|}~äöüÄÖÜßéèáàñç„“”‚‘’…–—×÷←↑→↓−%°·€§«»½')];
  const c = document.createElement('canvas'); c.width = 80; c.height = 60; const x = c.getContext('2d', {willReadFrequently: true});
  const draw = (font, ch) => { x.clearRect(0,0,80,60); x.font = font; x.textBaseline = 'alphabetic'; x.fillText(ch, 10, 40); return x.getImageData(0,0,80,60).data.join(''); };
  const missing = []; for (const ch of chars) { if (ch === ' ') continue; if (draw('32px Pegel, serif', ch) === draw('32px serif', ch)) missing.push(ch); }
  return {loaded: [...document.fonts].map(f => f.family + ':' + f.status), missing: missing.join('')}; }""")
print("glyphs", glyphs)
print("fontResolved", s.js("() => { const e = document.querySelector('#ui .quests p, #ui .quest p') || document.querySelector('#ui p'); return getComputedStyle(e).fontFamily }"))
s.close()
