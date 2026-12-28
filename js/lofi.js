// Procedural Warm Lofi Study Music Engine (100% Web Audio API, works offline & zero CORS issues)
// Features 3 chill presets, warm Rhodes chords, soft brushed groove, subtle rain/vinyl texture,
// and automatic smooth ducking whenever Japanese TTS audio is speaking.

export const LOFI_TRACKS = [
  { id: 'tokyo', name: 'Tokyo Rain', label: '🌧️ Tokyo Rain (ฝนตกโตเกียว)', bpm: 72, drums: true, ambience: 'rain' },
  { id: 'kyoto', name: 'Kyoto Cafe', label: '🍵 Kyoto Cafe (คาเฟ่เกียวโต)', bpm: 76, drums: true, ambience: 'vinyl' },
  { id: 'midnight', name: 'Midnight Study', label: '🌙 Midnight Study (เปียโนดึกสงบ)', bpm: 64, drums: false, ambience: 'vinyl' },
];

// MIDI note number to Hz
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PROGRESSIONS = {
  // Key of C / Am nostalgic jazzy progression
  tokyo: {
    chords: [
      { bass: 41, notes: [53, 57, 60, 64, 67] }, // Fmaj9
      { bass: 40, notes: [52, 55, 59, 62, 67] }, // Em7
      { bass: 38, notes: [50, 53, 57, 60, 64] }, // Dm9
      { bass: 36, notes: [48, 52, 55, 59, 62] }, // Cmaj9
    ],
    scale: [64, 67, 69, 72, 74, 76, 79], // C major pentatonic
  },
  // Key of Eb / Cm warm Japanese cafe chords
  kyoto: {
    chords: [
      { bass: 44, notes: [56, 60, 63, 67] }, // Abmaj7
      { bass: 43, notes: [55, 58, 62, 65] }, // Gm7
      { bass: 41, notes: [53, 56, 60, 63, 67] }, // Fm9
      { bass: 39, notes: [51, 55, 58, 62, 65] }, // Ebmaj9
    ],
    scale: [63, 65, 67, 70, 72, 75, 77], // Eb major pentatonic
  },
  // Ultra-calm ambient midnight study pads
  midnight: {
    chords: [
      { bass: 36, notes: [48, 55, 59, 62, 64] }, // Cmaj9
      { bass: 33, notes: [45, 52, 55, 59, 60] }, // Am9
      { bass: 41, notes: [53, 57, 60, 64] }, // Fmaj7
      { bass: 43, notes: [55, 59, 62, 64, 69] }, // G6/9
    ],
    scale: [60, 64, 67, 69, 71, 74],
  },
};

class LofiPlayer {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.trackId = 'tokyo';
    this.volume = 0.35; // gentle default
    this.ducked = false;

    this.musicBus = null;
    this.duckGain = null;
    this.masterGain = null;
    this.ambienceNode = null;
    this.ambienceGain = null;
    this.noiseBuffer = null;

