// Dual-Engine Japanese Audio System (Native Web Speech API + Online TTS MP3 Fallback)
// Fixes Windows Chrome/Edge silent speechSynthesis when ja-JP voice pack is missing,
// plus Web Audio chime feedback for handwriting drills and smooth Lofi BGM ducking.

import { lofiPlayer } from './lofi.js';

let cachedJaVoice = null;
let sequenceCancelToken = 0;
let activeUtterance = null; // Prevent Chromium GC cutting off speech
let activeAudioEl = null;
let preferredEngine = 'auto'; // 'auto' | 'online' | 'native'
let audioCtx = null;
let activeSpeechCount = 0;

function findJapaneseVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const jaVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
  if (!jaVoices.length) return null;

  // Prefer natural neural / cloud / Apple / Microsoft Japanese voices
  const preferred =
    jaVoices.find((v) => /nanami|keita|google|kyoko|otoya|o-ren|haruka|ayumi|ichiro/i.test(v.name)) ||
    jaVoices[0];
  cachedJaVoice = preferred;
  return preferred;
}

export function initAudio(engineMode = 'auto') {
  preferredEngine = engineMode || 'auto';
  if ('speechSynthesis' in window) {
    findJapaneseVoice();
    window.speechSynthesis.onvoiceschanged = () => {
      findJapaneseVoice();
    };
  }
}

export function setAudioEngine(engineMode) {
  preferredEngine = engineMode || 'auto';
}

export function getAudioDiagnostics() {
  const voice = cachedJaVoice || findJapaneseVoice();
  return {
    hasSpeechApi: 'speechSynthesis' in window,
    jaVoiceName: voice ? `${voice.name} (${voice.lang})` : null,
    engine: preferredEngine,
  };
}

export function stopSpeaking() {
  sequenceCancelToken += 1;
  activeUtterance = null;
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.removeAttribute('src');
      activeAudioEl.load();
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
}

function cleanTextForSpeech(text) {
  return String(text || '')
    .replace(/\(.*?\)/g, '')
    .replace(/（.*?）/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function playOnlineUrl(url, rate) {
  return new Promise((resolve) => {
    const audio = new Audio();
    activeAudioEl = audio;
    audio.preload = 'auto';
    audio.crossOrigin = null;

    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve(ok);
    };

    const timeoutId = setTimeout(() => {
      try {
        audio.pause();
      } catch {
        // ignore
      }
      done(false);
    }, 10000);

    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    audio.oncanplay = () => {
      try {
        audio.playbackRate = Math.max(0.65, Math.min(1.3, Number(rate) || 0.9));
      } catch {
        // ignore
      }
    };

    audio.src = url;
    try {
      audio.playbackRate = Math.max(0.65, Math.min(1.3, Number(rate) || 0.9));
    } catch {
      // ignore
    }

    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.catch(() => done(false));
    }
  });
}

async function speakViaOnlineTts(cleaned, rate) {
  const q = encodeURIComponent(cleaned);
  const endpoints = [
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=ja&q=${q}`,
    `https://dict.youdao.com/dictvoice?audio=${q}&le=jap`,
  ];
  for (const url of endpoints) {
    const ok = await playOnlineUrl(url, rate);
    if (ok) return true;
  }
  return false;
}

function speakViaNativeSpeech(cleaned, rate) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve(false);
      return;
    }

    const voice = cachedJaVoice || findJapaneseVoice();
    // Critical Windows fix: if NO ja-JP voice is installed locally, do NOT silently fail—fall back immediately!
    if (!voice) {
      resolve(false);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }

    let settled = false;
    let started = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(startWatchdog);
      clearTimeout(maxWatchdog);
      resolve(ok);
    };

    const startWatchdog = setTimeout(() => {
      if (!started) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        finish(false);
      }
    }, 1100);

    const maxWatchdog = setTimeout(() => finish(true), 12000);

    // Small 35ms yield prevents Chromium's cancel()+speak() same-tick drop bug
    setTimeout(() => {
      if (settled) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      activeUtterance = utter;
      utter.lang = 'ja-JP';
      utter.voice = voice;
      utter.rate = Math.max(0.55, Math.min(1.35, Number(rate) || 0.9));
      utter.pitch = 1.0;
      utter.volume = 1.0;

      utter.onstart = () => {
        started = true;
        clearTimeout(startWatchdog);
      };
      utter.onend = () => {
        if (activeUtterance === utter) activeUtterance = null;
        finish(true);
      };
      utter.onerror = () => {
        if (activeUtterance === utter) activeUtterance = null;
        finish(false);
      };

      try {
        window.speechSynthesis.speak(utter);
      } catch {
        finish(false);
      }
    }, 35);
  });
}

export async function speakJapanese(text, rate = 0.9) {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;

  // Stop previous playback cleanly without incrementing sequence token
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }

  activeSpeechCount += 1;
  lofiPlayer.setDucked(true);
  try {
    if (preferredEngine === 'online') {
      const ok = await speakViaOnlineTts(cleaned, rate);
      return ok ? true : await speakViaNativeSpeech(cleaned, rate);
    }

    if (preferredEngine === 'native') {
      const ok = await speakViaNativeSpeech(cleaned, rate);
      return ok ? true : await speakViaOnlineTts(cleaned, rate);
    }

    // 'auto': Use real ja-JP native voice if present & working, otherwise seamless online Japanese TTS MP3!
    const nativeOk = await speakViaNativeSpeech(cleaned, rate);
    if (nativeOk) return true;
    return await speakViaOnlineTts(cleaned, rate);
  } finally {
    activeSpeechCount = Math.max(0, activeSpeechCount - 1);
    if (activeSpeechCount === 0) {
      lofiPlayer.setDucked(false);
    }
  }
}

export async function playShadowingSequence(sentences, rate = 0.85, onStep = () => {}) {
  stopSpeaking();
  const token = sequenceCancelToken;

  for (let i = 0; i < sentences.length; i++) {
    if (token !== sequenceCancelToken) return;
    onStep(i);
    await speakJapanese(sentences[i].jp || sentences[i], rate);
    if (token !== sequenceCancelToken) return;
    await new Promise((r) => setTimeout(r, 1700));
  }
  if (token === sequenceCancelToken) {
    onStep(-1);
  }
}

// Pleasant Web Audio API chimes for handwriting practice feedback (works 100% offline)
export function playChime(type = 'pass') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes =
      type === 'complete'
        ? [523.25, 659.25, 783.99, 1046.5] // C5-E5-G5-C6 fanfare
        : type === 'try'
          ? [330, 293.66] // soft nudge
          : [587.33, 880]; // D5-A5 crisp pass ding

    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.3);
    });
  } catch {
    // ignore audio context restrictions
  }
}
