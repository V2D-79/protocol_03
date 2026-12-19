import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../../i18n/index.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { isValidDateStr, formatNiceDate } from '../../lib/dates.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

// /t/:hospitalId/:date/:token — tiny live status page opened from the QR on a
// paper token. Shows only the token, people ahead, and estimated wait.
// (Public data only; no names or medical details.)
export default function TokenStatus() {
  const { hospitalId, date, token } = useParams();
  const { t } = useI18n();
  const { data: q, loading } = useRealtime(`publicQueue/${hospitalId}/${date}`);
  const { data: hospital } = useRealtime(`hospitals/${hospitalId}`);

  const valid = isValidDateStr(date);
  const tokenNo = Number(token);
  const tokens = q?.tokens || {};
  const statuses = Object.keys(tokens).map(Number).sort((a, b) => a - b);
  const waiting = statuses.filter((n) => tokens[n].status === 'waiting');
  const someoneCalled = statuses.some((n) => tokens[n].status === 'called');
  const myStatus = tokens[tokenNo] ? tokens[tokenNo].status : null;

  const avgSec = q?.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
  const ahead = waiting.filter((n) => n < tokenNo).length + (someoneCalled && myStatus !== 'called' ? 1 : 0);
  const waitMin = myStatus === 'waiting' ? waitMinutesLabel(ahead * avgSec) : 0;

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-primary text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="text-white font-bold flex items-center gap-2"><span aria-hidden="true">🏥</span> {t('appName')}</Link>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
      </header>
      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-8" aria-live="polite">
        {!valid ? (
          <p className="bg-white border-2 border-red-400 rounded-xl p-4 font-semibold" role="alert">❌ {t('common.error')}</p>
        ) : loading ? (
          <p role="status">{t('common.loading')}</p>
        ) : (
          <div className="bg-white rounded-2xl shadow p-6 text-center space-y-3">
            <p className="text-lg font-bold text-primary">🏥 {hospital?.name || hospitalId}</p>
            <p className="text-gray-700">{formatNiceDate(date)}</p>
            <p className="text-6xl font-black text-primary leading-none" aria-label={`${t('common.tokenNo')} ${tokenNo}`}>{tokenNo}</p>
            {!myStatus && <p className="text-gray-700">⌛ {t('common.empty')}</p>}
            {myStatus === 'waiting' && (
              <>
                <p className="text-xl font-semibold">⏳ {t('common.waiting')}</p>
                <p className="text-lg">{t('patient.peopleAhead')}: <strong>{ahead}</strong></p>
                <p className="text-lg">{t('patient.estWait')}: <strong>{ahead === 0 ? t('common.yourTurn') : t('patient.aboutMin', { min: waitMin })}</strong></p>
              </>
            )}
            {myStatus === 'called' && <p className="text-2xl font-bold text-green-800">📣 {t('common.called')} — {t('display.nowCalling')}</p>}
            {myStatus === 'skipped' && <p className="text-xl font-bold text-red-800">❌ {t('display.missed')}</p>}
            {myStatus === 'served' && <p className="text-xl font-bold text-teal-800">✅ {t('common.served')}</p>}
            {myStatus === 'cancelled' && <p className="text-xl font-bold text-gray-700">🚫 {t('common.cancelled')}</p>}
            <p className="text-sm text-gray-500">🛡️ {t('landing.demo')}</p>
          </div>
        )}
      </main>
    </div>
  );
}
