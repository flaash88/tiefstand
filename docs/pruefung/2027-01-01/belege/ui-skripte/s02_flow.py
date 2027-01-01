import sys, json
sys.path.insert(0, "./scripts")
from lib import *
size = sys.argv[1] if len(sys.argv) > 1 else "fhd"
s = Session(size)
def dump(name):
    p = s.shot(name)
    print("==", name, p)
    print("   texts:", json.dumps(s.js(VISIBLE_TEXT), ensure_ascii=False)[:1500])
    print("   ui class:", s.js("() => document.getElementById('ui').className"))
s.wait(3000)
dump("01_start")
s.key("Enter")
s.wait(1500); dump("02_after_enter_1500ms")
s.wait(3000); dump("03_intro_4500ms")
s.wait(6000); dump("04_intro_10s")
s.wait(10000); dump("05_intro_20s")
s.wait(15000); dump("06_intro_35s")
s.wait(15000); dump("07_intro_50s")
s.wait(20000); dump("08_70s")
s.wait(20000); dump("09_90s")
print("console", s.console); print("failed", s.failed)
s.close()
