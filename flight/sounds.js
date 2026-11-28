// Local sci-fi effects. Call enable() from a user gesture before playing sounds.
const MAX_GROUPS = 3;
const MASTER_VOLUME = 0.42;
const FADE_SECONDS = 0.01;
const ARMOR_SOUNDS = Object.freeze({
  sky: { pitch: 1, hit: 0.205, body: 145, beam: 'triangle', flash: 1320 },
  thunder: { pitch: 0.9, hit: 0.2, body: 165, beam: 'sawtooth', flash: 1450 },
  solar: { pitch: 0.8, hit: 0.19, body: 172, beam: 'sawtooth', flash: 1050 },
  frost: { pitch: 1.28, hit: 0.215, body: 132, beam: 'sine', flash: 1760 },
  dragon: { pitch: 0.72, hit: 0.2, body: 185, beam: 'sawtooth', flash: 900 },
  nova: { pitch: 1.16, hit: 0.225, body: 125, beam: 'triangle', flash: 1568 },
  phantom: { pitch: 0.96, hit: 0.195, body: 128, beam: 'triangle', flash: 1174 },
  cosmos: { pitch: 1.08, hit: 0.22, body: 115, beam: 'sine', flash: 1568 }
});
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
  const sound = ARMOR_SOUNDS[armor] || ARMOR_SOUNDS.sky;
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
    } else if (armor === 'thunder') {
      [0.025, 0.065].forEach(offset => {
        noise(group, { start: time + offset, duration: 0.028,
          from: 1900, to: 850, level: 0.028 });
      });
    } else if (armor === 'frost') {
      tone(group, { start: hit + 0.035, duration: 0.14,
        from: 1568, to: 1396.91, level: 0.035, cutoff: 2100 });
    } else if (armor === 'dragon') {
      noise(group, { start: hit + 0.04, duration: 0.14,
        from: 850, to: 290, level: 0.03 });
    } else if (armor === 'phantom') {
      [0.03, 0.075].forEach((offset, index) => {
        tone(group, { start: time + offset, duration: 0.055,
          from: 840 + index * 240, to: 180 + index * 60,
          level: 0.028, wave: 'triangle', cutoff: 1500 });
      });
    } else if (armor === 'cosmos') {
      [784, 1176].forEach((frequency, index) => {
        tone(group, { start: hit + 0.035 + index * 0.065, duration: 0.085,
          from: frequency, level: 0.02, cutoff: 1800 });
      });
    }
  });
}

