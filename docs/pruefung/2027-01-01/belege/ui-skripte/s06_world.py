import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1] if len(sys.argv) > 1 else "fhd"
s = Session(size)
res = {}
new_game(s)
inject(s, give_all)
s.key("Enter"); s.wait(5000)
W, H = s.page.viewport_size["width"], s.page.viewport_size["height"]
# 1 radio
for i in range(8):
    s.key("d", hold=250); s.wait(250)
    t = s.js(VISIBLE_TEXT)
    if "Funken" in t: break
dump(s, "70_at_radio", res)
s.key("e"); s.wait(1500)
dump(s, "71_radio_open", res)
s.wait(4000)
dump(s, "72_radio_after_4s", res)
s.key("Escape"); s.wait(800)
dump(s, "73_radio_after_esc", res)
s.key("Escape"); s.wait(800)
dump(s, "74_after_esc2", res, True)
json.dump(res, open(f"./audit3_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
