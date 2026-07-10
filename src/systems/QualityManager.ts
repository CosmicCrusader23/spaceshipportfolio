import type { QualityPreset } from '../core/types';
import { chooseAutoQuality } from './math';

export interface ResolvedQuality {
  preset: Exclude<QualityPreset, 'auto'>;
  pixelRatio: number;
  starCount: number;
  asteroidCount: number;
  shadows: boolean;
  postprocessing: boolean;
}

const qualityMap: Record<Exclude<QualityPreset, 'auto'>, Omit<ResolvedQuality, 'preset'>> = {
  low: {
    pixelRatio: 1,
    starCount: 1200,
    asteroidCount: 60,
    shadows: false,
    postprocessing: false,
  },
  medium: {
    pixelRatio: 1.45,
    starCount: 2800,
    asteroidCount: 120,
    shadows: false,
    postprocessing: true,
  },
  high: {
    pixelRatio: 1.85,
    starCount: 5200,
    asteroidCount: 180,
    shadows: true,
    postprocessing: true,
  },
};

export class QualityManager extends EventTarget {
  requested: QualityPreset;
  resolved: ResolvedQuality;

  private samples: number[] = [];
  private lastAdaptiveChange = 0;

  constructor(requested: QualityPreset) {
    super();
    this.requested = requested;
    this.resolved = this.resolve(requested);
  }

  setPreset(preset: QualityPreset): void {
    this.requested = preset;
    this.resolved = this.resolve(preset);
    this.samples = [];
    this.dispatchEvent(new CustomEvent('change', { detail: this.resolved }));
  }

  sample(delta: number, elapsed: number): void {
    if (this.requested !== 'auto' || delta <= 0 || elapsed - this.lastAdaptiveChange < 5) return;
    this.samples.push(1 / delta);
    if (this.samples.length < 180) return;

    const sorted = [...this.samples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 60;
    this.samples = [];

    if (median < 32 && this.resolved.preset !== 'low') {
      const next = this.resolved.preset === 'high' ? 'medium' : 'low';
      this.resolved = { preset: next, ...qualityMap[next] };
      this.lastAdaptiveChange = elapsed;
      this.dispatchEvent(new CustomEvent('change', { detail: this.resolved }));
    }
  }

  private resolve(preset: QualityPreset): ResolvedQuality {
    const resolvedPreset = preset === 'auto'
      ? chooseAutoQuality({
          width: window.innerWidth,
          pixelRatio: window.devicePixelRatio,
          hardwareConcurrency: navigator.hardwareConcurrency || 4,
          coarsePointer: matchMedia('(pointer: coarse)').matches,
        })
      : preset;
    return { preset: resolvedPreset, ...qualityMap[resolvedPreset] };
  }
}
