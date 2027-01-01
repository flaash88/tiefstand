import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4173/"
SHOTS = "./shots"
SIZES = {"deck": (1280, 800), "hd": (1366, 768), "fhd": (1920, 1080), "uw": (2560, 1080)}

class Session:
    def __init__(self, size="fhd", query="", dsf=1, gpu=True):
        self.size = size
        self.pw = sync_playwright().start()
        args = ["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-first-run"]
        if gpu:
            args += ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
        self.browser = self.pw.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=args)
        w, h = SIZES[size] if isinstance(size, str) else size
        self.ctx = self.browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dsf, locale="de-AT")
        self.page = self.ctx.new_page()
        self.console = []
        self.failed = []
        self.page.on("console", lambda m: self.console.append((m.type, m.text)) if m.type in ("error", "warning") else None)
        self.page.on("pageerror", lambda e: self.console.append(("pageerror", str(e))))
        self.page.on("requestfailed", lambda r: self.failed.append((r.url, r.failure)))
        self.page.on("response", lambda r: self.failed.append((r.url, r.status)) if r.status >= 400 else None)
        self.page.goto(URL + query)

    def shot(self, name):
        tag = self.size if isinstance(self.size, str) else "x".join(map(str, self.size))
        path = f"{SHOTS}/{name}_{tag}.png"
        self.page.screenshot(path=path)
        return path

    def key(self, k, hold=0):
        if hold:
            self.page.keyboard.down(k); self.page.wait_for_timeout(hold); self.page.keyboard.up(k)
        else:
            self.page.keyboard.press(k)

    def wait(self, ms):
        self.page.wait_for_timeout(ms)

    def js(self, code, arg=None):
        return self.page.evaluate(code, arg)

    def close(self):
        self.browser.close(); self.pw.stop()

VISIBLE_TEXT = """() => {
  const out = [];
  const ui = document.getElementById('ui');
  const walker = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode; const t = n.textContent.trim(); if (!t) continue;
    const p = n.parentElement; if (p.tagName === 'STYLE') continue;
    if (!p.checkVisibility || !p.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) continue;
    const r = p.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    out.push(t);
  }
  return out;
}"""
