import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1] if len(sys.argv) > 1 else "fhd"
s = Session(size)
res = {}
new_game(s)
inject(s, give_all)
dump(s, "60_start_with_save", res)
s.key("Enter"); s.wait(5000)
dump(s, "61_continue_hud", res)
s.key("i"); s.wait(1000)
dump(s, "62_bag_full", res)
s.key("Tab"); s.wait(800)
dump(s, "63_craft_full", res)
# search typing: letters that are game keys
s.key("r"); s.wait(300)
s.page.keyboard.type("wasd e", delay=60); s.wait(600)
dump(s, "64_craft_search_typing", res)
print("search value:", s.js("() => document.querySelector('#ui .search')?.value"), "| active:", s.js("() => document.activeElement?.className"))
s.key("Escape"); s.wait(400)
dump(s, "65_after_search_esc", res, True)
s.key("Escape"); s.wait(400)
dump(s, "66_after_second_esc", res, True)
json.dump(res, open(f"./audit2_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
