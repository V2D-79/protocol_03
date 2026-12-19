import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout.jsx';
import HospitalMap from '../../components/HospitalMap.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { sortHospitalsByDistance, getUserLocation, fmtKm, DEFAULT_CENTER } from '../../lib/geo.js';
import { todayStr } from '../../lib/dates.js';
import { Home, MapPin, Calendar, Ticket, User, Search, Building2, Clock, AlertCircle } from 'lucide-react';

// Patient Near Me map: geolocation + all hospitals, sorted by distance,
// waiting count from publicQueue, and a Book button per hospital.
export default function NearMe() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: hospitalsRaw, loading } = useRealtime('hospitals');
  const [userPos, setUserPos] = useState(null);
  const [locState, setLocState] = useState('asking');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const today = todayStr();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await getUserLocation();
      if (cancelled) return;
      if (r.ok) { setUserPos({ lat: r.lat, lng: r.lng }); setLocState('ok'); }
      else setLocState('denied');
    })();
    return () => { cancelled = true; };
  }, []);

  const list = useMemo(() => sortHospitalsByDistance(hospitalsRaw || {}, userPos || {}), [hospitalsRaw, userPos]);
  const filtered = useMemo(() => {
    if (!query.trim()) return list;
    const q = query.trim().toLowerCase();
    return list.filter((h) => h.name.toLowerCase().includes(q) || (h.address || '').toLowerCase().includes(q) || h.id.toLowerCase().includes(q));
  }, [list, query]);

  return (
    <Layout
      surface="patient"
      title={t('patient.nearMe')}
      nav={[
        { to: '/app', icon: <Home className="w-5 h-5" />, label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: <MapPin className="w-5 h-5" />, label: t('patient.nearMe') },
        { to: '/app/book', icon: <Calendar className="w-5 h-5" />, label: t('patient.book') },
        { to: '/app/appointments', icon: <Ticket className="w-5 h-5" />, label: t('patient.myAppointments') },
        { to: '/app/profile', icon: <User className="w-5 h-5" />, label: t('patient.profileTitle') },
      ]}
    >
      {locState === 'denied' && (
        <p className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-3 font-semibold flex items-center gap-2" role="alert">
          <AlertCircle className="w-5 h-5" /> {t('patient.locationDenied')}
        </p>
      )}

      {loading ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <>
          <div className="rounded-xl overflow-hidden border border-gray-300">
            <HospitalMap
              hospitals={filtered.map((h) => ({ ...h, nearby: userPos && h.distanceKm != null && h.distanceKm < 15 }))}
              userPos={userPos}
              center={userPos ? [userPos.lat, userPos.lng] : [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng]}
              onSelect={setSelected}
              selectedId={selected?.id}
            />
          </div>

          <div className="mt-4">
            <label htmlFor="nm-search" className="font-semibold block mb-1 flex items-center gap-1">
              <Search className="w-4 h-4" /> {t('common.search')} ({t('patient.enterHospital')})
            </label>
            <input id="nm-search" value={query} onChange={(e) => setQuery(e.target.value)}
              className="w-full max-w-md px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg" />
          </div>

          {filtered.length === 0 && (
            <p className="mt-6 text-center bg-white border-2 border-gray-300 rounded-xl p-6 flex items-center justify-center gap-2" role="status">
              <Building2 className="w-5 h-5" /> {t('patient.noHospital')}
            </p>
          )}

          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {filtered.map((h) => (
              <li key={h.id} className="bg-white rounded-2xl border-2 border-gray-200 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-lg text-primary flex items-center gap-2">
                      <Building2 className="w-5 h-5" /> {h.name}
                    </p>
                    <p className="text-sm text-gray-700">{h.address}</p>
                    <p className="text-sm mt-1"><span className="font-mono bg-primary-light text-white rounded-full px-2 py-0.5">{h.id}</span> {h.type}</p>
                    <p className="text-sm flex items-center gap-1">
                      <Clock className="w-4 h-4" /> {h.workingHours?.start}–{h.workingHours?.end}
                    </p>
                  </div>
                  {h.distanceKm != null && (
                    <span className="font-bold text-primary bg-accent/10 rounded-lg px-2 py-1 text-sm shrink-0 flex items-center gap-1">
                      <MapPin className="w-4 h-4" /> {fmtKm(h.distanceKm)}
                    </span>
                  )}
                </div>
                <WaitingChip hospitalId={h.id} date={today} />
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/app/book?hospitalId=${h.id}`)}
                    className="w-full bg-primary text-white font-bold rounded-xl px-4 py-3 min-h-tap"
                  >
                    📅 {t('patient.bookAt')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-center text-sm text-gray-600 mt-4">🎫 {t('patient.walkinNote')}</p>
        </>
      )}
    </Layout>
  );
}

function WaitingChip({ hospitalId, date }) {
  const { t } = useI18n();
  const { data } = useRealtime(`publicQueue/${hospitalId}/${date}/tokens`);
  const waiting = Object.values(data || {}).filter((v) => v && v.status === 'waiting').length;
  return <p className="text-sm font-semibold text-primary mt-1" role="status">⏳ {t('patient.waitingCount')}: {waiting}</p>;
}
