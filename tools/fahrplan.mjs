// K23: Planwerte, keine zweite Datenquelle für das Spiel. Aufruf mit Node ab 22.
import assert from "node:assert/strict";
const report = (...values) => process.stdout.write(values.join(" ") + "\n");

const recipes = new Map();
const unlocks = new Map();
function add(name, station, trigger, cost, amount = 1) {
  assert(!recipes.has(name), name);
  recipes.set(name, { station, trigger, cost, amount });
  if (!unlocks.has(trigger)) unlocks.set(trigger, []);
  unlocks.get(trigger).push(name);
}
const bench = "Werkbank", advanced = "Werkbank 2", forge = "Esse", sewing = "Nähtisch";
add("Leiter", null, "Start", { Holz: 1 }, 2);
add("Steg", null, "Start", { Holz: 2 }, 2);
add("Truhe", null, "Start", { Holz: 4 });
add("Spitzhacke", bench, "Start", { Holz: 1, Kalk: 2 });
add("Halterung", bench, "Start", { Blech: 1, Kalk: 1 });
add("Brett", null, "Holz", { Holz: 1 });
add("Holzwand", null, "Holz", { Holz: 1 }, 2);
add("Geländer", null, "Holz", { Holz: 1 }, 2);
add("Tür", null, "Brett", { Brett: 2 });
add(bench, null, "Brett", { Brett: 3, Kalk: 2 });
add("Schemel", bench, "Brett", { Brett: 2 });
add("Seil", null, "Faser", { Faser: 2 });
add("Laterne", null, "Faser", { Blech: 1, Faser: 2 });
add("Blechplatte", bench, "Blech", { Blech: 1 });
add("Bootshaken", bench, "Blech", { Holz: 2, Blechplatte: 2 });
add("Kalkwand", null, "Kalk", { Kalk: 1 }, 2);
add("Wegzeichen", null, "Kalk", { Kalk: 1 }, 3);
add("Rastplatz", null, "Tuch", { Kalk: 3, Tuch: 1 });
add("Gürtellaterne", bench, "Seil", { Seil: 1, Blechplatte: 1 });
add("Regal", bench, "Seil", { Seil: 1, Brett: 2 });
add("Riffblock", null, "Koralle", { Koralle: 2 });
add("Lufttasche", sewing, sewing, { Tuch: 2, Seil: 1 });
add("Seesack", sewing, sewing, { Tuch: 3, Seil: 2 });
for (const [name, Tuch] of Object.entries({ Mütze: 1, Jacke: 2, Hose: 2, Stiefel: 1 }))
  add(name, sewing, sewing, { Tuch, Faser: 1 });
add("Algensuppe", "Küche", "Salz", { Faser: 2, Salz: 1 });
add(forge, bench, "Salz", { Kalk: 4, Blechplatte: 2, Salz: 1 });
add("Eimer", advanced, advanced, { Blechplatte: 1, Holz: 1 });
add("Salzhammer", advanced, advanced, { Kalk: 4, Holz: 2 });
add("Harpune", advanced, advanced, { Blechplatte: 2, Seil: 1 });
add("Hangklemme", advanced, "Schere", { Schere: 1, Blech: 1, Faser: 1 });
add("Prallkeil", advanced, "Splitter", { Splitter: 1, Kalk: 2 });
add("Mörtel", bench, "Kalkspat", { Kalkspat: 1, Kalk: 1, Salz: 1 });
add("Beschlag", forge, forge, { Kalkspat: 1, Blech: 1 });
add("Herdwand", forge, forge, { Mörtel: 1, Brett: 1 });
add("Sockel", forge, forge, { Mörtel: 1, Koralle: 1, Kalkspat: 1 });
add("Schaukasten", bench, "Bauplan", { Mörtel: 1, Beschlag: 1, Brett: 2 });

// Bau im Haus, Ausbau, Reparatur und Verbesserungen sind keine neuen Rezepte.
const actions = new Map([
  [sewing, { Holz: 4, Tuch: 2 }], ["Küche", { Kalk: 6, Blech: 2 }],
  [advanced, { Brett: 2, Blechplatte: 1, Salz: 1, Koralle: 2 }],
  ["Schleuse", { Halterung: 2, Kalk: 4 }],
  ["Bootshaken+", { Beschlag: 1, Splitter: 1 }],
  ["Salzhammer+", { Beschlag: 1, Splitter: 1 }],
  ["Harpune+", { Beschlag: 1, Schere: 1 }],
  ["Spitzhacke+", { Beschlag: 1, Splitter: 1 }],
]);
const costs = [...recipes.values()].map(r => r.cost).concat([...actions.values()]);
for (const cost of costs) for (const n of Object.values(cost)) assert(n > 0 && n <= 12);
for (const part of ["Seil", "Brett", "Mörtel", "Blechplatte", "Beschlag"])
  assert(costs.filter(cost => cost[part]).length >= 3, part);
