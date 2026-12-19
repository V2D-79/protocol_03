import { useState } from 'react';
import { update, serverTimestamp } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import MapPicker from '../../components/MapPicker.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';

const TYPES = [
  'Government Hospital', 'Private Hospital', 'Clinic', 'Primary Health Centre',
  'Nursing Home', 'Dispensary', 'Dental/Eye/Specialty Clinic', 'Diagnostic Centre',
];

// Edit hospital settings (name, hours, slots, map location).
export default function HospitalSettings() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const hospitalId = profile?.hospitalId;
  const { data: hospital, loading } = useRealtime(hospitalId ? `hospitals/${hospitalId}` : null);
  const [form, setForm] = useState(null);
  const [savedMsg, setSavedMsg] = useState(false);
  const [busy, setBusy] = useState(false);

  if (hospital && !form) {
    setForm({
      name: hospital.name || '', type: hospital.type || TYPES[0], address: hospital.address || '',
      phone: hospital.phone || '', description: hospital.description || '',
      start: hospital.workingHours?.start || '09:00', end: hospital.workingHours?.end || '17:00',
      slotMinutes: hospital.slotMinutes || 30, slotCapacity: hospital.slotCapacity || 10,
      bookingDaysAhead: hospital.bookingDaysAhead || 7,
      lat: hospital.lat, lng: hospital.lng,
    });
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));
  const setNum = (k) => (e) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }));

  const save = async () => {
    if (!form || !hospitalId) return;
    setBusy(true);
    try {
      await update(dbRef(db, `hospitals/${hospitalId}`), {
        name: form.name.trim(),
        type: form.type,
        address: form.address.trim(),
        phone: form.phone.trim(),
        description: form.description.trim(),
        lat: form.lat,
        lng: form.lng,
        workingHours: { start: form.start, end: form.end },
        slotMinutes: Number(form.slotMinutes),
        slotCapacity: Number(form.slotCapacity),
        bookingDaysAhead: Number(form.bookingDaysAhead),
        updatedAt: serverTimestamp(),
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2500);
    } catch { /* rules reject writes from non-owner staff */ }
    setBusy(false);
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';

  return (
    <Layout
      surface="staff"
      title={`⚙️ ${t('staff.hospitalSettings')}`}
      nav={[
        { to: '/staff', icon: '🏠', label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: '📅', label: t('staff.appointments') },
        { to: '/staff/new', icon: '➕', label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: '📣', label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: '🏥', label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: '👤', label: t('staff.staffProfile') },
      ]}
    >
      {!hospitalId ? (
        <p className="bg-white border-2 border-gray-300 rounded-xl p-4">🏥 {t('staff.noHospitalYet')}</p>
      ) : loading || !form ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <div className="bg-white rounded-2xl shadow p-6 space-y-4 max-w-3xl">
          <p className="font-mono font-bold text-accent text-lg">{hospitalId}</p>
          <div>
            <label htmlFor="hs-name" className="font-semibold block mb-1">{t('staff.hospitalName')}</label>
            <input id="hs-name" className={inputCls} value={form.name} onChange={set('name')} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="hs-type" className="font-semibold block mb-1">{t('staff.hospitalType')}</label>
              <select id="hs-type" className={inputCls} value={form.type} onChange={set('type')}>
                {TYPES.map((ty) => <option key={ty}>{ty}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="hs-phone" className="font-semibold block mb-1">{t('staff.phone')}</label>
              <input id="hs-phone" type="tel" className={inputCls} value={form.phone} onChange={set('phone')} />
            </div>
          </div>
          <div>
            <label htmlFor="hs-addr" className="font-semibold block mb-1">{t('staff.address')}</label>
            <textarea id="hs-addr" rows={2} className={inputCls} value={form.address} onChange={set('address')} />
          </div>
          <div>
            <label htmlFor="hs-desc" className="font-semibold block mb-1">{t('staff.description')}</label>
            <textarea id="hs-desc" rows={2} className={inputCls} value={form.description} onChange={set('description')} />
          </div>
          <MapPicker lat={form.lat} lng={form.lng} onPick={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))} />
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="hs-start" className="font-semibold block mb-1">{t('staff.workingHours')} — start</label>
              <input id="hs-start" type="time" className={inputCls} value={form.start} onChange={set('start')} />
            </div>
            <div>
              <label htmlFor="hs-end" className="font-semibold block mb-1">{t('staff.workingHours')} — end</label>
              <input id="hs-end" type="time" className={inputCls} value={form.end} onChange={set('end')} />
            </div>
            <div>
              <label htmlFor="hs-slotmin" className="font-semibold block mb-1">{t('staff.slotMinutes')}</label>
              <input id="hs-slotmin" type="number" min="5" max="120" step="5" className={inputCls} value={form.slotMinutes} onChange={setNum('slotMinutes')} />
            </div>
            <div>
              <label htmlFor="hs-cap" className="font-semibold block mb-1">{t('staff.slotCapacity')}</label>
              <input id="hs-cap" type="number" min="1" max="100" className={inputCls} value={form.slotCapacity} onChange={setNum('slotCapacity')} />
            </div>
            <div>
              <label htmlFor="hs-days" className="font-semibold block mb-1">{t('staff.bookingDaysAhead')}</label>
              <input id="hs-days" type="number" min="1" max="30" className={inputCls} value={form.bookingDaysAhead} onChange={setNum('bookingDaysAhead')} />
            </div>
          </div>
          {savedMsg && <p className="text-green-800 font-bold" role="status">✅ {t('common.saved')}</p>}
          <BigButton icon="💾" onClick={save} disabled={busy}>{busy ? t('common.loading') : t('common.saveBtn')}</BigButton>
        </div>
      )}
    </Layout>
  );
}
