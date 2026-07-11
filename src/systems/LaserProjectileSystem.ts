import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Scene,
  Vector3,
} from 'three';
import type { Interactable } from '../core/types';
import type { Spacecraft } from '../scene/Spacecraft';
import type { ResolvedQuality } from './QualityManager';
import { segmentSphereHitFraction } from './math';

const PROJECTILE_POOL_SIZE = 40;
const IMPACT_POOL_SIZE = 12;
const PROJECTILE_SPEED = 92;
const PROJECTILE_LIFETIME = 2.1;
const PROJECTILE_MAX_DISTANCE = 190;
const PROJECTILE_INTERVAL = 0.12;
const PROJECTILE_RADIUS = 0.08;
const PROJECTILE_LENGTH = 2.15;
const IMPACT_LIFETIME = 0.28;
const MAX_DELTA = 0.05;

interface ProjectileState {
  active: boolean;
  position: Vector3;
  velocity: Vector3;
  quaternion: Quaternion;
  remainingLife: number;
  distance: number;
}

interface ImpactState {
  active: boolean;
  position: Vector3;
  remainingLife: number;
}

interface ColliderState {
  target: Interactable;
  center: Vector3;
}

export interface ProjectileFrameResult {
  volleysFired: number;
  impacts: number;
}

const createProjectileState = (): ProjectileState => ({
  active: false,
  position: new Vector3(),
  velocity: new Vector3(),
  quaternion: new Quaternion(),
  remainingLife: 0,
  distance: 0,
});

const createImpactState = (): ImpactState => ({
  active: false,
  position: new Vector3(),
  remainingLife: 0,
});

/**
 * A bounded, allocation-free-per-frame pool for cosmetic laser bolts and hits.
 * Portfolio objects are only used as collision spheres and are never mutated.
 */
export class LaserProjectileSystem {
  readonly root = new Group();

  private readonly boltGeometry = new CylinderGeometry(
    PROJECTILE_RADIUS,
    PROJECTILE_RADIUS,
    PROJECTILE_LENGTH,
    6,
    1,
    false,
  );
  private readonly impactGeometry = new IcosahedronGeometry(1, 1);
  private readonly coreMesh: InstancedMesh<
    CylinderGeometry | IcosahedronGeometry,
    MeshBasicMaterial
  >;
  private readonly glowMesh: InstancedMesh<
    CylinderGeometry | IcosahedronGeometry,
    MeshBasicMaterial
  >;
  private readonly impactMesh: InstancedMesh<
    CylinderGeometry | IcosahedronGeometry,
    MeshBasicMaterial
  >;
  private readonly projectiles = Array.from(
    { length: PROJECTILE_POOL_SIZE },
    createProjectileState,
  );
  private readonly impacts = Array.from(
    { length: IMPACT_POOL_SIZE },
    createImpactState,
  );
  private readonly colliders: ColliderState[];
  private readonly frameResult: ProjectileFrameResult = { volleysFired: 0, impacts: 0 };
  private readonly forward = new Vector3();
  private readonly boltAxis = new Vector3(0, 0, 1);
  private readonly velocityDirection = new Vector3();
  private readonly spawnQuaternion = new Quaternion();
  private readonly segmentStart = new Vector3();
  private readonly segmentEnd = new Vector3();
  private readonly coreMatrix = new Matrix4();
  private readonly glowMatrix = new Matrix4();
  private readonly impactMatrix = new Matrix4();
  private readonly coreScale = new Vector3(1, 1, 1);
  private readonly glowScale = new Vector3(2.6, 2.6, 1.08);
  private readonly impactScale = new Vector3();
  private readonly impactQuaternion = new Quaternion();
  private projectileCursor = 0;
  private impactCursor = 0;
  private fireCooldown = 0;
  private disposed = false;

