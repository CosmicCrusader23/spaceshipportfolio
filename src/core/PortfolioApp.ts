import {
  FogExp2,
  PerspectiveCamera,
  Scene,
} from 'three';
import { UI_TUNING } from '../config/tuning';
import type {
  AppSettings,
  DestinationId,
  Interactable,
} from './types';
import { destinations } from '../data/portfolio';
import { AudioManager } from '../audio/AudioManager';
import { Spacecraft } from '../scene/Spacecraft';
import { SpaceRenderer } from '../scene/SpaceRenderer';
import { World } from '../scene/World';
import { FlightController, findDestinationInteractable } from '../systems/FlightController';
import { InputController } from '../systems/InputController';
import { LaserProjectileSystem } from '../systems/LaserProjectileSystem';
import { ProximitySystem } from '../systems/ProximitySystem';
import { QualityManager, type ResolvedQuality } from '../systems/QualityManager';
import { ContentPanel } from '../ui/ContentPanel';
import { HUDController } from '../ui/HUDController';
import { NavigationController } from '../ui/NavigationController';
import { TouchControls } from '../ui/TouchControls';
import { requiredElement, supportsWebGL } from '../utils/dom';
import { applySettingsClasses, loadSettings, saveSettings } from './settings';

const destinationIds = new Set<DestinationId>(destinations.map((destination) => destination.id));

