// Ridgeway Rush — drawing. One clear job: turn the race state into pixels.
// The track, the cars, the HUD, the menus and the finish screen all live
// here; nothing here changes the race, it only shows it.
import { GAME_NAME, TRACK_NAME, RACE_LAPS, CAR_LENGTH, CAR_WIDTH, HUD } from './config.js';
import { mulberry32 } from './config.js';

const GRASS = '#4d8a3f';
const GRASS_DARK = '#437a36';
const ASPHALT = '#3d4148';
const EDGE = '#f2f2e8';
const CENTRE = '#f7c948';

let scenery = null;

function buildScenery(track) {
  // Fixed scenery, seeded once: darker grass patches and trees kept clear
  // of the tarmac, so the world looks the same every race.
  const rng = mulberry32(20261202);
  const patches = [];
  const trees = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  for (let i = 0; i < 90; i += 1) {
    patches.push({
      x: minX - 200 + rng() * (maxX - minX + 400),
      y: minY - 200 + rng() * (maxY - minY + 400),
      r: 40 + rng() * 130,
    });
  }
  for (let i = 0; i < 160; i += 1) {
    const x = minX - 160 + rng() * (maxX - minX + 320);
    const y = minY - 160 + rng() * (maxY - minY + 320);
    let clear = true;
    for (let j = 0; j < track.count; j += 6) {
      const s = track.samples[j];
      const dx = s.x - x;
      const dy = s.y - y;
      if (dx * dx + dy * dy < (track.halfWidth + 55) * (track.halfWidth + 55)) {
        clear = false;
        break;
      }
    }
    if (clear) trees.push({ x, y, r: 13 + rng() * 12 });
  }
  scenery = { patches, trees, minX, minY, maxX, maxY };
}

function tracePath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.samples[0].x, track.samples[0].y);
  for (let i = 1; i < track.count; i += 1) ctx.lineTo(track.samples[i].x, track.samples[i].y);
  ctx.closePath();
}

function drawTrack(ctx, track) {
  if (!scenery) buildScenery(track);
  ctx.fillStyle = GRASS;
  ctx.fillRect(scenery.minX - 260, scenery.minY - 260, scenery.maxX - scenery.minX + 520, scenery.maxY - scenery.minY + 520);
  ctx.fillStyle = GRASS_DARK;
  for (const p of scenery.patches) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tarmac: a pale edge, then the asphalt, then the centre dashes.
  tracePath(ctx, track);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = track.width + 14;
  ctx.stroke();
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = track.width;
  ctx.stroke();
  ctx.strokeStyle = CENTRE;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red and white kerbs are painted by the pale edge and the asphalt;
  // no extra stripe belongs on the racing line itself.
  drawStartLine(ctx, track);
  // Trees, after the track so none of them sits on the road.
  for (const t of scenery.trees) {
    ctx.fillStyle = '#2c5e26';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a7a30';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const half = track.halfWidth;
  const rows = 2;
  const cols = 8;
  const cellW = (half * 2) / cols;
  const cellH = 12;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const on = (r + c) % 2 === 0;
      ctx.fillStyle = on ? '#ffffff' : '#111111';
      const cx = s.x - nx * half + nx * (c * cellW + cellW / 2) - Math.cos(s.angle) * (r * cellH + cellH / 2);
      const cy = s.y - ny * half + ny * (c * cellW + cellW / 2) - Math.sin(s.angle) * (r * cellH + cellH / 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(-cellH / 2, -cellW / 2, cellH, cellW);
      ctx.restore();
    }
  }
}

