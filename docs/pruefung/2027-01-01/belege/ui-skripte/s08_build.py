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
# where is the figure on screen? use the A/D hint or prompt; fall back to centre
fig = s.js("() => { const p = document.querySelector('#ui .prompt:not(.hidden)'); if (!p) return null; const r = p.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; }")
print("prompt at", fig)
# put chest on slot 4 via bag
s.key("i"); s.wait(800)
cell = s.page.locator("#ui .desk .cell[aria-label*='Truhe']").first
print("chest cells:", s.page.locator("#ui .desk .cell[aria-label*='Truhe']").count(), [s.page.locator("#ui .desk .cell").nth(i).get_attribute("aria-label") for i in range(min(40, s.page.locator("#ui .desk .cell").count()))])
cell.scroll_into_view_if_needed(); cell.hover(); s.wait(600)
dump(s, "80_bag_hover_chest", res)
s.key("4"); s.wait(500)
dump(s, "81_bag_chest_on_slot4", res, True)
s.key("Escape"); s.wait(500)
s.key("4"); s.wait(400)
# aim: two tiles left of the figure on the house floor
px, py = (fig[0] - 150, fig[1] + 110) if fig else (W / 2 - 150, H * 0.33)
s.page.mouse.move(px, py); s.wait(700)
dump(s, "82_build_mode_ghost", res)
s.page.mouse.click(px, py, button="right"); s.wait(900)
dump(s, "83_after_place", res)
# try other spots if nothing placed
for dx in (-200, -100, 100, 200, 300):
    s.page.mouse.move(px + dx, py); s.wait(300)
    s.page.mouse.click(px + dx, py, button="right"); s.wait(500)
dump(s, "84_after_more_places", res)
# open the chest with the mouse: tool in hand, point at it, right click
s.key("1"); s.wait(300)
found = False
for x in range(int(px) - 260, int(px) + 360, 24):
    s.page.mouse.move(x, py - 10); s.wait(160)
    t = s.js(VISIBLE_TEXT)
    if "Truhe" in t:
        print("chest under mouse at", x); found = True; break
dump(s, "85_point_at_chest", res)
s.page.mouse.click(x, py - 10, button="right"); s.wait(1500)
dump(s, "86_chest_open", res)
if "desk-open" in cls():
    s.page.click("#ui .chest-name"); s.wait(300)
    s.page.keyboard.type("Wasd Ecim 1234 Überlängenprüfungskiste & Co", delay=40); s.wait(500)
    dump(s, "87_chest_name_typing", res)
    print("name value:", s.js("() => document.querySelector('#ui .chest-name').value"), "class:", cls())
    s.key("Enter"); s.wait(400)
    s.key("r"); s.wait(800)
    dump(s, "88_chest_store_same", res)
    c = s.page.locator("#ui .chest .chest-side").nth(1).locator(".cell:visible").first
    c.click(); s.wait(500)
    dump(s, "89_chest_after_move", res)
    s.key("Escape"); s.wait(600)
    dump(s, "89b_chest_closed", res, True)
json.dump(res, open(f"./audit5_{size}.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
