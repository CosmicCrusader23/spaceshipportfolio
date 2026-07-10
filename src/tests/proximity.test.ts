import { describe, expect, it } from 'vitest';
import { Object3D, Vector3 } from 'three';
import type { Interactable } from '../core/types';
import { ProximitySystem } from '../systems/ProximitySystem';

const target = (id: string, x: number, interactionRadius: number): Interactable => {
  const object = new Object3D();
  object.position.set(x, 0, 0);
  return {
    id,
    destination: 'projects',
    label: id,
    kind: 'project',
    object,
    interactionRadius,
    collisionRadius: 1,
  };
};

describe('proximity system', () => {
  it('finds the closest interactive object by surface distance', () => {
    const system = new ProximitySystem([target('near', 5, 3), target('far', 20, 3)]);
    expect(system.findNearest(new Vector3())?.target.id).toBe('near');
    expect(system.findNearest(new Vector3())?.distance).toBe(4);
  });

  it('only returns an inspectable target inside its interaction radius', () => {
    const system = new ProximitySystem([target('project', 5, 4.1)]);
    expect(system.findNearby(new Vector3())?.target.id).toBe('project');
    expect(system.findNearby(new Vector3(-10, 0, 0))).toBeNull();
  });
});
