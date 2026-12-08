export function calculateOverallBand(
  c1: number,
  c2: number,
  c3: number,
  c4: number
): number {
  const avg = (c1 + c2 + c3 + c4) / 4;
  return Math.round(avg * 2) / 2;
}
