// Ridgeway Rush — sound. One clear job: every sound is synthesised with
// WebAudio at run time, so the game ships no audio files at all.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    muted: false,
    started: false,
  };

  // Browsers only let sound start after a gesture, so the game calls
  // start() on the first key press or click.
  audio.start = function start() {
    if (audio.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audio.ctx = ctx;
      audio.master = ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(ctx.destination);

      // Engine: two detuned saws through a low-pass, the pitch following
      // speed like a rev counter climbing through the gears.
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 55;
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineOsc2.frequency.value = 28;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      filter.Q.value = 2;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.5;
      audio.engineOsc.connect(filter);
      audio.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.engineOsc2.start();

      // Skid: looped white noise through a band-pass, silent until a drift.
      const noiseLen = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 0.8;
      audio.skidGain = ctx.createGain();
      audio.skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(audio.skidGain);
      audio.skidGain.connect(audio.master);
      noise.start();
      audio.started = true;
    } catch {
      // No audio on this machine: the game plays on silently.
      audio.started = false;
    }
  };

  // `speedNorm` 0..1 is the car's speed as a share of its top speed.
  audio.engine = function engine(speedNorm, drifting, racing) {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime;
    const gear = (speedNorm * 4) % 1; // four gears inside the rev band
    const rpm = 50 + gear * 130 + speedNorm * 40;
    audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    audio.engineOsc2.frequency.setTargetAtTime(rpm / 2, t, 0.06);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedNorm * 0.05 : 0.0, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0, t, 0.05);
  };

  audio.beep = function beep(freq, duration, when = 0) {
    if (!audio.started || audio.muted) return;
    try {
      const t = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch {
      // A beep that cannot play is not a reason to stop the race.
    }
  };

  // Three short red-light beeps, then a longer green one.
  audio.countdown = function countdown() {
    audio.beep(440, 0.16, 0);
    audio.beep(440, 0.16, 0.7);
    audio.beep(440, 0.16, 1.4);
    audio.beep(880, 0.5, 2.1);
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  return audio;
}
