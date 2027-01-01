"""K3: Browser-Durchlauf gegen einen lokalen Vite-Entwicklungsserver."""

import argparse
import json
from contextlib import contextmanager, suppress
from pathlib import Path

from playwright.sync_api import TimeoutError, expect, sync_playwright


class Game:
    def __init__(self, browser, url, mobile, output, start_save=None):
        self.mobile = mobile
        self.output = output
        self.label = "Handy" if mobile else "PC"
        width, height = (844, 390) if mobile else (1366, 768)
        self.page = browser.new_page(
            viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile
        )
        self.page.set_default_timeout(12000)
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.cdp = self.page.context.new_cdp_session(self.page)
        self.fingers = {}
        # Die Kameraposition dient nur zur Umrechnung von Weltfeldern in Mauskoordinaten.
        self.page.route("**/src/engine/engine.ts*", self.expose_camera)
        if start_save is not None:
            setup_url = url.rstrip("/") + "/k3-setup"
            self.page.route(setup_url, lambda route: route.fulfill(body="K3"))
            self.page.goto(setup_url)
            saved = json.loads(start_save)
            storage = saved if "tiefstand.spielstand" in saved else {"tiefstand.spielstand": start_save}
            self.page.evaluate(
                "entries=>{for(const [key,value] of Object.entries(entries)) localStorage.setItem(key,value)}",
                storage,
            )
        self.page.goto(url, wait_until="commit", timeout=60000)
        self.enter_selected_slot()

    @staticmethod
    def expose_camera(route):
        response = route.fetch()
        target = "const game = new Phaser.Game"
        body = response.text()
        assert target in body
        route.fulfill(response=response, body=body.replace(target, "window.k3Scene=scene; " + target, 1))

    def report(self, text):
        print(f"{self.label} – {text}", flush=True)

    def state(self):
        return self.page.evaluate("""() => {
            const { state, localPlayer } = session;
            const p = state.players.find(({id}) => id === localPlayer);
            return {position:p.position, air:p.airSeconds, bag:p.inventory.counts, tick:state.tick,
                focus:session.focusOf(localPlayer), pose:p.pose, selected:p.selectedPlaceable,
                bundles:state.bundles, minute:state.clock.minuteOfDay};
        }""")

    def wait(self, condition, timeout=16000):
        try:
            self.page.wait_for_function(
                f"""() => {{
                    const game = window.session;
                    if (!game) return false;
                    const s=game.state, p=s.players.find((v)=>v.id===game.localPlayer);
                    const f=game.focusOf(game.localPlayer);
                    return {condition};
                }}""",
                timeout=timeout,polling=25,
            )
        except TimeoutError as error:
            raise AssertionError(f"{condition}: {self.state()}") from error

    def button(self, selector):
        return self.page.locator(selector)

    def tap(self, element):
        expect(element).to_be_visible(timeout=20000)
        point = element.evaluate("""element=>{
            element.scrollIntoView({block:"nearest"});
            const r=element.getBoundingClientRect();
            return [r.x+r.width/2,r.y+r.height/2];
        }""")
        if self.mobile:
            self.page.touchscreen.tap(*point)
        else:
            self.page.mouse.click(*point)

    def touch(self, event, finger, point=None):
        if event == "touchEnd":
            self.fingers.clear()
        else:
            self.fingers[finger] = {"x": point[0], "y": point[1], "id": finger}
        self.cdp.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": list(self.fingers.values())})

    @contextmanager
    def hold(self, x=0, y=0, action=None, tilt=58):
        keys = []
        if not self.mobile:
            movement = {-1: ("a", "w"), 1: ("d", "s")}
            if x:
                keys.append(movement[x][0])
            if y:
                keys.append(movement[y][1])
            if action == "jump":
                keys.append("Space")
            if action == "interact":
                keys.append("e")
        try:
            if self.mobile:
                if x or y:
                    anchor = (110, 285)
                    self.touch("touchStart", 1, anchor)
                    self.touch("touchMove", 1, (anchor[0] + tilt*x, anchor[1] + tilt*y))
                if action:
                    locator = self.button(f".action-{action}")
                    expect(locator).to_be_visible()
                    bounds = locator.bounding_box()
                    assert bounds
                    self.touch("touchStart", 2, (bounds["x"]+bounds["width"]/2, bounds["y"]+bounds["height"]/2))
            else:
                for key in keys:
                    self.page.keyboard.down(key)
                if action == "mine":
                    self.page.mouse.down()
                if action == "build":
                    self.page.mouse.down(button="right")
            yield
        finally:
            if self.mobile:
                if self.fingers:
                    self.touch("touchEnd", 1)
            else:
                if action == "mine":
                    self.page.mouse.up()
                if action == "build":
                    self.page.mouse.up(button="right")
                for key in reversed(keys):
                    self.page.keyboard.up(key)

    def move(self, x, y, until, action=None, timeout=22000):
        with self.hold(x, y, action):
            self.wait(until, timeout)

    def walk(self, target, tolerance=0.1):
        x = self.state()["position"]["x"]
        if abs(x-target) <= tolerance:
            return
        direction = 1 if target > x else -1
        comparison = ">=" if direction > 0 else "<="
        self.move(direction, 0, f"p.position.x{comparison}{target}", timeout=40000)

    def line_up(self, target):
        for _ in range(8):
            current = self.state()["position"]["x"]
            if abs(current-target) <= 0.28:
                return
            direction = 1 if target > current else -1
            if abs(current-target) > 2:
                self.walk(target-direction*1.25)
            else:
                edge=target-direction*0.16
                with self.hold(direction,tilt=22):
                    self.wait(f"(p.position.x-{edge})*{direction}>=0", 12000)
            self.page.wait_for_timeout(170)
        raise AssertionError(f"Zielspalte {target}: {self.state()}")

    def aim(self, x, y):
        point = self.page.evaluate("""([x,y])=>{
            const {left,top,tile}=k3Scene.locate();
            return {x:left+x*tile,y:top+y*tile};
        }""", [x+0.5,y+0.5])
        self.page.mouse.move(**point)

    def ready(self):
        self.page.wait_for_function("window.k3Scene?.stage && !window.k3Scene.isWaiting", timeout=120000,polling=100)
        self.page.bring_to_front()
        # Umschalt löst im fertigen Kampfprototyp Ausweichen aus und verändert die Ladeposition.
        self.page.keyboard.press("F8")
        tick=self.page.evaluate("session.state.tick")
        self.wait(f"s.tick>{tick}",30000)

    def enter_selected_slot(self):
        start = self.button(".start.listed")
        expect(start).to_be_visible(timeout=60000)
        if self.mobile:
            self.tap(start.locator(".berth.selected .berth-play"))
        else:
            self.page.keyboard.press("Enter")

    def record_events(self):
        self.page.evaluate("""() => {
            window.k3Events=[];
            for(const type of ["objectUsed", "bundleDropped", "bundleCollected", "itemCrafted",
                "tileMined", "tileBuilt", "airDepleted", "playerWokeUp", "commandRejected", "gameSaved"]) {
                session.events.on(type, payload => k3Events.push({type, ...payload}));
            }
        }""")

    def intro(self):
        intro = self.button(".intro")
        expect(intro).to_be_visible(timeout=60000)
        expect(intro.locator("h1")).to_have_count(0)
        forward = intro.locator(".choice")
        pages = []
        for _ in range(8):
            tide = intro.evaluate("n=>n.style.getPropertyValue('--tide')")
            pages.append(tide)
            last = not intro.locator(".skip").is_visible()
            if self.mobile:
                self.tap(forward)
            else:
                self.page.keyboard.press("e")
            if last:
                break
            self.page.wait_for_function(
                "old=>document.querySelector('.intro')?.style.getPropertyValue('--tide')!==old",
                arg=tide,timeout=45000,polling=100,
            )
        expect(intro).to_be_hidden(timeout=60000)
        self.wait("s.tick>5", 60000)
        assert len(set(pages)) >= 4, pages
        self.record_events()
        self.report("Einleitung vollständig weitergeblättert.")

    def use(self, name):
        key=json.dumps(name)
        if not self.mobile:
            target=self.page.evaluate(
                "id=>session.content.map.objects.find(object=>object.id===id)", name,
            )
            assert target, f"Fehlender Fundort: {name}"
            self.aim(target["x"],target["y"])
        self.wait(f"f.nearbyObject==={key}")
        previous=self.page.evaluate("id=>k3Events.filter(e=>e.type==='objectUsed' && e.object===id).length", name)
        with self.hold(action="interact"):
            self.wait(f"k3Events.filter(e=>e.type==='objectUsed' && e.object==={key}).length>{previous}", 10000)
        self.page.wait_for_timeout(120)

    def dialogue(self, choice=None):
        node = self.button(".dialog")
        expect(node).to_be_visible()
        for _ in range(10):
            self.page.wait_for_timeout(420)
            if not node.is_visible():
                return
            if choice:
                self.tap(node.get_by_role("button", name=choice, exact=True))
                choice = None
            elif node.locator(".next:visible").count():
                self.tap(node.locator(".next:visible"))
            else:
                self.tap(node.locator(".choice:visible").last)
            self.page.wait_for_timeout(160)
        raise AssertionError("Gespräch blieb offen")

    def chess_and_radio(self):
        self.use("schachbrett")
        choice = self.button(".dialog .choice").first.get_attribute("aria-label")
        self.dialogue(choice)
        self.wait("s.progress.quests.some(q=>q.quest==='ein-zug-pro-tag' && q.step==='abwarten')")
        self.walk(58.1)
        self.use("funkgeraet")
        self.dialogue()
        self.wait("s.progress.receivedMessages.includes('veit-schleuse')")
        self.report("Schachzug gespielt, Funkspruch zur Schleuse empfangen.")

    def craft(self, recipe, count=1):
        if self.mobile:
            self.tap(self.button(".bag-button"))
            self.tap(self.page.get_by_role("tab", name="Craften"))
        else:
            self.page.keyboard.press("c")
        panel = ".bag" if self.mobile else ".desk"
        row = self.button(f"{panel} [data-recipe='{recipe}']" + (" .make" if self.mobile else ""))
        make = row if self.mobile else self.button(f"{panel} .make")
        crafted = f"k3Events.filter(e=>e.type==='itemCrafted' && e.recipe==={json.dumps(recipe)}).length"
        previous = self.page.evaluate(crafted)
        if not self.mobile:
            self.tap(row)
        for i in range(count):
            expect(make).to_be_enabled()
            self.tap(make)
            self.wait(f"{crafted}==={previous+i+1}")
        self.tap(self.button(f"{panel} header .square"))

    def back_to_harbor(self):
        self.move(1, -1, "p.position.x>48.1 && p.position.y<10.5")
        if self.state()["position"]["y"] > 8.15:
            self.move(0, -1, "p.position.y<=8.15")
        self.move(1, 0, "p.position.x>52 && p.position.y<=8.1", "jump")

    def wood_and_build(self):
        self.move(-1, 0, "p.position.x<46.5")
        self.move(0, 1, "f.nearbyObject==='kiste'")
        self.use("kiste")
        self.wait("p.inventory.counts.driftwood===6")
        self.back_to_harbor()
        self.craft("ladder")
        self.wait("p.inventory.counts['ladder']===2")
        if self.mobile:
            self.tap(self.button(".bag-button"))
            self.tap(self.page.get_by_role("tab", name="Bauen"))
            self.tap(self.button(".bag").get_by_role("button", name="Leiter", exact=True))
        else:
            ladder=self.button(".hotbar").get_by_role("button", name="Leiter", exact=True)
            self.page.keyboard.press(ladder.locator("kbd").inner_text())
        self.wait("p.selectedPlaceable==='ladder'")
        self.build_ladder()

    def build_ladder(self):
        if not self.mobile:
            x = 53
            self.aim(x, 7)
            self.wait(f"Math.floor(p.control.lastInput.aim?.x??-1)==={x} && f.targetTile?.x==={x}", 12000)
        with self.hold(action="build"):
            self.wait("k3Events.some(e=>e.type==='tileBuilt')")
        self.wait("p.inventory.counts.ladder===1")
        self.built = self.page.evaluate("k3Events.find(e=>e.type==='tileBuilt')")
        self.report(f"Treibholz aus der Kiste gesammelt, Leitern gecraftet und eine gebaut ({self.built}).")

    def outer_to_scrap(self):
        self.walk(33.55)  # westlich der Beckenmauer
        self.move(0, 1, "f.nearbyObject==='wrackblech-west'", timeout=45000)

    def faint_and_recover(self):
        self.outer_to_scrap()
        self.use("wrackblech-west")
        self.wait("p.inventory.counts['scrap-metal']===4 && p.airSeconds<p.maxAirSeconds")
        self.wait("k3Events.some(e=>e.type==='bundleDropped') && k3Events.some(e=>e.type==='playerWokeUp')", 120000)
        drop = self.page.evaluate("k3Events.find(e=>e.type==='bundleDropped')")
        assert drop["items"] == [{"item":"scrap-metal","count":4}], drop
        self.wait("!p.blackout && p.position.x>50 && !p.inventory.counts['scrap-metal']")
        self.walk(min(33.55, drop["position"]["x"] + 0.18))
        self.move(0, 1, "k3Events.some(e=>e.type==='bundleCollected')", timeout=25000)
        self.wait("p.inventory.counts['scrap-metal']===4 && (s.bundles??[]).length===0")
        self.report("Luft aufgebraucht, im Hafen erwacht und die vier Teile aus dem Bündel zurückgeholt.")

    def mine_here(self, x, y):
        before = self.state()["bag"].get("limestone", 0)
        if not self.mobile:
            self.aim(x,y)
        for vertical in ([1, 0] if self.mobile else [0]):
            try:
                with self.hold(y=vertical, action="mine"):
                    self.wait(f"(p.inventory.counts.limestone??0)>{before}", 5500)
                self.report(f"Kalk abgebaut, jetzt {self.state()['bag'].get('limestone',0)}/6.")
                return True
            except AssertionError:
                self.page.wait_for_timeout(120)
        return False

    def limestone(self):
        for x,y in [(32,20), (33,20), (34,20), (35,20), (37,18), (39,18), (40,16), (41,16), (42,16), (43,14), (44,14)]:
            if self.state()["bag"].get("limestone",0) >= 6:
                break
            if self.page.evaluate("([x,y])=>session.world.tileAt(x,y)!=='limestone'",[x,y]):
                continue
            try:
                self.swim_above(x+0.5,y)
            except AssertionError:
                continue
            self.mine_here(x,y)
        self.wait("p.inventory.counts.limestone>=6", 3000)
        self.back_to_harbor()
        if self.state()["position"]["x"]<53:
            self.walk(53.3)
        self.craft("sluice-bracket",2)
        self.wait("p.inventory.counts.limestone>=4 && p.inventory.counts['sluice-bracket']===2")
        self.report("Sechs Kalk abgebaut und am Hafen zwei Schleusenhalterungen gecraftet.")

    def swim_above(self,x,y):
        at=self.state()["position"]
        if at["y"]>12.06:
            self.move(0,-1,"p.position.y<12.03")
        for _ in range(5):
            current=self.state()["position"]["x"]
            if abs(current-x)<0.12:
                break
            direction=1 if x>current else -1
            if self.mobile:
                # Weniger Ausschlag, damit die Figur beim Loslassen nicht am Kalk vorbeigleitet.
                with self.hold(direction,0):
                    anchor=(110,285)
                    self.touch("touchMove",1,(anchor[0]+22*direction,anchor[1]))
                    self.wait(f"(p.position.x-{x-0.05*direction})*{direction}>=0")
            else:
                self.walk(x-0.14*direction)
            self.page.wait_for_timeout(200)
        if self.state()["position"]["y"]<y-0.1:
            self.move(0,1,f"p.position.y>{y-0.1}",timeout=6500)

    def down_shaft(self):
        x = self.state()["position"]["x"]
        if x < 61 or x >= 62:
            direction = 1 if x < 61 else -1
            self.move(direction, 1, "p.pose==='climb' && p.position.y>8.3")
        self.move(0,1,"p.position.y>=22.95")

    def up_shaft(self):
        self.line_up(61.5)
        self.move(0,-1,"p.position.y<=8.03")

    def lower(self):
        if not self.state()["bag"].get("pickaxe"):
            self.craft("pickaxe")
        self.down_shaft()
        for x, pickup in [(56, "kalk-an-der-rippe-ost"), (55, "kalk-an-der-rippe-west")]:
            if not self.page.evaluate("id=>session.state.progress.collectedPickups.includes(id)", pickup):
                self.move(-1, 0, f"f.nearbyObject==={json.dumps(pickup)}")
                if not self.mobile:
                    self.aim(x, 22)
                self.use(pickup)
        if self.mobile:
            self.move(-1, 0, "p.position.x<53.5", "mine")
        else:
            if self.state()["position"]["x"] > 55.55:
                self.move(-1, 0, "p.position.x<55.55")
            for y in (21, 22):
                if self.page.evaluate("y=>session.world.tileAt(54,y)==='brittle-limestone'", y):
                    self.aim(54, y)
                    with self.hold(action="mine"):
                        self.wait(f"session.world.tileAt(54,{y})===null")
        self.report("Losen Kalk aufgenommen und die Rippe mit der Spitzhacke geöffnet.")
        self.move(-1,0,"f.nearbyObject==='riffschleuse'")
        self.use("riffschleuse")
        panel=self.button(".sluice")
        repair=panel.get_by_role("button",name="Reparieren",exact=True)
        expect(repair).to_be_enabled()
        self.page.wait_for_timeout(450)
        self.tap(repair)
        self.wait("s.progress.repairedSluices.includes('riffschleuse')")
        lever=panel.get_by_role("button",name="Hebel umlegen",exact=True)
        expect(lever).to_be_visible()
        self.page.wait_for_timeout(450)
        self.tap(lever)
        confirm=panel.get_by_role("button",name="Meer absenken",exact=True)
        expect(confirm).to_be_visible()
        self.page.wait_for_timeout(450)
        self.tap(confirm)
        self.wait("s.water.lowering!==null && s.water.lowering.elapsedSeconds>0")
        self.wait("s.water.lowering===null && s.water.surfaceY===31", 180000)
        self.wait("!session.world.isUnderWater(p.position.x,p.position.y-1)")
        self.report("Schleuse repariert und bestätigt; Wasser live bis zum Endpegel gesunken.")

    def walk_steps(self, target):
        direction = 1 if target > self.state()["position"]["x"] else -1
        for _ in range(52):
            if (self.state()["position"]["x"]-target)*direction >= 0:
                return
            with self.hold(direction,0,"jump"):
                with suppress(TimeoutError):
                    self.page.wait_for_function(
                        "([x,d])=>(session.state.players[0].position.x-x)*d>=0",
                        arg=[target,direction], timeout=440, polling=25,
                    )
            self.page.wait_for_timeout(85)
        raise AssertionError(f"Stufen bei {target}: {self.state()}")

    def director_and_dry_reef(self):
        director_done = self.page.evaluate(
            "session.state.progress.quests.some(q=>q.quest==='herr-direktor' && q.status==='done')"
        )
        if not director_done:
            rescued = self.page.evaluate("session.state.progress.decisions['direktor-geborgen']==='ja'")
            if not rescued:
                if self.state()["position"]["x"] > 14.3:
                    self.walk_steps(13.75)
                if self.state()["focus"]["nearbyObject"] != "direktor-riffbecken":
                    self.line_up(13.55)
                    self.move(0,1,"f.nearbyObject==='direktor-riffbecken'",timeout=9000)
                for _ in range(2):
                    self.use("direktor-riffbecken")
                    if self.button(".dialog").is_visible():
                        self.dialogue()
                    if self.page.evaluate("session.state.progress.decisions['direktor-geborgen']==='ja'"):
                        break
                self.wait("s.progress.quests.some(q=>q.quest==='herr-direktor' && q.step==='umsetzen')")
                self.walk_steps(27.5)
            if self.state()["position"]["y"] > 8.15:
                self.up_shaft()
            if self.state()["focus"]["nearbyObject"] != "direktor-hafenbecken":
                self.move(1,0,"f.nearbyObject==='direktor-hafenbecken'","jump")
            self.use("direktor-hafenbecken")
            if self.button(".dialog").is_visible():
                self.dialogue()
            self.wait("s.progress.quests.some(q=>q.quest==='herr-direktor' && q.status==='done')")
        self.wait("s.progress.quests.some(q=>q.quest==='ein-zug-pro-tag' && q.status==='done')",180000)
        self.report("Beide Nebenquests im Prototyp abgeschlossen.")
        self.walk_steps(92.25)
        self.line_up(92.5)
        self.move(0,1,"p.position.y>26.9")
        self.walk_steps(87.55)
        for _ in range(2):
            if self.page.evaluate("session.state.progress.endedDialogs.includes('veit-handschuh')"):
                break
            self.use("fundort-veit")
            self.dialogue()
        self.wait("s.progress.foundVoices.includes('veit') && !session.world.isUnderWater(p.position.x,p.position.y-1)")
        self.wait("s.progress.endedDialogs.includes('veit-handschuh') && s.progress.quests.some(q=>q.quest==='riffschleuse-absenken' && q.status==='done')")
        self.report("Das trockene Riff zu Fuß erkundet und die Seite bei Veit gelesen.")

    def save_check(self):
        self.wait("!p.talk && p.pose==='idle'")
        saves_seen=self.page.evaluate("k3Events.filter(event=>event.type==='gameSaved').length")
        self.wait(f"k3Events.filter(event=>event.type==='gameSaved').length>{saves_seen}", 30000)
        pose_before=self.state()["position"]
        slot = self.page.evaluate("saves.slot")
        backups = self.page.evaluate("saves.backups()")
        assert backups, "Die Sicherung vor der Schleuse fehlt."
        before=self.page.evaluate("""() => ({seed:session.state.seed,pegel:session.state.water.surfaceY,
            quests:session.state.progress.quests,bag:session.state.players[0].inventory.counts,
            tiles:session.state.tileChanges})""")
        self.page.reload(wait_until="domcontentloaded",timeout=60000)
        self.enter_selected_slot()
        self.ready()
        self.wait("p.position && s.water.surfaceY===31", 60000)
        assert self.page.evaluate("saves.slot") == slot
        after=self.page.evaluate("""() => ({seed:session.state.seed,pegel:session.state.water.surfaceY,
            quests:session.state.progress.quests,bag:session.state.players[0].inventory.counts,
            tiles:session.state.tileChanges})""")
        assert after==before,(before,after)
        assert abs(self.state()["position"]["x"]-pose_before["x"])<0.25
        if self.mobile:
            self.tap(self.button(".menu-button"))
        else:
            self.page.keyboard.press("Escape")
            self.tap(self.button(".pause .section-tab[data-section=saves]"))
        backup=self.button(".pause .older button").first
        expect(backup).to_be_visible()
        self.tap(backup)
        self.tap(self.page.get_by_role("button",name="Zurückkehren",exact=True))
        self.wait("s.water.surfaceY===11 && !s.water.lowering && s.progress.repairedSluices.includes('riffschleuse') && !s.progress.openedSluices.includes('riffschleuse')", 120000)
        self.ready()
        assert self.page.evaluate("saves.slot") == slot
        assert self.page.evaluate("saves.backups()") == backups
        self.report("Fortschritt nach Neuladen erhalten. Sicherung vor der Schleuse geladen: hoher Pegel, reparierte und geschlossene Schleuse.")

    def snapshot(self, name):
        self.output.mkdir(parents=True, exist_ok=True)
        self.page.screenshot(path=self.output / f"{self.label}-{name}.png")

    def progress(self, name):
        self.output.mkdir(parents=True, exist_ok=True)
        entries = self.page.evaluate("""async () => {
            const archive = {"tiefstand.spielstand": await saves.exportSave().text()};
            const backups = saves.backups().toReversed();
            if (backups.length > 0) {
                // Das tragbare Zwischenformat kann F8 beim Fortsetzen wieder einlesen.
                const { createSaveStore } = await import("/src/engine/saveStore.ts");
                const { unpack } = await import("/src/engine/packing.ts");
                const store = createSaveStore(() => indexedDB);
                for (const [index, {id}] of backups.entries()) {
                    const data = await store.backup(id);
                    if (data) archive[`tiefstand.sicherung.${index + 1}`] = await unpack(data);
                }
            }
            return archive;
        }""")
        (self.output / f"{self.label}-{name}.json").write_text(json.dumps(entries), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:4231/")
    parser.add_argument("--spielstand", type=Path, help="Mit einem erspielten Zwischenstand fortsetzen")
    steps = {
        "buendel": "faint_and_recover",
        "kalk": "limestone",
        "schleuse": "lower",
        "trocken": "director_and_dry_reef",
        "sicherung": "save_check",
    }
    parser.add_argument("--ab", choices=steps, default="buendel", help="Erster Abschnitt beim Fortsetzen")
    parser.add_argument("--canvas", action="store_true", help="Phasers Canvas-Fallback verwenden")
    parser.add_argument("--browser", default="/usr/bin/chromium")
    parser.add_argument("--output", type=Path, default=Path("/tmp/tiefstand-k3"))
    parser.add_argument("--format", choices=("pc","handy","beide"), default="pc")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=args.browser,
            args=["--disable-webgl"] if args.canvas else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        for mobile in (False, True):
            if (mobile and args.format=="pc") or (not mobile and args.format=="handy"):
                continue
            start_save = args.spielstand.read_text(encoding="utf-8") if args.spielstand else None
            game = Game(browser, args.url, mobile, args.output, start_save)
            try:
                if start_save:
                    game.ready()
                    game.record_events()
                else:
                    game.intro()
                    game.chess_and_radio()
                    game.wood_and_build()
                    game.progress("bau")
                first = list(steps).index(args.ab) if start_save else 0
                for name, operation in list(steps.items())[first:]:
                    getattr(game, operation)()
                    game.progress(name)
                assert not game.errors, game.errors
            except Exception as error:
                game.report(f"Fehler: {error}; Browser: {game.errors}")
                with suppress(Exception):
                    game.progress("fehler")
                with suppress(Exception):
                    game.snapshot("fehler")
                raise
            finally:
                game.page.close()
        browser.close()


if __name__ == "__main__":
    main()
