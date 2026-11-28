// Local sci-fi effects. Call enable() from a user gesture before playing sounds.
const MAX_GROUPS = 3;
const MASTER_VOLUME = 0.42;
const FADE_SECONDS = 0.01;
let context = null;
let master = null;
let noiseBuffer = null;
let enabled = false;
const groups = new Set();

function hold(parameter, time) {
  if (typeof parameter.cancelAndHoldAtTime === 'function') {
    parameter.cancelAndHoldAtTime(time);
  } else {
    const value = parameter.value;
    parameter.cancelScheduledValues(time);
    parameter.setValueAtTime(value, time);
  }
}

function disconnect(group) {
  groups.delete(group);
  group.nodes.forEach(node => {
    try { node.disconnect(); } catch (_) {}
  });
}

function cancelGroup(group) {
  groups.delete(group);
  const time = context.currentTime;
  try {
    hold(group.output.gain, time);
    group.output.gain.linearRampToValueAtTime(0, time + FADE_SECONDS);
  } catch (_) {}
  group.sources.forEach(source => {
    // This also cancels sources whose start time is still in the future.
    try { source.stop(time + FADE_SECONDS + 0.002); } catch (_) {}
  });
  if (!group.sources.size) disconnect(group);
}

function stop() {
  if (!context || !master) return;
  try {
    hold(master.gain, context.currentTime);
    master.gain.linearRampToValueAtTime(0, context.currentTime + FADE_SECONDS);
  } catch (_) {}
  Array.from(groups).forEach(cancelGroup);
}

function restoreVolume() {
  hold(master.gain, context.currentTime);
  master.gain.linearRampToValueAtTime(MASTER_VOLUME, context.currentTime + 0.008);
}

function enable() {
  const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContext) return false;
  try {
    if (!context || context.state === 'closed') {
      if (context) stop();
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      groups.clear();
      noiseBuffer = null;
    }
    enabled = true;
    restoreVolume();
    if (context.state !== 'running') {
      const resumed = context.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
    return true;
  } catch (_) {
    enabled = false;
    return false;
  }
}

function disable() {
  enabled = false;
  stop();
}

function canPlay() {
  return enabled && context && master && context.state !== 'closed';
}

function cancelKind(kind) {
  Array.from(groups).forEach(group => {
    if (group.kind === kind) cancelGroup(group);
  });
}

function begin(kind) {
  if (!canPlay()) return null;
  while (groups.size >= MAX_GROUPS) cancelGroup(groups.values().next().value);
  restoreVolume();
  const output = context.createGain();
  // The bounded group count and conservative source levels leave mix headroom.
  output.gain.value = 0.78;
  output.connect(master);
  const group = { kind, output, nodes: new Set([output]), sources: new Set() };
  groups.add(group);
  return group;
}

function envelope(gain, start, duration, level, attack = 0.004) {
  gain.setValueAtTime(0, start);
  gain.linearRampToValueAtTime(level, start + attack);
  gain.exponentialRampToValueAtTime(0.0001, start + duration - 0.006);
  gain.linearRampToValueAtTime(0, start + duration);
}

function attachSource(group, source, nodes, start, duration) {
  nodes.forEach(node => group.nodes.add(node));
  group.sources.add(source);
  source.onended = () => {
    group.sources.delete(source);
    try { source.disconnect(); } catch (_) {}
    if (!group.sources.size) disconnect(group);
  };
  source.start(start);
  source.stop(start + duration + 0.003);
}

function tone(group, { start, duration, from, to = from, level,
  wave = 'sine', cutoff = 2400, attack = 0.004 }) {
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration * 0.85);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, start);
  filter.Q.setValueAtTime(0.55, start);
  envelope(gain.gain, start, duration, level, attack);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(group.output);
  attachSource(group, oscillator, [oscillator, filter, gain], start, duration);
}

