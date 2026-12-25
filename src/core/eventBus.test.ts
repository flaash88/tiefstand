import { describe, expect, it } from "vitest";
import { createEventBus } from "./eventBus";

describe("Ereignisse", () => {
  it("erreichen alle Zuhörer dieses Namens", () => {
    const bus = createEventBus();
    const heard: string[] = [];
    bus.on("playerLanded", ({ speed }) => heard.push(`a${speed}`));
    bus.on("playerLanded", ({ speed }) => heard.push(`b${speed}`));
    bus.on("playerJumped", () => heard.push("falsch"));
    bus.emit("playerLanded", { speed: 3 });
    expect(heard).toEqual(["a3", "b3"]);
  });

  it("enden nach dem Abmelden", () => {
    const bus = createEventBus();
    let count = 0;
    const off = bus.on("playerJumped", () => count++);
    bus.emit("playerJumped", {});
    off();
    bus.emit("playerJumped", {});
    expect(count).toBe(1);
  });

  it("kommen auch an, wenn sich ein Zuhörer mittendrin abmeldet", () => {
    const bus = createEventBus();
    const heard: string[] = [];
    const off = bus.on("playerJumped", () => {
      heard.push("erster");
      off();
    });
    bus.on("playerJumped", () => heard.push("zweiter"));
    bus.emit("playerJumped", {});
    expect(heard).toEqual(["erster", "zweiter"]);
  });
});
