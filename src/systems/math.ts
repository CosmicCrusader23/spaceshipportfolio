import type { QualityPreset } from '../core/types';

export const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

export const clamp01 = (value: number): number => clamp(value, 0, 1);

export const dampFactor = (rate: number, delta: number): number =>
  1 - Math.exp(-rate * delta);

export interface DeviceCapabilities {
  width: number;
  pixelRatio: number;
  hardwareConcurrency: number;
  coarsePointer: boolean;
}

export const chooseAutoQuality = ({
  width,
  pixelRatio,
  hardwareConcurrency,
  coarsePointer,
}: DeviceCapabilities): Exclude<QualityPreset, 'auto'> => {
  if (coarsePointer || width < 720 || hardwareConcurrency <= 4) return 'low';
  if (pixelRatio > 2 || hardwareConcurrency <= 8 || width < 1200) return 'medium';
  return 'high';
};

export const normalizeDistance = (distance: number, radius: number): number =>
  clamp01(1 - distance / Math.max(radius, 0.001));
