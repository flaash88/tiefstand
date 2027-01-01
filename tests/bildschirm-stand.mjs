// Einen echten Spielstand erzeugen, ohne im ausgelieferten Spiel einen Testzugang zu brauchen.
import { createServer } from "vite";

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }, logLevel: "error" });
try {
  const { loadWorld } = await server.ssrLoadModule("/src/engine/content.ts");
  const { createSimulation } = await server.ssrLoadModule("/src/core/simulation.ts");
  const { writeSave } = await server.ssrLoadModule("/src/core/saves.ts");
  const content = loadWorld();
  const state = createSimulation(content).start({ seed: 1, players: ["solo"] });
  state.tick = 60;
  state.clock.minuteOfDay = 18 * 60 + 59.5;
  const player = state.players[0];
  player.position = { x: 54.5, y: 8 };
  // Wie ein Stand von früher, ohne Fächer: So packt ihn das Spiel beim Laden selbst ein.
  player.inventory = { counts: Object.fromEntries(content.items.map(({ id, kind }) => [id, kind === "material" || kind === "placeable" ? 23 : 1])) };
  player.fighter.equipment = { melee: "boat-hook", ranged: "harpoon", gadget: "bucket" };
  state.placed = [{ id: "truhe-test", item: "chest", kind: "storage", x: 54, y: 7, inventory: { counts: { limestone: 12, driftwood: 35 } }, name: "Werkzeugtruhe", color: "teal" }];
  process.stdout.write(writeSave(state, new Date().toISOString()));
} finally {
  await server.close();
}
