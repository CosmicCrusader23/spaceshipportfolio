import {
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from 'three';
import {
  CAMERA_TUNING,
  FLIGHT_TUNING,
  WORLD_TUNING,
  resolveFlightSpeedCaps,
  type FlightSpeedCaps,
} from '../config/tuning';
import type { DestinationId, FlightTelemetry, Interactable } from '../core/types';
import type { Spacecraft } from '../scene/Spacecraft';
import type { InputController } from './InputController';
import { clamp01, dampFactor, normalizeDistance } from './math';

export type CameraMode = 'chase' | 'cockpit';

export class FlightController {
  readonly velocity = new Vector3();

  cameraMode: CameraMode = 'chase';
  paused = true;
  boostEnergy = 100;
  enginePower = 0;

  private autopilotTarget: Interactable | null = null;
  private readonly forward = new Vector3();
  private readonly targetPosition = new Vector3();
  private readonly direction = new Vector3();
  private readonly normal = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly desiredQuaternion = new Quaternion();
  private readonly cameraPosition = new Vector3();
  private readonly cameraTarget = new Vector3();
  private readonly cameraOffset = new Vector3();
  private readonly cameraLookAhead = new Vector3();
  private speedCaps: FlightSpeedCaps;
  private elapsed = 0;

  constructor(
    private readonly spacecraft: Spacecraft,
    private readonly input: InputController,
    private readonly interactables: readonly Interactable[],
    speedLimit: number = FLIGHT_TUNING.maxSpeed,
  ) {
    this.speedCaps = resolveFlightSpeedCaps(speedLimit);
    this.reset();
  }

  get telemetry(): FlightTelemetry {
    return {
      position: this.spacecraft.root.position,
      speed: this.velocity.length(),
      speedLimit: this.speedCaps.cruise,
      maximumSpeed: this.speedCaps.boost,
      boostEnergy: this.boostEnergy,
      autopilot: this.autopilotTarget !== null,
      destination: this.autopilotTarget?.destination ?? null,
    };
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.velocity.multiplyScalar(0.25);
  }

  setSpeedLimit(speedLimit: number): number {
    this.speedCaps = resolveFlightSpeedCaps(speedLimit);
    const activeMaximumSpeed = this.input.state.boost && this.boostEnergy > 0
      ? this.speedCaps.boost
      : this.speedCaps.cruise;
    if (this.velocity.lengthSq() > activeMaximumSpeed * activeMaximumSpeed) {
      this.velocity.setLength(activeMaximumSpeed);
    }
    return this.speedCaps.cruise;
  }

  setDestination(target: Interactable, engageAutopilot = false): void {
    this.autopilotTarget = engageAutopilot ? target : null;
  }

  clearAutopilot(): void {
    this.autopilotTarget = null;
  }

  getAutopilotTarget(): Interactable | null {
    return this.autopilotTarget;
  }

  toggleCamera(): CameraMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    return this.cameraMode;
  }

  reset(): void {
    this.spacecraft.root.position.fromArray(WORLD_TUNING.initialShipPosition);
    this.velocity.set(0, 0, 0);
    this.boostEnergy = 100;
    this.autopilotTarget = null;
    this.orientToward(new Vector3(0, 2, 0), 1);
  }

  fastTravel(target: Interactable): void {
    target.object.getWorldPosition(this.targetPosition);
    const offsetDistance = target.collisionRadius + target.interactionRadius * 0.7 + 4;
    this.direction.copy(this.spacecraft.root.position).sub(this.targetPosition);
    if (this.direction.lengthSq() < 0.01) this.direction.set(0, 0.25, 1);
    this.direction.normalize();
    this.spacecraft.root.position.copy(this.targetPosition).addScaledVector(this.direction, offsetDistance);
    this.velocity.set(0, 0, 0);
    this.orientToward(this.targetPosition, 1);
    this.autopilotTarget = null;
  }

  update(delta: number, nearest: { target: Interactable; distance: number } | null): void {
    this.elapsed += delta;
    if (this.paused) {
      this.enginePower += (0.08 - this.enginePower) * dampFactor(4, delta);
      this.spacecraft.update(this.enginePower, false, this.elapsed, delta);
      return;
    }

    const manualInput =
      this.input.state.forward ||
      this.input.state.reverse ||
      this.input.state.yawLeft ||
      this.input.state.yawRight ||
      this.input.hasPendingThrustTap ||
      Math.abs(this.input.state.touchYaw) > 0.08 ||
      Math.abs(this.input.state.touchThrust) > 0.08;
    if (manualInput && this.autopilotTarget) this.autopilotTarget = null;

    if (this.autopilotTarget) this.updateAutopilot(delta);
    else this.updateManualFlight(delta);

    const slowFactor = nearest
      ? 1 - normalizeDistance(nearest.distance, nearest.target.interactionRadius * 1.6) * (1 - FLIGHT_TUNING.proximitySlowdown)
      : 1;
    this.velocity.multiplyScalar(Math.pow(FLIGHT_TUNING.drag * slowFactor, delta * 60));
    this.applyCollisionPrevention();
    this.spacecraft.root.position.addScaledVector(this.velocity, delta);

    if (this.spacecraft.root.position.length() > WORLD_TUNING.resetDistance) this.reset();

    const activeMaximumSpeed = this.autopilotTarget
      ? this.speedCaps.autopilot
      : this.input.state.boost && this.boostEnergy > 0
        ? this.speedCaps.boost
        : this.speedCaps.cruise;
    const speedRatio = clamp01(this.velocity.length() / activeMaximumSpeed);
    const thrusting = this.input.state.forward || this.input.state.touchThrust > 0.08 || this.autopilotTarget;
    const targetPower = thrusting ? 0.35 + speedRatio * 0.65 : 0.12 + speedRatio * 0.25;
    this.enginePower += (targetPower - this.enginePower) * dampFactor(7, delta);
    const bankInput =
      (this.input.state.yawLeft ? 1 : 0) -
      (this.input.state.yawRight ? 1 : 0) -
      this.input.state.touchYaw;
    this.spacecraft.setBank(bankInput * 0.38);
    this.spacecraft.update(this.enginePower, this.input.state.boost, this.elapsed, delta);
  }

  updateCamera(camera: PerspectiveCamera, reduceCameraMotion: boolean, delta: number): void {
    if (this.cameraMode === 'cockpit') {
      this.spacecraft.cockpitAnchor.getWorldPosition(this.cameraPosition);
      camera.position.lerp(this.cameraPosition, dampFactor(14, delta));
      camera.quaternion.slerp(this.spacecraft.root.quaternion, dampFactor(13, delta));
      return;
    }

    this.cameraOffset.fromArray(CAMERA_TUNING.chaseOffset).applyQuaternion(this.spacecraft.root.quaternion);
    this.cameraPosition.copy(this.spacecraft.root.position).add(this.cameraOffset);
    if (!reduceCameraMotion && this.input.state.boost) {
      this.cameraPosition.x += Math.sin(this.elapsed * 28) * 0.035;
      this.cameraPosition.y += Math.cos(this.elapsed * 32) * 0.025;
    }

    const lag = reduceCameraMotion ? CAMERA_TUNING.reducedMotionLag : CAMERA_TUNING.positionLag;
    camera.position.lerp(this.cameraPosition, dampFactor(lag, delta));
    this.cameraLookAhead.fromArray(CAMERA_TUNING.chaseLookAhead).applyQuaternion(this.spacecraft.root.quaternion);
    this.cameraTarget.copy(this.spacecraft.root.position).add(this.cameraLookAhead);
    camera.lookAt(this.cameraTarget);
  }

  private updateManualFlight(delta: number): void {
    const mouse = this.input.consumeMouseDelta();
    const yawInput =
      (this.input.state.yawLeft ? 1 : 0) -
      (this.input.state.yawRight ? 1 : 0) -
      this.input.state.touchYaw;
    const pitchInput = (this.input.state.pitchUp ? 1 : 0) - (this.input.state.pitchDown ? 1 : 0);
    const rollInput = (this.input.state.rollLeft ? 1 : 0) - (this.input.state.rollRight ? 1 : 0);

    this.spacecraft.root.rotateY(yawInput * FLIGHT_TUNING.keyboardTurnSpeed * delta - mouse.yaw * FLIGHT_TUNING.mouseSensitivity);
    this.spacecraft.root.rotateX(pitchInput * FLIGHT_TUNING.keyboardTurnSpeed * delta - mouse.pitch * FLIGHT_TUNING.mouseSensitivity);
    this.spacecraft.root.rotateZ(rollInput * FLIGHT_TUNING.keyboardTurnSpeed * 0.9 * delta);
    this.spacecraft.root.quaternion.normalize();

    const touchThrust = this.input.state.touchThrust;
    const thrustInput =
      (this.input.state.forward ? 1 : 0) -
      (this.input.state.reverse ? 1 : 0) +
      touchThrust +
      this.input.consumeThrustTap() * 0.16;
    const boosting = this.input.state.boost && thrustInput > 0 && this.boostEnergy > 0;
    const thrust = thrustInput >= 0 ? FLIGHT_TUNING.thrust : FLIGHT_TUNING.reverseThrust;
    const multiplier = boosting ? FLIGHT_TUNING.boostMultiplier : 1;
    this.forward.set(0, 0, -1).applyQuaternion(this.spacecraft.root.quaternion);
    this.velocity.addScaledVector(this.forward, thrustInput * thrust * multiplier * delta);

    if (boosting) this.boostEnergy = Math.max(0, this.boostEnergy - FLIGHT_TUNING.boostDrain * delta);
    else this.boostEnergy = Math.min(100, this.boostEnergy + FLIGHT_TUNING.boostRecharge * delta);

    const maxSpeed = boosting ? this.speedCaps.boost : this.speedCaps.cruise;
    if (this.velocity.lengthSq() > maxSpeed * maxSpeed) this.velocity.setLength(maxSpeed);
    if (this.input.state.brake) this.velocity.multiplyScalar(Math.pow(FLIGHT_TUNING.brakeDrag, delta * 60));
  }

  private updateAutopilot(delta: number): void {
    const target = this.autopilotTarget;
    if (!target) return;
    target.object.getWorldPosition(this.targetPosition);
    const distance = this.spacecraft.root.position.distanceTo(this.targetPosition);
    const arrivalDistance = target.collisionRadius + Math.max(FLIGHT_TUNING.autopilotArrivalDistance, target.interactionRadius * 0.72);

    if (distance <= arrivalDistance) {
      this.velocity.multiplyScalar(Math.pow(0.82, delta * 60));
      if (this.velocity.length() < 0.3) this.autopilotTarget = null;
      return;
    }

    this.orientToward(this.targetPosition, dampFactor(FLIGHT_TUNING.autopilotTurnRate, delta));
    this.forward.set(0, 0, -1).applyQuaternion(this.spacecraft.root.quaternion);
    const approach = clamp01((distance - arrivalDistance) / 24);
    this.velocity.addScaledVector(this.forward, FLIGHT_TUNING.autopilotThrust * Math.max(0.22, approach) * delta);
    if (this.velocity.length() > this.speedCaps.autopilot) this.velocity.setLength(this.speedCaps.autopilot);
    this.boostEnergy = Math.min(100, this.boostEnergy + FLIGHT_TUNING.boostRecharge * delta);
  }

  private applyCollisionPrevention(): void {
    for (const target of this.interactables) {
      target.object.getWorldPosition(this.targetPosition);
      this.normal.copy(this.spacecraft.root.position).sub(this.targetPosition);
      const distance = this.normal.length();
      const minimum = target.collisionRadius + FLIGHT_TUNING.collisionPadding;
      if (distance >= minimum || distance < 0.0001) continue;

      this.normal.multiplyScalar(1 / distance);
      this.spacecraft.root.position.copy(this.targetPosition).addScaledVector(this.normal, minimum);
      const inwardVelocity = this.velocity.dot(this.normal);
      if (inwardVelocity < 0) this.velocity.addScaledVector(this.normal, -inwardVelocity * 1.12);
    }
  }

  private orientToward(target: Vector3, amount: number): void {
    this.matrix.lookAt(this.spacecraft.root.position, target, this.spacecraft.root.up);
    this.desiredQuaternion.setFromRotationMatrix(this.matrix);
    this.spacecraft.root.quaternion.slerp(this.desiredQuaternion, amount);
  }
}

export const findDestinationInteractable = (
  interactables: readonly Interactable[],
  destination: DestinationId,
): Interactable => {
  const target = interactables.find(
    (interactable) => interactable.destination === destination && interactable.kind === 'destination',
  );
  if (!target) throw new Error(`No interactable exists for ${destination}.`);
  return target;
};
