import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import type { DestinationId, Interactable } from '../core/types';
import type { ResolvedQuality } from '../systems/QualityManager';
import { destinations, portfolio, type DestinationDefinition } from '../data/portfolio';
import { WORLD_TUNING } from '../config/tuning';
import { createAtmosphereMaterial, createSunMaterial } from '../shaders/sun';
import { Starfield } from './Starfield';

interface Orbiter {
  object: Object3D;
  radius: number;
  speed: number;
  phase: number;
  tilt: number;
}

interface ShootingStar {
  points: Points<BufferGeometry, PointsMaterial>;
  velocity: Vector3;
  resetAt: number;
}

const seededRandom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    const value = Math.sin(state++ * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
};

export class World {
  readonly root = new Group();
  readonly interactables: Interactable[] = [];
  readonly destinationObjects = new Map<DestinationId, Object3D>();

  private readonly starfield = new Starfield(WORLD_TUNING.highStars, WORLD_TUNING.starRadius);
  private readonly sunMaterial: ShaderMaterial;
  private readonly rotators: Array<{ object: Object3D; speed: number }> = [];
  private readonly orbiters: Orbiter[] = [];
  private readonly nebulae: Sprite[] = [];
  private readonly shootingStars: ShootingStar[] = [];
  private readonly asteroidMesh: InstancedMesh;

  constructor(scene: Scene, quality: ResolvedQuality) {
    this.root.name = 'Cosmic Crusader solar system';
    scene.add(this.root);
    this.root.add(this.starfield.root);
    this.root.add(new AmbientLight(0x6d8bb3, 0.38));
    this.root.add(new HemisphereLight(0x7fc8ff, 0x111421, 0.72));

    const sun = this.createSun(destinations[0]!);
    this.sunMaterial = sun.userData.material as ShaderMaterial;
    this.root.add(sun);

    for (const definition of destinations.slice(1)) {
      this.root.add(this.createDestination(definition));
      this.root.add(this.createOrbitLine(definition));
    }

    this.asteroidMesh = this.createAsteroidField(WORLD_TUNING.asteroidCount);
    this.root.add(this.asteroidMesh);
    this.createNebulae();
    this.createShootingStars();
    this.setQuality(quality);
  }

  setQuality(quality: ResolvedQuality): void {
    this.starfield.setCount(quality.starCount);
    this.asteroidMesh.count = Math.min(WORLD_TUNING.asteroidCount, quality.asteroidCount);
    for (const nebula of this.nebulae) nebula.visible = quality.preset !== 'low';
    for (const shootingStar of this.shootingStars) shootingStar.points.visible = quality.preset !== 'low';
  }

  getDestination(id: DestinationId): Object3D {
    const object = this.destinationObjects.get(id);
    if (!object) throw new Error(`Destination ${id} is missing from the world.`);
    return object;
  }

  update(elapsed: number, delta: number): void {
    this.sunMaterial.uniforms.uTime!.value = elapsed;
    this.starfield.update(elapsed);

    for (const rotator of this.rotators) rotator.object.rotation.y += rotator.speed * delta;
    for (const orbiter of this.orbiters) {
      const angle = orbiter.phase + elapsed * orbiter.speed;
      orbiter.object.position.set(
        Math.cos(angle) * orbiter.radius,
        Math.sin(angle * 0.7) * orbiter.tilt,
        Math.sin(angle) * orbiter.radius,
      );
      orbiter.object.rotation.y = -angle * 1.4;
    }

    for (const [index, nebula] of this.nebulae.entries()) {
      nebula.material.rotation = elapsed * (index % 2 ? 0.002 : -0.0014);
      nebula.material.opacity = 0.15 + Math.sin(elapsed * 0.08 + index) * 0.025;
    }

    for (const shootingStar of this.shootingStars) {
      if (elapsed > shootingStar.resetAt) this.resetShootingStar(shootingStar, elapsed);
      shootingStar.points.position.addScaledVector(shootingStar.velocity, delta);
    }
  }