    this.schedulerId = null;
    this.stepIndex = 0; // 16th-note steps (16 steps per bar, 4 bars = 64 steps)
    this.nextNoteTime = 0;
    this._listeners = new Set();
  }

  onChange(cb) {
    this._listeners.add(cb);
  }

  _emit() {
    this._listeners.forEach((cb) => cb(this.getState()));
  }

  getState() {
    return {
      playing: this.playing,
      trackId: this.trackId,
      volume: this.volume,
      track: LOFI_TRACKS.find((t) => t.id === this.trackId) || LOFI_TRACKS[0],
    };
  }

  configure({ trackId, volume } = {}) {
    if (trackId && LOFI_TRACKS.some((t) => t.id === trackId)) {
      this.trackId = trackId;
    }
    if (volume !== undefined && !Number.isNaN(Number(volume))) {
      this.volume = Math.max(0.05, Math.min(1, Number(volume)));
    }
    this._applyVolume();
    this._emit();
  }

  _ensureGraph() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master chain: musicBus -> warmLP -> duckGain -> masterGain -> destination
    const musicBus = ctx.createGain();
    musicBus.gain.value = 1.0;

    const warmLP = ctx.createBiquadFilter();
    warmLP.type = 'lowpass';
    warmLP.frequency.value = 1850;
    warmLP.Q.value = 0.7;

    // Cozy warm room echo send
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.36;
    const delayLP = ctx.createBiquadFilter();
    delayLP.type = 'lowpass';
    delayLP.frequency.value = 1100;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.26;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.22;

    const duckGain = ctx.createGain();
    duckGain.gain.value = 1.0;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    musicBus.connect(warmLP);
    warmLP.connect(duckGain);

    warmLP.connect(delay);
    delay.connect(delayLP);
    delayLP.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayLP.connect(delayWet);
    delayWet.connect(duckGain);

    duckGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.musicBus = musicBus;
    this.duckGain = duckGain;
    this.masterGain = masterGain;

    // Pre-generate 3s soft pink/vinyl noise buffer
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      let sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      // Rare gentle vinyl dust pop
      if (Math.random() < 0.00018) sample += (Math.random() * 2 - 1) * 0.18;
      data[i] = Math.max(-1, Math.min(1, sample));
    }
    this.noiseBuffer = buf;
    return true;
  }

  _startAmbience() {
    this._stopAmbience();
    if (!this.ctx || !this.noiseBuffer || !this.duckGain) return;
    const track = LOFI_TRACKS.find((t) => t.id === this.trackId) || LOFI_TRACKS[0];

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = track.ambience === 'rain' ? 'bandpass' : 'highpass';
    filter.frequency.value = track.ambience === 'rain' ? 950 : 1600;
    filter.Q.value = track.ambience === 'rain' ? 0.65 : 0.5;

    const gain = this.ctx.createGain();
    gain.gain.value = track.ambience === 'rain' ? 0.11 : 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.duckGain);
    src.start();

    this.ambienceNode = src;
    this.ambienceGain = gain;
  }

  _stopAmbience() {
    if (this.ambienceNode) {
      try {
        this.ambienceNode.stop();
        this.ambienceNode.disconnect();
      } catch {
        // ignore
      }
      this.ambienceNode = null;
    }
  }

  _applyVolume() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.playing ? Math.max(0.001, this.volume * 0.45) : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.12);
  }

  setDucked(isDucked) {
    this.ducked = Boolean(isDucked);
    if (!this.ctx || !this.duckGain || !this.playing) return;
    const now = this.ctx.currentTime;
    const target = this.ducked ? 0.24 : 1.0;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setTargetAtTime(target, now, this.ducked ? 0.06 : 0.25);
  }

  setVolume(val) {
    this.volume = Math.max(0.05, Math.min(1, Number(val) || 0.35));
    this._applyVolume();
    this._emit();
  }

  setTrack(trackId) {
    if (!LOFI_TRACKS.some((t) => t.id === trackId)) return;
    this.trackId = trackId;
    this.stepIndex = 0;
    if (this.playing) {
      this._startAmbience();
    }
    this._emit();
  }

  start() {
    if (!this._ensureGraph()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.playing) return true;

    this.playing = true;
    this.stepIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this._startAmbience();
    this._applyVolume();

    clearInterval(this.schedulerId);
    this.schedulerId = setInterval(() => this._schedule(), 75);
    this._emit();
    return true;
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.schedulerId);
    this.schedulerId = null;
    this._applyVolume();
    setTimeout(() => {
      if (!this.playing) this._stopAmbience();
    }, 350);
    this._emit();
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  _schedule() {
    if (!this.playing || !this.ctx) return;
    const track = LOFI_TRACKS.find((t) => t.id === this.trackId) || LOFI_TRACKS[0];
    const stepDur = 60 / track.bpm / 4; // 16th note duration

    while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
      this._scheduleStep(this.stepIndex, this.nextNoteTime, stepDur, track);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  _scheduleStep(step, time, stepDur, track) {
    const prog = PROGRESSIONS[track.id] || PROGRESSIONS.tokyo;
    const bar = Math.floor(step / 16); // 0..3
    const beatStep = step % 16; // 0..15
    const chord = prog.chords[bar % prog.chords.length];
    const barDur = stepDur * 16;

    // Slight swing on odd 16th notes for authentic lofi groove
    const swing = beatStep % 2 === 1 ? stepDur * 0.14 : 0;
    const t = time + swing;

    // 1. Warm Rhodes chord on beat 1 (and gentle re-voicing on beat 3.5 occasionally)
    if (beatStep === 0) {
      this._playChord(chord.notes, t, barDur * 0.94, 0.085);
      this._playBass(chord.bass, t, barDur * 0.85, 0.2);
    } else if (beatStep === 10 && track.id !== 'midnight' && Math.random() < 0.45) {
      this._playChord(chord.notes.slice(1), t, stepDur * 5.5, 0.042);
    }

    // 2. Sparse gentle pentatonic lofi melody notes
    const melodySlots = track.id === 'midnight' ? [4, 8, 12] : [2, 6, 11, 14];
    if (melodySlots.includes(beatStep) && Math.random() < (track.id === 'midnight' ? 0.48 : 0.38)) {
      const note = prog.scale[Math.floor(Math.random() * prog.scale.length)];
      this._playMelody(note, t, stepDur * (track.id === 'midnight' ? 7 : 4.5), 0.055);
    }

    // 3. Soft brushed lofi drums
    if (track.drums) {
      if (beatStep === 0 || beatStep === 10 || (beatStep === 7 && bar % 2 === 1 && Math.random() < 0.45)) {
        this._playKick(t);
      }
      if (beatStep === 4 || beatStep === 12) {
        this._playSnare(t + 0.01); // laid-back pocket
      }
      if (beatStep % 2 === 0) {
        const vel = beatStep % 4 === 0 ? 0.032 : 0.018;
        this._playHat(t, vel);
      }
    }
  }

  _playChord(notes, time, dur, peakGain) {
    notes.forEach((midi, idx) => {
      const start = time + idx * 0.018; // soft piano roll
      const freq = midiToHz(midi);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 1.0022, start); // warm chorus detune

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.045);
      gain.gain.exponentialRampToValueAtTime(peakGain * 0.35, start + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.musicBus);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.05);
      osc2.stop(start + dur + 0.05);
    });
  }

  _playBass(midi, time, dur, peakGain) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  _playMelody(midi, time, dur, peakGain) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  _playKick(time) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(102, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  _playSnare(time) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1250;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    src.start(time, Math.random() * 1.5, 0.15);
  }

  _playHat(time, peakGain) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    src.start(time, Math.random() * 2.0, 0.06);
  }
}

export const lofiPlayer = new LofiPlayer();
