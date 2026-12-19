import { useI18n } from '../i18n/index.jsx';
import { STATUS_ICONS } from '../lib/queue.js';

// Status badge: icon + text + colour (never colour alone).
export default function StatusBadge({ status }) {
  const { t } = useI18n();
  const key = {
    waiting: 'common.waiting', called: 'common.called', skipped: 'common.skipped',
    served: 'common.served', cancelled: 'common.cancelled',
  }[status] || 'common.unknown';
  const colors = {
    waiting: 'bg-amber-100 text-amber-900 border-amber-400',
    called: 'bg-green-100 text-green-900 border-green-500',
    skipped: 'bg-red-100 text-red-900 border-red-400',
    served: 'bg-teal-100 text-teal-900 border-teal-500',
    cancelled: 'bg-gray-200 text-gray-800 border-gray-500',
  };
  return (
    <span className={`inline-flex items-center gap-1 border rounded-full px-3 py-1 font-semibold text-sm ${colors[status] || 'bg-gray-100 border-gray-400'}`}>
      <span aria-hidden="true">{STATUS_ICONS[status] || '❓'}</span>
      {t(key)}
    </span>
  );
}
