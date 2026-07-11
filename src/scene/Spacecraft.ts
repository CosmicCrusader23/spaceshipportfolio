import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  Points,
  PointsMaterial,
  SphereGeometry,
} from 'three';
import { dampFactor } from '../systems/math';

export class Spacecraft {
  readonly root = new Group();
  readonly cockpitAnchor = new Object3D();
  readonly visual = new Group();
  readonly weaponMuzzles = [new Object3D(), new Object3D()] as const;

  private readonly engineGlows: Mesh[] = [];
  private readonly engineLights: PointLight[] = [];
  private readonly trail: Points<BufferGeometry, PointsMaterial>;
  private bank = 0;

  constructor() {
    this.root.name = 'Cosmic scout ship';
    this.visual.name = 'Scout ship visual model';
    this.root.add(this.visual);

    const hull = new MeshStandardMaterial({
      color: 0x526171,
      emissive: 0x132638,
      emissiveIntensity: 0.48,
      metalness: 0.72,
      roughness: 0.38,
      flatShading: true,
    });
    const darkHull = new MeshStandardMaterial({
      color: 0x263442,
      emissive: 0x0a1724,
      emissiveIntensity: 0.36,
      metalness: 0.82,
      roughness: 0.3,
      flatShading: true,
    });
    const cyan = new MeshStandardMaterial({
      color: 0x77f3ff,
      emissive: 0x30d8ff,
      emissiveIntensity: 1.6,
      metalness: 0.25,
      roughness: 0.18,
    });
    const amber = new MeshBasicMaterial({ color: 0xffae50 });

    const fuselage = new Mesh(new ConeGeometry(0.88, 6.2, 6, 1), hull);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.position.z = -0.2;
    fuselage.scale.set(1, 1, 1.15);
    this.visual.add(fuselage);
    const fuselageGrid = new Mesh(
      fuselage.geometry.clone(),
      new MeshBasicMaterial({ color: 0x78e9ff, wireframe: true, transparent: true, opacity: 0.11 }),
    );
    fuselageGrid.rotation.copy(fuselage.rotation);
    fuselageGrid.position.copy(fuselage.position);
    fuselageGrid.scale.copy(fuselage.scale).multiplyScalar(1.008);
    this.visual.add(fuselageGrid);

    const dorsal = new Mesh(new OctahedronGeometry(1.05, 0), darkHull);
    dorsal.position.set(0, 0.58, -0.25);
    dorsal.scale.set(0.75, 0.48, 1.55);
    this.visual.add(dorsal);

    const rearArmor = new Mesh(new OctahedronGeometry(1.18, 0), hull);
    rearArmor.position.set(0, 0.22, 0.48);
    rearArmor.scale.set(0.92, 0.35, 0.7);
    this.visual.add(rearArmor);

    const cockpit = new Mesh(new IcosahedronGeometry(0.72, 1), cyan);
    cockpit.position.set(0, 0.58, -1.45);
    cockpit.scale.set(0.68, 0.46, 1.1);
    this.visual.add(cockpit);

    const wingGeometry = this.createWingGeometry();
    const leftWing = new Mesh(wingGeometry, hull);
    leftWing.position.set(-0.72, -0.05, 0.1);
    this.visual.add(leftWing);
    const rightWing = leftWing.clone();
    rightWing.scale.x = -1;
    rightWing.position.x = 0.72;
    this.visual.add(rightWing);

    for (const side of [-1, 1]) {
      const nacelle = new Mesh(new CylinderGeometry(0.34, 0.52, 3.2, 6), darkHull);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.65, -0.18, 0.6);
      this.visual.add(nacelle);

      const fin = new Mesh(new ConeGeometry(0.3, 1.5, 4), hull);
      fin.rotation.z = side * 0.3;
      fin.position.set(side * 2.35, 0.05, 0.55);
      this.visual.add(fin);

      const engineMaterial = cyan.clone();
      engineMaterial.color.setHex(0x35cbe4);
      engineMaterial.emissive.setHex(0x1599ba);
      const engine = new Mesh(new SphereGeometry(0.29, 18, 12), engineMaterial);
      engine.position.set(side * 1.65, -0.18, 2.15);
      engine.scale.z = 0.42;
      this.visual.add(engine);
      this.engineGlows.push(engine);

      const light = new PointLight(0x50eaff, 24, 15, 1.7);
      light.position.copy(engine.position);
      this.visual.add(light);
      this.engineLights.push(light);

      const navigation = new Mesh(new SphereGeometry(0.08, 10, 8), amber);
      navigation.position.set(side * 2.75, 0.05, 0.5);
      this.visual.add(navigation);
    }

