// Ridgeway Rush — the rival drivers. One clear job: turn a rival's place
// on the track into throttle, brake and steering, so the field races the
// player instead of following a rail.
import { AI, PHYSICS } from './config.js';
import { pointAt, turnAhead } from './track.js';

export function createDriver(spec, seed) {
  return {
    spec,
    // Each rival holds its own lane offset and wanders it slowly, so the
    // field spreads out instead of queuing nose to tail.
    lane: (seed - 0.5) * 2 * AI.laneJitter,
    laneDrift: 0.4 + seed * 0.8,
    lanePhase: seed * 6.28,
    aggression: 0.92 + seed * 0.14,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// `state`: { track, time, playerProgress, myProgress } — the race context
// a driver needs to pick a pace and a line.
export function aiControls(driver, car, state, dt) {
  const track = state.track;
  const myIndex = Math.floor((((car.progress % track.count) + track.count) % track.count));
  const lookSamples = Math.max(6, Math.floor(AI.lookahead / 9));
  const target = pointAt(track, (myIndex + lookSamples) * 9);
  const lane = driver.lane + Math.sin(state.time * driver.laneDrift + driver.lanePhase) * 10;
  const tx = target.x - Math.sin(target.angle) * lane;
  const ty = target.y + Math.cos(target.angle) * lane;

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const angleError = wrapAngle(wantAngle - car.angle);
  const steer = Math.max(-1, Math.min(1, angleError * 2.4));

  // Corner speed: the sharper the road ahead, the earlier the lift.
  const turn = Math.abs(turnAhead(track, myIndex, lookSamples));
  const cornerFactor = 1 - Math.min(1, turn / 1.1) * (1 - AI.cornerSlow);
  let targetSpeed = PHYSICS.maxSpeed * driver.spec.topSpeed * cornerFactor * driver.aggression;

  // Rubber band: a rival far behind finds a little pace, one far ahead
  // loses a little, so the field stays close for a whole race.
  const gap = state.playerProgress - car.progress;
  if (gap > AI.rubberBandRange) targetSpeed *= 1 + AI.rubberBand;
  else if (gap < -AI.rubberBandRange) targetSpeed *= 1 - AI.rubberBand * 0.8;

  // Gentle braking into a corner instead of a handbrake turn.
  const speed = Math.abs(car.speed);
  const brake = speed > targetSpeed + 25 ? 1 : 0;
  const throttle = brake ? 0 : Math.max(0, Math.min(1, (targetSpeed - speed) / 120 + 0.55));
  return { throttle, brake, steer, handbrake: false };
}
