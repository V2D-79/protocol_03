import { Link } from 'react-router-dom';
import { Home, Calendar, PlusCircle, Radio, Building2, User, Ticket, Clock, CheckCircle, XCircle, Timer, AlertCircle } from 'lucide-react';
import Layout from '../../components/Layout.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { todayStr } from '../../lib/dates.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC, formatDurationLong } from '../../lib/wait.js';
import { groupTokens } from '../../lib/queue.js';

// Reception home: stats cards + big action buttons + demo banner.
export default function StaffHome() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const hospitalId = profile?.hospitalId;
  const today = todayStr();
  const { data: apptIds } = useRealtime(hospitalId ? `hospitalAppointments/${hospitalId}/${today}` : null);
  const { data: queue } = useRealtime(hospitalId ? `publicQueue/${hospitalId}/${today}` : null);
  const { data: appointments } = useRealtime(apptIds ? 'appointments' : null);

  if (!hospitalId) {
    return (
      <Layout surface="staff" title={t('staff.home')}>
        <div className="bg-white rounded-2xl border-2 border-gray-300 p-6 text-center">
          <Building2 className="w-16 h-16 mx-auto text-primary mb-3" />
          <p className="text-xl font-semibold">{t('staff.setupNeeded')}</p>
          <Link to="/staff/hospital-setup" className="inline-flex items-center gap-2 mt-4 bg-primary text-white font-bold text-lg rounded-xl px-6 py-4 min-h-tap">
            <Building2 className="w-5 h-5" />
            {t('staff.hospitalSetup')}
          </Link>
        </div>
      </Layout>
    );
  }

  const todays = Object.entries(apptIds || {}).map(([id]) => ({ id, ...(appointments?.[id] || {}) }));
  const groups = groupTokens(Object.fromEntries(todays.map((a) => [a.id, a])));
  const avgSec = queue?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
  const estMin = waitMinutesLabel((groups.waiting.length + (groups.called.length ? 1 : 0)) * avgSec);

  const cards = [
    { icon: Ticket, label: t('staff.totalTokens'), value: todays.length },
    { icon: Clock, label: t('staff.waitingNow'), value: groups.waiting.length },
    { icon: CheckCircle, label: t('staff.servedCount'), value: groups.served.length },
    { icon: XCircle, label: t('staff.skippedCount'), value: groups.skipped.length },
    { icon: Timer, label: t('staff.avgService'), value: formatDurationLong(avgSec) },
    { icon: AlertCircle, label: t('staff.estWaitNew'), value: `~${estMin} min` },
  ];

  return (
    <Layout
      surface="staff"
      title={t('staff.home')}
      nav={[
        { to: '/staff', icon: <Home className="w-4 h-4" />, label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: <Calendar className="w-4 h-4" />, label: t('staff.appointments') },
        { to: '/staff/new', icon: <PlusCircle className="w-4 h-4" />, label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: <Radio className="w-4 h-4" />, label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: <Building2 className="w-4 h-4" />, label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: <User className="w-4 h-4" />, label: t('staff.staffProfile') },
      ]}
    >
      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4" role="note">
        <p className="font-semibold text-blue-900">{t('staff.demoBanner')}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
        {cards.map((c) => {
          const IconComponent = c.icon;
          return (
            <div key={c.label} className="bg-white rounded-xl border border-gray-200 p-4 text-center shadow-sm">
              <IconComponent className="w-8 h-8 mx-auto text-primary mb-2" aria-hidden="true" />
              <p className="text-3xl font-black text-primary">{c.value}</p>
              <p className="text-sm font-semibold text-gray-700 mt-1">{c.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 mt-6 sm:grid-cols-2">
        <Link to="/staff/new" className="bg-accent text-white rounded-xl p-6 font-bold text-xl flex items-center gap-3 min-h-tap shadow hover:bg-accent-light transition-colors">
          <Ticket className="w-8 h-8" aria-hidden="true" />
          {t('staff.issueQuickToken')}
        </Link>
        <Link to="/staff/new" className="bg-primary text-white rounded-xl p-6 font-bold text-xl flex items-center gap-3 min-h-tap shadow hover:bg-primary-light transition-colors">
          <Calendar className="w-8 h-8" aria-hidden="true" />
          {t('staff.newAppointment')}
        </Link>
        <Link to="/staff/queue" className="bg-primary text-white rounded-xl p-6 font-bold text-xl flex items-center gap-3 min-h-tap shadow hover:bg-primary-light transition-colors">
          <Radio className="w-8 h-8" aria-hidden="true" />
          {t('staff.queueControl')}
        </Link>
        <a
          href={`/display/${hospitalId}`}
          target="_blank"
          rel="noreferrer"
          className="bg-white border-2 border-primary text-primary rounded-xl p-6 font-bold text-xl flex items-center gap-3 min-h-tap shadow hover:bg-gray-50 transition-colors"
        >
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          {t('staff.openDisplay')}
        </a>
      </div>
    </Layout>
  );
}
