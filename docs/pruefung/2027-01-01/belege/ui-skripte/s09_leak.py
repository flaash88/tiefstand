import sys
sys.path.insert(0, "./scripts")
from lib2 import *
s = Session("fhd")
new_game(s)
inject(s, give_all)
s.key("Enter"); s.wait(5000)
cls = lambda: s.js("() => document.getElementById('ui').className")
hand = lambda: s.js("() => [...document.querySelectorAll('#ui .hotbar .slot')].map((b, i) => b.classList.contains('in-hand') ? i + 1 : null).filter(Boolean)")
fig = s.js("() => { const p = document.querySelector('#ui .prompt:not(.hidden)'); const r = p.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; }")
s.key("i"); s.wait(800)
cell = s.page.locator("#ui .desk .cell[aria-label*='Truhe']").first
cell.scroll_into_view_if_needed(); cell.hover(); s.wait(500); s.key("4"); s.wait(400); s.key("Escape"); s.wait(400)
s.key("4"); s.wait(300)
px, py = fig[0] - 150, fig[1] + 110
slot4 = lambda: s.js("() => [...document.querySelectorAll('#ui .hotbar .slot')].map(b => b.getAttribute('aria-label') + '|' + b.textContent).join(' ; ')")
print("slots:", slot4())
def leave_dialog():
    n = 0
    while "talking" in cls() and n < 10:
        k = s.js("() => document.querySelectorAll('#ui .dialog .choice').length")
        s.key(str(k) if k else "e"); s.wait(600); n += 1
placed = None
start = slot4()
for dx in (0, -60, 60, -120, 120, 180, -180, 240, -240, 300):
    s.page.mouse.move(px + dx, py); s.wait(300); s.page.mouse.click(px + dx, py, button="right"); s.wait(600)
    leave_dialog()
    if slot4() != start:
        placed = px + dx; break
print("placed at", placed); print(start); print(slot4()); s.shot('90a_after_place_attempts')
if placed is None: placed = px
s.key("1"); s.wait(300)
print("hand after key 1:", hand(), cls())
s.page.mouse.move(placed + 16, py - 5); s.wait(200)
for i in range(14):
    if "Truhe" in s.js(VISIBLE_TEXT): break
    s.key("a", hold=150); s.wait(300)
s.shot("90b_at_chest")
print("texts at chest:", [t for t in s.js(VISIBLE_TEXT) if len(t) > 2][:6])
s.key("e"); s.wait(1500)
print("chest open:", cls(), "hand:", hand())
s.shot("90c_after_e"); s.page.click("#ui .chest-name", timeout=3000); s.wait(300)
print("after click name: hand", hand(), "active", s.js("() => document.activeElement.className"))
for ch in ["a", "4", "7", "q", "m", "c", "i", "e", "j", "k", "f", " ", "Tab"]:
    before = (hand(), cls(), s.js("() => document.querySelector('#ui .chest-name').value"))
    s.key(ch if ch != " " else "Space"); s.wait(350)
    after = (hand(), cls(), s.js("() => document.querySelector('#ui .chest-name')?.value"), s.js("() => document.activeElement.className"), s.js("() => !!document.fullscreenElement"))
    print(repr(ch), "before", before, "after", after)
s.shot("90_chest_name_leaktest")
# same in the craft search and the chart word field
s.key("Escape"); s.wait(300); s.key("Escape"); s.wait(500)
print("closed:", cls())
s.key("c"); s.wait(600); s.key("r"); s.wait(300)
for ch in ["4", "q", "m", "f", "e", "Space", "i", "c"]:
    before = (hand(), cls())
    s.key(ch); s.wait(300)
    print("search", repr(ch), "before", before, "after", (hand(), cls(), s.js("() => document.querySelector('#ui .search')?.value"), s.js("() => !!document.fullscreenElement")))
print("console", [c for c in s.console if "ReadPixels" not in c[1]])
s.close()