function carBodyPath(ctx, shape) {
  const hl = CAR_LENGTH / 2;
  const hw = CAR_WIDTH / 2;
  ctx.beginPath();
  if (shape === 'wedge') {
    ctx.moveTo(hl, 0);
    ctx.lineTo(hl * 0.45, -hw);
    ctx.lineTo(-hl * 0.55, -hw);
    ctx.lineTo(-hl, -hw * 0.7);
    ctx.lineTo(-hl, hw * 0.7);
    ctx.lineTo(-hl * 0.55, hw);
    ctx.lineTo(hl * 0.45, hw);
  } else if (shape === 'long') {
    ctx.moveTo(hl, -hw * 0.55);
    ctx.lineTo(hl, hw * 0.55);
    ctx.lineTo(hl * 0.2, hw);
    ctx.lineTo(-hl * 0.8, hw * 0.85);
    ctx.lineTo(-hl, hw * 0.6);
    ctx.lineTo(-hl, -hw * 0.6);
    ctx.lineTo(-hl * 0.8, -hw * 0.85);
    ctx.lineTo(hl * 0.2, -hw);
  } else if (shape === 'wing') {
    ctx.moveTo(hl * 0.8, -hw * 0.8);
    ctx.lineTo(hl * 0.3, -hw);
    ctx.lineTo(-hl * 0.6, -hw);
    ctx.lineTo(-hl, -hw * 0.9);
    ctx.lineTo(-hl, hw * 0.9);
    ctx.lineTo(-hl * 0.6, hw);
    ctx.lineTo(hl * 0.3, hw);
    ctx.lineTo(hl * 0.8, hw * 0.8);
  } else {
    // box: short and square, the cornering car
    ctx.rect(-hl * 0.92, -hw, hl * 1.84, hw * 2);
  }
  ctx.closePath();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow, offset down-right so the car sits on the road.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 5, CAR_LENGTH * 0.55, CAR_WIDTH * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels, peeking out at the corners.
  ctx.fillStyle = '#141414';
  const wx = CAR_LENGTH * 0.28;
  const wy = CAR_WIDTH / 2 + 1;
  ctx.fillRect(-wx - 5, -wy - 3, 11, 6);
  ctx.fillRect(wx - 6, -wy - 3, 11, 6);
  ctx.fillRect(-wx - 5, wy - 3, 11, 6);
  ctx.fillRect(wx - 6, wy - 3, 11, 6);
  // Body: each shape reads as a different car at a glance.
  carBodyPath(ctx, car.spec.shape);
  ctx.fillStyle = car.spec.color;
  ctx.fill();
  ctx.strokeStyle = car.spec.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cockpit and nose stripe.
  ctx.fillStyle = 'rgba(20,26,34,0.85)';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(CAR_LENGTH * 0.28, -1.5, 7, 3);
  // Rear wing for the wing car, spoiler lip for the wedge.
  if (car.spec.shape === 'wing' || car.spec.shape === 'wedge') {
    ctx.fillStyle = car.spec.dark;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 2, 4, CAR_WIDTH + 4);
  }
  ctx.restore();
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(15,15,15,0.4)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const f = p.life / p.maxLife;
    ctx.globalAlpha = f * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + f * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function formatTime(ms) {
  if (ms == null) return '--:--.---';
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHud(ctx, state, view) {
  const race = state.race;
  const player = state.cars[0];
  ctx.textBaseline = 'alphabetic';
  // Lap and position, top left, off the road.
  panel(ctx, 16, 16, 210, 104);
  ctx.fillStyle = '#ffd166';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(race.finalLap && !race.finished ? 'FINAL LAP' : 'SUNSET RIDGE', 32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(race.lap, RACE_LAPS)}/${RACE_LAPS}`, 32, 66);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = player.spec.color;
  ctx.fillText(`P${race.position} / ${state.cars.length}`, 32, 100);
  // Speed, top right: the number a racer watches.
  const kmh = Math.round(Math.abs(player.speed) * HUD.speedScale);
  panel(ctx, view.w - 196, 16, 180, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), view.w - 44, 62);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb2c8';
  ctx.fillText('km/h', view.w - 44, 88);
  ctx.textAlign = 'left';
  // Lap times, bottom left.
  panel(ctx, 16, view.h - 116, 250, 100);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('LAST LAP', 32, view.h - 88);
  ctx.fillText('BEST LAP', 32, view.h - 58);
  ctx.fillText('RACE', 32, view.h - 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(formatTime(race.lastLapMs), 130, view.h - 88);
  ctx.fillText(formatTime(race.bestLapMs), 130, view.h - 58);
  ctx.fillText(formatTime(race.elapsedMs), 130, view.h - 28);
  if (player.offTrack && state.screen === 'race') {
    ctx.fillStyle = '#ffb020';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING', view.w / 2, view.h - 140);
    ctx.textAlign = 'left';
  }
  drawMinimap(ctx, state, view);
  // Countdown lights, top centre, clear of the cars on the grid.
  if (state.screen === 'countdown') {
    const cx = view.w / 2;
    const cy = 116;
    panel(ctx, cx - 120, cy - 46, 240, 92);
    for (let i = 0; i < 3; i += 1) {
      const lit = state.countdownStep > i;
      ctx.fillStyle = lit ? '#ff2e2e' : '#4a2020';
      ctx.beginPath();
      ctx.arc(cx - 70 + i * 70, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,60,60,0.35)';
        ctx.beginPath();
        ctx.arc(cx - 70 + i * 70, cy, 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (state.goFlash > 0) {
    ctx.globalAlpha = Math.min(1, state.goFlash);
    ctx.fillStyle = '#37d67a';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', view.w / 2, view.h / 2 - 60);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
  if (state.finishFlash > 0) {
    ctx.globalAlpha = Math.min(1, state.finishFlash);
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', view.w / 2, view.h / 2 - 60);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, state, view) {
  const size = HUD.minimapSize;
  const x0 = view.w - size - 16;
  const y0 = view.h - size - 16;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16);
  const track = state.track;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  const scale = size / Math.max(maxX - minX, maxY - minY);
  const ox = x0 + (size - (maxX - minX) * scale) / 2;
  const oy = y0 + (size - (maxY - minY) * scale) / 2;
  ctx.beginPath();
  ctx.moveTo(ox + (track.samples[0].x - minX) * scale, oy + (track.samples[0].y - minY) * scale);
  for (let i = 1; i < track.count; i += 1) {
    ctx.lineTo(ox + (track.samples[i].x - minX) * scale, oy + (track.samples[i].y - minY) * scale);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(ox + (car.x - minX) * scale, oy + (car.y - minY) * scale, car === state.cars[0] ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function button(ctx, x, y, w, h, label) {
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  ctx.textAlign = 'left';
  return { x, y, w, h };
}

function drawMenu(ctx, state, view) {
  ctx.fillStyle = 'rgba(8,12,18,0.82)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a1a';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText(GAME_NAME.toUpperCase(), view.w / 2, 150);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(`${TRACK_NAME}  ·  ${RACE_LAPS} LAPS  ·  4 CARS`, view.w / 2, 192);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Out-brake the field into the hairpin. Keep it on the tarmac.', view.w / 2, 232);
  // The field, so the cars are told apart before the lights go out.
  let y = 290;
  ctx.font = '700 20px system-ui, sans-serif';
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(view.w / 2 - 170, y - 7, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${car.spec.name} — ${car.spec.driver}`, view.w / 2 - 150, y);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(car === state.cars[0] ? 'You · quickest off the line' : 'Rival', view.w / 2 + 60, y);
    ctx.font = '700 20px system-ui, sans-serif';
    y += 36;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8d4e2';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate · ↓ / S brake & reverse · ← → / A D steer · SPACE drift', view.w / 2, y + 30);
  ctx.fillText('M mute · R restart · click the button or press ENTER to race', view.w / 2, y + 60);
  state.menuButton = button(ctx, view.w / 2 - 130, y + 92, 260, 56, 'START RACE');
  ctx.textAlign = 'left';
}

