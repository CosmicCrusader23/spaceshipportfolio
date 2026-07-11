import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TUNING,
  normalizeSpeedLimit,
  resolveFlightSpeedCaps,
} from '../config/tuning';
import type { Interactable } from '../core/types';
import { Spacecraft } from '../scene/Spacecraft';
import { FlightController } from '../systems/FlightController';
import type { InputController, InputState } from '../systems/InputController';

const createInput = (): InputController => {
  const state: InputState = {
    forward: false,
    reverse: false,
    yawLeft: false,
    yawRight: false,
    pitchUp: false,
    pitchDown: false,
    rollLeft: false,
    rollRight: false,
    fire: false,
    boost: false,
    brake: false,
    touchYaw: 0,
    touchThrust: 0,
  };

  return {
    state,
    hasPendingThrustTap: false,
    consumeMouseDelta: () => ({ yaw: 0, pitch: 0 }),
    consumeThrustTap: () => 0,
  } as unknown as InputController;
};

const createTarget = (): Interactable => {
  const object = new Object3D();
  object.position.set(0, 8, -100);
  return {
    id: 'target',
    destination: 'projects',
    label: 'Projects',
    kind: 'destination',
    object,
    interactionRadius: 8,
    collisionRadius: 2,
  };
};

describe('flight speed limits', () => {
  it('normalizes values to the supported integer range', () => {
    expect(normalizeSpeedLimit(undefined)).toBe(24);
    expect(normalizeSpeedLimit(Number.NaN)).toBe(24);
    expect(normalizeSpeedLimit(2)).toBe(6);
    expect(normalizeSpeedLimit(30)).toBe(24);
    expect(normalizeSpeedLimit(12.6)).toBe(13);
  });

  it('derives proportional manual, boost, and autopilot caps', () => {
    expect(resolveFlightSpeedCaps(24)).toEqual({
      cruise: 24,
      boost: 43,
      autopilot: 18.72,
    });
    const minimum = resolveFlightSpeedCaps(6);
    expect(minimum.cruise).toBe(6);
    expect(minimum.boost).toBeCloseTo(10.75);
    expect(minimum.autopilot).toBeCloseTo(4.68);
  });

  it('publishes the selected limits and applies each runtime cap', () => {
    const spacecraft = new Spacecraft();
    const input = createInput();
    const target = createTarget();
    const flight = new FlightController(spacecraft, input, [target], 6);
    flight.paused = false;

    expect(flight.telemetry.speedLimit).toBe(6);
    expect(flight.telemetry.maximumSpeed).toBeCloseTo(10.75);

    flight.velocity.set(FLIGHT_TUNING.boostMaxSpeed, 0, 0);
    flight.update(1 / 60, null);
    expect(flight.telemetry.speed).toBeLessThanOrEqual(6);

    input.state.forward = true;
    input.state.boost = true;
    flight.velocity.set(FLIGHT_TUNING.boostMaxSpeed, 0, 0);
    flight.update(1 / 60, null);
    expect(flight.telemetry.speed).toBeLessThanOrEqual(10.75);

    input.state.forward = false;
    input.state.boost = false;
    flight.setDestination(target, true);
    flight.velocity.set(FLIGHT_TUNING.boostMaxSpeed, 0, 0);
    flight.update(1 / 60, null);
    expect(flight.telemetry.speed).toBeLessThanOrEqual(4.68);

    spacecraft.dispose();
  });

  it('clamps immediately when the cruise speed limit is lowered', () => {
    const spacecraft = new Spacecraft();
    const input = createInput();
    const flight = new FlightController(spacecraft, input, [createTarget()], 24);

    flight.velocity.set(20, 0, 0);

    expect(flight.setSpeedLimit(8)).toBe(8);
    expect(flight.telemetry.speedLimit).toBe(8);
    expect(flight.telemetry.speed).toBeLessThanOrEqual(8);

    spacecraft.dispose();
  });
});
