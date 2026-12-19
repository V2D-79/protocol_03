import { createContext, useContext, useEffect, useState } from 'react';
import en from './en.js';
import hi from './hi.js';
import mr from './mr.js';

export const DICTS = { en, hi, mr };
export const LANG_LABELS = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' };
export const SPEECH_LANGS = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

const I18nContext = createContext(null);

function detectLang() {
  try {
    const saved = localStorage.getItem('sq.lang');
    if (saved && DICTS[saved]) return saved;
  } catch { /* ignore */ }
  return 'en';
}

function detectTextSize() {
  try { return localStorage.getItem('sq.textSize') || 'base'; } catch { return 'base'; }
}
function detectContrast() {
  try { return localStorage.getItem('sq.contrast') || 'normal'; } catch { return 'normal'; }
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectLang);
  const [textSize, setTextSizeState] = useState(detectTextSize);
  const [contrast, setContrastState] = useState(detectContrast);

  useEffect(() => {
    try { localStorage.setItem('sq.lang', lang); } catch { /* ignore */ }
    document.documentElement.lang = lang === 'hi' ? 'hi' : lang === 'mr' ? 'mr' : 'en';
  }, [lang]);

  useEffect(() => {
    try { localStorage.setItem('sq.textSize', textSize); } catch { /* ignore */ }
    document.body.dataset.textsize = textSize === 'base' ? '' : textSize;
  }, [textSize]);

  useEffect(() => {
    try { localStorage.setItem('sq.contrast', contrast); } catch { /* ignore */ }
    document.body.dataset.contrast = contrast;
  }, [contrast]);

  const setLang = (l) => { if (DICTS[l]) setLangState(l); };

  const value = {
    lang,
    setLang,
    textSize,
    setTextSize: setTextSizeState,
    contrast,
    setContrast: setContrastState,
    t: (key, params) => {
      const dict = DICTS[lang] || en;
      const parts = key.split('.');
      let v = dict;
      for (const p of parts) { v = v && v[p]; }
      let str = typeof v === 'string' ? v : (typeof (en && key.split('.').reduce((a, p) => a && a[p], en)) === 'string' ? key.split('.').reduce((a, p) => a && a[p], en) : key);
      if (params) Object.entries(params).forEach(([k, val]) => { str = str.replace(`{${k}}`, String(val)); });
      return str;
    },
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
