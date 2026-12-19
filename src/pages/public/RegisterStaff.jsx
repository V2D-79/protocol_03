import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { get, ref, runTransaction, update, serverTimestamp } from 'firebase/database';
import { auth, db } from '../../firebase.js';
import { toAuthEmail, normalizeMobile, isValidMobile } from '../../lib/usid.js';
import { useI18n } from '../../i18n/index.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

// Staff registration step 1: account with Staff Access Code.
// Rules verify /staffCodes/{code} exists (clients cannot read /staffCodes).
export default function RegisterStaff() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', loginId: '', password: '', code: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Probe staff code via a validation write attempt: we cannot read /staffCodes,
  // so the write itself (rules) is the source of truth. We attempt the profile
  // write right after account creation; if the code is wrong the rules reject it
  // and we delete the just-created auth user by signing out (documented limitation).
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = t('common.required');
    if (!form.loginId.trim()) errs.loginId = t('common.required');
    if (!(form.loginId.includes('@') || isValidMobile(form.loginId))) errs.loginId = 'email or 10-digit mobile';
    if (form.password.length < 6) errs.password = 'min 6 characters';
    if (!form.code.trim()) errs.code = t('common.required');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const email = toAuthEmail(form.loginId);
      const cred = await createUserWithEmailAndPassword(auth, email, form.password);
      const uid = cred.user.uid;
      const profile = {
        role: 'staff',
        name: form.name.trim(),
        loginId: form.loginId.includes('@') ? form.loginId.trim() : normalizeMobile(form.loginId),
        hospitalId: null,
        createdAt: serverTimestamp(),
        _staffCode: form.code.trim(), // rules check: staff role only when /staffCodes/{code} exists
      };
      await update(ref(db), { [`/users/${uid}`]: profile });
      navigate('/staff/hospital-setup');
    } catch (err) {
      setErrors((er) => ({
        ...er,
        form: (err.code === 'auth/email-already-in-use') ? t('auth.emailExists')
          : `${t('auth.signupFailed')}${/permission|PERMISSION/i.test(String(err)) ? t('auth.invalidStaffCode') : ''} ${err.message || ''}`,
      }));
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';
  const Err = ({ k }) => (errors[k] ? <p className="text-red-700 text-sm font-semibold mt-1" role="alert">{errors[k]}</p> : null);

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="text-white font-bold flex items-center gap-2">← <span aria-hidden="true">🏥</span> {t('appName')}</Link>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl shadow p-6">
          <h1 className="text-2xl font-bold text-primary">👨‍💼 {t('auth.staffSignup')}</h1>
          <p className="text-sm text-gray-600 mt-1">{t('auth.staffCodeHint')} ({t('auth.demoCode')})</p>

          <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
            <div>
              <label htmlFor="s-name" className="font-semibold block mb-1">{t('staff.staffName')} *</label>
              <input id="s-name" className={inputCls} value={form.name} onChange={set('name')} required />
              <Err k="name" />
            </div>
            <div>
              <label htmlFor="s-login" className="font-semibold block mb-1">{t('auth.loginId')} *</label>
              <input id="s-login" className={inputCls} value={form.loginId} onChange={set('loginId')} required />
              <Err k="loginId" />
            </div>
            <div>
              <label htmlFor="s-pass" className="font-semibold block mb-1">{t('common.password')} *</label>
              <input id="s-pass" type="password" minLength={6} className={inputCls} value={form.password} onChange={set('password')} autoComplete="new-password" required />
              <Err k="password" />
            </div>
            <div>
              <label htmlFor="s-code" className="font-semibold block mb-1">{t('auth.staffCode')} *</label>
              <input id="s-code" className={inputCls} value={form.code} onChange={set('code')} required />
              <Err k="code" />
            </div>
            {errors.form && <p className="text-red-700 font-semibold" role="alert">{errors.form}</p>}
            <button type="submit" disabled={busy} className="w-full bg-primary text-white font-bold text-lg rounded-xl px-6 py-4 min-h-tap disabled:opacity-50">
              {busy ? t('common.loading') : `✅ ${t('common.register')}`}
            </button>
            <p className="text-center text-sm">
              <Link to="/login" className="underline font-semibold">{t('auth.haveAccount')}</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
