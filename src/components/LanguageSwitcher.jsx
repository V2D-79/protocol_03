import { useI18n, LANG_LABELS, SPEECH_LANGS } from '../i18n/index.jsx';

// Language switcher (visible on every page, incl. display) + a11y toggles.
// Compact variant for the public display corner controls.
export default function LanguageSwitcher({ compact = false, onLangChange }) {
  const { lang, setLang, textSize, setTextSize, contrast, setContrast, t } = useI18n();

  const change = (l) => { setLang(l); if (onLangChange) onLangChange(SPEECH_LANGS[l], l); };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="disp-lang">{t('common.language')}</label>
        <select
          id="disp-lang"
          value={lang}
          onChange={(e) => change(e.target.value)}
          className="bg-white text-black rounded px-2 py-1 text-sm"
        >
          {Object.entries(LANG_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded overflow-hidden" role="group" aria-label={t('common.language')}>
        {Object.entries(LANG_LABELS).map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => change(k)}
            aria-pressed={lang === k}
            className={`px-3 py-2 min-h-tap text-sm font-semibold ${lang === k ? 'bg-accent text-white' : 'bg-white text-gray-900'}`}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="flex rounded overflow-hidden" role="group" aria-label={t('common.textSize')}>
        {['base', 'lg', 'xl'].map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setTextSize(s)}
            aria-pressed={textSize === s}
            className={`px-3 py-2 min-h-tap text-sm font-semibold ${textSize === s ? 'bg-accent text-white' : 'bg-white text-gray-900'}`}
          >
            {['A', 'A+', 'A++'][i]}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setContrast(contrast === 'high' ? 'normal' : 'high')}
        aria-pressed={contrast === 'high'}
        className="px-3 py-2 min-h-tap text-sm font-semibold bg-white text-gray-900 rounded"
      >
        <span aria-hidden="true">◐</span> {t('common.highContrast')}
      </button>
    </div>
  );
}
