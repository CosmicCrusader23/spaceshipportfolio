import type { Object3D, Vector3 } from 'three';

export type DestinationId =
  | 'home'
  | 'about'
  | 'projects'
  | 'achievements'
  | 'writing'
  | 'contact';

export type QualityPreset = 'auto' | 'low' | 'medium' | 'high';

export type InteractiveKind =
  | 'destination'
  | 'project'
  | 'achievement'
  | 'post';

export interface Interactable {
  id: string;
  destination: DestinationId;
  label: string;
  kind: InteractiveKind;
  object: Object3D;
  interactionRadius: number;
  collisionRadius: number;
  contentId?: string;
}

export interface NearbyTarget {
  target: Interactable;
  distance: number;
}

export interface FlightTelemetry {
  position: Vector3;
  speed: number;
  speedLimit: number;
  maximumSpeed: number;
  boostEnergy: number;
  autopilot: boolean;
  destination: DestinationId | null;
}

export interface AccessibilitySettings {
  reducedMotion: boolean;
  reduceCameraMotion: boolean;
  highContrast: boolean;
  postprocessing: boolean;
}

export interface AppSettings extends AccessibilitySettings {
  quality: QualityPreset;
  sound: boolean;
  guidedMode: boolean;
  speedLimit: number;
}
