export interface InputState {
  forward: boolean;
  reverse: boolean;
  yawLeft: boolean;
  yawRight: boolean;
  pitchUp: boolean;
  pitchDown: boolean;
  rollLeft: boolean;
  rollRight: boolean;
  boost: boolean;
  brake: boolean;
  fire: boolean;
  touchYaw: number;
  touchThrust: number;
}

type ActionName = 'interact' | 'map' | 'camera' | 'reset' | 'menu';

const emptyState = (): InputState => ({
  forward: false,
  reverse: false,
  yawLeft: false,
  yawRight: false,
  pitchUp: false,
  pitchDown: false,
  rollLeft: false,
  rollRight: false,
  boost: false,
  brake: false,
  fire: false,
  touchYaw: 0,
  touchThrust: 0,
});

export class InputController {
  readonly state = emptyState();

  canInteract = false;
  enabled = false;

  private mouseYaw = 0;
  private mousePitch = 0;
  private thrustTap = 0;
  private keyFire = false;
  private mouseFire = false;
  private touchFire = false;
  private firePulse = false;
  private readonly actions = new Set<ActionName>();
  private touchLookPointer: number | null = null;
  private touchLookX = 0;
  private touchLookY = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.reset);
    window.addEventListener('mouseup', this.onWindowMouseUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.addEventListener('click', this.requestPointerLock);
    canvas.addEventListener('mousedown', this.onCanvasMouseDown);
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    canvas.addEventListener('pointerup', this.onCanvasPointerUp);
    canvas.addEventListener('pointercancel', this.onCanvasPointerUp);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  consumeMouseDelta(): { yaw: number; pitch: number } {
    const delta = { yaw: this.mouseYaw, pitch: this.mousePitch };
    this.mouseYaw = 0;
    this.mousePitch = 0;
    return delta;
  }

  consumeAction(action: ActionName): boolean {
    const queued = this.actions.has(action);
    this.actions.delete(action);
    return queued;
  }

  consumeFirePulse(): boolean {
    const queued = this.firePulse;
    this.firePulse = false;
    return queued;
  }

  get hasPendingThrustTap(): boolean {
    return this.thrustTap !== 0;
  }

  consumeThrustTap(): number {
    const value = this.thrustTap;
    this.thrustTap = 0;
    return value;
  }

  queueAction(action: ActionName): void {
    this.actions.add(action);
  }

  setTouchFlight(yaw: number, thrust: number): void {
    this.state.touchYaw = Math.max(-1, Math.min(1, yaw));
    this.state.touchThrust = Math.max(-1, Math.min(1, thrust));
  }

  setTouchBoost(active: boolean): void {
    this.state.boost = active;
  }

  setTouchBrake(active: boolean): void {
    this.state.brake = active;
  }

  setTouchFire(active: boolean): void {
    this.touchFire = active;
    if (active) this.firePulse = true;
    this.syncFireState();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.reset);
    window.removeEventListener('mouseup', this.onWindowMouseUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('click', this.requestPointerLock);
    this.canvas.removeEventListener('mousedown', this.onCanvasMouseDown);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.removeEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.removeEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onCanvasPointerUp);
  }

  private readonly isTypingTarget = (target: EventTarget | null): boolean => {
    const element = target as HTMLElement | null;
    return Boolean(element?.closest('input, textarea, select, [contenteditable="true"]'));
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || this.isTypingTarget(event.target)) return;
    if (event.repeat && ['KeyM', 'KeyF', 'KeyR', 'Enter', 'Escape'].includes(event.code)) return;

    switch (event.code) {
      case 'KeyW':
        if (!event.repeat) this.thrustTap += 1;
        this.state.forward = true;
        break;
      case 'KeyS':
        if (!event.repeat) this.thrustTap -= 1;
        this.state.reverse = true;
        break;
      case 'KeyA': this.state.yawLeft = true; break;
      case 'KeyD': this.state.yawRight = true; break;
      case 'ArrowUp': this.state.pitchUp = true; event.preventDefault(); break;
      case 'ArrowDown': this.state.pitchDown = true; event.preventDefault(); break;
      case 'KeyQ': this.state.rollLeft = true; break;
      case 'KeyE':
        if (this.canInteract) this.actions.add('interact');
        else this.state.rollRight = true;
        break;
      case 'Enter': this.actions.add('interact'); break;
      case 'ShiftLeft':
      case 'ShiftRight': this.state.boost = true; break;
      case 'Space': this.state.brake = true; event.preventDefault(); break;
      case 'KeyX':
        this.keyFire = true;
        if (!event.repeat) this.firePulse = true;
        this.syncFireState();
        break;
      case 'KeyM': this.actions.add('map'); break;
      case 'KeyF': this.actions.add('camera'); break;
      case 'KeyR': this.actions.add('reset'); break;
      case 'Escape': this.actions.add('menu'); break;
      default: break;
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW': this.state.forward = false; break;
      case 'KeyS': this.state.reverse = false; break;
      case 'KeyA': this.state.yawLeft = false; break;
      case 'KeyD': this.state.yawRight = false; break;
      case 'ArrowUp': this.state.pitchUp = false; break;
      case 'ArrowDown': this.state.pitchDown = false; break;
      case 'KeyQ': this.state.rollLeft = false; break;
      case 'KeyE': this.state.rollRight = false; break;
      case 'ShiftLeft':
      case 'ShiftRight': this.state.boost = false; break;
      case 'Space': this.state.brake = false; break;
      case 'KeyX':
        this.keyFire = false;
        this.syncFireState();
        break;
      default: break;
    }
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled || document.pointerLockElement !== this.canvas) return;
    this.mouseYaw += event.movementX;
    this.mousePitch += event.movementY;
  };

  private readonly requestPointerLock = (): void => {
    if (!this.enabled || matchMedia('(pointer: coarse)').matches) return;
    void this.canvas.requestPointerLock();
  };

  private readonly onCanvasMouseDown = (event: MouseEvent): void => {
    if (!this.enabled || event.button !== 0) return;
    event.preventDefault();
    this.firePulse = true;
    if (document.pointerLockElement !== this.canvas) return;
    this.mouseFire = true;
    this.syncFireState();
  };

  private readonly onWindowMouseUp = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    this.mouseFire = false;
    this.syncFireState();
  };

  private readonly onPointerLockChange = (): void => {
    if (document.pointerLockElement === this.canvas) return;
    this.mouseFire = false;
    this.syncFireState();
  };

  private readonly onCanvasPointerDown = (event: PointerEvent): void => {
    if (!this.enabled || event.pointerType !== 'touch' || this.touchLookPointer !== null) return;
    this.touchLookPointer = event.pointerId;
    this.touchLookX = event.clientX;
    this.touchLookY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private readonly onCanvasPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.touchLookPointer) return;
    this.mouseYaw += (event.clientX - this.touchLookX) * 1.3;
    this.mousePitch += (event.clientY - this.touchLookY) * 1.3;
    this.touchLookX = event.clientX;
    this.touchLookY = event.clientY;
  };

  private readonly onCanvasPointerUp = (event: PointerEvent): void => {
    if (event.pointerId === this.touchLookPointer) this.touchLookPointer = null;
  };

  private readonly reset = (): void => {
    Object.assign(this.state, emptyState());
    this.mouseYaw = 0;
    this.mousePitch = 0;
    this.thrustTap = 0;
    this.keyFire = false;
    this.mouseFire = false;
    this.touchFire = false;
    this.firePulse = false;
  };

  private syncFireState(): void {
    this.state.fire = this.enabled && (this.keyFire || this.mouseFire || this.touchFire);
  }
}
