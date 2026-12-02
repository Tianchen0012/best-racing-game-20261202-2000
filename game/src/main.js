// Ridgeway Rush — the game itself. One clear job: own the race state,
// step it every frame, and hand it to the renderer. Screens: menu,
// countdown, race, paused, finish. ?shot=start|play|race|end stages a
// deterministic scene instead of running the loop.
import { GAME_NAME, RACE_LAPS, CARS, PHYSICS, HUD, mulberry32 } from './config.js';
import { buildTrack, pointAt, nearestOnTrack, advanceProgress, lapOfProgress, progressInLap } from './track.js';
import { createCar, stepCar, separateCars } from './car.js';
import { createDriver, aiControls } from './ai.js';
import { createInput, driveInput, pressed, clickedIn } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;

const input = createInput(canvas);
const audio = createAudio();
const track = buildTrack();

function newRace() {
  const rng = mulberry32(seed);
  const cars = [];
  const drivers = [];
  // Grid: two rows of two, staggered behind the start line on the straight.
  for (let i = 0; i < CARS.length; i += 1) {
    const back = 46 + Math.floor(i / 2) * 52;
    const side = i % 2 === 0 ? -26 : 26;
    const at = pointAt(track, track.totalLength - back);
    const x = at.x - Math.sin(at.angle) * side;
    const y = at.y + Math.cos(at.angle) * side;
    const car = createCar(CARS[i], x, y, at.angle);
    car.progress = -back / 9; // samples behind the line, so lap 1 starts clean
    car.hint = 0;
    car.checkpoints = [false, false, false];
    car.lap = 0;
    car.lapStartMs = 0;
    car.finishMs = null;
    cars.push(car);
    drivers.push(createDriver(CARS[i], 0.2 + rng() * 0.7));
  }
  return {
    track,
    cars,
    drivers,
    rng,
    screen: 'menu',
    time: 0,
    raceTime: 0,
    countdown: 0,
    countdownStep: 0,
    goFlash: 0,
    finishFlash: 0,
    shake: 0,
    skids: [],
    particles: [],
    menuButton: null,
    race: {
      lap: 1,
      position: 1,
      finalLap: false,
      finished: false,
      elapsedMs: 0,
      lastLapMs: null,
      bestLapMs: null,
    },
  };
}

let state = newRace();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// The barrier: how far a car is off the centreline, and the shove that
// pushes it back when it reaches the fence.
function surfaceFor(car) {
  const near = nearestOnTrack(track, car.x, car.y, car.hint);
  car.hint = near.index;
  const limit = track.halfWidth + 26;
  const offTrack = near.dist > track.halfWidth - 8;
  let pushX = 0;
  let pushY = 0;
  if (near.dist > limit) {
    const s = track.samples[near.index];
    const nx = (s.x - car.x) / near.dist;
    const ny = (s.y - car.y) / near.dist;
    pushX = nx;
    pushY = ny;
  }
  return { offTrack, pushX, pushY, near };
}

