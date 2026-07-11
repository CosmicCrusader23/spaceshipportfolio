import type { AppSettings, QualityPreset } from './types';
import { FLIGHT_TUNING, normalizeSpeedLimit } from '../config/tuning';

const STORAGE_KEY = 'cosmic-portfolio-settings-v2';
const qualityPresets: QualityPreset[] = ['auto', 'low', 'medium', 'high'];

export const defaultSettings = (): AppSettings => ({
  quality: 'auto',
  sound: false,
  guidedMode: matchMedia('(pointer: coarse)').matches,
  speedLimit: FLIGHT_TUNING.maxSpeed,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  reduceCameraMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  highContrast: false,
  postprocessing: !matchMedia('(pointer: coarse)').matches,
});

export const loadSettings = (): AppSettings => {
  const defaults = defaultSettings();
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<AppSettings>;
    return {
      ...defaults,
      ...parsed,
      quality: qualityPresets.includes(parsed.quality ?? 'auto') ? parsed.quality ?? 'auto' : 'auto',
      speedLimit: normalizeSpeedLimit(parsed.speedLimit),
      sound: false,
    };
  } catch {
    return defaults;
  }
};

export const saveSettings = (settings: AppSettings): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...settings,
      speedLimit: normalizeSpeedLimit(settings.speedLimit),
      sound: false,
    }));
  } catch {
    // Browsers may disable storage. Settings still work for the current visit.
  }
};

export const applySettingsClasses = (settings: AppSettings): void => {
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  document.body.classList.toggle('high-contrast', settings.highContrast);
};
