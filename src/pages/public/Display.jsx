import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { onValue, ref } from 'firebase/database';
import { db } from '../../firebase.js';
import { useI18n, SPEECH_LANGS } from '../../i18n/index.jsx';
import { todayStr, formatNiceDate } from '../../lib/dates.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';
import { playChime, speakPhrase, phraseFor, pickVoice, speechSupported } from '../../lib/voice.js';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

// Public display: /display/:hospitalId — no login. TV-first layout (1920x1080),
// responsive down to 360px. Subscribes ONLY to /publicQueue/{hid}/{today}.
// Voice announcements trigger on call.eventId changes (not token-number changes).
export default function Display() {
  const { hospitalId } = useParams();
  const { t, lang } = useI18n();
  const [started, setStarted] = useState(false);
  const [queue, setQueue] = useState(null);
  const [connected, setConnected] = useState(false);
  const [hospital, setHospital] = useState(null);
  const [clock, setClock] = useState(new Date());
  const [muted, setMuted] = useState(false);
  const [repeats, setRepeats] = useState(2);
  const [voiceNotice, setVoiceNotice] = useState(false);
  const [announcedText, setAnnouncedText] = useState('');
  const [pulse, setPulse] = useState(false);

  const lastEventRef = useRef(null);
  const firstSnapRef = useRef(true);

  // Speech language follows the UI language; persists through LanguageSwitcher.
  const speechLang = SPEECH_LANGS[lang] || 'en-IN';
  const speechLangRef = useRef(speechLang);
  const mutedRef = useRef(muted);
  const repeatsRef = useRef(repeats);
  useEffect(() => { speechLangRef.current = speechLang; }, [speechLang]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { repeatsRef.current = repeats; }, [repeats]);

  // Clock
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Midnight auto-switch: re-subscribe when the IST date changes.
  const [date, setDate] = useState(todayStr());
  useEffect(() => {
    const id = setInterval(() => {
      const d = todayStr();
      setDate((cur) => (cur !== d ? d : cur));
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Hospital name
  useEffect(() => {
    const unsub = onValue(ref(db, `hospitals/${hospitalId}`), (s) => setHospital(s.val()));
    return () => unsub();
  }, [hospitalId]);

  // Connection indicator
  useEffect(() => {
    const unsub = onValue(ref(db, '.info/connected'), (s) => setConnected(!!s.val()));
    return () => unsub();
  }, []);

  // The single public queue listener (tokens + call + stats), per date.
  useEffect(() => {
    if (!started) return undefined;
    firstSnapRef.current = true;
    const unsub = onValue(ref(db, `publicQueue/${hospitalId}/${date}`), (snap) => {
      const q = snap.val() || {};
      setQueue(q);
      const call = q.call;
      const evId = call && call.eventId;
      if (firstSnapRef.current) { // ignore first snapshot after load
        lastEventRef.current = evId || null;
        firstSnapRef.current = false;
        return;
      }
      if (!call || !evId || evId === lastEventRef.current) return;
      lastEventRef.current = evId;
      // Ignore events older than 30s so a refresh never replays an old call.
      if (Date.now() - (call.at || 0) > 30000) return;
      announce(call.tokenNo);
    });
    return () => unsub();
  }, [hospitalId, date, started]);

  async function announce(tokenNo) {
    const sl = speechLangRef.current;
    const text = phraseFor(sl, tokenNo);
    setAnnouncedText(text);
    setPulse(true);
    setTimeout(() => setPulse(false), 1300);
    if (mutedRef.current) return;
    await playChime(false);
    const voices = speechSupported() ? window.speechSynthesis.getVoices() : [];
    const { voice, fallback } = pickVoice(sl, voices);
    setVoiceNotice(fallback);
    // A newer event cancels any ongoing announcement; queued otherwise.
    window.speechSynthesis.cancel();
    for (let i = 0; i < repeatsRef.current; i++) {
      speakPhrase({ text, speechLang: sl, voice });
    }
  }

  const start = async () => {
    setStarted(true);
    try { await document.documentElement.requestFullscreen(); } catch { /* user may deny */ }
  };

  const derived = useMemo(() => {
    const tokens = queue?.tokens || {};
    const nums = Object.keys(tokens).map(Number).sort((a, b) => a - b);
    const current = nums.filter((n) => tokens[n].status === 'called');
    const waiting = nums.filter((n) => tokens[n].status === 'waiting');
    const skipped = nums.filter((n) => tokens[n].status === 'skipped');
    const served = nums.filter((n) => tokens[n].status === 'served');
    const avgSec = queue?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
    const waitMin = waitMinutesLabel((waiting.length + (current.length ? 1 : 0)) * avgSec);
    return {
      nowCalling: current.length ? current[current.length - 1] : (queue?.call && Date.now() - (queue.call.at || 0) < 12 * 3600 * 1000 ? queue.call.tokenNo : null),
      next: waiting.slice(0, 3),
      missed: skipped,
      waitMin,
      servedCount: served.length,
    };
  }, [queue]);

  if (!started) {
    return (
      <div className="min-h-screen bg-primary flex flex-col items-center justify-center text-white p-6 text-center">
        <svg className="w-24 h-24 mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        <h1 className="text-4xl font-bold mb-2">{hospital?.name || hospitalId}</h1>
        <p className="text-xl opacity-90 mb-8">{t('display.startHint')}</p>
        <button
          type="button"
          onClick={start}
          className="bg-accent text-white font-bold text-2xl rounded-2xl px-10 py-8 min-h-tap shadow-lg hover:bg-accent-light transition-colors flex items-center gap-3"
        >
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15.536a5 5 0 001.414 1.414m2.828-9.9a9 9 0 012.828 2.828" />
          </svg>
          {t('display.startBtn')}
        </button>
        <div className="mt-8"><LanguageSwitcher compact /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Header */}
      <header className="bg-primary px-6 py-3 flex flex-wrap items-center gap-4 border-b-4 border-accent">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          {hospital?.name || hospitalId}
        </h1>
        <div className="ml-auto text-right">
          <p className="text-xl">{formatNiceDate(date)}</p>
          <p className="text-2xl font-mono" aria-label="clock">{clock.toLocaleTimeString('en-IN', { hour12: false })}</p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-sm font-bold flex items-center gap-1 ${connected ? 'bg-green-600' : 'bg-red-700 soft-blink'}`}
          role="status"
        >
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-200' : 'bg-red-200'}`}></span>
          {connected ? t('display.connected') : t('display.reconnecting')}
        </span>
      </header>

      {/* Main panels */}
      <main className="flex-1 grid gap-6 p-6 lg:grid-cols-3 items-center">
        <section
          className={`lg:col-span-2 rounded-3xl bg-primary p-8 text-center border-8 border-accent ${pulse ? 'token-pulse' : ''}`}
          aria-live="polite"
          aria-label={t('display.nowCalling')}
        >
          <h2 className="text-3xl font-bold text-accent-light uppercase tracking-wide">{t('display.nowCalling')}</h2>
          {derived.nowCalling != null ? (
            <p
              className="font-black text-gold leading-none"
              style={{ fontSize: 'clamp(64px, 18vw, 320px)', color: '#e3b23c' }}
            >
              {derived.nowCalling}
            </p>
          ) : (
            <p className="font-bold text-4xl opacity-80 mt-10 mb-10">⌛ {t('display.waitingForCall')}</p>
          )}
          {announcedText && (
            <p className="text-2xl mt-2" aria-live="polite">🗣️ “{announcedText}”</p>
          )}
        </section>

        <section className="rounded-3xl bg-gray-900 p-6 border-4 border-gray-600">
          <h3 className="text-2xl font-bold text-accent-light mb-3">{t('display.nextTokens')}</h3>
          {derived.next.length ? (
            <p className="text-5xl font-black tracking-widest" aria-live="polite">
              {derived.next.join(' · ')}
            </p>
          ) : (
            <p className="text-2xl opacity-60">—</p>
          )}
          <p className="mt-6 text-xl" role="status">
            {t('display.estWaitNew')}: <strong>{derived.waitMin === 0 ? t('common.yourTurn') : t('display.aboutMin', { min: derived.waitMin })}</strong>
          </p>
        </section>
      </main>

      {/* Missed tokens + footer */}
      <footer className="p-6 space-y-2">
        {derived.missed.length > 0 && (
          <p className="bg-red-900 border-4 border-red-500 rounded-2xl p-4 text-3xl font-bold text-center" role="status">
            {t('display.missed')}: <span className="font-black">{derived.missed.join(', ')}</span>
          </p>
        )}
        <p className="text-center text-lg opacity-80">{t('display.triageFooter')}</p>
        <p className="text-center text-sm opacity-60">{t('landing.demo')}</p>
      </footer>

      {/* Small corner controls */}
      <div className="fixed bottom-2 right-2 flex flex-wrap items-center gap-2 text-sm bg-gray-900/80 rounded-lg p-2 no-print">
        <LanguageSwitcher compact />
        <button type="button" onClick={() => setMuted((m) => !m)} className="px-2 py-1 bg-white text-black rounded min-h-tap flex items-center gap-1" aria-pressed={muted}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {muted ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            )}
          </svg>
          {muted ? t('display.unmute') : t('display.mute')}
        </button>
        <button type="button" onClick={() => announce(derived.nowCalling || 0)} className="px-2 py-1 bg-white text-black rounded min-h-tap flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15.536a5 5 0 001.414 1.414m2.828-9.9a9 9 0 012.828 2.828" />
          </svg>
          {t('display.testVoice')}
        </button>
        <label className="flex items-center gap-1 text-white">
          {t('display.repeatCount')}
          <select value={repeats} onChange={(e) => setRepeats(Number(e.target.value))} className="text-black rounded">
            <option value={1}>1</option><option value={2}>2</option><option value={3}>3</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }}
          className="px-2 py-1 bg-white text-black rounded min-h-tap"
        >
          ⛶ {t('display.fullscreen')}
        </button>
        {voiceNotice && <span className="text-yellow-300" role="note">⚠️ {t('display.voiceMissing')}</span>}
      </div>
    </div>
  );
}