  dispose(): void {
    this.starfield.dispose();
    this.root.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points || object instanceof LineLoop) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
      if (object instanceof Sprite) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
    this.root.removeFromParent();
  }

  private registerDestination(definition: DestinationDefinition, root: Object3D): void {
    this.destinationObjects.set(definition.id, root);
    this.interactables.push({
      id: definition.id,
      destination: definition.id,
      label: definition.label,
      kind: 'destination',
      object: root,
      interactionRadius: definition.interactionRadius,
      collisionRadius: definition.radius,
    });
  }

  private createSun(definition: DestinationDefinition): Group {
    const group = new Group();
    group.name = definition.label;
    group.position.fromArray(definition.position);
    const material = createSunMaterial();
    group.userData.material = material;
    const sphere = new Mesh(new IcosahedronGeometry(definition.radius, 5), material);
    group.add(sphere);
    const corona = new Mesh(
      new SphereGeometry(definition.radius * 1.2, 48, 48),
      createAtmosphereMaterial(0xffa34c, 0.85),
    );
    group.add(corona);

    for (let index = 0; index < 5; index += 1) {
      const flare = new Mesh(
        new TorusGeometry(definition.radius * (0.82 + index * 0.045), 0.07 + index * 0.012, 5, 52, Math.PI * (0.42 + index * 0.07)),
        new MeshBasicMaterial({
          color: index % 2 ? 0xffd878 : 0xff7c35,
          transparent: true,
          opacity: 0.35,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      flare.rotation.set(index * 0.7, index * 1.1, index * 0.4);
      group.add(flare);
      this.rotators.push({ object: flare, speed: 0.018 + index * 0.006 });
    }

    const light = new PointLight(0xffb45c, 980, 170, 1.4);
    group.add(light);
    this.rotators.push({ object: sphere, speed: 0.035 });
    this.registerDestination(definition, group);
    return group;
  }

  private createDestination(definition: DestinationDefinition): Group {
    switch (definition.id) {
      case 'about': return this.createAbout(definition);
      case 'projects': return this.createProjects(definition);
      case 'achievements': return this.createAchievements(definition);
      case 'writing': return this.createWriting(definition);
      case 'contact': return this.createContact(definition);
      default: throw new Error(`Unsupported destination ${definition.id}`);
    }
  }

  private createPlanetCore(definition: DestinationDefinition, detail = 2): { root: Group; planet: Mesh } {
    const root = new Group();
    root.name = definition.label;
    root.position.fromArray(definition.position);
    const geometry = new IcosahedronGeometry(definition.radius, detail);
    const material = new MeshStandardMaterial({
      color: definition.color,
      emissive: new Color(definition.accent).multiplyScalar(0.055),
      metalness: 0.58,
      roughness: 0.64,
      flatShading: true,
    });
    const planet = new Mesh(geometry, material);
    root.add(planet);
    const wireframe = new Mesh(
      geometry.clone(),
      new MeshBasicMaterial({
        color: definition.accent,
        wireframe: true,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      }),
    );
    wireframe.scale.setScalar(1.008);
    root.add(wireframe);
    const atmosphere = new Mesh(
      new SphereGeometry(definition.radius * 1.09, 36, 24),
      createAtmosphereMaterial(definition.accent, 0.46),
    );
    root.add(atmosphere);
    this.rotators.push({ object: planet, speed: 0.045 + definition.radius * 0.003 });
    this.rotators.push({ object: wireframe, speed: -0.025 });
    this.registerDestination(definition, root);
    return { root, planet };
  }

  private createAbout(definition: DestinationDefinition): Group {
    const { root } = this.createPlanetCore(definition, 2);
    const crystalMaterial = new MeshStandardMaterial({
      color: 0x72c8ee,
      emissive: 0x123f63,
      metalness: 0.75,
      roughness: 0.22,
    });
    for (let index = 0; index < 7; index += 1) {
      const crystal = new Mesh(new OctahedronGeometry(0.5 + (index % 3) * 0.18, 0), crystalMaterial);
      const angle = (index / 7) * Math.PI * 2;
      crystal.position.set(Math.cos(angle) * 3.9, Math.sin(index * 1.7) * 2.4, Math.sin(angle) * 3.9);
      crystal.rotation.z = angle;
      root.add(crystal);
    }
    return root;
  }

  private createProjects(definition: DestinationDefinition): Group {
    const { root } = this.createPlanetCore(definition, 3);
    const ringMaterial = new MeshBasicMaterial({
      color: definition.accent,
      transparent: true,
      opacity: 0.36,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    for (const scale of [1, 1.26]) {
      const ring = new Mesh(new TorusGeometry(definition.radius * 1.42 * scale, 0.045, 5, 100), ringMaterial.clone());
      ring.rotation.x = Math.PI / 2.2;
      root.add(ring);
      this.rotators.push({ object: ring, speed: 0.08 / scale });
    }

    portfolio.projects.forEach((project, index) => {
      const moon = new Group();
      moon.name = project.title;
      const moonMesh = new Mesh(
        new IcosahedronGeometry(0.82 + index * 0.08, 1),
        new MeshStandardMaterial({
          color: 0x3b424e,
          emissive: 0x381b0b,
          metalness: 0.7,
          roughness: 0.6,
          flatShading: true,
        }),
      );
      moon.add(moonMesh);
      const beacon = new Mesh(
        new OctahedronGeometry(0.12, 0),
        new MeshBasicMaterial({ color: 0xffa24d }),
      );
      beacon.position.y = 1.05;
      moon.add(beacon);
      root.add(moon);
      this.orbiters.push({
        object: moon,
        radius: 8.2 + index * 1.3,
        speed: 0.18 - index * 0.028,
        phase: index * 2.2,
        tilt: 1.2 + index * 0.55,
      });
      this.rotators.push({ object: moonMesh, speed: 0.25 + index * 0.05 });
      this.interactables.push({
        id: `project-${project.id}`,
        destination: 'projects',
        label: project.title,
        kind: 'project',
        object: moon,
        interactionRadius: 6,
        collisionRadius: 1.1,
        contentId: project.id,
      });
    });
    return root;
  }

  private createAchievements(definition: DestinationDefinition): Group {
    const { root } = this.createPlanetCore(definition, 1);
    portfolio.achievements.forEach((achievement, index) => {
      const beacon = new Group();
      beacon.name = achievement.title;
      const monument = new Mesh(
        new ConeGeometry(0.55, 2.4, 5),
        new MeshStandardMaterial({
          color: 0x5f6676,
          emissive: 0x632706,
          metalness: 0.88,
          roughness: 0.28,
          flatShading: true,
        }),
      );
      monument.rotation.z = Math.PI;
      beacon.add(monument);
      const light = new PointLight(0xff8b32, 9, 7);
      light.position.y = 1.25;
      beacon.add(light);
      root.add(beacon);
      this.orbiters.push({ object: beacon, radius: 7.8 + index * 2, speed: 0.11 - index * 0.018, phase: index * Math.PI, tilt: 2.1 });
      this.interactables.push({
        id: `achievement-${achievement.id}`,
        destination: 'achievements',
        label: achievement.title,
        kind: 'achievement',
        object: beacon,
        interactionRadius: 5.5,
        collisionRadius: 1.2,
        contentId: achievement.id,
      });
    });
    return root;
  }

  private createWriting(definition: DestinationDefinition): Group {
    const { root } = this.createPlanetCore(definition, 2);
    const ringGeometry = new RingGeometry(definition.radius * 1.35, definition.radius * 2.15, 96);
    const ring = new Mesh(
      ringGeometry,
      new MeshBasicMaterial({
        color: 0x8d7ac0,
        transparent: true,
        opacity: 0.42,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2.35;
    root.add(ring);
    const archiveBand = new Mesh(
      new TorusGeometry(definition.radius * 2.35, 0.12, 4, 84),
      new MeshBasicMaterial({ color: definition.accent, transparent: true, opacity: 0.22 }),
    );
    archiveBand.rotation.x = Math.PI / 2.35;
    root.add(archiveBand);
    this.rotators.push({ object: archiveBand, speed: 0.025 });
    return root;
  }

  private createContact(definition: DestinationDefinition): Group {
    const root = new Group();
    root.name = definition.label;
    root.position.fromArray(definition.position);
    const hullMaterial = new MeshStandardMaterial({ color: 0x283944, metalness: 0.85, roughness: 0.34 });
    const glowMaterial = new MeshBasicMaterial({ color: definition.accent });
    const hub = new Mesh(new DodecahedronGeometry(definition.radius * 0.62, 1), hullMaterial);
    root.add(hub);
    const core = new Mesh(new SphereGeometry(0.55, 18, 12), glowMaterial);
    root.add(core);
    for (let index = 0; index < 6; index += 1) {
      const arm = new Group();
      arm.rotation.y = (index / 6) * Math.PI * 2;
      const boom = new Mesh(new CylinderGeometry(0.12, 0.12, 3.2, 6), hullMaterial);
      boom.rotation.z = Math.PI / 2;
      boom.position.x = 1.6;
      arm.add(boom);
      const pod = new Mesh(new DodecahedronGeometry(0.6, 0), hullMaterial);
      pod.position.x = 3.2;
      arm.add(pod);
      root.add(arm);
    }
    const dish = new Mesh(new RingGeometry(0.15, 1.25, 32, 1, 0, Math.PI * 1.72), hullMaterial);
    dish.position.y = 3.3;
    dish.rotation.x = Math.PI / 2.6;
    root.add(dish);
    const mast = new Mesh(new CylinderGeometry(0.08, 0.12, 3.2, 7), hullMaterial);
    mast.position.y = 2.05;
    root.add(mast);
    const signal = new Mesh(
      new TorusGeometry(1.7, 0.025, 4, 64, Math.PI * 1.2),
      new MeshBasicMaterial({ color: definition.accent, transparent: true, opacity: 0.5, blending: AdditiveBlending }),
    );
    signal.position.y = 4;
    signal.rotation.x = Math.PI / 2.5;
    root.add(signal);
    this.rotators.push({ object: root, speed: 0.025 });
    this.rotators.push({ object: signal, speed: -0.22 });
    this.registerDestination(definition, root);
    return root;
  }

  private createOrbitLine(definition: DestinationDefinition): LineLoop {
    const position = new Vector3().fromArray(definition.position);
    const radius = Math.hypot(position.x, position.z);
    const points: Vector3[] = [];
    for (let index = 0; index < 160; index += 1) {
      const angle = (index / 160) * Math.PI * 2;
      points.push(new Vector3(Math.cos(angle) * radius, position.y * 0.16, Math.sin(angle) * radius));
    }
    const geometry = new BufferGeometry().setFromPoints(points);
    return new LineLoop(
      geometry,
      new LineBasicMaterial({ color: 0x5a87a2, transparent: true, opacity: 0.12 }),
    );
  }

  private createAsteroidField(count: number): InstancedMesh {
    const geometry = new DodecahedronGeometry(0.42, 0);
    const material = new MeshStandardMaterial({ color: 0x333d4a, roughness: 0.92, metalness: 0.1, flatShading: true });
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = 'Instanced asteroid belt';
    const dummy = new Object3D();
    const random = seededRandom(8821);
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 19 + random() * 7;
      const scale = 0.22 + random() * 0.95;
      dummy.position.set(Math.cos(angle) * radius, (random() - 0.5) * 3.5, Math.sin(angle) * radius);
      dummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }

  private createNebulae(): void {
    const texture = this.createNebulaTexture();
    const definitions = [
      { position: [-118, 34, -142] as const, color: 0x397ed4, scale: 110 },
      { position: [138, -12, -108] as const, color: 0x844cc2, scale: 128 },
      { position: [80, 72, 122] as const, color: 0x2c7293, scale: 90 },
    ];
    for (const definition of definitions) {
      const material = new SpriteMaterial({
        map: texture.clone(),
        color: definition.color,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: AdditiveBlending,
      });
      material.map!.needsUpdate = true;
      const sprite = new Sprite(material);
      sprite.position.fromArray(definition.position);
      sprite.scale.set(definition.scale, definition.scale * 0.52, 1);
      this.nebulae.push(sprite);
      this.root.add(sprite);
    }
    texture.dispose();
  }

  private createNebulaTexture(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d')!;
    const gradient = context.createRadialGradient(128, 128, 10, 128, 128, 122);
    gradient.addColorStop(0, 'rgba(255,255,255,.8)');
    gradient.addColorStop(0.18, 'rgba(180,220,255,.4)');
    gradient.addColorStop(0.48, 'rgba(120,110,255,.15)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
    return new CanvasTexture(canvas);
  }

  private createShootingStars(): void {
    for (let index = 0; index < 2; index += 1) {
      const positions = new Float32Array([
        0, 0, 0,
        -7, 2, 3,
        -13, 4, 7,
        -19, 6, 10,
      ]);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(positions, 3));
      const material = new PointsMaterial({
        color: index ? 0xcabfff : 0xc8f8ff,
        size: 0.8,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: AdditiveBlending,
      });
      const points = new Points(geometry, material);
      const shootingStar = {
        points,
        velocity: new Vector3(-17 - index * 4, -3, 8),
        resetAt: 1 + index * 12,
      };
      this.resetShootingStar(shootingStar, 0);
      this.shootingStars.push(shootingStar);
      this.root.add(points);
    }
  }

  private resetShootingStar(shootingStar: ShootingStar, elapsed: number): void {
    const random = seededRandom(Math.floor(elapsed * 10) + this.shootingStars.indexOf(shootingStar) * 55 + 4);
    shootingStar.points.position.set(80 + random() * 100, 40 + random() * 70, -100 + random() * 180);
    shootingStar.resetAt = elapsed + 18 + random() * 24;
  }
}
