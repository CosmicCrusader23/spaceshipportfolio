import type { QualityPreset } from '../core/types';

export interface Vector3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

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

/**
 * Returns the first normalized point where a finite segment enters a sphere.
 * A value of 0 means the segment starts inside the sphere; null means no hit.
 */
export const segmentSphereHitFraction = (
  start: Vector3Like,
  end: Vector3Like,
  center: Vector3Like,
  radius: number,
): number | null => {
  const directionX = end.x - start.x;
  const directionY = end.y - start.y;
  const directionZ = end.z - start.z;
  const offsetX = start.x - center.x;
  const offsetY = start.y - center.y;
  const offsetZ = start.z - center.z;
  const safeRadius = Math.max(0, radius);
  const offsetLengthSquared = offsetX * offsetX + offsetY * offsetY + offsetZ * offsetZ;

  if (offsetLengthSquared <= safeRadius * safeRadius) return 0;

  const segmentLengthSquared =
    directionX * directionX + directionY * directionY + directionZ * directionZ;
  if (segmentLengthSquared <= Number.EPSILON) return null;

  const offsetAlongSegment =
    offsetX * directionX + offsetY * directionY + offsetZ * directionZ;
  if (offsetAlongSegment >= 0) return null;

  const discriminant = offsetAlongSegment * offsetAlongSegment
    - segmentLengthSquared * (offsetLengthSquared - safeRadius * safeRadius);
  if (discriminant < 0) return null;

  const fraction = (-offsetAlongSegment - Math.sqrt(discriminant)) / segmentLengthSquared;
  return fraction >= 0 && fraction <= 1 ? fraction : null;
};
