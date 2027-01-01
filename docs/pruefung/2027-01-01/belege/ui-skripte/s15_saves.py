import sys, os
sys.path.insert(0, "./scripts")
from lib2 import *
res = {}
def texts(s): return [t for t in s.js(VISIBLE_TEXT)]
def set_ls(s, key, value):
    blank_route(s); s.page.goto(URL + "blank.html"); s.wait(400)
    s.js("([k, v]) => localStorage.setItem(k, v)", [key, value])
def future(): return (datetime.datetime.utcnow() + datetime.timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%M:%S.000Z")

# --- A: export / import / start over / to start
s = Session("fhd")
new_game(s, wait_save=11000)
s.key("Escape"); s.wait(500); s.page.click("#pause-saves"); s.wait(400)
dump(s, "150_saves_rest", res)
s.page.click("#ui .saves .seldom .link >> nth=0"); s.wait(400)
dump(s, "151_saves_move", res)
with s.page.expect_download(timeout=8000) as dl:
    s.page.click("#ui .saves .choices .choice >> nth=0")
d = dl.value; path = "./export_" + d.suggested_filename; d.save_as(path)
print("EXPORT file:", d.suggested_filename, os.path.getsize(path), "bytes; head:", open(path, encoding="utf8", errors="replace").read(160))
s.wait(500); dump(s, "152_saves_exported", res)
s.page.click("#ui .saves .seldom .link >> nth=0"); s.wait(300)
with s.page.expect_file_chooser(timeout=8000) as fc:
    s.page.click("#ui .saves .choices .choice >> nth=1")
fc.value.set_files(path); s.wait(1000)
dump(s, "153_import_ask", res)
s.key("Escape"); s.wait(400); print("after Esc on question -> pause still open:", s.js("() => !document.querySelector('#ui .pause').classList.contains('hidden')"), texts(s)[-4:])
# import garbage file
bad = "./kaputt.json"; open(bad, "w").write("{ das ist kein Spielstand")
s.page.click("#ui .saves .seldom .link >> nth=0"); s.wait(300)
with s.page.expect_file_chooser(timeout=8000) as fc:
    s.page.click("#ui .saves .choices .choice >> nth=1")
fc.value.set_files(bad); s.wait(1000)
dump(s, "154_import_garbage", res)
s.page.click("#ui .saves .seldom .link >> nth=1"); s.wait(400)
dump(s, "155_start_over_ask", res)
s.key("Escape"); s.wait(300)
s.page.click("#ui .saves > .choices .choice >> nth=0"); s.wait(4000)
dump(s, "156_to_start", res)
# --- B: delete slot
s.key("Delete"); s.wait(700); dump(s, "157_delete_ask", res)
s.key("ArrowRight"); s.wait(200); s.key("Enter"); s.wait(1500); dump(s, "158_deleted", res)
print("console A", [c for c in s.console if "ReadPixels" not in c[1]])
s.close()

# --- C: damaged / newer / old version
for label, change in [("newer", lambda sv: sv.update(version=99)), ("old_v1", lambda sv: sv.update(version=1)), ("missing_state", lambda sv: sv.pop("state")), ("garbled_players", lambda sv: sv["state"].update(players="x"))]:
    s = Session("fhd")
    new_game(s, wait_save=11000)
    inject(s, change)
    a = dump(s, f"160_start_{label}", res, True)
    s.key("Enter"); s.wait(4000)
    a = dump(s, f"161_after_enter_{label}", res)
    print(f"CASE {label}: console:", [c for c in s.console if "ReadPixels" not in c[1]][:3])
    s.close()
# --- D: localStorage garbage with IDB intact, then without IDB
s = Session("fhd")
new_game(s, wait_save=11000)
set_ls(s, "tiefstand.spielstand", "{kaputt")
s.page.goto(URL); s.wait(3000); dump(s, "162_ls_garbage_idb_ok", res)
s.key("Enter"); s.wait(4000); dump(s, "163_ls_garbage_after_enter", res, True)
blank_route(s); s.page.goto(URL + "blank.html"); s.wait(400)
print("delete idb:", s.js("() => new Promise(r => { const q = indexedDB.deleteDatabase('tiefstand'); q.onsuccess = () => r('ok'); q.onerror = () => r('err'); q.onblocked = () => r('blocked'); })"))
s.js("() => localStorage.setItem('tiefstand.spielstand', '{kaputt')")
s.page.goto(URL); s.wait(3000); dump(s, "164_all_garbage", res)
s.key("Enter"); s.wait(4000); dump(s, "165_all_garbage_after_enter", res)
print("console D", [c for c in s.console if "ReadPixels" not in c[1]][:5])
s.close()
# --- E: storage refuses everything (private window / quota)
s = Session("fhd")
s.ctx.add_init_script("""Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; const open = indexedDB.open.bind(indexedDB); IDBFactory.prototype.open = function () { throw new DOMException('no', 'SecurityError'); };""")
s.page.goto(URL); s.wait(3000)
dump(s, "166_nostorage_start", res)
s.key("Enter"); s.wait(2500); s.key("Escape"); s.wait(14000)
dump(s, "167_nostorage_play", res)
s.key("Escape"); s.wait(800)
dump(s, "168_nostorage_pause", res)
print("console E", [c for c in s.console if "ReadPixels" not in c[1]][:6])
s.close()
json.dump(res, open("./saves.json", "w"), ensure_ascii=False, indent=1)
