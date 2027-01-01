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
cls = lambda: s.js("() => document.getElementById('ui').className")
for i in range(8):
    s.key("d", hold=250); s.wait(250)
    if "Funken" in s.js(VISIBLE_TEXT): break
s.key("e"); s.wait(1200)
n = 0
while "talking" in cls() and n < 40:
    t = s.js(VISIBLE_TEXT)
    if any(x in ("1",) for x in t) and "Weiter" not in t:
        dump(s, f"75_dialog_choice_{n}", res)
        s.key("1")
    else:
        s.key("e")
    s.wait(700); n += 1
print("dialog steps", n)
s.wait(1500)
dump(s, "76_after_first_dialog", res)
s.wait(6000)
dump(s, "77_6s_later", res)
s.key("e"); s.wait(1500)
dump(s, "78_e_again_at_radio", res)
n = 0
while "talking" in cls() and n < 40:
    s.key("e"); s.wait(700); n += 1
s.wait(1000)
dump(s, "79_after", res)
s.key("Escape"); s.wait(700)
dump(s, "79b_after_esc", res)
json.dump(res, open(f"./audit4_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
