# Entwurf: Tasche, Truhe und Werkbank (M39, Fenster-Chat)

Nur Bilder, im Spiel ist davon noch nichts. Sie sind über das laufende Spiel gezeichnet, mit seinen echten Farben, Schriften und Symbolen. Die Regeln stehen in `SPIELBUCH.md`, Abschnitt 8 und 9. Was Daniel wählt, steht im PR.

| Bild | Zeigt |
|---|---|
| `fenster-*.webp` | Fassung 1, „Fenster“: eine Mütze wird auf die Figur gezogen |
| `segeltuch-*.webp` | Fassung 2, „Segeltuch“: dasselbe |
| `truhe-fenster-1920.webp`, `truhe-segeltuch-1920.webp` | Truhe neben der Tasche, in beiden Fassungen |
| `werkbank-1920.webp` | Craften an der Werkbank, mit Stufe und Ausbau |
| `ziehen.webp` | Was beim Ziehen passiert, gleich in beiden Fassungen |

**Echt** sind Namen, Beschreibungen, Werte und die Kosten des Bootshakens. **Ausgedacht** sind Mengen, der Preis und die Rezepte der zweiten Stufe (legt Kodo in K23 fest), die Herkunft der Schattenrisse und das Bild vom Seesack. Werkbank und Stufen zeichnet der Grafik-Chat.

## Beide Fassungen

- Acht Fächer nebeneinander. Jede größere Tasche ist genau eine Reihe mehr: 24, 32, 40, später bis 56.
- Beim Ziehen leuchtet der Platz, auf den das Ding passt. Das alte Fach bleibt gestrichelt, bis man loslässt.
- Volle Stapel haben eine gelbe Zahl. Ein Kreuz heißt neu, ein Stern heißt „bleibt beim Sortieren liegen“, die Zahl oben links ist der Platz auf der Schnellleiste.

## Vorbilder

Gelesen wurden Wikis, Artikel und Forenbeiträge, selbst gespielt wurde nichts. Zu den Fenstern von Hytale und Core Keeper war kaum etwas Genaues zu finden.

| Spiel | Übernehmen wir | Lassen wir |
|---|---|---|
| Hytale | Werkplatz am selben Ort ausbauen, Truhen in der Nähe zählen mit, größere Tasche bringt eine Reihe | Der Ausbau verlangt dort etwas, das man vorher nicht sieht. Bei uns steht der ganze Preis von Anfang an da. |
| Vintage Story | Taschen sind Dinge, die man sieht. Rechts nimmt die Hälfte, Umschalt schickt den Stapel weiter. | Mehrere kleine Beutel nebeneinander, kein Sortieren: Dort wünschen es sich Spieler. |
| Terraria | Stern schützt beim Sortieren, Gleiches in die Truhe räumen | Alles auf einmal am Bildschirm |
| Starbound | Figur mit ihren Plätzen neben der Tasche | Fünf getrennte Taschen nach Art |
| Core Keeper | Sortieren und Einräumen auf je einer Taste | |

