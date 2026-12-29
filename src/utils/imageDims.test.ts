import { describe, expect, it } from 'vitest';
import { even8, suggestedImageDims } from './imageDims.ts';

describe('dimensões personalizadas de imagem', () => {
  it('sugere dimensões a partir da proporção e qualidade (múltiplos de 8)', () => {
    expect(suggestedImageDims('16:9', '512')).toEqual({ width: 512, height: 288 });
    expect(suggestedImageDims('9:16', '512')).toEqual({ width: 288, height: 512 });
    expect(suggestedImageDims('1:1', '768')).toEqual({ width: 768, height: 768 });
    expect(suggestedImageDims('4:3', '640')).toEqual({ width: 640, height: 480 });
    expect(suggestedImageDims('21:9', '1024')).toEqual({ width: 1024, height: 440 });
  });

  it('arredonda para múltiplo de 8 e limita entre 64 e 2048', () => {
    expect(even8(770)).toBe(768);
    expect(even8(515)).toBe(512);
    expect(even8(10)).toBe(64);
    expect(even8(9999)).toBe(2048);
    expect(even8(100)).toBe(104);
  });
});
