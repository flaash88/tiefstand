import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1]
dsf = float(sys.argv[2]) if len(sys.argv) > 2 else 1
tag = sys.argv[3] if len(sys.argv) > 3 else size
vp = SIZES[size] if size in SIZES else tuple(map(int, size.split("x")))
s = Session(vp, dsf=dsf)
s.size = tag
res = {}
new_game(s)
def mutate(save):
    give_all(save)
    st = save["state"]; p = st["players"][0]
    st["placed"] = [{"id": "truhe-test", "item": "chest", "kind": "storage", "x": 54, "y": 7, "inventory": {"counts": {"limestone": 5, "driftwood": 3}}, "name": "Überlängenprüfkiste", "color": "teal"}]
    p["fighter"]["equipment"] = {"melee": "boat-hook", "ranged": "harpoon", "gadget": "bucket"}
    p["fighter"]["health"] = 35
inject(s, mutate)
cls = lambda: s.js("() => document.getElementById('ui').className")
dump(s, "s00_start_used", res, True)
s.key("ArrowRight"); s.wait(300); s.key("Enter"); s.wait(600)
dump(s, "s01_start_delete_ask", res, True)
s.key("Escape"); s.wait(700)
s.key("Enter"); s.wait(5000)
dump(s, "s02_hud", res, True)
s.key("Escape"); s.wait(700); dump(s, "s03_pause_quests", res, True)
for sec in ["readback", "settings", "controls", "saves"]:
    s.page.click(f"#pause-{sec}", timeout=3000); s.wait(500); dump(s, f"s04_pause_{sec}", res, True)
s.page.mouse.move(5, 5); s.key("Escape"); s.wait(600)
s.key("c"); s.wait(900); dump(s, "s05_craft", res, True)
s.key("Tab"); s.wait(900); dump(s, "s06_bag", res, True)
c = s.page.locator("#ui .desk .cell[aria-label*='Bootshaken']").first
try:
    c.scroll_into_view_if_needed(timeout=2000); c.hover(); s.wait(700); dump(s, "s07_bag_weapon_detail", res, True)
except Exception as e: print("ERR weapon", str(e)[:100])
s.key("Escape"); s.wait(500)
s.page.mouse.move(vp[0] / 2, vp[1] * 0.6); s.wait(300)
s.key("m"); s.wait(1500); dump(s, "s09_chart", res, True)
s.key("m"); s.wait(800)
for i in range(14):
    if "Überlängenprüfkiste" in s.js(VISIBLE_TEXT): break
    s.key("a", hold=120); s.wait(300)
s.key("e"); s.wait(1500); dump(s, "s10_chest", res, True)
s.key("Escape"); s.wait(600)
for i in range(12):
    s.key("d", hold=250); s.wait(250)
    if "Funken" in s.js(VISIBLE_TEXT): break
s.key("e"); s.wait(1500); dump(s, "s11_dialog", res, True)
n = 0
while "talking" in cls() and n < 20:
    k = s.js("() => document.querySelectorAll('#ui .dialog .choice').length")
    s.key("1" if k else "e"); s.wait(700); n += 1
s.wait(5000); dump(s, "s12_radio_message", res, True)
s.wait(9000)
s.key("e"); s.wait(1500); dump(s, "s13_radio_e_again", res, True)
for choice, nm in ((2, "gross"), (0, "klein")):
    s.key("Escape"); s.wait(600)
    try:
        s.page.click("#pause-settings", timeout=3000); s.wait(300)
        s.page.click(f"#ui .size-choice >> nth={choice}", timeout=3000); s.wait(800)
        dump(s, f"s20_{nm}_pause_settings", res, True)
        print(nm, "zoom var:", s.js("() => document.getElementById('ui').style.getPropertyValue('--zoom') + ' tight=' + document.getElementById('ui').hasAttribute('data-tight')"))
        s.page.click("#pause-controls", timeout=3000); s.wait(300); dump(s, f"s21_{nm}_pause_controls", res, True)
        s.key("Escape"); s.wait(500); dump(s, f"s22_{nm}_hud", res, True)
        s.key("c"); s.wait(800); dump(s, f"s23_{nm}_craft", res, True)
        s.key("Tab"); s.wait(800); dump(s, f"s24_{nm}_bag", res, True); s.key("Escape"); s.wait(400)
        s.key("m"); s.wait(1200); dump(s, f"s25_{nm}_chart", res, True); s.key("m"); s.wait(600)
    except Exception as e: print("ERR size", nm, str(e)[:200])
json.dump(res, open(f"./sweep_{tag}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
