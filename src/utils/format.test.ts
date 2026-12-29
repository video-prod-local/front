import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration, formatEta, formatRelative, formatSeed, truncate } from './format.ts';

describe('format', () => {
  it('formatDuration devolve mm:ss e h:mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(75)).toBe('01:15');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  it('formatEta usa segundos, minutos e horas em PT-BR', () => {
    expect(formatEta(null)).toBe('—');
    expect(formatEta(0)).toBe('menos de 1 s');
    expect(formatEta(45)).toBe('45 s');
    expect(formatEta(60)).toBe('1 min');
    expect(formatEta(80)).toBe('1 min 20 s');
    expect(formatEta(3720)).toBe('1 h 2 min');
  });

  it('formatBytes arredonda de forma legível', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
  });

  it('formatRelative descreve o passado recente', () => {
    const now = Date.parse('2026-12-29T12:00:00.000Z');
    expect(formatRelative('2026-12-29T11:59:55.000Z', now)).toBe('agora mesmo');
    expect(formatRelative('2026-12-29T11:57:00.000Z', now)).toBe('há 3 min');
    expect(formatRelative('2026-12-29T09:00:00.000Z', now)).toBe('há 3 h');
    expect(formatRelative('2026-12-27T12:00:00.000Z', now)).toBe('há 2 dias');
  });

  it('formatSeed e truncate tratam valores inválidos', () => {
    expect(formatSeed(123456)).toBe('123456');
    expect(formatSeed(undefined)).toBe('—');
    expect(truncate('  um texto   com espaços  ', 10)).toBe('um texto …');
    expect(truncate('curto', 10)).toBe('curto');
  });
});
