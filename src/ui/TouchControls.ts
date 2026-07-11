import type { InputController } from '../systems/InputController';
import { requiredElement } from '../utils/dom';

export class TouchControls {
  private readonly joystick = requiredElement<HTMLElement>('touch-joystick');
  private readonly thumb = requiredElement<HTMLElement>('joystick-thumb');
  private readonly disposers: Array<() => void> = [];
  private joystickPointer: number | null = null;

  constructor(
    private readonly input: InputController,
    onInspect: () => void,
    onCamera: () => void,
  ) {
    this.joystick.addEventListener('pointerdown', this.onJoystickDown);
    this.joystick.addEventListener('pointermove', this.onJoystickMove);
    this.joystick.addEventListener('pointerup', this.onJoystickUp);
    this.joystick.addEventListener('pointercancel', this.onJoystickUp);
    this.bindHoldButton('touch-boost', (active) => input.setTouchBoost(active));
    this.bindHoldButton('touch-brake', (active) => input.setTouchBrake(active));
    this.bindHoldButton('touch-fire', (active) => input.setTouchFire(active));
    this.bindClickButton('touch-inspect', onInspect);
    this.bindClickButton('touch-camera', onCamera);
  }

  dispose(): void {
    this.joystick.removeEventListener('pointerdown', this.onJoystickDown);
    this.joystick.removeEventListener('pointermove', this.onJoystickMove);
    this.joystick.removeEventListener('pointerup', this.onJoystickUp);
    this.joystick.removeEventListener('pointercancel', this.onJoystickUp);
    for (const dispose of this.disposers) dispose();
    this.input.setTouchFire(false);
  }

  private bindHoldButton(id: string, callback: (active: boolean) => void): void {
    const button = requiredElement<HTMLButtonElement>(id);
    const activate = (event: PointerEvent): void => {
      button.setPointerCapture(event.pointerId);
      callback(true);
    };
    const deactivate = (): void => callback(false);
    button.addEventListener('pointerdown', activate);
    button.addEventListener('pointerup', deactivate);
    button.addEventListener('pointercancel', deactivate);
    button.addEventListener('lostpointercapture', deactivate);
    this.disposers.push(() => {
      button.removeEventListener('pointerdown', activate);
      button.removeEventListener('pointerup', deactivate);
      button.removeEventListener('pointercancel', deactivate);
      button.removeEventListener('lostpointercapture', deactivate);
    });
  }

  private bindClickButton(id: string, callback: () => void): void {
    const button = requiredElement<HTMLButtonElement>(id);
    button.addEventListener('click', callback);
    this.disposers.push(() => button.removeEventListener('click', callback));
  }

  private readonly onJoystickDown = (event: PointerEvent): void => {
    this.joystickPointer = event.pointerId;
    this.joystick.setPointerCapture(event.pointerId);
    this.updateJoystick(event);
  };

  private readonly onJoystickMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.joystickPointer) return;
    this.updateJoystick(event);
  };

  private readonly onJoystickUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.joystickPointer) return;
    this.joystickPointer = null;
    this.thumb.style.transform = 'translate(-50%, -50%)';
    this.input.setTouchFlight(0, 0);
  };

  private updateJoystick(event: PointerEvent): void {
    const bounds = this.joystick.getBoundingClientRect();
    const radius = bounds.width * 0.34;
    const offsetX = event.clientX - (bounds.left + bounds.width / 2);
    const offsetY = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(offsetX, offsetY);
    const scale = distance > radius ? radius / distance : 1;
    const x = offsetX * scale;
    const y = offsetY * scale;
    this.thumb.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    this.input.setTouchFlight(x / radius, -y / radius);
  }
}
