# Entwurf für Tasche und Craften (M22)

Die Bilder in diesem Ordner sind über das laufende Spiel gezeichnet, mit den echten Farben, Schriften und Symbolen. Im Spiel selbst ist noch nichts davon.

| Bild | Zeigt |
|---|---|
| `tasche-anfang-*.webp`, `craften-anfang-*.webp` | Erster Tag, in 1920 × 1080 und 1366 × 768 |
| `tasche-spaeter-*.webp`, `craften-spaeter-*.webp` | Weit im Spiel, nur Dinge aus dem Riff und Platzhalter ohne Namen |
| `nah-*.webp` | Nur das Fenster, groß genug fürs Handy. `heute-und-neu`: links der Stand in `main`, rechts der Entwurf |

**Echt** sind Schaden, Tempo und Reichweite der Waffen, der Luftvorrat und die Kosten der Rezepte. **Ausgedacht** sind Mengen, Fundorte, das Licht der Laterne und Härte und Tempo der Hacke. Die Symbole für Werkplätze, Wände, Tür, Geländer, Laterne, Wegzeichen und Truhe sind Platzhalter, die richtigen kommen mit M23.

## Quelltext der Bilder

Läuft in der Seite über dem Dev-Server, während das Fenster offen ist, und wird mit `entwurf({ page: "bag" | "craft", late, pick })` aufgerufen.