function noise(group, { start, duration, from, to, level }) {
  if (!noiseBuffer) {
    // Generated once on this device; no samples, microphone, or network.
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noiseBuffer;
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(0.65, start);
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  envelope(gain.gain, start, duration, level, 0.003);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(group.output);
  attachSource(group, source, [source, filter, gain], start, duration);
}

function effect(kind, build) {
  if (!canPlay()) return;
  let group;
  try {
    group = begin(kind);
    build(group, context.currentTime);
  } catch (_) {
    if (group) cancelGroup(group);
  }
}

function fire(armor = 'sky') {
  if (!canPlay()) return;
  // A correct answer replaces shield feedback rather than waiting behind it.
  cancelKind('retry');
  cancelKind('ready');
  cancelKind('victory');
  const palette = {
    sky: { pitch: 1, hit: 0.205, body: 145, beam: 'triangle', flash: 1320 },
    solar: { pitch: 0.8, hit: 0.19, body: 172, beam: 'sawtooth', flash: 1050 },
    nova: { pitch: 1.16, hit: 0.225, body: 125, beam: 'triangle', flash: 1568 }
  };
  const sound = palette[armor] || palette.sky;
  effect('fire', (group, time) => {
    // A tiny upward charge and a downward laser sweep form the immediate shot.
    tone(group, { start: time, duration: 0.045, from: 680 * sound.pitch,
      to: 1320 * sound.pitch, level: 0.055, cutoff: 2100 });
    tone(group, { start: time, duration: 0.15, from: 1260 * sound.pitch,
      to: 145 * sound.pitch, level: 0.145, wave: sound.beam, cutoff: 1850 });
    tone(group, { start: time + 0.012, duration: 0.13, from: 620 * sound.pitch,
      to: 95, level: 0.07, cutoff: 1450 });
    noise(group, { start: time + 0.004, duration: 0.065,
      from: 1800, to: 700, level: 0.055 });

    // Scheduled in audio time: the impact lands with the visual projectile.
    const hit = time + sound.hit;
    tone(group, { start: hit, duration: 0.205, from: sound.body,
      to: 47, level: 0.255, cutoff: 650 });
    tone(group, { start: hit, duration: 0.13, from: 83,
      to: 36, level: 0.065, wave: 'triangle', cutoff: 460 });
    noise(group, { start: hit, duration: 0.105,
      from: 1550 * sound.pitch, to: 460, level: 0.115 });
    tone(group, { start: hit + 0.004, duration: 0.075, from: sound.flash,
      to: sound.flash * 0.48, level: 0.065, cutoff: 2050 });
    if (armor === 'nova') {
      tone(group, { start: hit + 0.035, duration: 0.105, from: 784,
        to: 1176, level: 0.035, cutoff: 1800 });
    }
  });
}

function ready() {
  if (!canPlay()) return;
  stop();
  effect('ready', (group, time) => {
    tone(group, { start: time, duration: 0.26, from: 105,
      to: 330, level: 0.11, wave: 'triangle', cutoff: 1050, attack: 0.012 });
    noise(group, { start: time, duration: 0.12, from: 650, to: 1800, level: 0.04 });
    [392, 523.25, 784].forEach((frequency, index) => {
      tone(group, { start: time + index * 0.085, duration: 0.13,
        from: frequency, to: frequency * 1.035, level: 0.075, cutoff: 2100 });
    });
  });
}

function retry() {
  if (!canPlay()) return;
  cancelKind('retry');
  effect('retry', (group, time) => {
    tone(group, { start: time, duration: 0.14, from: 550,
      to: 285, level: 0.105, wave: 'triangle', cutoff: 1150, attack: 0.008 });
    tone(group, { start: time + 0.065, duration: 0.16, from: 330,
      to: 440, level: 0.07, cutoff: 1000, attack: 0.01 });
    noise(group, { start: time, duration: 0.055, from: 950, to: 530, level: 0.025 });
  });
}

function victory() {
  if (!canPlay()) return;
  stop();
  effect('victory', (group, time) => {
    [392, 523.25, 659.25, 784, 659.25, 1046.5].forEach((frequency, index) => {
      const start = time + index * 0.12;
      const duration = index === 5 ? 0.25 : 0.145;
      tone(group, { start, duration, from: frequency, level: 0.105,
        wave: 'triangle', cutoff: 2200, attack: 0.007 });
      tone(group, { start, duration, from: frequency / 2,
        level: 0.055, cutoff: 1300, attack: 0.007 });
    });
    [130.81, 164.81, 261.63].forEach((frequency, index) => {
      tone(group, { start: time + [0, 0.24, 0.6][index], duration: 0.2,
        from: frequency, level: 0.11, cutoff: 700, attack: 0.008 });
    });
  });
}

export const FlightSounds = Object.freeze({ enable, disable, stop, ready, fire, retry, victory });
