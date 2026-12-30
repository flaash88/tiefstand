import { el } from "./dom";

/** Der kleine Punkt an etwas Neuem. */
export const createDot = () => {
  const node = el("i", "new-dot hidden");
  return { node, show: (isShown: boolean) => node.classList.toggle("hidden", !isShown) };
};
