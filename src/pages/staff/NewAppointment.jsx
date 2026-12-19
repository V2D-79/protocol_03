import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { get, ref, runTransaction, set, update, serverTimestamp } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import Modal from '../../components/Modal.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr, addDays, hhmmToMinutes, minutesToHHMM, istMinutesNow } from '../../lib/dates.js';
import { bookAppointment, slotIdOf, peopleAhead } from '../../lib/queue.js';
import { candidateUsid, normalizeUsid, isValidUsid, isValidMobile, normalizeMobile } from '../../lib/usid.js';
import TokenPrintView from '../../components/TokenPrintView.jsx';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';
import { QRCodeSVG } from 'qrcode.react';
import { Home, Calendar, PlusCircle, Radio, Building2, User, Ticket, Search, Camera, AlertTriangle, Printer, CheckCircle, IdCard, UserPlus } from 'lucide-react';

// New Appointment: three tabs in one screen.
// A) Quick Token (walk-in, one tap) B) USID / QR C) New patient.
export default function NewAppointment() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const hospitalId = profile?.hospitalId;
  const { data: hospital } = useRealtime(hospitalId ? `hospitals/${hospitalId}` : null);
  const today = todayStr();

  const [tab, setTab] = useState('quick');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [printed, setPrinted] = useState(null); // { appointment, peopleAhead, waitMin }

  // -------- shared helpers --------
  const queue = useRealtime(`publicQueue/${hospitalId}/${today}`).data;

  const allTokens = useMemo(() => {
    const tokens = queue?.tokens || {};
    return Object.keys(tokens).map(Number).sort((a, b) => a - b);
  }, [queue]);

  const aheadCount = (tokenNo) => {
    const waiting = allTokens.filter((n) => tokens[n].status === 'waiting');
    const called = allTokens.some((n) => tokens[n].status === 'called');
    return peopleAhead(tokenNo, waiting, called);
  };
  const tokens = queue?.tokens || {};

  const finish = (result) => {
    const ahead = 0;
    const avgSec = queue?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
    const waitMin = waitMinutesLabel((aheadCount(result.tokenNo)) * avgSec);
    setPrinted({ appointment: result.appointment, peopleAhead: aheadCount(result.tokenNo), waitMin });
    setTimeout(() => window.print(), 350);
  };

  const qrLink = (appointment) => `${window.location.origin}/t/${hospitalId}/${appointment.date}/${appointment.tokenNo}`;

  // -------- Tab A: Quick Token --------
  const [quick, setQuick] = useState({ name: '', mobile: '' });
  const issueQuick = async () => {
    setBusy(true); setError('');
    try {
      const result = await bookAppointment({
        hospital, hospitalId, date: today,
        source: 'walkin', uid: null, usid: null,
        patientName: quick.name.trim() || 'Walk-in',
        patientPhone: normalizeMobile(quick.mobile),
        problem: '', createdBy: 'reception',
      });
      finish(result);
      setQuick({ name: '', mobile: '' });
    } catch (e) { setError(t('common.error')); }
    setBusy(false);
  };

  // -------- Tab B: USID / QR --------
  const [usidInput, setUsidInput] = useState('');
  const [found, setFound] = useState(null); // patient record
  const [usidError, setUsidError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);

  const lookupUsid = async (raw) => {
    const usid = normalizeUsid(raw);
    setUsidError(''); setFound(null);
    if (!isValidUsid(usid)) { setUsidError(t('staff.enterUsid')); return; }
    const snap = await get(ref(db, `patients/${usid}`));
    if (!snap.exists()) { setUsidError(t('staff.usidNotFound')); return; }
    setFound({ usid, ...snap.val() });
  };

  useEffect(() => {
    if (!scanning) return undefined;
    let cleanup = () => {};
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        const scanner = new Html5Qrcode('qr-reader');
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text) => { scanner.stop().catch(() => {}); setScanning(false); lookupUsid(text); },
          () => {}
        );
        cleanup = () => { try { scanner.stop().catch(() => {}); } catch { /* ignore */ } };
      } catch { setUsidError('Camera not available'); setScanning(false); }
    })();
    return () => cleanup();
  }, [scanning]);

  const [bDate, setBDate] = useState(today);
  const slots = useMemo(() => {
    if (!hospital) return [];
    const start = hhmmToMinutes(hospital.workingHours?.start || '09:00');
    const end = hhmmToMinutes(hospital.workingHours?.end || '17:00');
    const step = hospital.slotMinutes || 30;
    const out = [];
    for (let m = start; m + step <= end; m += step) out.push(minutesToHHMM(m));
    return out;
  }, [hospital]);
  const [bSlot, setBSlot] = useState('');
  const slotCounts = useRealtime(`slotCounts/${hospitalId}/${bDate}`).data || {};

  const bookUsid = async () => {
    if (!found) return;
    setBusy(true); setError('');
    try {
      const slotStart = bSlot || null;
      const slotEnd = slotStart ? minutesToHHMM(hhmmToMinutes(slotStart) + (hospital.slotMinutes || 30)) : null;
      const result = await bookAppointment({
        hospital, hospitalId, date: bDate, slotStart, slotEnd,
        source: 'reception', uid: found.uid || null, usid: found.usid,
        patientName: found.name, patientPhone: found.phone, problem: found.problem || '',
        createdBy: 'reception',
      });
      finish(result);
      setFound(null); setUsidInput(''); setBDate(today); setBSlot('');
    } catch (e) {
      setError(e.code === 'slot-full' ? t('patient.slotJustFull') : t('common.error'));
    }
    setBusy(false);
  };

  // -------- Tab C: New patient --------
  const [np, setNp] = useState({ name: '', age: '', gender: '', phone: '', address: '', bloodGroup: 'Unknown', problem: '', r1name: '', r1phone: '', r2name: '', r2phone: '', savePatient: false });
  const setN = (k) => (e) => setNp((f) => ({ ...f, [k]: e.target ? e.target.value : e }));
  const [npErrors, setNpErrors] = useState({});

  const bookNewPatient = async () => {
    const errs = {};
    if (!np.name.trim()) errs.name = t('common.required');
    const age = Number(np.age);
    if (!np.age || !Number.isInteger(age) || age < 0 || age > 120) errs.age = '0–120';
    if (!np.gender) errs.gender = t('common.required');
    if (np.phone && !isValidMobile(np.phone)) errs.phone = '10-digit Indian mobile';
    setNpErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true); setError('');
    try {
      let usid = null;
      let patientRecord = null;
      if (np.savePatient) {
        // Generate a USID; save patient with uid:null, createdBy:"reception".
        for (let attempt = 0; attempt < 10 && !usid; attempt++) {
          const cand = candidateUsid();
          const taken = await get(ref(db, `patients/${cand}`));
          if (taken.exists()) continue;
          await set(ref(db, `patients/${cand}`), {
            usid: cand, uid: null, name: np.name.trim(), age: Number(np.age), gender: np.gender,
            bloodGroup: np.bloodGroup, phone: normalizeMobile(np.phone), address: np.address.trim(),
            problem: np.problem.trim(),
            relatives: {
              ...(np.r1name.trim() ? { r1: { name: np.r1name.trim(), phone: normalizeMobile(np.r1phone) } } : {}),
              ...(np.r2name.trim() ? { r2: { name: np.r2name.trim(), phone: normalizeMobile(np.r2phone) } } : {}),
            },
            photo: null, createdBy: 'reception', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          });
          const verify = await get(ref(db, `patients/${cand}`));
          if (verify.exists()) { usid = cand; patientRecord = verify.val(); }
        }
      }
      const slotStart = bSlot || null;
      const slotEnd = slotStart ? minutesToHHMM(hhmmToMinutes(slotStart) + (hospital.slotMinutes || 30)) : null;
      const result = await bookAppointment({
        hospital, hospitalId, date: bDate, slotStart, slotEnd,
        source: 'reception', uid: null, usid,
        patientName: np.name.trim(), patientPhone: normalizeMobile(np.phone),
        problem: np.problem.trim(), createdBy: 'reception',
      });
      finish(result);
      if (patientRecord) setPrinted((p) => ({ ...(p || {}), newPatientCard: patientRecord }));
      setNp({ name: '', age: '', gender: '', phone: '', address: '', bloodGroup: 'Unknown', problem: '', r1name: '', r1phone: '', r2name: '', r2phone: '', savePatient: false });
      setBDate(today); setBSlot('');
    } catch (e) {
      setError(e.code === 'slot-full' ? t('patient.slotJustFull') : t('common.error'));
    }
    setBusy(false);
  };

  if (!hospitalId) {
    return (
      <Layout surface="staff" title={t('staff.newAppointment')}>
        <p className="bg-white border-2 border-gray-300 rounded-xl p-4 flex items-center gap-2">
          <Building2 className="w-5 h-5" /> {t('staff.noHospitalYet')}
        </p>
      </Layout>
    );
  }

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';
  const tabBtn = (active) => `px-4 py-3 min-h-tap font-bold rounded-t-xl border-2 border-b-0 ${active ? 'bg-white text-primary border-primary' : 'bg-gray-200 text-gray-700 border-gray-300'}`;

  const dateOptions = Array.from({ length: hospital?.bookingDaysAhead || 7 }, (_, i) => addDays(today, i));
  const isPastToday = bDate === today;

  return (
    <Layout
      surface="staff"
      title={t('staff.newAppointment')}
      nav={[
        { to: '/staff', icon: <Home className="w-5 h-5" />, label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: <Calendar className="w-5 h-5" />, label: t('staff.appointments') },
        { to: '/staff/new', icon: <PlusCircle className="w-5 h-5" />, label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: <Radio className="w-5 h-5" />, label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: <Building2 className="w-5 h-5" />, label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: <User className="w-5 h-5" />, label: t('staff.staffProfile') },
      ]}
    >
      {/* Print overlay for the issued token */}
      {printed && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-label={t('staff.printTokenTitle')}>
          <div className="bg-white rounded-2xl p-4 max-w-md w-full">
            <TokenPrintView appointment={printed.appointment} peopleAhead={printed.peopleAhead} waitMin={printed.waitMin} qrLink={qrLink(printed.appointment)} />
            {printed.newPatientCard && (
              <div className="mt-3 border-2 border-dashed border-gray-400 rounded-lg p-3 text-center">
                <p className="font-bold text-primary">{printed.newPatientCard.usid}</p>
                <p className="text-sm">{t('patient.usid')} — {t('staff.alsoSavePatient')}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-3 no-print">
              <BigButton icon={<Printer className="w-5 h-5" />} onClick={() => window.print()} className="!text-base">{t('common.reprint')}</BigButton>
              <BigButton variant="secondary" icon={<CheckCircle className="w-5 h-5" />} onClick={() => { setPrinted(null); window.focus(); }} className="!text-base">
                {t('common.done')}
              </BigButton>
            </div>
          </div>
        </div>
      )}

      <div role="tablist" aria-label={t('staff.newAppointment')} className="flex gap-1 flex-wrap">
        <button type="button" role="tab" aria-selected={tab === 'quick'} className={tabBtn(tab === 'quick')} onClick={() => setTab('quick')}>
          <Ticket className="w-5 h-5 inline" /> {t('staff.quickToken')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'usid'} className={tabBtn(tab === 'usid')} onClick={() => setTab('usid')}>
          <Search className="w-5 h-5 inline" /> {t('staff.usidTab')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'new'} className={tabBtn(tab === 'new')} onClick={() => setTab('new')}>
          <UserPlus className="w-5 h-5 inline" /> {t('staff.newPatientTab')}
        </button>
      </div>

      <div className="bg-white border-2 border-primary rounded-b-2xl p-5 space-y-4 shadow">
        {error && <p className="text-red-700 font-semibold flex items-center gap-2" role="alert">
          <AlertTriangle className="w-5 h-5" /> {error}
        </p>}

        {/* Date + slot pickers shared by tabs B and C */}
        {tab !== 'quick' && (
          <div className="flex flex-wrap gap-3">
            <div>
              <label htmlFor="na-date" className="font-semibold block mb-1 text-sm">{t('patient.pickDate')}</label>
              <select id="na-date" className="px-3 py-2 min-h-tap border-2 border-gray-300 rounded-lg" value={bDate} onChange={(e) => setBDate(e.target.value)}>
                {dateOptions.map((d) => <option key={d} value={d}>{d === today ? `${d} (${t('common.today')})` : d}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[240px]">
              <label htmlFor="na-slot" className="font-semibold block mb-1 text-sm">
                {t('patient.pickSlot')} <span className="text-gray-500">({t('staff.nextAvailable')} if empty)</span>
              </label>
              <select id="na-slot" className="px-3 py-2 min-h-tap border-2 border-gray-300 rounded-lg w-full" value={bSlot} onChange={(e) => setBSlot(e.target.value)}>
                <option value="">{t('staff.nextAvailable')} / {t('staff.walkinLabel')}</option>
                {slots.map((s) => {
                  const id = slotIdOf(s);
                  const count = slotCounts[id] || 0;
                  const cap = hospital?.slotCapacity || 10;
                  const past = isPastToday && hhmmToMinutes(s) <= istMinutesNow();
                  const full = count >= cap;
                  return (
                    <option key={s} value={s} disabled={past || full}>
                      {s} {full ? `(${t('common.full')})` : `(${cap - count} ${t('common.seatsLeft')})`} {past ? '(past)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        {tab === 'quick' && (
          <div className="space-y-4">
            <p className="text-gray-700 flex items-center gap-2">
              <Ticket className="w-5 h-5" /> {t('staff.quickTokenHint')}
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="q-name" className="font-semibold block mb-1 text-sm">{t('common.name')} ({t('common.optional')})</label>
                <input id="q-name" className={inputCls} value={quick.name} onChange={(e) => setQuick((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="q-mobile" className="font-semibold block mb-1 text-sm">{t('common.mobile')} ({t('common.optional')})</label>
                <input id="q-mobile" type="tel" inputMode="numeric" className={inputCls} value={quick.mobile} onChange={(e) => setQuick((f) => ({ ...f, mobile: e.target.value }))} />
              </div>
            </div>
            <BigButton icon={<Ticket className="w-5 h-5" />} onClick={issueQuick} disabled={busy} className="w-full sm:w-auto">
              {busy ? t('common.loading') : t('staff.issueToken')}
            </BigButton>
          </div>
        )}

        {tab === 'usid' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[220px]">
                <label htmlFor="na-usid" className="font-semibold block mb-1 text-sm">{t('staff.enterUsid')}</label>
                <input id="na-usid" className={inputCls} value={usidInput} onChange={(e) => setUsidInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') lookupUsid(usidInput); }} />
              </div>
              <BigButton variant="secondary" icon={<Search className="w-5 h-5" />} onClick={() => lookupUsid(usidInput)} className="!text-base">{t('common.search')}</BigButton>
              <BigButton variant="secondary" icon={<Camera className="w-5 h-5" />} onClick={() => setScanning((s) => !s)} className="!text-base">{t('staff.scanQr')}</BigButton>
            </div>
            {usidError && <p className="text-red-700 font-semibold" role="alert">{usidError}</p>}
            {scanning && <div id="qr-reader" className="rounded-xl border-2 border-gray-300 overflow-hidden" aria-label="QR scanner" />}

            {found && (
              <div className="border-2 border-green-500 rounded-xl p-4 bg-green-50">
                <p className="font-bold text-primary text-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" /> {found.usid}
                </p>
                <p className="font-semibold">{found.name} · {found.age} yrs · {found.gender}</p>
                <p className="text-sm">{found.phone || '—'}</p>
                <p className="text-xs text-gray-600 mt-1">{found.bloodGroup} · {found.address}</p>
                <BigButton icon={<Ticket className="w-5 h-5" />} onClick={bookUsid} disabled={busy} className="mt-3">{busy ? t('common.loading') : t('staff.bookAndPrint')}</BigButton>
              </div>
            )}
          </div>
        )}

        {tab === 'new' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="np-name" className="font-semibold block mb-1 text-sm">{t('common.name')} *</label>
                <input id="np-name" className={inputCls} value={np.name} onChange={setN('name')} required />
                {npErrors.name && <p className="text-red-700 text-sm" role="alert">{npErrors.name}</p>}
              </div>
              <div>
                <label htmlFor="np-age" className="font-semibold block mb-1 text-sm">{t('common.age')} *</label>
                <input id="np-age" type="number" min="0" max="120" className={inputCls} value={np.age} onChange={setN('age')} required />
                {npErrors.age && <p className="text-red-700 text-sm" role="alert">{npErrors.age}</p>}
              </div>
              <div>
                <label htmlFor="np-gender" className="font-semibold block mb-1 text-sm">{t('common.gender')} *</label>
                <select id="np-gender" className={inputCls} value={np.gender} onChange={setN('gender')} required>
                  <option value="">--</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
                {npErrors.gender && <p className="text-red-700 text-sm" role="alert">{npErrors.gender}</p>}
              </div>
              <div>
                <label htmlFor="np-phone" className="font-semibold block mb-1 text-sm">{t('common.mobile')}</label>
                <input id="np-phone" type="tel" inputMode="numeric" className={inputCls} value={np.phone} onChange={setN('phone')} />
                {npErrors.phone && <p className="text-red-700 text-sm" role="alert">{npErrors.phone}</p>}
              </div>
              <div>
                <label htmlFor="np-blood" className="font-semibold block mb-1 text-sm">{t('common.bloodGroup')}</label>
                <select id="np-blood" className={inputCls} value={np.bloodGroup} onChange={setN('bloodGroup')}>
                  {['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Unknown'].map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="np-addr" className="font-semibold block mb-1 text-sm">{t('common.address')}</label>
                <input id="np-addr" className={inputCls} value={np.address} onChange={setN('address')} />
              </div>
            </div>
            <div>
              <label htmlFor="np-problem" className="font-semibold block mb-1 text-sm">{t('common.problem')} ({t('common.problemOptional')})</label>
              <textarea id="np-problem" rows={2} className={inputCls} value={np.problem} onChange={setN('problem')} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="np-r1n" className="font-semibold block mb-1 text-sm">{t('common.relName')} 1</label>
                <input id="np-r1n" className={inputCls} value={np.r1name} onChange={setN('r1name')} />
              </div>
              <div>
                <label htmlFor="np-r1p" className="font-semibold block mb-1 text-sm">{t('common.relPhone')} 1</label>
                <input id="np-r1p" type="tel" className={inputCls} value={np.r1phone} onChange={setN('r1phone')} />
              </div>
              <div>
                <label htmlFor="np-r2n" className="font-semibold block mb-1 text-sm">{t('common.relName')} 2</label>
                <input id="np-r2n" className={inputCls} value={np.r2name} onChange={setN('r2name')} />
              </div>
              <div>
                <label htmlFor="np-r2p" className="font-semibold block mb-1 text-sm">{t('common.relPhone')} 2</label>
                <input id="np-r2p" type="tel" className={inputCls} value={np.r2phone} onChange={setN('r2phone')} />
              </div>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" className="w-6 h-6" checked={np.savePatient} onChange={setN('savePatient')} />
              <IdCard className="w-5 h-5" /> {t('staff.alsoSavePatient')}
            </label>
            <BigButton icon={<Ticket className="w-5 h-5" />} onClick={bookNewPatient} disabled={busy}>{busy ? t('common.loading') : t('staff.bookAndPrint')}</BigButton>
          </div>
        )}
      </div>
    </Layout>
  );
}
