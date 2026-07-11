import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings, loadSettings, saveSettings } from '../core/settings';

const STORAGE_KEY = 'cosmic-portfolio-settings-v2';

describe('portfolio settings', () => {
  let values: Map<string, string>;

  beforeEach(() => {
    values = new Map<string, string>();
    const storage: Storage = {
      get length() { return values.size; },
      clear: () => values.clear(),
      getItem: (key) => values.get(key) ?? null,
      key: (index) => [...values.keys()][index] ?? null,
      removeItem: (key) => { values.delete(key); },
      setItem: (key, value) => { values.set(key, value); },
    };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('defaults legacy settings to the original 24 u/s cruise speed', () => {
    values.set(STORAGE_KEY, JSON.stringify({ quality: 'medium' }));
    expect(loadSettings().speedLimit).toBe(24);
  });

  it('sanitizes loaded and saved speed limits', () => {
    values.set(STORAGE_KEY, JSON.stringify({ speedLimit: 100 }));
    expect(loadSettings().speedLimit).toBe(24);

    saveSettings({ ...defaultSettings(), speedLimit: -5 });
    const saved = JSON.parse(values.get(STORAGE_KEY)!) as { speedLimit: number };
    expect(saved.speedLimit).toBe(6);
  });
});
