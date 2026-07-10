import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { ResolvedQuality } from '../systems/QualityManager';
import { vignetteShader } from '../shaders/vignette';

export class SpaceRenderer {
  readonly renderer: WebGLRenderer;

  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private postprocessing = true;
  private quality: ResolvedQuality;

  constructor(
    canvas: HTMLCanvasElement,
    scene: Scene,
    camera: PerspectiveCamera,
    quality: ResolvedQuality,
  ) {
    this.quality = quality;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: quality.preset !== 'low',
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0x02050b, 1);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.32, 0.58, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new ShaderPass(vignetteShader));
    this.setQuality(quality);
  }

  setAnimationLoop(callback: (time: number) => void): void {
    this.renderer.setAnimationLoop(callback);
  }

  setQuality(quality: ResolvedQuality): void {
    this.quality = quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
    this.postprocessing = this.postprocessing && quality.postprocessing;
    this.resize();
  }

  setPostprocessing(enabled: boolean): void {
    this.postprocessing = enabled && this.quality.postprocessing;
  }

  resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
  }

  render(scene: Scene, camera: PerspectiveCamera): void {
    if (this.postprocessing) this.composer.render();
    else this.renderer.render(scene, camera);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.composer.dispose();
    this.renderer.dispose();
  }
}