function ultimate(armor = 'sky') {
  if (!canPlay()) return;
  // One staged sequence replaces prior shots; its peak stays near a normal hit.
  stop();
  const sound = ARMOR_SOUNDS[armor] || ARMOR_SOUNDS.sky;
  effect('ultimate', (group, time) => {
    // 0–0.55 s: a rising reactor and three quick energy pulses.
    tone(group, { start: time, duration: 0.52, from: 90,
      to: 360 * sound.pitch, level: 0.075, wave: 'triangle', cutoff: 850, attack: 0.1 });
    tone(group, { start: time + 0.08, duration: 0.46, from: 220,
      to: 880 * sound.pitch, level: 0.045, cutoff: 1500, attack: 0.055 });
    [0.16, 0.28, 0.4].forEach((offset, index) => {
      tone(group, { start: time + offset, duration: 0.08,
        from: (300 + index * 100) * sound.pitch, to: (430 + index * 100) * sound.pitch,
        level: 0.04, cutoff: 1700, attack: 0.01 });
    });
    noise(group, { start: time + 0.24, duration: 0.08,
      from: 500, to: 1600, level: 0.025 });

    // 0.55 s: the main cannon; layered sweeps supply weight without a volume jump.
    const launch = time + 0.55;
    tone(group, { start: launch, duration: 0.39, from: 1800 * sound.pitch,
      to: 95, level: 0.16, wave: sound.beam, cutoff: 1900, attack: 0.006 });
    tone(group, { start: launch, duration: 0.32, from: 330 * sound.pitch,
      to: 52, level: 0.11, wave: 'triangle', cutoff: 950 });
    noise(group, { start: launch, duration: 0.15,
      from: 2000, to: 600, level: 0.075 });
    tone(group, { start: time + 0.64, duration: 0.24, from: 700,
      to: 140, level: 0.045, cutoff: 1400 });

    // 1.10 s: a heavier, longer low impact, with the same conservative peak budget.
    const hit = time + 1.1;
    tone(group, { start: hit, duration: 0.33, from: sound.body * 1.05,
      to: 38, level: 0.25, cutoff: 550, attack: 0.006 });
    tone(group, { start: hit, duration: 0.23, from: 95,
      to: 42, level: 0.07, wave: 'triangle', cutoff: 500 });
    noise(group, { start: hit, duration: 0.15,
      from: 1600 * sound.pitch, to: 340, level: 0.105 });
    tone(group, { start: hit + 0.005, duration: 0.1, from: sound.flash,
      to: sound.flash * 0.45, level: 0.055, cutoff: 2050 });
    tone(group, { start: hit + 0.085, duration: 0.25, from: 65,
      to: 40, level: 0.025, cutoff: 350, attack: 0.01 });

    if (armor === 'thunder') {
      [0.14, 0.29, 0.43, 0.56, 0.64, 0.72].forEach(offset => {
        noise(group, { start: time + offset, duration: 0.035,
          from: 2200, to: 900, level: 0.03 });
      });
    } else if (armor === 'solar') {
      noise(group, { start: time + 0.6, duration: 0.14,
        from: 1150, to: 450, level: 0.035 });
      tone(group, { start: hit + 0.05, duration: 0.18, from: 180,
        to: 70, level: 0.025, wave: 'triangle', cutoff: 700 });
    } else if (armor === 'frost') {
      [784, 1046.5, 1318.5].forEach((frequency, index) => {
        tone(group, { start: time + 0.18 + index * 0.14, duration: 0.12,
          from: frequency, to: frequency * 0.97, level: 0.03, cutoff: 2050 });
      });
      [1396.91, 1760].forEach((frequency, index) => {
        tone(group, { start: hit + 0.04 + index * 0.08, duration: 0.13,
          from: frequency, level: 0.022, cutoff: 2050 });
      });
    } else if (armor === 'dragon') {
      tone(group, { start: launch, duration: 0.3, from: 180,
        to: 72, level: 0.04, wave: 'sawtooth', cutoff: 650 });
      noise(group, { start: time + 0.73, duration: 0.16,
        from: 850, to: 300, level: 0.025 });
      tone(group, { start: hit + 0.08, duration: 0.17, from: 180,
        to: 70, level: 0.025, wave: 'triangle', cutoff: 650 });
    } else if (armor === 'nova') {
      tone(group, { start: time + 0.65, duration: 0.23, from: 450,
        to: 1200, level: 0.035, cutoff: 1900 });
      tone(group, { start: hit + 0.08, duration: 0.17, from: 784,
        to: 1568, level: 0.025, cutoff: 1900 });
    } else if (armor === 'phantom') {
      [1200, 900, 1500].forEach((frequency, index) => {
        tone(group, { start: time + 0.56 + index * 0.16, duration: 0.12,
          from: frequency, to: 180, level: 0.045 - index * 0.005,
          wave: 'triangle', cutoff: 1650 });
      });
    } else if (armor === 'cosmos') {
      tone(group, { start: time + 0.18, duration: 0.2, from: 523.25,
        to: 530, level: 0.025, cutoff: 1600, attack: 0.015 });
      tone(group, { start: launch, duration: 0.22, from: 440,
        to: 1320, level: 0.04, cutoff: 1800 });
      [523.25, 784].forEach(frequency => {
        tone(group, { start: hit + 0.03, duration: 0.25,
          from: frequency, level: 0.015, cutoff: 1700, attack: 0.012 });
      });
    }

    // 1.50–2.10 s: soft stars settle; no long noise tail or queued callbacks.
    [523.25, 659.25, 784, 1046.5].forEach((frequency, index) => {
      tone(group, { start: time + [1.5, 1.65, 1.79, 1.92][index],
        duration: index === 3 ? 0.18 : 0.16,
        from: frequency * sound.pitch, to: frequency * sound.pitch * 1.015,
        level: [0.035, 0.03, 0.025, 0.025][index], cutoff: 2050, attack: 0.012 });
    });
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

export const FlightSounds = Object.freeze({ enable, disable, stop, ready, fire, retry, victory, ultimate });
