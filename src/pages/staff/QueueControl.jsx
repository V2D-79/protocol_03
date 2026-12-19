import { useEffect, useMemo, useState } from 'react';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import Modal from '../../components/Modal.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr } from '../../lib/dates.js';
import {
  groupTokens, serveCurrentAndCallNext, skipCurrent, markServed,
  recallToken, repeatAnnouncement, callSpecificToken, checkCallFreshness,
} from '../../lib/queue.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC, formatDurationLong } from '../../lib/wait.js';
import { Home, Calendar, PlusCircle, Radio, Building2, User, Ambulance, SkipForward, RotateCcw, Volume2, X, CheckCircle, AlertTriangle, ExternalLink, Clock, CheckSquare, XCircle, Hourglass } from 'lucide-react';

// Queue Control — the heart of the system.
// Buttons: Call Next (N), Recall (R), Repeat (A), Skip (S), Mark Served (D),
// plus Call specific token (emergencies only, staff-driven).
export default function QueueControl() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const hospitalId = profile?.hospitalId;
  const today = todayStr();
  const { data: queue } = useRealtime(hospitalId ? `publicQueue/${hospitalId}/${today}` : null);
  const { data: appointments } = useRealtime(hospitalId ? 'appointments' : null);

  const [confirmCall, setConfirmCall] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [todayAppts, setTodayAppts] = useState({});

  // Hydrate today's appointments from the index + full appointment records.
  const indexData = useRealtime(hospitalId ? `hospitalAppointments/${hospitalId}/${today}` : null).data;
  useEffect(() => {
    if (!indexData || !appointments) return;
    const next = {};
    Object.keys(indexData).forEach((id) => { if (appointments[id]) next[id] = { id, ...appointments[id] }; });
    setTodayAppts(next);
  }, [indexData, appointments]);

  const groups = useMemo(() => groupTokens(todayAppts), [todayAppts]);
  const current = groups.called.length ? groups.called[groups.called.length - 1] : null;
  const next = groups.waiting.length ? groups.waiting[0] : null;
  const avgSec = queue?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
  const estMin = waitMinutesLabel((groups.waiting.length + (current ? 1 : 0)) * avgSec);
  const currentEventId = queue?.call?.eventId;

  useEffect(() => {
    const onKey = async (e) => {
      if (busy) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'n' || e.key === 'N') act('callNext');
      if (e.key === 'r' || e.key === 'R') act('recall');
      if (e.key === 'a' || e.key === 'A') act('repeat');
      if (e.key === 's' || e.key === 'S') act('skip');
      if (e.key === 'd' || e.key === 'D') act('serve');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // re-register every render so closures stay fresh

  const guard = async () => {
    // Two staff members simultaneously: if the live call event changed since
    // our last render, show a flash instead of acting on stale data.
    const fresh = await checkCallFreshness({ hospitalId, date: today, expectedEventId: currentEventId });
    if (!fresh) { setFlash('Another staff member just changed the queue. Please check and try again.'); return false; }
    return true;
  };

  const act = async (kind, tokenArg) => {
    if (!hospitalId) return;
    setFlash(''); setBusy(true);
    try {
      if (kind === 'callNext') {
        if (!next) { setFlash('No waiting tokens.'); return; }
        if (!(await guard())) return;
        await serveCurrentAndCallNext({ hospitalId, date: today, current, next });
      } else if (kind === 'skipAndCall') {
        if (!next) { setFlash('No waiting tokens.'); return; }
        if (!(await guard())) return;
        await serveCurrentAndCallNext({ hospitalId, date: today, current, next, skipCurrent: true });
      } else if (kind === 'skip') {
        if (!current) { setFlash('No token is being called right now.'); return; }
        await skipCurrent({ hospitalId, date: today, current });
      } else if (kind === 'serve') {
        if (!current) { setFlash('No token is being called right now.'); return; }
        await markServed({ hospitalId, date: today, current });
      } else if (kind === 'recall') {
        const token = tokenArg || groups.skipped[0];
        if (!token) { setFlash('No skipped tokens to recall.'); return; }
        await recallToken({ hospitalId, date: today, token });
      } else if (kind === 'repeat') {
        if (!current) { setFlash('No token is being called right now.'); return; }
        await repeatAnnouncement({ hospitalId, date: today, tokenNo: current.tokenNo });
      } else if (kind === 'callSpecific') {
        if (!confirmCall) return;
        await callSpecificToken({ hospitalId, date: today, token: confirmCall });
        setConfirmCall(null);
      }
    } catch (e) {
      setFlash(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const btnCls = 'flex-1 min-w-[200px] min-h-tap font-bold rounded-2xl px-5 py-5 text-lg shadow flex items-center justify-center gap-2 disabled:opacity-40';

  return (
    <Layout
      surface="staff"
      title={t('staff.queueControl')}
      nav={[
        { to: '/staff', icon: <Home className="w-5 h-5" />, label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: <Calendar className="w-5 h-5" />, label: t('staff.appointments') },
        { to: '/staff/new', icon: <PlusCircle className="w-5 h-5" />, label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: <Radio className="w-5 h-5" />, label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: <Building2 className="w-5 h-5" />, label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: <User className="w-5 h-5" />, label: t('staff.staffProfile') },
      ]}
    >
      {/* Triage banner — always visible */}
      <p className="bg-red-100 border-2 border-red-600 rounded-xl p-3 font-bold text-red-900 flex items-center gap-2" role="note">
        <Ambulance className="w-5 h-5" /> {t('staff.triageBanner')}
      </p>

      {flash && <p className="mt-3 bg-yellow-100 border-2 border-yellow-600 rounded-xl p-3 font-semibold flex items-center gap-2" role="alert">
        <AlertTriangle className="w-5 h-5" /> {flash}
      </p>}

      {/* Now calling panel */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="lg:col-span-2 bg-primary rounded-3xl border-8 border-accent p-6 text-center text-white" aria-live="polite">
          <h2 className="text-2xl font-bold text-accent-light uppercase tracking-wide">{t('staff.nowCalling')}</h2>
          {current ? (
            <p className="font-black leading-none" style={{ fontSize: 'clamp(72px, 14vw, 200px)', color: '#e3b23c' }}>{current.tokenNo}</p>
          ) : (
            <p className="font-bold text-3xl opacity-80 py-10 flex items-center justify-center gap-3">
              <Hourglass className="w-8 h-8" /> {t('display.waitingForCall')}
            </p>
          )}
          <p className="mt-2 text-xl flex items-center justify-center gap-2">
            <SkipForward className="w-5 h-5" /> {t('staff.nextTokens')}: {groups.waiting.slice(0, 3).map((w) => w.tokenNo).join(' · ') || '—'}
          </p>
        </section>

        <section className="bg-white rounded-2xl border-2 border-gray-300 p-4 space-y-2">
          <p className="text-lg flex items-center gap-2"><Hourglass className="w-5 h-5" /> {t('staff.waitingNow')}: <strong>{groups.waiting.length}</strong></p>
          <p className="text-lg flex items-center gap-2"><CheckSquare className="w-5 h-5" /> {t('staff.servedCount')}: <strong>{groups.served.length}</strong></p>
          <p className="text-lg flex items-center gap-2"><XCircle className="w-5 h-5" /> {t('staff.skippedCount')}: <strong>{groups.skipped.length}</strong></p>
          <p className="text-lg flex items-center gap-2"><Clock className="w-5 h-5" /> {t('staff.avgShort')}: <strong>{formatDurationLong(avgSec)}</strong></p>
          <p className="text-lg flex items-center gap-2"><Clock className="w-5 h-5" /> {t('staff.estShort')}: <strong>~{estMin} min</strong></p>
        </section>
      </div>

      {/* Control buttons */}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={busy || !next} onClick={() => act('callNext')} className={`${btnCls} bg-primary text-white`}>
          <Radio className="w-6 h-6" /> {current ? t('staff.serveAndCall') : t('staff.callNext')} <kbd className="bg-black/30 px-2 rounded text-sm">N</kbd>
        </button>
        <button type="button" disabled={busy || !next || !current} onClick={() => act('skipAndCall')} className={`${btnCls} bg-amber-700 text-white`}>
          <SkipForward className="w-6 h-6" /> {t('staff.skipAndCall')} <kbd className="bg-black/30 px-2 rounded text-sm">⇧N</kbd>
        </button>
        <button type="button" disabled={busy || !groups.skipped.length} onClick={() => act('recall')} className={`${btnCls} bg-accent text-white`}>
          <RotateCcw className="w-6 h-6" /> {t('staff.recall')} <kbd className="bg-black/30 px-2 rounded text-sm">R</kbd>
        </button>
        <button type="button" disabled={busy || !current} onClick={() => act('repeat')} className={`${btnCls} bg-primary-light text-white`}>
          <Volume2 className="w-6 h-6" /> {t('staff.repeat')} <kbd className="bg-black/30 px-2 rounded text-sm">A</kbd>
        </button>
        <button type="button" disabled={busy || !current} onClick={() => act('skip')} className={`${btnCls} bg-red-700 text-white`}>
          <X className="w-6 h-6" /> {t('staff.skip')} <kbd className="bg-black/30 px-2 rounded text-sm">S</kbd>
        </button>
        <button type="button" disabled={busy || !current} onClick={() => act('serve')} className={`${btnCls} bg-green-700 text-white`}>
          <CheckCircle className="w-6 h-6" /> {t('staff.markServed')} <kbd className="bg-black/30 px-2 rounded text-sm">D</kbd>
        </button>
      </div>

      {/* Call specific token (emergencies) */}
      <div className="mt-4 flex flex-wrap gap-2 items-center">
        <label htmlFor="qc-specific" className="font-bold">{t('staff.callSpecific')}</label>
        <select
          id="qc-specific"
          className="px-3 py-2 min-h-tap border-2 border-gray-300 rounded-lg"
          value=""
          onChange={(e) => {
            const id = e.target.value;
            const tok = [...groups.waiting, ...groups.skipped].find((x) => x.id === id);
            if (tok) setConfirmCall(tok);
          }}
        >
          <option value="">--</option>
          {[...groups.waiting, ...groups.skipped].map((x) => (
            <option key={x.id} value={x.id}>{x.tokenNo} ({x.status})</option>
          ))}
        </select>
        <a href={`/display/${hospitalId}`} target="_blank" rel="noreferrer" className="ml-auto underline font-bold text-primary flex items-center gap-1">
          <ExternalLink className="w-5 h-5" /> {t('staff.openDisplay')}
        </a>
      </div>

      {/* Lists grouped by status, colour AND text/icon */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {['waiting', 'called', 'skipped', 'served'].map((status) => (
          <section key={status} className="bg-white rounded-2xl border-2 border-gray-200 p-4">
            <h3 className="font-bold text-lg mb-2"><StatusBadge status={status} /> ({groups[status].length})</h3>
            {groups[status].length === 0 && <p className="text-gray-500 text-sm">{t('common.empty')}</p>}
            <ul className="space-y-1">
              {groups[status].map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-base">
                  <span className="font-black text-primary w-12">{a.tokenNo}</span>
                  <span className="truncate">{a.patientName}</span>
                  {a.outOfOrder && <span className="text-xs bg-red-100 border border-red-400 rounded px-1">emergency</span>}
                  {status === 'skipped' && (
                    <button type="button" onClick={() => act('recall', a)} className="ml-auto px-2 py-1 rounded bg-accent text-white text-sm font-bold flex items-center gap-1">
                      <RotateCcw className="w-4 h-4" /> {t('staff.recall')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <Modal open={!!confirmCall} onClose={() => setConfirmCall(null)} title={t('staff.callSpecific')}>
        <p className="text-lg">{t('staff.callSpecificConfirm')}</p>
        {confirmCall && <p className="text-2xl font-black text-primary mt-2">Token {confirmCall.tokenNo}</p>}
        <div className="flex gap-3 mt-4">
          <BigButton variant="danger" icon={<Radio className="w-5 h-5" />} disabled={busy} onClick={() => act('callSpecific')}>{t('common.confirm')}</BigButton>
          <BigButton variant="secondary" onClick={() => setConfirmCall(null)}>{t('common.cancel')}</BigButton>
        </div>
      </Modal>
    </Layout>
  );
}