Quellen: [Hone](https://hone.gg/blog/make-crafting-tables-in-hytale/), [4Netplayers](https://www.4netplayers.com/en/blog/hytale/hytale-workbenches-functions-overview), [GamingBolt](https://gamingbolt.com/?p=636348), [Vintage Story Wiki: Steuerung](https://wiki.vintagestory.at/Controls), [Behälter](https://wiki.vintagestory.at/Container), [Forum: Sortieren](https://www.vintagestory.at/forums/topic/18050-inventory-shorting/), [Terraria Wiki](https://terraria.wiki.gg/wiki/Inventory), [Starbounder](https://starbounder.org/Inventory), [Core Keeper Wiki](https://core-keeper.fandom.com/wiki/Controls) (nur über die Suche).

## Quelltext der Bilder

Läuft in der Seite über dem Dev-Server und wird mit `m39({ view })` aufgerufen: `a`, `b`, `craft`, `chest-a`, `chest-b`, `steps`.

```js
window.m39 = async ({ view }) => {
  const [icons, signs, dom, self] = await Promise.all(["/src/art/icons.ts", "/src/ui/signs.ts", "/src/ui/dom.ts", "/src/art/self.ts"].map((p) => import(p)));
  const el = (tag, cls = "", ...kids) => dom.el(tag, cls, ...kids.filter((k) => k !== undefined && k !== null && k !== false));
  const ui = document.querySelector("#ui"), content = session.content, T = content.texts.items;
  document.querySelector(".m39-host")?.remove();
  const big = innerWidth >= 1700, U = big ? 5 : view === "chest-b" ? 3 : 4;
  const LATER = { "sea-sack": "Seesack" };
  const C = { k: 0x24191a, w: 0xe2c79b, m: 0xa97b4f, d: 0x7d5838, o: 0x4a3325, l: 0xf0e4c8, c: 0xccba98, s: 0x9b8d72, i: 0x8fa3a5, g: 0x56666f, G: 0x333e4a, b: 0x4fa9bd, y: 0xffce70, Y: 0xfff1b8, r: 0xc4683e, f: 0xdcd3ba };
  const DRAWN = {
    "sea-sack": ["....kkkk....", "...kmmmmk...", "....kffk....", "...kfffsk...", "..kffffssk..", "..kffffssk..", "..kmmmmmmk..", "..kffffssk..", "..kffffssk..", "..kmmmmmmk..", "..kfffsssk..", "...kkkkkk..."],
    plan: ["............", ".kkkkkkkkkk.", ".klllllllck.", ".klbbblllck.", ".klblbblbck.", ".klbbblbbck.", ".klllllllck.", ".klbbbbllck.", ".klllllllck.", ".kccccccccck", "..kkkkkkkkk.", "............"],
  };
  // Werkbank, Stufe 1 und 2, 28 mal 18 Punkte. Nur Platzhalter, die richtigen kommen vom Grafik-Chat.
  const BENCH = [
    ["............................", "............................", "............................", "............................", "......kkkkkk................", ".....kiiiiigk.......kkk.....", "......kkkmkk.......kwwwk....", "........kmk........kwwdk....", ".kkkkkkkkkkkkkkkkkkkkkkkkkk.", ".kwwwwwwwwwwwwwwwwwwwwwwwwk.", ".kmmmmmmmmmmmmmmmmmmmmmmmdk.", ".kkkkkkkkkkkkkkkkkkkkkkkkkk.", "..kmdk................kmdk..", "..kmdk................kmdk..", "..kmdkkkkkkkkkkkkkkkkkkmdk..", "..kmmmmmmmmmmmmmmmmmmmmmdk..", "..kmdkkkkkkkkkkkkkkkkkkmdk..", "..kkkk................kkkk.."],
    [".kkkkkkkkkkkkkkkkkkkkkkkkkk.", ".kdodododododododododododok.", ".kdkikdkkkdkmkkdkiikdkykdok.", ".kdkikokikokmkokkiikokykook.", ".kdkgkdkikdkmkkdkmkkdkkkdok.", ".kokmkokmkokkkkokmkkokkkook.", ".kdkmkdkmkddddddkmkddddddok.", ".kokkkokkkoookkkkkkooookkkk.", ".kkkkkkkkkkkkiiigkkkkkkiiik.", ".kwwwwwwwwwwwwkkwwwwwwwkgwk.", ".kmmmmmmmmmmmmmmmmmmmmmmmdk.", ".kiikkkkkkkkkkkkkkkkkkkkiik.", "..kmdk.kkkkkkkk.......kmdk..", "..kmdk.kwwwwwdk.kkkk..kmdk..", "..kmdkkkmmymmdkkkiigkkkmdk..", "..kmmmmkkkkkkkmmmggkmmmmdk..", "..kmdkkkkkkkkkkkkkkkkkkmdk..", "..kkkk................kkkk.."],
  ];
  const raster = (w, h, dot, paint, cls = "") => { const c = el("canvas", `px ${cls}`); c.width = w; c.height = h; c.style.cssText = `width:${w * dot}px;height:${h * dot}px`; paint(c.getContext("2d")); return c; };
  const rows = (r, dot, colorOf = (c) => C[c], cls) => raster(r[0].length, r.length, dot, (x) => r.forEach((row, yy) => [...row].forEach((c, xx) => { const v = colorOf(c); if (v !== undefined) { x.fillStyle = `#${v.toString(16).padStart(6, "0")}`; x.fillRect(xx, yy, 1, 1); } })), cls);
  const image = (i, dot, cls, tint) => raster(i.width, i.height, dot, (x) => { const d = new ImageData(new Uint8ClampedArray(i.data), i.width, i.height); if (tint) for (let k = 0; k < d.data.length; k += 4) if (d.data[k + 3]) { [d.data[k], d.data[k + 1], d.data[k + 2]] = tint; } x.putImageData(d, 0, 0); }, cls);
  const pic = (id, dot, tint) => DRAWN[id] ? rows(DRAWN[id], dot, tint ? (c) => (C[c] !== undefined ? (tint[0] << 16) | (tint[1] << 8) | tint[2] : undefined) : undefined) : image(icons.drawItem(content.items.find((i) => i.id === id)), dot, "", tint);
  const name = (id) => (LATER[id] ?? T[id].name).replace(/\u00ad/g, "");
  const key = (...k) => k.map((t) => el("kbd", "", t));
  const DOT = big ? 4 : 3;
  const FULL = (id) => (["tool", "weapon", "gadget"].includes(content.items.find((i) => i.id === id)?.kind) || /cap|jacket|boots|trousers/.test(id) ? 1 : id === "algae-soup" ? 10 : 20);
  const thing = (e, dot = DOT) => { if (!e) return []; const [id, n = 1, o = {}] = e; return [pic(id, dot), n > 1 && el("b", n >= FULL(id) ? "n full" : "n", `${n}`), o.bar && el("i", "bar", `${o.bar}`), o.star && el("i", "star", image(signs.drawSign("favourites", [255, 206, 112]), big ? 2 : 1.5)), o.isNew && el("i", "new")].filter(Boolean); };
  const cell = (e, cls = "") => el("span", `cell ${e ? "" : "empty"} ${e?.[2]?.cls ?? ""} ${cls}`, ...thing(e));
  const BAG = [
    ["pickaxe", 1, { bar: 1, star: 1 }], ["boat-hook", 1, { bar: 2, star: 1 }], ["ladder", 12, { bar: 4 }], ["plank-platform", 14, { bar: 5 }], ["lantern", 3], null, ["waymark", 6], ["algae-soup", 3, { bar: 6, star: 1 }],
    ["limestone", 20], ["limestone", 20], ["limestone", 6], ["driftwood", 20], ["driftwood", 9], null, ["sailcloth", 8], ["algae-fiber", 13],
    ["scrap-metal", 7], ["coral-fragment", 11], ["salt", 4], null, ["sailcloth-jacket", 1, { isNew: 1 }], null, null, ["sailcloth-boots", 1, { isNew: 1 }],
  ];
  const HOLE = 21, used = BAG.filter(Boolean).length + 1;
  const BARS = ["pickaxe", "boat-hook", null, "ladder", "plank-platform", "algae-soup", null, null, null];
  const hotbar = (dot = DOT) => el("div", "bar9", ...BARS.map((id, i) => { const e = id && BAG.find((x) => x?.[0] === id); return el("span", `cell ${id ? "" : "empty"} ${i === 1 ? "held" : ""}`, el("kbd", "", `${i + 1}`), ...(e ? thing([id, e[1]], dot) : [])); }));
  const arrow = getComputedStyle(ui).getPropertyValue("--cursor-arrow").match(/url\("?([^")]+)"?\)/)?.[1];
  const hand = (held, half) => el("div", "hand", held && el("span", "held-thing", ...thing(held, DOT + 1)), arrow && Object.assign(el("img", "arrow"), { src: arrow }), half);
  const sign = (id, rgb = [203, 178, 135], d = 2) => image(signs.drawSign(id, rgb), d);
  const look = { slot: 0, local: true, wears: { head: null, chest: null, legs: "sailcloth-trousers", feet: null }, soaked: false };
  const figure = (d) => { const i = self.drawSelfAt(look, { melee: "boat-hook", air: true }, 0); return image(i, d, "figure"); };
  const PLACE = { head: "Kopf", chest: "Oberkörper", legs: "Beine", feet: "Füße", air: "Luft", light: "Licht" };
  const WORN = { legs: ["sailcloth-trousers"], air: ["air-pouch"] };
  const place = (slot, tint) => el("div", `place ${slot === "head" ? "fits" : ""}`, el("span", `cell ${WORN[slot] ? "" : "empty"}`, ...(WORN[slot] ? thing(WORN[slot]) : [image(signs.drawPlace(slot), DOT, "ghost", tint)])), el("small", "", PLACE[slot]));
  const gauge = (n, of) => el("div", "gauge", ...Array.from({ length: of }, (_, i) => el("i", i < n ? "on" : "")));
  const root = el("div", `m39 ${big ? "big" : "small"} ${view}`);
  root.append(el("style", "", CSS(big, U)));
  const hint = (k, t) => el("span", "", ...key(...[].concat(k)), t);

  /* ---- Fassung A: ein großes Fenster ---- */
  const head = (title, other, right) => el("header", "", el("h1", "", title), other && el("h1", "off", ...key("Tab"), other), el("span", "grow"), ...(right ?? []), el("span", "close", ...key("C"), "Schließen"));
  const ghostRow = () => el("div", "next-row", ...Array.from({ length: 8 }, () => el("span", "cell ghosted")), el("p", "", pic("sea-sack", big ? 3 : 2), el("span", "", el("b", "", "Seesack"), " bringt eine Reihe mehr. Nähtisch.")));
  const bagTools = () => el("div", "tools", el("b", "", `${used} von 24`), gauge(used, 24), el("span", "btn", ...key("O"), "Sortieren"), el("span", "btn find", sign("search"), "Suchen", ...key("R")));
  const windowA = () => el("section", "win", head("Tasche", "Craften"),
    el("div", "cols",
      el("div", "who", el("div", "stage", el("div", "side", ...["head", "chest", "legs"].map((s) => place(s))), el("div", "frame", figure(big ? 3 : 2)), el("div", "side", ...["feet", "air", "light"].map((s) => place(s)))), el("dl", "vitals", ...[["Leben", "100"], ["Luft", "45 s"], ["Schutz", "3 %"]].flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)]))),
      el("div", "bag", bagTools(), el("div", "grid", ...BAG.map((e, i) => (i === HOLE ? cell(null, "origin") : cell(e)))), ghostRow()),
      el("div", "about", el("div", "title", el("span", "portrait", pic("sailcloth-cap", big ? 7 : 5)), el("h2", "", "Segeltuch-", el("br"), "mütze")), el("p", "", "Hält das Salz aus den Augen. Die Haare gibt sie auf."),
        el("dl", "facts", ...[["Platz", "Kopf"], ["Schutz", "2 %"], ["Sicht im Salzsturm", "3 Felder mehr"]].flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)])),
        el("span", "do", ...key("E"), "Aufsetzen"), el("ul", "how", el("li", "", ...key("F"), el("span", "", "Stern: bleibt beim Sortieren liegen"))))),
    el("footer", "", hotbar(), el("div", "hints", hint("Rechts ziehen", "nimmt die Hälfte"), hint("Umschalt", "+ Klick schickt es, wohin es gehört"))));

  /* ---- Fassung B: das ausgerollte Segeltuch ---- */
  const P = { base: "#b7a47c", hi: "#cbb98f", lo: "#9c8862", seam: "#76633f", dark: "#3b2c1e", pocket: "#a5916a", leather: "#6e4529", leatherHi: "#8c5c38", leatherLo: "#472b1a", brass: "#e0a945", brassHi: "#ffdf8f" };
  const cloth = (w, h, paint) => raster(w, h, U, (x) => {
    const r = (c, a, b, ww, hh) => { x.fillStyle = c; x.fillRect(a, b, ww, hh); };
    r(P.dark, 1, 8, w - 2, h - 9); r(P.dark, 0, 9, w, h - 11); r(P.base, 1, 9, w - 2, h - 11);
    for (let yy = 9; yy < h - 2; yy++) for (let xx = 1; xx < w - 1; xx++) { const n = Math.abs(Math.sin(xx * 127.1 + yy * 311.7) * 43758.5) % 1; if ((xx + yy) % 4 === 0 && n > 0.55) r(P.hi, xx, yy, 1, 1); else if (n > 0.965) r(P.lo, xx, yy, 2, 1); }
    r(P.lo, 1, h - 4, w - 2, 2);
    // Oben ist noch etwas aufgerollt: Da kommt mit dem Seesack die nächste Reihe her.
    r(P.dark, 3, 0, w - 6, 10); r(P.dark, 2, 1, w - 4, 8); r(P.lo, 3, 1, w - 6, 8); r(P.base, 3, 1, w - 6, 5); r(P.hi, 3, 2, w - 6, 2); r(P.seam, 3, 8, w - 6, 1);
    for (const e of [2, w - 6]) { r(P.dark, e, 1, 4, 8); r(P.base, e + 1, 2, 2, 6); r(P.seam, e + 1, 4, 2, 2); }
    paint?.(r);
  }, "cloth");
  const stitch = (r, x0, y0, w, h) => { for (let i = 0; i < w; i += 3) { r(P.seam, x0 + i, y0, 2, 1); r(P.seam, x0 + i, y0 + h - 1, 2, 1); } for (let i = 0; i < h; i += 3) { r(P.seam, x0, y0 + i, 1, 2); r(P.seam, x0 + w - 1, y0 + i, 1, 2); } };
  const pocket = (r, a, b) => { r(P.seam, a, b, 18, 18); r(P.pocket, a + 1, b + 1, 16, 16); r(P.lo, a + 1, b + 1, 16, 2); r(P.hi, a + 1, b + 17, 16, 1); };
  const strap = (r, a, h) => { r(P.leatherLo, a - 1, 0, 8, h); r(P.leather, a, 0, 6, h); r(P.leatherHi, a + 1, 0, 1, h); };
  const buckle = (r, a, b) => { r(P.leatherLo, a - 2, b - 1, 10, 7); r(P.brass, a - 1, b, 8, 5); r(P.brassHi, a - 1, b, 8, 1); r(P.leather, a + 1, b + 1, 4, 3); r(P.brass, a + 2, b + 2, 3, 1); };
  const at = (node, x, y, w, h) => { node.style.cssText += `;position:absolute;left:${x * U}px;top:${y * U}px;${w ? `width:${w * U}px;` : ""}${h ? `height:${h * U}px;` : ""}`; return node; };
  const pockets = (items, x, y) => items.map((e, i) => at(i === HOLE && items === BAG ? el("span", "pk origin") : el("span", `pk ${e?.[2]?.cls ?? ""}`, ...thing(e)), x + (i % 8) * 20, y + Math.floor(i / 8) * 20, 18, 18));
  const belt = (x, y, w) => raster(w, 26, U, (c) => { const r = (col, a, b, ww, hh) => { c.fillStyle = col; c.fillRect(a, b, ww, hh); }; r(P.leatherLo, 0, 1, w, 24); r(P.leatherLo, 1, 0, w - 2, 26); r(P.leather, 1, 2, w - 2, 21); r(P.leatherHi, 2, 2, w - 4, 1); for (let i = 3; i < w - 3; i += 3) { r("#b98a55", i, 4, 2, 1); r("#b98a55", i, 21, 2, 1); } buckle(r, 7, 11); buckle(r, w - 15, 11); }, "belt");
  const clothB = (left) => {
    const W = left + 176, H = 90;
    return { W, H, bag: left + 8 };
  };
  const windowB = () => {
    const { W, H, bag } = clothB(80), Y = 25;
    const box = el("section", "roll"); box.style.cssText = `width:${W * U}px;height:${(H + 24) * U}px`;
    box.append(at(cloth(W, H, (r) => {
      stitch(r, 4, 12, 74, H - 17); stitch(r, bag - 4, 12, 168, H - 17);
      BAG.forEach((_, i) => pocket(r, bag + (i % 8) * 20, Y + Math.floor(i / 8) * 20));
      r(P.seam, 27, 16, 30, 65); r("#23333a", 28, 17, 28, 63); r("#2e444b", 28, 17, 28, 20); r("#1b282e", 28, 72, 28, 8);
      for (const a of [7, 59]) for (const b of [18, 40, 62]) pocket(r, a, b);
      strap(r, 92, 11); strap(r, W - 24, 11); buckle(r, 92, 6); buckle(r, W - 24, 6);
    }), 0, 0));
    box.append(at(figure(big ? 4 : 3), 0, 0));
    const f = box.lastChild, fw = 80 * (big ? 4 : 3), fh = 96 * (big ? 4 : 3);
    f.style.left = `${42 * U - fw / 2}px`; f.style.top = `${78 * U - fh}px`; f.style.clipPath = `inset(0 ${(fw - 28 * U) / 2}px 0 ${(fw - 28 * U) / 2}px)`;
    [["head", 7, 18], ["chest", 7, 40], ["legs", 7, 62], ["feet", 59, 18], ["air", 59, 40], ["light", 59, 62]].forEach(([s, a, b]) => box.append(at(el("span", `pk ${s === "head" ? "fits" : ""}`, ...(WORN[s] ? thing(WORN[s]) : [image(signs.drawPlace(s), DOT, "ghost", [92, 74, 46])])), a, b, 18, 18)));
    box.append(at(el("div", "sewn", el("h1", "", "Tasche"), el("b", "", `${used} von 24`), el("span", "grow"), el("span", "tab", ...key("O"), "Sortieren"), el("span", "tab", ...key("R"), "Suchen"), el("span", "tab", ...key("Tab"), "Craften")), bag, 12, 158, 11));
    box.append(...pockets(BAG, bag, Y));
    const bw = 222, bx = Math.round((W - bw) / 2);
    box.append(at(belt(0, 0, bw), bx, H - 3)); const bar = at(hotbar(), bx + 21, H + 1, 180, 18); box.append(bar);
    return box;
  };
  const tag = (children, cls = "") => el("aside", `tag ${cls}`, el("i", "hole"), ...children);

  /* ---- Truhe ---- */
  const CHEST = [["limestone", 20], ["limestone", 20], ["limestone", 14], null, ["scrap-metal", 20], ["scrap-metal", 3], null, null, ["driftwood", 20], ["driftwood", 20], ["driftwood", 2], null, ["algae-fiber", 20], ["algae-fiber", 5], null, null, ["coral-fragment", 16], ["salt", 9], null, null, null, ["reef-block", 8], ["lantern", 2], null];
  const MATCH = new Set(["limestone", "driftwood", "scrap-metal", "algae-fiber", "coral-fragment", "salt", "lantern"]);
  const bagByChest = () => BAG.map((e, i) => (i === 22 ? ["sailcloth-cap", 1, { isNew: 1 }] : e && [e[0], e[1], { ...e[2], cls: MATCH.has(e[0]) && !e[2]?.star ? "match" : "" }]));
  const chestA = () => el("section", "win two", head("Truhe", null, []),
    el("div", "cols pair",
      el("div", "bag", el("div", "tools", el("i", "flag"), el("b", "", "Material"), el("span", "dim", `${CHEST.filter(Boolean).length} von 24`), el("span", "grow"), el("span", "btn", "Umbenennen")), el("div", "grid", ...CHEST.map((e) => cell(e)))),
      el("div", "between", el("span", "do", "Gleiches", el("br"), "einräumen", ...key("E")), el("span", "btn", "Alles nehmen", ...key("T"))),
      el("div", "bag", el("div", "tools", el("b", "", "Tasche"), el("span", "dim", `${used} von 24`), el("span", "grow"), el("span", "btn", ...key("O"), "Sortieren")), el("div", "grid", ...bagByChest().map((e) => cell(e))))),
    el("footer", "", hotbar(), el("div", "hints", hint("Umschalt", "+ Klick wechselt die Seite"), hint("Rechts ziehen", "nimmt die Hälfte"))));
  const chestB = () => {
    const H = 90, W = 172, box = el("section", "roll"); box.style.cssText = `width:${(W * 2 + 8) * U}px;height:${(H + 24) * U}px`;
    const wood = raster(W, H, U, (c) => { const r = (col, a, b, ww, hh) => { c.fillStyle = col; c.fillRect(a, b, ww, hh); }; r(P.dark, 0, 1, W, H - 2); r(P.dark, 1, 0, W - 2, H); for (let i = 0; i < 5; i++) { const b = [1, 23, 43, 63, 83][i], t = [22, 20, 20, 20, 6][i]; r(i % 2 ? "#8a613c" : "#94693f", 1, b, W - 2, t - 1); r("#a97b4f", 1, b, W - 2, 1); r("#5f4129", 1, b + t - 1, W - 2, 1); for (let k = 0; k < 9; k++) r("#7a5433", 6 + ((k * 37 + i * 23) % (W - 20)), b + 3 + ((k * 5) % (t > 9 ? 14 : 3)), 9, 1); } for (const a of [0, W - 5]) { r("#333e4a", a, 0, 5, H); r("#56666f", a + 1, 1, 2, H - 2); for (let b = 5; b < H; b += 16) r("#8fa3a5", a + 2, b, 1, 1); } CHEST.forEach((_, i) => { const a = 7 + (i % 8) * 20, b = 25 + Math.floor(i / 8) * 20; r("#4a3325", a, b, 18, 18); r("#6b4a2e", a + 1, b + 1, 16, 16); r("#553a25", a + 1, b + 1, 16, 2); }); }, "cloth");
    box.append(at(wood, 0, 0), at(el("div", "sewn onwood", el("i", "flag"), el("h1", "", "Material"), el("b", "", `${CHEST.filter(Boolean).length} von 24`), el("span", "grow"), el("span", "tab", ...key("T"), "Alles nehmen")), 8, 6, 156, 12), ...pockets(CHEST, 7, 25));
    const x = W + 8;
    box.append(at(cloth(W, H, (r) => { stitch(r, 3, 12, W - 6, H - 17); BAG.forEach((_, i) => pocket(r, 7 + (i % 8) * 20, 25 + Math.floor(i / 8) * 20)); strap(r, 16, 11); strap(r, W - 22, 11); buckle(r, 16, 6); buckle(r, W - 22, 6); }), x, 0), at(el("div", "sewn", el("h1", "", "Tasche"), el("b", "", `${used} von 24`), el("span", "grow"), el("span", "tab", ...key("O"), "Sortieren"), el("span", "tab main", ...key("E"), "Gleiches einräumen")), x + 7, 12, 158, 11), ...pockets(bagByChest(), x + 7, 25));
    const bx = Math.round((W * 2 + 8 - 222) / 2);
    box.append(at(belt(0, 0, 222), bx, H - 3), at(hotbar(), bx + 21, H + 1, 180, 18));
    return box;
  };

  /* ---- Craften an der Werkbank ---- */
  const recipe = (id, o = {}) => el("li", `${o.on ? "on" : ""} ${o.off ? "off" : ""}`, pic(id, big ? 3 : 2), el("span", "", name(id)), el("em", "", o.note ?? ""));
  const way = (id, text) => el("li", "later", pic(id, big ? 3 : 2, [69, 96, 107]), el("span", "", "?"), el("em", "", text));
  const cost = (id, have, need, where) => el("li", have >= need ? "" : "short", pic(id, big ? 3 : 2), el("span", "", name(id), where && el("small", "", where)), el("b", "", `${have}/${need}`));
  const craft = () => el("section", "win craft", el("header", "", el("h1", "off", ...key("Tab"), "Tasche"), el("h1", "", "Craften"), el("span", "grow"), el("span", "btn find", sign("search"), "Name oder Zutat", ...key("R")), el("span", "close", ...key("C"), "Schließen")),
    el("div", "near", el("span", "st", "Hand"), el("span", "st on", "Werkbank", el("i", "pips", el("i", "on"), el("i"), el("i"))), el("span", "st", "Nähtisch"), el("span", "dim", "Truhe „Material“ zählt mit")),
    el("div", "cols",
      el("ul", "list", el("li", "cap", "Kennst du schon"), recipe("boat-hook", { on: 1, note: "fehlt dir" }), recipe("pickaxe", { note: "hast du" }), recipe("sluice-bracket"), recipe("chest"), recipe("railing", { note: "×2" }), recipe("door"), el("li", "cap", "Kommt noch"), way("harpoon", "Werkbank ausbauen"), way("lantern", "irgendwo im Wrack"), way("ledge-clamp", "von einer Krabbe")),
      el("div", "about wide", el("div", "title", el("span", "portrait", pic("boat-hook", big ? 8 : 6)), el("div", "", el("h2", "", "Bootshaken"), el("p", "", "Holt Dinge näher heran. Manche wollten das nicht."))),
        el("dl", "facts", ...[["Schaden", "12"], ["Reichweite", "3 Felder"]].flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)])),
        el("ul", "costs", cost("driftwood", 29, 2), cost("scrap-metal", 30, 2, "7 in der Tasche, 23 in „Material“")),
        el("div", "row", el("span", "seg", el("i", "on", "×1"), el("i", "", "×5"), el("i", "", "Max")), el("span", "do", ...key("E"), "Craften"))),
      el("div", "grow-up", el("h3", "", "Die Werkbank ausbauen"), el("div", "stages", el("figure", "", rows(BENCH[0], big ? 5 : 4), el("figcaption", "", "Stufe 1")), el("figure", "next", rows(BENCH[1], big ? 5 : 4), el("figcaption", "", "Stufe 2"))),
        el("p", "", "Öffnet fünf Rezepte:"), el("div", "opens", ...["bucket", "harpoon", "salt-hammer", "ledge-clamp", "deflector-wedge"].map((id) => el("span", "", pic(id, DOT), el("small", "", name(id))))),
        el("ul", "costs", cost("driftwood", 29, 12), cost("limestone", 46, 10), cost("scrap-metal", 30, 6)), el("span", "do", ...key("U"), "Ausbauen"))),
    );

  /* ---- Was beim Ziehen passiert ---- */
  const step = (title, text, before, after) => el("figure", "step", el("div", "pairs", before, el("span", "then"), after), el("figcaption", "", el("b", "", title), text));
  const steps = () => { const c = (e, cls, held, half) => { const n = cell(e, cls); if (held) n.append(hand(held, half)); return n; };
    return el("section", "win strip", el("div", "steps",
      step("Ablegen", "Das Fach gibt kurz nach.", c(null, "over", ["salt", 4]), c(["salt", 4], "pressed")),
      step("Stapeln", "Bis 20, der Rest bleibt an der Maus.", c(["driftwood", 9], "over", ["driftwood", 20]), c(["driftwood", 20], "", ["driftwood", 9])),
      step("Tauschen", "Was dort lag, ist jetzt an der Maus.", c(["lantern", 3], "over", ["waymark", 6]), c(["waymark", 6], "", ["lantern", 3])),
      step("Die Hälfte nehmen", "Mit der rechten Taste ziehen.", c(["limestone", 20]), c(["limestone", 10], "", ["limestone", 10])),
      step("Passt nicht", "Es springt zurück in sein Fach.", c(WORN.air, "refuse", ["coral-fragment", 11]), c(["coral-fragment", 11])))); };

  if (view === "a") root.append(el("div", "shade"), windowA());
  if (view === "b") root.append(windowB());
  if (view === "craft") root.append(el("div", "shade"), craft());
  if (view === "chest-a") root.append(el("div", "shade"), chestA());
  if (view === "chest-b") root.append(chestB());
  if (view === "steps") root.append(el("div", "shade full"), steps());
  const host = el("div", "m39-host"); host.style.cssText = "position:absolute;inset:0;z-index:50"; host.attachShadow({ mode: "open" }).append(root); ui.append(el("style", "", "#ui > :is(.hotbar, .action-hints, .hands, .acts, .actions, .prompt, .compass, .quests, .radio, .note, .materials, .saved-sign, .hints, .hand-hints) { visibility: hidden !important; }"), host);
  const spot = (q, dx = 0.62, dy = 0.5) => { const r = root.querySelector(q).getBoundingClientRect(); return [r.left + r.width * dx, r.top + r.height * dy]; };
  if (view === "a" || view === "b") {
    const [x, y] = spot(view === "a" ? ".place.fits .cell" : ".pk.fits", 0.66, 0.6), h = hand(["sailcloth-cap"]); h.style.cssText = `left:${x}px;top:${y}px`; h.classList.add("free"); root.append(h);
    if (view === "b") { const t = tag([el("h2", "", "Segeltuchmütze"), el("p", "", "Hält das Salz aus den Augen. Die Haare gibt sie auf."), el("dl", "facts", ...[["Schutz", "2 %"], ["Sicht im Salzsturm", "3 Felder mehr"]].flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)])), el("strong", "", "Loslassen setzt sie auf")]); root.append(t); const r = t.getBoundingClientRect(); t.style.left = `${Math.max(12, x - r.width - 46)}px`; t.style.top = `${y - r.height - (big ? 46 : 34)}px`; const q = t.getBoundingClientRect(); const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "string"); const x0 = q.right - 17, y0 = q.bottom - 19; s.innerHTML = `<path d="M${x0} ${y0} Q ${x0 + 40} ${y0 + 46} ${x} ${y - 10}" fill="none" stroke="#3b2c1e" stroke-width="5"/><path d="M${x0} ${y0} Q ${x0 + 40} ${y0 + 46} ${x} ${y - 10}" fill="none" stroke="#e9dcb8" stroke-width="2.5"/>`; root.append(s); root.append(h); }
  }
  const sec = root.querySelector("section").getBoundingClientRect();
  return { section: [sec.left, sec.top, sec.width, sec.height].map(Math.round), over: [...root.querySelectorAll("section *")].filter((n) => n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).overflow !== "visible").length, lowest: Math.round(Math.max(...[...root.querySelectorAll("section *")].map((n) => n.getBoundingClientRect().bottom))) };
};
const CSS = (big, U) => { const s = big ? { cell: 76, gap: 8, f: 17, sm: 14, t: 36, t2: 24, pad: 26 } : { cell: 53, gap: 6, f: 14, sm: 12, t: 24, t2: 24, pad: 16 };
return `
.m39 { position: absolute; inset: 0; z-index: 50; font: 500 ${s.f}px/1.35 var(--plain); color: var(--salt); --c: ${s.cell}px; --g: ${s.gap}px; }
.m39 * { box-sizing: border-box; }
.m39 .px { display: block; image-rendering: pixelated; }
.m39 kbd { position: static !important; display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; margin-right: 7px; box-sizing: border-box; font: 700 12px/1 var(--plain); color: var(--ink); background: var(--salt); }
.m39 h1, .m39 h2, .m39 h3, .m39 p, .m39 ul, .m39 dl, .m39 dd, .m39 figure { margin: 0; padding: 0; list-style: none; }
.m39 h1 { font: 400 ${s.t}px/1 var(--pixel); } .m39 h2 { font: 400 ${s.t2}px/1.05 var(--pixel); } .m39 h3 { font: 700 ${s.f + 1}px/1.2 var(--plain); color: var(--line-text); }
.m39 em, .m39 i { font-style: normal; }
.m39 .shade { position: absolute; inset: 0; background: rgb(6 16 24 / 0.34); } .m39 .shade.full { background: #0b1e2a; }
.m39 .grow { flex: 1; } .m39 .dim { color: var(--salt-dim); }
.m39 .cell { position: relative; box-sizing: border-box; width: var(--c); height: var(--c); display: grid; place-items: center; background: #143140; box-shadow: inset 0 0 0 3px #3d5a66; }
.m39 .cell.empty { background: #0e2431; box-shadow: inset 0 0 0 3px #27424e; }
.m39 .n { position: absolute; right: 6px; bottom: 4px; font: 700 ${big ? 18 : 14}px/1 var(--plain); text-shadow: 0 0 3px #08131b, 0 1px 0 #08131b, 1px 0 0 #08131b, -1px 0 0 #08131b, 0 -1px 0 #08131b; }
.m39 .n.full { color: var(--brass); }
.m39 .bar { position: absolute; left: 0; top: 0; min-width: ${big ? 18 : 15}px; height: ${big ? 18 : 15}px; display: grid; place-items: center; font: 700 12px/1 var(--plain); color: var(--ink); background: var(--salt); }
.m39 .star { position: absolute; right: 5px; top: 5px; } .m39 .new { position: absolute; right: 6px; top: 6px; width: 12px; height: 12px; background: var(--sea); clip-path: polygon(33% 0, 67% 0, 67% 33%, 100% 33%, 100% 67%, 67% 67%, 67% 100%, 33% 100%, 33% 67%, 0 67%, 0 33%, 33% 33%); }
.m39 .origin { background: none; box-shadow: none; outline: 3px dashed #5f7a86; outline-offset: -5px; }
.m39 .ghost { opacity: .36; }
/* Fassung A */
.m39 .win { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); box-sizing: border-box; padding: ${s.pad - 6}px ${s.pad}px ${s.pad - 6}px; background: var(--ink); box-shadow: 0 0 0 3px var(--line), 0 0 0 6px #08131b; }
.m39 header { display: flex; align-items: center; gap: ${big ? 26 : 16}px; padding-bottom: ${big ? 16 : 10}px; margin-bottom: ${big ? 20 : 12}px; box-shadow: inset 0 -3px 0 #27424e; }
.m39 header h1:not(.off) { box-shadow: 0 ${big ? 19 : 13}px 0 -${big ? 16 : 10}px transparent; } .m39 h1.off { display: flex; align-items: center; color: var(--salt-dim); opacity: .85; }
.m39 .close { display: flex; align-items: center; color: var(--salt-dim); }
.m39 .cols { display: flex; gap: ${big ? 36 : 20}px; } .m39 .who { display: grid; gap: ${big ? 18 : 10}px; align-content: start; }
.m39 .stage { display: flex; gap: ${big ? 12 : 7}px; } .m39 .side { display: grid; gap: ${big ? 14 : 6}px; align-content: space-between; }
.m39 .frame { width: ${big ? 190 : 112}px; overflow: hidden; display: grid; justify-content: center; align-items: end; background: linear-gradient(#1f4c5a 0 34%, #1a4150 34% 67%, #163744 67% 94%, #5a3c27 94%); box-shadow: inset 0 0 0 3px var(--line-dim); }
.m39 .frame .figure { margin-bottom: ${big ? 15 : 9}px; }
.m39 .place { display: grid; justify-items: center; gap: 3px; } .m39 .place small { font-size: ${s.sm}px; line-height: 1.1; color: var(--salt-dim); }
.m39 .place.fits .cell { background: #5a3c17; box-shadow: inset 0 0 0 3px var(--brass), 0 0 0 4px rgb(255 179 71 / .28), 0 0 26px 5px rgb(255 179 71 / .5); } .m39 .place.fits small { color: var(--brass); font-weight: 700; } .m39 .fits .ghost { opacity: .8; }
.m39 dl { display: grid; grid-template-columns: 1fr auto; gap: ${big ? 7 : 4}px 14px; } .m39 dt { color: var(--salt-dim); } .m39 dd { font-weight: 700; text-align: right; }
.m39 .vitals { padding-top: ${big ? 14 : 8}px; box-shadow: inset 0 3px 0 #27424e; }
.m39 .tools { display: flex; align-items: center; gap: ${big ? 16 : 9}px; height: ${big ? 36 : 28}px; margin-bottom: ${big ? 14 : 9}px; white-space: nowrap; }
.m39 .gauge { flex: 1; display: flex; gap: 3px; align-items: end; height: 14px; } .m39 .gauge i { flex: 1; height: 7px; background: #27424e; } .m39 .gauge i:nth-child(8n) { height: 14px; } .m39 .gauge i.on { background: var(--sea); }
.m39 .btn { display: flex; align-items: center; gap: 2px; padding: ${big ? 7 : 4}px ${big ? 12 : 8}px; background: var(--panel); box-shadow: inset 0 0 0 2px #3d5a66; } .m39 .find { gap: 9px; color: var(--salt-dim); } .m39 .find kbd { margin: 0 0 0 ${big ? 26 : 8}px; }
.m39 .grid { display: grid; grid-template-columns: repeat(8, var(--c)); gap: var(--g); }
.m39 .next-row { position: relative; display: grid; grid-template-columns: repeat(8, var(--c)); gap: var(--g); margin-top: var(--g); } .m39 .ghosted { background: none; box-shadow: none; outline: 2px dashed #27424e; outline-offset: -2px; height: ${big ? 56 : 40}px; }
.m39 .next-row p { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 12px; color: var(--salt-dim); background: linear-gradient(90deg, transparent, var(--ink) 18% 82%, transparent); } .m39 .next-row p b { color: var(--salt); }
.m39 .about { width: ${big ? 312 : 206}px; display: flex; flex-direction: column; gap: ${big ? 18 : 10}px; } .m39 .title { display: flex; gap: ${big ? 18 : 10}px; align-items: center; }
.m39 .portrait { flex: none; padding: ${big ? 10 : 6}px; background: #143140; box-shadow: inset 0 0 0 3px var(--line-dim); }
.m39 .do { display: flex; align-items: center; justify-content: center; gap: 4px; min-height: ${big ? 52 : 38}px; padding: 0 16px; font-weight: 700; text-align: center; background: #5a3c17; box-shadow: inset 0 0 0 3px var(--brass); }
.m39 .how { display: grid; gap: 7px; color: var(--salt-dim); font-size: ${s.f - 2}px; margin-top: auto; } .m39 .how li { display: flex; align-items: start; }
.m39 footer { display: flex; align-items: center; justify-content: space-between; gap: ${big ? 30 : 14}px; margin-top: ${big ? 22 : 12}px; padding-top: ${big ? 18 : 11}px; box-shadow: inset 0 3px 0 #27424e; }
.m39 .bar9 { display: flex; gap: var(--g); } .m39 .bar9 .cell:nth-child(3) { margin-right: ${big ? 18 : 10}px; } .m39 .bar9 kbd { position: absolute !important; left: 0; top: 0; z-index: 1; margin: 0; min-width: ${big ? 18 : 15}px; height: ${big ? 18 : 15}px; padding: 0 3px; } .m39 .bar9 .held { background: #5a3c17; box-shadow: inset 0 0 0 3px var(--brass); }
.m39 .hints { display: grid; gap: 7px; color: var(--salt-dim); font-size: ${s.f - 1}px; } .m39 .hints span { display: flex; align-items: center; }
/* Maus */
.m39 .hand { position: absolute; z-index: 9; left: 58%; top: 52%; } .m39 .hand .arrow { position: absolute; left: 0; top: 0; image-rendering: pixelated; max-width: none; } .m39 .hand .held-thing { position: absolute; left: 0; top: 0; transform: translate(-58%, -62%) rotate(-5deg); filter: drop-shadow(0 10px 4px rgb(0 0 0 / .55)); } .m39 .hand .n { right: -4px; bottom: -4px; }
/* Fassung B */
.m39 .roll { position: absolute; left: 50%; bottom: ${big ? 30 : 22}px; transform: translateX(-50%); filter: drop-shadow(0 14px 10px rgb(0 0 0 / .45)); }
.m39 .pk { position: relative; display: grid; place-items: center; } .m39 .pk .n { right: 7px; bottom: 7px; color: #fff6dd; } .m39 .pk .n.full { color: #ffce70; } .m39 .pk .bar { left: 5px; top: 5px; } .m39 .pk .star { right: 8px; top: 8px; filter: drop-shadow(0 0 1px #3b2c1e) drop-shadow(0 0 1px #3b2c1e); } .m39 .pk .new { right: 9px; top: 9px; background: #1f8a9e; }
.m39 .pk.fits { background: #ffcf7a; outline: 5px solid #fff1b8; box-shadow: 0 0 30px 10px rgb(255 190 90 / .8); } .m39 .pk.origin { outline-color: #5c4a2e; outline-offset: -9px; } .m39 .pk .ghost { opacity: .75; }
.m39 .sewn { display: flex; align-items: center; gap: ${big ? 16 : 10}px; color: #2b1f16; white-space: nowrap; } .m39 .sewn h1 { font-size: ${big ? 36 : 24}px; } .m39 .sewn b { font-size: ${s.f}px; } .m39 .sewn kbd { background: #2b1f16; color: #f3ead4; }
.m39 .tab { display: flex; align-items: center; height: ${big ? 38 : 28}px; padding: 0 ${big ? 12 : 8}px 0 8px; font-weight: 700; background: #d9c99f; box-shadow: inset 0 0 0 2px #76633f; } .m39 .tab.main { background: #ffce70; }
.m39 .onwood { color: #f7e9c8; } .m39 .onwood .tab { color: #2b1f16; } .m39 .flag { width: ${big ? 18 : 14}px; height: ${big ? 24 : 18}px; background: var(--sea); box-shadow: 0 0 0 2px #24191a; }
.m39 .roll .bar9 { gap: ${2 * U}px; } .m39 .roll .bar9 .cell { width: ${18 * U}px; height: ${18 * U}px; background: #3a2316; box-shadow: inset 0 0 0 4px #2b190f; } .m39 .roll .bar9 .held { background: #7a4f1b; box-shadow: inset 0 0 0 4px var(--brass); } .m39 .roll .bar9 .cell:nth-child(3) { margin-right: 0; }
.m39 .tag { position: absolute; box-sizing: border-box; width: ${big ? 330 : 262}px; padding: ${big ? "18px 20px 20px" : "12px 14px 14px"}; color: #2b1f16; background: #ecdfbd; box-shadow: inset 0 0 0 3px #a58b5c, 0 10px 18px rgb(0 0 0 / .4); clip-path: polygon(0 0, 100% 0, 100% calc(100% - 26px), calc(100% - 26px) 100%, 0 100%); display: grid; gap: ${big ? 12 : 8}px; } .m39 .tag dt { color: #6a5635; } .m39 .tag strong { color: #8a4b12; padding-right: 24px; } .m39 .hole { position: absolute; right: 12px; bottom: 14px; width: 10px; height: 10px; background: #3b2c1e; box-shadow: 0 0 0 3px #c08a3a; }
.m39 .string { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
/* Truhe */
.m39 .match.cell { box-shadow: inset 0 0 0 3px var(--brass); } .m39 .match.pk { box-shadow: inset 0 0 0 4px #ffce70; }
.m39 .between { display: grid; align-content: center; gap: 14px; justify-items: stretch; text-align: center; } .m39 .between kbd { margin: 0 0 0 8px; } .m39 .between .btn { justify-content: center; }
/* Craften */
.m39 .near { display: flex; align-items: center; gap: ${big ? 12 : 8}px; margin-bottom: ${big ? 20 : 12}px; } .m39 .st { display: flex; align-items: center; gap: 12px; padding: ${big ? 9 : 6}px ${big ? 18 : 12}px; font-weight: 700; color: var(--salt-dim); background: var(--panel); } .m39 .st.on { color: var(--salt); background: var(--picked); box-shadow: inset 0 0 0 3px var(--salt); } .m39 .near .dim { margin-left: auto; }
.m39 .pips { display: flex; gap: 4px; } .m39 .pips i { width: 9px; height: 14px; box-shadow: inset 0 0 0 2px var(--line); } .m39 .pips i.on { background: var(--brass); box-shadow: none; }
.m39 .list { width: ${big ? 330 : 244}px; } .m39 .list li { display: flex; align-items: center; gap: ${big ? 16 : 10}px; height: ${big ? 52 : 36}px; padding: 0 12px; } .m39 .list li span { flex: 1; font-weight: 600; } .m39 .list em { color: var(--salt-dim); font-size: ${s.f - 2}px; } .m39 .list .on { background: var(--picked); box-shadow: inset 0 0 0 3px var(--salt); } .m39 .list .off { opacity: .5; } .m39 .list .cap { height: ${big ? 34 : 26}px; padding-left: 2px; font-weight: 700; color: var(--line-text); } .m39 .list .later span { flex: none; color: #6f8a94; } .m39 .list .later em { margin-left: auto; }
.m39 .about.wide { width: ${big ? 400 : 290}px; } .m39 .costs { display: grid; gap: ${big ? 10 : 6}px; } .m39 .costs li { display: flex; align-items: center; gap: 14px; } .m39 .costs span { flex: 1; } .m39 .costs small { display: block; color: var(--salt-dim); font-size: ${s.sm - 1}px; }
.m39 .row { display: flex; gap: 12px; margin-top: auto; } .m39 .row .do { flex: 1; } .m39 .seg { display: flex; } .m39 .seg i { display: grid; place-items: center; padding: 0 ${big ? 14 : 9}px; background: var(--panel); color: var(--salt-dim); font-weight: 700; } .m39 .seg .on { background: var(--picked); color: var(--salt); }
.m39 .grow-up { width: ${big ? 400 : 312}px; box-sizing: border-box; padding: ${big ? 20 : 12}px; display: grid; gap: ${big ? 16 : 9}px; align-content: start; background: #102836; box-shadow: inset 0 0 0 3px var(--line-dim); } .m39 .stages { display: flex; justify-content: space-between; } .m39 .stages figure { display: grid; justify-items: center; gap: 6px; } .m39 .stages figure { zoom: ${big ? 1 : 1}; } .m39 figcaption { color: var(--salt-dim); } .m39 .next figcaption { color: var(--brass); font-weight: 700; }
.m39 .opens { display: flex; justify-content: space-between; } .m39 .opens span { display: grid; justify-items: center; gap: 5px; } .m39 .opens small { font-size: 12px; color: var(--salt-dim); }
/* Streifen */
.m39 .strip { padding: 40px; } .m39 .steps { display: flex; gap: 54px; } .m39 .step { align-content: start; width: 262px; display: grid; gap: 30px; } .m39 .step .hand { left: 74%; top: 84%; } .m39 .step .hand .held-thing { transform: translate(-22%, -30%) rotate(-4deg); } .m39 .step .hand .arrow { left: 14px; top: 16px; } .m39 .step .cell > .n { right: auto; left: 7px; top: 6px; bottom: auto; } .m39 .step figcaption { align-content: start; display: grid; gap: 4px; font-size: 19px; } .m39 .step b { font-size: 21px; color: var(--salt); } .m39 .pairs { display: flex; align-items: center; gap: 34px; height: 116px; } .m39 .then { width: 0; border: 9px solid transparent; border-left: 13px solid var(--line-text); border-right: 0; } .m39 .over { box-shadow: inset 0 0 0 3px var(--salt); } .m39 .pressed { transform: scale(.9); box-shadow: inset 0 0 0 3px var(--brass); } .m39 .refuse { box-shadow: inset 0 0 0 3px #7d5a50; filter: saturate(.3); }
`; };
```
