// Hybrid Lofi Study Music Engine:
// 1) YouTube IFrame Player API (default: "STUDY WITH MIKU - part1" gdssxLx7ofs, plus custom YouTube URLs)
// 2) Built-in Offline Procedural Web Audio Lofi Synth (Tokyo Rain, Kyoto Cafe, Midnight Study)
// Both engines share unified Play/Pause, Volume, and smooth Auto-Ducking during Japanese TTS playback.

export const DEFAULT_YT_VIDEO_ID = 'gdssxLx7ofs';

export const LOFI_TRACKS = [
  { id: 'yt_miku', name: 'STUDY WITH MIKU (Part 1)', label: '🎧 STUDY WITH MIKU (Part 1)', kind: 'youtube', youtubeId: DEFAULT_YT_VIDEO_ID },
  { id: 'yt_miku4', name: 'STUDY WITH MIKU (Part 4)', label: '🩵 STUDY WITH MIKU (Part 4)', kind: 'youtube', youtubeId: 'Xc0Foh110fg' },
  { id: 'yt_ado_chill', name: 'Ado Music Box Study BGM', label: '🌹 Ado Music Box Chill BGM', kind: 'youtube', youtubeId: 'ktp0OZHytsc' },
  { id: 'yt_custom', name: 'YouTube โปรดของฉัน', label: '🔗 ลิงก์ YouTube โปรดของฉัน', kind: 'youtube', youtubeId: null },
  { id: 'tokyo', name: 'Tokyo Rain', label: '🌧️ Tokyo Rain (ออฟไลน์)', kind: 'synth', bpm: 72, drums: true, ambience: 'rain' },
  { id: 'kyoto', name: 'Kyoto Cafe', label: '🍵 Kyoto Cafe (ออฟไลน์)', kind: 'synth', bpm: 76, drums: true, ambience: 'vinyl' },
  { id: 'midnight', name: 'Midnight Study', label: '🌙 Midnight Study (ออฟไลน์)', kind: 'synth', bpm: 64, drums: false, ambience: 'vinyl' },
];

export function extractYouTubeId(input) {
  const str = String(input || '').trim();
  if (!str) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = str.match(re);
    if (m) return m[1];
  }
  return null;
}

// MIDI note number to Hz
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PROGRESSIONS = {
  tokyo: {
    chords: [
      { bass: 41, notes: [53, 57, 60, 64, 67] },
      { bass: 40, notes: [52, 55, 59, 62, 67] },
      { bass: 38, notes: [50, 53, 57, 60, 64] },
      { bass: 36, notes: [48, 52, 55, 59, 62] },
    ],
    scale: [64, 67, 69, 72, 74, 76, 79],
  },
  kyoto: {
    chords: [
      { bass: 44, notes: [56, 60, 63, 67] },
      { bass: 43, notes: [55, 58, 62, 65] },
      { bass: 41, notes: [53, 56, 60, 63, 67] },
      { bass: 39, notes: [51, 55, 58, 62, 65] },
    ],
    scale: [63, 65, 67, 70, 72, 75, 77],
  },
  midnight: {
    chords: [
      { bass: 36, notes: [48, 55, 59, 62, 64] },
      { bass: 33, notes: [45, 52, 55, 59, 60] },
      { bass: 41, notes: [53, 57, 60, 64] },
      { bass: 43, notes: [55, 59, 62, 64, 69] },
    ],
    scale: [60, 64, 67, 69, 71, 74],
  },
};

