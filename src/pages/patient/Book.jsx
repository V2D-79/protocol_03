import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { get, ref, serverTimestamp, update } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import TokenPrintView from '../../components/TokenPrintView.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr, addDays, hhmmToMinutes, minutesToHHMM, istMinutesNow, formatNiceDate } from '../../lib/dates.js';
import { bookAppointment, slotIdOf, peopleAhead } from '../../lib/queue.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';
import { downloadTokenPdf } from '../../lib/pdf.js';
import { normalizeMobile } from '../../lib/usid.js';

// Book Appointment: hospital pre-selected via ?hospitalId=..., otherwise an
// autocomplete over all hospitals. Date picker, slot picker with seats left,
// pre-filled patient details ("booking for someone else" switch), atomic booking.
export default function Book() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, profile } = useAuth();
  const { data: hospitalsRaw } = useRealtime('hospitals');
  const [hospitalId, setHospitalId] = useState(params.get('hospitalId') || '');
  const [query, setQuery] = useState('');
  const [showSuggest, setShowSuggest] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [slot, setSlot] = useState('');
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  const patient = useRealtime(profile?.usid ? `patients/${profile.usid}` : null).data;

  useEffect(() => {
    if (patient && !forSomeoneElse) {
      setName(patient.name || '');
      setPhone(patient.phone || '');
      setProblem(patient.problem || '');
    }
  }, [patient, forSomeoneElse]);

  const hospital = useMemo(() => (hospitalId && hospitalsRaw ? hospitalsRaw[hospitalId] : null), [hospitalId, hospitalsRaw]);
  const slotCounts = useRealtime(hospitalId ? `slotCounts/${hospitalId}/${date}` : null).data || {};
  const queue = useRealtime(hospitalId ? `publicQueue/${hospitalId}/${date}` : null).data;

  const suggestions = useMemo(() => {
    if (!hospitalsRaw || !query.trim()) return [];
    const q = query.trim().toLowerCase();
    return Object.entries(hospitalsRaw)
      .filter(([id, h]) => h.name.toLowerCase().includes(q) || id.toLowerCase().includes(q) || (h.address || '').toLowerCase().includes(q))
      .slice(0, 6)
      .map(([id, h]) => ({ id, ...h }));
  }, [hospitalsRaw, query]);

  const dateOptions = useMemo(() => {
    const n = hospital?.bookingDaysAhead || 7;
    return Array.from({ length: n }, (_, i) => addDays(todayStr(), i));
  }, [hospital]);

  const slots = useMemo(() => {
    if (!hospital) return [];
    const start = hhmmToMinutes(hospital.workingHours?.start || '09:00');
    const end = hhmmToMinutes(hospital.workingHours?.end || '17:00');
    const step = hospital.slotMinutes || 30;
    const out = [];
    for (let m = start; m + step <= end; m += step) out.push(minutesToHHMM(m));
    return out;
  }, [hospital]);

  const confirm = async () => {
    if (!hospital || !hospitalId) { setError(t('patient.noHospital')); return; }
    if (!slot) { setError(t('patient.pickSlot')); return; }
    setError(''); setBusy(true);
    try {
      const slotEnd = minutesToHHMM(hhmmToMinutes(slot) + (hospital.slotMinutes || 30));
      const result = await bookAppointment({
        hospital, hospitalId, date,
        slotStart: slotIdOf(slot), slotEnd,
        source: 'online', uid: user.uid, usid: profile?.usid || null,
        patientName: name.trim(), patientPhone: normalizeMobile(phone),
        problem: problem.trim(), createdBy: 'self',
      });
      const tokens = queue?.tokens || {};
      const waiting = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'waiting');
      const called = Object.keys(tokens).some((n) => tokens[n].status === 'called');
      const ahead = peopleAhead(result.tokenNo, waiting, called);
      const waitMin = waitMinutesLabel(ahead * (queue?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC));
      setSuccess({ ...result, ahead, waitMin });
    } catch (e) {
      setError(e.code === 'slot-full' ? t('patient.slotJustFull') : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = () => {
    if (!success) return;
    downloadTokenPdf({
      hospitalName: success.appointment.hospitalName,
      hospitalAddress: success.appointment.hospitalAddress,
      patientName: success.appointment.patientName,
      patientPhone: success.appointment.patientPhone,
      tokenNo: success.tokenNo,
      date: success.appointment.date,
      slot: success.appointment.slotStart ? `${success.appointment.slotStart.slice(0, 2)}:${success.appointment.slotStart.slice(2, 4)}` : 'Walk-in',
      appointmentId: success.appointmentId,
    });
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';

  if (success) {
    return (
      <Layout surface="patient" title={`🎉 ${t('patient.tokenBooked')}`}>
        <div className="max-w-lg mx-auto text-center space-y-4">
          <p className="text-6xl" aria-hidden="true">🎫</p>
          <p className="text-7xl font-black text-primary">{success.tokenNo}</p>
          <p className="text-lg">{success.appointment.hospitalName}</p>
          <p className="text-lg">{formatNiceDate(date)} · {slot}</p>
          <p className="text-lg" role="status">👥 {t('patient.peopleAhead')}: {success.ahead} · 🕒 {success.waitMin === 0 ? t('common.yourTurn') : t('patient.aboutMin', { min: success.waitMin })}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <BigButton icon="⬇️" onClick={downloadPdf}>{t('patient.downloadToken')}</BigButton>
            <BigButton variant="secondary" icon="🎫" onClick={() => navigate('/app/appointments')}>{t('patient.viewToken')}</BigButton>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      surface="patient"
      title={`📅 ${t('patient.bookTitle')}`}
      nav={[
        { to: '/app', icon: '🏠', label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: '🗺️', label: t('patient.nearMe') },
        { to: '/app/book', icon: '📅', label: t('patient.book') },
        { to: '/app/appointments', icon: '🎫', label: t('patient.myAppointments') },
        { to: '/app/profile', icon: '👤', label: t('patient.profileTitle') },
      ]}
    >
      <div className="space-y-5 max-w-2xl">
        {/* Hospital selection */}
        {hospital ? (
          <div className="bg-white border-2 border-green-600 rounded-2xl p-4">
            <p className="font-bold text-lg text-primary">🏥 {hospital.name}</p>
            <p className="text-sm text-gray-700">{hospital.address}</p>
            <p className="font-mono text-sm mt-1 text-accent font-bold">{t('patient.hospitalId')}: {hospitalId}</p>
            <p className="text-sm">🕘 {t('patient.workingHours')}: {hospital.workingHours?.start}–{hospital.workingHours?.end}</p>
            <button type="button" onClick={() => { setHospitalId(''); setQuery(''); }} className="mt-2 text-sm underline font-semibold">
              ✏️ Change hospital
            </button>
          </div>
        ) : (
          <div className="relative">
            <label htmlFor="bk-hospital" className="font-semibold block mb-1">{t('patient.enterHospital')}</label>
            <input
              id="bk-hospital"
              className={inputCls}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShowSuggest(true); }}
              onFocus={() => setShowSuggest(true)}
              autoComplete="off"
            />
            {showSuggest && suggestions.length > 0 && (
              <ul className="absolute z-20 w-full bg-white border-2 border-primary rounded-b-2xl shadow-lg" role="listbox">
                {suggestions.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      className="w-full text-left px-4 py-3 min-h-tap hover:bg-cream"
                      onClick={() => { setHospitalId(h.id); setShowSuggest(false); }}
                    >
                      🏥 {h.name} <span className="font-mono text-sm text-accent">{h.id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!query && <p className="text-sm text-gray-500 mt-1">Tip: find hospitals on the 🗺️ Near Me page.</p>}
          </div>
        )}

        {/* Date + slot */}
        {hospital && (
          <>
            <div>
              <label htmlFor="bk-date" className="font-semibold block mb-1">{t('patient.pickDate')}</label>
              <select id="bk-date" className={inputCls} value={date} onChange={(e) => { setDate(e.target.value); setSlot(''); }}>
                {dateOptions.map((d) => <option key={d} value={d}>{d === todayStr() ? `${formatNiceDate(d)} (${t('common.today')})` : formatNiceDate(d)}</option>)}
              </select>
            </div>

            <fieldset>
              <legend className="font-semibold mb-2">{t('patient.pickSlot')}</legend>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {slots.map((s) => {
                  const id = slotIdOf(s);
                  const count = slotCounts[id] || 0;
                  const cap = hospital.slotCapacity || 10;
                  const left = cap - count;
                  const past = date === todayStr() && hhmmToMinutes(s) <= istMinutesNow();
                  const full = left <= 0;
                  const disabled = past || full;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSlot(s)}
                      aria-pressed={slot === s}
                      className={`px-2 py-3 min-h-tap rounded-xl border-2 font-bold text-sm ${slot === s ? 'bg-primary text-white border-primary' : 'bg-white border-gray-300'} ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      <span className="block">{past ? '⌛' : ''} {s}</span>
                      <span className="block text-xs">{full ? t('common.full') : `${left} ${t('common.seatsLeft')}`}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </>
        )}

        {/* Patient details */}
        <fieldset className="border-2 border-gray-200 rounded-2xl p-4">
          <legend className="font-bold px-2">{t('patient.yourDetails')}</legend>
          <label className="flex items-center gap-2 font-semibold mb-3">
            <input type="checkbox" className="w-6 h-6" checked={forSomeoneElse} onChange={(e) => setForSomeoneElse(e.target.checked)} />
            👨‍👩‍👦 {t('patient.bookingFor')}
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bk-name" className="font-semibold block mb-1 text-sm">{t('common.name')}</label>
              <input id="bk-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} disabled={!forSomeoneElse && !!patient} />
            </div>
            <div>
              <label htmlFor="bk-phone" className="font-semibold block mb-1 text-sm">{t('common.mobile')}</label>
              <input id="bk-phone" type="tel" inputMode="numeric" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!forSomeoneElse && !!patient} />
            </div>
          </div>
          <div className="mt-3">
            <label htmlFor="bk-problem" className="font-semibold block mb-1 text-sm">{t('common.problem')} ({t('common.problemOptional')})</label>
            <textarea id="bk-problem" rows={2} className={inputCls} value={problem} onChange={(e) => setProblem(e.target.value)} />
          </div>
        </fieldset>

        {error && <p className="text-red-700 font-semibold" role="alert">⚠️ {error}</p>}
        <BigButton icon="✅" onClick={confirm} disabled={!hospital || !slot || busy || !name.trim()} className="w-full sm:w-auto">
          {busy ? t('common.loading') : t('patient.confirmBooking')}
        </BigButton>
      </div>
    </Layout>
  );
}
