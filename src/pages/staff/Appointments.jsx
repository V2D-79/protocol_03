import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { update, serverTimestamp } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import BigButton from '../../components/BigButton.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr, addDays, formatNiceDate } from '../../lib/dates.js';
import { cancelAppointment, slotLabel } from '../../lib/queue.js';
import { Calendar, Home, PlusCircle, Radio, Building2, User, Printer, Search, Eye, Edit2, Ban, Inbox } from 'lucide-react';

// Staff appointments: realtime list of today's tokens by default, date picker,
// filters, search, row actions, and the printable queue list fallback.
export default function StaffAppointments() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const hospitalId = profile?.hospitalId;
  const [date, setDate] = useState(todayStr());
  const [range, setRange] = useState('day'); // day | 3days | week
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [viewAppt, setViewAppt] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [printMode, setPrintMode] = useState(false);

  const dates = useMemo(() => {
    if (range === 'day') return [date];
    const n = range === '3days' ? 2 : 6;
    return Array.from({ length: n + 1 }, (_, i) => addDays(date, i));
  }, [date, range]);

  // Realtime: listen to the index for the selected date range and hydrate.
  const { data: apptIds } = useRealtime(hospitalId ? `hospitalAppointments/${hospitalId}/${date}` : null);
  const { data: extraIds } = useRealtime(hospitalId && range !== 'day' ? `hospitalAppointments/${hospitalId}/${addDays(date, 1)}` : null);
  const { data: appointments } = useRealtime(hospitalId ? 'appointments' : null);

  const rows = useMemo(() => {
    const idMap = { ...(apptIds || {}), ...(range !== 'day' ? extraIds || {} : {}) };
    return Object.keys(idMap)
      .map((id) => ({ id, ...(appointments?.[id] || {}) }))
      .filter((a) => dates.includes(a.date))
      .sort((a, b) => (a.tokenNo || 0) - (b.tokenNo || 0));
  }, [apptIds, extraIds, appointments, dates.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    let list = rows;
    if (statusFilter !== 'all') list = list.filter((a) => a.status === statusFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((a) =>
        String(a.tokenNo).includes(q) ||
        (a.patientName || '').toLowerCase().includes(q) ||
        (a.patientPhone || '').includes(q) ||
        (a.usid || '').toLowerCase().includes(q));
    }
    return list;
  }, [rows, statusFilter, search]);

  const canEdit = (a) => ['waiting'].includes(a.status) || (a.status === 'skipped');
  const cancelReason = (a) => (a.status === 'waiting'
    ? t('staff.editRules')
    : `${t('staff.editRules')} (staff may cancel skipped tokens)`);

  const doCancel = async () => {
    if (!confirmCancel) return;
    try { await cancelAppointment({ appointment: confirmCancel, byStaff: true }); } catch { /* rules/state */ }
    setConfirmCancel(null);
  };

  const markCalledShortcut = async (a) => {
    await update(dbRef(db, `appointments/${a.id}`), { status: 'called', calledAt: Date.now(), updatedAt: Date.now() });
  };

  if (printMode) {
    return (
      <Layout surface="staff" title={t('staff.printQueueList')}>
        <div className="print-area bg-white p-6 rounded-xl">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            {profile?.hospitalId} — {formatNiceDate(date)}
          </h2>
          <p className="text-sm mb-3">{t('staff.printListNote')}</p>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-black px-2 py-1 text-left">Token</th>
                <th className="border border-black px-2 py-1 text-left">Name</th>
                <th className="border border-black px-2 py-1 text-left">Phone</th>
                <th className="border border-black px-2 py-1 text-left">Status</th>
                <th className="border border-black px-2 py-1 text-left">{t('common.notes')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="border border-black px-2 py-1 font-bold">{a.tokenNo}</td>
                  <td className="border border-black px-2 py-1">{a.patientName}</td>
                  <td className="border border-black px-2 py-1">{a.patientPhone}</td>
                  <td className="border border-black px-2 py-1">{a.status}</td>
                  <td className="border border-black px-2 py-1">&nbsp;</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td className="border border-black px-2 py-1" colSpan={5}>{t('common.empty')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex gap-3 mt-4 no-print">
          <BigButton icon={<Printer className="w-5 h-5" />} onClick={() => window.print()}>{t('common.print')}</BigButton>
          <BigButton variant="secondary" onClick={() => setPrintMode(false)}>{t('common.back')}</BigButton>
        </div>
      </Layout>
    );
  }

  const inputCls = 'px-3 py-2 min-h-tap border-2 border-gray-300 rounded-lg';

  return (
    <Layout
      surface="staff"
      title={t('staff.appointments')}
      nav={[
        { to: '/staff', icon: <Home className="w-5 h-5" />, label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: <Calendar className="w-5 h-5" />, label: t('staff.appointments') },
        { to: '/staff/new', icon: <PlusCircle className="w-5 h-5" />, label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: <Radio className="w-5 h-5" />, label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: <Building2 className="w-5 h-5" />, label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: <User className="w-5 h-5" />, label: t('staff.staffProfile') },
      ]}
    >
      <div className="flex flex-wrap gap-3 items-end mb-4">
        <div>
          <label htmlFor="sa-date" className="font-semibold block mb-1 text-sm">{t('common.date')}</label>
          <input id="sa-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value || todayStr())} />
        </div>
        <div>
          <label htmlFor="sa-range" className="font-semibold block mb-1 text-sm">Range</label>
          <select id="sa-range" className={inputCls} value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="day">{t('common.today')}</option>
            <option value="3days">+3 days</option>
            <option value="week">+7 days</option>
          </select>
        </div>
        <div>
          <label htmlFor="sa-status" className="font-semibold block mb-1 text-sm">{t('common.status')}</label>
          <select id="sa-status" className={inputCls} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All</option>
            {['waiting', 'called', 'skipped', 'served', 'cancelled'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="sa-search" className="font-semibold block mb-1 text-sm flex items-center gap-1">
            <Search className="w-4 h-4" /> {t('staff.searchTokens')}
          </label>
          <input id="sa-search" className={`${inputCls} w-full`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <BigButton variant="secondary" icon={<Printer className="w-5 h-5" />} onClick={() => setPrintMode(true)} className="!text-base">
          {t('staff.printQueueList')}
        </BigButton>
      </div>

      <div className="overflow-x-auto bg-white rounded-2xl border-2 border-gray-200 shadow">
        <table className="w-full text-sm">
          <thead className="bg-primary text-white">
            <tr>
              <th className="px-3 py-2 text-left">{t('common.token')}</th>
              <th className="px-3 py-2 text-left">{t('common.name')}</th>
              <th className="px-3 py-2 text-left">{t('common.phone')}</th>
              <th className="px-3 py-2 text-left">{t('common.slot')}</th>
              <th className="px-3 py-2 text-left">{t('staff.sourceCol')}</th>
              <th className="px-3 py-2 text-left">{t('common.status')}</th>
              <th className="px-3 py-2 text-left">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id} className="border-t border-gray-200">
                <td className="px-3 py-2 font-black text-lg text-primary">{a.tokenNo}</td>
                <td className="px-3 py-2">{a.patientName}</td>
                <td className="px-3 py-2">{a.patientPhone || '—'}</td>
                <td className="px-3 py-2">{a.slotStart ? slotLabel(a.slotStart) : t('staff.walkinLabel')}</td>
                <td className="px-3 py-2">{a.source}</td>
                <td className="px-3 py-2"><StatusBadge status={a.status} /></td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    <button type="button" onClick={() => setViewAppt(a)} className="px-2 py-1 rounded bg-gray-200 font-semibold flex items-center gap-1" title={t('common.view')}>
                      <Eye className="w-4 h-4" />
                    </button>
                    <Link to="/staff/new" state={{ edit: a }} className={`px-2 py-1 rounded font-semibold flex items-center gap-1 ${canEdit(a) ? 'bg-amber-200' : 'bg-gray-100 opacity-50 cursor-not-allowed'}`} title={canEdit(a) ? t('common.edit') : cancelReason(a)} aria-disabled={!canEdit(a)}>
                      <Edit2 className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => canEdit(a) && setConfirmCancel(a)}
                      className={`px-2 py-1 rounded font-semibold flex items-center gap-1 ${canEdit(a) ? 'bg-red-200' : 'bg-gray-100 opacity-50 cursor-not-allowed'}`}
                      title={canEdit(a) ? t('staff.cancelToken') : cancelReason(a)}
                      aria-disabled={!canEdit(a)}
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                    {a.date === todayStr() && a.status === 'waiting' && (
                      <button type="button" onClick={() => markCalledShortcut(a)} className="px-2 py-1 rounded bg-green-200 font-semibold flex items-center gap-1" title={t('staff.callNext')}>
                        <Radio className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-6 text-center text-gray-600 flex items-center justify-center gap-2" role="status">
                <Inbox className="w-5 h-5" /> {t('common.empty')}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={!!viewAppt} onClose={() => setViewAppt(null)} title={`${t('common.tokenNo')} ${viewAppt?.tokenNo || ''}`} wide>
        {viewAppt && (
          <div className="grid sm:grid-cols-2 gap-2 text-base">
            <p><strong>{t('common.name')}:</strong> {viewAppt.patientName}</p>
            <p><strong>{t('common.phone')}:</strong> {viewAppt.patientPhone || '—'}</p>
            <p><strong>USID:</strong> {viewAppt.usid || '—'}</p>
            <p><strong>{t('common.date')}:</strong> {formatNiceDate(viewAppt.date)}</p>
            <p><strong>{t('common.slot')}:</strong> {viewAppt.slotStart ? slotLabel(viewAppt.slotStart) : t('staff.walkinLabel')}</p>
            <p><strong>{t('staff.sourceCol')}:</strong> {viewAppt.source}</p>
            <p><strong>{t('common.status')}:</strong> <StatusBadge status={viewAppt.status} /></p>
            <p><strong>{t('common.problem')}:</strong> {viewAppt.problem || '—'}</p>
            <p className="sm:col-span-2 font-mono text-xs text-gray-500">ID: {viewAppt.id}</p>
          </div>
        )}
      </Modal>

      <Modal open={!!confirmCancel} onClose={() => setConfirmCancel(null)} title={t('staff.cancelToken')}>
        <p className="text-lg">{t('staff.cancelTokenConfirm')}</p>
        <div className="flex gap-3 mt-4">
          <BigButton variant="danger" icon={<Ban className="w-5 h-5" />} onClick={doCancel}>{t('common.confirm')}</BigButton>
          <BigButton variant="secondary" onClick={() => setConfirmCancel(null)}>{t('common.cancel')}</BigButton>
        </div>
      </Modal>
    </Layout>
  );
}
