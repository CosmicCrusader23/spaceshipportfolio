import { describe, expect, it } from 'vitest';
import { chooseAutoQuality, clamp, normalizeDistance } from '../systems/math';

describe('flight math', () => {
  it('clamps values and normalizes proximity falloff', () => {
    expect(clamp(12, 0, 10)).toBe(10);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(normalizeDistance(0, 20)).toBe(1);
    expect(normalizeDistance(20, 20)).toBe(0);
    expect(normalizeDistance(40, 20)).toBe(0);
  });

  it('uses conservative quality on touch and small devices', () => {
    expect(chooseAutoQuality({
      width: 390,
      pixelRatio: 3,
      hardwareConcurrency: 8,
      coarsePointer: true,
    })).toBe('low');
  });

  it('selects high quality only for capable desktop devices', () => {
    expect(chooseAutoQuality({
      width: 1600,
      pixelRatio: 1.5,
      hardwareConcurrency: 12,
      coarsePointer: false,
    })).toBe('high');
  });
});
