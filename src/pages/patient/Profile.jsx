import { useState } from 'react';
import { Link } from 'react-router-dom';
import { update, serverTimestamp } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { compressImageToDataUrl } from '../../lib/images.js';
import { normalizeMobile, isValidMobile } from '../../lib/usid.js';

// Patient profile: view/edit all registration fields. USID read-only.
export default function Profile() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const usid = profile?.usid;
  const { data: patient } = useRealtime(usid ? `patients/${usid}` : null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [savedMsg, setSavedMsg] = useState(false);
  const [busy, setBusy] = useState(false);

  if (patient && !form) {
    setForm({
      name: patient.name || '', age: patient.age || '', gender: patient.gender || '',
      bloodGroup: patient.bloodGroup || 'Unknown', phone: patient.phone || '',
      address: patient.address || '', problem: patient.problem || '',
      r1name: patient.relatives?.r1?.name || '', r1phone: patient.relatives?.r1?.phone || '',
      r2name: patient.relatives?.r2?.name || '', r2phone: patient.relatives?.r2?.phone || '',
      photo: patient.photo || null,
    });
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));

  const onPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 20 * 1024);
    setForm((f) => ({ ...f, photo: dataUrl }));
  };

  const save = async () => {
    if (!usid || !form) return;
    const errs = {};
    if (!form.name.trim()) errs.name = t('common.required');
    const age = Number(form.age);
    if (!form.age || !Number.isInteger(age) || age < 0 || age > 120) errs.age = '0–120';
    if (!isValidMobile(form.phone)) errs.phone = '10-digit Indian mobile';
    if (!form.r1name.trim() || !isValidMobile(form.r1phone)) errs.r1 = t('common.required');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    await update(dbRef(db, `patients/${usid}`), {
      name: form.name.trim(),
      age: Number(form.age),
      gender: form.gender,
      bloodGroup: form.bloodGroup,
      phone: normalizeMobile(form.phone),
      address: form.address.trim(),
      problem: form.problem.trim(),
      relatives: {
        r1: { name: form.r1name.trim(), phone: normalizeMobile(form.r1phone) },
        ...(form.r2name.trim() ? { r2: { name: form.r2name.trim(), phone: normalizeMobile(form.r2phone) } } : {}),
      },
      photo: form.photo || null,
      updatedAt: serverTimestamp(),
    });
    await update(dbRef(db, `users/${profile.uid}`), { name: form.name.trim() });
    setBusy(false);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';
  const Err = ({ k }) => (errors[k] ? <p className="text-red-700 text-sm font-semibold mt-1" role="alert">{errors[k]}</p> : null);

  return (
    <Layout
      surface="patient"
      title={`👤 ${t('patient.profileTitle')}`}
      nav={[
        { to: '/app', icon: '🏠', label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: '🗺️', label: t('patient.nearMe') },
        { to: '/app/book', icon: '📅', label: t('patient.book') },
        { to: '/app/appointments', icon: '🎫', label: t('patient.myAppointments') },
        { to: '/app/profile', icon: '👤', label: t('patient.profileTitle') },
      ]}
    >
      <div className="bg-white rounded-2xl shadow p-6 max-w-2xl space-y-4">
        <p className="font-mono font-black text-2xl text-accent">🪪 {usid} <span className="text-sm text-gray-500 font-normal">({t('patient.usid')} — read-only)</span></p>

        {!patient || !form ? (
          <p role="status">{t('common.loading')}</p>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="pr-name" className="font-semibold block mb-1">{t('common.name')}</label>
                <input id="pr-name" className={inputCls} value={form.name} onChange={set('name')} />
                <Err k="name" />
              </div>
              <div>
                <label htmlFor="pr-age" className="font-semibold block mb-1">{t('common.age')}</label>
                <input id="pr-age" type="number" min="0" max="120" className={inputCls} value={form.age} onChange={set('age')} />
                <Err k="age" />
              </div>
              <div>
                <label htmlFor="pr-gender" className="font-semibold block mb-1">{t('common.gender')}</label>
                <select id="pr-gender" className={inputCls} value={form.gender} onChange={set('gender')}>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="pr-blood" className="font-semibold block mb-1">{t('common.bloodGroup')}</label>
                <select id="pr-blood" className={inputCls} value={form.bloodGroup} onChange={set('bloodGroup')}>
                  {['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Unknown'].map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pr-phone" className="font-semibold block mb-1">{t('common.mobile')}</label>
                <input id="pr-phone" type="tel" inputMode="numeric" className={inputCls} value={form.phone} onChange={set('phone')} />
                <Err k="phone" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pr-addr" className="font-semibold block mb-1">{t('common.address')}</label>
                <textarea id="pr-addr" rows={2} className={inputCls} value={form.address} onChange={set('address')} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pr-problem" className="font-semibold block mb-1">{t('common.problem')} ({t('common.problemOptional')})</label>
                <textarea id="pr-problem" rows={2} className={inputCls} value={form.problem} onChange={set('problem')} />
              </div>
            </div>

            <fieldset className="border-2 border-gray-200 rounded-xl p-3">
              <legend className="font-bold px-2">{t('common.relatives')}</legend>
              <div className="grid sm:grid-cols-2 gap-3">
                <input aria-label={t('common.relName')} placeholder={`${t('common.relName')} 1`} className={inputCls} value={form.r1name} onChange={set('r1name')} />
                <input aria-label={t('common.relPhone')} placeholder={`${t('common.relPhone')} 1`} type="tel" className={inputCls} value={form.r1phone} onChange={set('r1phone')} />
                <input aria-label={`${t('common.relName')} 2`} placeholder={`${t('common.relName')} 2`} className={inputCls} value={form.r2name} onChange={set('r2name')} />
                <input aria-label={`${t('common.relPhone')} 2`} placeholder={`${t('common.relPhone')} 2`} type="tel" className={inputCls} value={form.r2phone} onChange={set('r2phone')} />
              </div>
              <Err k="r1" />
            </fieldset>

            <div>
              <label htmlFor="pr-photo" className="font-semibold block mb-1">📷 Photo (≤ 20 KB)</label>
              <input id="pr-photo" type="file" accept="image/*" onChange={onPhoto} />
              {form.photo && <img src={form.photo} alt="" className="mt-2 w-16 h-16 rounded-full object-cover" />}
            </div>

            {savedMsg && <p className="text-green-800 font-bold" role="status">✅ {t('common.saved')}</p>}
            <div className="flex flex-wrap gap-3">
              <BigButton icon="💾" onClick={save} disabled={busy}>{busy ? t('common.loading') : t('common.saveBtn')}</BigButton>
              <Link to="/app/card" className="inline-flex items-center gap-2 font-bold rounded-xl px-5 py-4 min-h-tap bg-white border-2 border-primary text-primary shadow">
                🪪 {t('patient.downloadCard')}
              </Link>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
