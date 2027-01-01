import sys, json, datetime
sys.path.insert(0, "./scripts")
from lib import *
AUDIT = open("./scripts/audit.js").read()
ALL_ITEMS = {"limestone": 40, "driftwood": 40, "scrap-metal": 30, "sailcloth": 20, "algae-fiber": 40, "coral-fragment": 20, "ladder": 12, "pickaxe": 1, "air-pouch": 1, "plank-platform": 10, "sluice-bracket": 2, "reef-block": 8, "limestone-wall": 8, "wood-wall": 8, "door": 2, "railing": 6, "lantern": 3, "waymark": 5, "boat-hook": 1, "salt-hammer": 1, "harpoon": 6, "bucket": 1, "algae-soup": 4, "salt": 12, "shell-shard": 9, "crab-claw": 7, "venom-sac": 3, "rest-place": 1, "chest": 2}

def blank_route(s):
    s.ctx.route("**/blank.html", lambda r: r.fulfill(status=200, content_type="text/html", body="<html><body>blank</body></html>"))

def new_game(s, wait_save=12000):
    s.wait(2500); s.key("Enter"); s.wait(2500); s.key("Escape"); s.wait(2500)
    s.key("d", hold=300); s.wait(wait_save)

def inject(s, mutate, key="tiefstand.spielstand"):
    """leave the game, change the stored copy, come back to the start screen"""
    blank_route(s)
    s.page.goto(URL + "blank.html"); s.wait(500)
    raw = s.js("(k) => localStorage.getItem(k)", key)
    save = json.loads(raw)
    mutate(save)
    save["savedAt"] = (datetime.datetime.utcnow() + datetime.timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    s.js("([k, v]) => localStorage.setItem(k, v)", [key, json.dumps(save)])
    s.page.goto(URL); s.wait(3000)

def give_all(save, items=ALL_ITEMS):
    p = save["state"]["players"][0]
    p["inventory"] = {"counts": dict(items)}

def dump(s, name, results=None, quiet=False):
    p = s.shot(name)
    a = s.js(AUDIT)
    a["texts"] = s.js(VISIBLE_TEXT)
    a["uiClass"] = s.js("() => document.getElementById('ui').className")
    a["shot"] = p
    if results is not None: results[name] = a
    print("==", name, "| class:", a["uiClass"], "| minFont:", a["minFont"], "| active:", a["active"], "| outside:", len(a["outside"]), "clipped:", len(a["clipped"]), "tiny:", len(a["tiny"]))
    if not quiet: print("   texts:", json.dumps(a["texts"], ensure_ascii=False)[:1400])
    return a