```js
// Läuft in der Seite. Legt den Entwurf über das laufende Spiel, mit den echten Bildern, Farben und Schriften.
window.entwurf = async ({ page, late, pick, amount = "×1" }) => {
  const [{ art }, icons, signs, dom] = await Promise.all(["/src/art/index.ts", "/src/art/icons.ts", "/src/ui/signs.ts", "/src/ui/dom.ts"].map((p) => import(p)));
  const { el, sizedArt } = dom, content = session.content, big = innerWidth >= 1700;

  /* ---- Bilder ---- */
  const C = { k: 0x24191a, w: 0xe2c79b, m: 0xa97b4f, d: 0x7d5838, o: 0x4a3325, l: 0xf0e4c8, c: 0xccba98, s: 0x9b8d72, i: 0x8fa3a5, g: 0x56666f, G: 0x333e4a, b: 0x4fa9bd, y: 0xffce70, Y: 0xfff1b8, r: 0xc4683e, f: 0xdcd3ba, z: 0xd0664a, h: 0xf7d0a6, e: 0x58b27c };
  const NEW = {
    "lime-wall": ["............", "kkkkkkkkkkkk", "kllllkllllck", "klcccklcccsk", "kcccskcccssk", "kkkkkkkkkkkk", "kllkllllkllk", "klcklcccklck", "kcskcccskcsk", "kkkkkkkkkkkk", "............", "............"],
    "wood-wall": ["kkkkkkkkkkkk", "kwwkwwkwwkwk", "kwmkwmkwmkmk", "kwmkwmkwmkmk", "kddddddddddk", "kwmkwmkwmkmk", "kwmkwmkwmkmk", "kwmkwmkwmkmk", "kddddddddddk", "kwmkwmkwmkmk", "kmdkmdkmdkdk", "kkkkkkkkkkkk"],
    door: ["..kkkkkkkk..", "..kwmwmwmk..", "..kwmwmwmk..", "..kddddddk..", "..kwmwmwmk..", "..kwmwmwyk..", "..kwmwmwyk..", "..kwmwmwmk..", "..kddddddk..", "..kwmwmwmk..", "..kmdmdmdk..", "..kkkkkkkk.."],
    railing: ["............", "............", "kkkkkkkkkkkk", "kwwwwwwwwwwk", "kkkkkkkkkkkk", ".kmk.kmk.kmk", ".kmk.kmk.kmk", "kkkkkkkkkkkk", "kmmmmmmmmmmk", "kkkkkkkkkkkk", ".kdk.kdk.kdk", ".kkk.kkk.kkk"],
    lantern: [".....kk.....", "....k..k....", "...kkkkkk...", "..kiiiiggk..", "..kkkkkkkk..", "..kyyYYyrk..", "..kyYYYYyk..", "..kyYYYYyk..", "..kryYYyrk..", "..kkkkkkkk..", "..kiigggGk..", "..kkkkkkkk.."],
    waymark: ["............", ".kkkkkkkk...", ".kllllllkk..", ".klccrccclk.", ".klcrrrccclk", ".klccrccclk.", ".kssssssk...", ".kkkkkkkk...", "....kmk.....", "....kmk.....", "...kcckk....", "..kkkkkkk..."],
    chest: ["............", ".kkkkkkkkkk.", "kwwwwwwwwwwk", "kwmmmmmmmmdk", "kmddddddddok", "kkkkkyykkkkk", "kwmmkyykmmdk", "kwmmmkkmmmdk", "kwmmmmmmmmdk", "kddddddddook", "kkkkkkkkkkkk", "............"],
    bench: ["............", ".....kkkk...", "....kiiigk..", ".....kkmk...", "kkkkkkkkkkkk", "kwwwwwwwwwwk", "kddddddddddk", "kkkkkkkkkkkk", ".kmk....kmk.", ".kmk....kmk.", ".kdk....kdk.", ".kkk....kkk."],
    kitchen: ["...e..e.....", "....e..e....", "..kkkkkkkk..", ".kkiiiiggkk.", "..kiiigggk..", "...kkkkkk...", "kkkkkkkkkkkk", "kllkllllkllk", "klck.yr.kcsk", "kcskyYykkcsk", "kcskkkkkkcsk", "kkkkkkkkkkkk"],
    sewing: ["..kk........", ".kfwk...kk..", ".kfwkkkkfik.", "..kk.kfffikk", "kkkkkffffffk", "kwwwwkffffwk", "kddddkfffkdk", "kkkkkkkffkkk", ".kmk...kkmk.", ".kmk....kmk.", ".kdk....kdk.", ".kkk....kkk."],
    hand: ["............", "...kk.kk....", "..khkhhkkk..", "..khkhhkhk..", "..khkhhkhkk.", "..khhhhhhkhk", "kkkhhhhhhhhk", "khkhhhhhhhhk", "khhhhhhhhhk.", ".khhhhhhhhk.", "..kkhhhhkk..", "....kkkk...."],
    "ledge-clamp": ["....kkkk..ee", "...ksiigkee.", "...kikkgee..", ".kkkiiggkkk.", "ksiiiiiiiggk", "khzzkkkkzzdk", "khzk....kzdk", "khzk....kzdk", "khzzk..kzzdk", ".khzk..kzdk.", ".kkhk..kdkk.", "...kk..kk..."],
    "deflector-wedge": ["....kkkk....", "....khzk....", "....kzzk....", "....kzzk....", "...khzzdk...", "...kzzzdk...", "...hzkkzd...", "..khzllzdk..", "..kzklcskdk.", ".khzklcskzdk", "khzkllcsskzk", "kkkkkkkkkkkk"],
  };
  const SHAPES = [
    ["............", "...######...", "..########..", ".##########.", ".##########.", ".##########.", ".##########.", "..########..", "...######...", "....####....", "...######...", "............"],
    ["..........##", ".........###", "........###.", ".......###..", "......###...", ".##..###....", ".######.....", "..####......", "..#####.....", ".###.##.....", "###.........", "##.........."],
    ["............", "..########..", ".##########.", ".##########.", ".##########.", "..########..", "...######...", "..########..", ".##########.", ".##########.", "..########..", "............"],
    ["....####....", "....####....", "...######...", "..########..", ".##########.", ".##########.", ".##########.", ".##########.", ".##########.", "..########..", "...######...", "............"],
  ];
  const image = (rows, colorOf) => { const w = rows[0].length, data = new Uint8ClampedArray(w * rows.length * 4); rows.forEach((row, y) => [...row].forEach((c, x) => { const v = colorOf(c); if (v !== undefined) data.set([v >> 16, (v >> 8) & 255, v & 255, 255], (y * w + x) * 4); })); return { width: w, height: rows.length, data }; };
  const picture = (id, cls = "") => {
    if (id.startsWith("?")) return sizedArt(image(SHAPES[+id[1] || 0], (c) => (c === "#" ? 0x45606b : undefined)), `picture shade ${cls}`);
    if (NEW[id]) return sizedArt(image(NEW[id], (c) => C[c]), `picture ${cls}`);
    return sizedArt(icons.drawItem(content.items.find((i) => i.id === id)), `picture ${cls}`);
  };
  const sign = (id, on) => sizedArt(signs.drawSign(id, on ? [243, 234, 212] : [203, 178, 135]), "sign");
  const key = (k) => el("kbd", "", k);
  const NAMES = { "lime-wall": "Kalkwand", "wood-wall": "Holzwand", door: "Tür", railing: "Geländer", lantern: "Laterne", waymark: "Wegzeichen", chest: "Truhe", bench: "Werkbank", kitchen: "Küche", sewing: "Nähtisch", hand: "Hand", "ledge-clamp": "Hangklemme", "deflector-wedge": "Prallkeil" };
  const name = (id) => NAMES[id] ?? content.texts.items[id].name;
  const text = (id) => ({ lantern: "Wartet draußen auf dich. Beschwert sich nie." })[id] ?? content.texts.items[id].description;

  /* ---- Daten ---- */
  const have = late
    ? { pickaxe: 1, bucket: 1, "ledge-clamp": 1, "deflector-wedge": 1, "boat-hook": 1, "salt-hammer": 1, harpoon: 1, "algae-soup": 3, ladder: 8, "plank-platform": 14, "reef-block": 6, "lime-wall": 12, "wood-wall": 5, door: 2, railing: 4, lantern: 1, waymark: 6, chest: 1, "rest-place": 1, limestone: 34, driftwood: 21, "scrap-metal": 7, sailcloth: 5, "algae-fiber": 11, "coral-fragment": 9, salt: 12, "shell-shard": 2, "crab-claw": 1, "venom-sac": 2 }
    : { pickaxe: 1, ladder: 2, driftwood: 3, limestone: 4, "algae-fiber": 1 };
  const chest = late ? { "scrap-metal": 4, "algae-fiber": 6, limestone: 40 } : {};
  const groups = late
    ? [["tool", "Werkzeug", ["pickaxe", "bucket", "ledge-clamp", "deflector-wedge", "?0"]], ["weapon", "Waffen", ["boat-hook", "salt-hammer", "harpoon"]], ["food", "Essen", ["algae-soup", "?2"]],
       ["building", "Bauteile", ["ladder", "plank-platform", "lime-wall", "wood-wall", "door", "railing", "lantern", "waymark", "chest", "rest-place"]],
       ["material", "Material", ["limestone", "driftwood", "scrap-metal", "sailcloth", "algae-fiber", "coral-fragment", "salt", "shell-shard", "crab-claw", "venom-sac", "?3", "?0"]]]
    : [["tool", "Werkzeug", ["pickaxe"]], ["building", "Bauteile", ["ladder"]], ["material", "Material", ["driftwood", "limestone", "algae-fiber"]]];
  const onBar = late ? { pickaxe: 1, "salt-hammer": 0, "boat-hook": 2, harpoon: 3, "plank-platform": 4, "algae-soup": 5, ladder: 6 } : { pickaxe: 1, ladder: 4 };

  /* ---- Rahmen: die Kopfzeile kommt vom echten Fenster ---- */
  document.querySelector(".mock")?.remove(); document.querySelector("#entwurf")?.remove();
  const real = document.querySelector(".desk:not(.mock)"); real.style.display = "";
  const desk = real.cloneNode(true); desk.classList.add("mock");
  const from = real.querySelectorAll("canvas"); desk.querySelectorAll("canvas").forEach((c, i) => c.getContext("2d").drawImage(from[i], 0, 0));
  real.style.display = "none"; real.after(desk);
  const line = desk.querySelector(".scale-line"); let host = line.parentElement;
  while (line.nextSibling) line.nextSibling.remove();
  for (const n of desk.querySelectorAll(".new-dot")) n.remove();
  const css = document.head.appendChild(el("style", "")); css.id = "entwurf"; css.textContent = CSS;
  const row = (cls, ...c) => el("div", cls, ...c.filter(Boolean));

  /* ---- Rechte Seite ---- */
  const head = (id, note) => row("about", row("portrait", picture(id)), row("", el("h2", "name", name(id)), el("p", "", text(id)), el("p", "much", note)));
  const title = (words, ...rest) => el("h2", "part", el("span", "", words), ...rest);
  /** Werte: Balken, Zahl und Unterschied. Der Strich im Balken ist das Getragene. */
  const values = (against, rows) => row("values", rows.length > 1 ? title("Werte", against ? el("em", "", against) : "") : "", ...rows.map(([label, part, old, value, diff]) => {
    const bar = row("bar", el("i", "")); bar.style.setProperty("--full", `${part * 100}%`); if (old !== null) { const m = el("u", ""); m.style.left = `${old * 100}%`; bar.append(m); }
    const d = el("small", diff ? (diff[0] === "+" ? "up" : "down") : "", diff ? `${diff[0] === "+" ? "▲" : "▼"} ${diff.slice(1)}` : "");
    return row("value", el("span", "", label), bar, el("b", "", value), d);
  }));
  const special = (icon, words) => row("special", sign(icon), el("span", "", words));
  const cost = (id, need, where, keyed) => {
    const bag = have[id] ?? 0, box = chest[id] ?? 0, ok = bag + box >= need;
    const w = where ?? (box ? `Tasche ${bag}, Lager ${box}` : "");
    return row(`cost ${ok ? "" : "short"}`, picture(id), row("", el("strong", "", name(id)), w ? el("small", "", w) : ""), keyed ? key("K") : el("span", ""), el("b", "", `${bag + box}/${need}`));
  };
  const use = (id, need, stand, ok) => row(`use ${ok ? "at-hand" : ""}`, picture(id), row("", el("strong", "", name(id)), el("small", "", stand)), el("b", "", `×${need}`));
  const act = (k, words, ready = true) => row(`do ${ready ? "ready" : ""}`, key(k), el("span", "", words));
  const digits = (list) => row("digits", ...list.map((n) => { const k = key(n); if (!late && n === "1") k.className = "here"; return k; }), el("small", "", "legt es auf diesen Platz"));

  const rightOfBag = {
    driftwood: () => [head("driftwood", "3 in der Tasche"),
      row("found", sign("search"), row("", el("strong", "", "Zuletzt gefunden"), el("small", "", "Unter dem Steg, 9 Schritte links")), key("K")),
      row("uses", title("Brauchst du für", key("N")), use("ladder", 1, "Alles beisammen", true), use("plank-platform", 2, "Alles beisammen", true), use("pickaxe", 1, "Hast du schon"), use("salt-hammer", 2, "Alles beisammen, geht nur im Haus", true), use("bucket", 1, "Es fehlt: 1 Wrackblech"), use("boat-hook", 2, "Es fehlt: 2 Wrackblech"), use("sewing", 4, "Es fehlt: 1 Treibholz, 2 Segeltuch"), use("chest", 4, "Es fehlt: 1 Treibholz"))],
    pickaxe: () => [head("pickaxe", "Trägst du."),
      values("", [["Härte", 0.25, null, "1", ""], ["Tempo", 0.4, null, "0,8 s", ""], ["Reichweite", 0.35, null, "2 Felder", ""]]),
      row("reach", title("Schafft"), row("line", ...["limestone", "coral-fragment", "algae-fiber"].map((id) => row("piece", picture(id), el("span", "", name(id)))))),
      row("reach", title("Noch zu hart"), row("line", row("piece dim", picture("?0")), row("piece dim", picture("?3")), row("piece dim", picture("?2")))),
      row("steps only-big", title("Verbessern"), row("grade", el("i", ""), row("", el("strong", "", "Die nächste Hacke"), el("small", "", "Den Stoff dafür kennst du noch nicht")), row("shape", picture("?1")))),
      act("E", "Schon in der Hand", false), digits(["1"])],
    "salt-hammer": () => [head("salt-hammer", "In der Tasche."),
      values("gegen Bootshaken", [["Schaden", 0.55, 0.3, "22", "+10"], ["Schwer", 0.75, 0.3, "30", "+18"], ["Tempo", 0.32, 0.62, "0,9 s", "-0,45 s"], ["Reichweite", 0.4, 0.6, "2 Felder", "-1"]]),
      special("weapon", "Bricht Krusten, wirft um"),
      row("steps", title("Verbessern"),
        row("grade only-big", el("i", "on"), row("", el("strong", "", "Wie gebaut"), el("small", "", "Hast du."))),
        row("grade up-next", el("i", ""), row("", el("strong", "", "Erste Stufe"), el("small", "", big ? "Ein Viertel mehr Schaden, holt schneller aus" : "+¼ Schaden, schneller")), price(["limestone", 3], ["shell-shard", 1])),
        row("grade", el("i", ""), row("", el("strong", "", "Zweite Stufe"), el("small", "", "Eine von zwei Eigenschaften")), row("line", row("shape only-big", picture("?2")), row("shape", picture("?3"))))),
      act("E", "In die Hand"), digits(["2"])],
  };

  /* ---- Tasche ---- */
  const bagPage = () => {
    const figure = art.drawPlayer("idle", { slot: 0, local: true })[0];
    const slot = (label, id, shape) => row("slot-of", row(`cell ${id ? "" : "wear"}`, id ? picture(id) : shape), el("small", "", label));
    const free = (rows) => sizedArt(image(rows, (c) => (c === "#" ? 0xcbb287 : undefined)), "picture");
    const place = (id) => sizedArt(signs.drawPlace(id), "picture");
    const AIR = ["............", "....####....", "..##....##..", ".#........#.", ".#..#.....#.", "#..#.......#", "#..........#", ".#........#.", ".#........#.", "..##....##..", "....####....", "............"];
    const LIGHT = ["............", ".....##.....", ".#...##...#.", "..#......#..", "....####....", "...######...", ".#.######.#.", "...######...", "....####....", "..#......#..", ".#...##...#.", ".....##....."];
    const who = row("who",
      row("flank", slot("Kopf", late && "?2", place("helmet")), slot("Schultern", late && "?0", place("jacket"))),
      row("stand", sizedArt(figure, "me"), row("ground")),
      row("flank", slot("Luft", late && "air-pouch", free(AIR)), slot("Licht", late && "?3", free(LIGHT))),
      row("numbers-of", el("span", "", el("b", "", "100"), " Leben"), el("span", "", el("b", "", late ? "45 s" : "30 s"), " Luft")));
    const sort = row("sort", key("O"), ...["Gruppe", "Neu", "Name", "Menge"].map((w, i) => el("span", i ? "" : "on", w)));
    const cells = row("things-of", ...groups.map(([id, words, items]) => row(`pack n${Math.min(5, items.length)} ${!late && items.length === 1 ? "half" : ""}`, el("h2", "", sign(id), words), row("cells", ...items.map((i) => {
      const c = row(`cell ${i === pick ? "selected" : ""} ${(late ? i === "boat-hook" : i === "pickaxe") ? "in-hand" : ""}`, picture(i));
      const n = i[0] === "?" ? "" : have[i]; if (n > 1) c.append(el("span", "count", String(n)));
      if (onBar[i]) c.append(key(String(onBar[i])));
      if ((late && (i === "venom-sac" || i === "waymark")) || (!late && i === "algae-fiber")) c.append(el("i", "new-dot"));
      return c;
    })))));
    const soon = late ? "" : row("soon", title("Fast beisammen"), ...[["rest-place", "Es fehlt: 1 Segeltuch", 3, 4], ["kitchen", "Es fehlen: 2 Kalk, 2 Wrackblech", 4, 8]].map(([id, w, on, all]) => row("use", picture(id), row("", el("strong", "", name(id)), el("small", "", w)), row("pegs", ...Array.from({ length: all }, (_, i) => el("i", i < on ? "on" : ""))))));
    return row("two bag-two", row("left", who, sort, cells, soon), row("right", ...rightOfBag[pick]()));
  };

  /* ---- Craften ---- */
  const station = (id, state, ...rest) => row(`station ${state}`, picture(id), row("", el("strong", "", id[0] === "?" ? "" : name(id)), ...rest));
  const price = (...list) => row("line", ...list.map(([id, n]) => row("price", picture(id), el("b", "", String(n)))));
  const recipe = (id, times, state, extra) => row(`recipe ${state}`, picture(id), el("strong", "", name(id)), times ? el("span", "times", times) : "", extra);
  const unknown = (n) => row("unknown", ...Array.from({ length: n }, (_, i) => row("shape", picture(`?${(i + n) % 4}`))));
  const section = (id, words, ...rows) => [el("h2", "", sign(id), words), ...rows];
  const craftPage = () => {
    const stations = row("stations", station("hand", "stands", el("small", "", "überall")), station("bench", "stands", el("small", "", "steht")),
      ...(late ? [station("kitchen", "stands", el("small", "", "steht")), station("sewing", "stands", el("small", "", "steht")), station("?0", "hidden-one", el("small", "", "später"))]
        : [station("sewing", "wanted", price(["driftwood", 4], ["sailcloth", 2])), station("kitchen", "open", price(["limestone", 6], ["scrap-metal", 2])), station("?0", "hidden-one", el("small", "", "später"))]));
    const filters = row("filters-of", ...["now", "tool", "diving", "weapon", "building", ...(late ? ["food"] : []), "furniture", "material"].map((id) => row("filter", sign(id))), key("N"));
    const list = row("list-of", ...(late
      ? [...section("now", "Sofort craftbar", recipe("lantern", "", "ready selected"), recipe("lime-wall", "×2", "ready"), recipe("door", "", "ready"), recipe("waymark", "×3", "ready"), recipe("chest", "", "ready")),
         ...section("tool", "Werkzeug", recipe("deflector-wedge", "hast du", ""), unknown(2)), ...section("weapon", "Waffen", unknown(3)), ...section("building", "Bauteile", recipe("railing", "×2", ""))]
      : [...section("now", "Sofort craftbar", recipe("ladder", "×2", "ready"), recipe("plank-platform", "×2", "ready"), recipe("salt-hammer", "", "ready")),
         ...section("diving", "Luft und Tauchen", recipe("air-pouch", "", "selected"), unknown(3)), ...section("tool", "Werkzeug", recipe("bucket", "", ""), unknown(2)), ...section("weapon", "Waffen", recipe("boat-hook", "", ""), recipe("harpoon", "", ""), unknown(3))]));
    const marks = row("marks-of", row("", sign("star"), el("span", "", "Liebling"), key("G")), row("", sign("pin"), el("span", "", "Anheften"), key("H")));
    const right = late
      ? [head("lantern", "Du hast 4."), marks,
         row("values", row("value", el("span", "", "Licht"), (() => { const b = row("bar", el("i", "")); b.style.setProperty("--full", "60%"); return b; })(), el("b", "", "6 Felder"), el("small", ""))),
         row("costs-of", cost("scrap-metal", amount === "×5" ? 5 : 1), cost("algae-fiber", amount === "×5" ? 10 : 2)),
         row("row-of-do", row("amounts-of", key("X"), ...["×1", "×5", "Max 8"].map((w) => el("span", w === amount ? "on" : "", w))), act("E", amount === "×5" ? "5 craften" : "Craften")),
         row("left-over", title("Danach bleiben dir"), row("line", row("piece", picture("scrap-metal"), el("span", "", "10 Wrackblech")), row("piece", picture("algae-fiber"), el("span", "", "15 Algenfaser")))),
         row("others", title("Wrackblech brauchst du auch für"), row("line", ...["sluice-bracket", "rest-place"].map((id) => row("piece", picture(id), el("span", "", name(id))))))]
      : [head("air-pouch", "Noch keine."), marks,
         values("", [["Luft", 0.38, 0.25, "45 s", "+15 s"]]),
         row("costs-of", cost("sailcloth", 2, "Unbekannt. Stufe 1, nass", false), cost("algae-fiber", 2, "Zuletzt: 12 Schritte rechts", true)),
         row("first", picture("sewing"), row("", el("strong", "", "Zuerst den Nähtisch"), el("small", "", "Es fehlt: 1 Treibholz, 2 Segeltuch"))),
         act("E", "Craften", false),
         row("others", title("Der Nähtisch öffnet"), row("line", row("piece", sign("diving"), el("span", "", "Luft und Tauchen")), row("piece", sign("clothing"), el("span", "", "Kleidung"))))];
    return row("craft-all", stations, row("two craft-two", row("left", filters, list), row("right", ...right)));
  };
  host.append(page === "bag" ? bagPage() : craftPage());
  const over = (n) => n && [n.className, n.clientHeight, n.scrollHeight, n.scrollWidth - n.clientWidth];
  return { size: desk.getBoundingClientRect().toJSON(), right: over(desk.querySelector(".right")), left: over(desk.querySelector(".left")), list: over(desk.querySelector(".things-of, .list-of")), last: (() => { const r = desk.querySelector(".right"), l = r.lastElementChild; return Math.round(r.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom); })() };
};
const CSS = `
#ui .mock { --cell: 40px; --cell-gap: 6px; height: min(500px, calc(var(--vh) - var(--top) - var(--bottom) - 156px)); max-height: none; display: flex; flex-direction: column; }
.mock .two { flex: 1; min-height: 0; display: grid; gap: var(--gap); grid-template-columns: 246px minmax(0, 1fr); }
.mock .craft-two { grid-template-columns: 196px minmax(0, 1fr); }
.mock .craft-all { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.mock .things-of { scrollbar-gutter: stable; } .mock .left, .mock .right { box-sizing: border-box; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden; padding: 3px; }
.mock .right { gap: 8px; } .mock .right > * { flex: none; }
.mock .picture { --dot: var(--icon); flex: none; display: block; }
#ui .mock h2.part { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; color: var(--line-text); }
.mock h2.part span { flex: 1; } .mock h2.part em { font-style: normal; font-weight: 500; font-size: 12px; color: var(--salt-dim); } .mock h2.part kbd { position: static; }
#ui .mock small { font-size: 12px; line-height: 1.25; color: var(--salt-dim); }
#ui .mock kbd { position: static; flex: none; }
/* Kopf */
.mock .about { display: flex; gap: 12px; } .mock .about > :last-child { display: grid; gap: 4px; align-content: start; justify-items: start; min-width: 0; }
#ui .mock .portrait { --frame: var(--line-dim); padding: 6px; background: var(--panel); box-shadow: var(--edge); align-self: start; } .mock .portrait .picture { --dot: var(--p4); }
#ui .mock .name { font: 400 var(--t2)/1 var(--pixel); color: var(--salt); } #ui .mock .about p { font-size: 13px; line-height: 1.3; } #ui .mock .about .much { color: var(--salt-dim); }
/* Figur */
.mock .who { flex: none; display: grid; grid-template-columns: 52px 1fr 52px; gap: 6px 8px; margin-bottom: 8px; }
.mock .flank { display: grid; gap: 6px; justify-items: center; } .mock .slot-of { display: grid; justify-items: center; gap: 4px; } #ui .mock .slot-of small { line-height: 1; font-size: 11.5px; }
#ui .mock .cell { pointer-events: none; } #ui .mock .cell kbd { position: absolute; left: -4px; top: -5px; }
.mock .stand { --frame: var(--line-dim); position: relative; overflow: hidden; background: linear-gradient(#1d4a59 0 34%, #245a66 34% 62%, #2f6d72 62%); box-shadow: var(--edge); display: flex; align-items: flex-end; justify-content: center; margin: 3px; }
.mock .stand .me { --dot: var(--p3); position: relative; z-index: 1; margin-bottom: 9px; } .mock .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 12px; background: #7d5838; box-shadow: inset 0 3px 0 #a97b4f, inset 0 -3px 0 #4a3325; }
.mock .numbers-of { grid-column: 1 / -1; display: flex; justify-content: center; gap: 18px; font-size: 12.5px; color: var(--salt-dim); } .mock .numbers-of b { color: var(--salt); font-size: 14px; }
/* Sortieren */
.mock .sort { flex: none; display: flex; align-items: center; gap: 4px; padding: 5px 0; margin-bottom: 6px; border-top: 2px solid #1d3a47; border-bottom: 2px solid #1d3a47; font-size: 12.5px; color: var(--salt-dim); } .mock .sort span { padding: 2px 6px; } .mock .sort .on, .mock .amounts-of .on { color: var(--salt); background: var(--picked); font-weight: 700; }
.mock .things-of { flex: 0 1 auto; min-height: 0; overflow: hidden auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 9px var(--cell-gap); padding: 5px 3px 3px 4px; margin: -3px; }
.mock .pack { width: calc(5 * var(--cell) + 4 * var(--cell-gap)); } .mock .n1, .mock .n2 { width: calc(2 * var(--cell) + var(--cell-gap)); } .mock .half { width: calc(2.5 * var(--cell) + 1.5 * var(--cell-gap)); } .mock .n3 { width: calc(3 * var(--cell) + 2 * var(--cell-gap)); }
#ui .mock .things-of h2, #ui .mock .list-of h2 { display: flex; align-items: center; gap: 6px; margin: 0 0 6px; color: var(--line-text); white-space: nowrap; }
.mock .cells { display: flex; flex-wrap: wrap; gap: var(--cell-gap); } .mock .cell .new-dot { right: 1px; top: 1px; }
.mock .soon { margin-top: auto; padding-top: 8px; border-top: 2px solid #1d3a47; }
.mock .pegs { display: flex; flex-wrap: wrap; gap: 3px; max-width: 52px; justify-content: flex-end; } .mock .pegs i { width: 8px; height: 8px; box-sizing: border-box; border: 2px solid #7d8b8b; } .mock .pegs .on { background: var(--salt); border-color: var(--salt); }
/* Werte */
.mock .value { display: grid; grid-template-columns: 74px minmax(20px, 1fr) auto 52px; align-items: center; gap: 8px; min-height: 21px; font-size: 13px; } .mock .value b { white-space: nowrap; font-size: 13.5px; text-align: right; min-width: 32px; }
.mock .bar { position: relative; height: 8px; background: #07161f; box-shadow: 0 0 0 1px #44575c; } .mock .bar i { position: absolute; inset: 0 auto 0 0; width: var(--full); background: repeating-linear-gradient(90deg, #8fa9a8 0 6px, #0b1e2a 6px 8px); } .mock .bar u { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--salt); }
#ui .mock .value small { font-weight: 700; text-align: right; white-space: nowrap; } #ui .mock .value .up { color: #7fd6c2; } #ui .mock .value .down { color: #b9bfae; }
.mock .special { display: flex; gap: 8px; align-items: center; font-size: 13px; }
.mock .grade { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 10px; align-items: center; min-height: 34px; } .mock .grade > div:nth-child(2) { display: grid; } .mock .grade strong { font-size: 13.5px; line-height: 1.2; } .mock .grade > i { width: 9px; height: 9px; box-sizing: border-box; border: 2px solid #7d8b8b; } .mock .grade > .on { background: var(--salt); border-color: var(--salt); }
.mock .line { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; } .mock .price { display: flex; align-items: center; gap: 3px; font-size: 13px; } .mock .price .picture, .mock .piece .picture { --dot: var(--p2); }
.mock .uses { flex: 0 1 auto !important; min-height: 0; overflow: hidden auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; padding-right: 6px; } .mock .piece { display: flex; align-items: center; gap: 6px; font-size: 13px; }
/* Knopf */
.mock .do { --frame: #44575c; margin: auto 3px 3px; height: 34px; display: flex; align-items: center; justify-content: center; gap: 9px; background: var(--panel); box-shadow: var(--edge); font-size: 15px; font-weight: 700; color: var(--salt-dim); } .mock .do.ready { --frame: var(--brass); background: #5a3c17; color: var(--salt); }
.mock .digits { display: flex; justify-content: center; align-items: center; gap: 4px; } .mock .digits small { margin-left: 6px; } #ui .mock .here { background: var(--brass); }
/* Enger auf kleinen Bildschirmen */
@media (max-width: 1699px) { .mock .portrait .picture { --dot: var(--p3) !important; } .mock .about { gap: 10px !important; } .mock .only-big, .mock .digits:has(.here) { display: none; } .mock .marks-of { margin-top: -27px; justify-content: flex-end; gap: 10px; } .mock .marks-of > div > span { display: none; } .mock .soon .use:nth-of-type(n + 2) { display: none !important; } .mock .value { grid-template-columns: 68px minmax(20px, 1fr) auto 50px; } .mock .shape { width: 28px; height: 28px; } }
/* Zeilen */
#ui .mock .use, .mock .cost, .mock .found, .mock .first { display: grid; grid-template-columns: var(--icon-width) minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 32px; padding: 1px 0; }
.mock .use > div:nth-child(2), .mock .cost > div, .mock .found > div, .mock .first > div { display: grid; } #ui .mock :is(.use, .cost, .found, .first) :is(strong, b) { font-size: 14px; font-weight: 600; line-height: 1.2; } .mock .use { opacity: 1; } #ui .mock .at-hand small { color: var(--brass); }
.mock .cost { grid-template-columns: var(--icon-width) minmax(0, 1fr) auto auto; } .mock .found { padding: 5px 8px !important; background: var(--panel); } .mock .found .sign { justify-self: center; } .mock .short b { color: var(--salt-dim); } .mock .short .picture { opacity: .55; }
.mock .track { display: flex; align-items: center; gap: 5px; margin-top: 2px; }
.mock .first { background: var(--panel); padding: 5px 8px !important; }
.mock .marks-of { display: flex; gap: 14px; font-size: 13px; color: var(--salt-dim); } .mock .marks-of > div { display: flex; align-items: center; gap: 6px; }
.mock .row-of-do { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: center; } .mock .row-of-do .do { margin: 0 3px 0 0; } .mock .amounts-of { display: flex; align-items: center; gap: 4px; font-size: 13.5px; font-weight: 600; color: var(--salt-dim); } .mock .amounts-of span { text-align: center; padding: 5px 6px; background: var(--panel); }
/* Werkplätze */
.mock .stations { flex: none; display: grid; grid-template-columns: 0.9fr 1.12fr 1.05fr 1.05fr 0.8fr; gap: 7px; padding: 3px; } .mock .station { --frame: #44575c; display: flex; align-items: center; gap: 5px; min-height: 36px; padding: 2px 4px; min-width: 0; } .mock .station .picture { --dot: var(--p2); } .mock .station > div { display: grid; min-width: 0; }
.mock .station strong { font-size: 12.5px; line-height: 1.15; } .mock .stands { background: var(--panel); box-shadow: 0 0 0 2px #44575c; } .mock :is(.wanted, .open) { box-shadow: 0 0 0 2px var(--line-dim); } .mock :is(.wanted, .open) > .picture { opacity: .55; } .mock .wanted { box-shadow: 0 0 0 2px var(--salt); } .mock .hidden-one { box-shadow: 0 0 0 2px #1d3a47; }
.mock .station .line { gap: 2px 5px; flex-wrap: nowrap; } .mock .station .price { gap: 1px; font-size: 12px; } .mock .station .price .picture { --dot: var(--p1); }
/* Liste */
.mock .filters-of { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 2px 8px; } .mock .list-of { min-height: 0; overflow: hidden auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; padding: 3px; margin: 0 -3px; } #ui .mock .list-of h2:not(:first-child) { margin-top: 9px; }
#ui .mock .recipe { box-sizing: border-box; min-height: 32px; gap: 9px; padding: 2px 6px; pointer-events: none; } .mock .recipe strong { font-size: 14.5px; }
.mock .unknown { display: flex; gap: 6px; padding: 4px 6px; } .mock .shape { display: grid; place-items: center; width: 34px; height: 30px; outline: 2px dashed #2b4753; outline-offset: -2px; } .mock .shade { opacity: .8; } .mock .shape .picture { --dot: var(--p2); }
@media (min-width: 1700px) and (min-height: 900px) {
  #ui .mock { --cell: 48px; --cell-gap: 8px; height: 680px; }
  .mock .two { grid-template-columns: 294px minmax(0, 1fr); } .mock .craft-two { grid-template-columns: 236px minmax(0, 1fr); }
  #ui .mock small { font-size: 13px; } .mock h2.part em { font-size: 13px !important; } .mock .right { gap: 12px; } #ui .mock h2.part { margin-bottom: 6px; }
  .mock .portrait .picture { --dot: var(--p7); } #ui .mock .about p { font-size: 14.5px; line-height: 1.35; } .mock .about { gap: 16px; }
  .mock .who { grid-template-columns: 62px 1fr 62px; margin-bottom: 10px; } .mock .stand .me { --dot: var(--p4); } #ui .mock .slot-of small { font-size: 12.5px; } .mock .numbers-of { font-size: 14px; } .mock .numbers-of b { font-size: 16px; }
  .mock .sort { font-size: 14px; } .mock .sort span { padding: 3px 8px; }
  .mock .value { grid-template-columns: 84px minmax(20px, 1fr) auto 66px; min-height: 26px; font-size: 14.5px; } .mock .value b { font-size: 15px; } .mock .bar { height: 10px; }
  .mock .special, .mock .piece, .mock .marks-of { font-size: 14.5px; } .mock .grade strong { font-size: 15px; } .mock .grade { min-height: 44px; } .mock .steps { display: grid; gap: 4px; } .mock .price { font-size: 15px; }
  .mock .do { height: 43px; font-size: 16px; } #ui .mock .use, .mock .cost { min-height: 43px; gap: 14px; } #ui .mock :is(.use, .cost, .found, .first) :is(strong, b) { font-size: 16px; }
  .mock .station { min-height: 48px; gap: 9px; padding: 2px 8px; } .mock .station strong { font-size: 14.5px; } .mock .station .price { font-size: 13.5px; } #ui .mock .recipe { min-height: 42px; gap: 12px; } .mock .recipe strong { font-size: 16px; } .mock .shape { width: 46px; height: 42px; } .mock .shape .picture { --dot: var(--p3); } .mock .amounts-of { font-size: 15px; } .mock .pegs i { width: 9px; height: 9px; }
}`;
```
