/**
 * Moteur Audio & Vocal (Web Speech API TTS/ASR + Web Audio API).
 * Conçu pour le principe « Zéro Texte » côté apprenant.
 */
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

const PHONEME_MAP_FR = {
  b: 'be',
  c: 'ke',
  d: 'de',
  f: 'fe',
  g: 'gue',
  j: 'je',
  k: 'ke',
  l: 'le',
  m: 'me',
  mmm: 'me',
  n: 'ne',
  p: 'pe',
  r: 're',
  s: 'se',
  t: 'te',
  v: 've',
  z: 'ze',
  ch: 'che',
};

function normalizeFrenchTTS(text) {
  const trimmed = String(text || '').trim();
  const lower = trimmed.toLowerCase();
  if (PHONEME_MAP_FR[lower]) {
    return PHONEME_MAP_FR[lower];
  }
  return trimmed;
}

export function speak(text, { lang = 'fr-FR', rate = 0.92, pitch = 1.0 } = {}) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(normalizeFrenchTTS(text));
    utter.lang = lang;
    utter.rate = rate;
    utter.pitch = pitch;

    const voices = window.speechSynthesis.getVoices?.() || [];
    const frVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
    if (frVoice) {
      utter.voice = frVoice;
    }

    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

export async function speakSequence(items, gapMs = 450, options = {}) {
  for (let i = 0; i < items.length; i += 1) {
    await speak(items[i], options);
    if (i < items.length - 1) {
      await new Promise((r) => setTimeout(r, gapMs));
    }
  }
}

export function playTone(freq = 440, durationMs = 180, type = 'sine') {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationMs / 1000);
}

/** Son de tambour synthétisé pour le CPT sonore (Module 5). */
export function playDrumHit() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(160, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + 0.18);
  gain.gain.setValueAtTime(0.45, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.22);
}

export function playSuccessChime() {
  playTone(523.25, 110, 'sine');
  setTimeout(() => playTone(659.25, 160, 'sine'), 110);
}

export function playGentleErrorTone() {
  playTone(220, 180, 'triangle');
}
