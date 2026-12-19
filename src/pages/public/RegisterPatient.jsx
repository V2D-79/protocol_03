import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { ref, get, runTransaction, set, update, serverTimestamp } from 'firebase/database';
import { auth, db } from '../../firebase.js';
import { toAuthEmail, candidateUsid, normalizeUsid, isValidMobile, normalizeMobile } from '../../lib/usid.js';
import { useI18n } from '../../i18n/index.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';
import IdCard from '../../components/IdCard.jsx';
import { toPng, toPdf } from '../../lib/cardExport.js';

// Patient registration: account + USID + ID card success screen.
export default function RegisterPatient() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', age: '', gender: '', bloodGroup: '', address: '', mobile: '', whatsapp: '', sameAsPhone: true,
    password: '', 
    // Split medical notes
    allergies: '', medicines: '', conditions: '', medicalOther: '',
    r1name: '', r1phone: '', r2name: '', r2phone: '', photo: null,
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null); // { usid, patient }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));
  const setCheck = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.checked }));

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = t('common.required');
    const age = Number(form.age);
    if (!form.age || !Number.isInteger(age) || age < 0 || age > 120) errs.age = '0–120';
    if (!form.gender) errs.gender = t('common.required');
    if (!form.bloodGroup) errs.bloodGroup = t('common.required');
    if (!form.address.trim()) errs.address = t('common.required');
    if (!isValidMobile(form.mobile)) errs.mobile = '10-digit Indian mobile';
    if (!form.r1name.trim() || !isValidMobile(form.r1phone)) errs.r1 = t('common.required');
    if (form.r2name.trim() && !isValidMobile(form.r2phone)) errs.r2phone = '10-digit Indian mobile';
    if (form.password.length < 6) errs.password = 'min 6 characters';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const { compressImageToDataUrl } = await import('../../lib/images.js');
    try {
      const dataUrl = await compressImageToDataUrl(file, 20 * 1024);
      setForm((f) => ({ ...f, photo: dataUrl }));
    } catch { setErrors((er) => ({ ...er, photo: 'Could not read image' })); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const email = toAuthEmail(form.mobile);
      const cred = await createUserWithEmailAndPassword(auth, email, form.password);
      const uid = cred.user.uid;

      // Unique USID: transactional claim on /usidByUid + /patients/{usid}.
      let usid = null;
      for (let attempt = 0; attempt < 10 && !usid; attempt++) {
        const cand = candidateUsid();
        const taken = await get(ref(db, `patients/${cand}`));
        if (taken.exists()) continue;
        const tx = await runTransaction(ref(db, `usidByUid/${uid}`), () => cand);
        if (tx.committed) {
          usid = cand;
          // Ensure no other user claimed the same candidate usid text.
          const clash = await get(ref(db, `patients/${cand}`));
          if (clash.exists()) { usid = null; continue; }
        }
      }
      if (!usid) throw new Error('usid generation failed');

      // Combine medical notes for backward compatibility
      const problem = [form.allergies, form.medicines, form.conditions, form.medicalOther]
        .filter(x => x.trim())
        .join(' | ');

      const patient = {
        usid,
        uid,
        name: form.name.trim(),
        age: Number(form.age),
        gender: form.gender,
        bloodGroup: form.bloodGroup,
        phone: normalizeMobile(form.mobile),
        whatsapp: form.sameAsPhone ? normalizeMobile(form.mobile) : normalizeMobile(form.whatsapp),
        address: form.address.trim(),
        problem: problem, // Combined for backward compatibility
        medicalNotes: { // New structured format
          allergies: form.allergies.trim(),
          medicines: form.medicines.trim(),
          conditions: form.conditions.trim(),
          other: form.medicalOther.trim(),
        },
        relatives: {
          r1: { name: form.r1name.trim(), phone: normalizeMobile(form.r1phone) },
          ...(form.r2name.trim() ? { r2: { name: form.r2name.trim(), phone: normalizeMobile(form.r2phone) } } : {}),
        },
        photo: form.photo || null,
        createdBy: 'self',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const updates = {
        [`/patients/${usid}`]: patient,
        [`/usidByUid/${uid}`]: usid,
        [`/users/${uid}`]: {
          role: 'patient',
          name: form.name.trim(),
          loginId: normalizeMobile(form.mobile),
          usid,
          createdAt: serverTimestamp(),
        },
      };
      await update(ref(db), updates);
      setCreated({ usid, patient: { ...patient, uid } });
    } catch (err) {
      const msg = (err.code === 'auth/email-already-in-use')
        ? t('auth.emailExists')
        : t('auth.signupFailed') + (err.message || '');
      setErrors((er) => ({ ...er, form: msg }));
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';
  const Err = ({ k }) => (errors[k] ? <p className="text-red-700 text-sm font-semibold mt-1" role="alert">{errors[k]}</p> : null);

  if (created) {
    return (
      <div className="min-h-screen bg-cream flex flex-col">
        <header className="bg-primary text-white">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
            <span className="font-bold flex items-center gap-2"><span aria-hidden="true">🏥</span> {t('appName')}</span>
            <div className="ml-auto"><LanguageSwitcher /></div>
          </div>
        </header>
        <main className="flex-1 max-w-xl mx-auto px-4 py-8 text-center">
          <svg className="w-20 h-20 mx-auto text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h1 className="text-2xl font-bold text-primary mt-4">{t('patient.tokenBooked')}</h1>
          <p className="text-lg mt-1">{t('patient.idCard')}</p>
          <div className="flex flex-col items-center gap-3 mt-6">
            <IdCard patient={created.patient} side="front" langLabel={t('common.language')} />
            <IdCard patient={created.patient} side="back" langLabel={t('common.language')} />
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <button type="button" onClick={() => toPng(created.patient, 'front')} className="bg-primary text-white font-bold px-4 py-3 min-h-tap rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              {t('patient.downloadPng')}
            </button>
            <button type="button" onClick={() => toPdf(created.patient)} className="bg-primary text-white font-bold px-4 py-3 min-h-tap rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              {t('patient.downloadPdf')}
            </button>
            <button type="button" onClick={() => window.print()} className="bg-white border-2 border-primary text-primary font-bold px-4 py-3 min-h-tap rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              {t('common.print')}
            </button>
            <Link to="/app" className="bg-accent text-white font-bold px-4 py-3 min-h-tap rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              {t('patient.home')}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="text-white font-bold flex items-center gap-2">
            ← 
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            {t('appName')}
          </Link>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl shadow p-6">
          <h1 className="text-2xl font-bold text-primary">🧑 {t('auth.patientSignup')}</h1>
          <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
            <div>
              <label htmlFor="p-name" className="font-semibold block mb-1">{t('common.name')} *</label>
              <input id="p-name" className={inputCls} value={form.name} onChange={set('name')} required />
              <Err k="name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="p-age" className="font-semibold block mb-1">{t('common.age')} *</label>
                <input id="p-age" type="number" min="0" max="120" className={inputCls} value={form.age} onChange={set('age')} required />
                <Err k="age" />
              </div>
              <div>
                <label htmlFor="p-gender" className="font-semibold block mb-1">{t('common.gender')} *</label>
                <select id="p-gender" className={inputCls} value={form.gender} onChange={set('gender')} required>
                  <option value="">--</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
                <Err k="gender" />
              </div>
            </div>
            <div>
              <label htmlFor="p-blood" className="font-semibold block mb-1">{t('common.bloodGroup')} *</label>
              <select id="p-blood" className={inputCls} value={form.bloodGroup} onChange={set('bloodGroup')} required>
                <option value="">--</option>
                {['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Unknown'].map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              <Err k="bloodGroup" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="p-mobile" className="font-semibold block mb-1">{t('common.mobile')} *</label>
                <input id="p-mobile" type="tel" inputMode="numeric" maxLength={12} className={inputCls} value={form.mobile} onChange={set('mobile')} required />
                <Err k="mobile" />
              </div>
              <div>
                <label htmlFor="p-whatsapp" className="font-semibold block mb-1">WhatsApp</label>
                <input 
                  id="p-whatsapp" 
                  type="tel" 
                  inputMode="numeric" 
                  maxLength={12} 
                  className={inputCls} 
                  value={form.sameAsPhone ? form.mobile : form.whatsapp} 
                  onChange={set('whatsapp')}
                  disabled={form.sameAsPhone}
                />
                <label className="flex items-center gap-2 mt-1 text-sm">
                  <input 
                    type="checkbox" 
                    checked={form.sameAsPhone} 
                    onChange={setCheck('sameAsPhone')}
                    className="w-4 h-4"
                  />
                  <span>Same as phone</span>
                </label>
              </div>
            </div>
            <div>
              <label htmlFor="p-addr" className="font-semibold block mb-1">{t('common.address')} *</label>
              <textarea id="p-addr" rows={2} className={inputCls} value={form.address} onChange={set('address')} required />
              <Err k="address" />
            </div>
            <fieldset className="border-2 border-gray-200 rounded-xl p-3">
              <legend className="font-bold px-2">🏥 Medical Information <span className="text-gray-500 text-sm">(all optional)</span></legend>
              <div className="space-y-3">
                <div>
                  <label htmlFor="p-allergies" className="font-semibold block mb-1 text-sm">Allergies</label>
                  <textarea id="p-allergies" rows={2} className={inputCls} value={form.allergies} onChange={set('allergies')} placeholder="e.g., Penicillin, Peanuts..." />
                </div>
                <div>
                  <label htmlFor="p-medicines" className="font-semibold block mb-1 text-sm">Current Medicines</label>
                  <textarea id="p-medicines" rows={2} className={inputCls} value={form.medicines} onChange={set('medicines')} placeholder="e.g., Aspirin 100mg daily..." />
                </div>
                <div>
                  <label htmlFor="p-conditions" className="font-semibold block mb-1 text-sm">Previous Conditions</label>
                  <textarea id="p-conditions" rows={2} className={inputCls} value={form.conditions} onChange={set('conditions')} placeholder="e.g., Diabetes, Hypertension..." />
                </div>
                <div>
                  <label htmlFor="p-other" className="font-semibold block mb-1 text-sm">Other Important Info</label>
                  <textarea id="p-other" rows={2} className={inputCls} value={form.medicalOther} onChange={set('medicalOther')} placeholder="Any other medical information..." />
                </div>
              </div>
            </fieldset>

            <fieldset className="border-2 border-gray-200 rounded-xl p-3">
              <legend className="font-bold px-2">{t('common.relatives')}</legend>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="r1n" className="font-semibold block mb-1 text-sm">{t('common.relName')} 1 *</label>
                  <input id="r1n" className={inputCls} value={form.r1name} onChange={set('r1name')} />
                </div>
                <div>
                  <label htmlFor="r1p" className="font-semibold block mb-1 text-sm">{t('common.relPhone')} 1 *</label>
                  <input id="r1p" type="tel" inputMode="numeric" className={inputCls} value={form.r1phone} onChange={set('r1phone')} />
                </div>
                <div>
                  <label htmlFor="r2n" className="font-semibold block mb-1 text-sm">{t('common.relName')} 2</label>
                  <input id="r2n" className={inputCls} value={form.r2name} onChange={set('r2name')} />
                </div>
                <div>
                  <label htmlFor="r2p" className="font-semibold block mb-1 text-sm">{t('common.relPhone')} 2</label>
                  <input id="r2p" type="tel" inputMode="numeric" className={inputCls} value={form.r2phone} onChange={set('r2phone')} />
                </div>
              </div>
              <Err k="r1" /><Err k="r2phone" />
            </fieldset>

            <div>
              <label htmlFor="p-photo" className="font-semibold block mb-1">📷 Photo <span className="text-gray-500 text-sm">(optional, ≤ 20 KB, compressed automatically)</span></label>
              <input id="p-photo" type="file" accept="image/*" onChange={onPhoto} className={inputCls} />
              {form.photo && <img src={form.photo} alt="" className="mt-2 w-16 h-16 rounded-full object-cover" />}
            </div>

            <div>
              <label htmlFor="p-pass" className="font-semibold block mb-1">{t('common.password')} *</label>
              <input id="p-pass" type="password" minLength={6} className={inputCls} value={form.password} onChange={set('password')} autoComplete="new-password" required />
              <Err k="password" />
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
