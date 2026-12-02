// Ridgeway Rush — tuning, track shape, cars and race settings.
// One clear job: every number the game balances on lives here, so a
// tweak never means hunting through the physics or the renderer.
export const GAME_NAME = 'Ridgeway Rush';
export const TRACK_NAME = 'Sunset Ridge Circuit';

export const RACE_LAPS = 3;
export const TRACK_WIDTH = 120;
export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

// The circuit: a closed loop of control points the spline runs through.
// A long main straight, a sweeping right-hander, an S-curve over the top
// and a tight hairpin on the left — a shape you can recognise at a glance.
export const TRACK_POINTS = [
  [300, 1300],
  [900, 1360],
  [1500, 1310],
  [1960, 1140],
  [2110, 800],
  [1960, 500],
  [1600, 350],
  [1300, 460],
  [1010, 300],
  [650, 380],
  [400, 600],
  [300, 950],
];

// Start line sits on the main straight; the grid forms up behind it.
export const START_POINT_INDEX = 0;

export const PHYSICS = {
  accel: 430, // px/s^2, full throttle on tarmac
  brake: 760,
  reverseAccel: 260,
  maxSpeed: 565, // px/s, about 205 km/h on the speedometer
  maxReverse: 150,
  drag: 0.22, // 1/s, aero drag at speed
  offTrackDrag: 1.35, // extra drag on the grass
  offTrackAccel: 0.45, // throttle multiplier off the racing line
  steerRate: 2.55, // rad/s at low speed
  steerAtSpeed: 1.55, // rad/s at top speed
  grip: 7.5, // 1/s, how fast sideways slide is scrubbed off
  driftGrip: 2.6, // grip while sliding hard (handbrake / full lock)
  wallPush: 340, // px/s^2 shove back inside the barrier
};

// Four cars, four silhouettes and four ways to drive them. The player car
// is the quickest off the line; the rivals trade top speed for grip.
export const CARS = [
  {
    id: 'player',
    name: 'Ember',
    driver: 'You',
    color: '#ff7a1a',
    dark: '#b34d00',
    topSpeed: 1.0,
    accel: 1.0,
    grip: 1.0,
    shape: 'wedge', // low nose, wide rear wing
  },
  {
    id: 'teal',
    name: 'Tide',
    driver: 'Mara',
    color: '#17c3b2',
    dark: '#0a7a70',
    topSpeed: 0.985,
    accel: 0.97,
    grip: 1.06,
    shape: 'box', // short, square, corners hard
  },
  {
    id: 'violet',
    name: 'Comet',
    driver: 'Ivo',
    color: '#9b5cff',
    dark: '#5c2ea6',
    topSpeed: 1.015,
    accel: 0.94,
    grip: 0.97,
    shape: 'long', // long nose, late braker
  },
  {
    id: 'lime',
    name: 'Wasp',
    driver: 'Juno',
    color: '#b8e62e',
    dark: '#6f9413',
    topSpeed: 0.97,
    accel: 1.03,
    grip: 1.02,
    shape: 'wing', // big rear wing, planted
  },
];

export const AI = {
  lookahead: 150, // px ahead on the centreline the driver aims at
  cornerSlow: 0.62, // speed factor through the tightest corners
  rubberBand: 0.05, // extra pace when far behind, less when far ahead
  rubberBandRange: 700, // px of gap before the band kicks in
  laneJitter: 26, // px of lateral wander off the racing line
};

export const HUD = {
  speedScale: 0.365, // px/s -> km/h on the dial
  minimapSize: 168,
};

// Deterministic random numbers (mulberry32) so a ?shot= scene renders
// the same frame every time it is staged.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
