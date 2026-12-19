import { useMemo, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import TokenPrintView from '../../components/TokenPrintView.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { peopleAhead } from '../../lib/queue.js';
import { waitMinutesLabel, DEFAULT_SERVICE_SEC } from '../../lib/wait.js';

// /staff/print/:id — reprint a paper token for any appointment.
export default function PrintToken() {
  const { id } = useParams();
  const { t } = useI18n();
  const { profile } = useAuth();
  const hospitalId = profile?.hospitalId;
  const { data: appointment } = useRealtime(`appointments/${id}`);
  const { data: queue } = useRealtime(hospitalId && appointment ? `publicQueue/${hospitalId}/${appointment.date}` : null);
  const { data: hospital } = useRealtime(`hospitals/${hospitalId}`);
  const printedRef = useRef(false);

  const derived = useMemo(() => {
    if (!queue || !appointment) return { ahead: 0, waitMin: 5 };
    const tokens = queue.tokens || {};
    const waiting = Object.keys(tokens).map(Number).filter((n) => tokens[n].status === 'waiting');
    const called = Object.keys(tokens).some((n) => tokens[n].status === 'called');
    const ahead = peopleAhead(appointment.tokenNo, waiting, called);
    const avgSec = queue.stats?.avgServiceSec || DEFAULT_SERVICE_SEC;
    return { ahead, waitMin: waitMinutesLabel(ahead * avgSec) };
  }, [queue, appointment]);

  if (!appointment) {
    return (
      <Layout surface="staff" title={t('staff.printTokenTitle')}>
        <p role="status" className="bg-white border-2 border-gray-300 rounded-xl p-4">{t('common.loading')}</p>
      </Layout>
    );
  }

  const qrLink = `${window.location.origin}/t/${appointment.hospitalId}/${appointment.date}/${appointment.tokenNo}`;

  return (
    <Layout surface="staff" title={`🖨️ ${t('staff.printTokenTitle')} — ${appointment.tokenNo}`}>
      <div className="bg-white rounded-2xl p-4 shadow inline-block">
        <TokenPrintView appointment={appointment} peopleAhead={derived.ahead} waitMin={derived.waitMin} qrLink={qrLink} />
        <div className="flex gap-3 mt-4 no-print">
          <BigButton icon="🖨️" onClick={() => window.print()}>{t('common.print')}</BigButton>
          <BigButton
            variant="secondary"
            icon="⬇️"
            onClick={async () => {
              const { downloadTokenPdf } = await import('../../lib/pdf.js');
              const qrCanvas = document.querySelector('.print-area canvas');
              downloadTokenPdf({
                hospitalName: appointment.hospitalName || hospital?.name,
                hospitalAddress: appointment.hospitalAddress || hospital?.address,
                patientName: appointment.patientName,
                patientPhone: appointment.patientPhone,
                tokenNo: appointment.tokenNo,
                date: appointment.date,
                slot: appointment.slotStart ? `${appointment.slotStart.slice(0, 2)}:${appointment.slotStart.slice(2, 4)}` : 'Walk-in',
                appointmentId: appointment.id || id,
                qrDataUrl: qrCanvas ? qrCanvas.toDataURL('image/png') : null,
              });
            }}
          >
            {t('patient.downloadToken')}
          </BigButton>
        </div>
      </div>
      <p className="text-sm text-gray-600 mt-2 no-print">ℹ️ {appointment.hospitalName} · {appointment.date} · ID {id}</p>
      <div className="hidden"><QRCodeSVG value={qrLink} size={72} /></div>
    </Layout>
  );
}
