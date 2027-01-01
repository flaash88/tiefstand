import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1] if len(sys.argv) > 1 else "deck"
s = Session(size)
res = {}
new_game(s, wait_save=11000)
def mutate(save):
    give_all(save)
    p = save["state"]["players"][0]
    p["inventory"]["counts"].pop("air-pouch", None)
    p["fighter"]["equipment"] = {"melee": "boat-hook", "ranged": "harpoon", "gadget": "bucket"}
inject(s, mutate)
s.key("Enter"); s.wait(5000)
cls = lambda: s.js("() => document.getElementById('ui').className")
OVERLAP = """() => { const q = ['.level', '.quests', '.compass', '.materials .chips', '.materials .gains', '.radio', '.bag-button', '.chart-button', '.menu-button', '.hotbar', '.bossbar', '.pinned', '.saved-sign', '.save-warning', '.note', '.loot', '.prompt', '.dialog-box', '.breath'];
  const els = q.flatMap(s => [...document.querySelectorAll('#ui ' + s)].filter(e => e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})).map(e => [s, e.getBoundingClientRect()])).filter(([, r]) => r.width > 0 && r.height > 0);
  const out = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const [a, ra] = els[i], [b, rb] = els[j]; if (a === b) continue; const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top); if (w > 1 && h > 1) out.push(`${a} x ${b}: ${Math.round(w)}x${Math.round(h)}px`); } return out; }"""
print("OVERLAP hud:", s.js(OVERLAP))
# radio message with all materials -> overlap check
for i in range(12):
    s.key("d", hold=250); s.wait(250)
    if "Funken" in s.js(VISIBLE_TEXT): break
s.key("e"); s.wait(1200)
n = 0
while "talking" in cls() and n < 20:
    k = s.js("() => document.querySelectorAll('#ui .dialog .choice').length"); s.key("1" if k else "e"); s.wait(700); n += 1
s.wait(4000)
print("OVERLAP radio:", s.js(OVERLAP))
dump(s, "130_radio_overlap", res, True)
s.wait(12000)
# sleep at bed
for i in range(16):
    if "Hinlegen" in s.js(VISIBLE_TEXT): break
    s.key("a", hold=120); s.wait(250)
dump(s, "131_at_bed", res)
s.key("e"); s.wait(2500)
dump(s, "132_lying", res)
s.wait(6000)
dump(s, "133_lying_6s", res)
s.key("r"); s.wait(4000)
dump(s, "134_after_r", res)
s.key("e"); s.wait(3000)
dump(s, "135_after_e_up", res)
# dive until blackout
s.page.keyboard.down("a"); s.wait(5000); s.page.keyboard.up("a")
dump(s, "136_after_walk_left", res)
s.page.keyboard.down("s")
seen = set()
for i in range(34):
    s.wait(2000)
    t = s.js(VISIBLE_TEXT); key = "|".join(x for x in t if len(x) > 12 and "Schleuse" not in x and "Funkger" not in x and "Riff sitzt" not in x)
    dark = s.js("() => document.querySelector('#ui .blackout .dark')?.style.getPropertyValue('--dark')")
    if key not in seen or (dark and dark != "0.00"):
        seen.add(key); print(f"t={2*(i+1)}s dark={dark} texts:", key[:300])
    if i in (4, 9, 13) or (dark and dark not in ("0.00", "")):
        s.shot(f"137_dive_{2*(i+1):02d}s")
        print("  OVERLAP:", s.js(OVERLAP)[:6])
    if dark and float(dark) >= 0.99: break
s.page.keyboard.up("s")
for i in range(8):
    s.wait(1500); t = s.js(VISIBLE_TEXT)
    w = s.js("() => document.querySelector('#ui .blackout .waking')?.textContent")
    print("after blackout", i, "waking line:", w, "| dark", s.js("() => document.querySelector('#ui .blackout .dark')?.style.getPropertyValue('--dark')"))
    if i in (0, 2, 5): dump(s, f"138_wake_{i}", res, True)
dump(s, "139_after_wake", res)
json.dump(res, open(f"./dive_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
