import { PerspectiveCamera, Vector3 } from 'three';
import type { FlightTelemetry, Interactable, NearbyTarget } from '../core/types';
import { destinations } from '../data/portfolio';
import { requiredElement } from '../utils/dom';
import { clamp01 } from '../systems/math';
import { FLIGHT_TUNING, normalizeSpeedLimit } from '../config/tuning';

export interface HUDControllerOptions {
  speedLimit?: number;
  onSpeedLimitChange?: (speedLimit: number) => void;
}

export class HUDController {
  private readonly currentLocation = requiredElement<HTMLElement>('current-location');
  private readonly destinationName = requiredElement<HTMLElement>('destination-name');
  private readonly speedValue = requiredElement<HTMLElement>('speed-value');
  private readonly speedMeter = requiredElement<HTMLElement>('speed-meter');
  private readonly boostValue = requiredElement<HTMLElement>('boost-value');
  private readonly boostMeter = requiredElement<HTMLElement>('boost-meter');
  private readonly autopilotState = requiredElement<HTMLElement>('autopilot-state');
  private readonly nearbyPrompt = requiredElement<HTMLElement>('nearby-prompt');
  private readonly nearbyName = requiredElement<HTMLElement>('nearby-name');
  private readonly nearbyDistance = requiredElement<HTMLElement>('nearby-distance');
  private readonly reticle = requiredElement<HTMLElement>('target-reticle');
  private readonly radarDestination = requiredElement<HTMLElement>('radar-destination');
  private readonly radarDistance = requiredElement<HTMLElement>('radar-distance');
  private readonly locationSubtitle = requiredElement<HTMLElement>('location-subtitle');
  private readonly speedLimitInput = document.querySelector<HTMLInputElement>('#speed-limit');
  private readonly speedLimitValue = document.querySelector<HTMLElement>('#speed-limit-value');
  private readonly markerLayer = document.createElement('div');
  private readonly markerPosition = new Vector3();
  private readonly worldPosition = new Vector3();
  private readonly markers = new Map<string, { button: HTMLButtonElement; target: Interactable }>();
  private waypoint: Interactable | null = null;

  constructor(
    destinationTargets: readonly Interactable[],
    onWaypoint: (target: Interactable) => void,
    private readonly options: HUDControllerOptions = {},
  ) {
    this.configureSpeedLimitControl(options.speedLimit ?? FLIGHT_TUNING.maxSpeed);
    this.markerLayer.className = 'world-markers';
    this.markerLayer.setAttribute('aria-label', 'Visible portfolio destinations');
    requiredElement<HTMLElement>('game-ui').append(this.markerLayer);

    for (const definition of destinations) {
      if (definition.id === 'home') continue;
      const target = destinationTargets.find(
        (candidate) => candidate.destination === definition.id && candidate.kind === 'destination',
      );
      if (!target) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `world-marker world-marker-${definition.id}`;
      button.innerHTML = `<span>${definition.label}</span><small>—</small>`;
      button.addEventListener('click', () => onWaypoint(target));
      this.markerLayer.append(button);
      this.markers.set(definition.id, { button, target });
    }
  }

  setWaypoint(target: Interactable | null): void {
    this.waypoint = target;
    this.destinationName.textContent = target?.label ?? 'None';
    this.radarDestination.textContent = target?.label.toUpperCase() ?? 'NO WAYPOINT';
    for (const marker of this.markers.values()) {
      marker.button.classList.toggle('is-waypoint', marker.target.destination === target?.destination);
    }
  }

  setSoundEnabled(enabled: boolean): void {
    const button = requiredElement<HTMLButtonElement>('sound-button');
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('is-active', enabled);
  }

  setSpeedLimit(speedLimit: number): void {
    const normalized = normalizeSpeedLimit(speedLimit);
    if (this.speedLimitInput) {
      this.speedLimitInput.value = String(normalized);
      this.speedLimitInput.setAttribute('aria-valuetext', `${normalized} units per second`);
    }
    if (this.speedLimitValue) this.speedLimitValue.textContent = `${normalized} u/s`;
  }

