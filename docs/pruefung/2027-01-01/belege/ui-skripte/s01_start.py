import sys, json
sys.path.insert(0, "./scripts")
from lib import *
s = Session(sys.argv[1] if len(sys.argv) > 1 else "fhd")
t0 = time.time()
s.wait(4000)
print("shot", s.shot("01_start"))
print("texts", json.dumps(s.js(VISIBLE_TEXT), ensure_ascii=False))
print("webgl", s.js("() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height, c.style.cssText] : null }"))
print("classes", s.js("() => document.getElementById('ui').className + ' | ' + JSON.stringify(document.getElementById('ui').dataset)"))
print("timing", s.js("() => { const n = performance.getEntriesByType('navigation')[0]; return {dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, transfer: performance.getEntriesByType('resource').map(r => [r.name.split('/').pop(), r.transferSize, Math.round(r.duration)])} }"))
print("console", s.console); print("failed", s.failed)
s.close()
