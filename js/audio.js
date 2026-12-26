// Web Speech API Japanese Audio Engine (PC & Mobile compatible)

let cachedJaVoice = null;
let sequenceCancelToken = 0;

function findJapaneseVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const jaVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
  if (!jaVoices.length) return null;

  // Prefer natural Google / Apple / Microsoft Japanese voices
  const preferred =
    jaVoices.find((v) => /google|kyoko|otoya|nanami|haruka|ayumi/i.test(v.name)) || jaVoices[0];
  cachedJaVoice = preferred;
  return preferred;
}

export function initAudio() {
  if (!('speechSynthesis' in window)) return;
  findJapaneseVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    findJapaneseVoice();
  };
}

export function isSpeechSupported() {
  return 'speechSynthesis' in window;
}

export function stopSpeaking() {
  sequenceCancelToken += 1;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakJapanese(text, rate = 0.9) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window) || !text) {
      resolve(false);
      return;
    }
    window.speechSynthesis.cancel();

    const cleaned = String(text)
      .replace(/\(.*?\)/g, '')
      .replace(/\[.*?\]/g, '')
      .trim();

    if (!cleaned) {
      resolve(false);
      return;
    }

    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.5, Math.min(1.4, Number(rate) || 0.9));
    utter.pitch = 1.0;

    const voice = cachedJaVoice || findJapaneseVoice();
    if (voice) utter.voice = voice;

    utter.onend = () => resolve(true);
    utter.onerror = () => resolve(false);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

export async function playShadowingSequence(sentences, rate = 0.85, onStep = () => {}) {
  stopSpeaking();
  const token = sequenceCancelToken;

  for (let i = 0; i < sentences.length; i++) {
    if (token !== sequenceCancelToken) return;
    onStep(i);
    await speakJapanese(sentences[i].jp || sentences[i], rate);
    if (token !== sequenceCancelToken) return;
    // Pause 1.8s between sentences so the learner can repeat aloud (Shadowing!)
    await new Promise((r) => setTimeout(r, 1800));
  }
  if (token === sequenceCancelToken) {
    onStep(-1);
  }
}
