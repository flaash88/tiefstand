"""K15. Nach npm ci und Installation von Playwright mit Chromium: python tests/bildschirm.py"""
import functools
import http.server
import json
from pathlib import Path
import shutil
import subprocess
import sys
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WINDOWS = [(1280, 800), (1366, 768), (1920, 1080)]
AUDIT = r"""() => {
  const ui = document.querySelector('#ui');
  const seen = e => e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && e.getClientRects().length;
  const nodes = selector => [...ui.querySelectorAll(selector)].filter(seen);
  const errors = [];
  const box = e => e.getBoundingClientRect();
  const overlap = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  for (const radio of nodes('.radio')) for (const chip of nodes('.chip')) {
    if (overlap(box(radio),box(chip))) errors.push('A-01 Funk über Material');
  }
  for (const e of nodes('.does, button, .title, .chip span, .choice, .slot, .desk label, .dialog p, .pause p, .chart button, .desk strong, .desk .name')) {
    const text = e.innerText.trim();
    if (!text || !e.clientWidth) continue;
    const style = getComputedStyle(e);
    const cuts = v => ['hidden','clip'].includes(v);
    const narrow = cuts(style.overflowX) && e.scrollWidth > e.clientWidth+1;
    const short = cuts(style.overflowY) && e.scrollHeight > e.clientHeight+1;
    if (narrow || short) {
      const code = !narrow ? '' : text==='Schlagen'?'A-02 ':text==='Abbauen'?'A-03 ':'';
      const axis = narrow ? 'Breite '+e.scrollWidth+'/'+e.clientWidth : 'Höhe '+e.scrollHeight+'/'+e.clientHeight;
      errors.push(code+text.slice(0,40)+' abgeschnitten, '+axis);
    }
  }
  for (const selector of ['.desk-tabs button','.dialog .choice','.hotbar .slot','.chips .chip','.pause nav button','.desk .cell','.chart button']) {
    const group=nodes(selector).map(box);
    if (group.some((a,i)=>group.slice(i+1).some(b=>overlap(a,b)))) errors.push(selector+' überlappt');
  }
  for (const e of nodes('.desk, .dialog-box, .pause-box, .plate, .radio, .hotbar')) {
    const b=box(e);
    if (b.left < -1 || b.top < -1 || b.right > innerWidth+1 || b.bottom > innerHeight+1) errors.push(e.className+' außerhalb');
  }
  return [...new Set(errors)];
}"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, url, save, size):
    page = browser.new_page(viewport=dict(width=1280, height=800), device_scale_factor=1)
    page.set_default_timeout(60000)
    issues = []
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.add_init_script(f"""localStorage.setItem('tiefstand.spielstand',{json.dumps(save)});
        localStorage.setItem('tiefstand.anzeige',{json.dumps(size)});""")
    page.goto(url)
    page.locator('.start.listed').wait_for(timeout=90000)
    key = page.keyboard.press
    key("Enter")
    page.locator(f'#ui[data-size="{size}"]:not(.no-world) .plate-left').wait_for(timeout=120000)
    page.evaluate("document.fonts.ready.then(()=>true)")

    def scan(name, selector):
        page.locator(selector).first.wait_for()
        for w, h in WINDOWS:
            page.set_viewport_size(dict(width=w, height=h))
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
            if name in ("Abbauen","Schlagen"):
                page.mouse.move(w//2, h//2)
                page.mouse.move(w//2+50, h//2)
            assert page.locator(selector).first.is_visible(), (size, name, w)
            for problem in page.evaluate(AUDIT):
                issues.append(f"{size} {w}×{h} {name} {problem}")
        print(size, name, len(issues), flush=True)

    try:
        scan("Funk", ".radio:not(.hidden)")
        key("2")
        scan("Schlagen", ".plate .does:text-is('Schlagen')")
        key("1")
        scan("Abbauen", ".plate .does:text-is('Abbauen')")
        key("Escape")
        scan("Pause", ".pause:not(.hidden)")
        key("Escape")
        key("c")
        scan("Craften", ".desk-tab[aria-selected=true][aria-label=Craften]")
        key("Tab")
        scan("Tasche", ".desk-tab[aria-selected=true][aria-label=Tasche]")
        key("Escape")
        key("m")
        scan("Karte", ".chart:not(.hidden)")
        key("m")
        key("e")
        scan("Truhe", ".chest:not(.hidden)")
        key("Escape")
        page.keyboard.down("d")
        page.wait_for_function("() => !document.querySelector('#ui').innerText.includes('Werkzeugtruhe')", polling=25, timeout=8000)
        page.keyboard.up("d")
        key("e")
        scan("Gespräch", ".dialog-box")
    finally:
        print(*issues, sep="\n", flush=True)

        page.close()
    return issues


if __name__ == "__main__":
    if "--gebaut" not in sys.argv:
        subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True)
    save = subprocess.check_output(["node", "tests/bildschirm-stand.mjs"], cwd=ROOT, text=True)
    handler = functools.partial(Handler, directory=ROOT / "dist")
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"])
        url = f"http://127.0.0.1:{server.server_port}/"
        results = [check(browser, url, save, size) for size in ("small", "normal", "large")]
        browser.close()
        server.shutdown()
        sys.exit(int(any(results)))