let ytApiPromise = null;
export function loadYouTubeIframeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    const timeout = setTimeout(() => reject(new Error('YouTube API timeout')), 10000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      if (typeof prev === 'function') prev();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => {
      clearTimeout(timeout);
      ytApiPromise = null;
      reject(new Error('YouTube API failed to load'));
    };
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

class LofiPlayer {
  constructor() {
    this.playing = false;
    this.trackId = 'yt_miku';
    this.customYoutubeId = DEFAULT_YT_VIDEO_ID;
    this.volume = 0.35; // gentle default
    this.ducked = false;

    // Web Audio synth state
    this.ctx = null;
    this.musicBus = null;
    this.duckGain = null;
    this.masterGain = null;
    this.ambienceNode = null;
    this.ambienceGain = null;
    this.noiseBuffer = null;
    this.schedulerId = null;
    this.stepIndex = 0;
    this.nextNoteTime = 0;

    // YouTube IFrame Player state
    this.ytMountEl = null;
    this.ytPlayer = null;
    this.ytReady = false;
    this.ytLoadedVideoId = null;
    this.ytWantPlay = false;

    this._listeners = new Set();
    this._errorListeners = new Set();
  }

  onChange(cb) {
    this._listeners.add(cb);
  }

  onError(cb) {
    this._errorListeners.add(cb);
  }

  _emit() {
    this._listeners.forEach((cb) => cb(this.getState()));
  }

  _emitError(msg) {
    this._errorListeners.forEach((cb) => cb(msg));
  }

  setYouTubeMount(el) {
    this.ytMountEl = el;
  }

  getTrack() {
    return LOFI_TRACKS.find((t) => t.id === this.trackId) || LOFI_TRACKS[0];
  }

  isYouTubeTrack() {
    return this.getTrack().kind === 'youtube';
  }

  getActiveYouTubeId() {
    const track = this.getTrack();
    if (track.id === 'yt_custom') {
      return this.customYoutubeId || DEFAULT_YT_VIDEO_ID;
    }
    return track.youtubeId || this.customYoutubeId || DEFAULT_YT_VIDEO_ID;
  }

  getState() {
    const track = this.getTrack();
    return {
      playing: this.playing,
      trackId: this.trackId,
      isYouTube: track.kind === 'youtube',
      youtubeId: this.getActiveYouTubeId(),
      customYoutubeId: this.customYoutubeId,
      volume: this.volume,
      track,
    };
  }

  configure({ trackId, volume, customYoutubeId } = {}) {
    if (trackId && LOFI_TRACKS.some((t) => t.id === trackId)) {
      this.trackId = trackId;
    }
    if (customYoutubeId) {
      const parsed = extractYouTubeId(customYoutubeId);
      if (parsed) this.customYoutubeId = parsed;
    }
    if (volume !== undefined && !Number.isNaN(Number(volume))) {
      this.volume = Math.max(0.05, Math.min(1, Number(volume)));
    }
    this._applyVolume();
    this._emit();
  }

  setCustomYouTubeUrl(urlOrId) {
    const id = extractYouTubeId(urlOrId);
    if (!id) return null;
    this.customYoutubeId = id;
    this.trackId = 'yt_custom';
    if (this.playing) {
      this._stopSynth();
      this._startYouTube(true);
    } else if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.cueVideoById(id);
        this.ytLoadedVideoId = id;
      } catch {
        // ignore
      }
    }
    this._emit();
    return id;
  }

  // ==========================
  // YOUTUBE IFRAME ENGINE
  // ==========================
  _buildEmbedSrc(videoId, autoplay = true) {
    const params = new URLSearchParams({
      enablejsapi: '1',
      autoplay: autoplay ? '1' : '0',
      loop: '1',
      playlist: videoId,
      playsinline: '1',
      controls: '1',
      rel: '0',
      modestbranding: '1',
    });
    if (window.location.origin && window.location.origin.startsWith('http')) {
      params.set('origin', window.location.origin);
    }
    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
  }

  async _startYouTube(forceReload = false) {
    if (!this.ytMountEl) return false;
    const videoId = this.getActiveYouTubeId();
    this.ytWantPlay = true;

    // Create explicit iframe WITH referrerpolicy="strict-origin-when-cross-origin"
    // so YouTube works even while the page uses meta referrer="no-referrer" for Google TTS!
    let iframe = document.getElementById('yt-lofi-iframe');
    if (!iframe || forceReload) {
      this._destroyYouTube();
      iframe = document.createElement('iframe');
      iframe.id = 'yt-lofi-iframe';
      iframe.className = 'yt-lofi-iframe';
      iframe.title = 'STUDY WITH MIKU — Lofi Study Music';
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      iframe.setAttribute('allowfullscreen', '');
      iframe.src = this._buildEmbedSrc(videoId, true);
      this.ytMountEl.innerHTML = '';
      this.ytMountEl.appendChild(iframe);
      this.ytLoadedVideoId = videoId;

      try {
        const YT = await loadYouTubeIframeApi();
        if (!document.getElementById('yt-lofi-iframe')) return false;
        this.ytPlayer = new YT.Player('yt-lofi-iframe', {
          events: {
            onReady: (ev) => {
              this.ytReady = true;
              this._applyYouTubeVolume();
              if (this.ytWantPlay) {
                try {
                  ev.target.playVideo();
                } catch {
                  // user can tap play inside iframe if browser blocks
                }
              }
            },
            onStateChange: (ev) => {
              if (ev.data === 1 && !this.playing) {
                this.playing = true;
                this._applyYouTubeVolume();
                this._emit();
              } else if (ev.data === 2 && this.playing && this.isYouTubeTrack()) {
                this.playing = false;
                this.ytWantPlay = false;
                this._emit();
              } else if (ev.data === 0 && this.playing && this.isYouTubeTrack()) {
                // Ensure seamless infinite loop
                try {
                  ev.target.seekTo(0);
                  ev.target.playVideo();
                } catch {
                  // ignore
                }
              }
            },
            onError: () => {
              this._emitError('เล่น YouTube ไม่ได้ในตอนนี้ (อาจออฟไลน์หรือถูกจำกัด) — ลองสลับไปใช้เพลง Lofi ออฟไลน์แทนได้ครับ');
            },
          },
        });
      } catch {
        // Iframe still works directly even if YT API script couldn't load
      }
      return true;
    }

    if (this.ytPlayer && this.ytReady) {
      try {
        if (this.ytLoadedVideoId !== videoId) {
          this.ytPlayer.loadVideoById({ videoId, startSeconds: 0 });
          this.ytLoadedVideoId = videoId;
        } else {
          this.ytPlayer.playVideo();
        }
        this._applyYouTubeVolume();
      } catch {
        // ignore
      }
    }
    return true;
  }

  _pauseYouTube() {
    this.ytWantPlay = false;
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  _destroyYouTube() {
    this.ytWantPlay = false;
    this.ytReady = false;
    if (this.ytPlayer) {
      try {
        this.ytPlayer.destroy();
      } catch {
        // ignore
      }
      this.ytPlayer = null;
    }
    if (this.ytMountEl) {
      this.ytMountEl.innerHTML = '';
    }
    this.ytLoadedVideoId = null;
  }

  _applyYouTubeVolume() {
    if (!this.ytPlayer || !this.ytReady) return;
    const effective = this.ducked ? this.volume * 0.22 : this.volume;
    const pct = Math.max(0, Math.min(100, Math.round(effective * 100)));
    try {
      this.ytPlayer.setVolume(pct);
    } catch {
      // ignore
    }
  }

  // ==========================
  // WEB AUDIO OFFLINE SYNTH
  // ==========================
  _ensureGraph() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const musicBus = ctx.createGain();
    musicBus.gain.value = 1.0;

    const warmLP = ctx.createBiquadFilter();
    warmLP.type = 'lowpass';
    warmLP.frequency.value = 1850;
    warmLP.Q.value = 0.7;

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
      if (Math.random() < 0.00018) sample += (Math.random() * 2 - 1) * 0.18;
      data[i] = Math.max(-1, Math.min(1, sample));
    }
    this.noiseBuffer = buf;
    return true;
  }

  _startAmbience() {
    this._stopAmbience();
    if (!this.ctx || !this.noiseBuffer || !this.duckGain) return;
    const track = this.getTrack();
    if (track.kind !== 'synth') return;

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

  _startSynth() {
    if (!this._ensureGraph()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.stepIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this._startAmbience();
    this._applySynthVolume(true);

    clearInterval(this.schedulerId);
    this.schedulerId = setInterval(() => this._schedule(), 75);
    return true;
  }

  _stopSynth() {
    clearInterval(this.schedulerId);
    this.schedulerId = null;
    this._applySynthVolume(false);
    setTimeout(() => {
      if (!this.playing || this.isYouTubeTrack()) this._stopAmbience();
    }, 350);
  }

  _applySynthVolume(active) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = active ? Math.max(0.001, this.volume * 0.45) : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.12);
  }

  // ==========================
  // UNIFIED CONTROLS
  // ==========================
  _applyVolume() {
    this._applyYouTubeVolume();
    this._applySynthVolume(this.playing && !this.isYouTubeTrack());
  }

  setDucked(isDucked) {
    this.ducked = Boolean(isDucked);
    if (!this.playing) return;
    if (this.isYouTubeTrack()) {
      this._applyYouTubeVolume();
    } else if (this.ctx && this.duckGain) {
      const now = this.ctx.currentTime;
      const target = this.ducked ? 0.24 : 1.0;
      this.duckGain.gain.cancelScheduledValues(now);
      this.duckGain.gain.setTargetAtTime(target, now, this.ducked ? 0.06 : 0.25);
    }
  }

  setVolume(val) {
    this.volume = Math.max(0.05, Math.min(1, Number(val) || 0.35));
    this._applyVolume();
    this._emit();
  }

  setTrack(trackId) {
    if (!LOFI_TRACKS.some((t) => t.id === trackId)) return;
    const wasPlaying = this.playing;
    this.trackId = trackId;
    this.stepIndex = 0;

    if (wasPlaying) {
      if (this.isYouTubeTrack()) {
        this._stopSynth();
        const needsReload = this.ytLoadedVideoId !== this.getActiveYouTubeId() && !this.ytReady;
        this._startYouTube(needsReload);
      } else {
        this._pauseYouTube();
        this._startSynth();
      }
    }
    this._emit();
  }

  start() {
    this.playing = true;
    if (this.isYouTubeTrack()) {
      this._stopSynth();
      this._startYouTube(false);
    } else {
      this._pauseYouTube();
      if (!this._startSynth()) {
        this.playing = false;
        this._emit();
        return false;
      }
    }
    this._emit();
    return true;
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    this._pauseYouTube();
    this._stopSynth();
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
    if (!this.playing || this.isYouTubeTrack() || !this.ctx) return;
    const track = this.getTrack();
    const stepDur = 60 / track.bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
      this._scheduleStep(this.stepIndex, this.nextNoteTime, stepDur, track);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  _scheduleStep(step, time, stepDur, track) {
    const prog = PROGRESSIONS[track.id] || PROGRESSIONS.tokyo;
    const bar = Math.floor(step / 16);
    const beatStep = step % 16;
    const chord = prog.chords[bar % prog.chords.length];
    const barDur = stepDur * 16;
    const swing = beatStep % 2 === 1 ? stepDur * 0.14 : 0;
    const t = time + swing;

    if (beatStep === 0) {
      this._playChord(chord.notes, t, barDur * 0.94, 0.085);
      this._playBass(chord.bass, t, barDur * 0.85, 0.2);
    } else if (beatStep === 10 && track.id !== 'midnight' && Math.random() < 0.45) {
      this._playChord(chord.notes.slice(1), t, stepDur * 5.5, 0.042);
    }

    const melodySlots = track.id === 'midnight' ? [4, 8, 12] : [2, 6, 11, 14];
    if (melodySlots.includes(beatStep) && Math.random() < (track.id === 'midnight' ? 0.48 : 0.38)) {
      const note = prog.scale[Math.floor(Math.random() * prog.scale.length)];
      this._playMelody(note, t, stepDur * (track.id === 'midnight' ? 7 : 4.5), 0.055);
    }

    if (track.drums) {
      if (beatStep === 0 || beatStep === 10 || (beatStep === 7 && bar % 2 === 1 && Math.random() < 0.45)) {
        this._playKick(t);
      }
      if (beatStep === 4 || beatStep === 12) {
        this._playSnare(t + 0.01);
      }
      if (beatStep % 2 === 0) {
        const vel = beatStep % 4 === 0 ? 0.032 : 0.018;
        this._playHat(t, vel);
      }
    }
  }

  _playChord(notes, time, dur, peakGain) {
    notes.forEach((midi, idx) => {
      const start = time + idx * 0.018;
      const freq = midiToHz(midi);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 1.0022, start);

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
