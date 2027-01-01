import sys, json
sys.path.insert(0, "./scripts")
from lib import *
from playwright.sync_api import sync_playwright
pw = sync_playwright().start()
b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--no-sandbox", "--disable-gpu", "--disable-3d-apis", "--mute-audio", "--disable-background-networking"])
ctx = b.new_context(viewport={"width": 1280, "height": 800})
p = ctx.new_page(); console = []
p.on("console", lambda m: console.append((m.type, m.text[:300])) if m.type in ("error", "warning") else None)
p.on("pageerror", lambda e: console.append(("pageerror", str(e)[:400])))
p.goto(URL); p.wait_for_timeout(4000)
print("webgl available:", p.evaluate("() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }"))
p.screenshot(path=SHOTS + "/180_nowebgl_start.png")
print("start texts:", p.evaluate(VISIBLE_TEXT))
p.keyboard.press("Enter"); p.wait_for_timeout(9000)
p.screenshot(path=SHOTS + "/181_nowebgl_after_enter.png")
print("after enter texts:", p.evaluate(VISIBLE_TEXT)[:12], "| class:", p.evaluate("() => document.getElementById('ui').className"))
p.keyboard.press("Escape"); p.wait_for_timeout(6000)
p.screenshot(path=SHOTS + "/182_nowebgl_play.png")
print("play texts:", p.evaluate(VISIBLE_TEXT)[:12], "| canvas:", p.evaluate("() => [...document.querySelectorAll('#game canvas')].map(c => [c.width, c.height])"))
print("console:", console[:8])
b.close(); pw.stop()
