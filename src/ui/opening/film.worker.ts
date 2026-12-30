import { createFilm, type FilmOrder } from "./film";

type FromPage = { readonly kind: "canvas"; readonly canvas: OffscreenCanvas } | FilmOrder;

let film: ReturnType<typeof createFilm> | null = null;
self.addEventListener("message", ({ data }: MessageEvent<FromPage>) => {
  if (data.kind === "canvas") film = createFilm(data.canvas, (seconds) => self.postMessage(seconds, {}));
  else film?.(data);
});
