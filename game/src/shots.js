// Ridgeway Rush — screenshot scenes. One clear job: stage a ?shot= scene
// by playing the real race forward from a fresh start with an autopilot,
// so every screenshot is a frame a short game really produces, and the
// same seed always gives the same frame.
import { RACE_LAPS, CARS } from './config.js';
import { pointAt, nearestOnTrack, advanceProgress, lapOfProgress, progressInLap } from './track.js';
import { stepCar, separateCars } from './car.js';
import { createDriver, aiControls } from './ai.js';

const STEP = 1 / 60;
const START_SECONDS = 0; // the start scene is the grid under the lights
const PLAY_SECONDS = 16;
const RACE_SECONDS = 34;
const END_LIMIT_SECONDS = 300;

// The autopilot drives the player's car like a decent club racer: it aims
// at a point up the road, lifts for corners and never cuts them.
function autopilot(car, state) {
  const driver = state.playerDriver;
  return aiControls(driver, car, {
    track: state.track,
    time: state.time,
    playerProgress: car.progress,
    myProgress: car.progress,
  }, STEP);
}

function surfaceFor(state, car) {
  const near = nearestOnTrack(state.track, car.x, car.y, car.hint);
  car.hint = near.index;
  const limit = state.track.halfWidth + 26;
  const offTrack = near.dist > state.track.halfWidth - 8;
  let pushX = 0;
  let pushY = 0;
  if (near.dist > limit) {
    const s = state.track.samples[near.index];
    pushX = (s.x - car.x) / near.dist;
    pushY = (s.y - car.y) / near.dist;
  }
  return { offTrack, pushX, pushY, near };
}

function addSkid(state, car, prevX, prevY) {
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const bx = car.x - cos * 12;
  const by = car.y - sin * 12;
  const px = prevX - cos * 12;
  const py = prevY - sin * 12;
  for (const side of [-1, 1]) {
    const ox = -sin * side * 8;
    const oy = cos * side * 8;
    state.skids.push({ x1: px + ox, y1: py + oy, x2: bx + ox, y2: by + oy, life: 3.5, maxLife: 3.5 });
  }
  if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);
}

// The lap rule, same as the live game: every checkpoint in order, then
// the line, then the lap counts.
function crossCheckpoint(state, car, nowMs) {
  if (car.progress < 0) return;
  const inLap = progressInLap(state.track, car.progress);
  for (let c = 0; c < 3; c += 1) {
    if (!car.checkpoints[c] && inLap >= state.track.checkpoints[c]) car.checkpoints[c] = true;
  }
  const lap = lapOfProgress(state.track, car.progress);
  if (lap > car.lap && car.checkpoints.every(Boolean)) {
    const lapMs = nowMs - car.lapStartMs;
    car.lapStartMs = nowMs;
    if (car === state.cars[0]) {
      state.race.lastLapMs = lapMs;
      state.race.bestLapMs = state.race.bestLapMs == null ? lapMs : Math.min(state.race.bestLapMs, lapMs);
      state.race.lap = Math.min(lap + 1, RACE_LAPS);
      state.race.finalLap = state.race.lap === RACE_LAPS;
    }
    car.lap = lap;
    car.checkpoints = [false, false, false];
    if (lap >= RACE_LAPS && car.finishMs == null) car.finishMs = nowMs;
  }
}

function simulate(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let s = 0; s < steps; s += 1) {
    const nowMs = state.raceTime * 1000;
    state.raceTime += STEP;
    state.time += STEP;
    state.race.elapsedMs = state.raceTime * 1000;
    for (let i = 0; i < state.cars.length; i += 1) {
      const car = state.cars[i];
      const prevX = car.x;
      const prevY = car.y;
      const surface = surfaceFor(state, car);
      const controls = i === 0 ? autopilot(car, state) : aiControls(state.drivers[i], car, {
        track: state.track,
        time: state.time,
        playerProgress: state.cars[0].progress,
        myProgress: car.progress,
      }, STEP);
      stepCar(car, controls, STEP, surface);
      car.progress = advanceProgress(state.track, car.progress, surface.near.index);
      crossCheckpoint(state, car, nowMs);
      if (car.sliding > 0.45 && Math.abs(car.speed) > 200) addSkid(state, car, prevX, prevY);
    }
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) separateCars(state.cars[i], state.cars[j]);
    }
    const order = [...state.cars].sort((a, b) => b.progress - a.progress);
    state.race.position = order.indexOf(state.cars[0]) + 1;
    for (const skid of state.skids) skid.life -= STEP;
    state.skids = state.skids.filter((sk) => sk.life > 0);
    if (state.cars[0].finishMs != null) break; // the player's race is run
  }
  return state;
}

// Stage `name` on a fresh race and return the state to paint.
export function stageShot(name, state, options = {}) {
  const track = state.track;
  // Fresh grid, same as newRace but with the player's own autopilot.
  state.playerDriver = createDriver(CARS[0], 0.5);
  state.playerDriver.aggression = 1.0;
  state.playerDriver.spec = CARS[0];
  for (let i = 0; i < state.cars.length; i += 1) {
    const back = 46 + Math.floor(i / 2) * 52;
    const side = i % 2 === 0 ? -26 : 26;
    const at = pointAt(track, track.totalLength - back);
    const car = state.cars[i];
    car.x = at.x - Math.sin(at.angle) * side;
    car.y = at.y + Math.cos(at.angle) * side;
    car.angle = at.angle;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.progress = -back / 9;
    car.hint = 0;
    car.checkpoints = [false, false, false];
    car.lap = 0;
    car.lapStartMs = 0;
    car.finishMs = null;
  }
  state.skids = [];
  state.particles = [];
  state.time = 0;
  state.raceTime = 0;
  state.shake = 0;
  state.goFlash = 0;
  state.finishFlash = 0;
  state.race = { lap: 1, position: 4, finalLap: false, finished: false, elapsedMs: 0, lastLapMs: null, bestLapMs: null };

  if (name === 'play') {
    state.screen = 'race';
    simulate(state, PLAY_SECONDS);
  } else if (name === 'race') {
    state.screen = 'race';
    simulate(state, RACE_SECONDS);
  } else if (name === 'end') {
    state.screen = 'race';
    simulate(state, END_LIMIT_SECONDS);
    // Any rival still out there gets a time just behind the last finisher,
    // so the results table reads like a race, not a retirement list.
    let lastFinish = state.cars[0].finishMs ?? state.raceTime * 1000;
    for (const car of state.cars) {
      if (car.finishMs == null) {
        lastFinish += 900 + Math.round(state.rng() * 2400);
        car.finishMs = lastFinish;
      }
    }
    state.race.finished = true;
    state.screen = 'finish';
    state.finishFlash = 0;
  } else {
    // start: the grid, two lights lit, engines waiting.
    state.screen = 'countdown';
    state.countdown = 1.4;
    state.countdownStep = 2;
  }
  return { state };
}
