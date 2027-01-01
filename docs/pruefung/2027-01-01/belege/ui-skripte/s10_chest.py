import sys
sys.path.insert(0, "./scripts")
from lib2 import *
size = sys.argv[1] if len(sys.argv) > 1 else "fhd"
s = Session(size)
res = {}
new_game(s)
def mutate(save):
    give_all(save)
    st = save["state"]; p = st["players"][0]
    print("player pos", p["position"])
    st["placed"] = [{"id": "truhe-test", "item": "chest", "kind": "storage", "x": 54, "y": 7, "inventory": {"counts": {"limestone": 5, "driftwood": 3}}, "name": "Überlängenprüfkiste", "color": "teal"}]
    p["fighter"]["equipment"] = {"melee": "boat-hook", "ranged": "harpoon", "gadget": "bucket"}
    p["fighter"]["health"] = 35
inject(s, mutate)
a = dump(s, "100_start_slot", res)
s.key("Enter"); s.wait(5000)
cls = lambda: s.js("() => document.getElementById('ui').className")
hand = lambda: s.js("() => [...document.querySelectorAll('#ui .hotbar .slot')].map((b, i) => b.classList.contains('in-hand') ? i + 1 : null).filter(Boolean)")
dump(s, "101_hud_hurt_equipped", res)
for i in range(14):
    if "Überlängenprüfkiste" in s.js(VISIBLE_TEXT): break
    s.key("a", hold=120); s.wait(300)
dump(s, "102_at_chest", res)
s.key("e"); s.wait(1500)
dump(s, "103_chest_open", res)
if "desk-open" in cls():
    s.page.click("#ui .chest-name", timeout=3000); s.wait(300)
    s.key("Control+a")
    print("after click name: hand", hand(), "active", s.js("() => document.activeElement.className"))
    for ch in ["a", "4", "7", "q", "m", "c", "i", "e", "j", "k", "f", "Space", "r", "Tab"]:
        before = (hand(), cls(), s.js("() => document.querySelector('#ui .chest-name').value"))
        s.key(ch); s.wait(350)
        after = (hand(), cls(), s.js("() => document.querySelector('#ui .chest-name')?.value"), s.js("() => document.activeElement.className"), s.js("() => !!document.fullscreenElement"))
        print(repr(ch), "before", before, "after", after)
    dump(s, "104_chest_name_typing", res, True)
    s.page.click("#ui .chest-name", timeout=3000); s.key("Control+a"); s.page.keyboard.type("Müll & Co’s »Kiste«", delay=30); s.wait(300)
    dump(s, "105_chest_name_special_chars", res, True)
    s.key("Enter"); s.wait(400)
    s.key("r"); s.wait(800)
    dump(s, "106_chest_store_same", res)
    s.key("Tab"); s.wait(300); s.key("ArrowRight"); s.wait(200); s.key("e"); s.wait(500)
    dump(s, "107_chest_keyboard_move", res)
    s.key("Escape"); s.wait(600)
    dump(s, "108_chest_closed", res, True)
json.dump(res, open(f"./audit6_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
