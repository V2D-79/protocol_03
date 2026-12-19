import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/index.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

// Landing page: 4 big buttons. Guests can browse hospitals; booking needs an account.
export default function Landing() {
  const { t } = useI18n();
  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-xl font-bold">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            {t('appName')}
          </span>
          <span className="text-sm opacity-90 hidden sm:inline">— {t('tagline')}</span>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-primary text-center">{t('landing.welcome')}</h1>
        <p className="text-lg text-center mt-2 max-w-2xl mx-auto">{t('landing.sub')}</p>

        <div className="grid gap-4 mt-8 sm:grid-cols-2">
          <Link
            to="/app"
            className="flex flex-col items-center gap-3 bg-primary text-white rounded-2xl p-6 min-h-tap shadow hover:bg-primary-light transition-colors"
          >
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-xl font-bold">{t('landing.patient')}</span>
          </Link>
          <Link
            to="/login"
            className="flex flex-col items-center gap-3 bg-accent text-white rounded-2xl p-6 min-h-tap shadow hover:bg-accent-light transition-colors"
          >
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span className="text-xl font-bold">{t('landing.staff')}</span>
          </Link>
          <Link
            to="/hospitals"
            className="flex flex-col items-center gap-3 bg-white border-2 border-primary text-primary rounded-2xl p-6 min-h-tap shadow hover:bg-gray-50 transition-colors"
          >
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            <span className="text-xl font-bold">{t('landing.nearMe')}</span>
          </Link>
          <Link
            to="/display/DEMO"
            className="flex flex-col items-center gap-3 bg-white border-2 border-accent text-primary rounded-2xl p-6 min-h-tap shadow hover:bg-gray-50 transition-colors"
          >
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span className="text-xl font-bold">{t('landing.openDisplay')}</span>
          </Link>
        </div>

        <div className="mt-8 rounded-xl bg-blue-50 border-l-4 border-blue-500 p-4" role="note">
          <p className="font-semibold text-gray-800">{t('landing.noPhone')}</p>
        </div>
        <p className="text-center mt-3 text-sm text-gray-600">{t('landing.demo')}</p>
      </main>

      <footer className="bg-primary-dark text-white text-center py-3 text-sm">
        SwasthQueue · Inclusive Healthcare Queue Management
      </footer>
    </div>
  );
}
