/** Zum Nachmessen in den Tests: wie viel von dieser Tonhöhe (in Hertz) zwischen zwei Zeiten in einer Spur steckt. */
export function amount(samples: Float32Array, rate: number, hertz: number, from: number, to: number): number {
  let [real, imaginary] = [0, 0];
  const [first, last] = [Math.round(from * rate), Math.round(to * rate)];
  for (let index = first; index < last; index++) {
    // Weich ein- und ausgeblendet, sonst verschmieren die Ränder.
    const value = (samples[index] ?? 0) * Math.sin((Math.PI * (index - first)) / (last - first)) ** 2;
    real += value * Math.cos((2 * Math.PI * hertz * index) / rate);
    imaginary += value * Math.sin((2 * Math.PI * hertz * index) / rate);
  }
  return Math.hypot(real, imaginary) / (last - first);
}