  update(
    telemetry: FlightTelemetry,
    nearest: NearbyTarget | null,
    nearby: NearbyTarget | null,
    camera: PerspectiveCamera,
  ): void {
    const speed = telemetry.speed;
    this.speedValue.textContent = `${speed.toFixed(speed < 10 ? 1 : 0)} u/s`;
    this.speedMeter.style.width = `${clamp01(speed / telemetry.maximumSpeed) * 100}%`;
    this.setSpeedLimit(telemetry.speedLimit);
    this.boostValue.textContent = `${Math.round(telemetry.boostEnergy)}%`;
    this.boostMeter.style.width = `${clamp01(telemetry.boostEnergy / 100) * 100}%`;
    this.autopilotState.hidden = !telemetry.autopilot;

    if (nearest && nearest.distance < nearest.target.interactionRadius * 2.4) {
      this.currentLocation.textContent = `${nearest.target.destination[0]!.toUpperCase()}${nearest.target.destination.slice(1)} orbit`;
      this.locationSubtitle.textContent = `${nearest.target.destination.toUpperCase()} ORBIT`;
    } else {
      this.currentLocation.textContent = 'Deep space';
      this.locationSubtitle.textContent = 'developer and ctfer';
    }

    if (nearby) {
      this.nearbyPrompt.hidden = false;
      this.nearbyName.textContent = nearby.target.label;
      this.nearbyDistance.textContent = `${Math.max(0, nearby.distance).toFixed(1)}m`;
      this.reticle.classList.add('is-targeting');
    } else {
      this.nearbyPrompt.hidden = true;
      this.reticle.classList.remove('is-targeting');
    }

    if (this.waypoint) {
      this.waypoint.object.getWorldPosition(this.worldPosition);
      const distance = telemetry.position.distanceTo(this.worldPosition) - this.waypoint.collisionRadius;
      this.radarDistance.textContent = `${Math.max(0, distance).toFixed(0)}m`;
    } else {
      this.radarDistance.textContent = '—';
    }

    this.updateMarkers(telemetry, camera);
  }

  dispose(): void {
    this.speedLimitInput?.removeEventListener('input', this.onSpeedLimitInput);
    this.speedLimitInput?.removeEventListener('pointerdown', this.onSpeedLimitPointer);
    this.speedLimitInput?.removeEventListener('pointermove', this.onSpeedLimitPointer);
    this.markerLayer.remove();
  }

  private configureSpeedLimitControl(speedLimit: number): void {
    if (this.speedLimitInput) {
      this.speedLimitInput.min = String(FLIGHT_TUNING.minSpeedLimit);
      this.speedLimitInput.max = String(FLIGHT_TUNING.maxSpeed);
      this.speedLimitInput.step = String(FLIGHT_TUNING.speedLimitStep);
      this.speedLimitInput.addEventListener('input', this.onSpeedLimitInput);
      this.speedLimitInput.addEventListener('pointerdown', this.onSpeedLimitPointer);
      this.speedLimitInput.addEventListener('pointermove', this.onSpeedLimitPointer);
    }
    this.setSpeedLimit(speedLimit);
  }

  private readonly onSpeedLimitInput = (): void => {
    if (!this.speedLimitInput) return;
    const speedLimit = normalizeSpeedLimit(Number(this.speedLimitInput.value));
    this.applySpeedLimit(speedLimit);
  };

  private readonly onSpeedLimitPointer = (event: PointerEvent): void => {
    if (!this.speedLimitInput) return;
    if (event.type === 'pointermove' && event.buttons !== 1) return;
    event.preventDefault();
    if (event.type === 'pointerdown') this.speedLimitInput.setPointerCapture(event.pointerId);
    const rect = this.speedLimitInput.getBoundingClientRect();
    const ratio = clamp01((event.clientX - rect.left) / Math.max(1, rect.width));
    const min = FLIGHT_TUNING.minSpeedLimit;
    const max = FLIGHT_TUNING.maxSpeed;
    const step = FLIGHT_TUNING.speedLimitStep;
    const speedLimit = normalizeSpeedLimit(min + Math.round(((max - min) * ratio) / step) * step);
    this.speedLimitInput.value = String(speedLimit);
    this.applySpeedLimit(speedLimit);
  };

  private applySpeedLimit(speedLimit: number): void {
    this.setSpeedLimit(speedLimit);
    this.options.onSpeedLimitChange?.(speedLimit);
  }

  private updateMarkers(telemetry: FlightTelemetry, camera: PerspectiveCamera): void {
    for (const { button, target } of this.markers.values()) {
      target.object.getWorldPosition(this.worldPosition);
      this.markerPosition.copy(this.worldPosition).project(camera);
      const visible = this.markerPosition.z > -1 && this.markerPosition.z < 1 && Math.abs(this.markerPosition.x) < 1.08 && Math.abs(this.markerPosition.y) < 0.98;
      button.hidden = !visible;
      if (!visible) continue;
      button.style.transform = `translate3d(${(this.markerPosition.x * 0.5 + 0.5) * window.innerWidth}px, ${(-this.markerPosition.y * 0.5 + 0.5) * window.innerHeight}px, 0)`;
      const distance = telemetry.position.distanceTo(this.worldPosition) - target.collisionRadius;
      button.querySelector('small')!.textContent = `${Math.max(0, distance).toFixed(0)}m`;
    }
  }
}
