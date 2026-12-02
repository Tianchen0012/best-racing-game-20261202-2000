// Ridgeway Rush — keyboard and mouse. One clear job: turn raw events into
// the game's own input state (which keys are held, where the mouse clicked)
// and nothing else.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    // The latest click, in canvas pixels, waiting to be consumed.
    click: null,
    // True once any key or click has happened (used to start audio).
    interacted: false,
  };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'handbrake',
    Enter: 'confirm',
    KeyR: 'restart',
    KeyM: 'mute',
    Escape: 'pause',
  };

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (['up', 'down', 'left', 'right', 'handbrake'].includes(name)) event.preventDefault();
    if (!event.repeat) {
      keys.add(name);
      state.interacted = true;
    }
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) keys.delete(name);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    state.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    state.interacted = true;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);
  return state;
}

// Driving input for this frame from the held keys.
export function driveInput(input) {
  return {
    throttle: input.keys.has('up') ? 1 : 0,
    brake: input.keys.has('down') ? 1 : 0,
    steer: (input.keys.has('left') ? -1 : 0) + (input.keys.has('right') ? 1 : 0),
    handbrake: input.keys.has('handbrake'),
  };
}

// True once when a key was pressed this frame (edge-triggered actions
// like starting the race or restarting after the finish).
export function pressed(input, name) {
  if (input.keys.has(name)) {
    input.keys.delete(name);
    return true;
  }
  return false;
}

// True once when the last click landed inside the given rectangle.
export function clickedIn(input, x, y, w, h) {
  if (!input.click) return false;
  const c = input.click;
  input.click = null;
  return c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h;
}