export class PortfolioApp {
  private readonly canvas = requiredElement<HTMLCanvasElement>('space-canvas');
  private readonly gameUI = requiredElement<HTMLElement>('game-ui');
  private readonly loadingScreen = requiredElement<HTMLElement>('loading-screen');
  private readonly introScreen = requiredElement<HTMLElement>('intro-screen');
  private readonly accessiblePortfolio = requiredElement<HTMLElement>('accessible-portfolio');
  private readonly laserStatus = requiredElement<HTMLOutputElement>('laser-status');
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 520);
  private readonly audio = new AudioManager();

  private settings: AppSettings = loadSettings();
  private quality!: QualityManager;
  private renderer!: SpaceRenderer;
  private world!: World;
  private spacecraft!: Spacecraft;
  private input!: InputController;
  private flight!: FlightController;
  private proximity!: ProximitySystem;
  private projectiles!: LaserProjectileSystem;
  private hud!: HUDController;
  private navigation!: NavigationController;
  private content!: ContentPanel;
  private touchControls!: TouchControls;
  private waypoint: Interactable | null = null;
  private nearby: ReturnType<ProximitySystem['findNearby']> = null;
  private launched = false;
  private disposed = false;
  private frameElapsed = 0;
  private lastFrameTime = performance.now();
  private fallbackTimer = 0;
  private laserFeedbackUntil = 0;

  async initialize(): Promise<void> {
    applySettingsClasses(this.settings);
    this.scheduleLoadingFallback();
    this.setLoadingProgress(5, 'Checking WebGL support…');

    if (!supportsWebGL()) {
      this.showFallback();
      return;
    }

    this.accessiblePortfolio.inert = true;

    this.scene.fog = new FogExp2(0x02050b, 0.0018);
    this.setLoadingProgress(15, 'Calibrating graphics quality…');
    this.quality = new QualityManager(this.settings.quality);

    this.setLoadingProgress(28, 'Starting the render pipeline…');
    this.renderer = new SpaceRenderer(this.canvas, this.scene, this.camera, this.quality.resolved);

    this.setLoadingProgress(46, 'Charting the solar system…');
    this.world = new World(this.scene, this.quality.resolved);

    this.setLoadingProgress(60, 'Bringing the scout ship online…');
    this.spacecraft = new Spacecraft();
    this.scene.add(this.spacecraft.root);

    this.setLoadingProgress(72, 'Linking flight and proximity systems…');
    this.input = new InputController(this.canvas);
    this.flight = new FlightController(
      this.spacecraft,
      this.input,
      this.world.interactables,
      this.settings.speedLimit,
    );
    this.proximity = new ProximitySystem(this.world.interactables);
    this.projectiles = new LaserProjectileSystem(this.scene, this.spacecraft, this.world.interactables);

    this.setLoadingProgress(86, 'Connecting the navigation interface…');
    this.buildInterface();
    this.bindEvents();
    this.applyQuality(this.quality.resolved);

    this.renderer.setAnimationLoop(this.onFrame);
    this.resize();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    this.setLoadingProgress(100, 'Navigation ready.');
    clearTimeout(this.fallbackTimer);
    this.revealExperience();
  }

  showFallback = (): void => {
    clearTimeout(this.fallbackTimer);
    this.content?.close('none');
    this.navigation?.closeAll();
    this.input?.setEnabled(false);
    this.flight?.setPaused(true);
    this.projectiles?.clear();
    this.laserFeedbackUntil = 0;
    this.gameUI.classList.remove('laser-fired');
    this.laserStatus.value = 'Laser ready';
    document.exitPointerLock?.();
    document.body.classList.remove('interactive-ready', 'dialog-open', 'menu-open');
    document.body.classList.add('fallback-mode');
    this.accessiblePortfolio.inert = false;
    requiredElement<HTMLButtonElement>('return-to-space').hidden = !this.renderer;
    this.loadingScreen.hidden = true;
  };

  private buildInterface(): void {
    const destinationTargets = this.world.interactables.filter((target) => target.kind === 'destination');
    this.hud = new HUDController(
      destinationTargets,
      (target) => this.setWaypoint(target, false),
      {
        speedLimit: this.settings.speedLimit,
        onSpeedLimitChange: (speedLimit) => this.updateSettings({ speedLimit }),
      },
    );
    this.content = new ContentPanel({
      onPauseChange: (paused) => {
        this.flight.setPaused(paused);
        this.input.setEnabled(!paused && this.launched);
        if (paused) document.exitPointerLock?.();
      },
      onOpen: () => this.audio.playInterfaceTone('open'),
      onClose: () => this.audio.playInterfaceTone('close'),
    });
    this.navigation = new NavigationController(
      {
        onOpen: (destination) => this.openDestination(destination),
        onWaypoint: (destination, autopilot) => this.setWaypointForDestination(destination, autopilot),
        onShowFallback: this.showFallback,
        onSettingsChange: (settings) => this.updateSettings(settings),
      },
      this.settings,
    );
    this.touchControls = new TouchControls(
      this.input,
      () => this.inspectNearby(),
      () => this.toggleCamera(),
    );
    this.gameUI.dataset.cameraMode = this.flight.cameraMode;
  }

  private bindEvents(): void {
    requiredElement<HTMLButtonElement>('launch-button').addEventListener('click', () => this.launch());
    requiredElement<HTMLButtonElement>('skip-intro-button').addEventListener('click', () => this.launch());
    requiredElement<HTMLButtonElement>('menu-explore-button').addEventListener('click', () => {
      this.launch();
      this.navigation.openMenu();
    });
    requiredElement<HTMLButtonElement>('loading-fallback').addEventListener('click', this.showFallback);
    requiredElement<HTMLButtonElement>('return-to-space').addEventListener('click', () => this.returnToSpace());
    requiredElement<HTMLButtonElement>('inspect-button').addEventListener('click', () => this.inspectNearby());
    requiredElement<HTMLButtonElement>('reopen-tutorial').addEventListener('click', () => this.showTutorial());
    requiredElement<HTMLButtonElement>('close-controls-hint').addEventListener('click', () => this.hideTutorial());
    requiredElement<HTMLButtonElement>('sound-button').addEventListener('click', () => void this.toggleSound());
    requiredElement<HTMLButtonElement>('guided-toggle').addEventListener('click', () => {
      this.updateSettings({ guidedMode: !this.settings.guidedMode });
      if (this.settings.guidedMode && this.waypoint) this.flight.setDestination(this.waypoint, true);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-waypoint]').forEach((button) => {
      button.addEventListener('click', () => {
        const destination = button.dataset.waypoint as DestinationId | undefined;
        if (destination && destinationIds.has(destination)) this.setWaypointForDestination(destination, this.settings.guidedMode);
      });
    });

    this.quality.addEventListener('change', (event) => {
      this.applyQuality((event as CustomEvent<ResolvedQuality>).detail);
    });
    window.addEventListener('resize', this.resize);
    window.addEventListener('popstate', this.onPopState);
    window.addEventListener('beforeunload', this.dispose, { once: true });
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, { passive: false });
  }

  private revealExperience(): void {
    this.loadingScreen.setAttribute('aria-busy', 'false');
    this.loadingScreen.classList.add('is-leaving');
    const returning = localStorage.getItem('cosmic-intro-seen') === 'true';
    const delay = returning ? UI_TUNING.returningIntroDelay : UI_TUNING.freshIntroDelay;
    window.setTimeout(() => {
      this.loadingScreen.hidden = true;
      const route = this.readRoute();
      if (route.destination) {
        this.launch(false);
        window.setTimeout(() => this.content.open(route.destination!, route.item, 'none'), 250);
      } else {
        this.introScreen.hidden = false;
      }
    }, delay);
  }

  private launch(showTutorial = true): void {
    if (!this.launched) {
      this.launched = true;
      localStorage.setItem('cosmic-intro-seen', 'true');
      this.introScreen.classList.add('is-leaving');
      window.setTimeout(() => { this.introScreen.hidden = true; }, 620);
      this.gameUI.hidden = false;
      document.body.classList.add('interactive-ready');
      document.body.classList.remove('fallback-mode');
      this.accessiblePortfolio.inert = true;
      this.flight.setPaused(false);
      this.input.setEnabled(true);
      if (showTutorial && localStorage.getItem('cosmic-controls-seen') !== 'true') this.showTutorial();
      else this.hideTutorial(false);
    }
  }

  private returnToSpace(): void {
    if (!this.renderer) return;
    document.body.classList.remove('fallback-mode');
    document.body.classList.add('interactive-ready');
    this.accessiblePortfolio.inert = true;
    requiredElement<HTMLButtonElement>('return-to-space').hidden = true;
    this.launch(false);
    this.flight.setPaused(false);
    this.input.setEnabled(true);
  }

  private openDestination(destination: DestinationId, contentId?: string): void {
    if (!this.launched) this.launch(false);
    this.content.open(destination, contentId);
  }

  private inspectNearby(): void {
    if (!this.nearby) return;
    this.openDestination(this.nearby.target.destination, this.nearby.target.contentId);
  }

  private setWaypointForDestination(destination: DestinationId, autopilot: boolean): void {
    const target = findDestinationInteractable(this.world.interactables, destination);
    this.setWaypoint(target, autopilot);
  }

  private setWaypoint(target: Interactable, autopilot: boolean): void {
    this.waypoint = target;
    this.hud.setWaypoint(target);
    this.flight.setDestination(target, autopilot || this.settings.guidedMode);
    this.audio.playInterfaceTone('confirm');
  }

  private async toggleSound(): Promise<void> {
    this.settings.sound = !this.settings.sound;
    await this.audio.setEnabled(this.settings.sound);
    this.hud.setSoundEnabled(this.settings.sound);
  }

  private updateSettings(changes: Partial<AppSettings>): void {
    const previousQuality = this.settings.quality;
    this.settings = { ...this.settings, ...changes };
    if (changes.speedLimit !== undefined) {
      this.settings.speedLimit = this.flight.setSpeedLimit(this.settings.speedLimit);
      this.hud.setSpeedLimit(this.settings.speedLimit);
    }
    saveSettings(this.settings);
    applySettingsClasses(this.settings);
    if (previousQuality !== this.settings.quality) this.quality.setPreset(this.settings.quality);
    this.renderer.setPostprocessing(this.settings.postprocessing);
    requiredElement<HTMLButtonElement>('guided-toggle').setAttribute('aria-pressed', String(this.settings.guidedMode));
    requiredElement<HTMLInputElement>('guided-settings-toggle').checked = this.settings.guidedMode;
    requiredElement<HTMLInputElement>('postprocessing-toggle').checked = this.settings.postprocessing;
    requiredElement<HTMLInputElement>('reduced-motion-toggle').checked = this.settings.reducedMotion;
    requiredElement<HTMLInputElement>('camera-motion-toggle').checked = this.settings.reduceCameraMotion;
    requiredElement<HTMLInputElement>('contrast-toggle').checked = this.settings.highContrast;
  }

  private showTutorial(): void {
    requiredElement<HTMLElement>('controls-hint').hidden = false;
  }

  private hideTutorial(persist = true): void {
    requiredElement<HTMLElement>('controls-hint').hidden = true;
    if (persist) localStorage.setItem('cosmic-controls-seen', 'true');
  }

  private applyQuality(quality: ResolvedQuality): void {
    this.world?.setQuality(quality);
    this.projectiles?.setQuality(quality);
    this.renderer?.setQuality(quality);
    this.renderer?.setPostprocessing(this.settings.postprocessing);
  }

  private readonly onFrame = (time: number): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.lastFrameTime = time;
      return;
    }
    const delta = Math.min(Math.max(0, (time - this.lastFrameTime) / 1000), 0.05);
    this.lastFrameTime = time;
    this.frameElapsed += delta;
    this.world.update(this.frameElapsed, delta);

    let nearest = this.proximity.findNearest(this.spacecraft.root.position);
    this.flight.update(delta, nearest);
    const weaponsBlocked = document.body.classList.contains('dialog-open')
      || document.body.classList.contains('menu-open');
    const firePulse = this.input.consumeFirePulse();
    const fireRequested = this.input.state.fire || firePulse;
    const projectileFrame = this.projectiles.update(
      delta,
      fireRequested && !weaponsBlocked,
      this.flight.velocity,
    );
    if (projectileFrame.volleysFired > 0) this.laserFeedbackUntil = time + 420;
    const firingFeedback = time < this.laserFeedbackUntil;
    this.gameUI.classList.toggle('laser-fired', firingFeedback);
    this.laserStatus.value = firingFeedback ? 'Firing' : 'Laser ready';
    nearest = this.proximity.findNearest(this.spacecraft.root.position);
    this.nearby = this.proximity.findNearby(this.spacecraft.root.position);
    this.input.canInteract = this.nearby !== null;

    if (this.input.consumeAction('interact')) this.inspectNearby();
    if (this.input.consumeAction('map')) this.navigation.openMap();
    if (this.input.consumeAction('camera')) this.toggleCamera();
    if (this.input.consumeAction('reset')) {
      this.flight.reset();
      this.projectiles.clear();
      this.laserFeedbackUntil = 0;
      this.gameUI.classList.remove('laser-fired');
      this.laserStatus.value = 'Laser ready';
      this.waypoint = null;
      this.hud.setWaypoint(null);
    }
    if (this.input.consumeAction('menu')) this.navigation.closeAll();

    this.flight.updateCamera(this.camera, this.settings.reduceCameraMotion || this.settings.reducedMotion, delta);
    this.hud.update(this.flight.telemetry, nearest, this.nearby, this.camera);
    this.audio.update(this.flight.enginePower, this.input.state.boost);
    this.quality.sample(delta, this.frameElapsed);
    this.renderer.render(this.scene, this.camera);
  };

  private readonly resize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer?.resize();
  };

  private toggleCamera(): void {
    this.gameUI.dataset.cameraMode = this.flight.toggleCamera();
    this.audio.playInterfaceTone('confirm');
  }

  private readonly onPopState = (): void => {
    const route = this.readRoute();
    if (route.destination) this.content.open(route.destination, route.item, 'none');
    else this.content.close('none');
  };

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.showFallback();
  };

  private readRoute(): { destination?: DestinationId; item?: string } {
    const url = new URL(window.location.href);
    const value = url.searchParams.get('destination');
    const destination = value && destinationIds.has(value as DestinationId) ? value as DestinationId : undefined;
    const item = url.searchParams.get('item') ?? undefined;
    return { ...(destination ? { destination } : {}), ...(item ? { item } : {}) };
  }

  private scheduleLoadingFallback(): void {
    this.fallbackTimer = window.setTimeout(() => {
      requiredElement<HTMLButtonElement>('loading-fallback').hidden = false;
    }, UI_TUNING.loaderFallbackDelay);
  }

  private setLoadingProgress(progress: number, status: string): void {
    const progressElement = requiredElement<HTMLElement>('loading-progress');
    progressElement.setAttribute('aria-valuenow', String(progress));
    requiredElement<HTMLElement>('loading-progress-bar').style.width = `${progress}%`;
    requiredElement<HTMLElement>('loading-status').textContent = status;
  }

  private readonly dispose = (): void => {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.fallbackTimer);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('popstate', this.onPopState);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.touchControls?.dispose();
    this.hud?.dispose();
    this.input?.dispose();
    this.projectiles?.dispose();
    this.audio.dispose();
    this.spacecraft?.dispose();
    this.world?.dispose();
    this.renderer?.dispose();
  };
}
