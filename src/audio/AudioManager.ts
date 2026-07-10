import { clamp01 } from '../systems/math';

export class AudioManager {
  enabled = false;

  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscillator: OscillatorNode | null = null;
  private shimmerOscillator: OscillatorNode | null = null;
  private shimmerGain: GainNode | null = null;

  async setEnabled(enabled: boolean): Promise<void> {
    if (enabled && !this.context) this.initialize();
    this.enabled = enabled;
    if (!this.context || !this.master) return;
    if (this.context.state === 'suspended' && enabled) await this.context.resume();
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.linearRampToValueAtTime(enabled ? 0.07 : 0, this.context.currentTime + 0.18);
  }

  update(enginePower: number, boost: boolean): void {
    if (!this.context || !this.engineGain || !this.engineOscillator || !this.shimmerGain || !this.shimmerOscillator) return;
    const now = this.context.currentTime;
    const power = clamp01(enginePower);
    this.engineOscillator.frequency.setTargetAtTime(56 + power * 42 + (boost ? 28 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.04 + power * 0.14 + (boost ? 0.06 : 0), now, 0.08);
    this.shimmerOscillator.frequency.setTargetAtTime(124 + power * 38, now, 0.14);
    this.shimmerGain.gain.setTargetAtTime(0.008 + power * 0.012, now, 0.15);
  }

  playInterfaceTone(direction: 'open' | 'close' | 'confirm' = 'confirm'): void {
    if (!this.enabled || !this.context || !this.master) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = direction === 'open' ? 540 : direction === 'close' ? 310 : 720;
    gain.gain.setValueAtTime(0.035, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + 0.16);
    oscillator.connect(gain).connect(this.master);
    oscillator.start();
    oscillator.stop(this.context.currentTime + 0.17);
  }

  dispose(): void {
    this.engineOscillator?.stop();
    this.shimmerOscillator?.stop();
    void this.context?.close();
    this.context = null;
  }

  private initialize(): void {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);

    const lowPass = this.context.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 420;
    lowPass.Q.value = 0.8;
    lowPass.connect(this.master);

    this.engineOscillator = this.context.createOscillator();
    this.engineOscillator.type = 'sawtooth';
    this.engineGain = this.context.createGain();
    this.engineGain.gain.value = 0.05;
    this.engineOscillator.connect(this.engineGain).connect(lowPass);
    this.engineOscillator.start();

    this.shimmerOscillator = this.context.createOscillator();
    this.shimmerOscillator.type = 'sine';
    this.shimmerGain = this.context.createGain();
    this.shimmerGain.gain.value = 0.008;
    this.shimmerOscillator.connect(this.shimmerGain).connect(this.master);
    this.shimmerOscillator.start();
  }
}
