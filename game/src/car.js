// Ridgeway Rush — car physics. One clear job: one car, one step. Throttle,
// brake, steering and slide live here; the track, the race rules and the
// drawing live elsewhere.
import { PHYSICS, CAR_LENGTH, CAR_WIDTH } from './config.js';

export function createCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0, // forward speed along the heading, px/s
    steer: 0, // smoothed steering input, -1..1
    sliding: 0, // 0..1, how hard the car is drifting right now
    offTrack: false,
    scrape: false, // grinding the barrier this step
    distance: 0, // px travelled, for the odometer feel
  };
}

// `input`: { throttle 0..1, brake 0..1, steer -1..1, handbrake bool }.
// `surface`: { offTrack bool, pushX, pushY } — the barrier shove, if any.
// Returns nothing; the car is stepped in place.
export function stepCar(car, input, dt, surface) {
  const p = PHYSICS;
  const spec = car.spec;
  const topSpeed = p.maxSpeed * spec.topSpeed;
  const accel = p.accel * spec.accel * (surface.offTrack ? p.offTrackAccel : 1);

  // Steering: sharper when slow, lazier at speed, and it follows the
  // driver's hands with a little lag so the car feels weighty.
  const speedFactor = Math.max(0, 1 - Math.abs(car.speed) / (topSpeed * 1.6));
  const steerTarget = Math.max(-1, Math.min(1, input.steer));
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 9);
  const steerRate = p.steerAtSpeed + (p.steerRate - p.steerAtSpeed) * speedFactor;
  const direction = car.speed >= 0 ? 1 : -1;
  car.angle += car.steer * steerRate * direction * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

  // Longitudinal: throttle, brake, reverse, drag.
  if (input.throttle > 0 && car.speed < topSpeed) {
    car.speed += accel * input.throttle * dt * (1 - Math.max(0, car.speed) / (topSpeed * 1.15));
  }
  if (input.brake > 0) {
    if (car.speed > 8) car.speed -= p.brake * input.brake * dt;
    else car.speed -= p.reverseAccel * input.brake * dt; // brake doubles as reverse
  }
  if (car.speed < -p.maxReverse) car.speed = -p.maxReverse;
  const drag = p.drag + (surface.offTrack ? p.offTrackDrag : 0);
  car.speed -= car.speed * drag * dt;
  if (Math.abs(car.speed) < 4 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  // Velocity: forward along the heading plus whatever sideways slide is
  // left. Grip scrubs the slide away; a handbrake or full lock at speed
  // keeps it alive, which is what a drift is.
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  let fwd = car.vx * cos + car.vy * sin;
  let lat = -car.vx * sin + car.vy * cos;
  const wantDrift = input.handbrake || (Math.abs(car.steer) > 0.92 && Math.abs(car.speed) > 300);
  const grip = (wantDrift ? p.driftGrip : p.grip) * spec.grip;
  lat *= Math.exp(-grip * dt);
  fwd = car.speed + (fwd - car.speed) * Math.exp(-6 * dt);
  car.sliding = Math.min(1, Math.abs(lat) / 130);
  if (wantDrift && Math.abs(car.speed) > 220) {
    // A drift scrubs speed: the price of looking fast.
    car.speed -= Math.sign(car.speed) * 55 * dt;
  }
  car.vx = cos * fwd - sin * lat;
  car.vy = sin * fwd + cos * lat;

  // Barrier: a soft shove back inside, and a scrape flag the renderer
  // turns into sparks and a shake.
  car.scrape = false;
  if (surface.pushX !== 0 || surface.pushY !== 0) {
    const pushLen = Math.hypot(surface.pushX, surface.pushY);
    car.vx += (surface.pushX / pushLen) * p.wallPush * dt;
    car.vy += (surface.pushY / pushLen) * p.wallPush * dt;
    const intoWall = car.vx * (surface.pushX / pushLen) + car.vy * (surface.pushY / pushLen);
    if (intoWall < 0) {
      car.vx -= (surface.pushX / pushLen) * intoWall * 1.4;
      car.vy -= (surface.pushY / pushLen) * intoWall * 1.4;
      car.speed *= 0.94;
      car.scrape = true;
    }
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.distance += Math.abs(fwd) * dt;
  car.offTrack = surface.offTrack;
}

export function carCorners(car) {
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const hl = CAR_LENGTH / 2;
  const hw = CAR_WIDTH / 2;
  return [
    [car.x + cos * hl - sin * hw, car.y + sin * hl + cos * hw],
    [car.x + cos * hl + sin * hw, car.y + sin * hl - cos * hw],
    [car.x - cos * hl + sin * hw, car.y - sin * hl - cos * hw],
    [car.x - cos * hl - sin * hw, car.y - sin * hl + cos * hw],
  ];
}

// Soft circle push between two cars so the field can lean on each other
// without passing through. Returns nothing; positions are nudged.
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.82;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Trade a little speed along the shove, so a bump costs momentum.
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    a.vx += nx * rel * 0.3;
    a.vy += ny * rel * 0.3;
    b.vx -= nx * rel * 0.3;
    b.vy -= ny * rel * 0.3;
  }
}