function addSkid(car, prevX, prevY) {
  // Two marks, one per rear wheel, fading over a few seconds.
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

function spawnParticles(car, kind, n) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const sp = 20 + state.rng() * 70;
    state.particles.push({
      x: car.x - Math.cos(car.angle) * 14 + (state.rng() - 0.5) * 16,
      y: car.y - Math.sin(car.angle) * 14 + (state.rng() - 0.5) * 16,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.5 + state.rng() * 0.5,
      maxLife: 1,
      size: kind === 'spark' ? 2.5 : 4 + state.rng() * 4,
      color: kind === 'spark' ? '#ffd166' : kind === 'dust' ? '#c9b18a' : '#7fae62',
    });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

function crossCheckpoint(car, race, nowMs) {
  if (car.progress < 0) return; // still on the grid, behind the line
  const inLap = progressInLap(track, car.progress);
  for (let c = 0; c < 3; c += 1) {
    if (!car.checkpoints[c] && inLap >= track.checkpoints[c]) car.checkpoints[c] = true;
  }
  const lap = lapOfProgress(track, car.progress);
  if (lap > car.lap) {
    // A lap only counts with every checkpoint passed in order.
    if (car.checkpoints.every(Boolean)) {
      const lapMs = nowMs - car.lapStartMs;
      car.lapStartMs = nowMs;
      if (car === state.cars[0]) {
        race.lastLapMs = lapMs;
        race.bestLapMs = race.bestLapMs == null ? lapMs : Math.min(race.bestLapMs, lapMs);
        race.lap = Math.min(lap + 1, RACE_LAPS);
        race.finalLap = race.lap === RACE_LAPS;
      }
      car.lap = lap;
      car.checkpoints = [false, false, false];
      if (lap >= RACE_LAPS && car.finishMs == null) {
        car.finishMs = nowMs;
        if (car === state.cars[0]) {
          race.finished = true;
          state.finishFlash = 1.6;
          state.screen = 'finish';
          audio.engine(0, false, false);
        }
      }
    } else {
      // Crossed the line without the checkpoints: the lap does not count.
      car.checkpoints = [false, false, false];
    }
  }
}

function stepRace(dt) {
  const nowMs = state.raceTime * 1000;
  state.raceTime += dt;
  state.race.elapsedMs = state.raceTime * 1000;
  for (let i = 0; i < state.cars.length; i += 1) {
    const car = state.cars[i];
    const prevX = car.x;
    const prevY = car.y;
    const surface = surfaceFor(car);
    let controls;
    if (i === 0) {
      controls = driveInput(input);
      if (state.screen === 'countdown') controls = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    } else {
      controls = aiControls(state.drivers[i], car, {
        track,
        time: state.time,
        playerProgress: state.cars[0].progress,
        myProgress: car.progress,
      }, dt);
    }
    stepCar(car, controls, dt, surface);
    car.progress = advanceProgress(track, car.progress, surface.near.index);
    crossCheckpoint(car, state.race, nowMs);
    // Skid marks, dust and sparks: speed you can see in the frame.
    if (car.sliding > 0.45 && Math.abs(car.speed) > 200) {
      addSkid(car, prevX, prevY);
      if (i === 0 && state.rng() < 0.3) spawnParticles(car, 'dust', 1);
    }
    if (car.offTrack && Math.abs(car.speed) > 120 && state.rng() < 0.4) spawnParticles(car, 'grass', 1);
    if (car.scrape && state.rng() < 0.5) spawnParticles(car, 'spark', 2);
    if (i === 0 && car.scrape) state.shake = Math.min(1, state.shake + 0.35);
  }
  // The field leans on each other, never through each other.
  for (let i = 0; i < state.cars.length; i += 1) {
    for (let j = i + 1; j < state.cars.length; j += 1) separateCars(state.cars[i], state.cars[j]);
  }
  // Position: whoever is furthest along the race wins the place.
  const order = [...state.cars].sort((a, b) => b.progress - a.progress);
  state.race.position = order.indexOf(state.cars[0]) + 1;
  // AI cars that finished keep circulating slowly behind the line.
  for (const car of state.cars) {
    if (car.finishMs != null && car !== state.cars[0]) {
      car.speed *= Math.exp(-0.4 * dt);
    }
  }
  for (const s of state.skids) s.life -= dt;
  state.skids = state.skids.filter((s) => s.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  state.goFlash = Math.max(0, state.goFlash - dt * 1.4);
  state.finishFlash = Math.max(0, state.finishFlash - dt * 0.9);
  const player = state.cars[0];
  audio.engine(Math.abs(player.speed) / (PHYSICS.maxSpeed), player.sliding > 0.45, state.screen === 'race');
}

function startCountdown() {
  state.screen = 'countdown';
  state.countdown = 0;
  state.countdownStep = 0;
  for (const car of state.cars) {
    car.lapStartMs = 0;
    car.lap = 0;
  }
  state.raceTime = 0;
  state.race.elapsedMs = 0;
  audio.countdown();
}

function update(dt) {
  state.time += dt;
  if (input.interacted) audio.start();
  if (pressed(input, 'mute')) audio.toggleMute();
  if (state.screen === 'menu') {
    if (pressed(input, 'confirm') || (state.menuButton && clickedIn(input, state.menuButton.x, state.menuButton.y, state.menuButton.w, state.menuButton.h))) {
      startCountdown();
    }
    // Idle camera: slow orbit of the start straight behind the menu.
    const at = pointAt(track, track.totalLength - 40);
    state.cars[0].x = at.x;
    state.cars[0].y = at.y;
    state.cars[0].angle = at.angle;
  } else if (state.screen === 'countdown') {
    state.countdown += dt;
    state.countdownStep = Math.min(3, Math.floor(state.countdown / 0.7) + 1);
    if (state.countdown >= 2.1) {
      state.screen = 'race';
      state.goFlash = 1.4;
      audio.beep(880, 0.5);
    }
  } else if (state.screen === 'race') {
    if (pressed(input, 'pause')) {
      state.screen = 'paused';
    } else {
      stepRace(dt);
    }
  } else if (state.screen === 'paused') {
    if (pressed(input, 'pause') || pressed(input, 'confirm')) state.screen = 'race';
    audio.engine(0, false, false);
  } else if (state.screen === 'finish') {
    if (pressed(input, 'restart') || (state.menuButton && clickedIn(input, state.menuButton.x, state.menuButton.y, state.menuButton.w, state.menuButton.h))) {
      state = newRace();
    }
  }
  input.click = null;
}

function view() {
  return {
    w: window.innerWidth,
    h: window.innerHeight,
    zoom: Math.min(1.05, Math.max(0.55, Math.min(window.innerWidth / 1250, window.innerHeight / 800))),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state, view());
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  // A staged scene: simulate the real race forward with an autopilot,
  // paint it, and tell the screenshot runner the frame is ready.
  const staged = stageShot(shot, state, { seed });
  state = staged.state;
  draw(ctx, state, view());
  draw(ctx, state, view());
  window.__shotReady = true;
  document.title = `${GAME_NAME} — ${shot}`;
} else {
  document.title = GAME_NAME;
  requestAnimationFrame(frame);
}