  constructor(
    scene: Scene,
    private readonly spacecraft: Spacecraft,
    interactables: readonly Interactable[],
  ) {
    this.root.name = 'Laser projectile pool';
    this.boltGeometry.rotateX(Math.PI / 2);

    const coreMaterial = new MeshBasicMaterial({
      color: new Color(0xbaffff).multiplyScalar(2.4),
      transparent: true,
      opacity: 0.96,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glowMaterial = new MeshBasicMaterial({
      color: new Color(0x38dfff).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.24,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactMaterial = new MeshBasicMaterial({
      color: new Color(0x7ff3ff).multiplyScalar(2.1),
      transparent: true,
      opacity: 0.58,
      blending: AdditiveBlending,
      depthWrite: false,
      wireframe: true,
      toneMapped: false,
    });

    this.coreMesh = this.createInstancedMesh(this.boltGeometry, coreMaterial, PROJECTILE_POOL_SIZE);
    this.coreMesh.name = 'Laser bolt cores';
    this.glowMesh = this.createInstancedMesh(this.boltGeometry, glowMaterial, PROJECTILE_POOL_SIZE);
    this.glowMesh.name = 'Laser bolt glow';
    this.impactMesh = this.createInstancedMesh(this.impactGeometry, impactMaterial, IMPACT_POOL_SIZE);
    this.impactMesh.name = 'Laser impact flashes';
    this.root.add(this.glowMesh, this.coreMesh, this.impactMesh);
    scene.add(this.root);

    this.colliders = interactables.map((target) => ({ target, center: new Vector3() }));
    this.syncInstances();
  }

  get activeCount(): number {
    let count = 0;
    for (const projectile of this.projectiles) {
      if (projectile.active) count += 1;
    }
    return count;
  }

  update(
    delta: number,
    triggerHeld: boolean,
    inheritedVelocity: Vector3,
  ): Readonly<ProjectileFrameResult> {
    this.frameResult.volleysFired = 0;
    this.frameResult.impacts = 0;
    if (this.disposed) return this.frameResult;

    const step = Math.min(MAX_DELTA, Math.max(0, delta));
    this.fireCooldown = Math.max(0, this.fireCooldown - step);
    if (triggerHeld && this.fireCooldown <= 0) {
      const spawned = this.fireVolley(inheritedVelocity);
      if (spawned > 0) this.frameResult.volleysFired = 1;
      this.fireCooldown = PROJECTILE_INTERVAL;
    }

    this.refreshColliders();
    this.updateProjectiles(step);
    this.updateImpacts(step);
    this.syncInstances();
    return this.frameResult;
  }

  setQuality(quality: ResolvedQuality): void {
    const showSecondaryEffects = quality.preset !== 'low';
    this.glowMesh.visible = showSecondaryEffects;
    this.impactMesh.visible = showSecondaryEffects;
  }

  clear(): void {
    for (const projectile of this.projectiles) projectile.active = false;
    for (const impact of this.impacts) impact.active = false;
    this.projectileCursor = 0;
    this.impactCursor = 0;
    this.fireCooldown = 0;
    this.syncInstances();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.root.removeFromParent();
    this.boltGeometry.dispose();
    this.impactGeometry.dispose();
    this.coreMesh.material.dispose();
    this.glowMesh.material.dispose();
    this.impactMesh.material.dispose();
  }

  private createInstancedMesh(
    geometry: CylinderGeometry | IcosahedronGeometry,
    material: MeshBasicMaterial,
    count: number,
  ): InstancedMesh<CylinderGeometry | IcosahedronGeometry, MeshBasicMaterial> {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Dynamic instances move far outside the constructor-time bounding sphere.
    mesh.frustumCulled = false;
    return mesh;
  }

  private fireVolley(inheritedVelocity: Vector3): number {
    this.spacecraft.root.updateWorldMatrix(true, true);
    this.spacecraft.root.getWorldQuaternion(this.spawnQuaternion);
    this.forward.set(0, 0, -1).applyQuaternion(this.spawnQuaternion).normalize();

    let spawned = 0;
    for (const muzzle of this.spacecraft.weaponMuzzles) {
      const projectile = this.acquireProjectile();
      if (!projectile) continue;
      muzzle.getWorldPosition(projectile.position);
      projectile.velocity.copy(inheritedVelocity).addScaledVector(this.forward, PROJECTILE_SPEED);
      this.velocityDirection.copy(projectile.velocity).normalize();
      projectile.quaternion.setFromUnitVectors(this.boltAxis, this.velocityDirection);
      projectile.remainingLife = PROJECTILE_LIFETIME;
      projectile.distance = 0;
      projectile.active = true;
      spawned += 1;
    }
    return spawned;
  }

  private acquireProjectile(): ProjectileState | null {
    for (let offset = 0; offset < this.projectiles.length; offset += 1) {
      const index = (this.projectileCursor + offset) % this.projectiles.length;
      const projectile = this.projectiles[index]!;
      if (projectile.active) continue;
      this.projectileCursor = (index + 1) % this.projectiles.length;
      return projectile;
    }
    return null;
  }

  private refreshColliders(): void {
    for (const collider of this.colliders) {
      collider.target.object.getWorldPosition(collider.center);
    }
  }

  private updateProjectiles(delta: number): void {
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      projectile.remainingLife -= delta;
      if (projectile.remainingLife <= 0 || projectile.distance >= PROJECTILE_MAX_DISTANCE) {
        projectile.active = false;
        continue;
      }

      this.segmentStart.copy(projectile.position);
      this.segmentEnd.copy(projectile.position).addScaledVector(projectile.velocity, delta);
      const hitFraction = this.findFirstHit(this.segmentStart, this.segmentEnd);
      if (hitFraction !== null) {
        projectile.position.lerpVectors(this.segmentStart, this.segmentEnd, hitFraction);
        this.spawnImpact(projectile.position);
        projectile.active = false;
        this.frameResult.impacts += 1;
        continue;
      }

      projectile.position.copy(this.segmentEnd);
      projectile.distance += this.segmentStart.distanceTo(this.segmentEnd);
    }
  }

  private findFirstHit(start: Vector3, end: Vector3): number | null {
    let firstHit: number | null = null;
    for (const collider of this.colliders) {
      const hit = segmentSphereHitFraction(
        start,
        end,
        collider.center,
        Math.max(0, collider.target.collisionRadius) + PROJECTILE_RADIUS,
      );
      if (hit !== null && (firstHit === null || hit < firstHit)) firstHit = hit;
    }
    return firstHit;
  }

  private spawnImpact(position: Vector3): void {
    const impact = this.impacts[this.impactCursor]!;
    this.impactCursor = (this.impactCursor + 1) % this.impacts.length;
    impact.position.copy(position);
    impact.remainingLife = IMPACT_LIFETIME;
    impact.active = true;
  }

  private updateImpacts(delta: number): void {
    for (const impact of this.impacts) {
      if (!impact.active) continue;
      impact.remainingLife -= delta;
      if (impact.remainingLife <= 0) impact.active = false;
    }
  }

  private syncInstances(): void {
    let projectileCount = 0;
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      this.coreMatrix.compose(projectile.position, projectile.quaternion, this.coreScale);
      this.glowMatrix.compose(projectile.position, projectile.quaternion, this.glowScale);
      this.coreMesh.setMatrixAt(projectileCount, this.coreMatrix);
      this.glowMesh.setMatrixAt(projectileCount, this.glowMatrix);
      projectileCount += 1;
    }
    this.coreMesh.count = projectileCount;
    this.glowMesh.count = projectileCount;
    this.coreMesh.instanceMatrix.needsUpdate = true;
    this.glowMesh.instanceMatrix.needsUpdate = true;

    let impactCount = 0;
    for (const impact of this.impacts) {
      if (!impact.active) continue;
      const progress = 1 - impact.remainingLife / IMPACT_LIFETIME;
      this.impactScale.setScalar(0.18 + progress * 1.15);
      this.impactMatrix.compose(impact.position, this.impactQuaternion, this.impactScale);
      this.impactMesh.setMatrixAt(impactCount, this.impactMatrix);
      impactCount += 1;
    }
    this.impactMesh.count = impactCount;
    this.impactMesh.instanceMatrix.needsUpdate = true;
  }
}