for (const [trigger, list] of unlocks) {
  const station = [advanced, forge, sewing].includes(trigger);
  assert(list.length <= (station || trigger === "Start" ? 6 : 3), trigger);
  if (station) assert(list.length >= 3, trigger);
}

// Jede Zeile ist ein Halt. Funde sind einzelne Stellen, keine nachwachsenden Vorräte.
// Nach einem Halt wird gebaut, bei Bedarf aus dem Lager. Zeiten sind Wegannahmen.
const route = [
  [2, "Hafen", { Holz: 3 }, "Leiter", "Steg"],
  [5, "Ufer", { Holz: 3, Kalk: 2, Blech: 2 }, "Spitzhacke", "Blechplatte", "Blechplatte", "Bootshaken"],
  [8, "Westblech", { Blech: 2, Holz: 4, Kalk: 2 }, "Truhe"],
  [10, "Westsegel", { Tuch: 3, Faser: 3, Holz: 4 }, sewing, "Seil"],
  [13, "Lotnische", { Tuch: 2, Faser: 3, Blech: 2 }, "Lufttasche", "Seil", "Blechplatte", "Gürtellaterne"],
  [16, "Ostholz", { Holz: 4, Kalk: 2, Faser: 3 }, "Halterung", "Halterung"],
  [18, "Ostsegel", { Tuch: 3, Faser: 3, Kalk: 2 }, "Seil", "Seil", "Seesack"],
  [20, "Rippe", { Kalk: 2 }, "Schleuse"],
  [23, "Trockener Osten", { Salz: 1, Kalk: 3, Blech: 3, Koralle: 2 }, "Brett", "Brett", "Blechplatte", advanced],
  [26, "Salzbank", { Salz: 1, Kalk: 3, Blech: 2 }, "Blechplatte", "Blechplatte", forge],
  [30, "Oberer Stollen und Ostigel", { Kalkspat: 2, Splitter: 1 }, "Beschlag", "Bootshaken+"],
  [33, "Zweiter Gang", { Kalkspat: 2, Salz: 1, Kalk: 3, Holz: 3 }, "Mörtel", "Brett", "Brett"],
  [37, "Unterwasserbogen", { Kalkspat: 2, Bauplan: 1 }, "Beschlag", "Schaukasten"],
  [41, "Ostkrabbe", { Schere: 1, Faser: 3, Holz: 2, Blech: 2 }, "Seil", "Blechplatte", "Blechplatte", "Harpune"],
  [45, "Rückweg am zweiten Igel", { Blech: 2, Splitter: 1 }, "Beschlag", "Harpune+", "Prallkeil"],
];
const essentials = new Set(["Leiter", "Steg", "Spitzhacke", "Blechplatte", "Bootshaken", "Halterung", "Schleuse"]);
const checkpoints = [10, 20, 30, 45];
// Aufgestellte Truhe und Möbel, getragene Kleidung und Schleusenteile bleiben draußen.
// Die Lufttasche muss beim Tauchen angelegt sein. Keine Einlagerung unterstellt.
function slots(stock, limit) {
  const outside = new Set(["Truhe", "Schaukasten", "Lufttasche", "Seesack", "Gürtellaterne", "Schleuse", "Halterung"]);
  const single = new Set(["Spitzhacke", "Bootshaken", "Harpune", "Prallkeil"]);
  let used = 0;
  for (const [name, count] of stock) {
    if (outside.has(name)) continue;
    const size = single.has(name.replace(/\+$/, "")) ? 1 : name === "Algensuppe" ? 10 : limit;
    used += Math.ceil(count / size);
  }
  const capacity = stock.has("Seesack") ? 32 : 24;
  assert(used <= capacity);
  return used;
}
// Dieselben Funde wie im Fahrplan. Beim Sammeln für eine Baustelle sind
// Werkzeug und Bauteile vor dem Aufbruch schon bezahlt und im Gepäck.
function outing(kit, limit) {
  const stock = new Map(Object.entries(kit));
  for (const [minute, , finds] of route) {
    if (minute > 20) break;
    for (const [item, count] of Object.entries(finds)) stock.set(item, (stock.get(item) ?? 0) + count);
  }
  return slots(stock, limit);
}
const buildingKit = {
  Spitzhacke: 1, Bootshaken: 1, Ruderblatt: 1, Leiter: 2, Steg: 2, Geländer: 2,
  Holzwand: 2, Kalkwand: 2, Tür: 1, Laterne: 1, Wegzeichen: 3,
};
for (let limit = 10; limit >= 5; limit--) {
  report("20 Minuten sammeln, Stapel", limit, "ab leerer Tasche", outing({}, limit),
    "mit Bauausrüstung", outing(buildingKit, limit));
}
assert.equal(outing(buildingKit, 5), 24);

