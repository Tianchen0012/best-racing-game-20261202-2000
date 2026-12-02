// Ridgeway Rush — the circuit. One clear job: turn the control points in
// config.js into a sampled centreline and answer every question the race
// logic asks about it: where am I, how far along, how sharp is the next
// corner, am I still on the tarmac.
import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLE_SPACING = 9; // px between centreline samples
const SEARCH_WINDOW = 48; // samples searched either side of the last hint

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline densely, then resample it to even arc-length
// spacing so "one sample ahead" always means the same distance.
function resampleCentreline(points) {
  const dense = [];
  const n = points.length;
  const stepsPerSpan = 64;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < stepsPerSpan; s += 1) {
      dense.push(catmullRom(p0, p1, p2, p3, s / stepsPerSpan));
    }
  }
  const cum = [0];
  for (let i = 1; i <= dense.length; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[dense.length];
  const count = Math.max(64, Math.round(total / SAMPLE_SPACING));
  const samples = [];
  let j = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * total;
    while (j < dense.length - 1 && cum[j + 1] < target) j += 1;
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / segLen;
    const a = dense[j];
    const b = dense[(j + 1) % dense.length];
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
  }
  // Heading at each sample, from its neighbours.
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return { samples, totalLength: total, count };
}

export function buildTrack() {
  const { samples, totalLength, count } = resampleCentreline(TRACK_POINTS);
  // Checkpoints at quarters of the lap: a lap only counts once every
  // quarter has been passed in order, so cutting the track gains nothing.
  const checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * count));
  return {
    samples,
    count,
    totalLength,
    width: TRACK_WIDTH,
    halfWidth: TRACK_WIDTH / 2,
    checkpoints,
    // The start line is sample 0: the spline begins on the main straight.
    startIndex: 0,
  };
}

// Point and heading `distance` px along the centreline from sample 0.
export function pointAt(track, distance) {
  const d = ((distance % track.totalLength) + track.totalLength) % track.totalLength;
  const index = Math.floor((d / track.totalLength) * track.count) % track.count;
  return { ...track.samples[index], index };
}

// How sharply the road turns ahead of `index`: the heading change over the
// next `ahead` samples, in radians. The AI brakes on this; the player
// feels it as corners that reward braking early.
export function turnAhead(track, index, ahead) {
  const a = track.samples[index].angle;
  const b = track.samples[(index + ahead) % track.count].angle;
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// Nearest centreline sample to (x, y), searching around `hint` so the
// lookup stays cheap and never jumps across the circuit. Returns the
// sample index, the distance off the centreline and the signed lateral
// offset (positive = left of the direction of travel).
export function nearestOnTrack(track, x, y, hint) {
  const n = track.count;
  let best = -1;
  let bestDist = Infinity;
  for (let k = -SEARCH_WINDOW; k <= SEARCH_WINDOW; k += 1) {
    const i = (((hint + k) % n) + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const s = track.samples[best];
  const dx = x - s.x;
  const dy = y - s.y;
  const lateral = dx * -Math.sin(s.angle) + dy * Math.cos(s.angle);
  return { index: best, dist: Math.sqrt(bestDist), lateral };
}

// Advance a car's progress (in samples, monotonic across laps) from its
// last known sample. Only a nearby sample ahead counts, so teleporting
// across the infield can never advance the lap.
export function advanceProgress(track, progress, sampleIndex) {
  const n = track.count;
  let delta = sampleIndex - (progress % n);
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  if (delta > 6 || delta < -3) return progress; // too far: a jump, not driving
  return progress + Math.max(delta, 0);
}

export function lapOfProgress(track, progress) {
  return Math.floor(progress / track.count);
}

export function progressInLap(track, progress) {
  return progress - lapOfProgress(track, progress) * track.count;
}
