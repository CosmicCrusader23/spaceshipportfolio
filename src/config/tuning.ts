export const WORLD_TUNING = {
  resetDistance: 260,
  initialShipPosition: [0, 8, 35] as const,
  starRadius: 220,
  lowStars: 1200,
  mediumStars: 2800,
  highStars: 5200,
  asteroidCount: 180,
} as const;

export const FLIGHT_TUNING = {
  thrust: 18,
  reverseThrust: 9,
  boostMultiplier: 2.15,
  drag: 0.965,
  brakeDrag: 0.86,
  maxSpeed: 24,
  boostMaxSpeed: 43,
  angularDamping: 0.86,
  keyboardTurnSpeed: 1.25,
  mouseSensitivity: 0.0018,
  boostDrain: 28,
  boostRecharge: 18,
  proximitySlowdown: 0.72,
  collisionPadding: 2.5,
  autopilotArrivalDistance: 9,
  autopilotTurnRate: 2.3,
  autopilotThrust: 15,
} as const;

export const CAMERA_TUNING = {
  chaseOffset: [0, 4.8, 13.5] as const,
  chaseLookAhead: [0, 1.2, -8] as const,
  firstPersonOffset: [0, 1.05, -0.5] as const,
  positionLag: 5.4,
  rotationLag: 6.2,
  reducedMotionLag: 11,
} as const;

export const UI_TUNING = {
  loaderFallbackDelay: 8000,
  returningIntroDelay: 250,
  freshIntroDelay: 900,
  proximityRefreshRate: 80,
} as const;
