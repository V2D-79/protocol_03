import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { update } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import { QRCodeSVG } from 'qrcode.react';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import Modal from '../../components/Modal.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr, addDays, hhmmToMinutes, minutesToHHMM, istMinutesNow, formatNiceDate } from '../../lib/dates.js';
import { bookAppointment, cancelAppointment, slotIdOf, peopleAhead, slotLabel } from '../../lib/queue.js';
import { downloadTokenPdf } from '../../lib/pdf.js';
import { normalizeMobile } from '../../lib/usid.js';

// Appointment detail: View (details + QR + PDF), Edit (contact/problem),
// Reschedule (new token, warns user), Delete (soft cancel with confirm).
export default function AppointmentDetail() {
  const { id } = useParams();
  const { t } = useI18n();
  const { profile } = useAuth();
  const { data: a } = useRealtime(`appointments/${id}`);
  const { data: hospital } = useRealtime(a ? `hospitals/${a.hospitalId}` : null);
  const { data: queue } = useRealtime(a ? `publicQueue/${a.hospitalId}/${a.date}` : null);
  const slotCounts = useRealtime(a ? `slotCounts/${a.hospitalId}/${todayStr()}` : null).data;
  const [mode, setMode] = useState('view'); // view | edit | reschedule
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editProblem, setEditProblem] = useState('');
  const [rDate, setRDate] = useState(todayStr());
  const [rSlot, setRSlot] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [rescheduleWarn, setRescheduleWarn] = useState(false);

  const today = todayStr();
  const canChange = a && a.status === 'waiting' && a.date >= today;

  const slots = useMemo(() => {
    if (!hospital) return [];
    const start = hhmmToMinutes(hospital.workingHours?.start || '09:00');
    const end = hhmmToMinutes(hospital.workingHours?.end || '17:00');
    const step = hospital.slotMinutes || 30;
    const out = [];
    for (let m = start; m + step <= end; m += step) out.push(minutesToHHMM(m));
    return out;
  }, [hospital]);

  const dateOptions = useMemo(() => {
    if (!hospital) return [];
    return Array.from({ length: hospital.bookingDaysAhead || 7 }, (_, i) => addDays(today, i));
  }, [hospital, today]);

  const live = useMemo(() => {
    if (!a || !queue) return null;
    const tokens = queue.tokens || {};
    const waiting = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'waiting');
    const nowCalling = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'called').pop() || null;
    return { nowCalling, ahead: peopleAhead(a.tokenNo, waiting, nowCalling != null) };
  }, [a, queue]);

  const startEdit = () => {
    setEditName(a.patientName || '');
    setEditPhone(a.patientPhone || '');
    setEditProblem(a.problem || '');
    setMode('edit');
  };

  const saveEdit = async () => {
    setBusy(true);
    await update(dbRef(db, `appointments/${id}`), {
      patientName: editName.trim(),
      patientPhone: normalizeMobile(editPhone),
      problem: editProblem.trim(),
      updatedAt: Date.now(),
    });
    setBusy(false);
    setMode('view');
    setMsg(`✅ ${t('common.saved')}`);
  };

  const doReschedule = async () => {
    if (!a || !rSlot) return;
    setBusy(true); setRescheduleWarn(false);
    try {
      // 1. Cancel the old token + free the old seat.
      await cancelAppointment({ appointment: a, byStaff: false });
      // 2. Issue a NEW token for the new date/slot.
      const slotEnd = minutesToHHMM(hhmmToMinutes(rSlot) + (hospital.slotMinutes || 30));
      await bookAppointment({
        hospital, hospitalId: a.hospitalId, date: rDate,
        slotStart: slotIdOf(rSlot), slotEnd,
        source: 'online', uid: a.uid, usid: a.usid,
        patientName: a.patientName, patientPhone: a.patientPhone,
        problem: a.problem, createdBy: 'self',
      });
      setMode('view');
      setMsg(`✅ ${t('patient.cancelled')} → ${t('patient.reschedule')} ${formatNiceDate(rDate)} ${rSlot}`);
    } catch (e) {
      setMsg(`⚠️ ${e.code === 'slot-full' ? t('patient.slotJustFull') : t('common.error')}`);
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async () => {
    setBusy(true);
    try {
      await cancelAppointment({ appointment: a, byStaff: false });
      setMsg(`✅ ${t('patient.cancelled')}`);
    } catch {
      setMsg(`⚠️ ${t('common.error')}`);
    }
    setConfirmCancel(false);
    setBusy(false);
  };

  const pdf = () => {
    if (!a) return;
    downloadTokenPdf({
      hospitalName: a.hospitalName,
      hospitalAddress: a.hospitalAddress,
      patientName: a.patientName,
      patientPhone: a.patientPhone,
      tokenNo: a.tokenNo,
      date: a.date,
      slot: a.slotStart ? slotLabel(a.slotStart) : 'Walk-in',
      appointmentId: id,
    });
  };

  const qrLink = `${window.location.origin}/t/${a?.hospitalId}/${a?.date}/${a?.tokenNo}`;

  if (!a) {
    return (
      <Layout surface="patient" title={t('patient.appointments')}>
        <p role="status" className="bg-white border-2 border-gray-300 rounded-xl p-4">{t('common.loading')}</p>
      </Layout>
    );
  }

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';

  return (
    <Layout
      surface="patient"
      title={`🎫 ${t('common.tokenNo')} ${a.tokenNo}`}
      nav={[
        { to: '/app', icon: '🏠', label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: '🗺️', label: t('patient.nearMe') },
        { to: '/app/book', icon: '📅', label: t('patient.book') },
        { to: '/app/appointments', icon: '🎫', label: t('patient.myAppointments') },
        { to: '/app/profile', icon: '👤', label: t('patient.profileTitle') },
      ]}
    >
      {msg && <p className="mb-4 bg-yellow-50 border-2 border-yellow-500 rounded-xl p-3 font-semibold" role="status">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-2xl border-2 border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <p className="text-6xl font-black text-primary">{a.tokenNo}</p>
            <StatusBadge status={a.status} />
          </div>
          <div className="mt-3 space-y-1 text-base">
            <p>🏥 {a.hospitalName}</p>
            <p>📍 {a.hospitalAddress}</p>
            <p>📅 {formatNiceDate(a.date)} · 🕘 {a.slotStart ? slotLabel(a.slotStart) : t('staff.walkinLabel')}</p>
            <p>🧑 {a.patientName} · 📞 {a.patientPhone || '—'}</p>
            {a.problem && <p>📝 {t('common.problem')}: {a.problem}</p>}
            {live && a.date === today && (
              <p className="font-bold text-primary" role="status">
                📣 {t('patient.nowCalling')}: {live.nowCalling ?? '—'} · 👥 {t('patient.peopleAhead')}: {live.ahead}
              </p>
            )}
          </div>
          <div className="mt-4 flex justify-center">
            <div className="text-center">
              <QRCodeSVG value={qrLink} size={120} />
              <p className="text-xs text-gray-500 mt-1">Live status QR</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <BigButton icon="⬇️" onClick={pdf} className="!text-base">{t('patient.downloadToken')}</BigButton>
            <Link to="/app/appointments" className="inline-flex items-center gap-2 font-bold rounded-xl px-5 py-4 min-h-tap bg-gray-200">← {t('common.back')}</Link>
          </div>
        </div>

        {/* Actions panel */}
        <div className="bg-white rounded-2xl border-2 border-gray-200 p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-lg">{t('common.actions')}</h2>
          <p className={`text-sm ${canChange ? 'text-gray-600' : 'text-red-700 font-semibold'}`}>
            {canChange ? `ℹ️ ${t('staff.editRules')}` : `🚫 ${t('patient.cannotEdit')}`}
          </p>

          {!canChange && (
            <>
              <button type="button" disabled className="w-full px-4 py-3 min-h-tap rounded-xl bg-gray-100 font-bold opacity-60" aria-disabled="true">
                ✏️ {t('common.edit')} — {t('patient.cannotEdit')}
              </button>
              <button type="button" disabled className="w-full px-4 py-3 min-h-tap rounded-xl bg-gray-100 font-bold opacity-60" aria-disabled="true">
                🗑️ {t('common.delete')} — {t('patient.cannotEdit')}
              </button>
            </>
          )}

          {canChange && mode === 'view' && (
            <>
              <BigButton icon="✏️" variant="secondary" className="w-full" onClick={startEdit}>{t('common.edit')}</BigButton>
              <BigButton icon="📅" variant="secondary" className="w-full" onClick={() => { setRDate(today); setRSlot(''); setMode('reschedule'); }}>
                {t('patient.reschedule')}
              </BigButton>
              <BigButton icon="🗑️" variant="danger" className="w-full" onClick={() => setConfirmCancel(true)}>{t('common.delete')}</BigButton>
            </>
          )}

          {canChange && mode === 'edit' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="ad-name" className="font-semibold block mb-1 text-sm">{t('common.name')}</label>
                <input id="ad-name" className={inputCls} value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="ad-phone" className="font-semibold block mb-1 text-sm">{t('common.mobile')}</label>
                <input id="ad-phone" type="tel" className={inputCls} value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              </div>
              <div>
                <label htmlFor="ad-problem" className="font-semibold block mb-1 text-sm">{t('common.problem')}</label>
                <textarea id="ad-problem" rows={2} className={inputCls} value={editProblem} onChange={(e) => setEditProblem(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <BigButton icon="💾" onClick={saveEdit} disabled={busy}>{t('common.saveBtn')}</BigButton>
                <BigButton variant="secondary" onClick={() => setMode('view')}>{t('common.cancel')}</BigButton>
              </div>
            </div>
          )}

          {canChange && mode === 'reschedule' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="rs-date" className="font-semibold block mb-1 text-sm">{t('patient.pickDate')}</label>
                <select id="rs-date" className={inputCls} value={rDate} onChange={(e) => { setRDate(e.target.value); setRSlot(''); }}>
                  {dateOptions.map((d) => <option key={d} value={d}>{formatNiceDate(d)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="rs-slot" className="font-semibold block mb-1 text-sm">{t('patient.pickSlot')}</label>
                <select id="rs-slot" className={inputCls} value={rSlot} onChange={(e) => setRSlot(e.target.value)}>
                  <option value="">--</option>
                  {slots.map((s) => {
                    const cnt = (slotCounts?.[slotIdOf(s)] || 0);
                    const cap = hospital?.slotCapacity || 10;
                    const past = rDate === today && hhmmToMinutes(s) <= istMinutesNow();
                    const full = cnt >= cap;
                    return <option key={s} value={s} disabled={past || full}>{s} {full ? `(${t('common.full')})` : ''}</option>;
                  })}
                </select>
              </div>
              <div className="flex gap-2">
                <BigButton icon="⚠️" variant="accent" disabled={!rSlot || busy} onClick={() => setRescheduleWarn(true)}>
                  {t('patient.reschedule')}
                </BigButton>
                <BigButton variant="secondary" onClick={() => setMode('view')}>{t('common.cancel')}</BigButton>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={rescheduleWarn} onClose={() => setRescheduleWarn(false)} title={`⚠️ ${t('patient.reschedule')}`}>
        <p className="text-lg font-semibold">{t('patient.tokenWillChange')}</p>
        <div className="flex gap-3 mt-4">
          <BigButton variant="accent" icon="✅" disabled={busy} onClick={doReschedule}>{t('common.confirm')}</BigButton>
          <BigButton variant="secondary" onClick={() => setRescheduleWarn(false)}>{t('common.cancel')}</BigButton>
        </div>
      </Modal>

      <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} title={`🗑️ ${t('common.delete')}`}>
        <p className="text-lg font-semibold">{t('patient.cancelConfirm')}</p>
        <div className="flex gap-3 mt-4">
          <BigButton variant="danger" icon="🗑️" disabled={busy} onClick={doCancel}>{t('common.confirm')}</BigButton>
          <BigButton variant="secondary" onClick={() => setConfirmCancel(false)}>{t('common.cancel')}</BigButton>
        </div>
      </Modal>
    </Layout>
  );
}