    this.weaponMuzzles.forEach((muzzle, index) => {
      const side = index === 0 ? -1 : 1;
      muzzle.name = `${side < 0 ? 'Port' : 'Starboard'} laser muzzle`;
      muzzle.position.set(side * 1.65, -0.18, -1.15);
      this.visual.add(muzzle);
    });

    const spineLight = new Mesh(new CylinderGeometry(0.07, 0.07, 2.5, 6), cyan);
    spineLight.rotation.x = Math.PI / 2;
    spineLight.position.set(0, 0.72, 0.35);
    this.visual.add(spineLight);

    for (const side of [-1, 1]) {
      const wingLight = new Mesh(new CylinderGeometry(0.035, 0.055, 2.25, 6), cyan);
      wingLight.position.set(side * 1.55, 0.16, 0.48);
      wingLight.rotation.z = side * -1.02;
      wingLight.rotation.x = 0.18;
      this.visual.add(wingLight);
    }

    const fillLight = new PointLight(0x80c8ff, 58, 22, 1.5);
    fillLight.position.set(0, 3.4, 6.2);
    this.visual.add(fillLight);

    this.cockpitAnchor.position.set(0, 0.82, -1.25);
    this.root.add(this.cockpitAnchor);

    this.trail = this.createTrail();
    this.visual.add(this.trail);
  }

  update(enginePower: number, boost: boolean, elapsed: number, delta: number): void {
    const intensity = 0.65 + enginePower * 1.1 + (boost ? 0.9 : 0);
    for (const [index, engine] of this.engineGlows.entries()) {
      const pulse = 1 + Math.sin(elapsed * 18 + index) * 0.05;
      engine.scale.set(pulse * (0.82 + intensity * 0.18), pulse, 0.32 + intensity * 0.36);
      const material = engine.material as MeshStandardMaterial;
      material.emissiveIntensity = 0.55 + intensity * 0.82;
      this.engineLights[index]!.intensity = 18 + intensity * 22;
    }

    const positions = this.trail.geometry.attributes.position as BufferAttribute;
    for (let index = 0; index < positions.count; index += 1) {
      const lane = index % 2 === 0 ? -1 : 1;
      const depth = (index / positions.count) * (7 + intensity * 5);
      positions.setXYZ(
        index,
        lane * (1.65 + Math.sin(elapsed * 12 + index) * 0.04),
        -0.18 + Math.cos(elapsed * 11 + index) * 0.035,
        2.45 + depth,
      );
    }
    positions.needsUpdate = true;
    this.trail.material.opacity = 0.08 + enginePower * 0.34 + (boost ? 0.28 : 0);
    this.trail.material.size = 0.12 + intensity * 0.1;
    this.visual.rotation.z += (this.bank - this.visual.rotation.z) * dampFactor(8, delta);
  }

  setBank(value: number): void {
    this.bank = Math.max(-0.55, Math.min(0.55, value));
  }

  dispose(): void {
    this.root.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.root.removeFromParent();
  }

  private createWingGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    const positions = new Float32Array([
      0, 0.18, -1.45,
      3.15, -0.02, 0.2,
      2.68, -0.12, 1.35,
      0, 0.18, -1.45,
      2.68, -0.12, 1.35,
      0.12, -0.08, 1.25,
      0, -0.04, -1.35,
      2.68, -0.22, 1.25,
      3.15, -0.12, 0.15,
    ]);
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  private createTrail(): Points<BufferGeometry, PointsMaterial> {
    const count = 42;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cyan = new Color(0x55eaff);
    const white = new Color(0xeaffff);
    const color = new Color();
    for (let index = 0; index < count; index += 1) {
      const lane = index % 2 === 0 ? -1 : 1;
      positions[index * 3] = lane * 1.65;
      positions[index * 3 + 1] = -0.18;
      positions[index * 3 + 2] = 2.5 + (index / count) * 7;
      color.copy(cyan).lerp(white, 1 - index / count);
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const material = new PointsMaterial({
      size: 0.24,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      vertexColors: true,
      blending: AdditiveBlending,
    });
    return new Points(geometry, material);
  }
}
