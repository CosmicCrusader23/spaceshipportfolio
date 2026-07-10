import type { AppSettings, QualityPreset } from './types';

const STORAGE_KEY = 'cosmic-portfolio-settings-v2';
const qualityPresets: QualityPreset[] = ['auto', 'low', 'medium', 'high'];

export const defaultSettings = (): AppSettings => ({
  quality: 'auto',
  sound: false,
  guidedMode: matchMedia('(pointer: coarse)').matches,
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
      sound: false,
    };
  } catch {
    return defaults;
  }
};

export const saveSettings = (settings: AppSettings): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, sound: false }));
  } catch {
    // Browsers may disable storage. Settings still work for the current visit.
  }
};

export const applySettingsClasses = (settings: AppSettings): void => {
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  document.body.classList.toggle('high-contrast', settings.highContrast);
};
