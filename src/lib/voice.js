// Voice announcement helpers built on the Web Speech API.
// Phrases match the public display languages.

export const VOICE_PHRASES = {
  'en-IN': (n) => `Token number ${n}, please proceed to the counter.`,
  'hi-IN': (n) => `टोकन नंबर ${n}, कृपया काउंटर पर आइए।`,
  'mr-IN': (n) => `टोकन क्रमांक ${n}, कृपया काउंटरवर या.`,
};

export function phraseFor(speechLang, tokenNo) {
  const fn = VOICE_PHRASES[speechLang] || VOICE_PHRASES['en-IN'];
  return fn(tokenNo);
}

export function speechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

// Best installed voice for the language; fallback hi-IN, then en-IN.
export function pickVoice(speechLang, voices = []) {
  const exact = voices.find((v) => v.lang && v.lang.toLowerCase().replace('_', '-') === speechLang.toLowerCase());
  if (exact) return { voice: exact, fallback: false };
  const prefix = speechLang.split('-')[0];
  const sameLang = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix.toLowerCase()));
  if (sameLang) return { voice: sameLang, fallback: false };
  const hi = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));
  if (hi) return { voice: hi, fallback: true };
  const en = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  if (en) return { voice: en, fallback: true };
  return { voice: null, fallback: true };
}

// Short chime via WebAudio; resolves when done (best effort).
export function playChime(muted) {
  return new Promise((resolve) => {
    if (muted) return resolve();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return resolve();
      const ctx = new Ctx();
      const notes = [880, 1174.7]; // two pleasant notes
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.4);
      });
      setTimeout(() => { ctx.close().catch(() => {}); resolve(); }, 800);
    } catch { resolve(); }
  });
}

export function speakPhrase({ text, speechLang, voice, rate = 0.95 }) {
  if (!speechSupported()) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = speechLang;
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}
