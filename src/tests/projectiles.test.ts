import { describe, expect, it } from 'vitest';
import { Object3D, Scene, Vector3 } from 'three';
import type { Interactable } from '../core/types';
import { Spacecraft } from '../scene/Spacecraft';
import { LaserProjectileSystem } from '../systems/LaserProjectileSystem';

const createHarness = (interactables: Interactable[] = []) => {
  const scene = new Scene();
  const spacecraft = new Spacecraft();
  scene.add(spacecraft.root);
  for (const interactable of interactables) scene.add(interactable.object);
  const projectiles = new LaserProjectileSystem(scene, spacecraft, interactables);
  const dispose = () => {
    projectiles.dispose();
    spacecraft.dispose();
  };
  return { projectiles, dispose };
};

describe('laser projectile system', () => {
  it('fires one pooled bolt from each muzzle and respects cooldown', () => {
    const { projectiles, dispose } = createHarness();
    try {
      expect(projectiles.update(1 / 60, true, new Vector3()).volleysFired).toBe(1);
      expect(projectiles.activeCount).toBe(2);
      expect(projectiles.update(1 / 60, true, new Vector3()).volleysFired).toBe(0);
      expect(projectiles.activeCount).toBe(2);
      projectiles.clear();
      expect(projectiles.activeCount).toBe(0);
    } finally {
      dispose();
    }
  });

  it('expires projectiles after their bounded lifetime', () => {
    const { projectiles, dispose } = createHarness();
    try {
      projectiles.update(1 / 60, true, new Vector3());
      for (let frame = 0; frame < 44; frame += 1) {
        projectiles.update(0.05, false, new Vector3());
      }
      expect(projectiles.activeCount).toBe(0);
    } finally {
      dispose();
    }
  });

  it('collides with moving-world sphere targets without mutating them', () => {
    const targetObject = new Object3D();
    targetObject.position.set(0, 0, -12);
    const target: Interactable = {
      id: 'test-target',
      destination: 'projects',
      label: 'Test target',
      kind: 'destination',
      object: targetObject,
      interactionRadius: 5,
      collisionRadius: 3,
    };
    const { projectiles, dispose } = createHarness([target]);
    try {
      projectiles.update(0.05, true, new Vector3());
      const result = projectiles.update(0.05, false, new Vector3());
      expect(result.impacts).toBe(2);
      expect(projectiles.activeCount).toBe(0);
      expect(targetObject.position.toArray()).toEqual([0, 0, -12]);
    } finally {
      dispose();
    }
  });
});
