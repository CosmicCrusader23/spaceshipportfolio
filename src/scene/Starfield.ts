import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Points,
  PointsMaterial,
} from 'three';

const randomGenerator = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

interface StarLayer {
  points: Points<BufferGeometry, PointsMaterial>;
  maxCount: number;
}

export class Starfield {
  readonly root = new Group();

  private readonly layers: StarLayer[];

  constructor(maxCount = 5200, radius = 220) {
    this.root.name = 'Procedural starfield';
    this.layers = [
      this.createLayer(maxCount, radius, 0.28, 0.92, 139),
      this.createLayer(Math.floor(maxCount * 0.28), radius * 0.72, 0.48, 0.55, 977),
    ];
    this.layers.forEach((layer) => this.root.add(layer.points));
  }

  setCount(count: number): void {
    for (const [index, layer] of this.layers.entries()) {
      const ratio = index === 0 ? 1 : 0.28;
      layer.points.geometry.setDrawRange(0, Math.min(layer.maxCount, Math.floor(count * ratio)));
    }
  }

  update(elapsed: number): void {
    this.layers[0]!.points.rotation.y = elapsed * 0.0018;
    this.layers[1]!.points.rotation.y = -elapsed * 0.0031;
    this.layers[1]!.points.rotation.x = Math.sin(elapsed * 0.018) * 0.025;
  }

  dispose(): void {
    for (const layer of this.layers) {
      layer.points.geometry.dispose();
      layer.points.material.dispose();
    }
  }

  private createLayer(
    count: number,
    radius: number,
    size: number,
    opacity: number,
    seed: number,
  ): StarLayer {
    const random = randomGenerator(seed);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cool = new Color(0x9edfff);
    const warm = new Color(0xffd4a1);
    const violet = new Color(0xb8a7ff);
    const color = new Color();

    for (let index = 0; index < count; index += 1) {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const distance = radius * (0.6 + random() * 0.4);
      const offset = index * 3;
      positions[offset] = distance * Math.sin(phi) * Math.cos(theta);
      positions[offset + 1] = distance * Math.cos(phi);
      positions[offset + 2] = distance * Math.sin(phi) * Math.sin(theta);

      const mix = random();
      color.copy(mix > 0.82 ? warm : mix < 0.13 ? violet : cool).multiplyScalar(0.55 + random() * 0.45);
      colors[offset] = color.r;
      colors[offset + 1] = color.g;
      colors[offset + 2] = color.b;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const material = new PointsMaterial({
      size,
      sizeAttenuation: true,
      transparent: true,
      opacity,
      vertexColors: true,
      depthWrite: false,
    });

    return { points: new Points(geometry, material), maxCount: count };
  }
}
