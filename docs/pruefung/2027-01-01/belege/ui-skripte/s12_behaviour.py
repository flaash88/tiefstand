import sys
sys.path.insert(0, "./scripts")
from lib2 import *
s = Session("fhd")
res = {}
new_game(s, wait_save=1000)
clock = lambda: s.js("() => document.querySelector('#ui .level .clock')?.textContent")
cls = lambda: s.js("() => document.getElementById('ui').className")
def span(label, ms=8000):
    a = clock(); s.wait(ms); b = clock(); print(f"CLOCK {label}: {a} -> {b} ({'runs' if a != b else 'stands'})")
span("idle")
s.key("c"); s.wait(300); span("desk open"); s.key("c"); s.wait(300)
s.key("m"); s.wait(500); span("chart open"); s.key("m"); s.wait(500)
s.key("Escape"); s.wait(300); span("pause menu"); s.key("Escape"); s.wait(300)
s.key("e"); s.wait(800); print("dialog?", cls()); span("dialog open")
k = s.js("() => document.querySelectorAll('#ui .dialog .choice').length"); s.key(str(k) if k else "e"); s.wait(800)
print("after dialog", cls())
s.js("() => window.dispatchEvent(new Event('blur'))"); s.wait(200)
span("after window blur")
dump(s, "110_after_blur", res, True)
print("pause menu shown after blur?", s.js("() => !document.querySelector('#ui .pause').classList.contains('hidden')"))
s.js("() => window.dispatchEvent(new Event('focus'))"); s.wait(300)
span("after focus again")
print("pause menu shown after focus?", s.js("() => !document.querySelector('#ui .pause').classList.contains('hidden')"))
# keyboard only in the pause menu
s.key("Escape"); s.wait(500)
focus_info = """() => { const e = document.activeElement; if (!e || e === document.body) return 'body'; const cs = getComputedStyle(e); return (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30) || e.id || e.className) + ' | outline: ' + cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor + ' | focus-visible: ' + e.matches(':focus-visible'); }"""
print("PAUSE open, focus:", s.js(focus_info))
order = []
for i in range(14):
    s.key("Tab"); s.wait(120); order.append(s.js(focus_info).split(" | ")[0])
print("TAB order in pause:", order)
print("focus style sample:", s.js(focus_info))
dump(s, "111_pause_keyboard_focus", res, True)
arrows = []
for k in ["ArrowDown", "ArrowDown", "ArrowRight", "ArrowDown", "ArrowDown", "ArrowRight", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowDown", "ArrowDown", "ArrowDown"]:
    s.key(k); s.wait(150); arrows.append(k[5] + ":" + s.js(focus_info).split(" | ")[0])
print("ARROWS in pause:", arrows)
dump(s, "112_pause_arrow_nav", res, True)
s.key("Escape"); s.wait(400); print("after Esc:", cls(), s.js("() => !document.querySelector('#ui .pause').classList.contains('hidden')"))
# tooltips by hover
def hover(sel, name):
    box = s.js("(q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }", sel)
    if not box: print("no", sel); return
    s.page.mouse.move(box[0] - 3, box[1] - 3); s.wait(100); s.page.mouse.move(box[0], box[1]); s.wait(900)
    a = dump(s, name, res, True)
    print("  tooltip texts:", s.js("() => document.querySelector('#ui .tooltip')?.innerText"), "| tooltip rect:", s.js("() => { const r = document.querySelector('#ui .tooltip')?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null }"))
hover("#ui .hotbar .slot:nth-child(2)", "113_tooltip_hotbar")
hover("#ui .hotbar .slot", "113b_tooltip_hotbar_first")
hover("#ui .level .candle, #ui .candle", "114_tooltip_candle")
hover("#ui .chart-button", "115_hover_chart_button")
hover("#ui .compass", "116_hover_compass")
# F3 and F
s.page.mouse.move(900, 600)
s.key("F3"); s.wait(1500)
print("F3 label:", s.js("() => [...document.querySelectorAll('#game div')].map(d => d.textContent).join(' / ')"))
s.key("f"); s.wait(800); print("fullscreen after F:", s.js("() => !!document.fullscreenElement"))
dump(s, "117_f3_fullscreen", res, True)
s.key("f"); s.wait(500)
# resize while playing
for w, h in [(1024, 600), (800, 600), (640, 480), (3440, 1440), (1920, 1080)]:
    s.page.set_viewport_size({"width": w, "height": h}); s.wait(1500)
    s.size = f"resize{w}x{h}"
    a = dump(s, "118_hud", res, True)
    s.key("c"); s.wait(700); dump(s, "119_desk", res, True); s.key("c"); s.wait(300)
    s.key("Escape"); s.wait(500); s.page.click("#pause-settings"); s.wait(400); dump(s, "120_pause_settings", res, True); s.key("Escape"); s.wait(400)
json.dump(res, open("./behaviour.json", "w"), ensure_ascii=False, indent=1)
print("console", [c for c in s.console if "ReadPixels" not in c[1]]); print("failed", s.failed)
s.close()
