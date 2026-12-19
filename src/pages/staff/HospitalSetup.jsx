import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { get, ref, runTransaction, update, serverTimestamp } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import MapPicker from '../../components/MapPicker.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { candidateHospitalId } from '../../lib/usid.js';
import { nominatimSearch } from '../../lib/geo.js';

const TYPES = [
  'Government Hospital', 'Private Hospital', 'Clinic', 'Primary Health Centre',
  'Nursing Home', 'Dispensary', 'Dental/Eye/Specialty Clinic', 'Diagnostic Centre',
];

// Hospital setup (step 2 for staff): details + map picker -> generate Hospital ID.
export default function HospitalSetup() {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', type: TYPES[0], address: '', phone: '', description: '',
    start: '09:00', end: '17:00', slotMinutes: 30, slotCapacity: 10, bookingDaysAhead: 7,
    lat: null, lng: null,
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [searching, setSearching] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));
  const setNum = (k) => (e) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }));

  const doSearch = async (e) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    setSearching(true);
    try {
      const results = await nominatimSearch(searchQ.trim());
      if (results[0]) setForm((f) => ({ ...f, lat: results[0].lat, lng: results[0].lng }));
    } catch { /* rate-limited or offline; user can tap the map */ }
    setSearching(false);
  };

  const save = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = t('common.required');
    if (!form.address.trim()) errs.address = t('common.required');
    if (form.lat == null || form.lng == null) errs.map = 'Pick the location on the map';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      // Unique human-friendly hospital ID via transaction on the key.
      let hospitalId = null;
      for (let attempt = 0; attempt < 10 && !hospitalId; attempt++) {
        const cand = candidateHospitalId();
        const exists = await get(ref(db, `hospitals/${cand}`));
        if (exists.exists()) continue;
        const tx = await runTransaction(ref(db, `hospitalIdExists/${cand}`), () => true);
        const re = await get(ref(db, `hospitals/${cand}`));
        if (tx.committed && !re.exists()) hospitalId = cand;
      }
      if (!hospitalId) throw new Error('id generation failed');

      const hospital = {
        name: form.name.trim(),
        type: form.type,
        address: form.address.trim(),
        description: form.description.trim(),
        phone: form.phone.trim(),
        lat: form.lat,
        lng: form.lng,
        workingHours: { start: form.start, end: form.end },
        slotMinutes: form.slotMinutes,
        slotCapacity: form.slotCapacity,
        bookingDaysAhead: form.bookingDaysAhead,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      };
      await update(ref(db), {
        [`/hospitals/${hospitalId}`]: hospital,
        [`/hospitalIdExists/${hospitalId}`]: true,
        [`/users/${user.uid}/hospitalId`]: hospitalId,
      });
      setDone({ hospitalId, name: hospital.name });
    } catch (err) {
      setErrors((er) => ({ ...er, form: t('common.error') + (err.message || '') }));
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';
  const Err = ({ k }) => (errors[k] ? <p className="text-red-700 text-sm font-semibold mt-1" role="alert">{errors[k]}</p> : null);

  if (done) {
    return (
      <Layout surface="staff" title={t('staff.hospitalSetup')}>
        <div className="bg-white rounded-2xl border-2 border-primary p-8 text-center">
          <p className="text-6xl" aria-hidden="true">🎉</p>
          <h2 className="text-2xl font-bold text-primary mt-2">{t('staff.setupDone')}</h2>
          <p className="text-lg mt-1">{done.name}</p>
          <p className="mt-6 font-bold text-gray-700">{t('staff.hospitalId')}:</p>
          <p className="text-5xl font-black text-accent tracking-wide">{done.hospitalId}</p>
          <p className="mt-2 text-gray-700">{t('staff.patientsUseId')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <BigButton icon="🏠" onClick={() => navigate('/staff')}>{t('staff.home')}</BigButton>
            <BigButton icon="📺" variant="secondary" onClick={() => window.open(`/display/${done.hospitalId}`, '_blank')}>
              {t('staff.openDisplay')}
            </BigButton>
          </div>
        </div>
      </Layout>
    );
  }

  if (profile?.hospitalId) {
    return (
      <Layout surface="staff" title={t('staff.hospitalSetup')}>
        <div className="bg-white rounded-2xl border-2 border-gray-300 p-6">
          <p className="text-lg">✅ {t('staff.setupDone')} — <strong className="font-mono">{profile.hospitalId}</strong></p>
          <BigButton className="mt-4" icon="⚙️" onClick={() => navigate('/staff/hospital')}>{t('staff.hospitalSettings')}</BigButton>
        </div>
      </Layout>
    );
  }

  return (
    <Layout surface="staff" title={`🏥 ${t('staff.hospitalSetup')}`}>
      <div className="bg-white rounded-2xl shadow p-6 space-y-4 max-w-3xl">
        <div>
          <label htmlFor="h-name" className="font-semibold block mb-1">{t('staff.hospitalName')} *</label>
          <input id="h-name" className={inputCls} value={form.name} onChange={set('name')} required />
          <Err k="name" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="h-type" className="font-semibold block mb-1">{t('staff.hospitalType')} *</label>
            <select id="h-type" className={inputCls} value={form.type} onChange={set('type')}>
              {TYPES.map((ty) => <option key={ty}>{ty}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="h-phone" className="font-semibold block mb-1">{t('staff.phone')}</label>
            <input id="h-phone" type="tel" className={inputCls} value={form.phone} onChange={set('phone')} />
          </div>
        </div>
        <div>
          <label htmlFor="h-addr" className="font-semibold block mb-1">{t('staff.address')} *</label>
          <textarea id="h-addr" rows={2} className={inputCls} value={form.address} onChange={set('address')} required />
          <Err k="address" />
        </div>
        <div>
          <label htmlFor="h-desc" className="font-semibold block mb-1">{t('staff.description')}</label>
          <textarea id="h-desc" rows={2} className={inputCls} value={form.description} onChange={set('description')} />
        </div>

        <div>
          <p className="font-semibold mb-1">📍 {t('staff.mapHint')}</p>
          <MapPicker lat={form.lat} lng={form.lng} onPick={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))} />
          <form onSubmit={doSearch} className="flex gap-2 mt-2">
            <label htmlFor="h-search" className="sr-only">{t('staff.searchAddress')}</label>
            <input id="h-search" className={inputCls} value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder={t('staff.searchAddress')} />
            <button type="submit" disabled={searching} className="px-4 bg-primary text-white rounded-lg font-semibold min-h-tap">
              {searching ? '…' : '🔎'}
            </button>
          </form>
          <Err k="map" />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="h-start" className="font-semibold block mb-1">{t('staff.workingHours')} — start</label>
            <input id="h-start" type="time" className={inputCls} value={form.start} onChange={set('start')} />
          </div>
          <div>
            <label htmlFor="h-end" className="font-semibold block mb-1">{t('staff.workingHours')} — end</label>
            <input id="h-end" type="time" className={inputCls} value={form.end} onChange={set('end')} />
          </div>
          <div>
            <label htmlFor="h-slotmin" className="font-semibold block mb-1">{t('staff.slotMinutes')}</label>
            <input id="h-slotmin" type="number" min="5" max="120" step="5" className={inputCls} value={form.slotMinutes} onChange={setNum('slotMinutes')} />
          </div>
          <div>
            <label htmlFor="h-cap" className="font-semibold block mb-1">{t('staff.slotCapacity')}</label>
            <input id="h-cap" type="number" min="1" max="100" className={inputCls} value={form.slotCapacity} onChange={setNum('slotCapacity')} />
          </div>
          <div>
            <label htmlFor="h-days" className="font-semibold block mb-1">{t('staff.bookingDaysAhead')}</label>
            <input id="h-days" type="number" min="1" max="30" className={inputCls} value={form.bookingDaysAhead} onChange={setNum('bookingDaysAhead')} />
          </div>
        </div>

        {errors.form && <p className="text-red-700 font-semibold" role="alert">{errors.form}</p>}
        <BigButton icon="💾" onClick={save} disabled={busy}>{busy ? t('common.loading') : t('common.saveBtn')}</BigButton>
      </div>
    </Layout>
  );
}
