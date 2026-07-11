import type { AppSettings, DestinationId, QualityPreset } from '../core/types';
import { destinations } from '../data/portfolio';
import {
  createElement,
  requiredElement,
  setDialogOpenState,
  trapFocus,
} from '../utils/dom';

interface NavigationCallbacks {
  onOpen(destination: DestinationId): void;
  onWaypoint(destination: DestinationId, autopilot: boolean): void;
  onShowFallback(): void;
  onSettingsChange(settings: Partial<AppSettings>): void;
}

export class NavigationController {
  private readonly drawer = requiredElement<HTMLElement>('menu-drawer');
  private readonly scrim = requiredElement<HTMLButtonElement>('menu-scrim');
  private readonly mapDialog = requiredElement<HTMLDialogElement>('map-dialog');
  private readonly settingsDialog = requiredElement<HTMLDialogElement>('settings-dialog');
  private readonly qualitySelect = requiredElement<HTMLSelectElement>('quality-select');
  private readonly menuButton = requiredElement<HTMLButtonElement>('top-menu-button');
  private previousFocus: HTMLElement | null = null;

  constructor(
    private readonly callbacks: NavigationCallbacks,
    settings: AppSettings,
  ) {
    this.buildDestinationMenu();
    this.buildMap();
    this.syncSettings(settings);
    this.bindEvents();
  }

  openMenu(): void {
    if (this.drawer.getAttribute('aria-hidden') === 'false') return;
    this.previousFocus = document.activeElement as HTMLElement | null;
    this.drawer.inert = false;
    this.drawer.setAttribute('aria-hidden', 'false');
    this.menuButton.setAttribute('aria-expanded', 'true');
    this.scrim.hidden = false;
    document.body.classList.add('menu-open');
    requestAnimationFrame(() => this.drawer.querySelector<HTMLElement>('button')?.focus());
  }

  closeMenu(): void {
    if (this.drawer.getAttribute('aria-hidden') === 'true') return;
    this.drawer.setAttribute('aria-hidden', 'true');
    this.menuButton.setAttribute('aria-expanded', 'false');
    this.drawer.inert = true;
    this.scrim.hidden = true;
    document.body.classList.remove('menu-open');
    this.previousFocus?.focus();
  }

  toggleMenu(): void {
    if (this.drawer.getAttribute('aria-hidden') === 'false') this.closeMenu();
    else this.openMenu();
  }

  openMap(): void {
    this.closeMenu();
    this.mapDialog.showModal();
    setDialogOpenState(true);
    requestAnimationFrame(() => this.mapDialog.querySelector<HTMLElement>('button')?.focus());
  }

  closeMap(): void {
    if (!this.mapDialog.open) return;
    this.mapDialog.close();
    setDialogOpenState(false);
  }

  openSettings(section: 'graphics' | 'accessibility' = 'graphics'): void {
    requiredElement<HTMLElement>('settings-kicker').textContent = section === 'graphics'
      ? 'Display'
      : 'Accessibility';
    this.settingsDialog.showModal();
    setDialogOpenState(true);
    requestAnimationFrame(() => {
      (section === 'graphics' ? this.qualitySelect : requiredElement<HTMLInputElement>('reduced-motion-toggle')).focus();
    });
  }

  closeAll(): boolean {
    let closed = false;
    if (this.drawer.getAttribute('aria-hidden') === 'false') {
      this.closeMenu();
      closed = true;
    }
    if (this.mapDialog.open) {
      this.closeMap();
      closed = true;
    }
    if (this.settingsDialog.open) {
      this.settingsDialog.close();
      setDialogOpenState(false);
      closed = true;
    }
    return closed;
  }

  private buildDestinationMenu(): void {
    const menu = requiredElement<HTMLElement>('destination-menu');
    destinations.forEach((destination, index) => {
      const entry = createElement('div', 'destination-entry');
      entry.append(createElement('span', undefined, String(index).padStart(2, '0')));
      entry.append(createElement('strong', undefined, destination.label));
      const actions = createElement('div', 'destination-actions');
      const open = createElement('button', undefined, 'Open');
      open.type = 'button';
      open.addEventListener('click', () => {
        this.closeMenu();
        this.callbacks.onOpen(destination.id);
      });
      const fly = createElement('button', undefined, 'Guide');
      fly.type = 'button';
      fly.addEventListener('click', () => {
        this.closeMenu();
        this.callbacks.onWaypoint(destination.id, true);
      });
      actions.append(open, fly);
      entry.append(actions);
      menu.append(entry);
    });
  }

