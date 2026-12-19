import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/index.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { sortHospitalsByDistance, getUserLocation, fmtKm, DEFAULT_CENTER } from '../../lib/geo.js';
import { todayStr } from '../../lib/dates.js';
import HospitalMap from '../../components/HospitalMap.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';
import BigButton from '../../components/BigButton.jsx';

// Guest hospital map page: no login needed. Denial falls back to a searchable list.
export default function Hospitals() {
  const { t } = useI18n();
  const { data: hospitalsRaw, loading } = useRealtime('hospitals');
  const [userPos, setUserPos] = useState(null);
  const [locState, setLocState] = useState('asking'); // asking | ok | denied
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await getUserLocation();
      if (cancelled) return;
      if (r.ok) { setUserPos({ lat: r.lat, lng: r.lng }); setLocState('ok'); }
      else { setLocState('denied'); }
    })();
    return () => { cancelled = true; };
  }, []);

  const list = useMemo(() => sortHospitalsByDistance(hospitalsRaw || {}, userPos || {}), [hospitalsRaw, userPos]);
  const filtered = useMemo(() => {
    if (!query.trim()) return list;
    const q = query.trim().toLowerCase();
    return list.filter((h) => h.name.toLowerCase().includes(q) || String(h.address || '').toLowerCase().includes(q) || h.id.toLowerCase().includes(q));
  }, [list, query]);

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3 flex-wrap">
          <Link to="/" className="text-white font-bold flex items-center gap-2">← <span aria-hidden="true">🏥</span> {t('appName')}</Link>
          <span className="font-semibold">🗺️ {t('patient.nearMe')}</span>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5">
        {locState === 'denied' && (
          <p className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-3 font-semibold" role="alert">
            📍 {t('patient.locationDenied')}
          </p>
        )}
        {loading ? (
          <p role="status" className="text-lg">{t('common.loading')}</p>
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
              <label htmlFor="h-search" className="font-semibold block mb-1">🔎 {t('common.search')} ({t('patient.enterHospital')})</label>
              <input
                id="h-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full max-w-md px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg"
                placeholder="name / city / HSP-…"
              />
            </div>

            {filtered.length === 0 && (
              <p className="mt-6 text-center text-gray-700 bg-white border-2 border-gray-300 rounded-xl p-6" role="status">
                🏥 {t('common.empty')} — {t('patient.noHospital')}
              </p>
            )}

            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {filtered.map((h) => (
                <li key={h.id}>
                  <div className={`bg-white rounded-2xl border-2 p-4 shadow-sm ${selected?.id === h.id ? 'border-accent' : 'border-gray-200'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-lg text-primary">🏥 {h.name}</p>
                        <p className="text-sm text-gray-700">{h.address}</p>
                        <p className="text-sm mt-1">
                          <span className="bg-primary-light text-white rounded-full px-2 py-0.5 font-mono">{h.id}</span>
                          {' '}{h.type}
                        </p>
                        <p className="text-sm mt-1">🕘 {t('patient.workingHours')}: {h.workingHours?.start}–{h.workingHours?.end}</p>
                      </div>
                      {h.distanceKm != null && (
                        <span className="shrink-0 font-bold text-primary bg-accent/10 rounded-lg px-2 py-1 text-sm">
                          {fmtKm(h.distanceKm)}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <BigButton
                        variant="secondary"
                        icon="ℹ️"
                        className="!text-base !px-4"
                        onClick={() => setSelected(h)}
                      >
                        {t('common.view')}
                      </BigButton>
                      <Link
                        to={`/app/book?hospitalId=${h.id}`}
                        className="inline-flex items-center gap-2 font-bold rounded-xl px-4 py-3 min-h-tap bg-primary text-white shadow"
                      >
                        <span aria-hidden="true">📅</span> {t('patient.bookAt')}
                      </Link>
                    </div>
                    {selected?.id === h.id && <HospitalWaiting hospitalId={h.id} date={today} />}
                  </div>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-center text-gray-700">🎫 {t('patient.walkinNote')}</p>
            <p className="text-center text-sm text-gray-600 mt-1">🛡️ {t('landing.demo')}</p>
          </>
        )}
      </main>
    </div>
  );
}

function HospitalWaiting({ hospitalId, date }) {
  const { t } = useI18n();
  const { data } = useRealtime(`publicQueue/${hospitalId}/${date}/tokens`);
  const tokens = data || {};
  const waiting = Object.values(tokens).filter((v) => v && v.status === 'waiting').length;
  return (
    <p className="mt-2 font-semibold text-primary" role="status">
      ⏳ {t('patient.waitingCount')}: {waiting}
    </p>
  );
}
