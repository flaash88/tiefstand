import sys, json
sys.path.insert(0, "./scripts")
from lib import *
size = sys.argv[1] if len(sys.argv) > 1 else "fhd"
AUDIT = open("./scripts/audit.js").read()
s = Session(size)
results = {}
def dump(name, quiet=True):
    p = s.shot(name)
    a = s.js(AUDIT)
    a["texts"] = s.js(VISIBLE_TEXT)
    a["uiClass"] = s.js("() => document.getElementById('ui').className")
    a["shot"] = p
    results[name] = a
    print("==", name, "| class:", a["uiClass"], "| minFont:", a["minFont"], "| active:", a["active"], "| small:", len(a["small"]), "outside:", len(a["outside"]), "contrast:", len(a["contrast"]), "clipped:", len(a["clipped"]), "ovf:", len(a["overflowVisible"]), "tiny:", len(a["tiny"]))
def click(sel):
    s.page.click(sel, timeout=3000)
s.wait(2500)
dump("10_start")
s.key("Enter"); s.wait(2500)
dump("10b_intro_loading")
s.wait(4000)
dump("10c_intro_line")
s.key("Escape"); s.wait(2500)
dump("11_hud")
s.key("Escape"); s.wait(700); dump("20_pause_quests")
for sec in ["readback", "settings", "controls", "saves"]:
    try:
        click(f"#pause-{sec}"); s.wait(500); dump(f"21_pause_{sec}")
    except Exception as e:
        print("ERR", sec, str(e)[:200])
s.page.mouse.move(5, 5)
s.key("Escape"); s.wait(600); dump("22_after_pause_closed")
s.key("c"); s.wait(900); dump("30_desk_craft")
s.key("i"); s.wait(900); dump("31_desk_carried")
s.key("b"); s.wait(700); dump("32_after_b")
s.key("i"); s.wait(700); dump("32b_after_i")
s.key("Escape"); s.wait(600); dump("33_after_esc")
s.key("m"); s.wait(1500); dump("40_chart")
s.key("Escape"); s.wait(800); dump("41_after_chart_esc")
s.key("e"); s.wait(1500); dump("50_interact_at_spawn")
s.key("Escape"); s.wait(800); dump("51_after_interact_esc")
s.key("3"); s.wait(800); dump("52_dialog_choice3")
print("localStorage keys", s.js("() => Object.keys(localStorage).map(k => [k, localStorage.getItem(k).length])"))
json.dump(results, open(f"./audit_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
