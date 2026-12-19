import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr, formatNiceDate } from '../../lib/dates.js';
import { peopleAhead, slotLabel } from '../../lib/queue.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';
import { Home, MapPin, Calendar, Ticket, User, Radio, Clock, FileText, X, Eye, Edit2, Building2, Inbox } from 'lucide-react';

// My Appointments: history with filter chips, live status for today's token,
// View/Edit/Cancel rules per spec.
export default function Appointments() {
  const { t } = useI18n();
  const { user } = useAuth();
  const today = todayStr();
  const [filter, setFilter] = useState('upcoming');
  const { data: myIds } = useRealtime(user ? `userAppointments/${user.uid}` : null);
  const { data: appointments } = useRealtime(myIds ? 'appointments' : null);

  const mine = useMemo(() => {
    if (!appointments || !myIds) return [];
    return Object.keys(myIds)
      .map((id) => ({ id, ...(appointments[id] || {}) }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [appointments, myIds]);

  const filtered = useMemo(() => {
    switch (filter) {
      case 'today': return mine.filter((a) => a.date === today);
      case 'past': return mine.filter((a) => a.date < today || a.status === 'served');
      case 'cancelled': return mine.filter((a) => a.status === 'cancelled');
      default: return mine.filter((a) => a.date >= today && a.status !== 'cancelled');
    }
  }, [mine, filter, today]);

  const active = mine.find((a) => a.date === today && ['waiting', 'called', 'skipped'].includes(a.status));
  const queue = useRealtime(active ? `publicQueue/${active.hospitalId}/${today}` : null).data;

  const live = useMemo(() => {
    if (!active || !queue) return null;
    const tokens = queue.tokens || {};
    const waiting = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'waiting');
    const nowCalling = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'called').pop() || null;
    const ahead = peopleAhead(active.tokenNo, waiting, nowCalling != null);
    const waitMin = waitMinutesLabel(ahead * (queue.stats?.avgServiceSec || DEFAULT_SERVICE_SEC));
    return { nowCalling, ahead, waitMin };
  }, [active, queue]);

  const chips = [
    { key: 'upcoming', icon: <Clock className="w-4 h-4" />, label: t('patient.upcoming') },
    { key: 'today', icon: <Calendar className="w-4 h-4" />, label: t('patient.todayFilter') },
    { key: 'past', icon: <FileText className="w-4 h-4" />, label: t('patient.past') },
    { key: 'cancelled', icon: <X className="w-4 h-4" />, label: t('patient.cancelledFilter') },
  ];

  return (
    <Layout
      surface="patient"
      title={t('patient.myAppointments')}
      nav={[
        { to: '/app', icon: <Home className="w-5 h-5" />, label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: <MapPin className="w-5 h-5" />, label: t('patient.nearMe') },
        { to: '/app/book', icon: <Calendar className="w-5 h-5" />, label: t('patient.book') },
        { to: '/app/appointments', icon: <Ticket className="w-5 h-5" />, label: t('patient.myAppointments') },
        { to: '/app/profile', icon: <User className="w-5 h-5" />, label: t('patient.profileTitle') },
      ]}
    >
      {live && active && (
        <div className="bg-primary text-white rounded-2xl p-4 mb-4" aria-live="polite">
          <p className="font-bold text-accent-light flex items-center gap-2">
            <Radio className="w-5 h-5" /> {t('patient.liveStatus')}
          </p>
          <p className="text-lg">
            {t('patient.nowCalling')} <strong>{live.nowCalling ?? '—'}</strong> · {t('patient.yourToken')} <strong>{active.tokenNo}</strong> · {t('patient.estWait')} <strong>{live.ahead === 0 ? t('common.yourTurn') : t('patient.aboutMin', { min: live.waitMin })}</strong>
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label={t('common.search')}>
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={filter === c.key}
            onClick={() => setFilter(c.key)}
            className={`px-4 py-2 min-h-tap rounded-full font-bold border-2 flex items-center gap-2 transition-colors ${filter === c.key ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-primary hover:bg-gray-50'}`}
          >
            {c.icon}
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="bg-white border-2 border-gray-300 rounded-2xl p-6 text-center text-gray-700 flex items-center justify-center gap-2" role="status">
          <Inbox className="w-5 h-5" /> {t('patient.noAppointments')}
        </p>
      ) : (
        <ul className="grid gap-3">
          {filtered.map((a) => (
            <li key={a.id} className="bg-white rounded-2xl border-2 border-gray-200 p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-4xl font-black text-primary" aria-label={`${t('common.tokenNo')} ${a.tokenNo}`}>{a.tokenNo}</p>
                <div className="flex-1 min-w-[150px]">
                  <p className="font-bold flex items-center gap-2">
                    <Building2 className="w-4 h-4" /> {a.hospitalName}
                  </p>
                  <p className="text-sm text-gray-700">{formatNiceDate(a.date)} · {a.slotStart ? slotLabel(a.slotStart) : t('staff.walkinLabel')}</p>
                  <p className="text-xs text-gray-500">{t('patient.source')}: {a.source}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/app/appointments/${a.id}`} className="px-4 py-2 min-h-tap rounded-lg bg-gray-200 font-bold flex items-center gap-2 hover:bg-gray-300 transition-colors">
                  <Eye className="w-4 h-4" /> {t('common.view')}
                </Link>
                <Link
                  to={`/app/appointments/${a.id}`}
                  className={`px-4 py-2 min-h-tap rounded-lg font-bold flex items-center gap-2 transition-colors ${a.status === 'waiting' ? 'bg-amber-200 hover:bg-amber-300' : 'bg-gray-100 opacity-50 pointer-events-none'}`}
                  aria-disabled={a.status !== 'waiting'}
                >
                  <Edit2 className="w-4 h-4" /> {t('common.edit')}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
