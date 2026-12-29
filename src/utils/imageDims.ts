export const IMAGE_MIN_SIDE = 64;
export const IMAGE_MAX_SIDE = 2048;
export const IMAGE_STEP = 8;

const ASPECT_PAIRS: Record<string, [number, number]> = {
  '16:9': [16, 9],
  '9:16': [9, 16],
  '1:1': [1, 1],
  '4:3': [4, 3],
  '3:4': [3, 4],
  '21:9': [21, 9],
};

export function even8(value: number): number {
  return Math.max(IMAGE_MIN_SIDE, Math.min(IMAGE_MAX_SIDE, Math.round(value / IMAGE_STEP) * IMAGE_STEP));
}

/** Sugere largura×altura (múltiplos de 8) a partir da proporção + qualidade atuais. */
export function suggestedImageDims(aspectRatio: string, resolution: string): { width: number; height: number } {
  const [rw, rh] = ASPECT_PAIRS[aspectRatio] ?? [16, 9];
  const digits = resolution.match(/\d+/);
  const longSide = digits ? Number(digits[0]) : 1024;
  if (rw >= rh) return { width: even8(longSide), height: even8((longSide * rh) / rw) };
  return { width: even8((longSide * rw) / rh), height: even8(longSide) };
}