function drawFinish(ctx, state, view) {
  ctx.fillStyle = 'rgba(8,12,18,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  const race = state.race;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(race.position === 1 ? 'YOU WIN!' : 'RACE OVER', view.w / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`You finished P${race.position} of ${state.cars.length} · best lap ${formatTime(race.bestLapMs)}`, view.w / 2, 168);
  // Results table, ordered by finish.
  const rows = [...state.cars].sort((a, b) => (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity));
  let y = 230;
  ctx.font = '700 21px system-ui, sans-serif';
  for (let i = 0; i < rows.length; i += 1) {
    const car = rows[i];
    const time = car.finishMs != null ? formatTime(car.finishMs) : 'DNF';
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(view.w / 2 - 200, y - 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}  ${car.spec.name} — ${car.spec.driver}`, view.w / 2 - 180, y);
    ctx.textAlign = 'right';
    ctx.fillText(time, view.w / 2 + 210, y);
    ctx.textAlign = 'center';
    y += 38;
  }
  ctx.fillStyle = '#c8d4e2';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Press R or click below to race again', view.w / 2, y + 26);
  state.menuButton = button(ctx, view.w / 2 - 130, y + 52, 260, 56, 'RACE AGAIN');
  ctx.textAlign = 'left';
}

export function draw(ctx, state, view) {
  // Grass under everything, so the frame is never bare canvas where the
  // camera looks past the edge of the circuit.
  ctx.fillStyle = GRASS;
  ctx.fillRect(0, 0, view.w, view.h);
  const player = state.cars[0];
  const zoom = view.zoom;
  const shake = state.shake;
  const camX = player.x + Math.cos(player.angle) * 40 + (shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0);
  const camY = player.y + Math.sin(player.angle) * 40 + (shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawTrack(ctx, state.track);
  drawSkids(ctx, state.skids);
  // Cars furthest back first, so overlaps read correctly.
  const ordered = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car);
  drawParticles(ctx, state.particles);
  ctx.restore();
  drawHud(ctx, state, view);
  if (state.screen === 'menu') drawMenu(ctx, state, view);
  else if (state.screen === 'finish') drawFinish(ctx, state, view);
  else if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(8,12,18,0.7)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('Press ESC to keep racing', view.w / 2, view.h / 2 + 40);
    ctx.textAlign = 'left';
  }
}
