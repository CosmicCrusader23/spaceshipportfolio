import { describe, expect, it } from 'vitest';
import {
  chooseAutoQuality,
  clamp,
  normalizeDistance,
  segmentSphereHitFraction,
} from '../systems/math';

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

  it('finds the first swept-segment hit without tunneling', () => {
    expect(segmentSphereHitFraction(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -20 },
      { x: 0, y: 0, z: -10 },
      1,
    )).toBeCloseTo(0.45);
  });

  it('rejects spheres outside the finite segment', () => {
    const start = { x: 0, y: 0, z: 0 };
    const end = { x: 0, y: 0, z: -20 };
    expect(segmentSphereHitFraction(start, end, { x: 3, y: 0, z: -10 }, 1)).toBeNull();
    expect(segmentSphereHitFraction(start, end, { x: 0, y: 0, z: -30 }, 1)).toBeNull();
    expect(segmentSphereHitFraction(start, end, { x: 0, y: 0, z: 10 }, 1)).toBeNull();
  });

  it('reports an immediate hit when the segment starts inside', () => {
    expect(segmentSphereHitFraction(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -1 },
      { x: 0.5, y: 0, z: 0 },
      1,
    )).toBe(0);
  });
});
