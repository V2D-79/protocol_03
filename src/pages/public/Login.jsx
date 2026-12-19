import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../firebase.js';
import { toAuthEmail, isMobileLogin } from '../../lib/usid.js';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

// Login with Email OR 10-digit Mobile (pseudo-email, no SMS cost).
export default function Login() {
  const { t } = useI18n();
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // After login, redirect staff -> /staff, patients -> /app.
  if (!loading && user && profile) {
    const dest = location.state?.from?.pathname || (profile.role === 'staff' ? '/staff' : '/app');
    return <Navigate to={dest} replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const email = toAuthEmail(loginId);
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged drives the redirect via the guard above.
    } catch (err) {
      setError(t('auth.loginFailed'));
    } finally {
      setBusy(false);
    }
  };

  const err = (msg) => <p className="text-red-700 text-sm font-semibold mt-1" role="alert">{msg}</p>;
  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="text-white font-bold flex items-center gap-2"><span aria-hidden="true">🏥</span> {t('appName')}</Link>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl shadow p-6">
          <h1 className="text-2xl font-bold text-primary text-center">{t('auth.loginTitle')}</h1>
          <p className="text-center text-gray-700 mt-1">{t('auth.loginSub')}</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-id" className="font-semibold block mb-1">{t('auth.loginId')}</label>
              <input
                id="login-id" type="text" inputMode={isMobileLogin(loginId) ? 'numeric' : 'email'}
                value={loginId} onChange={(e) => setLoginId(e.target.value)}
                className={inputCls} autoComplete="username" required
              />
            </div>
            <div>
              <label htmlFor="login-pw" className="font-semibold block mb-1">{t('common.password')}</label>
              <input
                id="login-pw" type="password" value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls} autoComplete="current-password" required
              />
            </div>
            {error && err(error)}
            <button
              type="submit" disabled={busy}
              className="w-full bg-primary text-white font-bold text-lg rounded-xl px-6 py-4 min-h-tap disabled:opacity-50"
            >
              {busy ? t('common.loading') : `🔓 ${t('common.login')}`}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center">
            <p><Link to="/register/patient" className="text-primary font-bold underline">🧑 {t('auth.noAccount')}</Link></p>
            <p><Link to="/register/staff" className="text-primary font-bold underline">👨‍💼 {t('auth.staffSignup')}</Link></p>
            <p className="text-sm text-gray-600">{t('auth.forgot')}</p>
            <p className="text-sm text-gray-500">{t('auth.demoCode')}</p>
          </div>
        </div>
      </main>
    </div>
  );
}