function run(short) {
  const stock = new Map(), known = new Set(), stations = new Set([bench]);
  const seen = new Set();
  let peak = 0;
  function receive(items) {
    const before = known.size;
    for (const [item, count] of Object.entries(items)) {
      if (!seen.has(item)) for (const name of unlocks.get(item) ?? []) known.add(name);
      seen.add(item);
      if (item !== "Bauplan" && item !== "Start" && !stations.has(item))
        stock.set(item, (stock.get(item) ?? 0) + count);
    }
    peak = Math.max(peak, known.size - before);
    assert(peak <= 6, JSON.stringify(items));
  }
  receive({ Start: 1 });
  for (const [minute, place, finds, ...steps] of route) {
    if (short && minute > 20) break;
    if (short) {
      // Nur die drei Grundstoffe mitnehmen. Selbst Kalk aus der Rippe bleibt liegen.
      receive(Object.fromEntries(Object.entries(finds).filter(([item]) =>
        ["Holz", "Blech", "Kalk"].includes(item) && place !== "Rippe")));
    } else receive(finds);
    for (const name of steps) {
      if (short && name === "Blechplatte" && stock.has("Bootshaken")) continue;
      if (short && !essentials.has(name)) continue;
      const recipe = recipes.get(name);
      if (recipe) {
        assert(known.has(name), name);
        assert(!recipe.station || stations.has(recipe.station), name);
      }
      if (name.endsWith("+")) assert(stations.has(forge) && stock.get(name.slice(0, -1)), name);
      if (name === advanced) assert(stations.has(bench));
      for (const [item, n] of Object.entries(recipe?.cost ?? actions.get(name))) {
        assert(stock.get(item) >= n, minute + " " + name + " braucht " + n + " " + item);
        stock.set(item, stock.get(item) - n);
      }
      if ([sewing, advanced, forge, "Küche"].includes(name)) stations.add(name);
      if (name.endsWith("+")) stock.delete(name.slice(0, -1));
      receive({ [name]: recipe?.amount ?? 1 });
    }
    const occupied = slots(stock, 5) + "/" + (stock.has("Seesack") ? 32 : 24);
    if (checkpoints.includes(minute))
      report(minute, occupied, short ? "Direktweg" : place, [...stations].join(", "), [...stock].filter(([,n]) => n).map(([k,n]) => n + "×" + k).join(" "));
  }
  assert(stock.has("Schleuse"));
  if (!short) {
    for (const goal of ["Seesack", "Bootshaken+", "Harpune+", "Schaukasten", "Prallkeil"])
      assert(stock.get(goal), goal);
  }
  if (short) for (const key of ["Kalkspat", "Bauplan", forge]) assert(!seen.has(key));
  report("Höchstens", peak, "neue Rezepte gleichzeitig.");
}
run(true);
run(false);

// Ein Exemplar je Rezept und Verbesserung, dazu die zweite Halterung.
// Zwischenprodukte zählen nur so oft, wie sie tatsächlich verbaut werden.
const parts = new Set(["Brett", "Seil", "Blechplatte", "Beschlag", "Mörtel"]);
const demand = {};
function countMaterials(cost, factor = 1) {
  for (const [item, n] of Object.entries(cost)) {
    if (parts.has(item)) countMaterials(recipes.get(item).cost, n * factor);
    else demand[item] = (demand[item] ?? 0) + factor * n;
  }
}
for (const [name, recipe] of recipes) if (!parts.has(name) && name !== "Halterung") countMaterials(recipe.cost);
for (const [name, cost] of actions) {
  if (name === "Schleuse") countMaterials({ Kalk: cost.Kalk });
  else countMaterials(cost);
}
countMaterials(recipes.get("Halterung").cost, actions.get("Schleuse").Halterung);
report("Bedarf für alle", JSON.stringify(demand));

// Pro Halt mehrere getrennte Funde. Beute stammt aus Kämpfen, nicht aus Kisten.
const limits = { Holz: 4, Kalk: 3, Blech: 3, Faser: 3, Tuch: 3, Koralle: 1, Salz: 1, Kalkspat: 1 };
for (const [item, max] of Object.entries(limits)) {
  assert(4 * max < demand[item], item);
  const collected = route.reduce((sum, [, , finds]) => sum + (finds[item] ?? 0), 0);
  report(item, "auf dem Weg", collected, "zusätzlich mindestens", Math.max(0, demand[item] - collected));
}
