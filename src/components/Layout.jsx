import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase.js';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';

// Layout for patient and staff surfaces: header with logo + language + a11y,
// optional nav chips, back button, and a footer note.
export default function Layout({ children, title, nav, surface = 'patient' }) {
  const { t, lang, setLang, textSize, setTextSize, contrast, setContrast } = useI18n();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="bg-primary text-white shadow-md no-print">
        {/* Top bar: Brand, Profile, Controls */}
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            {/* Brand */}
            <Link 
              to={surface === 'staff' ? '/staff' : '/app'} 
              className="flex items-center gap-2 text-white hover:text-accent-light transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary rounded"
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <span className="font-bold text-xl">{t('appName')}</span>
            </Link>

            {/* Mobile menu toggle */}
            {nav && nav.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded hover:bg-primary-light focus:outline-none focus:ring-2 focus:ring-accent"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? t('common.close') : 'Menu'}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            )}

            {/* Desktop controls */}
            <div className="hidden lg:flex items-center gap-3 ml-auto">
              {profile && (
                <span className="text-sm bg-primary-light px-3 py-1.5 rounded-full flex items-center gap-2" role="status">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="font-semibold">{profile.name}</span>
                  {profile.role === 'staff' && profile.hospitalId && <span className="opacity-80">· {profile.hospitalId}</span>}
                </span>
              )}
              
              <label className="sr-only" htmlFor="lang-select">{t('common.language')}</label>
              <select
                id="lang-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-white text-gray-900 rounded px-3 py-2 min-h-tap text-sm font-medium border-2 border-transparent focus:border-accent focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="mr">मराठी</option>
              </select>

              <div className="flex rounded overflow-hidden border-2 border-primary-light" role="group" aria-label={t('common.textSize')}>
                {['base', 'lg', 'xl'].map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTextSize(s)}
                    aria-pressed={textSize === s}
                    className={`px-3 py-2 min-h-tap text-sm font-semibold transition-colors ${
                      textSize === s ? 'bg-accent text-white' : 'bg-white text-gray-900 hover:bg-gray-100'
                    }`}
                    title={`Text size: ${['Normal', 'Large', 'Extra Large'][i]}`}
                  >
                    {['A', 'A+', 'A++'][i]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setContrast(contrast === 'high' ? 'normal' : 'high')}
                aria-pressed={contrast === 'high'}
                className={`px-3 py-2 min-h-tap text-sm font-semibold rounded transition-colors border-2 ${
                  contrast === 'high' 
                    ? 'bg-accent text-white border-accent' 
                    : 'bg-white text-gray-900 border-transparent hover:bg-gray-100'
                }`}
                title={t('common.highContrast')}
              >
                <span aria-hidden="true">◐</span>
                <span className="ml-1 hidden xl:inline">{t('common.highContrast')}</span>
              </button>

              {user && (
                <button 
                  type="button" 
                  onClick={handleLogout} 
                  className="px-4 py-2 min-h-tap text-sm font-semibold bg-accent hover:bg-accent-light text-white rounded transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary"
                >
                  {t('common.logout')}
                </button>
              )}
            </div>
          </div>

          {/* Mobile controls - shown when menu closed */}
          {!mobileMenuOpen && (
            <div className="lg:hidden mt-3 flex flex-wrap items-center gap-2">
              {profile && (
                <span className="text-xs bg-primary-light px-2 py-1 rounded-full flex items-center gap-1.5" role="status">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="font-semibold">{profile.name.split(' ')[0]}</span>
                  {profile.role === 'staff' && profile.hospitalId && <span>· {profile.hospitalId}</span>}
                </span>
              )}
              
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-white text-gray-900 rounded px-2 py-1.5 text-xs font-medium"
                aria-label={t('common.language')}
              >
                <option value="en">EN</option>
                <option value="hi">हिं</option>
                <option value="mr">मरा</option>
              </select>

              <div className="flex rounded overflow-hidden" role="group" aria-label={t('common.textSize')}>
                {['base', 'lg', 'xl'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTextSize(s)}
                    aria-pressed={textSize === s}
                    className={`px-2 py-1.5 text-xs font-semibold ${
                      textSize === s ? 'bg-accent text-white' : 'bg-white text-gray-900'
                    }`}
                  >
                    {s === 'base' ? 'A' : s === 'lg' ? 'A+' : 'A++'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setContrast(contrast === 'high' ? 'normal' : 'high')}
                aria-pressed={contrast === 'high'}
                className={`px-2 py-1.5 text-xs font-semibold rounded ${
                  contrast === 'high' ? 'bg-accent text-white' : 'bg-white text-gray-900'
                }`}
                title={t('common.highContrast')}
              >
                <span aria-hidden="true">◐</span>
              </button>

              {user && (
                <button 
                  type="button" 
                  onClick={handleLogout} 
                  className="ml-auto px-3 py-1.5 text-xs font-semibold bg-accent text-white rounded"
                >
                  {t('common.logout')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Navigation - Desktop */}
        {nav && nav.length > 0 && (
          <nav aria-label={surface === 'staff' ? 'Staff navigation' : 'Patient navigation'} className="hidden lg:block border-t border-primary-light">
            <div className="max-w-7xl mx-auto px-4">
              <ul className="flex gap-1 py-2">
                {nav.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex items-center gap-2 px-4 py-2.5 min-h-tap rounded-lg whitespace-nowrap text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary ${
                          isActive 
                            ? 'bg-accent text-white shadow-md' 
                            : 'text-white hover:bg-primary-light hover:text-accent-light'
                        }`
                      }
                    >
                      {item.icon && (
                        <span aria-hidden="true" className="flex-shrink-0">
                          {typeof item.icon === 'string' ? item.icon : item.icon}
                        </span>
                      )}
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}

        {/* Navigation - Mobile (dropdown) */}
        {nav && nav.length > 0 && mobileMenuOpen && (
          <nav aria-label={surface === 'staff' ? 'Staff navigation' : 'Patient navigation'} className="lg:hidden border-t border-primary-light bg-primary-dark">
            <ul className="max-w-7xl mx-auto px-4 py-3 space-y-1">
              {nav.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 min-h-tap rounded-lg text-base font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-accent ${
                        isActive 
                          ? 'bg-accent text-white' 
                          : 'text-white hover:bg-primary-light'
                      }`
                    }
                  >
                    {item.icon && (
                      <span aria-hidden="true" className="flex-shrink-0">
                        {typeof item.icon === 'string' ? item.icon : item.icon}
                      </span>
                    )}
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {title && (
          <div className="flex items-center gap-3 mb-5">
            <BackButton />
            <h1 className="text-3xl font-bold text-primary">{title}</h1>
          </div>
        )}
        {children}
      </main>

      <footer className="bg-primary-dark text-white py-4 no-print mt-auto">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <span className="font-semibold">{t('appName')}</span>
              <span className="hidden sm:inline opacity-75">· {t('tagline')}</span>
            </div>
            <div className="text-center sm:text-right text-xs opacity-90 space-y-1">
              <p>{t('landing.demo')}</p>
              <p>{t('landing.noPhone')}</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function BackButton({ to = -1, label }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => (typeof to === 'number' ? navigate(to) : navigate(to))}
      className="px-3 py-2 min-h-tap rounded bg-gray-200 text-gray-900 font-semibold"
      aria-label={label || t('common.back')}
    >
      <span aria-hidden="true">←</span> {label || t('common.back')}
    </button>
  );
}
