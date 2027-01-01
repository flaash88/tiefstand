import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1] if len(sys.argv) > 1 else "deck"
OVERLAP = open("./scripts/s13_dive.py").read().split('OVERLAP = """')[1].split('"""')[0]
s = Session(size, query="?kampf")
res = {}
s.wait(6000)
dump(s, "140_kampf_start", res)
print("OVERLAP:", s.js(OVERLAP))
s.key("Alt+1"); s.wait(2500)
dump(s, "141_kampf_lage1", res)
W, H = s.page.viewport_size["width"], s.page.viewport_size["height"]
s.key("2"); s.wait(400)
dump(s, "142_weapon_in_hand", res, True)
# attack toward the right, a few light and a heavy hit
s.page.mouse.move(W * 0.62, H * 0.5)
for i in range(4):
    s.page.mouse.down(); s.wait(120); s.page.mouse.up(); s.wait(500)
dump(s, "143_after_light_hits", res)
s.page.keyboard.down("d"); s.wait(1200); s.page.keyboard.up("d")
for i in range(5):
    s.page.mouse.down(); s.wait(700); s.page.mouse.up(); s.wait(400)
dump(s, "144_fighting", res)
print("OVERLAP fight:", s.js(OVERLAP))
print("lifebars:", s.js("() => [...document.querySelectorAll('#ui .lifebars *')].length"), "fighting class:", s.js("() => document.getElementById('ui').className"))
# get hit: stand still for a while
s.wait(8000)
dump(s, "145_after_8s_idle", res)
s.key("Escape"); s.wait(600)
s.page.click("#pause-controls"); s.wait(400)
dump(s, "146_pause_controls_fighter", res, True)
s.page.click("#pause-settings"); s.wait(400)
dump(s, "147_pause_settings_fighter", res, True)
s.key("Escape"); s.wait(400)
s.wait(15000)
dump(s, "148_later", res)
s.key("Alt+6"); s.wait(3000)
dump(s, "149_lage6", res)
json.dump(res, open(f"./kampf_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