  private buildMap(): void {
    const container = requiredElement<HTMLElement>('map-destinations');
    destinations.forEach((destination) => {
      const entry = createElement('div', 'map-destination');
      entry.append(createElement('strong', undefined, destination.label));
      const actions = createElement('div', 'destination-actions');
      const open = createElement('button', undefined, 'Open');
      open.type = 'button';
      open.addEventListener('click', () => {
        this.closeMap();
        this.callbacks.onOpen(destination.id);
      });
      const fly = createElement('button', undefined, 'Fly');
      fly.type = 'button';
      fly.addEventListener('click', () => {
        this.closeMap();
        this.callbacks.onWaypoint(destination.id, true);
      });
      actions.append(open, fly);
      entry.append(actions);
      container.append(entry);
    });
  }

  private bindEvents(): void {
    ['top-menu-button', 'nav-menu-button'].forEach((id) => {
      requiredElement<HTMLButtonElement>(id).addEventListener('click', () => this.toggleMenu());
    });
    this.scrim.addEventListener('click', () => this.closeMenu());
    this.drawer.querySelector<HTMLElement>('[data-close-menu]')?.addEventListener('click', () => this.closeMenu());
    this.drawer.addEventListener('keydown', (event) => {
      trapFocus(event, this.drawer);
      if (event.key === 'Escape') this.closeMenu();
    });
    requiredElement<HTMLButtonElement>('map-button').addEventListener('click', () => this.openMap());
    requiredElement<HTMLButtonElement>('touch-map').addEventListener('click', () => this.openMap());
    this.mapDialog.querySelector<HTMLElement>('[data-close-map]')?.addEventListener('click', () => this.closeMap());
    this.mapDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.closeMap();
    });
    this.mapDialog.addEventListener('keydown', (event) => trapFocus(event, this.mapDialog));
    requiredElement<HTMLButtonElement>('graphics-button').addEventListener('click', () => this.openSettings('graphics'));
    requiredElement<HTMLButtonElement>('accessibility-button').addEventListener('click', () => this.openSettings('accessibility'));
    this.settingsDialog.addEventListener('close', () => setDialogOpenState(false));
    this.settingsDialog.addEventListener('keydown', (event) => trapFocus(event, this.settingsDialog));

    this.qualitySelect.addEventListener('change', () => {
      this.callbacks.onSettingsChange({ quality: this.qualitySelect.value as QualityPreset });
    });
    this.bindCheckbox('postprocessing-toggle', 'postprocessing');
    this.bindCheckbox('reduced-motion-toggle', 'reducedMotion');
    this.bindCheckbox('camera-motion-toggle', 'reduceCameraMotion');
    this.bindCheckbox('contrast-toggle', 'highContrast');
    this.bindCheckbox('guided-settings-toggle', 'guidedMode');
    requiredElement<HTMLButtonElement>('settings-fallback').addEventListener('click', () => this.callbacks.onShowFallback());
    requiredElement<HTMLButtonElement>('open-fallback').addEventListener('click', () => this.callbacks.onShowFallback());
  }

  private bindCheckbox(id: string, key: keyof AppSettings): void {
    const input = requiredElement<HTMLInputElement>(id);
    input.addEventListener('change', () => this.callbacks.onSettingsChange({ [key]: input.checked }));
  }

  private syncSettings(settings: AppSettings): void {
    this.qualitySelect.value = settings.quality;
    requiredElement<HTMLInputElement>('postprocessing-toggle').checked = settings.postprocessing;
    requiredElement<HTMLInputElement>('reduced-motion-toggle').checked = settings.reducedMotion;
    requiredElement<HTMLInputElement>('camera-motion-toggle').checked = settings.reduceCameraMotion;
    requiredElement<HTMLInputElement>('contrast-toggle').checked = settings.highContrast;
    requiredElement<HTMLInputElement>('guided-settings-toggle').checked = settings.guidedMode;
  }
}
