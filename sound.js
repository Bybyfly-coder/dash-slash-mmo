let audioContext = null;
let masterGain = null;
let noiseBuffer = null;
let muted = false;
let unavailableWarningShown = false;

const randomPitch = () => 0.94 + Math.random() * 0.12;
const clampVolume = (volume) => Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;

function getAudioContext() {
  const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContextClass) {
    if (!unavailableWarningShown) {
      console.warn("Web Audio API indisponible : les effets sonores sont désactivés.");
      unavailableWarningShown = true;
    }
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.setValueAtTime(muted ? 0 : 0.32, audioContext.currentTime);
    masterGain.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume().catch((error) => {
      console.warn("Impossible de démarrer le contexte audio.", error);
    });
  }
  return audioContext;
}

function getNoiseBuffer(context) {
  if (noiseBuffer) return noiseBuffer;
  const duration = 0.45;
  const sampleCount = Math.ceil(context.sampleRate * duration);
  noiseBuffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function makeEnvelope(context, peak, start, duration, attack = 0.006) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  gain.connect(masterGain);
  return gain;
}

function playTone(context, {
  frequency,
  endFrequency = frequency,
  type = "sine",
  start = context.currentTime,
  duration = 0.2,
  volume = 0.25,
  detune = 0,
  attack = 0.006,
  filterFrequency,
}) {
  const oscillator = context.createOscillator();
  const envelope = makeEnvelope(context, volume, start, duration, attack);
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  }
  oscillator.detune.setValueAtTime(detune, start);

  if (filterFrequency) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFrequency, start);
    oscillator.connect(filter);
    filter.connect(envelope);
  } else {
    oscillator.connect(envelope);
  }
  oscillator.start(start);
  oscillator.stop(start + duration + 0.015);
}

function playFilteredNoise(context, {
  start = context.currentTime,
  duration = 0.18,
  startFrequency = 6000,
  endFrequency = 500,
  filterType = "lowpass",
  q = 0.8,
  volume = 0.35,
  pitch = 1,
}) {
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = makeEnvelope(context, volume, start, duration);
  source.buffer = getNoiseBuffer(context);
  filter.type = filterType;
  filter.Q.setValueAtTime(q, start);
  filter.frequency.setValueAtTime(Math.max(1, startFrequency * pitch), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency * pitch), start + duration);
  source.connect(filter);
  filter.connect(envelope);
  source.start(start);
  source.stop(start + duration);
}

function playMagicChord(context, start, baseFrequency, duration, volume) {
  const pitch = randomPitch();
  playTone(context, {
    frequency: baseFrequency * pitch,
    endFrequency: baseFrequency * 1.25 * pitch,
    type: "sine",
    start,
    duration,
    volume,
  });
  playTone(context, {
    frequency: baseFrequency * 1.5 * pitch,
    endFrequency: baseFrequency * 1.8 * pitch,
    type: "triangle",
    start: start + 0.025,
    duration: duration * 0.78,
    volume: volume * 0.45,
  });
}

export const SoundFX = {
  get muted() {
    return muted;
  },

  set muted(value) {
    muted = Boolean(value);
    if (!masterGain || !audioContext) return;
    const now = audioContext.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, now, 0.015);
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  playDash(volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const pitch = randomPitch();
    playFilteredNoise(context, {
      duration: 0.17,
      startFrequency: 7600,
      endFrequency: 420,
      filterType: "bandpass",
      q: 0.7,
      volume: 0.46 * level,
      pitch,
    });
  },

  playHit(isCrit = false, volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const pitch = randomPitch();
    const duration = isCrit ? 0.34 : 0.2;
    playFilteredNoise(context, {
      start: now,
      duration: isCrit ? 0.16 : 0.09,
      startFrequency: isCrit ? 2100 : 3600,
      endFrequency: isCrit ? 180 : 520,
      filterType: "lowpass",
      q: isCrit ? 2.4 : 1,
      volume: (isCrit ? 0.58 : 0.38) * level,
      pitch,
    });
    playTone(context, {
      frequency: (isCrit ? 118 : 205) * pitch,
      endFrequency: isCrit ? 54 : 86,
      type: isCrit ? "triangle" : "sine",
      start: now,
      duration,
      volume: (isCrit ? 0.48 : 0.3) * level,
      attack: 0.003,
      filterFrequency: isCrit ? 900 : 1200,
    });
  },

  playClash(volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const pitch = randomPitch();
    playTone(context, {
      frequency: 690 * pitch,
      endFrequency: 470 * pitch,
      type: "sawtooth",
      start: now,
      duration: 0.24,
      volume: 0.22 * level,
      detune: -13,
      filterFrequency: 4200,
    });
    playTone(context, {
      frequency: 735 * pitch,
      endFrequency: 505 * pitch,
      type: "triangle",
      start: now,
      duration: 0.21,
      volume: 0.2 * level,
      detune: 17,
      filterFrequency: 3800,
    });
    playTone(context, {
      frequency: 285 * pitch,
      endFrequency: 165 * pitch,
      type: "sine",
      start: now + 0.01,
      duration: 0.29,
      volume: 0.24 * level,
    });
  },

  playOrb(combo = 0, volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const pitch = randomPitch() * 2 ** (Math.max(0, Math.min(12, combo)) * 0.035);
    playTone(context, {
      frequency: 880 * pitch,
      endFrequency: 1180 * pitch,
      type: "sine",
      start: now,
      duration: 0.22,
      volume: 0.24 * level,
    });
    playTone(context, {
      frequency: 1320 * pitch,
      endFrequency: 1660 * pitch,
      type: "sine",
      start: now + 0.035,
      duration: 0.16,
      volume: 0.12 * level,
    });
  },

  playLevelUp(volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const pitch = randomPitch();
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      playTone(context, {
        frequency: frequency * pitch,
        type: index === 2 ? "sine" : "triangle",
        start: now + index * 0.105,
        duration: 0.28,
        volume: 0.24 * level,
        attack: 0.012,
      });
    });
  },

  playSkill(type = "magic", volume = 1) {
    const level = clampVolume(volume);
    if (muted || level === 0) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const name = String(type).toLowerCase();
    if (name.includes("shock") || name.includes("meteor") || name.includes("explosive")) {
      const pitch = randomPitch();
      playFilteredNoise(context, {
        start: now,
        duration: 0.34,
        startFrequency: 1800,
        endFrequency: 90,
        filterType: "lowpass",
        q: 1.7,
        volume: 0.48 * level,
        pitch,
      });
      playTone(context, {
        frequency: 145 * pitch,
        endFrequency: 48 * pitch,
        type: "sine",
        start: now,
        duration: 0.42,
        volume: 0.4 * level,
      });
      return;
    }
    if (name.includes("dash") || name.includes("teleport")) {
      this.playDash(level);
      playMagicChord(context, now + 0.035, 520, 0.2, 0.12 * level);
      return;
    }
    playMagicChord(context, now, name.includes("shield") ? 420 : 560, 0.3, 0.2 * level);
    playTone(context, {
      frequency: 980 * randomPitch(),
      endFrequency: 720,
      type: "sine",
      start: now + 0.045,
      duration: 0.24,
      volume: 0.1 * level,
    });
  },
};
