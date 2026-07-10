import { Vector3 } from 'three';
import type { Interactable, NearbyTarget } from '../core/types';

export class ProximitySystem {
  private readonly targetPosition = new Vector3();

  constructor(private readonly interactables: readonly Interactable[]) {}

  findNearest(position: Vector3): NearbyTarget | null {
    let nearest: NearbyTarget | null = null;

    for (const target of this.interactables) {
      target.object.getWorldPosition(this.targetPosition);
      const distance = position.distanceTo(this.targetPosition) - target.collisionRadius;
      if (!nearest || distance < nearest.distance) nearest = { target, distance };
    }

    return nearest;
  }

  findNearby(position: Vector3): NearbyTarget | null {
    const nearest = this.findNearest(position);
    if (!nearest) return null;
    return nearest.distance <= nearest.target.interactionRadius ? nearest : null;
  }
}
